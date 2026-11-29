import type {
  CreateReminderInput,
  ReminderDto,
  ReminderHistoryPageDto,
  ReminderHistoryQuery,
  ReminderSummaryDto,
  UpdateReminderInput,
  UpdateReminderStatusInput,
} from "@cmv/shared";
import {
  REMINDER_PAGE_SIZE,
  ReminderEntityType,
  ReminderReason,
  ReminderStatus,
} from "@cmv/shared";
import { BadRequestException, Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma, Reminder } from "@prisma/client";
import { ClsService } from "nestjs-cls";
import { ownedBy } from "../../access/access.mapper";
import type { TenantPrisma, TenantTx } from "../../tenancy/tenancy.extension";
import { TENANT_PRISMA } from "../../tenancy/tenancy.module";
import { currentActor } from "../../tenancy/tenant-context.type";
import {
  decodeCursor,
  newestFirstPageOf,
  olderThan,
  RECENTLY_TOUCHED_FIRST,
} from "../../util/cursor-page.util";
import { type ReminderTargetLabels, toReminderDto } from "../reminder.mapper";

/**
 * Rappels du coach (#44) — création manuelle, liste, marquage, report d'échéance (#105).
 *
 * Outil PRIVÉ du coach : le scope tenant est `coachId` seul, sans `athleteId`. Un athlète qui
 * atteindrait ce service serait refusé par l'extension Prisma — mais par une ERREUR, pas un 403,
 * d'où le `@RequireCapability("coach")` porté par le contrôleur.
 *
 * Aucun scheduler : « dû » se calcule à la lecture (`isReminderDue`, @cmv/shared), comme le « en
 * retard » d'une facture. Ce service ne fait donc que du CRUD ; c'est le centre de notifications
 * (#51) qui applique la dérivation temporelle.
 */
@Injectable()
export class ReminderService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly db: TenantPrisma,
    private readonly cls: ClsService,
  ) {}

  /**
   * Les rappels du coach : ceux **à traiter** d'abord (le plus en retard en tête), puis les traités
   * (les plus récemment touchés en tête).
   *
   * DEUX requêtes plutôt qu'un `orderBy` unique, et c'est le point important : avec une seule liste
   * bornée, un coach ayant cent rappels traités verrait ses rappels À TRAITER tomber hors de la
   * borne — l'écran cacherait précisément ce qu'il existe pour montrer. Chaque segment a donc sa
   * borne, et son ordre naturel : l'urgence pour l'un, la récence pour l'autre.
   */
  async list(): Promise<ReminderDto[]> {
    const [pending, handled] = await Promise.all([
      this.db.reminder.findMany({
        where: { status: ReminderStatus.PENDING },
        orderBy: { dueAt: "asc" },
        take: REMINDER_PAGE_SIZE,
      }),
      this.db.reminder.findMany({
        where: { status: { not: ReminderStatus.PENDING } },
        orderBy: { updatedAt: "desc" },
        take: REMINDER_PAGE_SIZE,
      }),
    ]);

    return this.toDtos([...pending, ...handled]);
  }

  /**
   * Les rappels **à traiter**, le plus en retard en tête (#106) — l'ordre de travail. Bornés à
   * `REMINDER_PAGE_SIZE`, sans page suivante : un coach qui a cent rappels en retard a un problème
   * que la pagination ne résout pas. Servis à part de l'historique, chacun avec sa borne : sur une
   * liste unique, une pile de rappels traités pousserait ceux-ci hors de la borne.
   */
  async listPending(): Promise<ReminderDto[]> {
    const pending = await this.db.reminder.findMany({
      where: { status: ReminderStatus.PENDING },
      orderBy: { dueAt: "asc" },
      take: REMINDER_PAGE_SIZE,
    });
    return this.toDtos(pending);
  }

  /**
   * Une page de l'**historique** — faits et abandonnés —, du plus récemment touché au plus ancien
   * (#106). Le seul segment qui s'accumule, donc le seul paginé.
   *
   * Le curseur porte `(updatedAt, id)`, qui n'est pas monotone : un rappel rouvert puis retraité
   * pendant qu'on pagine remonte en tête et saute des pages suivantes. C'est assumé, comme pour la
   * boîte des débriefs (#201) — la relecture de la première page le rend, et le client dédoublonne
   * (`boxOfPages`). Un rappel ROUVERT, lui, sort simplement de l'historique.
   *
   * Pas d'index `(coachId, status, updatedAt)` : la purge de #107 borne l'historique à six mois,
   * quelques centaines de lignes par coach au plus, que l'index `(coachId, status, dueAt)` borne
   * déjà au coach courant.
   */
  async listHandled(query: ReminderHistoryQuery): Promise<ReminderHistoryPageDto> {
    // Décodé d'abord : un curseur illisible est un 400, pas une première page servie en silence.
    const position = query.before == null ? null : decodeCursor(query.before);

    const newestFirst = await this.db.reminder.findMany({
      where: { status: { not: ReminderStatus.PENDING }, ...olderThan(position, "updatedAt") },
      orderBy: [...RECENTLY_TOUCHED_FIRST],
      // Une ligne de plus que la page : elle dit qu'il reste plus ancien, sans second comptage.
      take: query.limit + 1,
    });

    const page = newestFirstPageOf(newestFirst, query.limit, "updatedAt");
    return { items: await this.toDtos(page.rows), nextCursor: page.nextCursor };
  }

  /**
   * Les compteurs de la tuile du tableau de bord et des segments de « Mes rappels », sans charger
   * une seule ligne : trois `count` sur l'index, là où `list()` renverrait jusqu'à 200 rappels pour
   * qu'on les mesure.
   *
   * **`dueCount` ne filtre PAS sur `readAt`**, contrairement à `countDueUnread` qui alimente le badge
   * de la cloche. La différence est le cœur de la méthode : `readAt` dit « vu dans le centre »,
   * `status` dit « traité ». Compter les dus NON LUS viderait la tuile « à traiter » dès que le coach
   * a déroulé ses notifications, sans qu'il ait rien fait.
   *
   * Les deux nombres s'emboîtent (`dueCount <= pendingCount`) : un rappel dû est un rappel à traiter
   * dont l'échéance est passée. Les afficher côte à côte montrerait deux fois les mêmes rappels.
   *
   * `handledCount` (#106) donne, avec `pendingCount`, le total de chaque segment de « Mes rappels » :
   * la liste n'est plus entière, un compteur tiré des lignes chargées serait faux.
   */
  async summary(now: Date): Promise<ReminderSummaryDto> {
    const [dueCount, pendingCount, handledCount] = await Promise.all([
      this.db.reminder.count({ where: dueWhere(now) }),
      this.db.reminder.count({ where: { status: ReminderStatus.PENDING } }),
      this.db.reminder.count({ where: { status: { not: ReminderStatus.PENDING } } }),
    ]);
    return { dueCount, pendingCount, handledCount };
  }

  /**
   * Crée un rappel sur un cycle ou une facture. La cible est vérifiée **possédée** avant écriture :
   * `entityId` n'a pas de clé étrangère, et une FK n'imposerait de toute façon pas le tenant
   * (piège n°3 du scope automatique). Sans ce contrôle, un coach poserait un rappel sur le cycle
   * d'un autre — et en lirait le titre dans `targetLabel`.
   */
  async create(input: CreateReminderInput): Promise<ReminderDto> {
    await this.assertTargetOwned(input.entityType, input.entityId);

    // coachId injecté par le tenancy layer (extension Prisma) — d'où le cast.
    const created = await this.db.reminder.create({
      data: {
        entityType: input.entityType,
        entityId: input.entityId,
        dueAt: new Date(input.dueAt),
        note: input.note,
        status: ReminderStatus.PENDING,
      } satisfies Omit<
        Prisma.ReminderUncheckedCreateInput,
        "coachId"
      > as Prisma.ReminderUncheckedCreateInput,
    });
    return this.toDto(created);
  }

  /**
   * Marquage fait / abandonné, et retour en arrière — un simple toggle, réversible dans les deux
   * sens (comme le statut payé/impayé d'une facture) : rouvrir un rappel marqué fait par erreur ne
   * doit pas obliger à en recréer un.
   *
   * Idempotent : remarquer le même statut ne réécrit rien, donc ne redate pas `updatedAt` — sans
   * quoi un rappel traité remonterait en tête de l'historique à chaque clic répété.
   *
   * `readAt` n'est PAS touché : il dit « vu dans le centre », pas « traité ». Rouvrir un rappel déjà
   * vu ne le rend pas neuf ; il redevient simplement dû.
   */
  async updateStatus(id: string, input: UpdateReminderStatusInput): Promise<ReminderDto> {
    const reminder = await this.getOwnedOrThrow(id);
    if (reminder.status === input.status) return this.toDto(reminder);

    const updated = await this.db.reminder.update({
      where: { id },
      data: { status: input.status },
    });
    return this.toDto(updated);
  }

  /**
   * Repousse l'échéance, corrige la note, ou les deux (#105) — la dette **R-3**. Sans cette route,
   * reprogrammer un rappel demandait de le traiter puis d'en créer un autre : deux gestes, et un
   * historique de doublons.
   *
   * **`readAt` est remis à `null` quand l'échéance BOUGE**, et c'est la décision de cette issue.
   * `readAt` dit « vu à CETTE échéance-là » : une nouvelle échéance est une nouvelle occurrence.
   * Le laisser en place produirait le scénario suivant — je reporte un rappel d'hier à la semaine
   * prochaine, il sort du centre (il n'est plus dû), il y revient dans huit jours **déjà lu**, et
   * son badge ne s'allume jamais. C'est exactement ce que `markAllDueRead` s'interdit par l'autre
   * bout, en épargnant les rappels encore à venir.
   *
   * **`pushedAt` suit le même chemin, pour la même raison (#295)** : il dit « poussé pour CETTE
   * échéance-là ». Le laisser en place sortait définitivement le rappel de la vue du tick, qui ne
   * sélectionne que `pushedAt: null` — je repousse à demain un rappel déjà poussé, et demain rien
   * ne part, alors qu'il est redevenu dû.
   *
   * La comparaison porte sur les VALEURS, pas sur la présence du champ : renvoyer l'échéance
   * inchangée depuis un formulaire d'édition ne doit ni rallumer le badge d'un rappel déjà vu, ni
   * le faire repousser.
   *
   * Idempotent comme `updateStatus`, et pour la même raison : un corps qui ne change rien ne
   * réécrit pas, donc ne redate pas `updatedAt` — sans quoi un rappel traité remonterait en tête de
   * l'historique, qui est trié dessus.
   *
   * Le statut n'est PAS modifiable ici (`.strict()` le refuse) : il a sa propre route, et deux
   * chemins vers la même transition en laisseraient un seul testé.
   */
  async update(id: string, input: UpdateReminderInput): Promise<ReminderDto> {
    const reminder = await this.getOwnedOrThrow(id);

    const nextDueAt = input.dueAt == null ? null : new Date(input.dueAt);
    const dueAtChange =
      nextDueAt != null && nextDueAt.getTime() !== reminder.dueAt.getTime()
        ? { dueAt: nextDueAt, readAt: null, pushedAt: null }
        : null;
    const noteChange =
      input.note != null && input.note !== reminder.note ? { note: input.note } : null;

    if (dueAtChange == null && noteChange == null) return this.toDto(reminder);

    const updated = await this.db.reminder.update({
      where: { id },
      data: { ...dueAtChange, ...noteChange },
    });
    return this.toDto(updated);
  }

  /**
   * Purge les rappels visant un cycle et sa facture, DANS la transaction de suppression du cycle
   * (appelé par `PlanService.delete`).
   *
   * C'est ici que le raisonnement de la dette N-4 ne suffit plus. Pour une notification, la cible
   * disparue est théorique — « aucun flux MVP n'y mène » (#102). Pour un rappel, le flux existe :
   * un cycle DRAFT se supprime, et #45 propose justement de poser un rappel dessus. On ne laisse
   * donc pas la ligne pointer vers le vide, on la supprime avec sa cible.
   *
   * La facture est incluse parce qu'elle part en cascade avec le cycle (`Invoice.planId`, Cascade) :
   * un rappel « facture en retard » survivrait à une facture qui n'existe plus.
   */
  async purgeForPlan(tx: TenantTx, planId: string): Promise<void> {
    const invoice = await tx.invoice.findFirst({ where: { planId }, select: { id: true } });
    const targets: Prisma.ReminderWhereInput[] = [
      { entityType: ReminderEntityType.PLAN, entityId: planId },
    ];
    if (invoice != null) {
      targets.push({ entityType: ReminderEntityType.INVOICE, entityId: invoice.id });
    }
    await tx.reminder.deleteMany({ where: { OR: targets } });
  }

  /**
   * Clôt le rappel « facture en retard » d'une facture réglée ou annulée (#349), DANS la
   * transaction qui change son statut (appelé par `InvoiceService`).
   *
   * Clore et non purger, à l'inverse de `purgeForPlan` : la facture existe toujours, seule la
   * raison de relancer a disparu — le rappel rejoint l'historique comme si le coach l'avait traité.
   *
   * Seul le rappel GÉNÉRÉ est visé, et l'index unique `(coachId, entityType, entityId, reason)`
   * le désigne exactement. Un rappel manuel posé sur la même facture est du texte du coach : il le
   * traite lui-même. `PENDING` seul, enfin : un rappel déjà écarté garde le statut qu'il a choisi.
   */
  async closeInvoiceOverdue(tx: TenantTx, invoiceId: string): Promise<void> {
    await tx.reminder.updateMany({
      where: {
        entityType: ReminderEntityType.INVOICE,
        entityId: invoiceId,
        reason: ReminderReason.INVOICE_OVERDUE,
        status: ReminderStatus.PENDING,
      },
      data: { status: ReminderStatus.DONE },
    });
  }

  // ── Rappels DUS, pour le centre de notifications (#51) ───────────────────────
  //
  // Ces méthodes sont appelées par `NotificationFeedService`, jamais par un contrôleur (à
  // l'exception de `summary`, ci-dessus) : elles gardent la table `reminder` accessible depuis un
  // seul module. Toutes s'appuient sur `dueWhere` (bas de fichier) pour le prédicat « dû ».

  /**
   * Les rappels dus du coach, le plus récemment échu en tête. `limit` est passé par l'appelant : la
   * borne est celle du CENTRE (une entrée de rappel y concourt avec les notifications), pas celle de
   * l'écran « mes rappels ».
   */
  listDue(now: Date, limit: number): Promise<Reminder[]> {
    return this.db.reminder.findMany({
      where: dueWhere(now),
      orderBy: { dueAt: "desc" },
      take: limit,
    });
  }

  // Alimente le badge, aux côtés des notifications non lues. Le `readAt: null` est ce qui distingue
  // ce compteur de celui de `summary` : ici on compte ce qui n'a pas été VU, là ce qui reste à FAIRE.
  countDueUnread(now: Date): Promise<number> {
    return this.db.reminder.count({
      where: { ...dueWhere(now), readAt: null },
    });
  }

  /**
   * Marque un rappel « vu dans le centre ». `null` si le rappel n'existe pas ou n'est pas au coach
   * courant (le scope s'en charge) — l'appelant en fait un 404, parce que du point de vue du client
   * c'est une entrée du centre qui est introuvable, pas un rappel.
   *
   * Non redaté s'il était déjà vu : rouvrir une entrée déjà lue ne doit pas la faire remonter comme
   * fraîche, exactement comme pour une notification persistée.
   */
  async markDueRead(id: string): Promise<Reminder | null> {
    const reminder = await this.db.reminder.findFirst({ where: { id } });
    if (reminder == null) return null;
    if (reminder.readAt != null) return reminder;

    return this.db.reminder.update({ where: { id }, data: { readAt: new Date() } });
  }

  /**
   * « Tout marquer comme lu » côté rappels. Ne touche QUE les rappels dus : marquer un rappel encore
   * à venir serait un mensonge (il n'était pas affiché), et surtout ça éteindrait son badge par
   * avance — le jour de son échéance, il n'annoncerait plus rien.
   */
  async markAllDueRead(now: Date): Promise<void> {
    await this.db.reminder.updateMany({
      where: { ...dueWhere(now), readAt: null },
      data: { readAt: new Date() },
    });
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  // Les DTO d'une liste de rappels, leurs cibles nommées en deux requêtes pour toute la liste.
  private async toDtos(reminders: Reminder[]): Promise<ReminderDto[]> {
    if (reminders.length === 0) return [];
    const labels = await this.resolveTargetLabels(reminders);
    return reminders.map((reminder) => toReminderDto(reminder, labels));
  }

  // Un rappel du coach courant, ou 404 (scope coachId appliqué par le tenancy layer).
  private async getOwnedOrThrow(id: string): Promise<Reminder> {
    const reminder = await this.db.reminder.findFirst({ where: { id } });
    if (reminder == null) {
      throw new NotFoundException("Rappel introuvable");
    }
    return reminder;
  }

  /**
   * La cible existe-t-elle, et appartient-elle au coach courant ? Le 400 (plutôt qu'un 404) dit la
   * vérité du point de vue du client : c'est le corps de sa requête qui est invalide — même
   * traitement que `SessionService.assertExercisesOwned`. Le message ne distingue PAS « absente »
   * de « à quelqu'un d'autre » : ce serait dire à un coach qu'un id existe ailleurs.
   *
   * Une facture DRAFT est une cible valide : un rappel posé dans le builder reste légitime, et la
   * purge le nettoie si le cycle est supprimé.
   *
   * Appartenir, et non seulement se lire (#607) : un Coach lit aussi les cycles qu'on lui ouvre,
   * mais les rappels restent au propriétaire — c'est lui que la purge du cycle nettoie. Un cycle
   * ouvert reçoit donc le même 400 qu'un cycle inconnu.
   */
  private async assertTargetOwned(entityType: ReminderEntityType, entityId: string): Promise<void> {
    const where = { id: entityId, ...ownedBy(currentActor(this.cls).userId) };
    const count =
      entityType === ReminderEntityType.PLAN
        ? await this.db.plan.count({ where })
        : await this.db.invoice.count({ where });

    if (count === 0) {
      throw new BadRequestException("Cible du rappel introuvable");
    }
  }

  /**
   * De quoi nommer chaque cible, en DEUX requêtes scopées — une par modèle visé. Jamais un `include`
   * imbriqué : l'extension n'intercepte que le premier niveau, une jointure lirait donc les cycles
   * et les factures SANS filtre tenant (piège n°2 du scope automatique).
   *
   * Les libellés sont BRUTS (titre du cycle, période « YYYY-MM » de la facture) : c'est le client
   * qui compose et traduit. Une cible absente de la map = cible disparue → `null` dans le DTO.
   */
  private async resolveTargetLabels(reminders: Reminder[]): Promise<ReminderTargetLabels> {
    const idsFor = (entityType: ReminderEntityType) =>
      reminders.filter((r) => r.entityType === entityType).map((r) => r.entityId);

    const planIds = idsFor(ReminderEntityType.PLAN);
    const invoiceIds = idsFor(ReminderEntityType.INVOICE);

    const [plans, invoices] = await Promise.all([
      planIds.length === 0
        ? []
        : this.db.plan.findMany({
            where: { id: { in: planIds } },
            select: { id: true, title: true },
          }),
      invoiceIds.length === 0
        ? []
        : this.db.invoice.findMany({
            where: { id: { in: invoiceIds } },
            select: { id: true, period: true },
          }),
    ]);

    return {
      [ReminderEntityType.PLAN]: new Map(plans.map((plan) => [plan.id, plan.title])),
      [ReminderEntityType.INVOICE]: new Map(
        invoices.map((invoice) => [invoice.id, invoice.period]),
      ),
    };
  }

  private async toDto(reminder: Reminder): Promise<ReminderDto> {
    return toReminderDto(reminder, await this.resolveTargetLabels([reminder]));
  }
}

/**
 * « Dû » en SQL — la moitié serveur d'`isReminderDue` (@cmv/shared), qui l'applique en mémoire.
 *
 * Appliqué en SQL et non par `isReminderDue` : filtrer en mémoire imposerait de charger tous les
 * rappels à traiter pour en retenir trois, en renonçant à l'index.
 */
function dueWhere(now: Date): Prisma.ReminderWhereInput {
  return { status: ReminderStatus.PENDING, dueAt: { lte: now } };
}
