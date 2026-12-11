import type {
  EmailableNotificationType,
  EnvSchema,
  NotificationEntityTypeType,
  PersistedNotificationType,
  PushPayload,
  ReminderReason,
} from "@cmv/shared";
import {
  EMAILABLE_NOTIFICATION_TYPES,
  NOTIFICATION_ENTITY_TYPE,
  NotificationType,
  PUSH_CHANNEL_ID,
  pushPayloadOf,
} from "@cmv/shared";
import { Injectable, type OnModuleDestroy } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { Expo, type ExpoPushMessage, type ExpoPushTicket } from "expo-server-sdk";
import { ClsService } from "nestjs-cls";
import { InjectPinoLogger, type PinoLogger } from "nestjs-pino";
import { type PushStrings, type PushText, pushStringsFor } from "../infra/mail/mail.catalog";
import { NotificationMailer } from "../infra/mail/notification.mailer";
import { PrismaService } from "../infra/prisma/prisma.service";
import { TENANT_CLS_KEY, type TenantContext } from "../tenancy/tenant-context.type";
import { PendingTasks } from "../util/pending-tasks.util";
import {
  burstWindowStart,
  continuesBurst,
  isBurstAdjustment,
  isPlanChange,
  PLAN_CHANGE_TYPES,
  type PlanChangeType,
} from "./adjustment-burst";

export type PlanPublishedEvent = {
  athleteId: string;
  planId: string;
  planTitle: string;
};

// Trois des quatre ajustements d'un cycle diffusé (séance modifiée, ajoutée, retirée) portent la
// même charge : à qui, dans quel cycle, quelle séance. Seul le libellé change.
export type PlanSessionEvent = {
  athleteId: string;
  planId: string;
  sessionTitle: string;
};

/**
 * Le quatrième (#148) ne nomme aucune séance : un ORDRE n'appartient à aucune d'elles. Son sujet
 * est le JOUR, transporté en date civile ISO — jamais mis en forme ici, le centre s'en charge dans
 * la langue du lecteur (`notificationSubject`).
 */
export type PlanDayReorderedEvent = {
  athleteId: string;
  planId: string;
  isoDate: string;
};

/**
 * Un cycle diffusé a glissé dans le temps (#231). `fromWeekNumber` dit d'où : 1 = le cycle entier,
 * reporté ; au-delà, une semaine insérée devant la suite. `weeks` dit de combien — un décalage entre
 * deux lundis, donc des semaines entières.
 */
export type PlanRescheduledEvent = {
  athleteId: string;
  planId: string;
  planTitle: string;
  fromWeekNumber: number;
  weeks: number;
};

export type FeedbackReceivedEvent = {
  coachId: string;
  // L'id, pas le nom : le résoudre ici garde la lecture de `User` (table hors scope tenant) et
  // le « un push ne casse jamais l'action métier » au même endroit — l'appelant ne fait rien.
  athleteId: string;
  scheduledSessionId: string;
  sessionTitle: string;
};

export type MessageReceivedEvent = {
  // Le DESTINATAIRE (l'autre partie du fil), résolu par l'appelant depuis une conversation DÉJÀ
  // scopée — jamais depuis le client (règle 1). L'expéditeur sert à afficher son nom.
  recipientId: string;
  senderId: string;
  conversationId: string;
};

export type InvoiceIssuedEvent = {
  // L'athlète destinataire, résolu par l'appelant depuis une entité DÉJÀ scopée (règle 1).
  athleteId: string;
  invoiceId: string;
};

/**
 * Une invitation nominative vient d'être émise (#146), et l'adresse visée a un compte athlète.
 *
 * Qui invite est passé par son ID et non par son nom : le résoudre ici garde au même endroit la
 * lecture de `User` (table hors scope tenant) et le « une notification ne casse jamais l'action
 * métier » — l'appelant n'a rien à faire de plus qu'émettre. Un Coach, ou une entreprise depuis
 * #602 : son nom est celui de son compte (#600), résolu de la même façon.
 */
export type InvitationReceivedEvent = {
  athleteId: string;
  inviterId: string;
  invitationId: string;
};

/** Une entreprise invite un compte Coach à rejoindre son équipe (#601). */
export type OrganizationInvitationReceivedEvent = {
  coachId: string;
  organizationId: string;
  invitationId: string;
};

/**
 * Un Coach a rejoint une entreprise dont l'athlète est membre (#602) : il le suit désormais. Les
 * deux noms sont résolus ici, comme partout — le Coach est l'acteur, l'entreprise le sujet.
 */
export type OrganizationCoachJoinedEvent = {
  athleteId: string;
  coachId: string;
  organizationId: string;
  invitationId: string;
};

/**
 * Un lien rompu (#909). `endedBy` dit qui l'a rompu — l'autre partie est le destinataire, et le
 * type s'en déduit : on la lit sous le titre de celui qui n'a rien fait.
 */
export type RelationEndedEvent = {
  relationId: string;
  coachId: string;
  athleteId: string;
  endedBy: "coach" | "athlete";
};

/**
 * L'athlète a répondu — rejoint ou refusé. Une seule charge pour les deux, comme les trois
 * ajustements de cycle : mêmes parties, même entité, seul le sens de la réponse change.
 */
export type InvitationAnsweredEvent = {
  coachId: string;
  athleteId: string;
  invitationId: string;
};

export type ReminderDueEvent = {
  // Le coach qui s'est écrit ce rappel — un rappel n'a pas d'autre destinataire.
  coachId: string;
  reminderId: string;
  /**
   * Ce que dit le push : la note du coach, ou à défaut son motif — que le catalogue traduit dans la
   * langue du coach (#937). L'un ou l'autre, jamais aucun : sans texte, le tick ne pousse pas.
   */
  label: { note: string } | { reason: ReminderReason };
};

/**
 * Le texte d'un push, composé dans la langue du DESTINATAIRE (#937) : l'émetteur dit quoi écrire,
 * `push` choisit la langue au moment de l'envoi. Ses données — de quoi router à l'ouverture — se
 * déduisent du type (#351).
 */
type PushTextOf = (strings: PushStrings) => PushText;

/**
 * Les canaux d'une émission (#537). Ils ne suivent pas le même rythme : le push part à chaque
 * envoi, comme dans une messagerie, quand la TRACE — l'entrée du centre et l'e-mail qui la double —
 * ne part qu'à l'ouverture d'une série (dettes N-3 et N-8). Un téléphone qui vibre à chaque message
 * est attendu ; une boîte mail qui reçoit un e-mail par message, non.
 *
 * La trace regroupe la persistance et l'e-mail parce que l'e-mail n'annonce rien que la ligne du
 * centre ne dise déjà : l'un sans l'autre n'a pas de cas d'usage.
 */
export type NotificationChannels = { push: boolean; trace: boolean };

const ALL_CHANNELS: NotificationChannels = { push: true, trace: true };
const PUSH_ONLY: NotificationChannels = { push: true, trace: false };

/**
 * Ce qu'un émetteur dit d'un événement. Le type n'y est écrit qu'UNE fois (#351) : l'entité de la
 * ligne et la charge utile du push s'en déduisent (`NOTIFICATION_ENTITY_TYPE`), là où chaque
 * émetteur les recopiait à la main sans que rien ne les lie.
 *
 * `PersistedNotificationType` et non `NotificationType` : `REMINDER_DUE` (#51) est calculé à la
 * lecture depuis la table `reminder` et n'existe pas dans l'enum Prisma. L'exclusion est portée par
 * le type plutôt que par une garde, pour que la faute se voie à la compilation.
 */
type NotificationEvent = {
  recipientId: string;
  type: PersistedNotificationType;
  entityId: string;
  actorName: string | null;
  subjectLabel: string | null;
};

/** Ce qu'on écrit en base : le libellé n'y est pas — seulement de quoi le rendre (cf. §3). */
type NotificationRecord = NotificationEvent & { entityType: NotificationEntityTypeType };

/** Une ligne écrite au centre, et l'heure de l'API à son écriture — ce que `pushedAt` reprend (#98). */
type WrittenLine = { id: string; writtenAt: Date };

/**
 * Point d'émission des notifications métier (CDC §12) : nouvelle planif, ajustement de planif,
 * débrief reçu — puis message (P5) et facture (P6).
 *
 * Une méthode par événement, et non un `notify(type, …)` unique (#351) : chacune a sa charge, ses
 * noms à résoudre et ses canaux, et dix-neuf appels les nomment, dans neuf services. Ce qu'elles
 * avaient de commun — l'entité et la charge utile du push — est passé dans `emit`, d'où le type ne
 * peut plus diverger.
 *
 * Trois règles gouvernent ce service :
 *
 * 1. **Il écrit et lit pour le DESTINATAIRE, donc dans un autre tenant** (le coach notifie son
 *    athlète, et réciproquement). Le client tenant refuserait par construction — on passe donc par
 *    le PrismaService de base, comme UserDirectoryService. C'est sûr à une condition, respectée par
 *    tous les appelants : l'id du destinataire vient d'une requête DÉJÀ scopée, jamais du client.
 *
 * 2. **Aucun échec ne fait échouer l'action métier.** Diffuser un cycle réussit même si Expo est
 *    injoignable : l'erreur est journalisée (Pino → Axiom), pas propagée. Une notification est un
 *    effet de bord, pas une transaction — et les appelants notifient APRÈS avoir commité, donc une
 *    exception ici transformerait une action réussie en 500.
 *
 * 3. **Persistance et push dégradent SÉPARÉMENT** (#48). Chaque événement laisse une trace en base
 *    *en plus* du push, jamais à sa place : le push est éphémère (téléphone éteint, permission
 *    refusée, ou compte qui n'a jamais ouvert le mobile — le cas du coach sur web). Chacun a donc
 *    son garde-fou : un push injoignable n'empêche pas la trace, une écriture qui échoue
 *    n'empêche pas la livraison. Et la requête n'attend que la trace : push et e-mail partent
 *    après la réponse (#350, `deliverLater`).
 */
@Injectable()
export class NotificationService implements OnModuleDestroy {
  private readonly expo: Expo;
  /** Push et e-mails partis après la réponse, pas encore aboutis (`deliverLater`). */
  private readonly deliveries = new PendingTasks((error) => {
    this.logger.error({ err: error }, "Échec d'une notification partie après la réponse");
  });

  /**
   * Le tour de push de chaque cycle, par destinataire (#98) : un push de la famille attend que le
   * précédent du même cycle soit parti ou ait échoué, puis décide. Mémoire du processus seulement :
   * deux instances de l'API ne se voient pas, et deux ajustements validés sur chacune poussent
   * tous les deux — l'erreur va du côté du push de trop.
   */
  private readonly cycleTurns = new Map<string, Promise<void>>();

  constructor(
    @InjectPinoLogger(NotificationService.name) private readonly logger: PinoLogger,
    // Client NON scopé : voir la règle 1 ci-dessus.
    private readonly prisma: PrismaService,
    private readonly cls: ClsService,
    private readonly mailer: NotificationMailer,
    config: ConfigService<EnvSchema, true>,
  ) {
    // Aucun secret requis pour envoyer : le token n'est utile qu'avec « Enhanced Security »
    // activé côté Expo. Absent → les push partent quand même.
    this.expo = new Expo({ accessToken: config.get("EXPO_ACCESS_TOKEN", { infer: true }) });
  }

  async notifyPlanPublished(event: PlanPublishedEvent): Promise<void> {
    this.logger.info({ event: "plan.published", ...event }, "Planification diffusée à l'athlète");
    await this.emitPlanChange(NotificationType.PLAN_PUBLISHED, event, event.planTitle, (push) =>
      push.planPublished(event.planTitle),
    );
  }

  // Ajustement en cours de cycle (CDC §5.7) : sans notification, l'athlète s'entraînerait sur
  // une version périmée — qu'il a peut-être déjà en cache hors-ligne. Les trois formes
  // d'ajustement ci-dessous sont distinctes parce que l'athlète n'a pas le même geste à faire.
  async notifyPlanUpdated(event: PlanSessionEvent): Promise<void> {
    this.logger.info({ event: "plan.updated", ...event }, "Planification ajustée par le coach");
    await this.emitPlanChange(NotificationType.PLAN_UPDATED, event, event.sessionTitle, (push) =>
      push.planUpdated(event.sessionTitle),
    );
  }

  /**
   * L'ordre des séances d'une journée a changé, et rien d'autre.
   *
   * `PLAN_UPDATED` aurait envoyé l'athlète chercher un changement de CONTENU qui n'a pas eu lieu —
   * le raisonnement même qui a fait distinguer les trois autres ajustements plutôt que les fondre.
   */
  async notifyPlanSessionsReordered(event: PlanDayReorderedEvent): Promise<void> {
    this.logger.info(
      { event: "plan.sessions.reordered", ...event },
      "Journée réordonnée par le coach",
    );
    await this.emitPlanChange(
      NotificationType.PLAN_SESSIONS_REORDERED,
      event,
      event.isoDate,
      (push) => push.planSessionsReordered,
    );
  }

  /**
   * Les séances du cycle ont glissé (#231). Le push dit de combien et depuis où, pour que l'athlète
   * sache quoi relire sans ouvrir l'app ; le centre n'en garde que le cycle, comme ses voisines.
   *
   * Pas de date dans la phrase : l'API ne connaît pas le fuseau de l'athlète, et ne met donc en
   * forme aucune date. Le rang d'une semaine se lit sans lui.
   */
  async notifyPlanRescheduled(event: PlanRescheduledEvent): Promise<void> {
    this.logger.info({ event: "plan.rescheduled", ...event }, "Cycle diffusé décalé par le coach");
    await this.emitPlanChange(NotificationType.PLAN_RESCHEDULED, event, event.planTitle, (push) =>
      push.planRescheduled(event),
    );
  }

  async notifyPlanSessionAdded(event: PlanSessionEvent): Promise<void> {
    this.logger.info({ event: "plan.session.added", ...event }, "Séance ajoutée au cycle diffusé");
    await this.emitPlanChange(
      NotificationType.PLAN_SESSION_ADDED,
      event,
      event.sessionTitle,
      (push) => push.planSessionAdded(event.sessionTitle),
    );
  }

  // Le titre de la séance retirée est la SEULE trace qu'il en restera : la ligne est supprimée en
  // base, et l'athlète doit pouvoir comprendre ce qui a disparu de son planning.
  async notifyPlanSessionRemoved(event: PlanSessionEvent): Promise<void> {
    this.logger.info(
      { event: "plan.session.removed", ...event },
      "Séance retirée du cycle diffusé",
    );
    await this.emitPlanChange(
      NotificationType.PLAN_SESSION_REMOVED,
      event,
      event.sessionTitle,
      (push) => push.planSessionRemoved(event.sessionTitle),
    );
  }

  /**
   * Ce que la diffusion d'un cycle et ses ajustements ont en commun : l'athlète est le
   * destinataire, le cycle la cible, et l'acteur n'est pas nommé — c'est son coach, qu'il connaît.
   * Seul le sujet change : le titre du cycle, d'une séance, ou le jour réordonné. Le groupement
   * des ajustements en rafale (#98) se décide au départ du push, dans `emit`.
   */
  private async emitPlanChange(
    type: PlanChangeType,
    event: { athleteId: string; planId: string },
    subjectLabel: string,
    text: PushTextOf,
  ): Promise<void> {
    await this.emit(
      {
        recipientId: event.athleteId,
        type,
        entityId: event.planId,
        actorName: null,
        subjectLabel,
      },
      text,
    );
  }

  /**
   * La rafale se lit dans les lignes déjà en base (#98) — ni minuteur, ni annonce en attente : la
   * règle tient au redémarrage de l'API comme à un conteneur qui dort entre deux requêtes.
   *
   * Bornée à la fenêtre, par le départ d'un push ou par une lecture : rien de plus ancien ne peut
   * ni prolonger une rafale ni la réarmer (`continuesBurst`). L'agrégat passe par l'index du
   * destinataire, sans index dédié au cycle : il lit toutes les lignes de cet athlète (dette N-14).
   *
   * Une lecture en panne pousse : sous-notifier est le pire des deux — l'athlète s'entraînerait sur
   * une version périmée (CDC §5.7) —, un push de trop n'est qu'une vibration.
   */
  private async continuesBurst(event: NotificationEvent): Promise<boolean> {
    const { recipientId, entityId, type } = event;
    const now = new Date();
    const since = burstWindowStart(now);
    try {
      const { _max } = await this.prisma.notification.aggregate({
        where: {
          recipientId,
          entityId,
          type: { in: [...PLAN_CHANGE_TYPES] },
          OR: [{ pushedAt: { gte: since } }, { readAt: { gte: since } }],
        },
        _max: { pushedAt: true, readAt: true },
      });
      const silent = continuesBurst({ lastPushedAt: _max.pushedAt, lastReadAt: _max.readAt }, now);
      if (silent) {
        this.logger.debug(
          { recipientId, planId: entityId, type },
          "Ajustement sans push : la rafale du cycle est déjà annoncée",
        );
      }
      return silent;
    } catch (error) {
      this.logger.error(
        { err: error, recipientId, planId: entityId, type },
        "Lecture de la rafale impossible : l'ajustement pousse",
      );
      return false;
    }
  }

  async notifyFeedbackReceived(event: FeedbackReceivedEvent): Promise<void> {
    this.logger.info({ event: "feedback.received", ...event }, "Débrief reçu par le coach");
    await this.emitFeedback(event, ALL_CHANNELS, (push) => push.feedbackReceived);
  }

  /**
   * L'athlète a renvoyé quelque chose sur un débrief DÉJÀ déposé : texte corrigé, coches, médias
   * ajoutés (#537). La seule création ne suffisait pas — un coach qui a déjà lu le débrief ne
   * saurait pas qu'il a changé.
   *
   * **Push seul** : le centre porte déjà l'entrée « nouveau débrief », qui ouvre l'état courant, et
   * le débrief repasse « à relire » dans la tuile du coach. Une entrée par complément répéterait la
   * même chose, et l'e-mail avec elle. Même destination que la création, donc même type.
   */
  async notifyFeedbackCompleted(event: FeedbackReceivedEvent): Promise<void> {
    this.logger.info({ event: "feedback.completed", ...event }, "Débrief complété par l'athlète");
    await this.emitFeedback(event, PUSH_ONLY, (push) => push.feedbackCompleted);
  }

  /**
   * Ce que le dépôt et le complément d'un débrief ont en commun : le destinataire, la cible, et le
   * nom de l'athlète — un coach suit N athlètes, sans le nom la notification serait inexploitable.
   * Résolu AVANT l'émission : la trace persistée en a besoin même quand le coach n'a aucun appareil
   * enregistré, et c'est justement le cas qu'elle rattrape.
   */
  private async emitFeedback(
    event: FeedbackReceivedEvent,
    channels: NotificationChannels,
    text: (push: PushStrings) => PushStrings["feedbackReceived"],
  ): Promise<void> {
    const athleteName = await this.userName(event.athleteId);
    await this.emit(
      {
        recipientId: event.coachId,
        type: NotificationType.FEEDBACK_RECEIVED,
        entityId: event.scheduledSessionId,
        actorName: athleteName,
        subjectLabel: event.sessionTitle,
      },
      (push) => text(push)({ athleteName, sessionTitle: event.sessionTitle }),
      channels,
    );
  }

  /**
   * Nouveau message reçu (CDC §5.8). Les canaux sont décidés par l'appelant, qui seul connaît le
   * fil (#537) : le push part à chaque message, sauf la suite d'un lot de médias ; la trace, à
   * l'ouverture d'une série seulement — une entrée de centre et un e-mail par rafale (N-3, N-8).
   * Ici on ne fait que livrer.
   */
  async notifyMessageReceived(
    event: MessageReceivedEvent,
    channels: NotificationChannels,
  ): Promise<void> {
    this.logger.info({ event: "message.received", ...event, ...channels }, "Message reçu");
    const senderName = await this.userName(event.senderId);
    await this.emit(
      {
        recipientId: event.recipientId,
        type: NotificationType.MESSAGE_RECEIVED,
        entityId: event.conversationId,
        actorName: senderName,
        subjectLabel: null,
      },
      // Le nom de l'expéditeur en titre : un coach suit N athlètes, l'athlète a 1 coach — dans les
      // deux cas c'est l'info utile. Corps générique (le média n'a pas de texte à montrer).
      (push) => push.messageReceived(senderName),
      channels,
    );
  }

  // Facture émise (CDC §5.10). L'athlète est notifié qu'une facture l'attend ; le montant n'est
  // pas mis dans le corps (une notification n'est pas un relevé — il ouvre l'écran Factures).
  async notifyInvoiceIssued(event: InvoiceIssuedEvent): Promise<void> {
    this.logger.info({ event: "invoice.issued", ...event }, "Facture émise par le coach");
    await this.emit(
      {
        recipientId: event.athleteId,
        type: NotificationType.INVOICE_ISSUED,
        entityId: event.invoiceId,
        actorName: null,
        subjectLabel: null,
      },
      (push) => push.invoiceIssued,
    );
  }

  /**
   * Une invitation nominative attend son destinataire (#146). Le seul des trois où l'athlète est
   * prévenu ; les deux suivants remontent sa réponse au coach.
   *
   * Émis UNIQUEMENT quand l'adresse visée a un compte athlète — l'appelant l'a résolu avant
   * d'appeler. Une adresse inconnue n'est pas un échec : c'est le cas courant de l'invitation d'un
   * nouvel athlète, et son canal est l'e-mail.
   */
  async notifyInvitationReceived(event: InvitationReceivedEvent): Promise<void> {
    this.logger.info({ event: "invitation.received", ...event }, "Invitation adressée à un compte");
    const inviterName = await this.userName(event.inviterId);
    await this.emit(
      {
        recipientId: event.athleteId,
        type: NotificationType.INVITATION_RECEIVED,
        entityId: event.invitationId,
        actorName: inviterName,
        subjectLabel: null,
      },
      // Le nom EST l'information : un athlète non lié n'a aucun contexte qui dise de qui vient
      // cette invitation, contrairement à un cycle diffusé par le coach qu'il a déjà.
      (push) => push.invitationReceived(inviterName),
    );
  }

  /**
   * Une entreprise invite un Coach (#601). Émise seulement vers un compte qui porte la capacité
   * Coach : c'est la seule qui puisse accepter, et un compte sans elle ne doit rien recevoir. Le nom
   * de l'entreprise est celui de son compte (#600), et c'est toute l'information.
   */
  async notifyOrganizationInvitationReceived(
    event: OrganizationInvitationReceivedEvent,
  ): Promise<void> {
    this.logger.info(
      { event: "organization-invitation.received", ...event },
      "Invitation d'entreprise adressée à un Coach",
    );
    const organizationName = await this.userName(event.organizationId);
    await this.emit(
      {
        recipientId: event.coachId,
        type: NotificationType.ORGANIZATION_INVITATION_RECEIVED,
        entityId: event.invitationId,
        actorName: organizationName,
        subjectLabel: null,
      },
      (push) => push.organizationInvitationReceived(organizationName),
    );
  }

  /**
   * Un nouveau Coach suit l'athlète, parce qu'il a rejoint l'entreprise dont l'athlète est membre
   * (#602). Rien ne le lui aurait appris sinon : il n'a rien fait, et le Coach apparaît dans « Mes
   * coachs » sans qu'il l'ait invité. L'entité est l'invitation que le Coach a acceptée — celle
   * qui a créé le lien.
   */
  async notifyOrganizationCoachJoined(event: OrganizationCoachJoinedEvent): Promise<void> {
    this.logger.info(
      { event: "organization.coach-joined", ...event },
      "Un Coach de l'entreprise suit désormais l'athlète",
    );
    const coachName = await this.userName(event.coachId);
    const organizationName = await this.userName(event.organizationId);
    await this.emit(
      {
        recipientId: event.athleteId,
        type: NotificationType.ORGANIZATION_COACH_JOINED,
        entityId: event.invitationId,
        actorName: coachName,
        subjectLabel: organizationName,
      },
      (push) => push.organizationCoachJoined({ coachName, organizationName }),
    );
  }

  /**
   * Un lien rompu (#909), appris par l'autre partie : sans elle, un Coach découvrirait un athlète
   * passé aux archives sans savoir pourquoi, un athlète un Coach qui ne le suit plus. L'entité est
   * le lien lui-même, qui reste en base, à ENDED.
   */
  async notifyRelationEnded(event: RelationEndedEvent): Promise<void> {
    this.logger.info({ event: "relation.ended", ...event }, "Lien coach-athlète rompu");
    const byCoach = event.endedBy === "coach";
    const actorName = await this.userName(byCoach ? event.coachId : event.athleteId);
    await this.emit(
      {
        recipientId: byCoach ? event.athleteId : event.coachId,
        type: byCoach
          ? NotificationType.RELATION_ENDED_BY_COACH
          : NotificationType.RELATION_ENDED_BY_ATHLETE,
        entityId: event.relationId,
        actorName,
        subjectLabel: null,
      },
      (push) =>
        byCoach ? push.relationEndedByCoach(actorName) : push.relationEndedByAthlete(actorName),
    );
  }

  // L'athlète a rejoint : le coach le verra apparaître dans son tableau de suivi.
  async notifyInvitationAccepted(event: InvitationAnsweredEvent): Promise<void> {
    this.logger.info({ event: "invitation.accepted", ...event }, "Invitation acceptée");
    await this.emitInvitationAnswer(
      NotificationType.INVITATION_ACCEPTED,
      event,
      (push) => push.invitationAccepted,
    );
  }

  /**
   * L'athlète a refusé. C'est la SEULE trace qu'il en restera pour le coach au moment où ça se
   * produit : l'invitation quitte `PENDING` et disparaît de son panneau d'invitations en attente.
   * Sans cette notification, un refus serait indiscernable d'une invitation qu'on ignore.
   */
  async notifyInvitationDeclined(event: InvitationAnsweredEvent): Promise<void> {
    this.logger.info({ event: "invitation.declined", ...event }, "Invitation refusée");
    await this.emitInvitationAnswer(
      NotificationType.INVITATION_DECLINED,
      event,
      (push) => push.invitationDeclined,
    );
  }

  /** La réponse d'un athlète, remontée au coach qui l'a invité : seul le sens de la réponse change. */
  private async emitInvitationAnswer(
    type: typeof NotificationType.INVITATION_ACCEPTED | typeof NotificationType.INVITATION_DECLINED,
    event: InvitationAnsweredEvent,
    text: (push: PushStrings) => PushStrings["invitationAccepted"],
  ): Promise<void> {
    const athleteName = await this.userName(event.athleteId);
    await this.emit(
      {
        recipientId: event.coachId,
        type,
        entityId: event.invitationId,
        actorName: athleteName,
        subjectLabel: null,
      },
      (push) => text(push)(athleteName),
    );
  }

  /**
   * Rappel arrivé à échéance (#47) — la dette **R-1**. Sans lui, un rappel qui devient dû n'émettait
   * aucun signal : il n'apparaissait qu'au prochain chargement du centre.
   *
   * **La seule émission qui ne passe PAS par `emit`, et c'est le cœur de la décision.** Écrire une
   * ligne `notification` ici ferait apparaître le rappel DEUX FOIS dans le centre — une fois
   * persistée, une fois calculée depuis la table `reminder` (#51). Le choix « calculer plutôt que
   * persister » reste donc entier ; ce push n'en est qu'un canal de plus, et le typecheck
   * l'interdirait de toute façon (`REMINDER_DUE` est exclu de `PersistedNotificationType`).
   *
   * Conséquence assumée : un rappel dû n'a pas de trace « livrée » côté notifications, seulement le
   * `pushedAt` du rappel lui-même. C'est suffisant — l'entrée du centre, elle, ne dépend d'aucun
   * envoi.
   */
  async notifyReminderDue(event: ReminderDueEvent): Promise<void> {
    this.logger.info(
      { event: "reminder.due", coachId: event.coachId, reminderId: event.reminderId },
      "Rappel arrivé à échéance",
    );
    const { label } = event;
    await this.push(
      event.coachId,
      // Titre générique, contenu dans le corps : la note du coach EST le rappel, la mettre en titre
      // la tronquerait sur la plupart des appareils. La note part telle qu'écrite, le motif traduit.
      ({ reminder }) => ({
        title: reminder.title,
        body: "note" in label ? label.note : reminder.reason[label.reason],
      }),
      { type: NotificationType.REMINDER_DUE, reminderId: event.reminderId },
      null,
    );
  }

  /**
   * Les canaux d'un même événement. La persistance passe EN PREMIER, et surtout avant le
   * « aucun appareil → rien à faire » du push : c'est exactement le compte web-only qui, sans ça,
   * ne recevrait jamais rien.
   *
   * L'entité de la ligne et les données du push se déduisent ici du type (#351) : un émetteur ne
   * peut plus annoncer un type et en router un autre.
   *
   * `channels` retient l'un ou l'autre (#537) ; la garde anti-auto-notification, elle, vaut pour
   * tous — elle passe avant.
   */
  private async emit(
    event: NotificationEvent,
    text: PushTextOf,
    channels: NotificationChannels = ALL_CHANNELS,
  ): Promise<void> {
    // On ne s'annonce pas à soi-même ce qu'on vient de faire (#14). En auto-coaching, l'émetteur
    // et le destinataire sont le même compte : diffuser son propre cycle ou écrire son propre
    // débrief déclencherait une notification pour une action qu'on vient de mener.
    //
    // La garde vit ICI plutôt que chez les cinq appelants : elle vaut pour tout émetteur, y
    // compris ceux qui n'existent pas encore. Elle ne touche PAS `notifyReminderDue`, qui pousse
    // sans passer par `emit` — un rappel se destine légitimement à celui qui l'a posé, ce n'est
    // pas l'annonce d'une action mais l'arrivée d'une échéance.
    //
    // Hors contexte tenant (aucun acteur), on émet : c'est le cas d'un déclencheur système, où
    // personne n'a « fait » l'action.
    if (this.isActor(event.recipientId)) {
      this.logger.debug(
        { recipientId: event.recipientId, type: event.type },
        "Notification vers soi-même ignorée (auto-coaching)",
      );
      return;
    }

    const record: NotificationRecord = {
      ...event,
      entityType: NOTIFICATION_ENTITY_TYPE[event.type],
    };
    const line = channels.trace ? await this.persist(record) : null;
    if (channels.push) {
      // Le push porte l'id de sa ligne (#98) : le toucher la marque lue, comme un clic au centre.
      const data = pushPayloadOf(event.type, event.entityId, line?.id ?? null);
      if (isPlanChange(event.type)) {
        this.deliverLater(
          this.inCycleTurn(event, () => this.pushPlanChange(event, text, data, line)),
        );
      } else {
        this.deliverLater(this.push(event.recipientId, text, data, null));
      }
    }
    if (channels.trace) this.deliverLater(this.email(record));
  }

  /**
   * Fait attendre au push d'un cycle que le précédent du même cycle, chez le même destinataire,
   * soit parti ou ait échoué. Sans ce tour, la boucle d'`announce` — plusieurs émissions dans une
   * même requête — et deux retouches rapprochées liraient toutes la rafale avant qu'aucun push ne
   * soit daté, et pousseraient toutes. Avec lui, un push qui traîne chez Expo retarde les suivants
   * sans les faire taire : ils décident une fois son sort connu.
   */
  private inCycleTurn(event: NotificationEvent, task: () => Promise<void>): Promise<void> {
    const key = `${event.recipientId}:${event.entityId}`;
    const turn = (this.cycleTurns.get(key) ?? Promise.resolve()).then(task);
    const done = turn.then(
      () => undefined,
      () => undefined,
    );
    this.cycleTurns.set(key, done);
    void done.then(() => {
      if (this.cycleTurns.get(key) === done) this.cycleTurns.delete(key);
    });
    return turn;
  }

  /**
   * Un ajustement qui prolonge une rafale déjà annoncée laisse sa trace sans pousser (#98) : le
   * centre garde une ligne par ajustement, seul le téléphone ne vibre qu'une fois. Lu à son tour,
   * donc après le push précédent du cycle. La diffusion et le report poussent toujours, et ouvrent
   * une rafale à leur tour.
   */
  private async pushPlanChange(
    event: NotificationEvent,
    text: PushTextOf,
    data: PushPayload,
    line: WrittenLine | null,
  ): Promise<void> {
    if (isBurstAdjustment(event.type) && (await this.continuesBurst(event))) {
      return;
    }
    await this.push(event.recipientId, text, data, line);
  }

  /** Le destinataire est-il l'acteur de la requête ? Jamais hors contexte tenant (déclencheur système). */
  private isActor(userId: string): boolean {
    return this.cls.get<TenantContext | undefined>(TENANT_CLS_KEY)?.userId === userId;
  }

  /**
   * Push et e-mail partent APRÈS la réponse (#350) : la requête métier n'attend que la trace.
   *
   * Les attendre faisait payer au client chaque aller-retour vers Expo et le fournisseur SMTP — et,
   * quand l'un ne répondait plus, des minutes : le message était enregistré, le client voyait une
   * erreur et le renvoyait. La trace, elle, reste attendue : c'est une écriture en base, et le
   * centre que le client relit juste après doit la porter.
   *
   * `push` et `email` absorbent chacun leur échec et le journalisent. Ce qui leur échapperait quand
   * même — une lecture posée un jour hors de leur `try` — est rattrapé et journalisé par
   * `PendingTasks`, qui suit chaque envoi jusqu'à son terme, pour l'arrêt et les tests (`settled`).
   */
  private deliverLater(delivery: Promise<void>): void {
    this.deliveries.run(delivery);
  }

  /** Attend que ce qui est DÉJÀ parti soit livré ou abandonné — voir `PendingTasks.settled`. */
  async settled(): Promise<void> {
    await this.deliveries.settled();
  }

  /**
   * Un redémarrage de l'API (une promotion, un conteneur relancé) laisse finir un push ou un e-mail
   * en route. Il les attend AVANT que Prisma se déconnecte, puisque l'e-mail lit encore la préférence
   * et l'adresse : les deux modules sont globaux, et Nest détruit les globaux dans l'ordre inverse de
   * leur import — `PrismaModule` est importé avant `NotificationModule` dans `AppModule`. Rien
   * d'autre ne l'impose : `test/shutdown.e2e-spec.ts` le vérifie sur l'app montée.
   *
   * L'attente a la borne du conteneur : son délai de grâce (10 s chez Docker par défaut) avant
   * l'arrêt forcé. Un fournisseur en panne au même moment y perd son envoi (dette N-13).
   */
  async onModuleDestroy(): Promise<void> {
    await this.settled();
  }

  /**
   * Troisième canal (#65) : l'e-mail, si le destinataire l'a demandé pour ce type.
   *
   * **Opt-in** — aucune ligne de préférence, aucun envoi. C'est aussi ce qui rend ce canal
   * silencieux pour tout le parc existant, sans migration de données.
   *
   * **Indépendant du push** : il part que le push soit arrivé ou non. Le conditionner à l'absence
   * d'appareil ferait un comportement qui change tout seul le jour où l'utilisateur installe
   * l'app — et Expo ne confirme de toute façon la livraison qu'en différé (dette N-7).
   *
   * **Lancé après la persistance, à côté du push, et il dégrade seul** : un envoi impossible ne doit
   * ni empêcher la trace, ni la livraison, ni l'action métier (règles 2 et 3) — et depuis #350, la
   * requête ne l'attend plus (`deliverLater`). Il hérite en outre de la garde
   * anti-auto-notification, qui vit dans `emit` au-dessus.
   */
  private async email(record: NotificationRecord): Promise<void> {
    try {
      const type = emailableType(record.type);
      if (type == null) return;

      // La PRÉFÉRENCE d'abord, l'utilisateur ensuite : l'opt-in fait que le cas courant est
      // « personne n'a rien activé », et il ne doit coûter qu'une seule requête. Lire l'adresse
      // avant de savoir si on s'en sert en coûterait deux à chaque notification du parc.
      //
      // Sur le client NON scopé, comme tout ce que fait ce service : le destinataire n'est pas
      // l'acteur courant (règle 1), et le client tenant refuserait.
      const wanted = await this.prisma.notificationEmailPreference.findFirst({
        where: { userId: record.recipientId, type: record.type },
        select: { id: true },
      });
      if (wanted == null) return;

      const recipient = await this.prisma.user.findUnique({
        where: { id: record.recipientId },
        select: { email: true, locale: true },
      });
      if (recipient == null) return;

      await this.mailer.send(type, recipient, {
        actorName: record.actorName,
        subjectLabel: record.subjectLabel,
      });
    } catch (error) {
      this.logger.error(
        { err: error, recipientId: record.recipientId, type: record.type },
        "Échec de l'envoi de la notification par e-mail",
      );
    }
  }

  /**
   * La ligne écrite, et l'heure de l'API à laquelle elle l'a été — `null` si l'écriture a échoué,
   * le push partant alors sans elle.
   */
  private async persist(record: NotificationRecord): Promise<WrittenLine | null> {
    const writtenAt = new Date();
    try {
      const { id } = await this.prisma.notification.create({
        data: record,
        select: { id: true },
      });
      return { id, writtenAt };
    } catch (error) {
      // Règle 2 : l'action métier a déjà réussi et commité — on journalise, on rend la main.
      this.logger.error(
        { err: error, recipientId: record.recipientId, type: record.type },
        "Échec d'enregistrement de la notification",
      );
      return null;
    }
  }

  /**
   * Date le départ du push d'une ligne de cycle (#98) : Expo a accepté au moins un envoi. C'est
   * ce qui ouvre une rafale d'ajustements — une ligne dont le push n'est jamais parti (aucun
   * appareil, Expo en panne, API arrêtée avant l'envoi) ne fait taire personne.
   *
   * La date est celle de l'ÉCRITURE de la ligne, pas de l'acceptation : une lecture au centre
   * postérieure à la ligne compte comme postérieure au push, même si elle a devancé Expo. Horloge
   * de l'API, comme `readAt`, à quoi elle se compare. Un échec se journalise et ne remonte pas
   * (règle 2) : le push est parti, l'ajustement suivant poussera aussi.
   */
  private async markPushed(line: WrittenLine): Promise<void> {
    try {
      await this.prisma.notification.update({
        where: { id: line.id },
        data: { pushedAt: line.writtenAt },
        select: { id: true },
      });
    } catch (error) {
      this.logger.error({ err: error, notificationId: line.id }, "Départ du push non daté");
    }
  }

  /**
   * Nom d'un utilisateur, pour nommer l'acteur d'une notification. `null` si introuvable OU si la
   * lecture échoue : un nom manquant dégrade le libellé (le client rend une formule générique),
   * il ne doit pas empêcher la notification (règle 2).
   */
  private async userName(userId: string): Promise<string | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { name: true },
      });
      return user?.name ?? null;
    } catch (error) {
      this.logger.error({ err: error, userId }, "Résolution du nom de l'acteur impossible");
      return null;
    }
  }

  /**
   * Envoie à tous les appareils du destinataire. Sans appareil enregistré (compte web-only,
   * permission refusée, e2e), il n'y a rien à livrer — l'événement reste journalisé, et depuis
   * #48 il reste surtout consultable dans le centre de notifications.
   *
   * Le texte est composé ICI, dans la langue du destinataire (#937) — lue à l'envoi, et seulement
   * quand un appareil attend : le cas courant d'un compte sans appareil ne coûte pas de lecture.
   */
  private async push(
    userId: string,
    text: PushTextOf,
    data: PushPayload,
    burstLine: WrittenLine | null,
  ): Promise<void> {
    try {
      const tokens = await this.prisma.pushToken.findMany({ where: { userId } });
      // Un token stocké peut avoir été invalidé côté Expo depuis : on filtre avant l'envoi.
      const valid = tokens.filter((row) => Expo.isExpoPushToken(row.token));
      if (valid.length === 0) return;

      const { title, body } = text(pushStringsFor(await this.recipientLocale(userId)));
      const messages: ExpoPushMessage[] = valid.map((row) => ({
        to: row.token,
        sound: "default",
        // Le canal Android que l'app crée sous un nom traduit (#891) ; iOS l'ignore.
        channelId: PUSH_CHANNEL_ID,
        title,
        body,
        data,
      }));

      // Expo impose de découper les envois en lots ; le SDK s'en charge.
      const chunks = this.expo.chunkPushNotifications(messages);
      const tickets: ExpoPushTicket[] = [];
      for (const chunk of chunks) {
        tickets.push(...(await this.expo.sendPushNotificationsAsync(chunk)));
      }
      if (burstLine != null && tickets.some((ticket) => ticket.status === "ok")) {
        await this.markPushed(burstLine);
      }
      await this.handleTickets(userId, valid, tickets);
    } catch (error) {
      // Règle 2 : on journalise et on rend la main — l'action métier a déjà réussi.
      this.logger.error({ err: error, userId }, "Échec d'envoi de la notification push");
    }
  }

  /**
   * La langue du destinataire d'un push (#937), ou `null` si elle ne se lit pas — le push part
   * alors en français (`pushStringsFor`). Même parti que `userName` : une lecture en échec ne doit
   * pas coûter la notification entière, que le français suffit à porter.
   */
  private async recipientLocale(userId: string): Promise<string | null> {
    try {
      const user = await this.prisma.user.findUnique({
        where: { id: userId },
        select: { locale: true },
      });
      return user?.locale ?? null;
    } catch (error) {
      this.logger.error({ err: error, userId }, "Lecture de la langue du destinataire impossible");
      return null;
    }
  }

  /**
   * Dépouille les accusés d'Expo. **Tout ticket en erreur est journalisé**, pas seulement celui
   * qu'on sait traiter : un refus de livraison (credentials FCM absentes pour l'identifiant
   * d'application, message trop gros…) était jusqu'ici parfaitement silencieux — l'API croyait
   * avoir envoyé, le téléphone ne recevait rien, et aucun log ne le disait.
   *
   * On journalise l'**id** de la ligne, jamais le token. Depuis #90, le connaître ne suffit plus
   * à détourner les notifications de quelqu'un — il faut le secret d'installation — mais un log
   * n'a aucune raison de porter l'adresse d'un appareil identifié quand son id suffit.
   */
  private async handleTickets(
    userId: string,
    tokens: { id: string; token: string }[],
    tickets: ExpoPushTicket[],
  ): Promise<void> {
    const failures: { tokenId: string; error: string | null; message: string }[] = [];
    const unregisteredIds: string[] = [];

    for (const [index, token] of tokens.entries()) {
      const ticket = tickets[index];
      if (ticket?.status !== "error") continue;

      const error = ticket.details?.error ?? null;
      failures.push({ tokenId: token.id, error, message: ticket.message });
      // `DeviceNotRegistered` = l'app a été désinstallée, ou le token a tourné. Expo demande
      // explicitement de cesser d'y écrire : on supprime la ligne, sinon on conserverait des
      // adresses mortes qu'on réessaierait à chaque événement.
      if (error === "DeviceNotRegistered") unregisteredIds.push(token.id);
    }

    if (failures.length === 0) return;
    this.logger.error({ userId, failures }, "Notifications push refusées par Expo");

    if (unregisteredIds.length === 0) return;
    this.logger.info(
      { count: unregisteredIds.length },
      "Purge des tokens push d'appareils désinscrits",
    );
    await this.prisma.pushToken.deleteMany({ where: { id: { in: unregisteredIds } } });
  }
}

/**
 * Le type, s'il fait partie de ceux qu'on envoie par e-mail — `null` sinon.
 *
 * Les ajustements de cycle n'y sont pas : ils arrivent par rafales, et #98 n'en a groupé que le
 * push — l'e-mail suit la trace, une ligne par ajustement. La liste vit dans `@cmv/shared` parce
 * que l'écran de réglages la rend aussi.
 */
function emailableType(type: PersistedNotificationType): EmailableNotificationType | null {
  return EMAILABLE_NOTIFICATION_TYPES.find((emailable) => emailable === type) ?? null;
}
