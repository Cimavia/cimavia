import { describe, expect, it } from "vitest";
import {
  NOTIFICATION_ENTITY_TYPE,
  NotificationCategory,
  NotificationEntityType,
  NotificationType,
  type PersistedNotificationType,
} from "../dto/notification.schema";
import {
  capabilityOfMessage,
  capabilityOfNotification,
  notificationCategoriesFor,
  notificationFilterChoices,
  notificationOpeningCapability,
  notificationSubject,
  notificationTypesOf,
  pushNotificationIdOf,
  pushPayloadOf,
  pushTargetOf,
} from "./notification.util";

describe("capabilityOfNotification", () => {
  /**
   * Le titre se déduit du TYPE parce qu'il détermine de quel côté de la relation on se trouve :
   * on reçoit un cycle diffusé parce qu'on s'entraîne dessus, un débrief parce qu'on coache.
   */
  it("range côté athlète tout ce qui concerne son entraînement", () => {
    for (const type of [
      NotificationType.PLAN_PUBLISHED,
      NotificationType.PLAN_UPDATED,
      NotificationType.PLAN_SESSION_ADDED,
      NotificationType.PLAN_SESSION_REMOVED,
      NotificationType.PLAN_SESSIONS_REORDERED,
      NotificationType.PLAN_RESCHEDULED,
      NotificationType.INVOICE_ISSUED,
    ]) {
      expect(capabilityOfNotification(type)).toBe("athlete");
    }
  });

  it("range côté coach le débrief reçu et le rappel dû", () => {
    expect(capabilityOfNotification(NotificationType.FEEDBACK_RECEIVED)).toBe("coach");
    expect(capabilityOfNotification(NotificationType.REMINDER_DUE)).toBe("coach");
  });

  /**
   * Les trois temps d'une invitation (#146) se partagent entre les deux espaces, et c'est ce que
   * ce test fige : l'invitation elle-même est reçue en athlète (c'est la capacité qu'elle propose
   * d'exercer), les deux réponses en coach (c'est lui qui l'a émise). Les ranger tous du même côté
   * ferait clignoter la pastille de l'espace où il n'y a rien à faire.
   */
  it("sépare l'invitation reçue de ses deux réponses", () => {
    expect(capabilityOfNotification(NotificationType.INVITATION_RECEIVED)).toBe("athlete");
    expect(capabilityOfNotification(NotificationType.INVITATION_ACCEPTED)).toBe("coach");
    expect(capabilityOfNotification(NotificationType.INVITATION_DECLINED)).toBe("coach");
  });

  // Le Coach qui rejoint une entreprise (#602) s'annonce à ses athlètes, dans leur espace.
  it("range l'arrivée d'un Coach d'entreprise côté athlète", () => {
    expect(capabilityOfNotification(NotificationType.ORGANIZATION_COACH_JOINED)).toBe("athlete");
  });

  // Une entreprise n'invite que des Coachs (#601) : l'invitation se range dans leur espace.
  it("range l'invitation d'une entreprise côté Coach", () => {
    expect(capabilityOfNotification(NotificationType.ORGANIZATION_INVITATION_RECEIVED)).toBe(
      "coach",
    );
  });

  /**
   * Le message est le seul type indécidable : les deux côtés d'un fil en reçoivent. Rendre « coach »
   * par défaut rangerait la moitié des messages du mauvais côté — mieux vaut ne pas répondre et
   * laisser l'appelant résoudre depuis la conversation.
   */
  it("ne tranche pas pour un message", () => {
    expect(capabilityOfNotification(NotificationType.MESSAGE_RECEIVED)).toBeNull();
  });

  // Fail closed : un type inconnu (API plus récente que ce client) ne se range nulle part plutôt
  // que d'être compté du mauvais côté.
  it("ne range nulle part un type qu'elle ne connaît pas", () => {
    expect(capabilityOfNotification("SOMETHING_NEW" as NotificationType)).toBeNull();
  });

  // Un nom hérité du prototype n'est pas un type : une lecture nue de la table le prendrait pour
  // une entrée et rendrait une fonction.
  it("ne prend pas un nom du prototype pour un type", () => {
    expect(capabilityOfNotification("toString" as NotificationType)).toBeNull();
  });

  /**
   * Le balayage de l'enum (#359) : le message est le SEUL type sans titre. Un type ajouté à la table
   * avec `null` pour faire compiler tomberait dans `ambiguous`, sur aucune pastille par espace — ce
   * test le refuse. Un type absent de la table, lui, est refusé par le typecheck.
   */
  it("donne un titre à chaque type sauf le message", () => {
    const untitled = Object.values(NotificationType).filter(
      (type) => capabilityOfNotification(type) == null,
    );
    expect(untitled).toEqual([NotificationType.MESSAGE_RECEIVED]);
  });
});

describe("notificationOpeningCapability", () => {
  const BOTH = { isCoach: true, isAthlete: true, isCompany: false };
  const ATHLETE_ONLY = { isCoach: false, isAthlete: true, isCompany: false };

  /**
   * Le centre liste tout ce que le compte a reçu, des deux côtés : c'est le TYPE qui dit sous quel
   * titre l'ouvrir, quel que soit celui qu'on exerce. Le contraire enverrait un débrief, ouvert en
   * titre athlète, vers une route d'athlète.
   */
  it("ouvre sous le titre de la notification, pas sous celui qu'on exerce", () => {
    expect(notificationOpeningCapability(NotificationType.PLAN_PUBLISHED, BOTH, "coach")).toBe(
      "athlete",
    );
    expect(notificationOpeningCapability(NotificationType.FEEDBACK_RECEIVED, BOTH, "athlete")).toBe(
      "coach",
    );
  });

  // Les deux côtés d'un fil reçoivent un message : seul le titre exercé départage.
  it("s'en remet au titre exercé pour un message", () => {
    expect(notificationOpeningCapability(NotificationType.MESSAGE_RECEIVED, BOTH, "athlete")).toBe(
      "athlete",
    );
    expect(notificationOpeningCapability(NotificationType.MESSAGE_RECEIVED, BOTH, "coach")).toBe(
      "coach",
    );
  });

  // Fail closed : un client ne devine pas le titre d'un type que l'API a ajouté après lui.
  it("n'ouvre rien d'un type qu'elle ne connaît pas", () => {
    expect(
      notificationOpeningCapability("SOMETHING_NEW" as NotificationType, BOTH, "coach"),
    ).toBeNull();
  });

  // Un Coach qui a cessé de coacher relit un vieux débrief : aucun de ses écrans ne le montre.
  it("n'ouvre rien sous une capacité que le compte n'a plus", () => {
    expect(
      notificationOpeningCapability(NotificationType.FEEDBACK_RECEIVED, ATHLETE_ONLY, "athlete"),
    ).toBeNull();
  });
});

describe("capabilityOfMessage", () => {
  it("déduit le titre du côté que l'on occupe dans le fil", () => {
    const thread = { coachId: "u_coach", athleteId: "u_athlete" };
    expect(capabilityOfMessage("u_coach", thread)).toBe("coach");
    expect(capabilityOfMessage("u_athlete", thread)).toBe("athlete");
  });
});

describe("notificationSubject", () => {
  const translate = (key: string) => `traduit:${key}`;
  const formatFullDay = (isoDate: string) => `jour:${isoDate}`;

  const notification = (over: Partial<Parameters<typeof notificationSubject>[0]> = {}) => ({
    type: NotificationType.PLAN_UPDATED,
    subjectLabel: null,
    subjectKey: null,
    ...over,
  });

  it("traduit un intitulé système avant tout le reste", () => {
    const subject = notificationSubject(
      notification({ subjectKey: "reminder.reason.invoice", subjectLabel: "ignoré" }),
      translate,
      formatFullDay,
    );

    expect(subject).toBe("traduit:reminder.reason.invoice");
  });

  it("rend telle quelle la valeur écrite par un utilisateur", () => {
    const subject = notificationSubject(
      notification({ subjectLabel: "Bloc force" }),
      translate,
      formatFullDay,
    );

    expect(subject).toBe("Bloc force");
  });

  /**
   * Le jour réordonné (#148) est persisté en date ISO, pas en toutes lettres : l'API ne fabrique
   * jamais de libellé, sinon la ligne resterait française le jour où `en.json` arrive.
   */
  it("met en forme la date d'une journée réordonnée", () => {
    const subject = notificationSubject(
      notification({ type: NotificationType.PLAN_SESSIONS_REORDERED, subjectLabel: "2026-09-07" }),
      translate,
      formatFullDay,
    );

    expect(subject).toBe("jour:2026-09-07");
  });

  // `null` et non une chaîne vide, qui laisserait un trou dans la phrase : c'est au client
  // d'afficher « — ».
  it("ne nomme rien quand l'événement n'a pas de sujet", () => {
    expect(notificationSubject(notification(), translate, formatFullDay)).toBeNull();
    expect(
      notificationSubject(
        notification({ type: NotificationType.PLAN_SESSIONS_REORDERED }),
        translate,
        formatFullDay,
      ),
    ).toBeNull();
  });
});

describe("notificationTypesOf", () => {
  it("rend les types d'une catégorie, dans l'ordre de l'enum", () => {
    expect(notificationTypesOf(NotificationCategory.PLANNING)).toEqual([
      NotificationType.PLAN_PUBLISHED,
      NotificationType.PLAN_UPDATED,
      NotificationType.PLAN_SESSION_ADDED,
      NotificationType.PLAN_SESSION_REMOVED,
      NotificationType.PLAN_SESSIONS_REORDERED,
      NotificationType.PLAN_RESCHEDULED,
    ]);
    expect(notificationTypesOf(NotificationCategory.REMINDER)).toEqual([
      NotificationType.REMINDER_DUE,
    ]);
  });

  // Les catégories se partagent l'enum sans recouvrement : un type filtré n'apparaît qu'une fois.
  it("partitionne l'enum", () => {
    const all = Object.values(NotificationCategory).flatMap(notificationTypesOf);
    expect(all.sort()).toEqual(Object.values(NotificationType).sort());
  });
});

describe("notificationCategoriesFor", () => {
  const NONE = { isCoach: false, isAthlete: false, isCompany: false };

  it("n'offre à un athlète seul ni les débriefs ni les rappels", () => {
    expect(notificationCategoriesFor({ ...NONE, isAthlete: true })).toEqual([
      NotificationCategory.PLANNING,
      NotificationCategory.MESSAGE,
      NotificationCategory.BILLING,
      NotificationCategory.INVITATION,
    ]);
  });

  it("n'offre pas la facturation à un Coach seul", () => {
    expect(notificationCategoriesFor({ ...NONE, isCoach: true })).toEqual([
      NotificationCategory.FEEDBACK,
      NotificationCategory.MESSAGE,
      NotificationCategory.INVITATION,
      NotificationCategory.REMINDER,
    ]);
  });

  it("offre tout, dans l'ordre des pastilles, à un compte à double capacité", () => {
    expect(notificationCategoriesFor({ ...NONE, isCoach: true, isAthlete: true })).toEqual(
      Object.values(NotificationCategory),
    );
  });

  // Une Entreprise ne coache ni ne s'entraîne : même le message, reçu des deux côtés, ne la vise pas.
  it("n'offre rien à un compte Entreprise", () => {
    expect(notificationCategoriesFor({ ...NONE, isCompany: true })).toEqual([]);
  });
});

describe("notificationFilterChoices", () => {
  const NONE = { isCoach: false, isAthlete: false, isCompany: false };

  it("ouvre sur « Toutes », puis les catégories reçues avec leur libellé", () => {
    expect(notificationFilterChoices({ ...NONE, isCoach: true })).toEqual([
      { category: null, labelKey: "notification.category.all" },
      { category: NotificationCategory.FEEDBACK, labelKey: "notification.category.feedback" },
      { category: NotificationCategory.MESSAGE, labelKey: "notification.category.message" },
      { category: NotificationCategory.INVITATION, labelKey: "notification.category.invitation" },
      { category: NotificationCategory.REMINDER, labelKey: "notification.category.reminder" },
    ]);
  });

  it("ne propose rien à qui n'a rien à filtrer", () => {
    expect(notificationFilterChoices({ ...NONE, isCompany: true })).toEqual([]);
  });
});

/**
 * La charge utile d'un push est un contrat avec des apps DÉJÀ installées (#351) : l'API l'écrit par
 * `pushPayloadOf`, l'app la relit par `pushTargetOf`. Ce qui part doit revenir à l'identique.
 */
describe("pushPayloadOf / pushTargetOf", () => {
  const persisted = Object.keys(NOTIFICATION_ENTITY_TYPE) as PersistedNotificationType[];

  it.each(persisted)("%s : la cible écrite est la cible relue", (type) => {
    expect(pushTargetOf(pushPayloadOf(type, "id-1", "notif-1"))).toEqual({
      type,
      entityType: NOTIFICATION_ENTITY_TYPE[type],
      entityId: "id-1",
    });
  });

  /**
   * Les clés que lisent les apps installées, écrites EN LITTÉRAL : l'aller-retour ci-dessus relit
   * par les mêmes tables qu'il écrit, une erreur symétrique y passerait. Celui-ci ne les consulte
   * pas — c'est lui qui voit une clé renommée ou un type rattaché à la mauvaise. Le `Record` exige
   * une ligne par type persisté, celui qu'on ajoutera compris.
   */
  const HISTORICAL_ID_KEY: Record<PersistedNotificationType, string> = {
    PLAN_PUBLISHED: "planId",
    PLAN_UPDATED: "planId",
    PLAN_SESSION_ADDED: "planId",
    PLAN_SESSION_REMOVED: "planId",
    PLAN_SESSIONS_REORDERED: "planId",
    PLAN_RESCHEDULED: "planId",
    FEEDBACK_RECEIVED: "scheduledSessionId",
    MESSAGE_RECEIVED: "conversationId",
    INVOICE_ISSUED: "invoiceId",
    INVITATION_RECEIVED: "invitationId",
    INVITATION_ACCEPTED: "invitationId",
    INVITATION_DECLINED: "invitationId",
    ORGANIZATION_INVITATION_RECEIVED: "invitationId",
    ORGANIZATION_COACH_JOINED: "invitationId",
    RELATION_ENDED_BY_ATHLETE: "relationId",
    RELATION_ENDED_BY_COACH: "relationId",
  };

  it.each(persisted)("%s garde sa clé d'id historique", (type) => {
    expect(pushPayloadOf(type, "id-1", null)).toEqual({ type, [HISTORICAL_ID_KEY[type]]: "id-1" });
  });

  it("relit un rappel dû sans sa cible", () => {
    expect(pushTargetOf({ type: NotificationType.REMINDER_DUE, reminderId: "r-1" })).toEqual({
      type: NotificationType.REMINDER_DUE,
      entityType: null,
      entityId: null,
    });
  });

  // Indisponible, pas absente : la messagerie mène encore à la liste des fils.
  it("rend l'id null quand la charge ne le porte pas, ou sous une autre clé", () => {
    expect(pushTargetOf({ type: NotificationType.MESSAGE_RECEIVED })).toEqual({
      type: NotificationType.MESSAGE_RECEIVED,
      entityType: NotificationEntityType.CONVERSATION,
      entityId: null,
    });
    expect(pushTargetOf({ type: NotificationType.PLAN_PUBLISHED, invoiceId: "i-1" })).toEqual({
      type: NotificationType.PLAN_PUBLISHED,
      entityType: NotificationEntityType.PLAN,
      entityId: null,
    });
    expect(pushTargetOf({ type: NotificationType.INVOICE_ISSUED, invoiceId: 42 })).toEqual({
      type: NotificationType.INVOICE_ISSUED,
      entityType: NotificationEntityType.INVOICE,
      entityId: null,
    });
  });

  // Une API plus récente que l'app, ou un push qui n'est pas le nôtre : on ne devine rien.
  it.each([
    ["un type inconnu", { type: "PLAN_ARCHIVED", planId: "p-1" }],
    ["une propriété du prototype", { type: "toString" }],
    ["une charge sans type", { planId: "p-1" }],
    ["une charge absente", null],
    ["une charge qui n'est pas un objet", "PLAN_PUBLISHED"],
  ])("ne relit rien d'%s", (_, data) => {
    expect(pushTargetOf(data)).toBeNull();
  });
});

/**
 * #98 : le push touché marque lue la ligne qu'il annonce. La clé est écrite EN LITTÉRAL, pour la
 * même raison que `HISTORICAL_ID_KEY` : une app installée la lit sous ce nom.
 */
describe("pushNotificationIdOf", () => {
  it("relit la ligne annoncée sous sa clé historique", () => {
    const payload = pushPayloadOf(NotificationType.PLAN_SESSION_ADDED, "plan-1", "notif-1");
    expect(payload).toEqual({
      type: NotificationType.PLAN_SESSION_ADDED,
      planId: "plan-1",
      notificationId: "notif-1",
    });
    expect(pushNotificationIdOf(payload)).toBe("notif-1");
  });

  it("n'écrit pas la clé d'un push sans trace", () => {
    const payload = pushPayloadOf(NotificationType.MESSAGE_RECEIVED, "conv-1", null);
    expect(Object.keys(payload)).not.toContain("notificationId");
    expect(pushNotificationIdOf(payload)).toBeNull();
  });

  it.each([
    ["un rappel dû", { type: NotificationType.REMINDER_DUE, reminderId: "r-1" }],
    ["une id qui n'est pas une chaîne", { type: "PLAN_UPDATED", notificationId: 42 }],
    ["une charge absente", null],
    ["une charge qui n'est pas un objet", "notif-1"],
  ])("rend null pour %s", (_, data) => {
    expect(pushNotificationIdOf(data)).toBeNull();
  });
});
