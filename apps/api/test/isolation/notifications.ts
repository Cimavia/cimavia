import { EMAILABLE_NOTIFICATION_TYPES, Role } from "@cmv/shared";
import { Expo, type ExpoPushMessage } from "expo-server-sdk";
import request from "supertest";
import {
  afterAll,
  beforeAll,
  beforeEach,
  describe,
  expect,
  it,
  type MockInstance,
  vi,
} from "vitest";
import { PrismaService } from "../../src/infra/prisma/prisma.service";
import {
  type Agent,
  billAndPublish,
  idOf,
  inviteFor,
  openWith,
  required,
  signUp,
  signUpWith,
} from "../support/actors";
import { app, baseURL, deliveredMails, sentMails, settleDeliveries } from "../support/app";
import { blocksOf } from "../support/blocks";
import { fromTemplate, inPast, mondayOfCurrentWeek } from "../support/fixtures";
import { deleteAtLatest, publishAtLatest, putAtLatest } from "../support/version";

describe("Tokens de notification push (P4)", () => {
  let coach: Agent;
  let athlete: Agent;
  let other: Agent;

  const TOKEN = "ExponentPushToken[athlete-device-1]";
  // Le secret émis à l'athlète au premier enregistrement — ce que `expo-secure-store` garderait.
  let secret: string;

  beforeAll(async () => {
    coach = await signUp("push-coach@cmv.test", Role.COACH);
    athlete = await signUp("push-athlete@cmv.test", Role.ATHLETE);
    other = await signUp("push-other@cmv.test", Role.ATHLETE);
  });

  // Les deux rôles reçoivent des notifications : la route n'est pas réservée à l'un d'eux.
  it("coach comme athlète enregistrent leur appareil", async () => {
    const asAthlete = await athlete.post("/me/push-tokens").send({ token: TOKEN, platform: "IOS" });
    expect(asAthlete.status).toBe(201);
    expect(asAthlete.body).toMatchObject({ token: TOKEN, platform: "IOS" });

    // Le secret d'installation (#90) est émis ICI, et une seule fois : la base n'en garde que
    // l'empreinte, personne ne pourra le redonner.
    expect(typeof asAthlete.body.installationSecret).toBe("string");
    secret = asAthlete.body.installationSecret;

    const asCoach = await coach
      .post("/me/push-tokens")
      .send({ token: "ExponentPushToken[coach-device]", platform: "ANDROID" });
    expect(asCoach.status).toBe(201);
  });

  // L'app réenregistre son token à chaque démarrage : ce n'est pas un doublon.
  it("réenregistrer le même appareil met la ligne à jour sans réémettre de secret", async () => {
    const again = await athlete
      .post("/me/push-tokens")
      .send({ token: TOKEN, platform: "ANDROID", installationSecret: secret });
    expect(again.status).toBe(201);
    expect(again.body.platform).toBe("ANDROID");
    // `null` dit « garde celui que tu as », et surtout pas « tu n'en as pas ».
    expect(again.body.installationSecret).toBeNull();
  });

  // Chemin de reprise d'un SecureStore effacé : la session prouve déjà que la ligne est à lui.
  it("réémet un secret au propriétaire qui a perdu le sien", async () => {
    const res = await athlete.post("/me/push-tokens").send({ token: TOKEN, platform: "IOS" });

    expect(res.status).toBe(201);
    expect(typeof res.body.installationSecret).toBe("string");
    expect(res.body.installationSecret).not.toBe(secret);
    secret = res.body.installationSecret;
  });

  // Le cœur de #90 : connaître l'adresse ne suffit plus. Sans ce refus, qui connaîtrait le token
  // d'un tiers le priverait de ses notifications (dette P4-3).
  it("refuse la réaffectation à qui ne connaît que le token", async () => {
    const withoutSecret = await other
      .post("/me/push-tokens")
      .send({ token: TOKEN, platform: "IOS" });
    expect(withoutSecret.status).toBe(403);

    const withWrongSecret = await other
      .post("/me/push-tokens")
      .send({ token: TOKEN, platform: "IOS", installationSecret: "z".repeat(43) });
    expect(withWrongSecret.status).toBe(403);

    // Et la victime garde son appareil : le refus n'a rien détaché au passage.
    const stillMine = await athlete
      .post("/me/push-tokens")
      .send({ token: TOKEN, platform: "IOS", installationSecret: secret });
    expect(stillMine.body.installationSecret).toBeNull();
  });

  // Le token est unique en base : sans réaffectation, se reconnecter avec un autre compte sur
  // le même téléphone violerait la contrainte (500). C'est le cas du dev qui teste coach puis
  // athlète sur le même téléphone — il doit continuer de passer.
  it("réaffecte un appareil qui change de main sur preuve d'installation", async () => {
    const handover = await other
      .post("/me/push-tokens")
      .send({ token: TOKEN, platform: "IOS", installationSecret: secret });
    expect(handover.status).toBe(201);
    // Le secret survit à la bascule : le nouveau compte le détient déjà, rien à réémettre.
    expect(handover.body.installationSecret).toBeNull();

    // L'ancien propriétaire ne le révoque plus : la ligne ne lui appartient plus.
    const revokeByPrevious = await athlete.delete(`/me/push-tokens/${TOKEN}`);
    expect(revokeByPrevious.status).toBe(204);
    expect(
      (
        await other
          .post("/me/push-tokens")
          .send({ token: TOKEN, platform: "IOS", installationSecret: secret })
      ).status,
    ).toBe(201);
  });

  // Toutes les lignes d'avant #90 sont dans ce cas. Les refuser condamnerait les appareils de la
  // bêta : on adopte, et le même geste scelle la ligne — la fenêtre se referme d'elle-même.
  it("adopte une ligne héritée sans empreinte, puis la scelle", async () => {
    const legacy = "ExponentPushToken[appareil-herite]";
    const owner = await signUp("push-legacy@cmv.test", Role.ATHLETE);
    await owner.post("/me/push-tokens").send({ token: legacy, platform: "IOS" });
    // Ce qu'est une ligne d'avant #90 : la colonne n'existait pas.
    await app.get(PrismaService).pushToken.update({
      where: { token: legacy },
      data: { installationSecretHash: null },
    });

    const adopted = await other.post("/me/push-tokens").send({ token: legacy, platform: "IOS" });
    expect(adopted.status).toBe(201);
    expect(typeof adopted.body.installationSecret).toBe("string");

    // Scellée : la même requête, rejouée, ne passe plus.
    expect(
      (await owner.post("/me/push-tokens").send({ token: legacy, platform: "IOS" })).status,
    ).toBe(403);
  });

  it("refuse un secret d'installation malformé (400)", async () => {
    const res = await athlete
      .post("/me/push-tokens")
      .send({ token: TOKEN, platform: "IOS", installationSecret: "court" });
    expect(res.status).toBe(400);
  });

  it("refuse un token qui ne pourrait jamais être livré (400)", async () => {
    const res = await athlete.post("/me/push-tokens").send({ token: "bidon", platform: "IOS" });
    expect(res.status).toBe(400);

    const badPlatform = await athlete
      .post("/me/push-tokens")
      .send({ token: "ExponentPushToken[x]", platform: "WEB" });
    expect(badPlatform.status).toBe(400);
  });

  it("révoquer est silencieux sur un token inconnu (une déconnexion n'échoue pas)", async () => {
    const res = await athlete.delete("/me/push-tokens/ExponentPushToken[jamais-vu]");
    expect(res.status).toBe(204);
  });

  // Sans appareil enregistré, l'événement métier réussit quand même : un push est un effet de
  // bord, jamais une transaction (c'est ce qui garde ces e2e verts sans téléphone).
  it("débriefer réussit sans appareil enregistré", async () => {
    const c = await signUp("push-flow-coach@cmv.test", Role.COACH);
    const a = await signUp("push-flow-athlete@cmv.test", Role.ATHLETE);
    const invitation = await inviteFor(c, a);
    const accepted = await a.post(`/invitations/${invitation.body.id}/accept`);

    const monday = mondayOfCurrentWeek();
    const plan = await c.post("/plans").send({
      athleteId: accepted.body[0].athleteId,
      title: "Cycle push",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    const session = await c
      .post(`/plan-weeks/${plan.body.weeks[0].id}/sessions`)
      .send(await fromTemplate(c, { title: "Séance", scheduledDate: monday }));
    expect((await billAndPublish(c, plan.body.id)).status).toBe(200);

    const feedback = await a
      .put(`/me/scheduled-sessions/${session.body.id}/feedback`)
      .send({ content: "RAS" });
    expect(feedback.status).toBe(200);

    // Ajustement en cours de cycle diffusé (CDC §5.7) : notifie l'athlète, sans échouer.
    const adjusted = await putAtLatest(c, `/scheduled-sessions/${session.body.id}`, {
      title: "Séance (ajustée)",
      notes: null,
      scheduledDate: monday,
    });
    expect(adjusted.status).toBe(200);
  });
});

describe("Centre de notifications (#48)", () => {
  let coachA: Agent;
  let athleteA1: Agent;
  let coachB: Agent;
  let athleteB1: Agent;
  let a1Id: string;
  let planId: string;
  let planWeekId: string;
  let sessionId: string;
  let conversationId: string;

  const monday = mondayOfCurrentWeek();
  // `signUp` pose `name = email` : c'est donc l'email qu'on retrouve en `actorName`.
  const COACH_A = "notif-coach-a@cmv.test";
  const ATHLETE_A1 = "notif-athlete-a1@cmv.test";

  type Notif = {
    id: string;
    type: string;
    entityType: string;
    entityId: string;
    actorName: string | null;
    subjectLabel: string | null;
    readAt: string | null;
    createdAt: string;
  };

  const inbox = async (agent: Agent): Promise<Notif[]> =>
    (await agent.get("/me/notifications")).body;
  const unread = async (agent: Agent): Promise<number> =>
    (await agent.get("/me/notifications/unread-count")).body.count;
  // La diffusion émet DEUX notifications d'affilée (cycle + facture) : à la milliseconde près
  // leur ordre relatif n'est pas garanti, on cherche donc par type plutôt que par position.
  const find = async (agent: Agent, type: string): Promise<Notif | undefined> =>
    (await inbox(agent)).find((notification) => notification.type === type);

  beforeAll(async () => {
    coachA = await signUp(COACH_A, Role.COACH);
    athleteA1 = await signUp(ATHLETE_A1, Role.ATHLETE);
    coachB = await signUp("notif-coach-b@cmv.test", Role.COACH);
    athleteB1 = await signUp("notif-athlete-b1@cmv.test", Role.ATHLETE);

    const invitation = await inviteFor(coachA, athleteA1);
    const accepted = await athleteA1.post(`/invitations/${invitation.body.id}/accept`);
    a1Id = accepted.body[0].athleteId;

    const invitationB = await inviteFor(coachB, athleteB1);
    await athleteB1.post(`/invitations/${invitationB.body.id}/accept`);

    const plan = await coachA.post("/plans").send({
      athleteId: a1Id,
      title: "Cycle notifications",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    planId = plan.body.id;
    planWeekId = plan.body.weeks[0].id;
    const session = await coachA
      .post(`/plan-weeks/${planWeekId}/sessions`)
      .send(await fromTemplate(coachA, { title: "Séance test", scheduledDate: monday }));
    sessionId = session.body.id;

    // ⚠️ AUCUN token push n'est enregistré dans ce bloc : tout ce qui suit vérifie donc la trace
    // persistée SEULE, exactement la situation d'un compte qui n'a jamais ouvert le mobile.
    expect((await billAndPublish(coachA, planId)).status).toBe(200);
  });

  it("la diffusion laisse deux traces chez l'athlète : le cycle et sa facture", async () => {
    // L'invitation qui a noué la relation est là aussi, puisqu'elle visait son adresse (#390) :
    // elle ne vient pas de la diffusion, qui est seule mesurée ici.
    const list = (await inbox(athleteA1)).filter((n) => n.type !== "INVITATION_RECEIVED");
    expect(list).toHaveLength(2);

    expect(list.find((n) => n.type === "PLAN_PUBLISHED")).toMatchObject({
      entityType: "PLAN",
      entityId: planId,
      // Le libellé n'est PAS stocké : seulement de quoi le rendre côté client.
      actorName: null,
      subjectLabel: "Cycle notifications",
      readAt: null,
    });
    expect(list.find((n) => n.type === "INVOICE_ISSUED")).toMatchObject({
      entityType: "INVOICE",
      actorName: null,
      subjectLabel: null,
      readAt: null,
    });
  });

  /**
   * Depuis #146, la boîte du coach n'est plus VIDE : l'acceptation de son invitation s'y range.
   * L'assertion porte donc sur ce qu'elle a toujours voulu dire — rien de ce que le coach a
   * lui-même émis — plutôt que sur un total qui ne mesurait cela que par accident.
   */
  it("l'émetteur n'est pas destinataire : le coach n'a rien reçu de sa propre diffusion", async () => {
    const list = await inbox(coachA);
    expect(list.filter((n) => n.type.startsWith("PLAN_"))).toEqual([]);
    expect(list.filter((n) => n.type === "INVOICE_ISSUED")).toEqual([]);
  });

  it("ajuster une séance diffusée notifie l'athlète, avec le titre de la séance", async () => {
    const adjusted = await putAtLatest(coachA, `/scheduled-sessions/${sessionId}`, {
      title: "Séance ajustée",
      notes: null,
      scheduledDate: monday,
    });
    expect(adjusted.status).toBe(200);

    expect(await find(athleteA1, "PLAN_UPDATED")).toMatchObject({
      entityType: "PLAN",
      entityId: planId,
      actorName: null,
      subjectLabel: "Séance ajustée",
    });
  });

  // Ajouter et retirer sont des ajustements au même titre que modifier (CDC §5.7) — et ils ont
  // leur propre type : annoncer « séance modifiée » sur une suppression enverrait l'athlète
  // chercher une séance qui n'existe plus.
  it("ajouter puis retirer une séance d'un cycle diffusé notifie l'athlète", async () => {
    const added = await coachA
      .post(`/plan-weeks/${planWeekId}/sessions`)
      .send(await fromTemplate(coachA, { title: "Séance du jeudi", scheduledDate: monday }));
    expect(added.status).toBe(201);

    expect(await find(athleteA1, "PLAN_SESSION_ADDED")).toMatchObject({
      entityType: "PLAN",
      entityId: planId,
      actorName: null,
      subjectLabel: "Séance du jeudi",
      readAt: null,
    });

    expect((await deleteAtLatest(coachA, `/scheduled-sessions/${added.body.id}`)).status).toBe(204);

    // Le titre est la seule trace qu'il reste de la séance : la ligne, elle, a disparu en base.
    expect(await find(athleteA1, "PLAN_SESSION_REMOVED")).toMatchObject({
      entityType: "PLAN",
      entityId: planId,
      subjectLabel: "Séance du jeudi",
    });
  });

  // Le pendant indispensable : sur un BROUILLON, il n'y a rien à annoncer — le cycle n'existe pas
  // encore pour l'athlète, le prévenir de chaque séance posée serait du bruit pur.
  it("composer un cycle en brouillon ne notifie personne", async () => {
    const draft = await coachA.post("/plans").send({
      athleteId: a1Id,
      title: "Cycle en préparation",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    expect(draft.status).toBe(201);

    const before = (await inbox(athleteA1)).length;
    const session = await coachA
      .post(`/plan-weeks/${draft.body.weeks[0].id}/sessions`)
      .send(await fromTemplate(coachA, { title: "Séance brouillon", scheduledDate: monday }));
    expect(session.status).toBe(201);
    expect((await deleteAtLatest(coachA, `/scheduled-sessions/${session.body.id}`)).status).toBe(
      204,
    );

    expect(await inbox(athleteA1)).toHaveLength(before);
  });

  // LE cas que la persistance rattrape : sans appareil enregistré, le push n'a rien à livrer et
  // l'événement était perdu. C'est la situation normale d'un coach qui travaille sur le web.
  it("un débrief atteint un coach SANS appareil enregistré", async () => {
    const feedback = await athleteA1
      .put(`/me/scheduled-sessions/${sessionId}/feedback`)
      .send({ content: "Bonne séance" });
    expect(feedback.status).toBe(200);

    expect(await find(coachA, "FEEDBACK_RECEIVED")).toMatchObject({
      entityType: "SCHEDULED_SESSION",
      entityId: sessionId,
      actorName: ATHLETE_A1, // un coach suit N athlètes : sans le nom, l'entrée serait opaque
      subjectLabel: "Séance ajustée",
      readAt: null,
    });
  });

  it("un message notifie le destinataire, avec le nom de l'expéditeur", async () => {
    const conversation = await openWith(coachA, a1Id, "athlete");
    conversationId = conversation.body.id;

    const sent = await coachA
      .post(`/conversations/${conversationId}/messages`)
      .send({ type: "TEXT", content: "On se voit jeudi ?" });
    expect(sent.status).toBe(201);

    expect(await find(athleteA1, "MESSAGE_RECEIVED")).toMatchObject({
      entityType: "CONVERSATION",
      entityId: conversationId,
      actorName: COACH_A,
      subjectLabel: null,
    });
  });

  // La trace garde son throttle (N-3) quand le push n'en a plus (#537) : elle part au passage
  // « tout lu » → « non lu », donc une rafale de messages ne produit qu'UNE entrée tant que rien
  // n'est lu. Le push, absent des e2e (aucun appareil), est éprouvé par `message.service.test.ts`.
  it("une rafale de messages ne produit qu'une seule entrée", async () => {
    const before = (await inbox(athleteA1)).filter((n) => n.type === "MESSAGE_RECEIVED").length;
    for (const content of ["et vendredi ?", "ou samedi"]) {
      await coachA
        .post(`/conversations/${conversationId}/messages`)
        .send({ type: "TEXT", content });
    }
    const after = (await inbox(athleteA1)).filter((n) => n.type === "MESSAGE_RECEIVED").length;
    expect(after).toBe(before);
  });

  // Le revers du throttle (#305) : un fil LU le réarme. Sans ça, un seul non-lu resté en base
  // éteindrait push et e-mail de ce fil pour de bon.
  it("lire le fil rouvre la notification du message suivant", async () => {
    const count = async () =>
      (await inbox(athleteA1)).filter((n) => n.type === "MESSAGE_RECEIVED").length;
    const before = await count();

    expect((await athleteA1.post(`/conversations/${conversationId}/read`)).status).toBe(204);
    await coachA
      .post(`/conversations/${conversationId}/messages`)
      .send({ type: "TEXT", content: "finalement dimanche" });

    expect(await count()).toBe(before + 1);
  });

  /**
   * Le bug de #539 : l'avis de débrief, posé au nom de l'athlète, reste non lu chez un coach qui ne
   * passe que par la page Débriefs. Il comptait comme un message de l'athlète, et tout ce que
   * celui-ci écrivait ensuite restait muet — ni push, ni e-mail, ni entrée au centre.
   */
  it("un avis de débrief non lu n'éteint pas le message suivant de l'athlète", async () => {
    const thread = await coachA.get(`/conversations/${conversationId}/messages`);
    // Non lu : posé après la marque de lecture du coach (#611, une marque par participant).
    const { lastReadAt } = required(
      (await coachA.get("/conversations")).body.find(
        (c: { id: string }) => c.id === conversationId,
      ),
      "fil du coach",
    ) as { lastReadAt: string | null };
    const pending = thread.body.items.filter(
      (m: { type: string; createdAt: string }) =>
        m.type === "FEEDBACK_CREATED" && (lastReadAt == null || m.createdAt > lastReadAt),
    );
    expect(pending).toHaveLength(1);
    const count = async () =>
      (await inbox(coachA)).filter((n) => n.type === "MESSAGE_RECEIVED").length;
    const before = await count();

    const sent = await athleteA1
      .post(`/conversations/${conversationId}/messages`)
      .send({ type: "TEXT", content: "Débrief posté, tu me dis ?" });
    expect(sent.status).toBe(201);

    expect(await count()).toBe(before + 1);
  });

  it("le compteur ne compte que les non lues", async () => {
    const list = await inbox(athleteA1);
    expect(await unread(athleteA1)).toBe(list.length);

    const first = required(list[0], "notification à marquer lue");
    const read = await athleteA1.patch(`/me/notifications/${first.id}/read`);
    expect(read.status).toBe(200);
    expect(read.body.readAt).not.toBeNull();
    expect(await unread(athleteA1)).toBe(list.length - 1);
  });

  it("relire une notification déjà lue ne la redate pas", async () => {
    const alreadyRead = (await inbox(athleteA1)).find((n) => n.readAt != null);
    expect(alreadyRead).toBeDefined();

    const again = await athleteA1.patch(`/me/notifications/${alreadyRead?.id}/read`);
    expect(again.status).toBe(200);
    expect(again.body.readAt).toBe(alreadyRead?.readAt);
  });

  it("marquer lue la notification d'un autre est un 404 (le scope ne la voit pas)", async () => {
    const target = required((await inbox(coachA))[0], "notification du coach A");

    expect((await athleteA1.patch(`/me/notifications/${target.id}/read`)).status).toBe(404);
    expect((await coachB.patch(`/me/notifications/${target.id}/read`)).status).toBe(404);
    // Et elle est restée non lue chez son destinataire.
    expect(required((await inbox(coachA))[0], "notification du coach A").readAt).toBeNull();
  });

  it("« tout marquer comme lu » vide le badge sans rien supprimer", async () => {
    const total = (await inbox(athleteA1)).length;
    expect(await unread(athleteA1)).toBeGreaterThan(0);

    const res = await athleteA1.post("/me/notifications/read-all");
    expect(res.status).toBe(204);
    expect(await unread(athleteA1)).toBe(0);
    expect(await inbox(athleteA1)).toHaveLength(total);
  });

  it("isolation : un tiers ne voit aucune notification des autres", async () => {
    // L'athlète B a UNE entrée : l'invitation de son propre coach, qui visait son adresse (#390).
    expect((await inbox(athleteB1)).map((n) => n.type)).toEqual(["INVITATION_RECEIVED"]);
    expect(await unread(athleteB1)).toBe(1);
    // Le coach B a UNE entrée, et une seule : son propre athlète l'a rejoint (#146). Rien de ce
    // qui s'est passé chez A — c'est bien l'isolation qu'on mesure, pas une boîte vide.
    expect((await inbox(coachB)).map((n) => n.type)).toEqual(["INVITATION_ACCEPTED"]);
  });
});

/**
 * #98 : la rafale se lit en base — c'est la requête, ici, qu'on éprouve contre le vrai Postgres (la
 * règle pure et ses bornes de temps le sont en unitaire). Le seul bloc où l'athlète a un appareil :
 * Expo est intercepté au niveau du SDK, aucun push ne quitte la machine.
 */
describe("Rafale d'ajustements d'un cycle diffusé (#98)", () => {
  const DEVICE = "ExponentPushToken[rafale-athlete]";
  let coach: Agent;
  let athlete: Agent;
  let athleteId: string;
  const monday = mondayOfCurrentWeek();
  let sendPush: MockInstance<Expo["sendPushNotificationsAsync"]>;
  // Tenus par l'implémentation de l'espion et non relus dans `mock.calls`, qui a perdu en route un
  // envoi parti en même temps qu'un autre (la diffusion et sa facture).
  const sent: ExpoPushMessage[] = [];
  /** Posée, elle retient chaque push en route jusqu'à ce qu'on la lève. */
  let heldPushes: Promise<void> | null = null;
  /** Le type dont Expo refuse chaque envoi — un push refusé ne part pas, et n'est pas noté. */
  let refusedType: string | null = null;

  type Cycle = { planId: string; planWeekId: string };
  type PlanPush = { type: string; notificationId: string | undefined };

  /** Les push d'un cycle partis vers l'appareil de l'athlète, dans l'ordre. */
  const pushesOf = async ({ planId }: Cycle): Promise<PlanPush[]> => {
    await settleDeliveries();
    return sent
      .filter((message) => message.to === DEVICE && message.data?.planId === planId)
      .map((message) => ({
        type: String(message.data?.type),
        notificationId: message.data?.notificationId as string | undefined,
      }));
  };
  const typesPushed = async (cycle: Cycle) => (await pushesOf(cycle)).map((push) => push.type);
  const tracesOf = async ({ planId }: Cycle): Promise<{ id: string; type: string }[]> =>
    (await athlete.get("/me/notifications")).body.filter(
      (notification: { entityId: string }) => notification.entityId === planId,
    );
  const addSession = async ({ planWeekId }: Cycle, title: string): Promise<string> => {
    const added = await coach
      .post(`/plan-weeks/${planWeekId}/sessions`)
      .send(await fromTemplate(coach, { title, scheduledDate: monday }));
    expect(added.status).toBe(201);
    return added.body.id;
  };
  const publishedCycle = async (title: string): Promise<Cycle> => {
    const plan = await coach.post("/plans").send({
      athleteId,
      title,
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    const cycle = { planId: plan.body.id, planWeekId: plan.body.weeks[0].id };
    await addSession(cycle, "Séance de départ");
    expect((await billAndPublish(coach, cycle.planId)).status).toBe(200);
    return cycle;
  };
  /** Joue le geste pendant que chaque push reste retenu en route, puis les relâche. */
  const withPushesHeld = async <T>(gesture: () => Promise<T>): Promise<T> => {
    let release = () => {};
    heldPushes = new Promise((resolve) => {
      release = resolve;
    });
    try {
      return await gesture();
    } finally {
      heldPushes = null;
      release();
    }
  };
  const publishedThenAdjusted = (title: string) =>
    withPushesHeld(async () => {
      const cycle = await publishedCycle(title);
      await addSession(cycle, "Séance ajoutée aussitôt");
      return cycle;
    });
  const registerDevice = async () =>
    expect([200, 201]).toContain(
      (await athlete.post("/me/push-tokens").send({ token: DEVICE, platform: "ANDROID" })).status,
    );

  beforeAll(async () => {
    sendPush = vi
      .spyOn(Expo.prototype, "sendPushNotificationsAsync")
      .mockImplementation(async (chunk) => {
        if (heldPushes != null) await heldPushes;
        if (chunk.some((message) => message.data?.type === refusedType)) {
          return chunk.map(() => ({ status: "error", message: "refusé" }) as const);
        }
        sent.push(...chunk);
        return chunk.map(() => ({ status: "ok", id: "ticket" }) as const);
      });
    coach = await signUp("rafale-coach@cmv.test", Role.COACH);
    athlete = await signUp("rafale-athlete@cmv.test", Role.ATHLETE);
    const invitation = await inviteFor(coach, athlete);
    const accepted = await athlete.post(`/invitations/${invitation.body.id}/accept`);
    athleteId = accepted.body[0].athleteId;
  });

  afterAll(() => {
    sendPush.mockRestore();
  });

  describe("un cycle remanié", () => {
    let cycle: Cycle;

    beforeAll(async () => {
      await registerDevice();
      cycle = await publishedCycle("Cycle remanié");
    });

    it("une semaine remaniée d'affilée vibre une fois, et le centre garde chaque ajustement", async () => {
      await addSession(cycle, "Séance du mardi");
      await addSession(cycle, "Séance du jeudi");

      // Le push de la diffusion, encore non lu, a ouvert la rafale : les deux ajouts se taisent.
      expect(await typesPushed(cycle)).toEqual(["PLAN_PUBLISHED"]);
      expect((await tracesOf(cycle)).map((n) => n.type).sort()).toEqual([
        "PLAN_PUBLISHED",
        "PLAN_SESSION_ADDED",
        "PLAN_SESSION_ADDED",
      ]);
    });

    // Le geste de l'app : toucher le push marque lue la ligne dont il porte l'id. Les ajouts muets
    // restent non lus — et pourtant l'athlète a rechargé son cycle : la suite doit le prévenir.
    it("toucher le push réarme le suivant, qui annonce le retrait pour ce qu'il est", async () => {
      const [published] = await pushesOf(cycle);
      const publishedTrace = (await tracesOf(cycle)).find((n) => n.type === "PLAN_PUBLISHED");
      expect(published?.notificationId).toBe(publishedTrace?.id);
      expect(
        (await athlete.patch(`/me/notifications/${published?.notificationId}/read`)).status,
      ).toBe(200);

      const removedId = await addSession(cycle, "Séance retirée");
      const added = (await pushesOf(cycle)).at(-1);
      expect(added?.type).toBe("PLAN_SESSION_ADDED");
      expect(added?.notificationId).toBe((await tracesOf(cycle))[0]?.id);
      expect((await deleteAtLatest(coach, `/scheduled-sessions/${removedId}`)).status).toBe(204);

      // Le push de l'ajout a rouvert une rafale non lue : le retrait qui suit se tait à son tour.
      expect(await typesPushed(cycle)).toEqual(["PLAN_PUBLISHED", "PLAN_SESSION_ADDED"]);
      expect((await tracesOf(cycle)).map((n) => n.type)).toContain("PLAN_SESSION_REMOVED");
    });
  });

  // La rafale s'ouvre à l'écriture de la trace, dans la requête, et non au départ du push, qui suit
  // la réponse : retenu en route, le push de la diffusion tait déjà l'ajustement qui le suit de près.
  it("un push encore en route tait l'ajustement qui le suit de près", async () => {
    await registerDevice();
    const cycle = await publishedThenAdjusted("Cycle pressé");

    expect(await typesPushed(cycle)).toEqual(["PLAN_PUBLISHED"]);
  });

  // L'ajustement a attendu le push de la diffusion ; Expo le refuse : personne n'a été prévenu, et
  // l'ajustement doit le faire au lieu de se taire derrière un push qui n'est jamais parti.
  it("un push refusé après avoir fait attendre la suite ne la tait pas", async () => {
    await registerDevice();
    refusedType = "PLAN_PUBLISHED";
    try {
      const cycle = await publishedThenAdjusted("Cycle refusé");
      expect(await typesPushed(cycle)).toEqual(["PLAN_SESSION_ADDED"]);
    } finally {
      refusedType = null;
    }
  });

  // Seul un push PARTI date sa ligne : diffusé avant que l'athlète ait un appareil, le cycle n'a
  // prévenu personne, et son premier ajustement doit prévenir.
  it("une diffusion dont le push n'est pas parti ne tait pas l'ajustement suivant", async () => {
    expect((await athlete.delete(`/me/push-tokens/${DEVICE}`)).status).toBe(204);
    const cycle = await publishedCycle("Cycle sans appareil");
    expect(await typesPushed(cycle)).toEqual([]);

    await registerDevice();
    await addSession(cycle, "Séance du vendredi");

    expect(await typesPushed(cycle)).toEqual(["PLAN_SESSION_ADDED"]);
  });
});

describe("Compteur de notifications ventilé par espace (#176)", () => {
  const monday = mondayOfCurrentWeek();

  /**
   * Un compte à double capacité reçoit des deux côtés : un cycle diffusé par SON coach (athlète)
   * et un débrief écrit par SON athlète (coach). Le total ne dit pas où — la ventilation, si.
   * Sans elle, le basculeur d'espace ne peut pas signaler l'univers qu'on ne regarde pas.
   */
  it("range chaque notification dans l'espace où elle se lit", async () => {
    const myCoach = await signUpWith("vent-coach@cmv.test", { isCoach: true, isAthlete: false });
    const dual = await signUpWith("vent-dual@cmv.test", { isCoach: true, isAthlete: true });
    const myAthlete = await signUpWith("vent-athlete@cmv.test", {
      isCoach: false,
      isAthlete: true,
    });

    // `dual` est l'athlète de `myCoach`…
    const toDual = await inviteFor(myCoach, dual);
    const dualId = (await dual.post(`/invitations/${toDual.body.id}/accept`)).body[0].athleteId;
    // … et le coach de `myAthlete`.
    const toAthlete = await inviteFor(dual, myAthlete);
    const athleteId = (await myAthlete.post(`/invitations/${toAthlete.body.id}/accept`)).body[0]
      .athleteId;

    // Côté ATHLÈTE : son coach lui diffuse un cycle (cycle + facture émise = 2 entrées).
    const received = await myCoach.post("/plans").send({
      athleteId: dualId,
      title: "Cycle reçu",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    expect((await billAndPublish(myCoach, received.body.id)).status).toBe(200);

    // Côté COACH : son athlète lui écrit un débrief.
    const exercise = await dual.post("/exercises").send({ title: "Gainage" });
    const template = await dual
      .post("/sessions")
      .send({ title: "Séance suivie", blocks: blocksOf(exercise.body.id) });
    const plan = await dual.post("/plans").send({
      athleteId,
      title: "Cycle donné",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    const scheduled = await dual
      .post(`/plan-weeks/${plan.body.weeks[0].id}/sessions`)
      .send({ sourceSessionId: template.body.id, scheduledDate: monday });
    expect((await billAndPublish(dual, plan.body.id)).status).toBe(200);
    expect(
      (
        await myAthlete
          .put(`/me/scheduled-sessions/${scheduled.body.id}/feedback`)
          .send({ content: "Fait" })
      ).status,
    ).toBe(200);

    const unread = await dual.get("/me/notifications/unread-count");
    expect(unread.status).toBe(200);
    // Reçu en athlète : l'invitation de `myCoach` (#390), le cycle diffusé, la facture émise. Reçu
    // en coach : `myAthlete` qui l'a rejoint (#146), puis son débrief. Les cinq se rangent des
    // deux côtés sans se mélanger.
    expect(unread.body.athlete).toBe(3);
    expect(unread.body.coach).toBe(2);
    expect(unread.body.count).toBe(5);
  });

  /**
   * Le seul chemin qui interroge VRAIMENT `Conversation` pour ventiler : il faut un compte à double
   * capacité ET au moins un message non lu. Sans message, `unreadMessagesByCapability` sort avant
   * d'y toucher — c'est exactement le trou par lequel un 500 est passé en production de dev.
   */
  it("ventile les messages non lus d'un compte à double capacité", async () => {
    const dual = await signUpWith("vent-msg-dual@cmv.test", { isCoach: true, isAthlete: true });
    const myAthlete = await signUp("vent-msg-athlete@cmv.test", Role.ATHLETE);
    const invitation = await inviteFor(dual, myAthlete);
    const accepted = await myAthlete.post(`/invitations/${invitation.body.id}/accept`);
    expect(accepted.status).toBe(201);

    // L'athlète écrit à son coach : le coach (donc `dual`) reçoit un MESSAGE_RECEIVED non lu.
    const thread = await openWith(myAthlete, accepted.body[0].coachId, "coach");
    expect(thread.status).toBe(201);
    expect(
      (
        await myAthlete
          .post(`/conversations/${thread.body.id}/messages`)
          .send({ type: "TEXT", content: "Une question sur la séance" })
      ).status,
    ).toBe(201);

    const unread = await dual.get("/me/notifications/unread-count");
    expect(unread.status).toBe(200);
    // Le message tombe du côté COACH : c'est là que `dual` tient ce fil. Il s'ajoute à l'athlète
    // qui vient de le rejoindre (#146), reçu du même côté — rien ne passe côté athlète.
    expect(unread.body).toMatchObject({ coach: 2, athlete: 0, count: 2 });
  });

  // Un compte mono-capacité voit tout d'un seul côté : la ventilation ne lui coûte rien et ne
  // change pas son total, que la cloche lit toujours.
  it("range tout du seul côté d'un compte mono-capacité", async () => {
    const coach = await signUpWith("vent-solo-coach@cmv.test", {
      isCoach: true,
      isAthlete: false,
    });
    const athlete = await signUp("vent-solo-athlete@cmv.test", Role.ATHLETE);
    const invitation = await inviteFor(coach, athlete);
    const accepted = await athlete.post(`/invitations/${invitation.body.id}/accept`);
    const id = accepted.body[0].athleteId;

    const plan = await coach.post("/plans").send({
      athleteId: id,
      title: "Cycle simple",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    expect((await billAndPublish(coach, plan.body.id)).status).toBe(200);

    // L'invitation reçue (#390), le cycle, la facture : tout côté athlète.
    const unread = await athlete.get("/me/notifications/unread-count");
    expect(unread.body).toMatchObject({ coach: 0, athlete: 3, count: 3 });

    // Et l'autre moitié : un message reçu par un coach SANS capacité athlète reste côté coach,
    // sans qu'on ait à demander aux fils de quel côté il le tient.
    const thread = await openWith(athlete, accepted.body[0].coachId, "coach");
    expect(
      (
        await athlete
          .post(`/conversations/${thread.body.id}/messages`)
          .send({ type: "TEXT", content: "Reçu, merci" })
      ).status,
    ).toBe(201);
    // L'athlète qui l'a rejoint (#146), puis son message.
    const coachUnread = await coach.get("/me/notifications/unread-count");
    expect(coachUnread.body).toMatchObject({ coach: 2, athlete: 0, count: 2 });
  });
});

describe("Filtre du centre par catégorie (#694)", () => {
  let coach: Agent;
  let athlete: Agent;

  type Entry = { id: string; type: string; readAt: string | null };

  const inbox = async (agent: Agent, category?: string): Promise<Entry[]> =>
    (await agent.get("/me/notifications").query(category == null ? {} : { category })).body;
  const types = async (agent: Agent, category?: string): Promise<string[]> =>
    (await inbox(agent, category)).map((entry) => entry.type).sort();
  const unreadTypes = async (agent: Agent): Promise<string[]> =>
    (await inbox(agent))
      .filter((entry) => entry.readAt == null)
      .map((entry) => entry.type)
      .sort();

  /**
   * Une entrée par catégorie, ou presque, de chaque côté : le coach reçoit l'acceptation, le
   * débrief et un rappel dû ; l'athlète l'invitation, le cycle et sa facture.
   */
  beforeAll(async () => {
    coach = await signUp("filter-coach@cmv.test", Role.COACH);
    athlete = await signUp("filter-athlete@cmv.test", Role.ATHLETE);
    const invitation = await inviteFor(coach, athlete);
    const accepted = await athlete.post(`/invitations/${invitation.body.id}/accept`);

    const monday = mondayOfCurrentWeek();
    const plan = await coach.post("/plans").send({
      athleteId: accepted.body[0].athleteId,
      title: "Cycle filtré",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    const session = await coach
      .post(`/plan-weeks/${plan.body.weeks[0].id}/sessions`)
      .send(await fromTemplate(coach, { title: "Séance filtrée", scheduledDate: monday }));
    expect((await billAndPublish(coach, plan.body.id)).status).toBe(200);
    await athlete
      .put(`/me/scheduled-sessions/${session.body.id}/feedback`)
      .send({ content: "Séance faite" });
    await coach
      .post("/reminders")
      .send({ entityType: "PLAN", entityId: plan.body.id, dueAt: inPast(1), note: "Relancer" });
  });

  it("sans catégorie, le centre rend ses deux sources", async () => {
    expect(await types(coach)).toEqual([
      "FEEDBACK_RECEIVED",
      "INVITATION_ACCEPTED",
      "REMINDER_DUE",
    ]);
  });

  it("une catégorie ne rend que ses types, rappels compris", async () => {
    expect(await types(coach, "FEEDBACK")).toEqual(["FEEDBACK_RECEIVED"]);
    expect(await types(coach, "INVITATION")).toEqual(["INVITATION_ACCEPTED"]);
    expect(await types(coach, "REMINDER")).toEqual(["REMINDER_DUE"]);
    expect(await types(athlete, "PLANNING")).toEqual(["PLAN_PUBLISHED"]);
    expect(await types(athlete, "BILLING")).toEqual(["INVOICE_ISSUED"]);
    expect(await types(coach, "BILLING")).toEqual([]);
  });

  // `Reminder` n'a aucun scope athlète : le lire pour lui lèverait. La catégorie est valide, elle
  // n'a simplement rien à lui rendre — et rien à éteindre.
  it("un athlète qui demande les rappels reçoit une liste vide, pas un 500", async () => {
    const before = await unreadTypes(athlete);

    const list = await athlete.get("/me/notifications").query({ category: "REMINDER" });
    expect(list.status).toBe(200);
    expect(list.body).toEqual([]);

    const readAll = await athlete.post("/me/notifications/read-all").send({ category: "REMINDER" });
    expect(readAll.status).toBe(204);
    expect(await unreadTypes(athlete)).toEqual(before);
  });

  it("« tout marquer lu » filtré n'éteint que sa catégorie, rappels compris", async () => {
    const res = await coach.post("/me/notifications/read-all").send({ category: "FEEDBACK" });
    expect(res.status).toBe(204);
    // Le rappel dû reste allumé : hors « Rappels », `markAllDueRead` n'est pas appelé.
    expect(await unreadTypes(coach)).toEqual(["INVITATION_ACCEPTED", "REMINDER_DUE"]);
    expect((await coach.get("/me/notifications/unread-count")).body.count).toBe(2);

    await coach.post("/me/notifications/read-all").send({ category: "REMINDER" });
    expect(await unreadTypes(coach)).toEqual(["INVITATION_ACCEPTED"]);
  });

  it("refuse une catégorie inconnue, sur la liste comme sur le marquage", async () => {
    expect((await coach.get("/me/notifications").query({ category: "PLAN" })).status).toBe(400);
    const readAll = await coach.post("/me/notifications/read-all").send({ category: "PLAN" });
    expect(readAll.status).toBe(400);
    expect(await unreadTypes(coach)).toEqual(["INVITATION_ACCEPTED"]);
  });
});

describe("Notifications par e-mail : opt-in, isolation et envoi (#65)", () => {
  let coach: Agent;
  let athlete: Agent;
  let otherAthlete: Agent;
  let athleteId: string;

  const monday = mondayOfCurrentWeek();
  const COACH = "mail-coach@cmv.test";
  const ATHLETE = "mail-athlete@cmv.test";
  const OTHER = "mail-other@cmv.test";

  type Preference = { type: string; enabled: boolean };

  const preferences = async (agent: Agent): Promise<Preference[]> =>
    (await agent.get("/me/notification-preferences")).body;
  const enabledOf = (grid: Preference[]): string[] =>
    grid.filter((row) => row.enabled).map((row) => row.type);

  /** Un cycle prêt à diffuser, avec sa semaine — la diffusion émet cycle PUIS facture. */
  async function draftPlan(title: string): Promise<string> {
    const plan = await coach.post("/plans").send({
      athleteId,
      title,
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    expect(plan.status).toBe(201);
    return plan.body.id;
  }

  beforeAll(async () => {
    coach = await signUp(COACH, Role.COACH);
    athlete = await signUp(ATHLETE, Role.ATHLETE);
    otherAthlete = await signUp(OTHER, Role.ATHLETE);

    const invitation = await inviteFor(coach, athlete);
    const accepted = await athlete.post(`/invitations/${invitation.body.id}/accept`);
    athleteId = accepted.body[0].athleteId;
  });

  beforeEach(() => {
    sentMails.length = 0;
  });

  it("ne propose que les types envoyables, tous éteints par défaut", async () => {
    const grid = await preferences(athlete);

    expect(grid.map((row) => row.type)).toEqual([...EMAILABLE_NOTIFICATION_TYPES]);
    // L'opt-in EST le comportement par défaut : un compte qui n'a jamais rien réglé ne reçoit rien.
    expect(enabledOf(grid)).toEqual([]);
  });

  it("remplace l'ensemble activé et le relit à l'identique", async () => {
    const put = await athlete
      .put("/me/notification-preferences")
      .send({ enabled: ["PLAN_PUBLISHED", "MESSAGE_RECEIVED"] });

    expect(put.status).toBe(200);
    expect(enabledOf(put.body).sort()).toEqual(["MESSAGE_RECEIVED", "PLAN_PUBLISHED"]);
    expect(enabledOf(await preferences(athlete)).sort()).toEqual([
      "MESSAGE_RECEIVED",
      "PLAN_PUBLISHED",
    ]);
  });

  // Le geste « je coupe tout » : c'est un `notIn: []` côté Prisma, qui supprime bien tout.
  it("coupe tout sur une liste vide", async () => {
    await athlete.put("/me/notification-preferences").send({ enabled: ["PLAN_PUBLISHED"] });

    const put = await athlete.put("/me/notification-preferences").send({ enabled: [] });

    expect(put.status).toBe(200);
    expect(enabledOf(put.body)).toEqual([]);
    expect(enabledOf(await preferences(athlete))).toEqual([]);
  });

  /**
   * Le refus vient du SCHÉMA, avant toute écriture. Les ajustements de cycle arrivent par rafales,
   * et #98 n'en a groupé que le push : les autoriser mettrait trois e-mails dans une boîte pour
   * trois séances ajoutées au même cycle.
   */
  it("refuse un type que le produit n'envoie pas par e-mail", async () => {
    const put = await athlete
      .put("/me/notification-preferences")
      .send({ enabled: ["PLAN_SESSION_ADDED"] });

    expect(put.status).toBe(400);
    expect(enabledOf(await preferences(athlete))).toEqual([]);
  });

  it("les réglages d'un compte sont invisibles et intacts pour un autre", async () => {
    await athlete.put("/me/notification-preferences").send({ enabled: ["PLAN_PUBLISHED"] });

    expect(enabledOf(await preferences(otherAthlete))).toEqual([]);
    expect(enabledOf(await preferences(coach))).toEqual([]);
    // Et l'écriture du voisin ne défait pas la sienne.
    await otherAthlete.put("/me/notification-preferences").send({ enabled: [] });
    expect(enabledOf(await preferences(athlete))).toEqual(["PLAN_PUBLISHED"]);
  });

  it("un compte non authentifié n'atteint ni la lecture ni l'écriture", async () => {
    const anonymous = request.agent(baseURL);
    expect((await anonymous.get("/me/notification-preferences")).status).toBe(401);
    expect((await anonymous.put("/me/notification-preferences").send({ enabled: [] })).status).toBe(
      401,
    );
  });

  // Le cœur de l'opt-in : sans réglage, la diffusion notifie et pousse, mais n'écrit à personne.
  it("préférence à off : la diffusion n'envoie AUCUN e-mail", async () => {
    await athlete.put("/me/notification-preferences").send({ enabled: [] });
    const planId = await draftPlan("Cycle sans e-mail");

    expect((await billAndPublish(coach, planId)).status).toBe(200);

    expect(await deliveredMails()).toEqual([]);
    // La trace persistée, elle, existe bien : l'e-mail est un canal de plus, pas à la place.
    expect((await athlete.get("/me/notifications")).body.length).toBeGreaterThan(0);
  });

  /**
   * Préférence à on, et sur UN SEUL type. La diffusion émet deux notifications — cycle puis
   * facture : un seul e-mail doit partir. C'est ce qui prouve que le filtre est par type et non
   * un simple interrupteur global.
   */
  it("préférence à on : un e-mail part, et seulement pour le type activé", async () => {
    await athlete.put("/me/notification-preferences").send({ enabled: ["PLAN_PUBLISHED"] });
    const planId = await draftPlan("Cycle avec e-mail");

    expect((await billAndPublish(coach, planId)).status).toBe(200);

    expect(await deliveredMails()).toHaveLength(1);
    const mail = required(sentMails[0], "e-mail de diffusion");
    expect(mail.to).toBe(ATHLETE);
    expect(mail.subject).toContain("Cycle avec e-mail");
    // Le corps texte accompagne toujours le HTML : sans lui, plus de messages sont classés
    // indésirables, et certains clients n'affichent rien.
    expect(mail.text.length).toBeGreaterThan(0);
    expect(mail.html).toContain("</html>");
  });

  /**
   * L'émetteur n'est jamais son propre destinataire (#14). La garde vit dans `emit`, donc
   * l'e-mail en hérite — mais rien ne le dit au lecteur du code de l'e-mail, d'où ce test.
   */
  it("un coach qui se coache lui-même ne s'écrit pas", async () => {
    const solo = await signUpWith("mail-solo@cmv.test", { isCoach: true, isAthlete: true });
    const self = await solo.get("/athletes");
    const selfId = required(
      self.body.find((row: { isSelf: boolean }) => row.isSelf),
      "relation d'auto-coaching",
    ).athleteId;
    await solo.put("/me/notification-preferences").send({ enabled: ["PLAN_PUBLISHED"] });

    const plan = await solo.post("/plans").send({
      athleteId: selfId,
      title: "Cycle pour moi",
      startDate: monday,
      weeks: [{ type: "TRAINING" }],
    });
    expect((await publishAtLatest(solo, plan.body.id)).status).toBe(200);

    expect(await deliveredMails()).toEqual([]);
  });
});

/**
 * La rétention des notifications lues (#76, dette N-2), au passage du tick. Six mois après la
 * LECTURE, une notification part ; une non-lue reste, quelle que soit son ancienneté. Le temps ne
 * se simule pas : les lignes sont posées en base avec leurs dates, la purge ne regarde que `readAt`.
 */
describe("Rétention des notifications lues (#76)", () => {
  const prisma = () => app.get(PrismaService);
  const ids = { oldRead: "", oldUnread: "", recentRead: "", oldCreatedRecentlyRead: "" };
  let purged: number;

  beforeAll(async () => {
    const athlete = await signUp("retention-athlete@cmv.test", Role.ATHLETE);
    const recipientId = await idOf(athlete);
    const sevenMonthsAgo = new Date(Date.now() - 210 * 86_400_000);
    const yesterday = new Date(Date.now() - 86_400_000);
    const rows = {
      oldRead: { createdAt: sevenMonthsAgo, readAt: sevenMonthsAgo },
      oldUnread: { createdAt: sevenMonthsAgo, readAt: null },
      recentRead: { createdAt: yesterday, readAt: yesterday },
      // Reçue il y a sept mois, ouverte hier : les six mois courent depuis la lecture.
      oldCreatedRecentlyRead: { createdAt: sevenMonthsAgo, readAt: yesterday },
    };
    for (const [key, dates] of Object.entries(rows)) {
      const row = await prisma().notification.create({
        data: {
          recipientId,
          type: "PLAN_PUBLISHED",
          entityType: "PLAN",
          entityId: `retention-${key}`,
          ...dates,
        },
      });
      ids[key as keyof typeof ids] = row.id;
    }

    const res = await request(baseURL)
      .post("/internal/reminders/tick")
      .set("x-cimavia-tick-secret", "e2e-tick-secret-not-for-production");
    expect(res.status).toBe(200);
    purged = res.body.purgedNotifications;
  });

  const exists = async (id: string) => (await prisma().notification.count({ where: { id } })) === 1;

  it("purge une notification lue depuis plus de six mois", async () => {
    expect(await exists(ids.oldRead)).toBe(false);
    expect(purged).toBeGreaterThanOrEqual(1);
  });

  it("garde une notification non lue, même reçue il y a plus de six mois", async () => {
    expect(await exists(ids.oldUnread)).toBe(true);
  });

  it("garde une notification lue récemment, même reçue il y a longtemps", async () => {
    expect(await exists(ids.recentRead)).toBe(true);
    expect(await exists(ids.oldCreatedRecentlyRead)).toBe(true);
  });
});
