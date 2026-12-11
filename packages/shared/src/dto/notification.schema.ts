import { z } from "zod";
import type { TypesValuesOf } from "../type/generics.type";

/**
 * Notification PERSISTÉE (#48) — ce que le centre de notifications affiche, en plus du push déjà
 * émis par l'API sur les mêmes événements. Le push est éphémère (téléphone éteint, permission
 * refusée, compte web-only qui n'a aucun appareil enregistré) ; la notification, elle, reste
 * consultable. Les deux partent du même point (`NotificationService`), jamais l'un sans l'autre.
 */
export const NotificationType = {
  PLAN_PUBLISHED: "PLAN_PUBLISHED",
  // Les quatre façons d'ajuster un cycle DÉJÀ diffusé (CDC §5.7) sont distinguées, et non fondues
  // dans un seul « cycle modifié » : annoncer « séance modifiée » quand elle a été SUPPRIMÉE
  // enverrait l'athlète chercher une séance qui n'existe plus.
  PLAN_UPDATED: "PLAN_UPDATED",
  PLAN_SESSION_ADDED: "PLAN_SESSION_ADDED",
  PLAN_SESSION_REMOVED: "PLAN_SESSION_REMOVED",
  /**
   * L'ordre des séances d'une journée a changé (#148), sans qu'aucune n'ait bougé de contenu.
   *
   * Distinct de `PLAN_UPDATED` pour la raison qui a fait distinguer les trois ci-dessus : « séance
   * modifiée » enverrait l'athlète chercher un changement de contenu qui n'a pas eu lieu. Son
   * sujet est le JOUR réordonné, pas un titre de séance — un ordre n'appartient à aucune d'elles.
   */
  PLAN_SESSIONS_REORDERED: "PLAN_SESSIONS_REORDERED",
  /**
   * Les séances d'un cycle diffusé ont glissé dans le temps (#231) : le cycle reporté en entier,
   * ou une semaine insérée qui fait glisser la suite. Un type à part pour la même raison que les
   * quatre ci-dessus : l'athlète n'a rien à chercher dans une séance, il a ses DATES à relire. Un
   * seul pour les deux gestes, qui lui demandent le même. Son sujet est le titre du cycle.
   */
  PLAN_RESCHEDULED: "PLAN_RESCHEDULED",
  FEEDBACK_RECEIVED: "FEEDBACK_RECEIVED",
  MESSAGE_RECEIVED: "MESSAGE_RECEIVED",
  INVOICE_ISSUED: "INVOICE_ISSUED",
  /**
   * Les trois temps d'une invitation nominative (#146), chacun reçu par une partie différente :
   * l'athlète apprend qu'une invitation l'attend, le coach apprend qu'on lui a répondu.
   *
   * `INVITATION_RECEIVED` n'est émis QUE si l'adresse invitée correspond à un compte capable de
   * répondre. Une adresse inconnue n'est pas un échec — c'est le cas courant de l'invitation d'un
   * nouvel athlète, et son canal est l'e-mail, pas le centre.
   *
   * Refus et acceptation sont deux types distincts, comme `DECLINED` et `ACCEPTED` en base : dire
   * au coach « on t'a répondu » sans dire quoi ne lui apprendrait rien.
   */
  INVITATION_RECEIVED: "INVITATION_RECEIVED",
  INVITATION_ACCEPTED: "INVITATION_ACCEPTED",
  INVITATION_DECLINED: "INVITATION_DECLINED",
  /**
   * Une entreprise invite un Coach à rejoindre son équipe (#601). Un type à part de
   * `INVITATION_RECEIVED` : le destinataire la lit en Coach, pas en athlète, et l'accepte depuis
   * son tableau de bord. Émis seulement si l'adresse est celle d'un compte Coach — un compte sans
   * cette capacité ne peut pas être invité par une entreprise, et ne reçoit rien.
   */
  ORGANIZATION_INVITATION_RECEIVED: "ORGANIZATION_INVITATION_RECEIVED",
  /**
   * Un Coach a rejoint une entreprise (#602), et suit désormais chacun de ses athlètes : chacun
   * l'apprend. `actorName` est le Coach, `subjectLabel` l'entreprise. Le lien naît sans que
   * l'athlète ait rien fait — sans elle, un nouveau Coach apparaîtrait dans « Mes coachs » sans
   * explication. Elle se lit côté athlète, dans « Mes coachs ».
   */
  ORGANIZATION_COACH_JOINED: "ORGANIZATION_COACH_JOINED",
  /**
   * Un lien rompu (#909), appris par l'autre partie : l'athlète a quitté son Coach, ou le Coach a
   * mis fin au suivi. Deux types et non un : le titre sous lequel on la lit se déduit du type seul
   * (`capabilityOfNotification`), et un compte à double capacité peut être des deux côtés.
   * `actorName` est celui qui a rompu ; aucun sujet.
   */
  RELATION_ENDED_BY_ATHLETE: "RELATION_ENDED_BY_ATHLETE",
  RELATION_ENDED_BY_COACH: "RELATION_ENDED_BY_COACH",
  /**
   * Rappel du coach arrivé à échéance (#51). Le SEUL type qui n'existe pas dans l'enum Prisma : il
   * n'est jamais persisté, l'entrée est calculée à chaque lecture depuis la table `reminder`
   * (`reminderToNotificationDto`). Il est pourtant POUSSÉ, à l'échéance, par le tick des rappels
   * (#47) — sans ligne, et avec sa propre charge utile (`PushPayload`).
   */
  REMINDER_DUE: "REMINDER_DUE",
} as const;
export type NotificationType = TypesValuesOf<typeof NotificationType>;
export const notificationTypeSchema = z.enum(NotificationType);

/**
 * Les types réellement ÉCRITS en base — tous sauf `REMINDER_DUE`, qui est calculé à la lecture
 * depuis la table `reminder` et absent de l'enum Prisma.
 *
 * C'est ce type que `NotificationService` manipule à l'émission : le compilateur refuse donc de
 * persister un rappel dû par accident, plutôt que de laisser Prisma échouer à l'exécution. Le jour
 * où #47 voudra vraiment en persister un, il devra retirer l'exclusion ici ET ajouter la valeur à
 * l'enum Prisma — et choisir entre persister et calculer, jamais les deux.
 */
export type PersistedNotificationType = Exclude<
  NotificationType,
  typeof NotificationType.REMINDER_DUE
>;

/**
 * Les types qu'on peut recevoir **par e-mail** (#65) — un sous-ensemble volontairement court.
 *
 * Les quatre ajustements d'un cycle diffusé (`PLAN_UPDATED`, `PLAN_SESSION_ADDED`,
 * `PLAN_SESSION_REMOVED`, `PLAN_SESSIONS_REORDERED`) en sont exclus : ils arrivent par RAFALES, et
 * #98 n'a groupé que le push — l'e-mail suit la trace, qui garde une ligne par ajustement. Ajouter
 * trois séances à un cycle produirait trois e-mails, ce qui vide une boîte de sa valeur et nous
 * fait classer indésirable. Ils restent servis par le push et par le centre, où une rafale coûte
 * une ligne et non un message. Le report (`PLAN_RESCHEDULED`, #231) en est exclu aussi : il
 * n'arrive pas en rafale, mais c'est un ajustement comme eux, et la frontière se tient par famille.
 * `REMINDER_DUE` en est absent pour une autre raison : il n'est jamais persisté et ne passe pas par
 * le point d'émission commun.
 *
 * Les trois types d'invitation (#146) n'y sont pas non plus, pour une raison qui leur est propre :
 * ils ne s'adressent QU'À des comptes existants. Une adresse sans compte reçoit l'e-mail
 * d'invitation lui-même, qui n'est pas une notification — le push et le centre suffisent donc à
 * des destinataires qui ont, par construction, une application où lire.
 *
 * C'est une LISTE et non un `Exclude<>` comme `PersistedNotificationType` : la frontière est un
 * choix produit révisable, pas une conséquence du modèle. Élargir se fait ici, et le catalogue de
 * gabarits (`Record<EmailableNotificationType, …>`) refuse alors de compiler tant que les textes
 * manquent.
 */
export const EMAILABLE_NOTIFICATION_TYPES = [
  NotificationType.PLAN_PUBLISHED,
  NotificationType.FEEDBACK_RECEIVED,
  NotificationType.MESSAGE_RECEIVED,
  NotificationType.INVOICE_ISSUED,
] as const satisfies readonly PersistedNotificationType[];

export type EmailableNotificationType = (typeof EMAILABLE_NOTIFICATION_TYPES)[number];
export const emailableNotificationTypeSchema = z.enum(EMAILABLE_NOTIFICATION_TYPES);

/**
 * Ce que la notification désigne, pour router à l'ouverture. Gardée explicite dans la LIGNE plutôt
 * que dérivée du `type` à la lecture, en prévision des rappels — et c'est arrivé (#51) :
 * `REMINDER_DUE` pointe vers un cycle OU une facture, selon ce qu'on rappelle. Aucun `switch` sur le
 * type n'aurait pu le deviner. Pour un type PERSISTÉ, en revanche, elle ne varie pas : l'API l'en
 * déduit à l'écriture (`NOTIFICATION_ENTITY_TYPE`, #351).
 */
export const NotificationEntityType = {
  PLAN: "PLAN",
  SCHEDULED_SESSION: "SCHEDULED_SESSION",
  CONVERSATION: "CONVERSATION",
  INVOICE: "INVOICE",
  /**
   * L'invitation elle-même (#146). Sa cible ne se lit dans AUCUN écran : les deux destinations
   * possibles — le tableau de suivi du coach, l'écran de rattachement de l'athlète — dépendent de
   * la capacité et non de l'entité. `entityId` reste renseigné pour la traçabilité, et pour le
   * jour où une invitation aura sa propre page.
   */
  INVITATION: "INVITATION",
  /**
   * Le lien coach↔athlète (#909), que la rupture vient de passer à ENDED. Comme l'invitation, sa
   * cible se lit par capacité : le tableau de suivi du Coach, « Mes coachs » de l'athlète.
   */
  COACH_ATHLETE: "COACH_ATHLETE",
} as const;
export type NotificationEntityType = TypesValuesOf<typeof NotificationEntityType>;
export const notificationEntityTypeSchema = z.enum(NotificationEntityType);

/**
 * Ce que désigne chaque type PERSISTÉ (#351) — l'`entityType` de sa ligne, et la cible de son push.
 *
 * Écrit une fois : chaque émetteur de l'API recopiait l'entité à la main à côté du type, et le
 * mobile redéclarait la même table pour relire le push — rien ne liait les copies. Pour un type
 * persisté l'entité ne varie pas : c'est `REMINDER_DUE`, absent d'ici, qui a fait garder
 * `entityType` explicite dans la ligne (voir `NotificationEntityType`).
 */
export const NOTIFICATION_ENTITY_TYPE = {
  [NotificationType.PLAN_PUBLISHED]: NotificationEntityType.PLAN,
  [NotificationType.PLAN_UPDATED]: NotificationEntityType.PLAN,
  [NotificationType.PLAN_SESSION_ADDED]: NotificationEntityType.PLAN,
  [NotificationType.PLAN_SESSION_REMOVED]: NotificationEntityType.PLAN,
  [NotificationType.PLAN_SESSIONS_REORDERED]: NotificationEntityType.PLAN,
  [NotificationType.PLAN_RESCHEDULED]: NotificationEntityType.PLAN,
  [NotificationType.FEEDBACK_RECEIVED]: NotificationEntityType.SCHEDULED_SESSION,
  [NotificationType.MESSAGE_RECEIVED]: NotificationEntityType.CONVERSATION,
  [NotificationType.INVOICE_ISSUED]: NotificationEntityType.INVOICE,
  [NotificationType.INVITATION_RECEIVED]: NotificationEntityType.INVITATION,
  [NotificationType.INVITATION_ACCEPTED]: NotificationEntityType.INVITATION,
  [NotificationType.INVITATION_DECLINED]: NotificationEntityType.INVITATION,
  [NotificationType.ORGANIZATION_INVITATION_RECEIVED]: NotificationEntityType.INVITATION,
  [NotificationType.ORGANIZATION_COACH_JOINED]: NotificationEntityType.INVITATION,
  [NotificationType.RELATION_ENDED_BY_ATHLETE]: NotificationEntityType.COACH_ATHLETE,
  [NotificationType.RELATION_ENDED_BY_COACH]: NotificationEntityType.COACH_ATHLETE,
} as const satisfies Record<PersistedNotificationType, NotificationEntityType>;

/**
 * La clé sous laquelle le push transporte l'id de sa cible, par entité (#351).
 *
 * Ces clés sont **HISTORIQUES** : une app déjà installée lit `planId` ou `scheduledSessionId`, en
 * renommer une casserait sa navigation sans qu'aucun test le voie. Rangées par entité et non par
 * type : la clé découle de la cible, deux types qui visent la même ne peuvent pas diverger.
 */
export const PUSH_ID_KEY = {
  [NotificationEntityType.PLAN]: "planId",
  [NotificationEntityType.SCHEDULED_SESSION]: "scheduledSessionId",
  [NotificationEntityType.CONVERSATION]: "conversationId",
  [NotificationEntityType.INVOICE]: "invoiceId",
  [NotificationEntityType.INVITATION]: "invitationId",
  [NotificationEntityType.COACH_ATHLETE]: "relationId",
} as const satisfies Record<NotificationEntityType, string>;

/**
 * Le canal Android où tombent les push (#891). Envoyé par l'API avec chaque message, créé par
 * l'app sous un nom traduit : sans lui, Expo ouvre son canal de repli, nommé « Miscellaneous » par
 * une ressource Android que la langue du compte ne traduit pas.
 *
 * Identifiant **HISTORIQUE** dès sa première livraison, comme `PUSH_ID_KEY` : le canal créé sur un
 * téléphone garde son id, en changer laisserait l'ancien orphelin dans les réglages.
 */
export const PUSH_CHANNEL_ID = "cimavia-activity";

type PushIdKeyOf<T extends PersistedNotificationType> =
  (typeof PUSH_ID_KEY)[(typeof NOTIFICATION_ENTITY_TYPE)[T]];

/**
 * La charge utile d'un push, dérivée des deux tables : chaque type porte SA clé d'id, et aucune
 * autre. `REMINDER_DUE` s'y ajoute à part — poussé sans ligne en base (#47), il transporte l'id du
 * rappel, pas celui de sa cible.
 *
 * `notificationId` (#98) : la ligne du centre que le push annonce, pour que le toucher la marque
 * lue comme le ferait un clic dans le centre. Absent quand le push part sans trace (#537), ou
 * quand l'écrire a échoué. Clé HISTORIQUE dès sa première livraison, comme `PUSH_ID_KEY`.
 */
export type PushPayload =
  | {
      [T in PersistedNotificationType]: { type: T; notificationId?: string } & Record<
        PushIdKeyOf<T>,
        string
      >;
    }[PersistedNotificationType]
  | { type: typeof NotificationType.REMINDER_DUE; reminderId: string };

/**
 * Clé i18n du libellé, par type. Le texte n'est ni stocké ni construit côté API : une notification
 * écrite aujourd'hui serait figée en français le jour où `en.json` arrive. On persiste donc les
 * PARAMÈTRES (`actorName`, `subjectLabel`) et le rendu se fait à l'affichage, dans la langue
 * courante. Même dispositif que `INVOICE_STATE_BADGE` — la table vit ici pour que web et mobile
 * ne réécrivent pas chacun le même `switch`.
 */
export const NOTIFICATION_LABEL_KEY = {
  [NotificationType.PLAN_PUBLISHED]: "notification.type.planPublished",
  [NotificationType.PLAN_UPDATED]: "notification.type.planUpdated",
  [NotificationType.PLAN_SESSION_ADDED]: "notification.type.planSessionAdded",
  [NotificationType.PLAN_SESSION_REMOVED]: "notification.type.planSessionRemoved",
  [NotificationType.PLAN_SESSIONS_REORDERED]: "notification.type.planSessionsReordered",
  [NotificationType.PLAN_RESCHEDULED]: "notification.type.planRescheduled",
  [NotificationType.FEEDBACK_RECEIVED]: "notification.type.feedbackReceived",
  [NotificationType.MESSAGE_RECEIVED]: "notification.type.messageReceived",
  [NotificationType.INVOICE_ISSUED]: "notification.type.invoiceIssued",
  [NotificationType.INVITATION_RECEIVED]: "notification.type.invitationReceived",
  [NotificationType.INVITATION_ACCEPTED]: "notification.type.invitationAccepted",
  [NotificationType.INVITATION_DECLINED]: "notification.type.invitationDeclined",
  [NotificationType.ORGANIZATION_INVITATION_RECEIVED]:
    "notification.type.organizationInvitationReceived",
  [NotificationType.ORGANIZATION_COACH_JOINED]: "notification.type.organizationCoachJoined",
  [NotificationType.RELATION_ENDED_BY_ATHLETE]: "notification.type.relationEndedByAthlete",
  [NotificationType.RELATION_ENDED_BY_COACH]: "notification.type.relationEndedByCoach",
  [NotificationType.REMINDER_DUE]: "notification.type.reminderDue",
} as const satisfies Record<NotificationType, string>;

/**
 * Clé i18n du NOM d'un type, pour l'écran de réglages (#66).
 *
 * Table distincte de `NOTIFICATION_LABEL_KEY`, et ce n'est pas une duplication : celle-ci rend une
 * PHRASE d'événement, interpolée (« {{actor}} a débriefé « {{subject}} » »), qui n'a aucun sens à
 * côté d'un interrupteur. Ici il faut un nom de catégorie, sans paramètre — « Débrief reçu ».
 *
 * `Record<EmailableNotificationType, string>` : élargir la liste des types envoyables ne compile
 * plus tant que leur libellé de réglage manque.
 */
export const NOTIFICATION_SETTING_LABEL_KEY = {
  [NotificationType.PLAN_PUBLISHED]: "notification.setting.type.planPublished",
  [NotificationType.FEEDBACK_RECEIVED]: "notification.setting.type.feedbackReceived",
  [NotificationType.MESSAGE_RECEIVED]: "notification.setting.type.messageReceived",
  [NotificationType.INVOICE_ISSUED]: "notification.setting.type.invoiceIssued",
} as const satisfies Record<EmailableNotificationType, string>;

/**
 * Les familles du centre de notifications (#694), ce que ses filtres proposent.
 *
 * L'ordre de l'objet est celui des pastilles : du fil de l'entraînement vers l'administratif, puis
 * l'outil privé du coach.
 */
export const NotificationCategory = {
  PLANNING: "PLANNING",
  FEEDBACK: "FEEDBACK",
  MESSAGE: "MESSAGE",
  BILLING: "BILLING",
  INVITATION: "INVITATION",
  REMINDER: "REMINDER",
} as const;
export type NotificationCategory = TypesValuesOf<typeof NotificationCategory>;
export const notificationCategorySchema = z.enum(NotificationCategory);

/**
 * La catégorie de chaque type. Une TABLE et non un `switch` à branche `default` (le motif que #359
 * a étendu au titre, `capabilityOfNotification`) : un type ajouté sans catégorie ne compile plus, au
 * lieu de disparaître de tous les filtres sans que rien ne le dise.
 *
 * « Invitations » réunit les deux côtés de la relation : l'invitation reçue se lit en athlète, ses
 * réponses en coach. C'est un même fil, vu de part et d'autre — les séparer ferait deux pastilles
 * pour deux ou trois lignes par an.
 */
export const NOTIFICATION_CATEGORY = {
  [NotificationType.PLAN_PUBLISHED]: NotificationCategory.PLANNING,
  [NotificationType.PLAN_UPDATED]: NotificationCategory.PLANNING,
  [NotificationType.PLAN_SESSION_ADDED]: NotificationCategory.PLANNING,
  [NotificationType.PLAN_SESSION_REMOVED]: NotificationCategory.PLANNING,
  [NotificationType.PLAN_SESSIONS_REORDERED]: NotificationCategory.PLANNING,
  [NotificationType.PLAN_RESCHEDULED]: NotificationCategory.PLANNING,
  [NotificationType.FEEDBACK_RECEIVED]: NotificationCategory.FEEDBACK,
  [NotificationType.MESSAGE_RECEIVED]: NotificationCategory.MESSAGE,
  [NotificationType.INVOICE_ISSUED]: NotificationCategory.BILLING,
  [NotificationType.INVITATION_RECEIVED]: NotificationCategory.INVITATION,
  [NotificationType.INVITATION_ACCEPTED]: NotificationCategory.INVITATION,
  [NotificationType.INVITATION_DECLINED]: NotificationCategory.INVITATION,
  [NotificationType.ORGANIZATION_INVITATION_RECEIVED]: NotificationCategory.INVITATION,
  [NotificationType.ORGANIZATION_COACH_JOINED]: NotificationCategory.INVITATION,
  // La fin d'un lien clôt le fil que l'invitation avait ouvert : même pastille.
  [NotificationType.RELATION_ENDED_BY_ATHLETE]: NotificationCategory.INVITATION,
  [NotificationType.RELATION_ENDED_BY_COACH]: NotificationCategory.INVITATION,
  [NotificationType.REMINDER_DUE]: NotificationCategory.REMINDER,
} as const satisfies Record<NotificationType, NotificationCategory>;

/** Clé i18n du nom d'une catégorie, pour sa pastille. « Toutes » a la sienne, hors de cette table. */
export const NOTIFICATION_CATEGORY_LABEL_KEY = {
  [NotificationCategory.PLANNING]: "notification.category.planning",
  [NotificationCategory.FEEDBACK]: "notification.category.feedback",
  [NotificationCategory.MESSAGE]: "notification.category.message",
  [NotificationCategory.BILLING]: "notification.category.billing",
  [NotificationCategory.INVITATION]: "notification.category.invitation",
  [NotificationCategory.REMINDER]: "notification.category.reminder",
} as const satisfies Record<NotificationCategory, string>;

/**
 * Le filtre du centre, lu à l'identique sur la liste (`GET ?category=`) et sur « tout marquer
 * lu » (`POST read-all`) : le bouton éteint ce que la liste montre, rien d'autre. Absent = tout.
 *
 * Le filtre se fait dans l'API et non dans le client : la liste est bornée APRÈS fusion de ses
 * deux sources, et filtrer les 50 lignes reçues ferait paraître vide une catégorie dont les
 * entrées sont simplement plus anciennes.
 *
 * `.default({})` : un `POST` sans corps arrive en `undefined`, et il veut dire « tout
 * marquer lu », comme avant le filtre — pas un 400.
 */
export const notificationFilterSchema = z
  .object({ category: notificationCategorySchema.optional() })
  .strict()
  .default({});
export type NotificationFilter = z.infer<typeof notificationFilterSchema>;

// Bornage de la liste : le centre montre les récentes, pas l'historique complet. Pas de pagination
// en première passe (dette assumée, même famille que les exercices P2-2) : #78 reprendra le
// curseur des messages (#77, `cursorPageSchema`).
export const NOTIFICATION_PAGE_SIZE = 50;

export const notificationDtoSchema = z.object({
  id: z.string(),
  type: notificationTypeSchema,
  entityType: notificationEntityTypeSchema,
  entityId: z.string(),
  // Paramètres d'interpolation du libellé, jamais le texte rendu (cf. NOTIFICATION_LABEL_KEY).
  // `null` quand l'événement n'en a pas besoin — une facture émise n'a ni acteur ni sujet à
  // nommer. Ce sont des INSTANTANÉS : renommer un cycle ne réécrit pas l'historique.
  actorName: z.string().nullable(),
  subjectLabel: z.string().nullable(),
  /**
   * Le sujet exprimé comme **clé i18n** plutôt que comme valeur — pour les entrées dont le sujet
   * n'est pas du texte d'utilisateur mais un intitulé système (#47).
   *
   * Né du rappel AUTO-GÉNÉRÉ : il n'a pas de `note` (l'API n'en fabrique pas, cf. #48), seulement
   * un `reason`. Y mettre le libellé rendu aurait figé « la planification se termine » en français
   * dans une charge utile d'API — précisément la faute que `NOTIFICATION_LABEL_KEY` existe pour
   * empêcher. Une clé, elle, reste un PARAMÈTRE : le rendu se fait toujours côté client.
   *
   * `subjectLabel` reste la valeur à interpoler telle quelle (nom d'athlète, titre de cycle, note
   * du coach). Les deux ne coexistent pas sur une même entrée ; quand `subjectKey` est renseignée,
   * c'est elle qu'on traduit pour obtenir le sujet.
   */
  subjectKey: z.string().nullable(),
  // `null` = non lue. C'est ce qui alimente le badge.
  readAt: z.iso.datetime().nullable(),
  createdAt: z.iso.datetime(),
});
export type NotificationDto = z.infer<typeof notificationDtoSchema>;

// Compteur servi à part de la liste : le badge se rafraîchit en continu, la liste seulement quand
// le panneau est ouvert.
/**
 * Le compteur du badge, VENTILÉ par espace (#176).
 *
 * `count` reste le total, et c'est lui que lit la cloche — pour un compte mono-capacité, rien ne
 * change. `coach` et `athlete` disent ce qui attend de chaque côté : c'est ce qui permet au
 * basculeur d'espace de signaler l'univers qu'on ne regarde pas (#129), sans quoi le mode
 * exclusif ferait manquer ce qui arrive ailleurs.
 *
 * `coach + athlete` peut être INFÉRIEUR à `count` : une notification dont le titre est indécidable
 * (un type inconnu d'une API plus récente) compte dans le total sans se ranger d'un côté. Mieux
 * vaut une pastille muette qu'une pastille menteuse.
 */
export const unreadCountDtoSchema = z.object({
  count: z.number().int().min(0),
  coach: z.number().int().min(0),
  athlete: z.number().int().min(0),
});
export type UnreadCountDto = z.infer<typeof unreadCountDtoSchema>;

/**
 * Réglage des notifications par e-mail d'un utilisateur (#65).
 *
 * La GRILLE COMPLÈTE est rendue, un `enabled` par type envoyable — jamais la seule liste des types
 * actifs. L'écran de réglages (#66) n'a ainsi rien à déduire d'une absence : il affiche ce qu'on
 * lui donne, dans l'ordre où on le lui donne, et un type ajouté côté API apparaît sans que le
 * client soit redéployé.
 */
export const notificationEmailPreferenceDtoSchema = z.object({
  type: emailableNotificationTypeSchema,
  enabled: z.boolean(),
});
export type NotificationEmailPreferenceDto = z.infer<typeof notificationEmailPreferenceDtoSchema>;

/**
 * Écriture : l'ENSEMBLE des types activés, pas une bascule.
 *
 * Remplacer l'ensemble rend l'écriture idempotente et sans état intermédiaire — deux bascules
 * envoyées en même temps depuis un écran ne peuvent pas s'écraser à moitié. Un type absent de la
 * liste est désactivé, ce qui est aussi la valeur par défaut : rejouer un `PUT` vide remet à zéro.
 */
export const updateNotificationEmailPreferencesSchema = z.object({
  enabled: z.array(emailableNotificationTypeSchema),
});
export type UpdateNotificationEmailPreferencesInput = z.infer<
  typeof updateNotificationEmailPreferencesSchema
>;
