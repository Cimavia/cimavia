import { CURSOR_PAGE_MAX_LIMIT, pageCursorSchema } from "@cmv/shared";
import { BadRequestException } from "@nestjs/common";
import { describe, expect, it, vi } from "vitest";
import {
  cursorPageOf,
  decodeCursor,
  encodeCursor,
  newestFirstPageOf,
  notOlderThan,
  olderThan,
  windowSinceOf,
} from "./cursor-page.util";

const AT = new Date("2026-11-27T10:00:00.123Z");
const row = (id: string, createdAt = AT) => ({ id, createdAt });
const position = (id: string, at = AT) => ({ id, at });
const base64url = (value: unknown) => Buffer.from(JSON.stringify(value)).toString("base64url");

describe("encodeCursor / decodeCursor", () => {
  it("rend la position encodée, à la milliseconde", () => {
    expect(decodeCursor(encodeCursor(position("m1")))).toEqual(position("m1"));
  });

  // Ce que l'API émet doit passer le schéma de requête par lequel le client le rend.
  it("émet un curseur que le schéma de requête accepte", () => {
    expect(pageCursorSchema.safeParse(encodeCursor(position("cmi0abc_-9"))).success).toBe(true);
  });

  it.each([
    ["du base64url qui n'est pas du JSON", Buffer.from("pas du json").toString("base64url")],
    ["un objet au lieu d'une paire", base64url({ createdAt: AT.toISOString(), id: "m1" })],
    ["une paire incomplète", base64url([AT.toISOString()])],
    ["une date illisible", base64url(["hier", "m1"])],
    ["une date hors du format émis", base64url(["2026-11-27", "m1"])],
    ["un id vide", base64url([AT.toISOString(), ""])],
    ["un id qui n'est pas une chaîne", base64url([AT.toISOString(), 42])],
  ])("refuse %s par un 400", (_, cursor) => {
    expect(() => decodeCursor(cursor)).toThrow(BadRequestException);
  });
});

describe("olderThan", () => {
  it("ne filtre rien sans position : c'est la première page", () => {
    expect(olderThan(null)).toEqual({});
  });

  it("garde ce qui est plus ancien, et à la même date ce qui a un id inférieur", () => {
    expect(olderThan(position("m5"))).toEqual({
      createdAt: { lte: AT },
      OR: [{ createdAt: { lt: AT } }, { createdAt: AT, id: { lt: "m5" } }],
    });
  });

  // La boîte des débriefs pagine sur ce qui a été touché en dernier (#201).
  it("borne la colonne de tri qu'on lui nomme", () => {
    expect(olderThan(position("f5"), "updatedAt")).toEqual({
      updatedAt: { lte: AT },
      OR: [{ updatedAt: { lt: AT } }, { updatedAt: AT, id: { lt: "f5" } }],
    });
  });
});

describe("notOlderThan", () => {
  // Le complément d'`olderThan` : la position elle-même en fait partie.
  it("garde ce qui est plus récent, et à la même date ce qui a un id supérieur ou égal", () => {
    expect(notOlderThan(position("m5"))).toEqual({
      createdAt: { gte: AT },
      OR: [{ createdAt: { gt: AT } }, { createdAt: AT, id: { gte: "m5" } }],
    });
  });

  it("borne la colonne de tri qu'on lui nomme", () => {
    expect(notOlderThan(position("f5"), "updatedAt")).toEqual({
      updatedAt: { gte: AT },
      OR: [{ updatedAt: { gt: AT } }, { updatedAt: AT, id: { gte: "f5" } }],
    });
  });
});

describe("windowSinceOf", () => {
  const since = encodeCursor(position("m2"));
  const newestFirst = (count: number) =>
    Array.from({ length: count }, (_, i) => row(`m${count - i}`));

  it("rend toute la fenêtre, et garde la frontière tant qu'il reste plus ancien", async () => {
    const page = await windowSinceOf(newestFirst(3), 2, since, async () => true);
    expect(page.rows.map(({ id }) => id)).toEqual(["m1", "m2", "m3"]);
    expect(page.nextCursor).toBe(since);
  });

  // Ce qui était plus ancien a disparu (un compte effacé quitte les fils de groupe).
  it("n'a plus de curseur quand rien ne reste avant la frontière", async () => {
    const page = await windowSinceOf(newestFirst(2), 2, since, async () => false);
    expect(page.nextCursor).toBeNull();
  });

  it("rend la page la plus récente, à son curseur, quand la fenêtre déborde le plafond", async () => {
    const hasOlder = vi.fn();
    const rows = newestFirst(CURSOR_PAGE_MAX_LIMIT + 1);

    const page = await windowSinceOf(rows, 2, since, hasOlder);

    expect(page.rows.map(({ id }) => id)).toEqual([
      `m${CURSOR_PAGE_MAX_LIMIT}`,
      `m${CURSOR_PAGE_MAX_LIMIT + 1}`,
    ]);
    expect(decodeCursor(page.nextCursor ?? "")).toEqual(position(`m${CURSOR_PAGE_MAX_LIMIT}`));
    expect(hasOlder).not.toHaveBeenCalled();
  });
});

describe("cursorPageOf", () => {
  it("rend les lignes du plus ancien au plus récent", () => {
    const page = cursorPageOf([row("m3"), row("m2"), row("m1")], 3);
    expect(page.rows.map(({ id }) => id)).toEqual(["m1", "m2", "m3"]);
  });

  it("n'a pas de curseur quand rien ne dépasse la page", () => {
    expect(cursorPageOf([row("m2"), row("m1")], 2).nextCursor).toBeNull();
  });

  it("écarte la ligne de trop, et pointe la plus ancienne gardée", () => {
    const page = cursorPageOf([row("m3"), row("m2"), row("m1")], 2);
    expect(page.rows.map(({ id }) => id)).toEqual(["m2", "m3"]);
    expect(page.nextCursor).not.toBeNull();
    expect(decodeCursor(page.nextCursor ?? "")).toEqual(position("m2"));
  });

  it("rend une page vide sans curseur pour un flux vide", () => {
    expect(cursorPageOf([], 50)).toEqual({ rows: [], nextCursor: null });
  });

  it("ne réordonne pas les lignes qu'on lui passe", () => {
    const rows = [row("m2"), row("m1")];
    cursorPageOf(rows, 2);
    expect(rows.map(({ id }) => id)).toEqual(["m2", "m1"]);
  });
});

describe("newestFirstPageOf", () => {
  const EARLIER = new Date("2026-11-20T08:00:00.000Z");
  const touched = (id: string, updatedAt: Date) => ({ id, createdAt: AT, updatedAt });

  // Une boîte se lit du haut vers le bas : la page garde l'ordre de lecture de la base.
  it("laisse les lignes du plus récent au plus ancien", () => {
    const page = newestFirstPageOf([touched("f2", AT), touched("f1", EARLIER)], 5, "updatedAt");
    expect(page.rows.map(({ id }) => id)).toEqual(["f2", "f1"]);
    expect(page.nextCursor).toBeNull();
  });

  // Le curseur suit la colonne de TRI, pas la création : sinon la page suivante partirait d'un
  // instant sans rapport avec l'ordre servi.
  it("pointe la plus ancienne gardée, à l'instant de la colonne de tri", () => {
    const page = newestFirstPageOf(
      [touched("f3", AT), touched("f2", EARLIER), touched("f1", EARLIER)],
      2,
      "updatedAt",
    );
    expect(page.rows.map(({ id }) => id)).toEqual(["f3", "f2"]);
    expect(decodeCursor(page.nextCursor ?? "")).toEqual(position("f2", EARLIER));
  });
});
