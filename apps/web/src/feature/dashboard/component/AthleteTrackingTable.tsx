import {
  type AthleteRow,
  type AthleteRowPlan,
  INVOICE_STATE_BADGE,
  required,
  type UnreadCountTone,
  unreadCountTone,
} from "@cmv/shared";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { SharedByLine } from "@/feature/library/component/SharedByLine";
import { CmvAvatar, CmvBadge, CmvButton, CmvProgressBar } from "@/shared/component";
import { useAthleteLabel } from "@/shared/hook/useAthleteLabel";
import { formatDate } from "@/shared/util/date.util";

// Valeurs attendues derrière les clés i18n assemblées de ce fichier — lues par
// `pnpm check:i18n`, qui vérifie qu'elles existent toutes au catalogue.
// i18n-values dashboard.table.columns: COLUMNS

/**
 * Le tableau de suivi des athlètes (#113, maquette pd-4).
 *
 * Une ligne par athlète, cinq colonnes qui répondent chacune à une question que le coach se pose en
 * ouvrant son écran : *où en est son cycle*, *ai-je des débriefs à lire*, *des messages*, *sa
 * facturation est-elle à jour*. Les colonnes « Débriefs » et « Messages » **mènent** à ce qu'elles
 * annoncent — sans lien, un compteur n'est qu'un reproche.
 *
 * La colonne « Dernière activité » de la maquette n'existe pas ici : ces deux colonnes la
 * remplacent, en mieux (elles disent QUOI est en attente, et y conduisent). Elle aurait de toute
 * façon été partiellement fausse — une séance faite sans débrief n'apparaît dans aucune liste que
 * le coach charge.
 */

/**
 * Grille partagée par l'en-tête et les lignes. Chaque rangée étant sa PROPRE grille, la dernière
 * colonne doit être de largeur FIXE et non `auto` : sinon elle vaut 0 dans l'en-tête (cellule vide)
 * et la largeur du bouton dans les lignes, les colonnes `fr` se répartissent un espace différent
 * des deux côtés, et les intitulés se décalent de leur contenu. La maquette fixe la sienne à 40 px
 * pour la même raison.
 *
 * Le tableau défile horizontalement sous `md` plutôt que d'écraser ses colonnes.
 */
const GRID = "grid grid-cols-[2fr_2fr_1fr_1fr_1.2fr_6rem] items-center gap-cmv-xl";

const COLUMNS = ["athlete", "plan", "feedbacks", "messages", "invoice"] as const;

type AthleteTrackingTableProps = {
  rows: readonly AthleteRow[];
  /**
   * `false` quand la liste des cycles n'a pas pu être lue : on n'invite alors pas à en créer un.
   * Proposer « Créer un cycle » à un athlète qui en a peut-être déjà un serait le repli de trop.
   */
  canOfferPlan: boolean;
  onOpenSheet: (athleteId: string) => void;
};

export function AthleteTrackingTable({
  rows,
  canOfferPlan,
  onOpenSheet,
}: Readonly<AthleteTrackingTableProps>) {
  const { t } = useTranslation();
  const athleteLabel = useAthleteLabel();

  return (
    <div className="overflow-x-auto rounded-cmv-lg border border-cmv-border bg-cmv-surface">
      <div className="min-w-[52rem]">
        {/* En-tête sur un fond distinct du corps (maquette pd-4) : c'est ce qui le détache comme
            une barre de titres et non comme une première ligne de données. */}
        <div className={`${GRID} border-cmv-border border-b bg-cmv-surface-hi px-cmv-lg py-cmv-sm`}>
          {COLUMNS.map((column) => (
            <span
              key={column}
              className="text-cmv-caption text-cmv-text-mid uppercase tracking-wide"
            >
              {t(`dashboard.table.columns.${column}`)}
            </span>
          ))}
          <span />
        </div>

        {rows.map((row) => (
          <div
            key={row.athleteId}
            className={`${GRID} border-cmv-border border-b px-cmv-lg py-cmv-md last:border-b-0`}
          >
            <span className="flex min-w-0 items-center gap-cmv-sm">
              <CmvAvatar name={row.athleteName} avatar={row.athleteAvatar} />
              <span className="truncate text-cmv-body text-cmv-text-hi">
                {athleteLabel(row.athleteId, row.athleteName)}
              </span>
            </span>

            <PlanCell plan={row.plan} canOfferPlan={canOfferPlan} />

            {/* Mène au débrief NON LU qui attend depuis le plus longtemps quand il y en a un, sinon
                à la liste sans rien présélectionner — `undefined` retire simplement le paramètre
                de l'URL. */}
            <CountCell
              count={row.unreadFeedbacks}
              to="/feedbacks"
              search={{ feedback: row.oldestUnreadFeedbackId ?? undefined, session: undefined }}
            />

            {/* Toujours cliquable, même à zéro : la colonne sert aussi à ÉCRIRE, pas seulement à
                répondre. */}
            <CountCell
              count={row.unreadMessages}
              to="/messages"
              search={{
                athlete: row.athleteId,
                coach: undefined,
                conversation: undefined,
                as: "coach",
                q: undefined,
              }}
            />

            <InvoiceCell state={row.invoiceState} />

            {/* Collé au bord droit, comme le chevron de la maquette. */}
            <span className="justify-self-end">
              <CmvButton variant="ghost" onClick={() => onOpenSheet(row.athleteId)}>
                {t("dashboard.table.openSheet")}
              </CmvButton>
            </span>
          </div>
        ))}
      </div>
    </div>
  );
}

/**
 * Le cycle courant, son titre et où il en est. `null` = aucun cycle **ou** liste des cycles
 * illisible — d'où `canOfferPlan`, qui décide si on ose proposer d'en créer un.
 */
function PlanCell({
  plan,
  canOfferPlan,
}: Readonly<{ plan: AthleteRowPlan | null; canOfferPlan: boolean }>) {
  const { t } = useTranslation();

  if (plan == null) {
    if (!canOfferPlan) return <span className="text-cmv-text-lo">—</span>;
    return (
      <Link
        to="/plans"
        search={{ q: undefined, state: undefined, athlete: undefined }}
        className="text-cmv-accent-on text-cmv-caption hover:underline"
      >
        {t("dashboard.table.createPlan")}
      </Link>
    );
  }

  return (
    <div className="flex flex-col gap-cmv-xs">
      <Link
        to="/plans"
        search={{ q: undefined, state: undefined, athlete: undefined }}
        className="truncate text-cmv-caption text-cmv-text-mid hover:text-cmv-text-hi"
      >
        {plan.title}
      </Link>
      {/* Le cycle courant peut être celui d'un autre Coach de l'athlète (#607). */}
      <SharedByLine owner={plan.coachName} myAccess={plan.myAccess} />
      <PlanTiming plan={plan} />
    </div>
  );
}

/**
 * Où le cycle en est : sa progression s'il court, sa date de fin s'il est clos, sa date de départ
 * s'il attend.
 *
 * Ces deux dernières étaient confondues sous « N semaines » tant que seule `currentWeek` distinguait
 * les cas — or « ce cycle est fini » et « ce cycle commence lundi » sont deux situations contraires,
 * et une seule appelle un geste du coach. `phase` les sépare depuis #123, et c'est la même donnée
 * qui alimente le filtre « Cycle terminé » de la barre d'outils.
 */
function PlanTiming({ plan }: Readonly<{ plan: AthleteRowPlan }>) {
  const { t } = useTranslation();

  if (plan.phase === "ENDED") {
    return (
      <span className="text-cmv-caption text-cmv-text-lo">
        {t("dashboard.table.planEnded", { date: formatDate(plan.endDate) })}
      </span>
    );
  }

  if (plan.phase === "UPCOMING") {
    return (
      <span className="text-cmv-caption text-cmv-text-lo">
        {t("dashboard.table.planUpcoming", { date: formatDate(plan.startDate) })}
      </span>
    );
  }

  // Reste `ONGOING`, où la semaine courante est toujours définie (`ONGOING` ⟺ `currentWeek`).
  const currentWeek = required(plan.currentWeek, `cycle en cours sans semaine : ${plan.id}`);
  const progress = t("dashboard.table.weekProgress", {
    current: currentWeek,
    total: plan.weekCount,
  });

  return (
    <div className="flex items-center gap-cmv-sm">
      <span className="w-36 shrink-0">
        <CmvProgressBar percent={(currentWeek / plan.weekCount) * 100} label={progress} />
      </span>
      <span className="shrink-0 text-cmv-caption text-cmv-text-lo">{progress}</span>
    </div>
  );
}

// Union discriminée par `to` : chaque destination n'accepte QUE le paramètre qu'elle sait lire, et
// le typecheck refuse un `?athlete=` posé sur `/feedbacks`.
type CountCellProps =
  // `as: "coach"` : ce tableau EST le tableau de suivi du coach — il ouvre le fil à ce titre.
  | {
      count: number | null;
      to: "/messages";
      search: {
        athlete: string;
        coach: undefined;
        conversation: undefined;
        as: "coach";
        q: undefined;
      };
    }
  | {
      count: number | null;
      to: "/feedbacks";
      search: { feedback: string | undefined; session: string | undefined };
    };

/** Classes écrites en entier : Tailwind ne génère pas une classe assemblée à partir du palier. */
const COUNT_TONE_CLASS: Record<UnreadCountTone, string> = {
  success: "text-cmv-success-on",
  warning: "text-cmv-warning-on",
  error: "text-cmv-error-on",
  violet: "text-cmv-violet-on",
};

/**
 * Un compteur cliquable. `null` = source indisponible → « — » **sans lien** : proposer d'ouvrir ce
 * qu'on n'a pas pu lire serait mentir deux fois. Un nombre connu prend la couleur de son palier,
 * `0` compris (`unreadCountTone`, #705).
 */
function CountCell({ count, to, search }: Readonly<CountCellProps>) {
  const tone = unreadCountTone(count);
  if (tone == null) return <span className="text-cmv-text-lo">—</span>;

  return (
    <Link
      to={to}
      search={search}
      className={`font-cmv-display text-cmv-subtitle hover:underline ${COUNT_TONE_CLASS[tone]}`}
    >
      {count}
    </Link>
  );
}

/**
 * L'état de la dernière facture émise, avec la table de badges partagée (`INVOICE_STATE_BADGE`) :
 * « en retard » y est déjà dérivé, on ne le recalcule pas ici.
 */
function InvoiceCell({ state }: Readonly<{ state: AthleteRow["invoiceState"] }>) {
  const { t } = useTranslation();
  if (state == null) return <span className="text-cmv-text-lo">—</span>;

  const { variant, labelKey } = INVOICE_STATE_BADGE[state];
  return (
    // Tableau de suivi du coach : les factures qu'il a émises.
    <Link
      to="/invoices"
      search={{ as: "coach", q: undefined, situation: undefined, athlete: undefined }}
    >
      <CmvBadge variant={variant} dot>
        {t(labelKey)}
      </CmvBadge>
    </Link>
  );
}
