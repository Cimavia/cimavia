import type {
  AttachInvoiceDocumentInput,
  InvoiceDto,
  MyAccess,
  PlanBillingInput,
  RequestInvoiceDocumentUploadUrlInput,
  UpdateInvoiceStatusInput,
  UploadUrlDto,
} from "@cmv/shared";
import {
  DEFAULT_INVOICE_CURRENCY,
  InvoiceStatus,
  MyAccessLevel,
  PlanStatus,
  required,
  SIGNED_URL_TTL_SECONDS,
} from "@cmv/shared";
import {
  BadRequestException,
  ConflictException,
  Inject,
  Injectable,
  NotFoundException,
} from "@nestjs/common";
import type { Invoice, Plan, Prisma } from "@prisma/client";
import { ClsService } from "nestjs-cls";
import {
  ACCESS_INCLUDE,
  type AccessContext,
  type AccessRow,
  toAccessView,
} from "../../access/access.mapper";
import { AccessService } from "../../access/service/access.service";
import { type Identity, UserDirectoryService } from "../../account/service/user-directory.service";
import { buildObjectKey } from "../../infra/storage/object-key";
import { ObjectPurgeService } from "../../infra/storage/object-purge.service";
import { StorageService } from "../../infra/storage/storage.service";
import { ReminderService } from "../../reminder/service/reminder.service";
import type { TenantPrisma, TenantTx } from "../../tenancy/tenancy.extension";
import { TENANT_PRISMA } from "../../tenancy/tenancy.module";
import { currentActor, exercisedOrThrow } from "../../tenancy/tenant-context.type";
import { toDbDate, toIsoDate } from "../../util/date.util";
import { assertFollowOngoing } from "../../util/follow-ended.util";
import { toInvoiceDto } from "../invoice.mapper";

/**
 * Facturation (CDC §5.10), liée 1:1 à un cycle. Trois temps :
 * 1. Le coach saisit les termes dans le builder → facture DRAFT (`saveDraft`), invisible de
 *    l'athlète.
 * 2. Le cycle est diffusé → `issueForPlan` (appelé par PlanPublishService dans SA transaction)
 *    passe la facture en PENDING et pose `issuedAt`.
 * 3. Le coach marque payé/impayé (`updateStatus`), ou annule (`cancel`, terminal).
 *
 * Les lectures `list`/`get` ne servent QUE des factures émises (DRAFT exclu — il ne vit que dans le
 * builder). Le scope tenant filtre par coachId ou athleteId selon l'acteur ; `upsert` étant interdit
 * par le client tenant, `saveDraft` fait findFirst + create/update.
 *
 * La facture SUIT son cycle (#607) : un Coach qui lit le cycle d'un autre en lit la facture, et
 * l'Écriture lui en ouvre la gestion — termes, justificatif, statut. Elle reste émise au nom du
 * propriétaire du cycle (`coachId`, recopié du cycle par l'extension).
 */
/**
 * Un cycle dont on peut facturer les termes : brouillon, et surtout ADRESSÉ à quelqu'un. Depuis
 * #144 le destinataire est facultatif pendant la construction, alors que `Invoice.athleteId` reste
 * NOT NULL — le type porte donc l'écart, plutôt que de le laisser se découvrir en base.
 */
type BillablePlan = Plan & { athleteId: string };

@Injectable()
export class InvoiceService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly db: TenantPrisma,
    private readonly users: UserDirectoryService,
    private readonly storage: StorageService,
    private readonly reminders: ReminderService,
    private readonly access: AccessService,
    private readonly cls: ClsService,
    private readonly purge: ObjectPurgeService,
  ) {}

  // ── Builder : facture DRAFT du cycle ─────────────────────────────────────────

  /**
   * Termes de facturation du cycle courant (DRAFT), ou `null` tant que le coach n'a rien saisi.
   *
   * CONSULTER n'est pas SAISIR (#211) : cette lecture ne porte que le 404 du cycle introuvable,
   * là où les écritures gardent leurs trois refus. Rien n'est divulgué pour autant — dans les
   * trois cas qu'elle cesse de refuser, AUCUN brouillon ne peut exister : diffusé, `issueForPlan`
   * l'a passé en PENDING ; sans destinataire, `assertPlanDetachable` interdit de détacher un
   * cycle chiffré ; en auto-coaching, `saveDraft` n'a jamais laissé rien écrire. La réponse est
   * `null` par construction, et un 400 disait seulement « tu n'avais pas le droit de demander ».
   */
  async getDraftByPlan(planId: string): Promise<InvoiceDto | null> {
    await this.getReadablePlanOrThrow(planId);
    const draft = await this.db.invoice.findFirst({
      where: { planId, status: InvoiceStatus.DRAFT },
    });
    return draft == null ? null : this.toDto(draft);
  }

  /**
   * Crée ou met à jour la facture DRAFT du cycle. La période est DÉRIVÉE du mois de début du cycle
   * (jamais saisie) et rafraîchie à chaque enregistrement — la date de début a pu bouger depuis.
   * Refusé si le cycle est déjà diffusé (sa facture n'est plus un brouillon).
   */
  async saveDraft(planId: string, input: PlanBillingInput): Promise<InvoiceDto> {
    const plan = await this.getDraftablePlanOrThrow(planId);
    const period = periodOf(plan);

    const existing = await this.db.invoice.findFirst({
      where: { planId, status: InvoiceStatus.DRAFT },
    });

    if (existing == null) {
      // coachId injecté par le tenancy layer (extension Prisma) — d'où le cast.
      const created = await this.db.invoice.create({
        data: {
          athleteId: plan.athleteId,
          planId,
          period,
          amountCents: input.amountCents,
          currency: DEFAULT_INVOICE_CURRENCY,
          status: InvoiceStatus.DRAFT,
          dueDate: toDbDate(input.dueDate),
          note: input.note ?? null,
        } satisfies Omit<
          Prisma.InvoiceUncheckedCreateInput,
          "coachId"
        > as Prisma.InvoiceUncheckedCreateInput,
      });
      return this.toDto(created);
    }

    const updated = await this.db.invoice.update({
      where: { id: existing.id },
      data: {
        period,
        amountCents: input.amountCents,
        dueDate: toDbDate(input.dueDate),
        note: input.note ?? null,
      },
    });
    return this.toDto(updated);
  }

  /**
   * Le brouillon de facture SUIT le destinataire du cycle (#144). Sans lui, la séquence
   * « j'affecte à A, je saisis les termes, je réaffecte à B, je diffuse » émettrait à **A** une
   * facture pour un cycle que **B** s'entraîne : `issueForPlan` ne réécrit que le statut, jamais
   * le destinataire.
   *
   * `updateMany` plutôt qu'un `findFirst` suivi d'un `update` : sans brouillon, il n'y a rien à
   * faire et l'appel ne coûte rien — on ne fait pas une question de ce qui n'a pas de réponse.
   *
   * Appelé DANS la transaction d'affectation : un cycle dont l'athlète a changé mais pas la
   * facture est exactement ce que cette méthode existe pour empêcher.
   *
   * Seuls les TERMES suivent — montant, note, échéance, que le coach relit dans le formulaire.
   * Un justificatif PDF ne suit jamais : `assertDocumentDetached` refuse la réaffectation avant
   * d'arriver ici (#472).
   */
  async followPlanAthlete(tx: TenantTx, planId: string, athleteId: string): Promise<void> {
    await tx.invoice.updateMany({
      where: { planId, status: InvoiceStatus.DRAFT },
      data: { athleteId },
    });
  }

  /**
   * Détacher un cycle de son destinataire (#144) est refusé tant que ses termes de facturation
   * sont saisis : `Invoice.athleteId` est NOT NULL, et un montant qu'on n'adresse à personne n'a
   * pas de sens.
   *
   * Ce refus ne bloque le coach sur rien — il peut toujours affecter QUELQU'UN d'autre, la
   * facture suit. Seul l'état « cycle chiffré, adressé à personne » lui est fermé, et il n'a
   * jamais rien voulu dire.
   */
  async assertPlanDetachable(planId: string): Promise<void> {
    const draft = await this.db.invoice.findFirst({
      where: { planId, status: InvoiceStatus.DRAFT },
    });
    if (draft != null) {
      throw new ConflictException(
        "Ce cycle a une facturation saisie : affecte-le à un autre athlète plutôt que de le laisser sans destinataire",
      );
    }
  }

  /**
   * Changer le destinataire d'un cycle est refusé tant qu'un justificatif est joint à son
   * brouillon (#472). Le PDF est un document fermé, rédigé pour UN athlète — son nom, son adresse,
   * son montant : le faire suivre l'émettrait tel quel au suivant.
   *
   * Refuser plutôt que retirer le PDF à sa place : la réaffectation détruirait sinon un fichier
   * que le coach a fourni, sans qu'il l'ait demandé. Le retirer reste un geste à lui, d'un clic.
   */
  async assertDocumentDetached(planId: string): Promise<void> {
    const draft = await this.db.invoice.findFirst({
      where: { planId, status: InvoiceStatus.DRAFT, documentPath: { not: null } },
    });
    if (draft != null) {
      throw new ConflictException(
        "Un justificatif est joint à la facturation de ce cycle : retire-le avant de changer d'athlète",
      );
    }
  }

  /**
   * Émission au `publish` du cycle : DRAFT → PENDING, `issuedAt` posé. Appelé par
   * PlanPublishService DANS sa transaction (le plan passe PUBLISHED et la facture est émise
   * atomiquement). Lève si aucun terme de facturation n'a été saisi — c'est le gating de la
   * diffusion (« remplis la facturation avant de diffuser »). Retourne la facture émise pour que
   * l'appelant notifie l'athlète.
   *
   * Refuse aussi d'émettre un justificatif dont la clé est segmentée sous un AUTRE athlète que la
   * facture (#472) : c'est la trace d'un PDF rédigé pour lui, qui a suivi une réaffectation
   * d'avant la garde de `assertDocumentDetached`. Depuis, cet état ne se crée plus — la garde
   * reste pour les brouillons qui le portent déjà.
   */
  async issueForPlan(tx: TenantTx, plan: Plan): Promise<Invoice> {
    const draft = await tx.invoice.findFirst({
      where: { planId: plan.id, status: InvoiceStatus.DRAFT },
    });
    if (draft == null) {
      throw new BadRequestException("Renseigne la facturation avant de diffuser le cycle");
    }
    const documentPrefix = invoiceDocumentKeyPrefix(draft.athleteId, plan.id);
    if (draft.documentPath != null && !draft.documentPath.startsWith(documentPrefix)) {
      throw new ConflictException(
        "Le justificatif joint a été préparé pour un autre athlète : retire-le ou remplace-le avant de diffuser",
      );
    }
    return tx.invoice.update({
      where: { id: draft.id },
      data: { status: InvoiceStatus.PENDING, issuedAt: new Date(), period: periodOf(plan) },
    });
  }

  // ── Suivi : factures émises (DRAFT exclu) ────────────────────────────────────

  // De la plus récemment émise à la plus ancienne — l'ordre utile aux deux rôles.
  async list(): Promise<InvoiceDto[]> {
    const invoices = await this.db.invoice.findMany({
      where: { status: { not: InvoiceStatus.DRAFT } },
      orderBy: { issuedAt: "desc" },
    });
    if (invoices.length === 0) return [];
    return this.toDtos(invoices);
  }

  async get(id: string): Promise<InvoiceDto> {
    return this.toDto(await this.getIssuedOrThrow(id));
  }

  // ── Justificatif PDF (builder) ───────────────────────────────────────────────

  /**
   * Étape 1 : URL PUT signée pour le PDF. Mime et taille sont validés en amont par le schéma
   * (@cmv/shared). Aucune facture n'est modifiée ici — c'est le rattachement qui engage. Refusé si
   * le cycle est déjà diffusé (facturation figée).
   */
  async requestDocumentUploadUrl(
    planId: string,
    input: RequestInvoiceDocumentUploadUrlInput,
  ): Promise<UploadUrlDto> {
    const plan = await this.getDraftablePlanOrThrow(planId);
    const storagePath = buildInvoiceDocumentKey(plan.athleteId, planId, input.fileName);
    const uploadUrl = await this.storage.createUploadUrl(
      storagePath,
      input.mimeType,
      SIGNED_URL_TTL_SECONDS,
      input.size,
    );
    return { uploadUrl, storagePath, expiresIn: SIGNED_URL_TTL_SECONDS };
  }

  /**
   * Étape 2 : rattacher le PDF uploadé à la facture DRAFT du cycle. Exige des termes de facturation
   * déjà saisis (la facture DRAFT doit exister). Remplacer un PDF déjà attaché purge l'ancien objet.
   */
  async attachDocument(planId: string, input: AttachInvoiceDocumentInput): Promise<InvoiceDto> {
    const plan = await this.getDraftablePlanOrThrow(planId);
    // Le brouillon d'abord : sans termes de facturation, la réponse est l'erreur du coach (400), pas
    // celle du storage. Puis la clé vient du client : elle doit désigner un PDF de CE cycle (#293),
    // sans quoi remplacer puis retirer le justificatif purgerait l'objet d'un autre tenant ; et
    // l'objet doit être celui que le ticket a signé (#468).
    const draft = await this.getDraftInvoiceOrThrow(planId);
    await this.storage.assertAttachable(
      invoiceDocumentKeyPrefix(plan.athleteId, planId),
      input.storagePath,
      input,
    );

    const previousPath = draft.documentPath;
    const updated = await this.db.invoice.update({
      where: { id: draft.id },
      data: {
        documentPath: input.storagePath,
        documentFileName: input.fileName,
        documentMimeType: input.mimeType,
        documentSizeBytes: input.size,
      },
    });
    // L'ancien objet n'est plus référencé : on le purge (sa clé est sous le préfixe de cette facture ; rattachée deux fois, elle serait purgée sous l'autre : S-2).
    // Après l'écriture, et sans la faire échouer : un stockage en panne ne rend pas un 500 sur un
    // justificatif bel et bien remplacé, il confie l'ancien objet à la file (#73).
    if (previousPath != null && previousPath !== input.storagePath) {
      await this.purge.deleteOrDefer(previousPath);
    }
    return this.toDto(updated);
  }

  // Retirer le PDF de la facture DRAFT (purge l'objet, ou le confie à la file si le stockage est en
  // panne : le retrait est fait, #73). Le cycle diffusé fige tout : refusé alors.
  async removeDocument(planId: string): Promise<InvoiceDto> {
    await this.getDraftablePlanOrThrow(planId);
    const draft = await this.getDraftInvoiceOrThrow(planId);
    if (draft.documentPath == null) {
      return this.toDto(draft);
    }
    const updated = await this.db.invoice.update({
      where: { id: draft.id },
      data: {
        documentPath: null,
        documentFileName: null,
        documentMimeType: null,
        documentSizeBytes: null,
      },
    });
    await this.purge.deleteOrDefer(draft.documentPath);
    return this.toDto(updated);
  }

  /**
   * Marquage manuel du statut, réversible (toggle). PENDING → PAID pose `paidAt` ; le retour
   * PAID → PENDING l'efface. Idempotent : remarquer le même statut ne redate rien. DRAFT est exclu
   * (une facture non émise ne se marque pas payée).
   *
   * Payée, elle n'a plus rien à relancer : son rappel « en retard » est clos dans la MÊME
   * transaction (#349), sans quoi il resterait à traiter dans le centre et le badge. Le retour à
   * PENDING ne le rouvre pas — un rappel traité n'est jamais régénéré (#47) ; la facture, elle,
   * s'affiche de nouveau en retard.
   */
  async updateStatus(id: string, input: UpdateInvoiceStatusInput): Promise<InvoiceDto> {
    const { invoice, plan } = await this.getWritableIssuedOrThrow(id);
    // Une annulation est définitive : la rouvrir par le toggle contournerait la garde de `cancel`.
    if (invoice.status === InvoiceStatus.CANCELLED) {
      throw new ConflictException("Facture annulée : son statut ne change plus");
    }
    if (invoice.status === input.status) return this.toDto(invoice, plan);

    const paid = input.status === InvoiceStatus.PAID;
    const updated = await this.db.$transaction(async (tx) => {
      const row = await tx.invoice.update({
        where: { id },
        data: { status: input.status, paidAt: paid ? new Date() : null },
      });
      if (paid) await this.reminders.closeInvoiceOverdue(tx, id);
      return row;
    });
    return this.toDto(updated, plan);
  }

  /**
   * Annulation manuelle par le coach — depuis PENDING seulement : une facture réglée ne s'annule
   * pas (elle se rembourse, hors périmètre), et une annulation ne se rejoue pas. Le cycle facturé
   * n'est PAS touché : il reste diffusé, l'athlète garde ses séances. État terminal, d'où l'absence
   * de route inverse. Son rappel « en retard » est clos dans la même transaction (#349).
   */
  async cancel(id: string): Promise<InvoiceDto> {
    const { invoice, plan } = await this.getWritableIssuedOrThrow(id);
    if (invoice.status !== InvoiceStatus.PENDING) {
      throw new ConflictException("Seule une facture en attente de règlement peut être annulée");
    }

    const cancelled = await this.db.$transaction(async (tx) => {
      const row = await tx.invoice.update({
        where: { id },
        data: { status: InvoiceStatus.CANCELLED },
      });
      await this.reminders.closeInvoiceOverdue(tx, id);
      return row;
    });
    return this.toDto(cancelled, plan);
  }

  // ── Helpers ────────────────────────────────────────────────────────────────

  /**
   * Un cycle que le Coach peut LIRE — le sien, ou un cycle qu'on lui ouvre (#607). Le scope tenant
   * fait le tri : un cycle illisible est introuvable, pas interdit.
   *
   * Séparé des refus de saisie (#211) pour que la LECTURE des termes puisse s'y appuyer seule.
   */
  private async getReadablePlanOrThrow(
    planId: string,
  ): Promise<Prisma.PlanGetPayload<{ include: typeof ACCESS_INCLUDE }>> {
    const plan = await this.db.plan.findFirst({ where: { id: planId }, include: ACCESS_INCLUDE });
    if (plan == null) {
      throw new NotFoundException("Cycle introuvable");
    }
    return plan;
  }

  /**
   * Le cycle sur lequel on peut SAISIR des termes : ouvert en écriture au Coach (403 en Lecture,
   * #607), brouillon, adressé, et pas à soi-même. Ces refus sont des règles d'écriture — la
   * lecture, elle, passe par `getReadablePlanOrThrow` (#211).
   *
   * Ni sur un cycle dont le suivi est terminé (#909) : on n'émet plus rien au nom d'un couple
   * rompu. Une facture déjà émise, elle, se règle ou s'annule encore (`getWritableIssuedOrThrow`).
   */
  private async getDraftablePlanOrThrow(planId: string): Promise<BillablePlan> {
    const { row: plan } = await this.access.loadFor(this.getReadablePlanOrThrow(planId), "write");
    assertFollowOngoing(plan.followEndedAt);
    if (plan.status === PlanStatus.PUBLISHED) {
      throw new BadRequestException("Cycle déjà diffusé : sa facturation est figée");
    }
    /**
     * Pas encore de destinataire (#144) : `Invoice.athleteId` est NOT NULL, et on ne facture pas
     * un cycle dont on ignore à qui il s'adresse. Un refus EXPLICITE, et pas seulement un
     * formulaire fermé côté web : une contrainte gardée à la seule UI remonte en 500 au premier
     * appel direct (piège n°4 du scope automatique, `architecture-choice.md` §6).
     *
     * C'est aussi ce qui donne son ORDRE à la saisie, sans qu'on l'invente : l'athlète d'abord,
     * la facturation ensuite. La seule règle qui existe, et elle est dite.
     */
    if (plan.athleteId == null) {
      throw new ConflictException("Choisis l'athlète de ce cycle avant d'en saisir la facturation");
    }
    /**
     * Auto-coaching (#14) : on ne se facture pas soi-même. Un refus EXPLICITE plutôt qu'un
     * brouillon qu'on laisserait saisir pour rien — même principe que le refus de supprimer un
     * cycle diffusé (#85). `publish` lève d'ailleurs le gating pour ces cycles-là : sans ce
     * refus ici, le coach saisirait des termes qui ne seraient jamais émis.
     */
    if (plan.coachId === plan.athleteId) {
      throw new ConflictException("Un cycle que tu t'écris à toi-même ne se facture pas");
    }
    return { ...plan, athleteId: plan.athleteId };
  }

  /**
   * Une facture émise dont le Coach peut changer le statut : la sienne, ou celle d'un cycle qu'on
   * lui ouvre en écriture (#607) — 403 en Lecture. Hors cycle, la lire c'est déjà en être le
   * propriétaire : elle reste privée.
   *
   * Rend le cycle et le contexte qui ont jugé du droit : la réponse en tire le DTO sans les relire.
   */
  private async getWritableIssuedOrThrow(
    id: string,
  ): Promise<{ invoice: Invoice; plan: LoadedPlan | null }> {
    const invoice = await this.getIssuedOrThrow(id);
    const plan =
      invoice.planId == null
        ? null
        : await this.access.loadFor(this.getReadablePlanOrThrow(invoice.planId), "write");
    return { invoice, plan };
  }

  // Une facture ÉMISE (DRAFT exclu) : le brouillon se lit via getDraftByPlan, pas par id.
  private async getIssuedOrThrow(id: string): Promise<Invoice> {
    const invoice = await this.db.invoice.findFirst({
      where: { id, status: { not: InvoiceStatus.DRAFT } },
    });
    if (invoice == null) {
      throw new NotFoundException("Facture introuvable");
    }
    return invoice;
  }

  // La facture DRAFT du cycle (termes déjà saisis). Absente → le coach doit d'abord enregistrer la
  // facturation (montant/échéance) avant d'y joindre un PDF.
  private async getDraftInvoiceOrThrow(planId: string): Promise<Invoice> {
    const draft = await this.db.invoice.findFirst({
      where: { planId, status: InvoiceStatus.DRAFT },
    });
    if (draft == null) {
      throw new BadRequestException("Enregistre d'abord la facturation avant de joindre un PDF");
    }
    return draft;
  }

  /** `plan` : son cycle, déjà lu avec le contexte qui a jugé du droit — rien n'est relu. */
  private async toDto(invoice: Invoice, plan?: LoadedPlan | null): Promise<InvoiceDto> {
    const [dto] = await this.toDtos([invoice], plan);
    return required(dto, "[invoice] une facture, un DTO");
  }

  private async toDtos(invoices: Invoice[], plan?: LoadedPlan | null): Promise<InvoiceDto[]> {
    const [identities, plans] = await Promise.all([
      this.resolveIdentities(invoices),
      this.resolvePlans(invoices, plan),
    ]);
    return Promise.all(
      invoices.map((invoice) =>
        toInvoiceDto(invoice, identities, plans.titles, plans.accessOf(invoice), this.storage),
      ),
    );
  }

  private resolveIdentities(invoices: Invoice[]): Promise<Map<string, Identity>> {
    return this.users.identitiesByIds(invoices.flatMap((i) => [i.coachId, i.athleteId]));
  }

  /**
   * Titres des cycles facturés, en une requête scopée (jamais un include imbriqué), et le droit du
   * Coach sur chaque facture : celui qu'il a sur son cycle (#607).
   *
   * L'athlète n'a pas de droit à dire — il est le destinataire de ses factures —, et ne charge que
   * les titres : les droits accordés aux entreprises ne le regardent pas.
   *
   * `loaded` : le cycle d'une facture seule, déjà lu par sa garde d'écriture.
   */
  private async resolvePlans(
    invoices: Invoice[],
    loaded?: LoadedPlan | null,
  ): Promise<InvoicePlans> {
    const planIds = [
      ...new Set(invoices.map((i) => i.planId).filter((id): id is string => id != null)),
    ];
    const where = { id: { in: planIds } };
    if (exercisedOrThrow(currentActor(this.cls)) === "athlete") {
      const plans =
        planIds.length === 0
          ? []
          : await this.db.plan.findMany({ where, select: { id: true, title: true } });
      return { titles: titlesOf(plans), accessOf: () => null };
    }

    const [plans, context] =
      loaded == null
        ? await Promise.all([
            planIds.length === 0
              ? []
              : this.db.plan.findMany({
                  where,
                  select: { id: true, title: true, ...ACCESS_INCLUDE },
                }),
            this.access.context(),
          ])
        : [[loaded.row], loaded.context];
    const byId = new Map(plans.map((plan) => [plan.id, plan]));
    return {
      titles: titlesOf(plans),
      accessOf: (invoice) => {
        // Hors cycle, la facture reste privée : la lire, c'est en être le propriétaire.
        if (invoice.planId == null) return { level: MyAccessLevel.OWNER, via: null };
        // Lisible, la facture l'est par son cycle (`optionalChild`) : le cycle l'est donc aussi.
        const plan = required(
          byId.get(invoice.planId),
          `[invoice] cycle ${invoice.planId} illisible`,
        );
        return toAccessView(plan, context).myAccess;
      },
    };
  }
}

/** Le cycle d'une facture, lu par sa garde d'écriture avec le contexte qui en a jugé. */
type LoadedPlan = { row: AccessRow & { title: string }; context: AccessContext };

/** Les cycles d'un lot de factures : leurs titres, et le droit du lecteur sur chaque facture. */
type InvoicePlans = {
  titles: Map<string, string>;
  accessOf: (invoice: Invoice) => MyAccess | null;
};

function titlesOf(plans: readonly { id: string; title: string }[]): Map<string, string> {
  return new Map(plans.map((plan) => [plan.id, plan.title]));
}

// Mois civil facturé "YYYY-MM", dérivé du début du cycle. Source unique de la dérivation.
function periodOf(plan: Plan): string {
  return toIsoDate(plan.startDate).slice(0, 7);
}

// Segment commun aux justificatifs d'un cycle, partagé par la construction de la clé et sa
// vérification au rattachement : deux littéraux divergeraient au premier changement.
function invoiceDocumentKeyPrefix(athleteId: string, planId: string): string {
  return `athlete/${athleteId}/invoice/${planId}/`;
}

// Clé objet du justificatif : segmentée par athlète puis cycle, comme les médias de débrief
// (forme commune : `buildObjectKey`).
function buildInvoiceDocumentKey(athleteId: string, planId: string, fileName: string): string {
  return buildObjectKey(invoiceDocumentKeyPrefix(athleteId, planId), fileName);
}
