import type { MyAccess } from "../dto/access.schema";
import type { AvatarDto } from "../dto/avatar.schema";
import { PlanStatus } from "../dto/plan.schema";
import { type DirectConversationSource, directCounterpartId } from "./conversation-row.util";
import { required } from "./invariant.util";
import { type InvoiceState, type InvoiceTiming, resolveInvoiceState } from "./invoice.util";
import {
  type PlanPeriod,
  type PlanPhase,
  planEndDate,
  planPhase,
  planWeekNumber,
  selectCurrentPlan,
} from "./plan.util";
import { searchMatcher } from "./search.util";

/**
 * Le tableau de suivi des athlètes du coach (#113) : une ligne par athlète, composée de cinq
 * sources (athlètes, cycles, comptes de débriefs, conversations, factures).
 *
 * **Jointure côté client, délibérément** — pas d'endpoint d'agrégat. Quatre listes sont déjà en
 * cache pour d'autres écrans et partagent leurs clés ; les recomposer ici ne coûte aucune requête,
 * et cette fonction se réutilise telle quelle sur mobile (#30). Le jour où ça mordra, #114 tranche.
 * Les débriefs font exception depuis #201 : leur boîte est paginée, la ligne lit donc les comptes
 * de l'API (`GET /feedbacks/counts`), que la boîte charge aussi.
 *
 * Chaque type d'entrée décrit ce dont la ligne dépend, **et rien de plus** (même idiome
 * qu'`InvoiceTiming`) : un DTO complet convient, une ligne réduite aussi, et les tests n'ont pas à
 * fabriquer des objets entiers.
 */

export type AthleteIdentity = { athleteId: string; athleteName: string };

/** Ce que la ligne lit d'un athlète : qui il est, et sa pastille (#119). */
export type AthleteRowSource = AthleteIdentity & { athleteAvatar: AvatarDto };

export type AthletePlanSource = PlanPeriod & {
  id: string;
  /**
   * `null` = brouillon dont le destinataire n'est pas encore choisi (#144). Un tel cycle
   * n'appartient à AUCUNE ligne du tableau, qui liste des athlètes — voir `buildAthleteRows`.
   */
  athleteId: string | null;
  title: string;
  status: PlanStatus;
  /** Le Coach qui a écrit le cycle, et ce que l'acteur en peut (#607) : cf. `PlanSummaryDto`. */
  coachName: string;
  myAccess: MyAccess | null;
};

/**
 * Les non-lus d'UN athlète, comptés par l'API (`CoachFeedbackCountsDto.byAthlete`, #201) : la
 * boîte est paginée, la liste chargée n'est plus la liste entière. Un athlète absent n'a rien à
 * relire.
 */
export type AthleteFeedbackCount = {
  athleteId: string;
  unread: number;
  /** Le non-lu qui attend depuis le plus longtemps, `null` s'il a été lu entre deux lectures. */
  oldestUnreadId: string | null;
};

// La conversation ne nomme pas son athlète : il se lit parmi ses participants, et seul le fil À
// DEUX avec lui compte (`directCounterpartId`) — un groupe où il figure n'est pas son fil (#611).
export type AthleteConversationSource = DirectConversationSource & { unreadCount: number };

export type AthleteInvoiceSource = InvoiceTiming & {
  id: string;
  athleteId: string;
  /** `null` tant que la facture est un brouillon — elle n'est alors pas encore due à l'athlète. */
  issuedAt: string | null;
};

/** Une facture ÉMISE : les brouillons sont écartés avant le choix, et le type le dit. */
type IssuedInvoice = AthleteInvoiceSource & { issuedAt: string };

export type AthleteRowPlan = {
  id: string;
  title: string;
  weekCount: number;
  /** `null` = cycle pas encore commencé, ou terminé (cf. `planWeekNumber`). */
  currentWeek: number | null;
  /**
   * Ce que `currentWeek: null` ne dit pas : « pas encore commencé » et « terminé » sont deux
   * situations contraires, et seule la seconde appelle un geste du coach.
   *
   * Recoupe `currentWeek` sur un point (`ONGOING` ⟺ `currentWeek != null`) sans le dupliquer :
   * `planPhase` est la source UNIQUE de l'époque, `planWeekNumber` celle du numéro de semaine, et
   * un test tient l'équivalence pour qu'elles ne dérivent jamais.
   *
   * Jamais `null` : `selectCurrentPlan` n'élit que des cycles situables (#512). Un cycle aux dates
   * illisibles n'arrive pas jusqu'ici — l'athlète n'a alors pas de cycle courant.
   */
  phase: PlanPhase;
  startDate: string;
  /** Dernier jour du cycle — toujours calculable, pour la même raison que `phase`. */
  endDate: string;
  /**
   * Son propriétaire et le droit de l'acteur (#607) : le cycle courant d'un athlète suivi à
   * plusieurs peut être celui d'un autre Coach, et la ligne le dit.
   */
  coachName: string;
  myAccess: MyAccess | null;
};

export type AthleteRow = {
  athleteId: string;
  athleteName: string;
  athleteAvatar: AvatarDto;
  /**
   * Le cycle diffusé courant. `null` = aucun **ou** liste des cycles indisponible : les deux se
   * rendent « — ». C'est l'écran, qui connaît l'état de ses requêtes, qui décide s'il propose
   * « Créer un cycle » — proposer de créer alors qu'on n'a pas pu lire serait le repli de trop.
   */
  plan: AthleteRowPlan | null;
  /** `null` = liste indisponible → « — ». `0` = tout est lu. Les deux ne disent pas la même chose. */
  unreadFeedbacks: number | null;
  /**
   * Le débrief non lu qui attend depuis le plus longtemps, pour l'ouvrir directement : la file se
   * vide dans l'ordre, sans qu'un vieux débrief reste enterré sous les récents (#704). `null` s'il
   * n'y en a aucun.
   */
  oldestUnreadFeedbackId: string | null;
  unreadMessages: number | null;
  /** État de la DERNIÈRE facture émise. `null` = aucune, ou liste indisponible. */
  invoiceState: InvoiceState | null;
};

export type AthleteRowsInput = {
  athletes: readonly AthleteRowSource[] | null | undefined;
  plans: readonly AthletePlanSource[] | null | undefined;
  feedbackCounts: readonly AthleteFeedbackCount[] | null | undefined;
  conversations: readonly AthleteConversationSource[] | null | undefined;
  invoices: readonly AthleteInvoiceSource[] | null | undefined;
  /** Date CIVILE (`todayIsoDate()`) : `Invoice.dueDate` et `Plan.startDate` en sont, pas des instants. */
  today: string;
};

/**
 * `null` si la liste des athlètes est absente : sans elle il n'y a pas de lignes à composer, et un
 * tableau vide ferait croire que le coach n'a aucun athlète. Les autres sources, elles, manquent
 * colonne par colonne sans faire disparaître la ligne.
 *
 * Les sources sont indexées UNE fois par athlète plutôt que refiltrées à chaque ligne : la jointure
 * reste linéaire même quand un coach cumule des années de factures et de débriefs.
 */
export function buildAthleteRows(input: AthleteRowsInput): AthleteRow[] | null {
  if (input.athletes == null) return null;

  /**
   * Tous les cycles, brouillons compris : c'est `currentAthletePlan` qui écarte ceux que l'athlète
   * ne voit pas. Un cycle SANS destinataire (#144) se range sous la clé `null`, qu'aucun athlète
   * ne lit — il ne risque pas de passer pour le cycle de quelqu'un.
   */
  const plansOf = groupBy(listOf(input.plans), (plan) => plan.athleteId);
  // Le compteur ET le débrief que le lien doit ouvrir, élu par l'API sur toute la boîte (#201).
  const feedbackCountOf = new Map(
    listOf(input.feedbackCounts).map((count) => [count.athleteId, count]),
  );
  const unreadMessagesByAthlete = new Map<string, number>();
  for (const conversation of listOf(input.conversations)) {
    const athleteId = directCounterpartId(conversation, "athlete");
    if (athleteId != null) unreadMessagesByAthlete.set(athleteId, conversation.unreadCount);
  }
  const issuedInvoicesOf = groupBy(
    listOf(input.invoices).filter((invoice): invoice is IssuedInvoice => invoice.issuedAt != null),
    (invoice) => invoice.athleteId,
  );

  /**
   * Le cycle et la facture n'ont pas à distinguer une liste absente d'une liste vide : les deux
   * rendent `null` (« — »). Les compteurs, eux, le doivent — « 0 » est une réponse, que seule une
   * liste reçue autorise.
   */
  return input.athletes.map((athlete) => ({
    athleteId: athlete.athleteId,
    athleteName: athlete.athleteName,
    athleteAvatar: athlete.athleteAvatar,
    plan: currentAthletePlan(plansOf(athlete.athleteId), input.today),
    unreadFeedbacks:
      input.feedbackCounts == null ? null : (feedbackCountOf.get(athlete.athleteId)?.unread ?? 0),
    oldestUnreadFeedbackId: feedbackCountOf.get(athlete.athleteId)?.oldestUnreadId ?? null,
    // Pas encore de fil ouvert = 0 message non lu, pas « inconnu » : la liste a répondu.
    unreadMessages:
      input.conversations == null ? null : (unreadMessagesByAthlete.get(athlete.athleteId) ?? 0),
    invoiceState: latestInvoiceState(issuedInvoicesOf(athlete.athleteId), input.today),
  }));
}

/**
 * Une liste absente se lit VIDE : chaque colonne décide elle-même, plus haut, si l'absence la
 * rend `null`. Le repli ne fabrique donc aucune valeur — il évite de traiter `null` cinq fois.
 */
function listOf<T>(items: readonly T[] | null | undefined): readonly T[] {
  // Stryker disable next-line ArrayDeclaration: une liste absente n'est jamais lue pour sa valeur
  return items ?? [];
}

/**
 * Le cycle à afficher pour un athlète, choisi par `selectCurrentPlan` — source UNIQUE de ce choix
 * (en cours > à venir > terminé), qu'on ne reconstitue pas ici.
 *
 * Sa priorité donne à `phase` une propriété qu'elle n'aurait pas sur un cycle isolé : un
 * `ENDED` ici signifie « terminé ET rien derrière », puisqu'un cycle à venir aurait été élu à sa
 * place. C'est ce qui rend « ce cycle est fini » lisible comme « cet athlète attend une suite ».
 *
 * Exportée depuis #225, où la liste des planifications a besoin du MÊME cycle courant que le
 * tableau de bord : deux dérivations parallèles finiraient par désigner deux cycles différents
 * pour le même athlète, sur deux écrans qu'un coach lit à la suite.
 *
 * Le filtre est ICI et non chez l'appelant, pour la même raison : un brouillon n'est pas encore le
 * cycle de l'athlète (il ne le voit pas), et un cycle sans destinataire n'appartient à personne
 * (#144). Laisser cette règle au bord ferait diverger le prochain écran qui s'y branche.
 */
export function currentAthletePlan<T extends AthletePlanSource>(
  plans: readonly T[],
  today: string,
): AthleteRowPlan | null {
  const published = plans.filter(
    (plan) => plan.status === PlanStatus.PUBLISHED && plan.athleteId != null,
  );
  const plan = selectCurrentPlan(published, today);
  if (plan == null) return null;
  return {
    id: plan.id,
    title: plan.title,
    weekCount: plan.weekCount,
    currentWeek: planWeekNumber(plan, today),
    // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
    phase: required(planPhase(plan, today), `cycle élu non situable : ${plan.id}`),
    startDate: plan.startDate,
    endDate: required(
      planEndDate(plan.startDate, plan.weekCount),
      // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
      `cycle élu sans fin : ${plan.id}`,
    ),
    coachName: plan.coachName,
    myAccess: plan.myAccess,
  };
}

/**
 * Les segments de la barre d'outils du tableau (#123).
 *
 * Les deux filtres décrivent le MÊME axe — l'état du cycle — et sont **disjoints par
 * construction** : une ligne a un cycle courant ou n'en a pas. Aucun athlète ne peut apparaître
 * sous les deux, et aucun ne recompte ce qu'une tuile annonce déjà (les tuiles comptent des
 * cycles, pas des athlètes qui en manquent).
 */
export const ATHLETE_ROW_FILTERS = ["ALL", "ENDED_PLAN", "NO_PLAN"] as const;

export type AthleteRowFilter = (typeof ATHLETE_ROW_FILTERS)[number];

export type AthleteRowQuery = {
  /** Recherche par nom. Vide = aucune restriction. */
  search: string;
  filter: AthleteRowFilter;
  /** Locale de tri, fournie par l'appelant (i18next) — comme les formateurs de `date-format.util`. */
  locale: string;
};

/**
 * Ce que le tableau affiche : les lignes retenues, **dans l'ordre où les afficher**.
 *
 * Sélection et tri dans la MÊME fonction, délibérément. Les composer dans le composant laisserait
 * la moitié de la décision derrière un test de rendu, qui ne l'atteint qu'à travers ce qui
 * s'affiche — le web EST instrumenté (§11 couvre les écrans), mais couvrir une ligne n'est pas
 * affirmer ce qu'elle décide. Or l'ordre est une décision produit, pas un détail de rendu : il
 * remplace le tri « activité récente » de la maquette, écarté faute de donnée honnête (cf. #123).
 *
 * L'ordre est **alphabétique**, et c'est le pendant de la recherche par nom : on cherche quelqu'un
 * par son nom, la liste est rangée par nom. L'ordre d'arrivée servi par l'API (`joinedAt desc`)
 * n'est perceptible par personne.
 *
 * N'altère jamais `rows` : `filter` produit un nouveau tableau, que `sort` trie sur place.
 */
export function visibleAthleteRows(
  rows: readonly AthleteRow[],
  query: AthleteRowQuery,
): AthleteRow[] {
  const matchesSearch = searchMatcher(query.search);

  return rows
    .filter((row) => matchesFilter(row, query.filter) && matchesSearch(row.athleteName))
    .sort((left, right) => left.athleteName.localeCompare(right.athleteName, query.locale));
}

function matchesFilter(row: AthleteRow, filter: AthleteRowFilter): boolean {
  switch (filter) {
    case "ALL":
      return true;
    /**
     * Aucun cycle diffusé. ⚠️ `plan: null` recouvre AUSSI « liste des cycles indisponible » : c'est
     * l'écran, seul à connaître l'état de ses requêtes, qui garantit de ne pas proposer ce filtre
     * quand la source a échoué — sinon il annoncerait toute l'écurie comme étant sans plan.
     */
    case "NO_PLAN":
      return row.plan == null;
    /**
     * Cycle terminé, et rien derrière — `selectCurrentPlan` aurait élu un cycle à venir s'il en
     * existait un (cf. `currentAthletePlan`). Un cycle non situable n'est jamais élu : il n'arrive
     * pas jusqu'ici, et ne risque donc pas d'être rangé parmi les terminés.
     */
    case "ENDED_PLAN":
      return row.plan?.phase === "ENDED";
  }
}

/**
 * La facture la plus RÉCENTE selon `dateOf`, qui donne sa pastille. À date égale, le plus petit
 * `id` : le choix ne doit pas dépendre de l'ordre d'arrivée, sans quoi la pastille changerait d'un
 * chargement à l'autre.
 */
function latestByDate<T extends { id: string }>(
  items: readonly T[],
  dateOf: (item: T) => string,
): T | null {
  const [latest] = [...items].sort(
    (left, right) => dateOf(right).localeCompare(dateOf(left)) || left.id.localeCompare(right.id),
  );
  return latest ?? null;
}

/**
 * L'état de la facture émise la plus récente. Une seule pastille par athlète : le tableau répond à
 * « où en est la facturation », pas « combien de factures ». `resolveInvoiceState` peut rendre
 * `null` (échéance illisible) — on n'invente alors aucun état.
 */
function latestInvoiceState(
  invoices: readonly IssuedInvoice[],
  today: string,
): InvoiceState | null {
  const latest = latestByDate(invoices, (invoice) => invoice.issuedAt);
  return latest == null ? null : resolveInvoiceState(latest, today);
}

/** Les éléments groupés par clé, lus par une fonction qui rend `[]` pour une clé sans groupe. */
function groupBy<T, K>(items: readonly T[], keyOf: (item: T) => K): (key: K) => readonly T[] {
  const groups = new Map<K, T[]>();
  for (const item of items) {
    const key = keyOf(item);
    const group = groups.get(key);
    if (group == null) groups.set(key, [item]);
    else group.push(item);
  }
  return (key) => groups.get(key) ?? [];
}

/**
 * La famille de couleur qui écrit un compteur de non-lus du tableau de suivi (#705) — le nom d'une
 * famille de `@cmv/tokens`, que chaque app traduit en sa classe `-on`.
 */
export type UnreadCountTone = "success" | "warning" | "error" | "violet";

/**
 * Le palier d'un compteur « Débriefs » ou « Messages » : vert de 0 à 9, orange (`warning`) de 10 à
 * 19, rouge de 20 à 39, violet dès 40. Des paliers et non un dégradé : chacun se lit d'un coup
 * d'œil, et son contraste se vérifie une fois pour toutes.
 *
 * `0` est vert, à la demande du Coach bêta : tout est lu, et ça se dit — c'est une dérogation
 * assumée à « la couleur marque l'exception » (#37). `null` (liste indisponible) n'a pas de palier :
 * il se rend « — », sans couleur, plutôt que de passer pour un « tout est lu ».
 */
export function unreadCountTone(count: number | null): UnreadCountTone | null {
  if (count == null) return null;
  if (count >= 40) return "violet";
  if (count >= 20) return "error";
  if (count >= 10) return "warning";
  return "success";
}
