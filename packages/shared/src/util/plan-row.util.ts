import type { AvatarDto } from "../dto/avatar.schema";
import { PlanStatus } from "../dto/plan.schema";
import {
  type AthletePlanSource,
  type AthleteRowPlan,
  currentAthletePlan,
} from "./athlete-row.util";
import { DAYS_PER_WEEK, daysBetweenIsoDates } from "./date.util";
import { required } from "./invariant.util";
import { type PlanPhase, planEndDate, planPhase } from "./plan.util";
import { searchMatcher } from "./search.util";

/**
 * La liste des planifications vue PAR ATHLÈTE (#225) : une ligne par personne, dépliable sur son
 * historique — et non plus une grille de cartes où le coach recomposait de tête qu'un même athlète
 * en avait un en cours, un à venir et deux terminés.
 *
 * Même dispositif qu'`invoice-row.util.ts` (#120), et pour la même raison : la situation d'un
 * athlète, l'ordre des lignes et celui de leur historique sont des décisions PRODUIT. Un tri faux
 * ne se voit pas — rien à l'écran ne le signale — d'où des fonctions pures, qu'un test attaque sur
 * ce qu'elles DÉCIDENT. Composées dans le JSX, elles resteraient mesurées (§11 couvre les écrans),
 * mais seulement à travers ce qui s'affiche : l'ordre ne se vérifierait plus qu'à l'œil.
 *
 * La jointure est faite côté client sur une liste déjà chargée (`GET /plans`, scopée par le
 * tenant) : aucun endpoint d'agrégat, aucune requête de plus. Corollaire assumé, le même qu'en
 * #120 : le tableau ne connaît que les athlètes qui ont AU MOINS UN CYCLE. Celui qui n'a jamais
 * rien reçu n'a pas de ligne — il reste visible au tableau de bord (#113), qui liste l'écurie
 * entière parce qu'il part des athlètes et non des cycles.
 */

/**
 * Ce dont une ligne dépend, et rien de plus — même idiome qu'`AthletePlanSource`, qu'elle étend
 * du seul nom du destinataire. Un `PlanSummaryDto` convient, un objet réduit aussi, et les tests
 * n'ont pas à fabriquer de cycles entiers.
 */
export type PlanRowSource = AthletePlanSource & {
  /** `null` avec `athleteId` : les deux décrivent la même absence de destinataire (#144). */
  athleteName: string | null;
  /** Sa pastille (#119), absente avec lui. */
  athleteAvatar: AvatarDto | null;
};

/**
 * Ce que dit la colonne d'échéance, SANS le formuler — le rendu choisit sa clé i18n.
 *
 * Même dispositif qu'`InvoiceRowSubtitle` : une phrase fabriquée ici serait du français figé dans
 * un paquet que les deux clients partagent, et elle ne parlerait jamais anglais. On rend le MOTIF
 * et sa donnée.
 *
 * L'unité est la SEMAINE et non le jour, contrairement au sous-titre de la facturation : un cycle
 * se compte en semaines, « terminé depuis 21 jours » demanderait au coach une division que
 * « depuis 3 semaines » lui épargne. D'où les deux motifs `THIS_WEEK`, qui évitent l'unique
 * formulation que la semaine rend fausse — « dans 0 semaine ».
 */
export type PlanDeadline =
  /** Le cycle s'achève avant la fin de la semaine en cours. */
  | { kind: "ENDS_THIS_WEEK" }
  /** Il reste `weeks` semaines pleines, toujours ≥ 1. */
  | { kind: "ENDS_IN"; weeks: number }
  /** Le cycle s'est achevé dans la semaine en cours. */
  | { kind: "ENDED_THIS_WEEK" }
  /** Il s'est achevé il y a `weeks` semaines pleines, toujours ≥ 1. */
  | { kind: "ENDED_SINCE"; weeks: number }
  /** Le prochain cycle démarre à cette date civile. */
  | { kind: "STARTS_ON"; date: string };

/**
 * Plusieurs cycles diffusés qui courent en même temps chez le même athlète.
 *
 * **Ce n'était pas ça avant #172.** Le type s'appelait `PlanOverlap` et portait un `servedPlanId`
 * face à des `hiddenPlanIds` : l'API n'en servait qu'un, et l'athlète ignorait l'existence des
 * autres. Ce n'est plus vrai — les cycles s'accumulent, l'athlète les voit tous, et il n'y a donc
 * plus rien de « servi » ni de « caché » à distinguer. Le renommage est le correctif : garder les
 * anciens noms aurait laissé l'écran annoncer une anomalie résolue.
 *
 * Ce qui reste vrai et mérite d'être dit au coach : sur cette fenêtre, son athlète mène **deux
 * cycles de front**. Ce n'est pas une erreur, c'est une charge.
 */
export type PlanConcurrency = {
  /** Tous les cycles qui courent ensemble, l'élu compris. Toujours au moins deux. */
  planIds: [string, string, ...string[]];
  /** La fenêtre commune à tous ces cycles, bornes incluses — ce que le bandeau annonce. */
  from: string;
  to: string;
};

export type PlanAthleteRow<T extends PlanRowSource = PlanRowSource> = {
  athleteId: string;
  athleteName: string;
  athleteAvatar: AvatarDto;
  /**
   * L'époque du cycle courant, qui EST la situation de l'athlète — `PlanPhase` et pas un second
   * vocabulaire : le tableau de bord (#113) range déjà ses athlètes avec, et deux échelles pour la
   * même chose finiraient par se contredire.
   *
   * `null` = aucun cycle DIFFUSÉ, et c'est un état à part entière : l'athlète n'a que des
   * brouillons — le coach a commencé, il n'a pas fini. Un cycle aux dates illisibles y tombe
   * aussi, `selectCurrentPlan` n'élisant que des cycles situables. Ni l'un ni l'autre ne se range
   * dans un segment : ils n'annoncent rien de vrai sur l'époque, et « Terminés » par défaut
   * inventerait un travail au coach.
   */
  situation: PlanPhase | null;
  /**
   * Le cycle à montrer, choisi par la source UNIQUE de ce choix (`currentAthletePlan`). `null`
   * quand aucun cycle n'est diffusé.
   */
  currentPlan: AthleteRowPlan | null;
  /** Ce qu'annonce la colonne de droite. `null` quand rien de vrai ne peut être dit. */
  deadline: PlanDeadline | null;
  /** `null` = un seul cycle court, le cas de très loin le plus fréquent. */
  concurrency: PlanConcurrency | null;
  /** TOUS ses cycles, brouillons affectés compris, DÉJÀ triés (cf. `sortAthletePlans`). */
  plans: T[];
};

/**
 * Une ligne par athlète ayant au moins un cycle.
 *
 * `null` en entrée → `null` en sortie : une liste absente (chargement, panne) doit rendre un écran
 * d'erreur, jamais un tableau vide qui annoncerait « aucune planification ».
 *
 * Générique sur la source pour que l'appelant récupère SES objets dans `plans` : le web passe des
 * `PlanSummaryDto` et lit `sessionCount` ou `status` sans rejoindre quoi que ce soit par id.
 *
 * Surchargée comme `formatTrainingDuration` : une liste SERVIE rend toujours des lignes, et
 * l'appelant qui la tient n'écrit plus de `?? []` qu'aucune entrée n'atteint (#512).
 */
export function buildPlanAthleteRows<T extends PlanRowSource>(
  plans: readonly T[],
  today: string,
): PlanAthleteRow<T>[];
export function buildPlanAthleteRows<T extends PlanRowSource>(
  plans: readonly T[] | null | undefined,
  today: string,
): PlanAthleteRow<T>[] | null;
export function buildPlanAthleteRows<T extends PlanRowSource>(
  plans: readonly T[] | null | undefined,
  today: string,
): PlanAthleteRow<T>[] | null {
  if (plans == null) return null;

  /**
   * Groupes NON VIDES par construction — le type le dit, plutôt qu'un `?? ""` sur le premier
   * élément : un repli silencieux fabriquerait une ligne sans athlète au lieu d'être impossible.
   *
   * Les brouillons SANS destinataire n'entrent pas ici : ils n'appartiennent à personne (#144) et
   * ont leur propre bac, en tête de l'écran (`unassignedDraftPlans`). Les ranger sous un athlète
   * « à définir » contredirait la règle dure n°5 — `null` n'est pas une valeur.
   */
  const byAthlete = new Map<string, [T, ...T[]]>();
  for (const plan of plans) {
    if (plan.athleteId == null) continue;
    const group = byAthlete.get(plan.athleteId);
    if (group == null) byAthlete.set(plan.athleteId, [plan]);
    else group.push(plan);
  }

  return [...byAthlete].map(([athleteId, group]) => toRow(athleteId, group, today));
}

function toRow<T extends PlanRowSource>(
  athleteId: string,
  plans: readonly [T, ...T[]],
  today: string,
): PlanAthleteRow<T> {
  // Le tuple garantit un premier élément : l'athlète de la ligne est celui de ses cycles.
  const [first] = plans;
  const currentPlan = currentAthletePlan(plans, today);

  return {
    // L'id est la clé du groupe. Le nom, lui, va avec l'id (#144) : un cycle qui a l'un sans
    // l'autre est une donnée incohérente, pas une ligne à afficher sans nom.
    athleteId,
    // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
    athleteName: required(first.athleteName, `cycle ${first.id} sans nom d'athlète`),
    // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
    athleteAvatar: required(first.athleteAvatar, `cycle ${first.id} sans pastille d'athlète`),
    situation: currentPlan?.phase ?? null,
    currentPlan,
    deadline: toDeadline(currentPlan, today),
    concurrency: toConcurrency(plans, today),
    plans: sortAthletePlans(plans),
  };
}

/**
 * Ce qu'annonce la colonne de droite, et c'est elle qui rend l'ordre des lignes VÉRIFIABLE À
 * L'ŒIL : lue de haut en bas, elle raconte le tri (cf. `visiblePlanAthleteRows`). Une colonne qui
 * ne refléterait pas l'ordre laisserait un tri faux passer inaperçu — c'est l'invariant que la
 * facturation s'est donné en #120, repris tel quel.
 *
 * `null` quand rien de vrai ne peut être dit : aucun cycle diffusé, ou cycle non situable. On
 * n'écrit alors rien plutôt qu'une phrase creuse.
 */
function toDeadline(plan: AthleteRowPlan | null, today: string): PlanDeadline | null {
  if (plan == null) return null;

  switch (plan.phase) {
    case "UPCOMING":
      return { kind: "STARTS_ON", date: plan.startDate };
    case "ONGOING": {
      const weeks = fullWeeksBetween(today, plan.endDate);
      return weeks === 0 ? { kind: "ENDS_THIS_WEEK" } : { kind: "ENDS_IN", weeks };
    }
    case "ENDED": {
      const weeks = fullWeeksBetween(plan.endDate, today);
      return weeks === 0 ? { kind: "ENDED_THIS_WEEK" } : { kind: "ENDED_SINCE", weeks };
    }
  }
}

/**
 * Combien de semaines PLEINES séparent deux dates. Les deux sont lisibles sur ce chemin :
 * `selectCurrentPlan` n'élit un cycle que sur un `today` lisible, et seulement s'il a une fin. Le
 * plancher est délibéré : « dans 1 semaine » ne doit se dire qu'à partir de sept jours, en deçà de
 * quoi les motifs `THIS_WEEK` prennent le relais.
 */
function fullWeeksBetween(from: string, to: string): number {
  // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
  const days = required(daysBetweenIsoDates(from, to), `dates illisibles : ${from} → ${to}`);
  return Math.floor(days / DAYS_PER_WEEK);
}

/**
 * Les cycles diffusés qui courent ensemble aujourd'hui (#172). `null` dès qu'il y en a moins de
 * deux — l'immense majorité des lignes.
 *
 * Ne désigne AUCUN cycle privilégié, et c'est le changement de #172 : l'athlète les voit tous, il
 * n'y a plus de « servi » face à des « cachés ». Ce que la ligne signale est une charge cumulée,
 * plus une anomalie de lecture.
 */
function toConcurrency<T extends PlanRowSource>(
  plans: readonly T[],
  today: string,
): PlanConcurrency | null {
  /**
   * Les cycles retenus portent leur fin CALCULÉE : un cycle en cours en a forcément une, et la
   * recalculer plus bas obligerait à retraiter un `null` qui ne peut plus se produire.
   */
  const ongoing = plans.flatMap((plan) => {
    if (plan.status !== PlanStatus.PUBLISHED || planPhase(plan, today) !== "ONGOING") return [];
    const endDate = required(
      planEndDate(plan.startDate, plan.weekCount),
      // Stryker disable next-line StringLiteral: message d'un invariant que rien n'atteint
      `cycle en cours sans fin : ${plan.id}`,
    );
    return [{ id: plan.id, startDate: plan.startDate, endDate }];
  });
  /**
   * Déstructuré plutôt que compté : « au moins deux » devient une paire que le typage porte, et
   * les bornes de la fenêtre s'accumulent alors depuis un cycle RÉEL — sans valeur initiale
   * inventée, et sans `reduce` sans accumulateur, que Sonar refuse à juste titre.
   */
  const [first, second, ...rest] = ongoing;
  // Stryker disable next-line ConditionalExpression,LogicalOperator: sans premier, pas de second — le premier test ne sert qu'au typage
  if (first == null || second == null) return null;

  /**
   * La fenêtre COMMUNE : le plus tardif des débuts, le plus précoce des fins. C'est la période
   * pendant laquelle l'athlète mène réellement les deux de front, et non l'union des deux, qui
   * exagérerait la charge. Le premier cycle sert d'amorce ET reste dans le parcours : le
   * comparer à lui-même est sans effet, et évite une seconde liste dont on n'a pas besoin.
   */
  // Stryker disable EqualityOperator: à égalité, garder l'un ou l'autre rend la même date
  const from = ongoing.reduce(
    (latest, plan) =>
      // biome-ignore lint/complexity/useMathMinMax: dates ISO, des chaînes — Math.max/min rendrait NaN
      plan.startDate > latest ? plan.startDate : latest,
    first.startDate,
  );
  const to = ongoing.reduce(
    (earliest, plan) =>
      // biome-ignore lint/complexity/useMathMinMax: dates ISO, des chaînes — Math.max/min rendrait NaN
      plan.endDate < earliest ? plan.endDate : earliest,
    first.endDate,
  );
  // Stryker restore EqualityOperator

  return { planIds: [first.id, second.id, ...rest.map((plan) => plan.id)], from, to };
}

/**
 * L'historique d'UN athlète, du cycle le plus récemment commencé au plus ancien — brouillons
 * affectés compris, à leur date de début comme les autres.
 *
 * Un brouillon se range donc en tête dès que le coach le date après le cycle en cours, ce qui est
 * le cas courant : il construit la suite pendant que l'athlète termine. Surtout pas d'épinglage
 * des brouillons en tête — ce serait leur donner une urgence qu'ils n'ont pas, alors que
 * l'historique répond à « qu'est-ce que je lui ai construit », dans l'ordre où ça s'est produit.
 *
 * `id` départage les ex æquo : deux cycles peuvent partager un lundi de départ, et l'ordre doit
 * rester stable plutôt que de dépendre de celui d'arrivée de l'API.
 */
export function sortAthletePlans<T extends PlanRowSource>(plans: readonly T[]): T[] {
  return [...plans].sort(
    (left, right) =>
      right.startDate.localeCompare(left.startDate) || left.id.localeCompare(right.id),
  );
}

/**
 * Le bac des brouillons sans destinataire, en tête de l'écran.
 *
 * Ils n'appartiennent à personne : le coach construit un cycle avant de savoir pour qui (#144), et
 * c'est un ÉTAT actionnable, pas une donnée manquante. Ils ne peuvent donc pas vivre dans une
 * ligne d'athlète — d'où ce second retour plutôt qu'une septième ligne intitulée « à définir ».
 *
 * Le bac disparaît quand la liste est vide, ce que l'écran lit sur sa longueur.
 */
export function unassignedDraftPlans<T extends PlanRowSource>(plans: readonly T[]): T[] {
  return sortAthletePlans(
    plans.filter((plan) => plan.status === PlanStatus.DRAFT && plan.athleteId == null),
  );
}

// ── Barre d'outils : segments, recherche et ordre des lignes ─────────────────

/**
 * Les segments de la barre d'outils, dans l'ordre où ils s'affichent. « Tous » n'est pas une
 * époque — c'est l'absence de filtre, et il ne se range donc pas dans `PlanPhase`, qui décrit ce
 * qu'un cycle PEUT être.
 *
 * Aucun segment pour « aucun cycle diffusé » : un athlète dont tous les cycles sont des brouillons
 * n'apparaît que sous « Tous ». En ouvrir un quatrième donnerait un nom d'époque à ce qui n'en a
 * pas, et la maquette n'en prévoit pas — à rouvrir si le bac des brouillons ne suffit pas.
 */
export const PLAN_ROW_FILTERS = ["ALL", "ONGOING", "UPCOMING", "ENDED"] as const;
export type PlanRowFilter = (typeof PLAN_ROW_FILTERS)[number];

export type PlanRowQuery = {
  /** Recherche par nom d'athlète. Vide = aucune restriction. */
  search: string;
  filter: PlanRowFilter;
  /** Locale de tri, fournie par l'appelant (i18next) — comme les formateurs de `date-format.util`. */
  locale: string;
};

/**
 * L'ordre des situations : ce qui appelle un geste d'abord, ce qui n'en appelle aucun ensuite.
 *
 * `ENDED` en tête, et c'est le cœur de l'écran — un cycle terminé sans rien derrière est un
 * athlète qui n'a PLUS RIEN à faire, et `currentAthletePlan` aurait élu un cycle à venir s'il en
 * existait un. Puis ceux dont le cycle court encore, puis ceux dont la suite est déjà construite,
 * qui ne demandent rien à personne.
 *
 * `null` se glisse en deuxième : l'athlète n'a que des brouillons, il n'a donc rien reçu non plus,
 * mais le coach a commencé — moins pressant que celui dont rien n'est en chantier. Le cycle non
 * situable (dates illisibles) partage ce rang, faute de mieux : il n'annonce rien de vrai, et
 * l'inventer ailleurs serait pire.
 */
function rankOf(situation: PlanPhase | null): number {
  if (situation === "ENDED") return 0;
  if (situation == null) return 1;
  if (situation === "ONGOING") return 2;
  return 3;
}

/**
 * Ce que le tableau affiche : les lignes retenues, **dans l'ordre où les afficher**.
 *
 * Sélection et tri dans la MÊME fonction, comme `visibleInvoiceAthleteRows` et `visibleAthleteRows` :
 * l'ordre est une décision produit, pas un détail de rendu, et le composer dans le composant
 * éparpillerait la moitié de la décision hors de toute mesure de couverture.
 *
 * L'ordre se lit dans la colonne d'échéance, qui le trie — « terminé depuis 3 semaines », puis
 * « se termine dans 1 semaine », …, puis « commence le 21 sept. ». C'est ce qui le rend
 * vérifiable à l'œil, et ce qui a fait écarter la variante « nombre de cycles » de la maquette :
 * un décompte ne reflète aucun ordre.
 *
 * N'altère jamais `rows` : `filter` produit un nouveau tableau, que `sort` trie sur place.
 */
export function visiblePlanAthleteRows<T extends PlanRowSource>(
  rows: readonly PlanAthleteRow<T>[],
  query: PlanRowQuery,
): PlanAthleteRow<T>[] {
  const matches = searchMatcher(query.search);

  return rows
    .filter(
      (row) =>
        (query.filter === "ALL" || row.situation === query.filter) && matches(row.athleteName),
    )
    .sort(
      (left, right) =>
        rankOf(left.situation) - rankOf(right.situation) ||
        compareWithinSituation(left, right) ||
        left.athleteName.localeCompare(right.athleteName, query.locale),
    );
}

/**
 * Départage deux lignes de MÊME situation par la donnée que la colonne affiche — celle-là même que
 * le lecteur voit, sans quoi l'ordre cesserait d'y être vérifiable.
 *
 * Terminés et en cours se départagent sur la même clé, la date de FIN croissante, et les deux fois
 * pour la même raison : le plus proche du moment où l'athlète n'a plus rien passe devant. Un cycle
 * fini depuis longtemps devance donc un cycle fini hier, et un cycle qui s'achève demain devance
 * celui qui court encore deux mois. À venir se départagent sur le DÉBUT, la seule date qu'ils
 * affichent.
 *
 * `0` quand rien ne les sépare (aucun cycle diffusé) : le nom tranche alors, et
 * l'ordre reste stable au lieu de dépendre de celui d'arrivée de l'API.
 */
function compareWithinSituation(
  left: PlanAthleteRow<PlanRowSource>,
  right: PlanAthleteRow<PlanRowSource>,
): number {
  const a = left.currentPlan;
  const b = right.currentPlan;
  // Même situation, même présence de cycle courant : tester les deux côtés ne sert qu'au typage.
  // Stryker disable next-line ConditionalExpression,LogicalOperator: même situation, même présence
  if (a == null || b == null) return 0;

  if (left.situation === "UPCOMING") return a.startDate.localeCompare(b.startDate);
  return a.endDate.localeCompare(b.endDate);
}

/**
 * Combien d'athlètes dans chaque situation — les compteurs des segments.
 *
 * Deux règles, et elles ne disent PAS la même chose :
 *
 *  - le SEGMENT choisi est ignoré. Le compter ferait tomber les trois autres à zéro dès qu'on
 *    ouvre « Terminés », et on ne pourrait plus en sortir ;
 *  - la RECHERCHE, elle, est appliquée. Elle restreint la population, là où le segment ne fait que
 *    la trancher : sans elle, « mar » tapé au clavier laisserait « Terminés 1 » à l'écran alors
 *    qu'aucun athlète nommé « mar » n'a de cycle terminé — un décompte non nul qui ne mène nulle
 *    part, et un clic pour rien.
 *
 * Ils comptent des ATHLÈTES et non des cycles, parce que le tableau affiche des athlètes : « 18 »
 * au-dessus de six lignes ne répondrait à aucune question. `ALL` peut donc dépasser la somme des
 * trois autres — un athlète sans cycle diffusé n'appartient à aucune époque.
 */
export function countPlanAthletesBySituation(
  rows: readonly PlanAthleteRow<PlanRowSource>[],
  search = "",
): Record<PlanRowFilter, number> {
  const matches = searchMatcher(search);
  const searched = rows.filter((row) => matches(row.athleteName));

  return {
    ALL: searched.length,
    ONGOING: searched.filter((row) => row.situation === "ONGOING").length,
    UPCOMING: searched.filter((row) => row.situation === "UPCOMING").length,
    ENDED: searched.filter((row) => row.situation === "ENDED").length,
  };
}
