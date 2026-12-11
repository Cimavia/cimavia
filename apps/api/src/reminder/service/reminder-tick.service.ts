import type { ReminderTickResultDto } from "@cmv/shared";
import {
  DAYS_PER_WEEK,
  InvoiceStatus,
  PlanStatus,
  planEndDate,
  ReminderEntityType,
  ReminderReason,
  ReminderStatus,
} from "@cmv/shared";
import { Inject, Injectable } from "@nestjs/common";
import type { Prisma } from "@prisma/client";
import { ClsService } from "nestjs-cls";
import { ownedBy } from "../../access/access.mapper";
import { PrismaService } from "../../infra/prisma/prisma.service";
import {
  NotificationService,
  type ReminderDueEvent,
} from "../../notification/notification.service";
import type { TenantPrisma } from "../../tenancy/tenancy.extension";
import { TENANT_PRISMA } from "../../tenancy/tenancy.module";
import { runAsCoach } from "../../tenancy/tenant-context.type";
import { shiftDbDate, startOfProductDay, toDbDate, toIsoDate } from "../../util/date.util";
import { retentionCutoff } from "../../util/retention.util";

/**
 * Combien de jours AVANT la fin d'un cycle le rappel de renouvellement devient dû. Une semaine :
 * assez tôt pour composer la suite, assez tard pour que la question soit d'actualité.
 */
const PLAN_ENDING_LEAD_DAYS = 7;

/**
 * Jusqu'où, en arrière, un rappel peut encore naître (#107). Il se compte depuis le plus tardif de
 * deux instants : l'échéance dérivée, ou l'émission de la cible (diffusion du cycle, émission de la
 * facture). Au-delà, le tick l'ignore : un cycle fini depuis des mois n'a plus de renouvellement à
 * proposer.
 *
 * L'émission compte, parce qu'une facture de rattrapage peut naître déjà échue depuis longtemps :
 * l'écran des factures la dit en retard dès son émission, la liste des rappels doit le dire aussi.
 *
 * C'est surtout ce qui rend la purge des rappels traités sans danger. L'index unique empêche la
 * régénération tant que la ligne existe ; une fois purgée, plus rien ne l'empêcherait, et un cycle
 * diffusé reste candidat pour toujours (`PlanStatus` n'a pas d'état « terminé »). Or les deux
 * instants précèdent la création du rappel — l'échéance est atteinte, la cible émise —, et une
 * ligne purgée n'a plus bougé depuis la rétention : tant que la fenêtre est plus courte que la
 * rétention, ils sont hors fenêtre. L'émission ne bouge pas : `publishedAt` et `issuedAt` ne sont
 * posés qu'une fois.
 *
 * L'échéance, elle, peut bouger : un cycle diffusé qu'on allonge, une facture dont on reporte
 * l'échéance. Si le rappel traité a déjà été purgé, la nouvelle échéance en fait naître un autre —
 * voulu : c'est une nouvelle fin, ou un nouveau retard. Tant que la ligne existe, l'index unique
 * l'empêche encore ; la différence tient au délai de rétention, et elle est assumée. Le rappel
 * encore à traiter d'un cycle décalé, lui, suit sa nouvelle fin (`realignPlanEnding`, #946).
 */
export const REMINDER_GENERATION_WINDOW_DAYS = 30;

const DAY_MS = 86_400_000;

/**
 * Génération automatique des rappels (#47) — le « scheduler », déclenché de l'extérieur.
 *
 * ## Le scope tenant hors requête
 *
 * Un tick n'a ni session ni acteur courant, là où l'extension Prisma **refuse** (fail closed) tout
 * modèle sans scope. On ne la contourne pas : **on lui donne un acteur**. Le balayage ouvre un
 * contexte CLS par coach (`cls.run` + `set`), si bien que chaque lecture reste filtrée et que le
 * `coachId` des rappels créés est **injecté par l'extension**, jamais écrit par ce service. Un bug
 * dans une requête de génération ne peut donc pas franchir la frontière d'un coach.
 *
 * Une seule lecture reste hors scope, et elle est nommée : **la liste des coachs**. `User` n'est pas
 * dans `TENANT_SCOPES` — le client tenant la refuserait par construction — d'où le `PrismaService`
 * de base, précédent établi par `UserDirectoryService` et `NotificationService`.
 *
 * ## L'idempotence n'est pas dans ce code
 *
 * Elle est dans l'index unique `(coachId, entityType, entityId, reason)` et dans `skipDuplicates`.
 * C'est délibéré : un tick toutes les cinq minutes rejouerait sinon les mêmes insertions, et une
 * vérification préalable en JavaScript laisserait une fenêtre entre la lecture et l'écriture. La
 * base tranche, le service n'a rien à retenir d'un passage à l'autre.
 *
 * ## Les échéances ne dépendent pas de l'heure du cron
 *
 * `dueAt` est **dérivé de la donnée** (fin du cycle moins une semaine, lendemain de l'échéance de
 * facture), jamais de `now`. Un tick en retard d'une heure — ou rejoué — produit donc exactement les
 * mêmes rappels : c'est ce qui rend la granularité du déclencheur externe sans conséquence.
 *
 * ## Les rappels restent au propriétaire du cycle (#607)
 *
 * Un Coach lit aussi les cycles qu'on lui ouvre, et leurs factures : le scope seul lui en ferait
 * générer les rappels. Chaque lecture de génération se borne donc à SES cycles (`coachId`) — c'est
 * le propriétaire qui renouvelle et qui relance. Et quand un autre Coach règle une facture, le
 * rappel du propriétaire se clôt au passage suivant (`closeSettledOverdue`).
 *
 * ## Une fenêtre, pas tout l'historique (#107)
 *
 * Seule une cible échue ou émise dans les `REMINDER_GENERATION_WINDOW_DAYS` derniers jours engendre
 * un rappel. Une panne du tick plus longue que la fenêtre en perdrait donc : elle serait bruyante
 * bien avant (le job rouge à chaque passage).
 *
 * Les conversions passent par `util/date.util` (`toDbDate`, `shiftDbDate`, `toIsoDate`), qui fait
 * déjà le pont entre les colonnes `@db.Date` et les dates civiles de `@cmv/shared` : `Plan.startDate`
 * et `Invoice.dueDate` sont des dates SANS heure, ancrées à minuit UTC en base.
 *
 * Une échéance, elle, est un INSTANT : le jour où elle tombe commence à minuit **à Paris**
 * (`startOfProductDay`, « Tranché en #321 »), pas à minuit UTC. Sans quoi le rappel « facture en
 * retard » ne devenait dû qu'à 1 h ou 2 h du matin, quand l'écran des factures — qui compte dans le
 * fuseau du lecteur — l'annonçait déjà en retard depuis minuit.
 */
@Injectable()
export class ReminderTickService {
  constructor(
    private readonly prisma: PrismaService,
    @Inject(TENANT_PRISMA) private readonly db: TenantPrisma,
    private readonly cls: ClsService,
    private readonly notifications: NotificationService,
  ) {}

  async run(
    now: Date,
  ): Promise<
    Pick<
      ReminderTickResultDto,
      "scannedCoaches" | "createdReminders" | "pushedReminders" | "purgedReminders"
    >
  > {
    // `isCoach` et non `role` : depuis #9, un compte peut coacher SANS avoir COACH pour persona
    // (il porte les deux capacités et atterrit côté athlète). Filtrer sur le rôle l'aurait laissé
    // hors du balayage — pas d'erreur, juste des rappels qui n'arrivent plus.
    const coaches = await this.prisma.user.findMany({
      where: { isCoach: true },
      select: { id: true },
    });

    let createdReminders = 0;
    let pushedReminders = 0;
    // Séquentiel, et non `Promise.all` : chaque itération pose un contexte CLS distinct, et les
    // paralléliser ferait courir N balayages sur la même connexion pour un gain nul à l'échelle du
    // MVP. Le jour où ça compte, c'est le nombre de coachs par tick qu'on bornera, pas ceci.
    for (const coach of coaches) {
      const result = await this.runForCoach(coach.id, now);
      createdReminders += result.created;
      pushedReminders += result.pushed;
    }

    // La purge dans une SECONDE passe, une fois les rappels de TOUS les coachs générés et poussés :
    // une suppression qui lève chez l'un ne doit priver aucun autre de ses rappels. Le tick rend
    // alors une erreur — le job rouge —, mais après que tout ce qui comptait est parti.
    let purgedReminders = 0;
    for (const coach of coaches) {
      purgedReminders += await runAsCoach(this.cls, coach.id, () => this.purgeHandled(now));
    }

    return { scannedCoaches: coaches.length, createdReminders, pushedReminders, purgedReminders };
  }

  /**
   * Un contexte tenant pour CE coach (`runAsCoach`) : tout ce qui suit passe par l'extension,
   * filtré et injecté. Acteur SYNTHÉTIQUE, à titre de coach seulement : les rappels sont un outil
   * privé du coach (seul modèle sans scope athlète, cf. TENANT_SCOPES).
   */
  private runForCoach(coachId: string, now: Date): Promise<{ created: number; pushed: number }> {
    return runAsCoach(this.cls, coachId, async () => {
      // La clôture d'abord : un rappel dont la facture est réglée ne doit plus partir en push.
      await this.closeSettledOverdue();
      await this.closeEndedFollow();
      // Avant le push : le rappel recalé d'un cycle reporté part dans ce passage, si sa nouvelle
      // échéance est déjà atteinte.
      const endings = await this.planEndings(coachId);
      await this.realignPlanEnding(endings, now);
      // La génération ensuite : un rappel créé par CE tick et déjà dû doit partir en push dans la
      // foulée, pas au tick suivant.
      const created = await this.generate(coachId, endings, now);
      const pushed = await this.pushDue(coachId, now);
      return { created, pushed };
    });
  }

  private async generate(coachId: string, endings: PlanEnding[], now: Date): Promise<number> {
    const candidates = [
      ...planEndingRows(endings, now),
      ...(await this.invoiceOverdueRows(coachId, now)),
    ];
    if (candidates.length === 0) return 0;

    // `coachId` n'est PAS dans les données : l'extension l'injecte (`scopeData`). C'est la
    // garantie que ce service ne peut pas écrire chez un autre coach, même en se trompant.
    const { count } = await this.db.reminder.createMany({
      data: candidates as Prisma.ReminderCreateManyInput[],
      skipDuplicates: true,
    });
    return count;
  }

  /**
   * Clôt le rappel « facture en retard » d'une facture que le coach ne doit plus relancer (#607).
   *
   * Quand il la règle lui-même, `ReminderService.closeInvoiceOverdue` le clôt dans la transaction.
   * Mais un Coach à qui le cycle est ouvert en Écriture peut la régler aussi : sa transaction ne
   * voit que SES rappels, et celui du propriétaire resterait ouvert. On ne l'écrit pas depuis la
   * transaction de l'autre par le client de base : le tick du propriétaire le rattrape, sous son
   * propre acteur, et la frontière du coach n'est franchie par aucune écriture.
   *
   * Même règle que la clôture en transaction : le rappel GÉNÉRÉ seul, et `PENDING` seul.
   */
  private async closeSettledOverdue(): Promise<void> {
    const overdue = {
      entityType: ReminderEntityType.INVOICE,
      reason: ReminderReason.INVOICE_OVERDUE,
      status: ReminderStatus.PENDING,
    };
    const reminders = await this.db.reminder.findMany({
      where: overdue,
      select: { entityId: true },
    });
    if (reminders.length === 0) return;

    const settled = await this.db.invoice.findMany({
      where: {
        id: { in: reminders.map((reminder) => reminder.entityId) },
        status: { not: InvoiceStatus.PENDING },
      },
      select: { id: true },
    });
    if (settled.length === 0) return;

    await this.db.reminder.updateMany({
      where: { ...overdue, entityId: { in: settled.map((invoice) => invoice.id) } },
      data: { status: ReminderStatus.DONE },
    });
  }

  /**
   * Les rappels générés d'un suivi terminé (#909) : « fin de cycle » sur un cycle du couple,
   * « facture en retard » sur une facture de ce cycle. Le tick n'en génère plus ; ceux d'avant la
   * rupture s'effacent ici, sous l'acteur du Coach, comme `closeSettledOverdue` — la rupture, que
   * l'athlète peut faire, n'écrit pas dans les rappels du Coach.
   *
   * Supprimés, et non écartés : un rappel généré puis traité ne renaît pas (index d'unicité). Un
   * `DISMISSED` survivrait donc à une réactivation, et la facture toujours impayée du suivi repris
   * ne serait plus relancée. Supprimé, il renaît au tick qui suit la reprise, dans la fenêtre de
   * génération — comme s'il n'avait jamais été vu. Rien n'est perdu : c'est le tick qui l'avait
   * écrit, pas le Coach.
   *
   * Sauf celui que le Coach a annoté : la note le lui approprie (#105), comme un rappel saisi à la
   * main, et l'effacer la perdrait. Il reste, et part à son échéance. Une échéance repoussée sans
   * note ne se distingue pas de celle du tick : effacée, elle renaît à la date générée.
   */
  private async closeEndedFollow(): Promise<void> {
    const generated = {
      status: ReminderStatus.PENDING,
      reason: { in: [ReminderReason.PLAN_ENDING, ReminderReason.INVOICE_OVERDUE] },
      note: null,
    };
    const reminders = await this.db.reminder.findMany({
      where: generated,
      select: { entityType: true, entityId: true },
    });
    const idsOf = (entityType: ReminderEntityType) =>
      reminders.filter((reminder) => reminder.entityType === entityType).map((r) => r.entityId);
    const planIds = idsOf(ReminderEntityType.PLAN);
    const invoiceIds = idsOf(ReminderEntityType.INVOICE);
    if (planIds.length === 0 && invoiceIds.length === 0) return;

    const ended = { followEndedAt: { not: null } };
    const [plans, invoices] = await Promise.all([
      planIds.length === 0
        ? []
        : this.db.plan.findMany({ where: { id: { in: planIds }, ...ended }, select: { id: true } }),
      invoiceIds.length === 0
        ? []
        : this.db.invoice.findMany({
            where: { id: { in: invoiceIds }, plan: ended },
            select: { id: true },
          }),
    ]);
    const endedIds = [...plans, ...invoices].map((row) => row.id);
    if (endedIds.length === 0) return;

    await this.db.reminder.deleteMany({ where: { ...generated, entityId: { in: endedIds } } });
  }

  /**
   * Le rappel « fin de cycle » resté sur l'ANCIENNE fin d'un cycle décalé (#946) : reporté (#231),
   * une semaine insérée devant la suite, ou ajoutée en fin (#312). Il passe à la nouvelle échéance,
   * comme si le Coach l'avait repoussé : `readAt` et `pushedAt` repartent de zéro (#295), le rappel
   * revient dans le centre et part en push quand elle arrive.
   *
   * Ici et non dans la transaction du décalage : un Coach à qui le cycle est ouvert en Écriture
   * (#607) peut le décaler, et sa transaction ne voit que SES rappels. Le tick du propriétaire le
   * rattrape sous son propre acteur, comme `closeSettledOverdue` — au plus un passage plus tard.
   *
   * Recalé EN PLACE, pas effacé puis régénéré : le rappel garde son identifiant, qu'un écran ouvert
   * cite encore pour le marquer fait, et aucune panne entre deux écritures ne le fait disparaître.
   *
   * Seul le rappel que le tick a écrit, et que personne n'a déplacé depuis : `PENDING`, et daté
   * EXACTEMENT de l'échéance d'une fin antérieure (`fromEarlierEnd`). Un rappel que le Coach a
   * avancé ou repoussé n'y tombe pas : c'est sa date, il la garde. Annoté, il suit quand même — le
   * recalage n'efface rien, la note reste, et c'est toujours la fin du cycle qu'elle accompagne. Un
   * rappel déjà traité le reste (« Tranché en #946 ») : le Coach a répondu à la question, un report
   * ne la repose pas.
   *
   * Pas vers une échéance passée et hors de la fenêtre de génération (#107) : le tick n'y ferait
   * plus naître de rappel, il n'y en ramène pas un — qui repartirait en push — pour un cycle fini
   * depuis des mois.
   *
   * Écrit à l'échéance LUE, comme l'estampille de `pushDue` : un report du Coach arrivé entre la
   * lecture et l'écriture n'est pas écrasé.
   */
  private async realignPlanEnding(endings: PlanEnding[], now: Date): Promise<void> {
    const open = endings.filter(
      ({ dueAt, publishedAt }) => dueAt > now || inGenerationWindow(dueAt, publishedAt, now),
    );
    if (open.length === 0) return;
    const generated = {
      entityType: ReminderEntityType.PLAN,
      reason: ReminderReason.PLAN_ENDING,
      status: ReminderStatus.PENDING,
    };
    const reminders = await this.db.reminder.findMany({
      where: { ...generated, entityId: { in: open.map((ending) => ending.planId) } },
      select: { id: true, entityId: true, dueAt: true },
    });
    const endingOf = new Map(open.map((ending) => [ending.planId, ending]));

    for (const { id, entityId, dueAt } of reminders) {
      const ending = endingOf.get(entityId);
      if (ending == null || !fromEarlierEnd(dueAt, ending)) continue;
      await this.db.reminder.updateMany({
        where: { ...generated, id, dueAt },
        data: { dueAt: ending.dueAt, readAt: null, pushedAt: null },
      });
    }
  }

  /**
   * Le push à l'échéance (#47) — la dette **R-1**. Sans lui, un rappel qui devient dû n'émettait
   * aucun signal : il n'apparaissait qu'au prochain chargement du centre.
   *
   * `pushedAt: null` est ce qui rend le tick idempotent : la sélection ne voit que ce qui n'est pas
   * encore parti, deux passages rapprochés ne poussent donc pas deux fois, et un tick manqué
   * rattrape au suivant. Rien n'est persisté côté notifications — l'entrée du centre reste
   * CALCULÉE, sinon le rappel apparaîtrait en double (cf. `NotificationService.notifyReminderDue`).
   *
   * L'estampille est posée APRÈS l'envoi, en un seul `updateMany`. Le compromis se lit dans cet
   * ordre : un arrêt brutal entre les deux fait repartir le push au tick suivant. Un doublon vaut
   * mieux qu'un rappel silencieux — et `push()` ne lève jamais (règle 2 de `NotificationService`),
   * donc le cas ne peut venir que d'un process tué.
   *
   * L'estampille ne vaut que pour l'échéance LUE (#295) : le coach peut repousser un rappel pendant
   * que les envois défilent, et son report remet `pushedAt` à `null`. Estampiller par `id` seul
   * marquerait alors la NOUVELLE échéance comme poussée sans que rien ne soit parti pour elle — le
   * rappel resterait muet le jour venu. Le couple `(id, dueAt)` laisse ce report intact.
   */
  private async pushDue(coachId: string, now: Date): Promise<number> {
    const due = await this.db.reminder.findMany({
      where: { status: ReminderStatus.PENDING, dueAt: { lte: now }, pushedAt: null },
      select: { id: true, dueAt: true, note: true, reason: true },
    });
    /**
     * La note du coach l'emporte sur le motif — même précédence que `reminderLabel`. Le motif part
     * tel quel : le catalogue serveur le traduit dans la langue du coach (#937).
     *
     * Un rappel sans note NI motif est écarté, pas rattrapé par un libellé par défaut : l'API
     * garantit qu'au moins l'un des deux existe, et inventer un texte ferait pousser une phrase que
     * personne n'a écrite (règle « nullable, pas de repli silencieux »). Il reste alors non poussé,
     * donc visible comme anomalie plutôt que déguisé en notification plausible.
     */
    const pushable = due.flatMap((reminder) => {
      const label = pushLabelOf(reminder);
      return label == null ? [] : [{ id: reminder.id, dueAt: reminder.dueAt, label }];
    });
    if (pushable.length === 0) return 0;

    for (const reminder of pushable) {
      await this.notifications.notifyReminderDue({
        coachId,
        reminderId: reminder.id,
        label: reminder.label,
      });
    }

    await this.db.reminder.updateMany({
      where: { OR: pushable.map(({ id, dueAt }) => ({ id, dueAt })) },
      data: { pushedAt: now },
    });
    return pushable.length;
  }

  /**
   * La rétention des rappels traités (#107, dette R-5) : un rappel fait ou écarté que personne n'a
   * retouché depuis `HANDLED_RETENTION_DAYS` est supprimé. `DISMISSED` étant la suppression douce,
   * c'est ici que le rappel écarté quitte vraiment la base.
   *
   * - **`PENDING` jamais**, quelle que soit son ancienneté : un rappel en retard depuis six mois
   *   reste un rappel en retard. Les statuts traités sont NOMMÉS plutôt que « tout sauf PENDING » :
   *   un statut ajouté demain ne sera pas purgé sans qu'on l'ait décidé.
   * - **`updatedAt`, faute de date de traitement** : c'est le dernier geste du coach (statut, note,
   *   lecture). Toute retouche après coup repousse donc la purge — le sens sûr.
   * - **Par le client scopé**, dans le contexte de CE coach : la purge ne peut pas franchir sa
   *   frontière, et n'a demandé aucune exception au scope.
   * - **Sans renaissance** : le rappel généré, une fois purgé, n'est plus protégé par l'index
   *   unique ; c'est la fenêtre de génération, plus courte que la rétention, qui l'empêche de
   *   revenir (`REMINDER_GENERATION_WINDOW_DAYS`).
   */
  private async purgeHandled(now: Date): Promise<number> {
    const { count } = await this.db.reminder.deleteMany({
      where: {
        status: { in: [ReminderStatus.DONE, ReminderStatus.DISMISSED] },
        updatedAt: { lt: retentionCutoff(now) },
      },
    });
    return count;
  }

  /**
   * L'échéance du rappel « le cycle se termine » de chaque cycle DIFFUSÉ du coach : la fin du cycle
   * **moins une semaine**, donc une valeur dérivée du cycle — deux ticks successifs calculent la
   * même. Toutes, sans filtre de fenêtre : la génération ne garde que celles déjà atteintes
   * (`planEndingRows`), le recalage d'un cycle décalé les lit toutes (`realignPlanEnding`).
   *
   * Les cycles DRAFT sont ignorés : un cycle jamais diffusé n'a pas de renouvellement à proposer.
   * Ceux d'un suivi terminé aussi (#909) : on ne renouvelle pas le cycle d'un athlète parti.
   */
  private async planEndings(coachId: string): Promise<PlanEnding[]> {
    /**
     * DEUX requêtes scopées plutôt qu'un `_count` imbriqué : l'extension n'intercepte que le
     * premier niveau, un compteur de relation se lirait donc SANS filtre tenant (piège n°2 du scope
     * automatique). Le `groupBy` sur `PlanWeek`, lui, passe par l'extension comme le reste — même
     * précaution que `ReminderService.resolveTargetLabels`.
     */
    const [plans, weekCounts] = await Promise.all([
      this.db.plan.findMany({
        where: { ...ownedBy(coachId), status: PlanStatus.PUBLISHED, followEndedAt: null },
        select: { id: true, startDate: true, publishedAt: true },
      }),
      this.db.planWeek.groupBy({ by: ["planId"], where: ownedBy(coachId), _count: { _all: true } }),
    ]);

    const weeksByPlan = new Map(weekCounts.map((row) => [row.planId, row._count._all]));

    return plans.flatMap((plan) => {
      const endDate = planEndDate(toIsoDate(plan.startDate), weeksByPlan.get(plan.id) ?? 0);
      // `null` = cycle sans semaine, ou date illisible. On ne devine pas une fin de cycle.
      if (endDate == null) return [];

      const dueDay = shiftDbDate(toDbDate(endDate), -PLAN_ENDING_LEAD_DAYS);
      return [
        {
          planId: plan.id,
          dueDay,
          dueAt: startOfProductDay(dueDay),
          publishedAt: plan.publishedAt,
        },
      ];
    });
  }

  /**
   * « Facture en retard » — sur les factures ÉMISES dont l'échéance est dépassée.
   *
   * `OVERDUE` n'est pas un statut stocké (cf. `resolveInvoiceState`) : c'est une facture `PENDING`
   * dont la `dueDate` est passée. L'échéance du rappel est le **lendemain** de celle de la facture,
   * l'instant exact où elle bascule en retard — encore une fois dérivée de la donnée, pas de `now`.
   *
   * Les brouillons et les factures annulées sont hors du lot : rien à relancer. Celles d'un suivi
   * terminé aussi (#909) : le Coach peut encore les dire payées ou les annuler, mais le tick ne
   * relance pas un athlète parti. Une facture sans cycle n'a pas de suivi qui la dise terminée.
   */
  private async invoiceOverdueRows(coachId: string, now: Date): Promise<ReminderSeed[]> {
    const invoices = await this.db.invoice.findMany({
      // Un athlète qui a supprimé son compte ne se relance plus (#256) : le statut reste au coach.
      where: {
        ...ownedBy(coachId),
        status: InvoiceStatus.PENDING,
        erasedAthleteName: null,
        OR: [{ planId: null }, { plan: { followEndedAt: null } }],
      },
      select: { id: true, dueDate: true, issuedAt: true },
    });

    return invoices.flatMap((invoice) => {
      const dueAt = startOfProductDay(shiftDbDate(invoice.dueDate, 1));
      // La facture n'est pas encore en retard : `resolveInvoiceState` dirait `PENDING`, pas
      // `OVERDUE`. Les deux moitiés doivent s'accorder, sinon la liste des rappels annoncerait un
      // retard que l'écran des factures ne montre pas. `now` vient de l'appelant, jamais de
      // `new Date()` ici : le service reste testable sans horloge, comme `ReminderService.summary`.
      // Échue ET émise depuis plus longtemps que la fenêtre : on ne relance plus (#107).
      if (!inGenerationWindow(dueAt, invoice.issuedAt, now)) return [];

      return [
        {
          entityType: ReminderEntityType.INVOICE,
          entityId: invoice.id,
          reason: ReminderReason.INVOICE_OVERDUE,
          dueAt,
          note: null,
          status: ReminderStatus.PENDING,
        },
      ];
    });
  }
}

/**
 * L'échéance d'un cycle diffusé : le jour (colonne `@db.Date`) et l'instant où son rappel de fin
 * devient dû — minuit à Paris ce jour-là.
 */
type PlanEnding = { planId: string; dueDay: Date; dueAt: Date; publishedAt: Date | null };

/**
 * « Le cycle se termine » — sur les cycles dont l'échéance est déjà atteinte : générer plus tôt
 * remplirait la liste de rappels qui ne veulent encore rien dire. Et seulement si elle tombe dans
 * la fenêtre de génération : sans elle, tout cycle diffusé resterait candidat à vie (#107).
 */
function planEndingRows(endings: PlanEnding[], now: Date): ReminderSeed[] {
  return endings.flatMap(({ planId, dueAt, publishedAt }) => {
    if (!inGenerationWindow(dueAt, publishedAt, now)) return [];
    return [
      {
        entityType: ReminderEntityType.PLAN,
        entityId: planId,
        reason: ReminderReason.PLAN_ENDING,
        dueAt,
        note: null,
        status: ReminderStatus.PENDING,
      },
    ];
  });
}

/**
 * L'échéance qu'aurait laissée la même fin, des semaines plus tôt : celle d'un rappel écrit par le
 * tick avant que le cycle ne se décale. Un cycle commence un lundi et se décale par semaines
 * entières, son échéance tombe donc toujours à minuit à Paris, un nombre entier de semaines avant
 * la nouvelle.
 *
 * Le nombre de semaines se déduit de l'écart arrondi — un changement d'heure le décale d'une heure,
 * pas d'une semaine —, puis l'échéance se recalcule pour être comparée À L'INSTANT près : un rappel
 * que le Coach a déplacé ne retombe pas pile sur minuit, sept jours en arrière.
 *
 * Sauf à l'y poser exprès — l'API accepte tout instant. Pris pour celui du tick, il est recalé une
 * fois, puis laissé : la collision est assumée plutôt que de marquer chaque rappel généré de la fin
 * qu'il vise, ce qui demanderait une colonne et une migration.
 */
function fromEarlierEnd(dueAt: Date, ending: PlanEnding): boolean {
  const weeks = Math.round((ending.dueAt.getTime() - dueAt.getTime()) / (DAYS_PER_WEEK * DAY_MS));
  if (weeks < 1) return false;
  const earlier = startOfProductDay(shiftDbDate(ending.dueDay, -DAYS_PER_WEEK * weeks));
  return earlier.getTime() === dueAt.getTime();
}

/**
 * L'échéance est atteinte, et elle ou l'émission de la cible tombe dans la fenêtre de génération.
 * Bornes incluses. La fenêtre se compte en heures (30 × 24 h), pas en jours civils : un changement
 * d'heure la décale d'une heure, sans conséquence sur ce qu'elle protège.
 *
 * `issuedAt` à `null` (cible jamais émise, ou donnée d'avant le champ) : seule l'échéance compte.
 */
function inGenerationWindow(dueAt: Date, issuedAt: Date | null, now: Date): boolean {
  if (dueAt > now) return false;
  const oldest = now.getTime() - REMINDER_GENERATION_WINDOW_DAYS * DAY_MS;
  return Math.max(dueAt.getTime(), issuedAt?.getTime() ?? 0) >= oldest;
}

// Une ligne à insérer, SANS son tenant : `coachId` est ajouté par l'extension Prisma. Le type le dit
// plutôt que de laisser un `as` isolé s'en charger — c'est la même précaution que dans
// `ReminderService.create`.
type ReminderSeed = Omit<Prisma.ReminderCreateManyInput, "coachId">;

/** Ce que dit le push d'un rappel : sa note, sinon son motif, sinon rien (`null`). */
function pushLabelOf(reminder: {
  note: string | null;
  reason: ReminderReason | null;
}): ReminderDueEvent["label"] | null {
  if (reminder.note != null) return { note: reminder.note };
  if (reminder.reason != null) return { reason: reminder.reason };
  return null;
}
