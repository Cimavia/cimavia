import type { AvatarDto } from "../dto/avatar.schema";
import { InvoiceStatus } from "../dto/invoice.schema";
import { daysBetweenIsoDates, isoDateOfInstant } from "./date.util";
import { required } from "./invariant.util";
import { InvoiceState, type InvoiceTiming, resolveInvoiceState } from "./invoice.util";
import type { Page } from "./pagination.util";
import { searchMatcher } from "./search.util";

/**
 * La facturation vue PAR ATHLÈTE (#120) : une ligne par personne facturée, dépliable sur son
 * historique — et non plus une liste plate de factures où le coach recomposait de tête à qui il
 * en manquait trois.
 *
 * Toute la dérivation vit ici, et pas dans l'écran : la situation d'un athlète, ce qu'il doit,
 * l'ordre des lignes et celui de leur historique sont des décisions PRODUIT. Un tri faux ne se
 * voit pas — rien à l'écran ne le signale — d'où des fonctions pures, mesurées, plutôt qu'une
 * composition dans le JSX.
 *
 * Comme `athlete-row.util.ts`, la jointure est faite côté client sur une liste déjà chargée
 * (`GET /invoices`, scopée par le tenant) : aucun endpoint d'agrégat, aucune requête de plus.
 */

/**
 * Ce dont une ligne dépend, et rien de plus — même idiome qu'`InvoiceTiming` : un `InvoiceDto`
 * complet convient, un objet réduit aussi, et les tests n'ont pas à fabriquer de factures
 * entières.
 */
export type InvoiceRowSource = InvoiceTiming & {
  athleteId: string;
  athleteName: string;
  /** Sa pastille ; `null` pour un athlète parti (#256), dont la facture ne garde que le nom. */
  athleteAvatar: AvatarDto | null;
  /** Mois civil "YYYY-MM" : l'ordre lexical y EST l'ordre chronologique, d'où le tri direct. */
  period: string;
  amountCents: number;
  /** `null` tant qu'impayée. C'est elle qui date le « Dernière le … » d'un athlète à jour. */
  paidAt: string | null;
};

/**
 * Où en est un athlète, en un mot. Trois situations et pas quatre : une facture ANNULÉE n'est due
 * par personne — elle ne pèse ni sur la situation ni sur le montant dû, et reste néanmoins visible
 * dans l'historique (on ne fait pas disparaître une facture qui a existé).
 */
export const INVOICE_SITUATIONS = ["OVERDUE", "DUE", "UP_TO_DATE"] as const;
export type InvoiceSituation = (typeof INVOICE_SITUATIONS)[number];

/**
 * La situation se COLORE comme l'état de facture qu'elle résume, en passant par
 * `INVOICE_STATE_BADGE`. Surtout pas une seconde table de couleurs : elle dériverait de la
 * première, et le même athlète se lirait « en retard » en rouge sur un écran et en orange sur
 * l'autre. Le libellé, lui, reste au rendu — il porte un décompte (« 3 en retard »), que
 * `@cmv/shared` n'a pas à formuler.
 */
export const INVOICE_SITUATION_STATE = {
  OVERDUE: InvoiceState.OVERDUE,
  DUE: InvoiceState.PENDING,
  UP_TO_DATE: InvoiceState.PAID,
} as const satisfies Record<InvoiceSituation, InvoiceState>;

/**
 * Ce que dit le sous-titre d'une ligne, SANS le formuler — le rendu choisit sa clé i18n.
 *
 * Même dispositif que `REMINDER_REASON_KEY` et `NOTIFICATION_LABEL_KEY` : une phrase fabriquée ici
 * serait du français figé dans un paquet que les deux clients partagent, et elle ne parlerait
 * jamais anglais. On rend le MOTIF et sa donnée.
 */
export type InvoiceRowSubtitle =
  /** « Depuis 68 jours » — l'ancienneté du PLUS ANCIEN retard, celui qui décide de l'urgence. */
  | { kind: "OVERDUE_SINCE"; days: number }
  /** « Le 25 août » — la PROCHAINE échéance, celle qui vient. Date civile. */
  | { kind: "NEXT_DUE"; date: string }
  /** « Dernière le 2 août » — le DERNIER règlement reçu. Date civile. */
  | { kind: "LAST_PAID"; date: string };

export type InvoiceAthleteRow<T extends InvoiceRowSource = InvoiceRowSource> = {
  athleteId: string;
  athleteName: string;
  athleteAvatar: AvatarDto | null;
  situation: InvoiceSituation;
  /**
   * Combien de factures dans cette situation — 3 en retard, 1 à échéance. `null` quand l'athlète
   * est à jour : il n'y a rien à compter, et « 0 » invitera toujours à chercher ce qui manque.
   */
  count: number | null;
  /**
   * La somme des factures NON RÉGLÉES, retards compris. `null` quand rien n'est dû : le rendu
   * écrit « — », jamais « 0 € » — un zéro se lit comme un montant, et il n'y en a pas.
   */
  amountDueCents: number | null;
  /** `null` quand rien de vrai ne peut être dit (aucune facture réglée, échéance illisible). */
  subtitle: InvoiceRowSubtitle | null;
  /**
   * Tout l'historique, annulées comprises, DÉJÀ trié (cf. `sortAthleteInvoices`). Jamais vide —
   * une ligne n'existe que pour un athlète facturé —, et le tuple le dit : la devise du montant dû
   * se lit sur la première facture sans repli sur une devise inventée (#512).
   */
  invoices: [T, ...T[]];
};

/**
 * Une ligne par athlète FACTURÉ — le tableau liste des factures, pas l'écurie. Un athlète qui n'a
 * jamais rien reçu n'a pas de ligne ; c'est l'état vide de l'écran qui le dit, et lui seul connaît
 * le nombre réel d'athlètes.
 *
 * `null` en entrée → `null` en sortie : une liste absente (chargement, panne) doit rendre un
 * écran d'erreur, jamais un tableau vide qui annoncerait « aucune facture ».
 *
 * Générique sur la source pour que l'appelant récupère SES objets dans `invoices` : le web passe
 * des `InvoiceDto` et lit `documentUrl` ou `note` sans rejoindre quoi que ce soit par id.
 */
export function buildInvoiceAthleteRows<T extends InvoiceRowSource>(
  invoices: readonly T[] | null | undefined,
  today: string,
): InvoiceAthleteRow<T>[] | null {
  if (invoices == null) return null;

  /**
   * Groupes NON VIDES par construction — le type le dit, plutôt qu'un `?? ""` sur le premier
   * élément : un repli silencieux fabriquerait une ligne sans athlète au lieu d'être impossible.
   */
  const byAthlete = new Map<string, [T, ...T[]]>();
  for (const invoice of invoices) {
    const group = byAthlete.get(invoice.athleteId);
    if (group == null) byAthlete.set(invoice.athleteId, [invoice]);
    else group.push(invoice);
  }

  return [...byAthlete.values()].map((group) => toRow(group, today));
}

function toRow<T extends InvoiceRowSource>(
  invoices: readonly [T, ...T[]],
  today: string,
): InvoiceAthleteRow<T> {
  /**
   * Non réglé = `status PENDING`, et non `resolveInvoiceState` : une échéance illisible rendrait
   * `null`, et la facture disparaîtrait du montant dû sans que personne ne le voie. Le STATUT, lui,
   * ne ment pas — PAID et CANCELLED sont les deux seules façons de ne plus rien devoir.
   */
  const unpaid = invoices.filter((invoice) => invoice.status === InvoiceStatus.PENDING);
  const overdue = unpaid.filter(
    (invoice) => resolveInvoiceState(invoice, today) === InvoiceState.OVERDUE,
  );

  const situation = pickSituation(overdue.length, unpaid.length);
  // Le tuple garantit un premier élément : l'athlète de la ligne est celui de ses factures.
  const [first] = invoices;

  return {
    athleteId: first.athleteId,
    athleteName: first.athleteName,
    athleteAvatar: first.athleteAvatar,
    situation,
    count: countOf(situation, overdue.length, unpaid.length),
    amountDueCents:
      unpaid.length === 0
        ? null
        : unpaid.reduce((total, invoice) => total + invoice.amountCents, 0),
    subtitle: toSubtitle(situation, invoices, overdue, unpaid, today),
    invoices: sortAthleteInvoices(invoices, today),
  };
}

function pickSituation(overdueCount: number, unpaidCount: number): InvoiceSituation {
  if (overdueCount > 0) return "OVERDUE";
  // Une facture émise dont l'échéance n'est pas passée : due, mais pas en retard.
  if (unpaidCount > 0) return "DUE";
  /**
   * Rien de non réglé. « À jour » énonce exactement cela — l'athlète ne doit rien — et non « tout
   * va bien » : un athlète dont l'unique facture a été annulée est à jour, sans avoir jamais payé.
   * Son sous-titre reste alors `null`, faute de règlement à dater.
   */
  return "UP_TO_DATE";
}

/**
 * Le décompte que porte la pastille, et il suit la situation : « 3 en retard » compte les retards,
 * « 1 à échéance » compte les factures dues. Un athlète en retard qui a AUSSI une facture à venir
 * n'affiche donc que ses retards — c'est ce qu'on lui demande de régler.
 */
function countOf(
  situation: InvoiceSituation,
  overdueCount: number,
  unpaidCount: number,
): number | null {
  if (situation === "OVERDUE") return overdueCount;
  if (situation === "DUE") return unpaidCount;
  return null;
}

function toSubtitle<T extends InvoiceRowSource>(
  situation: InvoiceSituation,
  invoices: readonly T[],
  overdue: readonly T[],
  unpaid: readonly T[],
  today: string,
): InvoiceRowSubtitle | null {
  if (situation === "OVERDUE") {
    /**
     * Le PLUS ANCIEN retard : c'est lui qui mesure l'urgence, pas le dernier arrivé. Chaque âge est
     * lisible : être en retard suppose une échéance LISIBLE, `resolveInvoiceState` l'ayant déjà
     * exigée — et la situation OVERDUE suppose au moins un retard.
     */
    const [first, ...rest] = overdue.map((invoice) =>
      required(
        daysBetweenIsoDates(invoice.dueDate, today),
        // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
        "retard sans échéance lisible",
      ),
    );
    // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
    const oldest = required(first, "situation OVERDUE sans retard");
    return { kind: "OVERDUE_SINCE", days: Math.max(oldest, ...rest) };
  }

  if (situation === "DUE") {
    // La PROCHAINE échéance : la plus proche, donc la plus petite date. « À échéance » suppose au
    // moins une impayée.
    const next = minOf(unpaid.map((invoice) => invoice.dueDate));
    // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
    return { kind: "NEXT_DUE", date: required(next, "échéance sans facture impayée") };
  }

  /**
   * Le dernier règlement. `paidAt` est un INSTANT, le sous-titre parle d'un jour : on le ramène
   * ici au jour du LECTEUR pour que `formatIsoDate` reçoive une date civile comme partout ailleurs —
   * le tronquer aurait rendu le jour UTC, la veille pour un règlement saisi à 0 h 30 à Paris
   * (#321). Chaque instant est ramené à son jour AVANT le maximum : un instant illisible est
   * écarté au lieu de l'emporter, et le dernier règlement lisible donne encore le sous-titre. Le
   * jour croît avec l'instant, le maximum des jours est donc le jour du dernier instant.
   */
  const paidOn = maxOf(
    invoices
      .filter((invoice) => invoice.status === InvoiceStatus.PAID)
      .map(paidDayOf)
      .filter((date): date is string => date != null),
  );
  return paidOn == null ? null : { kind: "LAST_PAID", date: paidOn };
}

// Le jour du règlement, au fuseau du lecteur — `null` sans instant lisible.
function paidDayOf(invoice: InvoiceRowSource): string | null {
  // Stryker disable next-line ConditionalExpression: Date.parse(null) vaut NaN, isoDateOfInstant rendrait null de lui-même
  return invoice.paidAt == null ? null : isoDateOfInstant(invoice.paidAt);
}

// Les dates ISO se comparent comme des chaînes : préfixe commun, chiffres de même largeur.
function minOf(dates: readonly string[]): string | null {
  return ascending(dates)[0] ?? null;
}

function maxOf(dates: readonly string[]): string | null {
  return ascending(dates).at(-1) ?? null;
}

function ascending(dates: readonly string[]): string[] {
  return [...dates].sort((left, right) => left.localeCompare(right));
}

/**
 * L'historique d'UN athlète : ses retards en tête, puis tout le reste, chaque bloc de la facture
 * la plus récente à la plus ancienne.
 *
 * Deux règles, et la seconde explique la première : on lit un historique du plus récent au plus
 * ancien, mais un retard qu'on ne voit qu'en page 3 n'est pas un retard qu'on relance. Épingler
 * les retards garde le geste à un clic, quelle que soit la page ouverte.
 *
 * Ne trie que sur `period`, jamais sur `issuedAt` : c'est le MOIS FACTURÉ que le coach cherche des
 * yeux, et deux factures émises le même jour pour deux mois différents doivent se ranger dans
 * l'ordre des mois.
 */
export function sortAthleteInvoices<T extends InvoiceRowSource>(
  invoices: readonly [T, ...T[]],
  today: string,
): [T, ...T[]];
export function sortAthleteInvoices<T extends InvoiceRowSource>(
  invoices: readonly T[],
  today: string,
): T[];
export function sortAthleteInvoices<T extends InvoiceRowSource>(
  invoices: readonly T[],
  today: string,
): T[] {
  const isOverdue = (invoice: T) =>
    resolveInvoiceState(invoice, today) === InvoiceState.OVERDUE ? 0 : 1;

  return [...invoices].sort(
    (left, right) => isOverdue(left) - isOverdue(right) || right.period.localeCompare(left.period),
  );
}

/**
 * Les segments de la barre d'outils. « Tous » n'est pas une situation — c'est l'absence de filtre,
 * et il ne se range donc pas dans `INVOICE_SITUATIONS`, qui décrit ce qu'un athlète PEUT être.
 */
export const INVOICE_ROW_FILTERS = ["ALL", ...INVOICE_SITUATIONS] as const;
export type InvoiceRowFilter = (typeof INVOICE_ROW_FILTERS)[number];

export type InvoiceRowQuery = {
  /** Recherche par nom d'athlète. Vide = aucune restriction. */
  search: string;
  filter: InvoiceRowFilter;
  /** Locale de tri, fournie par l'appelant (i18next) — comme les formateurs de `date-format.util`. */
  locale: string;
};

/** L'ordre des situations : ce qui appelle un geste d'abord, ce qui n'en appelle aucun ensuite. */
const SITUATION_RANK: Record<InvoiceSituation, number> = {
  OVERDUE: 0,
  DUE: 1,
  UP_TO_DATE: 2,
};

/**
 * Ce que le tableau affiche : les lignes retenues, **dans l'ordre où les afficher**.
 *
 * Sélection et tri dans la MÊME fonction, comme `visibleAthleteRows` : l'ordre est une décision
 * produit (« trié par retard le plus ancien »), pas un détail de rendu, et le composer dans le
 * composant éparpillerait la moitié de la décision.
 *
 * L'ordre se lit dans la colonne qu'il trie — c'est ce qui le rend vérifiable à l'œil : les
 * retards d'abord, du plus ancien au plus récent (« Depuis 68 jours » avant « Depuis 12 jours ») ;
 * puis les échéances à venir, de la plus proche à la plus lointaine ; puis les athlètes à jour,
 * par ordre alphabétique, qui n'appellent aucune hiérarchie.
 *
 * N'altère jamais `rows` : `filter` produit un nouveau tableau, que `sort` trie sur place.
 */
export function visibleInvoiceAthleteRows<T extends InvoiceRowSource>(
  rows: readonly InvoiceAthleteRow<T>[],
  query: InvoiceRowQuery,
): InvoiceAthleteRow<T>[] {
  const matches = searchMatcher(query.search);

  return rows
    .filter(
      (row) =>
        (query.filter === "ALL" || row.situation === query.filter) && matches(row.athleteName),
    )
    .sort(
      (left, right) =>
        SITUATION_RANK[left.situation] - SITUATION_RANK[right.situation] ||
        compareWithinSituation(left, right) ||
        left.athleteName.localeCompare(right.athleteName, query.locale),
    );
}

/**
 * Départage deux lignes de MÊME situation par leur sous-titre — celui-là même qui est affiché.
 * `0` quand rien ne les sépare (à jour, ou sous-titre absent) : le nom tranche alors, et l'ordre
 * reste stable au lieu de dépendre de celui d'arrivée de l'API.
 */
function compareWithinSituation(
  left: InvoiceAthleteRow<InvoiceRowSource>,
  right: InvoiceAthleteRow<InvoiceRowSource>,
): number {
  const a = left.subtitle;
  const b = right.subtitle;
  // Deux lignes de MÊME situation portent le même genre de sous-titre : tester le genre des deux
  // côtés ne sert qu'au typage, d'où les mutants déclarés.
  // Le plus ancien retard d'abord : le plus grand nombre de jours.
  // Stryker disable next-line ConditionalExpression,LogicalOperator,OptionalChaining: même situation, même genre
  if (a?.kind === "OVERDUE_SINCE" && b?.kind === "OVERDUE_SINCE") return b.days - a.days;
  // L'échéance la plus proche d'abord.
  // Stryker disable next-line ConditionalExpression,LogicalOperator,OptionalChaining: même situation, même genre
  if (a?.kind === "NEXT_DUE" && b?.kind === "NEXT_DUE") return a.date.localeCompare(b.date);
  return 0;
}

// ── Historique paginé ────────────────────────────────────────────────────────

/**
 * La pagination de l'historique vit dans `pagination.util.ts` depuis #225 : la liste des cycles
 * découpe le sien exactement pareil, à la même taille, et deux copies auraient fini par diverger
 * sur une borne. Les noms d'ici restent, eux, pour leurs appelants — ils disent CE QU'ON pagine.
 */
export {
  HISTORY_PAGE_SIZE as INVOICE_HISTORY_PAGE_SIZE,
  pageOf as pageOfInvoices,
} from "./pagination.util";
export type InvoicePage<T> = Page<T>;

/**
 * Combien d'athlètes dans chaque situation — les compteurs des segments.
 *
 * Deux règles, et elles ne disent PAS la même chose :
 *
 *  - le SEGMENT choisi est ignoré. Le compter ferait tomber les trois autres à zéro dès qu'on
 *    ouvre « À jour », et on ne pourrait plus en sortir ;
 *  - la RECHERCHE, elle, est appliquée. Elle restreint la population, là où le segment ne fait que
 *    la trancher : sans elle, un nom tapé au clavier laisserait « En retard 2 » à l'écran alors
 *    qu'aucun athlète de ce nom n'est en retard — un décompte non nul qui ne mène nulle part, et
 *    un clic pour rien. Distinction manquée en #120, corrigée en #225 sur les deux écrans.
 */
export function countAthletesBySituation(
  rows: readonly InvoiceAthleteRow<InvoiceRowSource>[],
  search = "",
): Record<InvoiceRowFilter, number> {
  const matches = searchMatcher(search);
  const searched = rows.filter((row) => matches(row.athleteName));

  return {
    ALL: searched.length,
    OVERDUE: searched.filter((row) => row.situation === "OVERDUE").length,
    DUE: searched.filter((row) => row.situation === "DUE").length,
    UP_TO_DATE: searched.filter((row) => row.situation === "UP_TO_DATE").length,
  };
}
