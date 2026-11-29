import { type ReminderDto, type ReminderHistoryPageDto, Role } from "@cmv/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { PrismaService } from "../../src/infra/prisma/prisma.service";
import { encodeCursor } from "../../src/util/cursor-page.util";
import { type Agent, idOf, link, signUp } from "../support/actors";
import { app } from "../support/app";
import { inFuture, inPast, mondayOfCurrentWeek } from "../support/fixtures";

/**
 * « Mes rappels » en deux segments (#106) : les rappels à traiter, bornés et sans page suivante, et
 * l'historique — faits et abandonnés — servi par pages.
 *
 * Les rappels traités sont posés en base, et non traités par la route : il faut des `updatedAt`
 * choisis, dont TROIS à la même milliseconde. C'est le cas que `updatedAt` seul ne sait pas
 * trancher. Les dates sont récentes : la purge du tick (#107), qu'un autre bloc déclenche pour tous
 * les coachs, ne doit pas les emporter.
 */
describe("Rappels : l'historique par pages (#106)", () => {
  const HANDLED = 7;
  // Rang 0 = le plus récemment touché. Les rangs 2, 3 et 4 partagent leur date.
  const TIED = new Set([2, 3, 4]);
  const BASE = Date.now() - 3_600_000;
  const idAt = (rank: number) => `rh106-${rank}`;
  const touchedAt = (rank: number) => new Date(BASE - (TIED.has(rank) ? 2 : rank) * 60_000);
  // L'ordre de l'historique : récence, puis l'id décroissant à date égale.
  const EXPECTED = [0, 1, 4, 3, 2, 5, 6].map(idAt);

  let coach: Agent;
  let outsider: Agent;
  let athlete: Agent;
  let planTitle: string;

  const page = async (agent: Agent, query = "") => {
    const response = await agent.get(`/reminders/handled${query}`);
    return { status: response.status, body: response.body as ReminderHistoryPageDto };
  };

  /** Tout l'historique, page par page, comme le fait un client. */
  const walk = async (agent: Agent, limit: number) => {
    const pages: ReminderHistoryPageDto[] = [];
    let before: string | null = null;
    do {
      const cursor: string = before == null ? "" : `&before=${before}`;
      const { status, body } = await page(agent, `?limit=${limit}${cursor}`);
      expect(status).toBe(200);
      pages.push(body);
      before = body.nextCursor;
    } while (before != null && pages.length <= HANDLED);
    return pages;
  };

  const pending = async (agent: Agent) =>
    (await agent.get("/reminders/pending")).body as ReminderDto[];
  const summary = async (agent: Agent) => (await agent.get("/reminders/summary")).body;

  beforeAll(async () => {
    coach = await signUp("rh106-coach@cmv.test", Role.COACH);
    outsider = await signUp("rh106-outsider@cmv.test", Role.COACH);
    athlete = await signUp("rh106-athlete@cmv.test", Role.ATHLETE);
    const athleteId = await link(coach, athlete);

    planTitle = "Cycle de l'historique";
    const plan = await coach.post("/plans").send({
      athleteId,
      title: planTitle,
      startDate: mondayOfCurrentWeek(),
      weeks: [{ type: "TRAINING" }],
    });
    expect(plan.status).toBe(201);

    // Deux rappels à traiter, par la route : le plus en retard doit passer en tête.
    for (const [note, dueAt] of [
      ["À traiter plus tard", inFuture(24)],
      ["À traiter en retard", inPast(2)],
    ]) {
      const created = await coach
        .post("/reminders")
        .send({ entityType: "PLAN", entityId: plan.body.id, dueAt, note });
      expect(created.status).toBe(201);
    }

    const coachId = await idOf(coach);
    const prisma = app.get(PrismaService);
    await prisma.reminder.createMany({
      data: Array.from({ length: HANDLED }, (_, rank) => ({
        id: idAt(rank),
        coachId,
        entityType: "PLAN" as const,
        entityId: plan.body.id,
        dueAt: touchedAt(rank),
        note: `Traité ${rank}`,
        status: rank % 2 === 0 ? ("DONE" as const) : ("DISMISSED" as const),
        updatedAt: touchedAt(rank),
      })),
    });
    // Le rappel traité d'un autre coach, plus ancien que tout l'historique du premier : un curseur
    // emprunté le désignerait s'il ne s'appliquait pas sous le scope de son porteur.
    await prisma.reminder.create({
      data: {
        id: "rh106-outsider",
        coachId: await idOf(outsider),
        entityType: "PLAN",
        entityId: "pln_ailleurs",
        dueAt: touchedAt(HANDLED + 1),
        note: "Traité ailleurs",
        status: "DONE",
        updatedAt: touchedAt(HANDLED + 1),
      },
    });
  });

  it("sert les rappels à traiter seuls, le plus en retard en tête", async () => {
    const list = await pending(coach);

    expect(list.map((reminder) => reminder.note)).toEqual([
      "À traiter en retard",
      "À traiter plus tard",
    ]);
  });

  it("sert l'historique entier en une page par défaut, cibles nommées", async () => {
    const { status, body } = await page(coach);

    expect(status).toBe(200);
    expect(body.items.map(({ id }) => id)).toEqual(EXPECTED);
    expect(body.items.every(({ targetLabel }) => targetLabel === planTitle)).toBe(true);
    // Une ligne de plus a été demandée pour le savoir : rien d'autre à charger.
    expect(body.nextCursor).toBeNull();
  });

  /**
   * Le piège de l'issue : à dates égales, un curseur sur `updatedAt` seul sauterait (ou répéterait)
   * les rappels de la même milliseconde de part et d'autre de la frontière.
   */
  it("descend tout l'historique sans trou ni doublon, égalités de date comprises", async () => {
    // 1 coupe le groupe des trois ex æquo partout, 3 entre 4 et 3, 2 entre 3 et 2.
    for (const limit of [1, 3, 2]) {
      const pages = await walk(coach, limit);
      expect(pages.flatMap(({ items }) => items.map(({ id }) => id))).toEqual(EXPECTED);
      expect(pages.at(-1)?.nextCursor).toBeNull();
    }
  });

  it("le résumé donne le total de chaque segment, pas la taille d'une page", async () => {
    expect(await summary(coach)).toEqual({
      dueCount: 1,
      pendingCount: 2,
      handledCount: HANDLED,
    });
  });

  /**
   * Un curseur est une POSITION, pas une ligne : emprunté par un autre coach, il ne lui rend que ses
   * propres rappels plus anciens que cet instant — jamais ceux du coach qui l'a reçu.
   */
  it("isolation : un curseur emprunté ne rend que les rappels de son porteur", async () => {
    const first = await page(coach, "?limit=2");
    expect(first.body.nextCursor).not.toBeNull();

    const borrowed = await page(outsider, `?before=${first.body.nextCursor}`);

    expect(borrowed.status).toBe(200);
    expect(borrowed.body.items.map(({ id }) => id)).toEqual(["rh106-outsider"]);
    expect(await pending(outsider)).toEqual([]);
    expect(await summary(outsider)).toEqual({ dueCount: 0, pendingCount: 0, handledCount: 1 });
  });

  it.each([
    ["un curseur illisible", "?before=abc"],
    [
      "une date de curseur non canonique",
      `?before=${Buffer.from(JSON.stringify(["2026-11-01", "x"])).toString("base64url")}`,
    ],
    ["une page vide", "?limit=0"],
    ["une page au-delà du plafond", "?limit=101"],
    // Un `?cursor=` mal nommé serait sinon ignoré : la même page reviendrait en boucle.
    ["une clé inconnue", "?cursor=abc"],
    [
      "une relecture depuis une frontière",
      `?since=${encodeCursor({ at: new Date(BASE), id: idAt(0) })}`,
    ],
  ])("refuse %s (400)", async (_, query) => {
    expect((await page(coach, query)).status).toBe(400);
  });

  // Sous le `@RequireCapability("coach")` de classe : sans lui, l'extension Prisma lèverait, un 500.
  it("l'athlète n'atteint aucun des deux segments (403, jamais 500)", async () => {
    expect((await athlete.get("/reminders/pending")).status).toBe(403);
    expect((await athlete.get("/reminders/handled")).status).toBe(403);
  });

  /**
   * L'historique bouge pendant la lecture, et c'est pourquoi il est servi par curseur : un rappel
   * traité y entre en tête, un rappel rouvert en sort. Les deux segments et leurs totaux suivent.
   */
  it("un rappel traité entre en tête de l'historique, un rappel rouvert en sort", async () => {
    const late = (await pending(coach)).find((reminder) => reminder.note === "À traiter en retard");
    expect(late).toBeDefined();
    const done = await coach.patch(`/reminders/${late?.id}/status`).send({ status: "DONE" });
    expect(done.status).toBe(200);
    const reopened = await coach.patch(`/reminders/${idAt(0)}/status`).send({ status: "PENDING" });
    expect(reopened.status).toBe(200);

    const { body } = await page(coach);

    expect(body.items.map(({ id }) => id)).toEqual([late?.id, ...EXPECTED.slice(1)]);
    expect((await pending(coach)).map(({ id }) => id)).toContain(idAt(0));
    expect(await summary(coach)).toEqual({
      dueCount: 1,
      pendingCount: 2,
      handledCount: HANDLED,
    });
  });
});
