import { FEEDBACK_EVENT_MESSAGE_TYPES, type FeedbackInboxQuery } from "@cmv/shared";
import { NotFoundException } from "@nestjs/common";
import type { ClsService } from "nestjs-cls";
import { describe, expect, it, vi } from "vitest";
import type { UserDirectoryService } from "../../account/service/user-directory.service";
import type { PrismaService } from "../../infra/prisma/prisma.service";
import type { TenantPrisma } from "../../tenancy/tenancy.extension";
import { TENANT_CLS_KEY } from "../../tenancy/tenant-context.type";
import { decodeCursor, encodeCursor } from "../../util/cursor-page.util";
import { CoachFeedbackService } from "./coach-feedback.service";

const ALL: FeedbackInboxQuery = { segment: "all", q: undefined, limit: 30 };
// Une pastille distincte par compte : celle d'un autre sur le débrief se verrait (#119).
const avatarOf = (id: string) => ({
  imageUrl: `https://s3.test/${id}.jpg`,
  color: "sage" as const,
});

const FEEDBACK = {
  id: "f1",
  scheduledSessionId: "s1",
  coachId: "c1",
  athleteId: "a1",
  content: "Bonnes sensations",
  createdAt: new Date("2026-09-01T08:00:00Z"),
  updatedAt: new Date("2026-09-01T08:00:00Z"),
  _count: { media: 0 },
};
const SESSION = {
  id: "s1",
  planId: "p1",
  title: "Séance",
  scheduledDate: new Date("2026-09-01T00:00:00Z"),
};

type Reply = { senderId: string; createdAt: Date };
type Read = { sessionFeedbackId: string; readAt: Date };

/**
 * Un faux client tenant qui rend UN débrief, les lectures qu'on lui donne, et un faux client de
 * base qui rend les messages : « lu » et « répondu » se décident sur ce qu'ils remontent.
 */
function build(messages: readonly Reply[], reads: readonly Read[] = []) {
  const findMessages = vi
    .fn()
    .mockResolvedValue(messages.map((message) => ({ ...message, sessionFeedbackId: "f1" })));
  const createReads = vi.fn().mockResolvedValue({ count: 1 });
  const findFeedback = vi.fn().mockResolvedValue(FEEDBACK);
  const listFeedbacks = vi.fn().mockResolvedValue([FEEDBACK]);
  // Les athlètes de la boîte : Léa, et le Coach courant qui s'auto-coache.
  const athletesOfInbox = vi.fn().mockResolvedValue([{ athleteId: "a1" }, { athleteId: "c1" }]);
  const countFeedbacks = vi.fn().mockResolvedValue(0);
  const db = {
    sessionFeedback: {
      findMany: listFeedbacks,
      findFirst: findFeedback,
      groupBy: athletesOfInbox,
      count: countFeedbacks,
    },
    scheduledSession: { findMany: vi.fn().mockResolvedValue([SESSION]) },
    sessionFeedbackRead: {
      findMany: vi.fn().mockResolvedValue(reads),
      createMany: createReads,
    },
  } as unknown as TenantPrisma;
  const prisma = { message: { findMany: findMessages } } as unknown as PrismaService;
  const names = new Map([
    ["a1", "Léa"],
    ["c1", "C"],
    ["m1", "M"],
  ]);
  const users = {
    namesByIds: vi.fn().mockResolvedValue(names),
    identitiesByIds: vi
      .fn()
      .mockResolvedValue(
        new Map([...names].map(([id, name]) => [id, { name, avatar: avatarOf(id) }])),
      ),
  } as unknown as UserDirectoryService;
  const cls = {
    get: (key: string) => (key === TENANT_CLS_KEY ? { userId: "c1" } : undefined),
  } as unknown as ClsService;
  return {
    service: new CoachFeedbackService(db, users, prisma, cls),
    athletesOfInbox,
    countFeedbacks,
    findMessages,
    createReads,
    findFeedback,
    listFeedbacks,
  };
}

describe("CoachFeedbackService.list — « répondu »", () => {
  it("date la réponse au PREMIER message d'un coach, pas à ceux de l'athlète", async () => {
    const { service } = build([
      { senderId: "a1", createdAt: new Date("2026-09-01T09:00:00Z") },
      { senderId: "c1", createdAt: new Date("2026-09-01T10:00:00Z") },
      { senderId: "c1", createdAt: new Date("2026-09-01T11:00:00Z") },
    ]);

    const {
      items: [summary],
    } = await service.list(ALL);

    expect(summary?.firstReply).toEqual({
      at: "2026-09-01T10:00:00.000Z",
      coachId: "c1",
      coachName: "C",
    });
  });

  // C et M suivent le cycle de TI (#610) : la réponse de M, dans son fil, compte aussi chez C.
  it("nomme l'autre coach quand c'est lui qui a répondu le premier", async () => {
    const { service } = build([
      { senderId: "m1", createdAt: new Date("2026-09-01T10:00:00Z") },
      { senderId: "c1", createdAt: new Date("2026-09-01T11:00:00Z") },
    ]);

    const {
      items: [summary],
    } = await service.list(ALL);

    expect(summary?.firstReply).toEqual({
      at: "2026-09-01T10:00:00.000Z",
      coachId: "m1",
      coachName: "M",
    });
  });

  // `null` = personne n'a répondu, pas une date de repli (règle dure n°5).
  it("reste à null quand seul l'athlète a écrit", async () => {
    const { service } = build([{ senderId: "a1", createdAt: new Date("2026-09-01T09:00:00Z") }]);

    const {
      items: [summary],
    } = await service.list(ALL);

    expect(summary?.firstReply).toBeNull();
  });

  /**
   * Le bug de #316 : en auto-coaching, l'avis « débrief déposé » est signé de l'athlète — qui est
   * aussi le coach. Un événement du serveur n'est pas une réponse, quel que soit son auteur. Et la
   * lecture ne vise que les débriefs de la liste scopée, sans rien en rendre que date et auteur.
   */
  it("ne lit que les réponses aux débriefs listés, avis écartés, sans leur contenu", async () => {
    const { service, findMessages } = build([]);

    await service.list(ALL);

    expect(findMessages).toHaveBeenCalledWith({
      where: {
        sessionFeedbackId: { in: ["f1"] },
        type: { notIn: [...FEEDBACK_EVENT_MESSAGE_TYPES] },
      },
      orderBy: { createdAt: "asc" },
      select: { sessionFeedbackId: true, senderId: true, createdAt: true },
    });
  });
});

describe("CoachFeedbackService.list — « lu »", () => {
  it("rend la lecture du coach courant", async () => {
    const readAt = new Date("2026-09-02T08:00:00Z");
    const { service } = build([], [{ sessionFeedbackId: "f1", readAt }]);

    const {
      items: [summary],
    } = await service.list(ALL);

    expect(summary?.coachReadAt).toBe("2026-09-02T08:00:00.000Z");
  });

  it("le laisse à relire sans lecture du coach courant", async () => {
    const { service } = build([]);

    const {
      items: [summary],
    } = await service.list(ALL);

    expect(summary?.coachReadAt).toBeNull();
  });
});

describe("CoachFeedbackService.markRead", () => {
  // Le doublon (double clic, deux onglets) ne redate rien : la première lecture reste.
  it("pose la lecture sans écraser une lecture existante", async () => {
    const { service, createReads } = build([]);

    await service.markRead("f1");

    expect(createReads).toHaveBeenCalledWith({
      data: [{ sessionFeedbackId: "f1" }],
      skipDuplicates: true,
    });
  });

  // #201 : marquer UN débrief rendait la boîte entière reconstruite, quatre requêtes à chaque
  // ouverture. Sa ligne suffit, lue après la lecture posée.
  it("rend la ligne lue sans relister la boîte", async () => {
    const readAt = new Date("2026-09-02T08:00:00Z");
    const { service, listFeedbacks } = build([], [{ sessionFeedbackId: "f1", readAt }]);

    const summary = await service.markRead("f1");

    expect(summary).toMatchObject({ id: "f1", coachReadAt: "2026-09-02T08:00:00.000Z" });
    expect(listFeedbacks).not.toHaveBeenCalled();
  });

  it("refuse un débrief que le coach ne lit pas, sans rien poser", async () => {
    const { service, createReads, findFeedback } = build([]);
    findFeedback.mockResolvedValue(null);

    await expect(service.markRead("f-autre")).rejects.toBeInstanceOf(NotFoundException);
    expect(createReads).not.toHaveBeenCalled();
  });
});

describe("CoachFeedbackService.get (#201)", () => {
  // Le volet de lecture résout son débrief par l'id, sans passer par une liste paginée.
  it("rend le résumé du débrief demandé, sans lister la boîte", async () => {
    const { service, findFeedback, listFeedbacks } = build([]);

    const summary = await service.get("f1");

    expect(summary).toMatchObject({
      id: "f1",
      athleteName: "Léa",
      athleteAvatar: avatarOf("a1"),
      sessionTitle: "Séance",
      scheduledDate: "2026-09-01",
      coachReadAt: null,
      firstReply: null,
    });
    expect(findFeedback).toHaveBeenCalledWith(expect.objectContaining({ where: { id: "f1" } }));
    expect(listFeedbacks).not.toHaveBeenCalled();
  });

  // Inexistant ou hors scope : la même réponse, l'acteur n'a pas à savoir lequel.
  it("répond 404 pour un débrief que le coach ne lit pas", async () => {
    const { service, findFeedback } = build([]);
    findFeedback.mockResolvedValue(null);

    await expect(service.get("f-autre")).rejects.toBeInstanceOf(NotFoundException);
  });
});

describe("CoachFeedbackService.list — la boîte paginée (#201)", () => {
  const whereOf = (listFeedbacks: ReturnType<typeof vi.fn>) =>
    listFeedbacks.mock.calls[0]?.[0].where.AND[0];

  it("lit une ligne de plus que la page, du plus récemment touché au plus ancien", async () => {
    const { service, listFeedbacks } = build([]);

    await service.list({ ...ALL, limit: 5 });

    expect(listFeedbacks).toHaveBeenCalledWith(
      expect.objectContaining({
        orderBy: [{ updatedAt: "desc" }, { id: "desc" }],
        take: 6,
      }),
    );
  });

  // La ligne de trop dit qu'il en reste : le curseur pointe la dernière gardée, sur `updatedAt`.
  it("rend le curseur de la page suivante, à l'instant de la dernière modification", async () => {
    const { service, listFeedbacks } = build([]);
    const older = { ...FEEDBACK, id: "f0", scheduledSessionId: "s1" };
    listFeedbacks.mockResolvedValue([FEEDBACK, older]);

    const page = await service.list({ ...ALL, limit: 1 });

    expect(page.items.map((item) => item.id)).toEqual(["f1"]);
    expect(decodeCursor(page.nextCursor ?? "")).toEqual({ at: FEEDBACK.updatedAt, id: "f1" });
  });

  it("repart de la position du curseur reçu", async () => {
    const { service, listFeedbacks } = build([]);
    const before = encodeCursor({ at: FEEDBACK.updatedAt, id: "f9" });

    await service.list({ ...ALL, before });

    expect(listFeedbacks.mock.calls[0]?.[0].where.AND[1]).toEqual({
      updatedAt: { lte: FEEDBACK.updatedAt },
      OR: [
        { updatedAt: { lt: FEEDBACK.updatedAt } },
        { updatedAt: FEEDBACK.updatedAt, id: { lt: "f9" } },
      ],
    });
  });

  // « Tous » ne trie rien : ni les athlètes, ni les lectures.
  it("ne filtre rien sur « Tous » sans recherche", async () => {
    const { service, listFeedbacks, athletesOfInbox } = build([]);

    await service.list(ALL);

    expect(whereOf(listFeedbacks)).toEqual({});
    expect(athletesOfInbox).not.toHaveBeenCalled();
  });

  // La lecture est au Coach COURANT (#610) : celle de M ne sort pas le débrief des non-lus de C.
  it("garde sur « Non lus » ce que le coach courant n'a pas lu", async () => {
    const { service, listFeedbacks } = build([]);

    await service.list({ ...ALL, segment: "unread" });

    expect(whereOf(listFeedbacks)).toEqual({ reads: { none: { coachId: "c1" } } });
  });

  /**
   * « Non lu OU sans réponse » (#202), une branche par athlète — et aucune pour le Coach courant,
   * qui ne se répond pas sur ses propres débriefs : « à traiter » s'y réduit à « non lu ». Le sans
   * réponse ne vaut que sur un cycle encore suivi : un suivi terminé ne se répond plus.
   */
  it("garde sur « À traiter » le non-lu, ou le sans réponse d'un autre que l'athlète", async () => {
    const { service, listFeedbacks } = build([]);

    await service.list({ ...ALL, segment: "todo" });

    expect(whereOf(listFeedbacks)).toEqual({
      OR: [
        { reads: { none: { coachId: "c1" } } },
        {
          athleteId: "a1",
          scheduledSession: { plan: { followEndedAt: null } },
          messages: {
            none: {
              type: { notIn: [...FEEDBACK_EVENT_MESSAGE_TYPES] },
              senderId: { not: "a1" },
            },
          },
        },
      ],
    });
  });

  // La recherche, elle, borne les athlètes : seuls ceux qu'elle désigne ont leurs branches.
  it("borne « À traiter » aux athlètes que la recherche désigne", async () => {
    const { service, listFeedbacks } = build([]);

    await service.list({ ...ALL, segment: "todo", q: "lea" });

    expect(whereOf(listFeedbacks).AND[0]).toEqual({ athleteId: { in: ["a1"] } });
    expect(whereOf(listFeedbacks).AND[1].OR).toHaveLength(2);
  });

  // Un curseur illisible est un 400 sur tous les chemins, même quand la recherche ne trouve rien.
  it("refuse un curseur illisible avant même de chercher", async () => {
    const { service, athletesOfInbox } = build([]);

    await expect(service.list({ ...ALL, q: "Zoé", before: "AAAA" })).rejects.toThrow(
      "Curseur de page illisible",
    );
    expect(athletesOfInbox).not.toHaveBeenCalled();
  });

  // « lea » trouve « Léa » : la règle de `searchMatcher`, appliquée aux noms, pas un ILIKE.
  it("cherche le nom de l'athlète sans casse ni accent", async () => {
    const { service, listFeedbacks } = build([]);

    await service.list({ ...ALL, q: "lea" });

    expect(whereOf(listFeedbacks)).toEqual({ AND: [{ athleteId: { in: ["a1"] } }] });
  });

  it("rend une page vide, sans lire la boîte, quand la recherche ne désigne personne", async () => {
    const { service, listFeedbacks } = build([]);

    expect(await service.list({ ...ALL, q: "Zoé" })).toEqual({ items: [], nextCursor: null });
    expect(listFeedbacks).not.toHaveBeenCalled();
  });

  it("rend une page vide quand la boîte n'a aucun débrief", async () => {
    const { service, listFeedbacks } = build([]);
    listFeedbacks.mockResolvedValue([]);

    expect(await service.list(ALL)).toEqual({ items: [], nextCursor: null });
  });
});

describe("CoachFeedbackService.counts (#201)", () => {
  // Aucun débrief : rien à compter, et pas une requête de plus.
  it("rend trois zéros sans rien lire quand la boîte est vide", async () => {
    const { service, athletesOfInbox, countFeedbacks } = build([]);
    athletesOfInbox.mockResolvedValue([]);

    expect(await service.counts()).toEqual({ toProcess: 0, unread: 0, byAthlete: [] });
    expect(countFeedbacks).not.toHaveBeenCalled();
  });

  /**
   * Les non-lus par athlète, et le plus ancien de chacun — départagé par l'id à date égale. Le
   * total des non-lus est leur somme ; « à traiter » est compté à part, par la même règle que le
   * segment.
   */
  it("compte à traiter, les non-lus, et le plus ancien non-lu de chaque athlète", async () => {
    const { service, athletesOfInbox, countFeedbacks, listFeedbacks } = build([]);
    const oldest = new Date("2026-09-01T08:00:00Z");
    athletesOfInbox
      .mockResolvedValueOnce([{ athleteId: "a1" }, { athleteId: "b1" }])
      .mockResolvedValueOnce([
        { athleteId: "a1", _count: { _all: 2 }, _min: { updatedAt: oldest } },
        { athleteId: "b1", _count: { _all: 1 }, _min: { updatedAt: oldest } },
      ]);
    countFeedbacks.mockResolvedValue(4);
    listFeedbacks.mockResolvedValue([
      { id: "f-a", athleteId: "a1" },
      { id: "f-b", athleteId: "a1" },
      { id: "f-c", athleteId: "b1" },
    ]);

    expect(await service.counts()).toEqual({
      toProcess: 4,
      unread: 3,
      byAthlete: [
        { athleteId: "a1", unread: 2, oldestUnreadId: "f-a" },
        { athleteId: "b1", unread: 1, oldestUnreadId: "f-c" },
      ],
    });
    expect(listFeedbacks).toHaveBeenCalledWith({
      where: {
        AND: [
          { reads: { none: { coachId: "c1" } } },
          {
            OR: [
              { athleteId: "a1", updatedAt: oldest },
              { athleteId: "b1", updatedAt: oldest },
            ],
          },
        ],
      },
      orderBy: { id: "asc" },
      select: { id: true, athleteId: true },
    });
  });

  // Lu ou complété entre les deux lectures : le compte reste, le lien se perd un instant — pas un 500.
  it("rend null pour un plus ancien non-lu disparu entre les deux lectures", async () => {
    const { service, athletesOfInbox, listFeedbacks } = build([]);
    const oldest = new Date("2026-09-01T08:00:00Z");
    athletesOfInbox
      .mockResolvedValueOnce([{ athleteId: "a1" }])
      .mockResolvedValueOnce([
        { athleteId: "a1", _count: { _all: 1 }, _min: { updatedAt: oldest } },
      ]);
    listFeedbacks.mockResolvedValue([]);

    expect((await service.counts()).byAthlete).toEqual([
      { athleteId: "a1", unread: 1, oldestUnreadId: null },
    ]);
  });

  it("ne cherche aucun plus ancien quand tout est lu", async () => {
    const { service, athletesOfInbox, countFeedbacks, listFeedbacks } = build([]);
    athletesOfInbox.mockResolvedValueOnce([{ athleteId: "a1" }]).mockResolvedValueOnce([]);
    countFeedbacks.mockResolvedValue(1);

    expect(await service.counts()).toEqual({ toProcess: 1, unread: 0, byAthlete: [] });
    expect(listFeedbacks).not.toHaveBeenCalled();
  });
});
