import type { InvoiceCurrency, InvoiceDto, InvoiceStatusType, MyAccess } from "@cmv/shared";
import { required } from "@cmv/shared";
import type { Invoice } from "@prisma/client";
import type { Identity } from "../account/service/user-directory.service";
import type { StorageService } from "../infra/storage/storage.service";
import { toIsoDate } from "../util/date.util";

/**
 * Facture Prisma → DTO. Les identités (coach ET athlète) et le titre du cycle sont passés en argument :
 * ils viennent de requêtes SCOPÉES à part (UserDirectoryService / Plan), jamais d'un `include`
 * imbriqué — qui échapperait au scope (piège n°2 du multi-tenant). Hors du service (règle archi).
 *
 * `async` : le justificatif PDF est servi par une URL GET SIGNÉE, régénérée à chaque lecture
 * (bucket privé, TTL court) — jamais une URL publique stockée.
 */
export async function toInvoiceDto(
  invoice: Invoice,
  identities: Map<string, Identity>,
  planTitles: Map<string, string>,
  myAccess: MyAccess | null,
  storage: StorageService,
): Promise<InvoiceDto> {
  // Le coach est garanti par une FK. L'athlète, lui, a pu supprimer son compte (#256) : son nom
  // est alors figé sur la facture. Sinon, une absence signale une incohérence de données, pas un
  // cas métier — on lève plutôt que d'afficher un trou (règle nullable).
  const missing = `[invoice] facture ${invoice.id} sans coach ou athlète résolu`;
  const coachName = required(identities.get(invoice.coachId)?.name, missing);
  const athlete = identities.get(invoice.athleteId);
  const athleteName = required(invoice.erasedAthleteName ?? athlete?.name, missing);
  return {
    id: invoice.id,
    coachId: invoice.coachId,
    coachName,
    myAccess,
    athleteId: invoice.athleteId,
    athleteName,
    athleteAvatar: athlete?.avatar ?? null,
    planId: invoice.planId,
    // null hors cycle : celui d'un athlète parti (#256), ou plus tard une facture isolée (v1.0).
    // Le cycle étant en cascade, un planId présent a toujours son titre.
    planTitle: invoice.planId == null ? null : (planTitles.get(invoice.planId) ?? null),
    period: invoice.period,
    amountCents: invoice.amountCents,
    currency: invoice.currency as InvoiceCurrency,
    status: invoice.status as InvoiceStatusType,
    // null tant que DRAFT (non émise) ; posé au publish du cycle.
    issuedAt: invoice.issuedAt?.toISOString() ?? null,
    dueDate: toIsoDate(invoice.dueDate),
    // null tant qu'impayée — rendu « — » côté client (jamais un fallback silencieux).
    paidAt: invoice.paidAt?.toISOString() ?? null,
    note: invoice.note,
    documentUrl:
      invoice.documentPath == null ? null : await storage.createDownloadUrl(invoice.documentPath),
    documentFileName: invoice.documentFileName,
    createdAt: invoice.createdAt.toISOString(),
    updatedAt: invoice.updatedAt.toISOString(),
  };
}
