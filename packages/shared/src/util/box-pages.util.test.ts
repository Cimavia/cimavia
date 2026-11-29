import { describe, expect, it, vi } from "vitest";
import { boxOfPages, boxPagesOptions } from "./box-pages.util";

type Row = { id: string; version: string };

const row = (id: string, version = "v1"): Row => ({ id, version });

describe("boxOfPages", () => {
  it("met les pages bout à bout, la plus récente en tête", () => {
    const box = boxOfPages({
      pages: [
        { items: [row("r3"), row("r2")], nextCursor: "c1" },
        { items: [row("r1")], nextCursor: null },
      ],
      pageParams: [null, "c1"],
    });
    expect(box.map((item) => item.id)).toEqual(["r3", "r2", "r1"]);
  });

  /**
   * La ligne retouchée pendant qu'on pagine : relue en tête par la page 1, encore présente dans la
   * page 3 restée en cache. Une ligne ne fait que remonter — celle du haut est la plus fraîche.
   */
  it("garde la première occurrence d'une ligne vue sur deux pages", () => {
    const box = boxOfPages({
      pages: [
        { items: [row("r1", "retouchée"), row("r3")], nextCursor: "c1" },
        { items: [row("r2"), row("r1", "avant")], nextCursor: null },
      ],
      pageParams: [null, "c1"],
    });
    expect(box).toEqual([row("r1", "retouchée"), row("r3"), row("r2")]);
  });

  it("rend une boîte vide quand la première page l'est", () => {
    expect(boxOfPages({ pages: [{ items: [], nextCursor: null }], pageParams: [null] })).toEqual(
      [],
    );
  });
});

describe("boxPagesOptions", () => {
  const readPage = vi.fn(async (before: string | null) => ({
    items: [row(before ?? "r-premiere")],
    nextCursor: before == null ? "c1" : null,
  }));

  it("lit la première page sans curseur, la suivante au curseur de la précédente", async () => {
    const options = boxPagesOptions(readPage);

    const first = await options.queryFn({ pageParam: options.initialPageParam });
    await options.queryFn({ pageParam: options.getNextPageParam(first) });

    expect(readPage.mock.calls).toEqual([[null], ["c1"]]);
  });

  // `null` ne veut pas dire « inconnu » : l'API a lu une ligne de plus pour savoir qu'il n'y a rien.
  it("s'arrête quand la page n'a plus de suivante", () => {
    expect(boxPagesOptions(readPage).getNextPageParam({ items: [], nextCursor: null })).toBeNull();
  });

  it("rend la boîte à plat, chaque ligne une fois", () => {
    const box = boxPagesOptions(readPage).select({
      pages: [
        { items: [row("r2"), row("r1")], nextCursor: "c1" },
        { items: [row("r1")], nextCursor: null },
      ],
      pageParams: [null, "c1"],
    });
    expect(box.map(({ id }) => id)).toEqual(["r2", "r1"]);
  });

  // Rappelée à chaque rendu, la fonction doit rendre le MÊME `select` : TanStack recalcule la boîte
  // dès que sa référence change.
  it("rend le même select d'un appel à l'autre", () => {
    expect(boxPagesOptions(readPage).select).toBe(boxPagesOptions(readPage).select);
  });
});
