import {
  buildAthleteRows,
  type CoachAthleteDto,
  type CoachFeedbackCountsDto,
  countOverdueInvoices,
  countPendingInvoices,
  splitFollows,
  todayIsoDate,
} from "@cmv/shared";
import { getRouteApi, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { AthleteSheetPanel } from "@/feature/athlete/component/AthleteSheetPanel";
import { InvitationPanel } from "@/feature/athlete/component/InvitationPanel";
import { useAthletes } from "@/feature/athlete/hook/useAthletes";
import { OrganizationInvitationCard } from "@/feature/company/component/OrganizationInvitationCard";
import { useMyOrganizationInvitations } from "@/feature/company/hook/useOrganization";
import { AthleteTrackingSection } from "@/feature/dashboard/component/AthleteTrackingSection";
import { DashboardTile } from "@/feature/dashboard/component/DashboardTile";
import { EndedAthletesSection } from "@/feature/dashboard/component/EndedAthletesSection";
import { useFeedbackCounts } from "@/feature/feedback/hook/useFeedbacks";
import { useInvoices } from "@/feature/invoice/hook/useInvoices";
import { useConversations } from "@/feature/message/hook/useMessages";
import { useUnreadNotificationCount } from "@/feature/notification/hook/useNotifications";
import { usePlans } from "@/feature/plan/hook/usePlans";
import { useReminderSummary } from "@/feature/reminder/hook/useReminders";
import { AppShell } from "@/feature/shell";
import { CmvButton, CmvErrorState } from "@/shared/component";
import { authClient } from "@/shared/lib/auth";

// `getRouteApi` plutôt qu'un import de `Route` : l'écran est importé PAR la route, l'inverse
// fermerait le cycle. Le typage des search params est conservé.
const route = getRouteApi("/");

/**
 * Tableau de bord du coach (maquette pd-4, #52).
 *
 * Deux rangées, et le découpage n'est pas cosmétique : « À traiter » répond à *qu'est-ce qui est
 * sur mon bureau aujourd'hui*, « Vue d'ensemble » à *où j'en suis*. Ce sont deux questions
 * différentes, et sept tuiles alignées à poids égal n'auraient répondu ni à l'une ni à l'autre.
 *
 * Aucun compteur n'est calculé ici : les dérivations vivent dans `@cmv/shared`, testées. L'écran
 * choisit quoi montrer, pas quoi compter.
 */

/**
 * Deux types plutôt qu'un seul à champs optionnels : les rangées n'ont pas la même forme, et c'est
 * exactement ce qui les distingue. Une tuile « à traiter » a TOUJOURS une destination (une tuile
 * d'action qui n'ouvre rien est un cul-de-sac — le seul écart voulu avec la strip décorative de la
 * maquette) et TOUJOURS une couleur de signal ; une tuile de contexte n'a ni l'une ni l'autre.
 */
type TodoTile = {
  labelKey: string;
  count: number | null;
  hintKey: string;
  tone: "warning" | "error";
  to: "/feedbacks" | "/reminders" | "/invoices";
};

type OverviewTile = {
  labelKey: string;
  count: number | null;
  hintKey: string;
};

/**
 * Le strict nécessaire pour signaler une panne et la rejouer. Typé à la main plutôt qu'avec les
 * génériques de TanStack : les sept requêtes ne renvoient pas le même type, seul ce contrat leur
 * est commun.
 */
type TileSource = { isError: boolean; refetch: () => unknown };

/**
 * Les NON-LUS, pas « À traiter » : la tuile dit ce qui attend une lecture (#202). `null` tant que
 * les comptes ne sont pas arrivés, ou s'ils sont tombés → « — ».
 */
function unreadFeedbacks(counts: CoachFeedbackCountsDto | undefined): number | null {
  return counts?.unread ?? null;
}

export function DashboardScreen() {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // Session lue pour l'AFFICHAGE seul (le nom dans le sous-titre) : la capacité exigée par cet
  // écran est déclarée par sa route, qui ne le monte pas sans elle.
  const { data: authSession } = authClient.useSession();
  const athletes = useAthletes();
  const plans = usePlans();
  /**
   * `poll: false` sur les deux listes qui sondent : cet écran n'en tire que des compteurs, et la
   * page d'accueil est celle qui reste ouverte le plus longtemps — laisser tourner 15 s et 30 s
   * ferait six requêtes par minute en permanence pour des chiffres que personne ne regarde
   * bouger. `refetchOnWindowFocus` les rafraîchit au moment où on les lit vraiment.
   */
  const feedbackCounts = useFeedbackCounts({ poll: false });
  const invoices = useInvoices();
  const conversations = useConversations({ poll: false });
  const reminderSummary = useReminderSummary();
  // Le badge de la cloche, lui, GARDE son sondage : il vit dans la nav, sur tous les écrans, et
  // c'est sa raison d'être. Même clé de cache — la tuile ne déclenche aucune requête de plus.
  const unreadNotifications = useUnreadNotificationCount();
  /**
   * Les entreprises qui invitent ce Coach (#601). HORS de `sources` : leur absence est le cas
   * ordinaire, et une panne ici ne fausse aucune tuile — on ne rend alors rien, sans bandeau.
   */
  const organizationInvitations = useMyOrganizationInvitations().data ?? [];

  /**
   * La fiche ouverte vit dans l'URL (`?athlete=<id>`), pas dans un `useState`.
   *
   * On garde l'ID, pas l'objet : la liste peut être rafraîchie sous le panneau, et une copie figée
   * y afficherait un nom périmé. Ce qui a changé en #121, c'est l'endroit où cet ID est rangé — le
   * volet de lecture d'un débrief doit pouvoir mener à la fiche de son athlète, ce qu'un état
   * d'écran rendait impossible. Même raison que `?q=` et `?filter=` juste à côté : une vue qui ne
   * passe pas F5 n'est pas la même chose.
   *
   * `replace: true` — parcourir des fiches ne doit pas empiler des entrées d'historique à remonter
   * une par une.
   */
  const { athlete: sheetAthleteId } = route.useSearch();
  // `q` et `filter` sont RECOPIÉS : ouvrir une fiche ne doit pas réinitialiser la barre d'outils
  // du tableau, sous lequel le panneau s'ouvre et qu'on retrouve en le fermant. De `prev`, l'URL la
  // plus récente : celle du dernier rendu peut retarder d'une frappe, le routeur navigue dans une
  // transition (#734).
  const openSheet = (athleteId: string | null) =>
    navigate({
      from: "/",
      to: "/",
      search: (prev) => ({ ...prev, athlete: athleteId ?? undefined }),
      replace: true,
    });
  const [invitationOpen, setInvitationOpen] = useState(false);

  /**
   * Les suivis en cours d'un côté, ceux qui ont pris fin de l'autre (#910) : la tuile et le tableau
   * ne comptent que les premiers, les seconds se relisent à part. `null` = liste illisible.
   */
  const follows = athletes.data == null ? null : splitFollows(athletes.data);

  // `todayIsoDate()` et non un instant : `Invoice.dueDate` est une date CIVILE, la lire en heure
  // locale ferait basculer de jour aux abords de minuit.
  const today = todayIsoDate();

  /**
   * Six requêtes, donc six pannes possibles — et le « — » d'une tuile ne les distingue pas d'un
   * chargement. Sans ce bandeau, une API injoignable se lit exactement comme « rien à traiter » :
   * le fallback silencieux que la règle nullable interdit.
   *
   * UN bandeau pour tout l'écran plutôt qu'un marqueur par tuile : un incident réseau touche
   * rarement une source isolée, et sept pastilles d'erreur pour une seule panne feraient plus de
   * bruit que d'information. Les tuiles concernées gardent leur « — » — c'est ce que dit le texte.
   */
  const sources: TileSource[] = [
    athletes,
    plans,
    feedbackCounts,
    invoices,
    conversations,
    reminderSummary,
    unreadNotifications,
  ];
  const hasFailedSource = sources.some((source) => source.isError);
  // Ne rejoue QUE ce qui a échoué : réinterroger les sources saines gaspillerait des requêtes et
  // ferait clignoter des tuiles qui n'ont jamais été fausses.
  const retryFailedSources = () => {
    for (const source of sources) {
      if (source.isError) source.refetch();
    }
  };

  const todoTiles: TodoTile[] = [
    {
      labelKey: "dashboard.tiles.feedback",
      count: unreadFeedbacks(feedbackCounts.data),
      hintKey: "dashboard.tiles.feedbackHint",
      tone: "warning",
      to: "/feedbacks",
    },
    {
      labelKey: "dashboard.tiles.remindersDue",
      // `dueCount` compte les rappels NON TRAITÉS, pas les non lus : dérouler la cloche ne vide
      // pas cette tuile (cf. `ReminderService.summary`).
      count: reminderSummary.data?.dueCount ?? null,
      hintKey: "dashboard.tiles.remindersDueHint",
      tone: "warning",
      to: "/reminders",
    },
    {
      labelKey: "dashboard.tiles.overdueInvoices",
      count: countOverdueInvoices(invoices.data, today),
      hintKey: "dashboard.tiles.overdueInvoicesHint",
      tone: "error",
      to: "/invoices",
    },
  ];

  const overviewTiles: OverviewTile[] = [
    {
      labelKey: "dashboard.tiles.athletes",
      count: follows?.ongoing.length ?? null,
      hintKey: "dashboard.tiles.athletesHint",
    },
    {
      labelKey: "dashboard.tiles.plans",
      // Comme la tuile voisine, le travail en cours : le cycle d'un suivi terminé se relit dans
      // « Planifications », il ne compte plus parmi ce que le Coach diffuse (#910).
      count: plans.data?.filter((item) => item.followEndedAt == null).length ?? null,
      hintKey: "dashboard.tiles.plansHint",
    },
    {
      labelKey: "dashboard.tiles.invoices",
      // EXCLUT les factures en retard : les deux tuiles partitionnent l'impayé, personne n'est
      // compté deux fois (cf. `countPendingInvoices`).
      count: countPendingInvoices(invoices.data, today),
      hintKey: "dashboard.tiles.invoicesHint",
    },
    {
      labelKey: "dashboard.tiles.notifications",
      /**
       * Le MÊME nombre que le badge de la cloche, volontairement — il recoupe donc « Rappels dus »,
       * qu'il inclut. Afficher ici un nombre voisin mais différent de celui affiché à 300 px
       * au-dessus serait plus déroutant que la redondance : la cloche est une union par
       * construction, cette tuile en est le panneau indicateur, et son indice le dit.
       */
      count: unreadNotifications.data ?? null,
      hintKey: "dashboard.tiles.notificationsHint",
    },
  ];

  /**
   * La jointure des cinq listes vit dans `@cmv/shared`, testée : l'écran ne fait que la rendre.
   * `null` = liste d'athlètes indisponible — le bandeau d'erreur le dit déjà, on n'affiche alors
   * pas un tableau vide qui laisserait croire que le coach n'a aucun athlète.
   */
  const rows = buildAthleteRows({
    athletes: follows?.ongoing,
    plans: plans.data,
    feedbackCounts: feedbackCounts.data?.byAthlete,
    conversations: conversations.data,
    invoices: invoices.data,
    today,
  });

  /**
   * UNE seule réponse à « peut-on parler des cycles ? », partagée par le lien « Créer un cycle » et
   * par les deux filtres de la barre d'outils — qui portent tous sur la même donnée.
   *
   * `data != null` et non `!isError` : une liste encore en vol ne dit pas plus qu'une liste en
   * panne, et `AthleteRow.plan` vaut `null` dans les deux cas.
   */
  const plansLoaded = plans.data != null;

  // Parmi TOUS ses athlètes : la fiche d'un suivi terminé se relit (#910).
  const sheetAthlete: CoachAthleteDto | null =
    (athletes.data ?? []).find((athlete) => athlete.athleteId === sheetAthleteId) ?? null;

  return (
    <AppShell
      title={t("dashboard.title")}
      subtitle={t("dashboard.welcome", { name: authSession?.user.name ?? "—" })}
      // Action primaire de l'écran, comme la top bar de la maquette : inviter un athlète était le
      // seul geste que `/athletes` portait et que les tuiles ne remplacent pas. Elle passe en
      // secondaire tant qu'une entreprise attend une réponse : c'est alors la carte qui l'est.
      actions={
        <CmvButton
          variant={organizationInvitations.length > 0 ? "secondary" : "primary"}
          onClick={() => setInvitationOpen(true)}
        >
          {t("athlete.invite")}
        </CmvButton>
      }
    >
      <div className="flex flex-col gap-cmv-xl">
        {organizationInvitations.map((invitation) => (
          <OrganizationInvitationCard key={invitation.id} invitation={invitation} />
        ))}

        {/* Au-dessus des rangées, jamais à leur place : les tuiles qui ONT répondu restent lisibles,
            seules celles qui manquent affichent « — ». Une panne partielle ne doit pas effacer
            l'écran entier. */}
        {hasFailedSource ? (
          <CmvErrorState
            title={t("dashboard.error.title")}
            description={t("dashboard.error.description")}
            retryLabel={t("common.retry")}
            onRetry={retryFailedSources}
          />
        ) : null}

        <section className="flex flex-col gap-cmv-md">
          <h2 className="text-cmv-caption text-cmv-text-mid uppercase tracking-wide">
            {t("dashboard.section.todo")}
          </h2>
          <div className="grid gap-cmv-md md:grid-cols-2 xl:grid-cols-3">
            {todoTiles.map((tile) => (
              <DashboardTile
                key={tile.labelKey}
                label={t(tile.labelKey)}
                count={tile.count}
                hint={t(tile.hintKey)}
                variant="action"
                tone={tile.tone}
                onClick={() => navigate({ to: tile.to })}
              />
            ))}
          </div>
        </section>

        <section className="flex flex-col gap-cmv-md">
          <h2 className="text-cmv-caption text-cmv-text-mid uppercase tracking-wide">
            {t("dashboard.section.overview")}
          </h2>
          <div className="grid gap-cmv-md md:grid-cols-2 xl:grid-cols-4">
            {overviewTiles.map((tile) => (
              <DashboardTile
                key={tile.labelKey}
                label={t(tile.labelKey)}
                count={tile.count}
                hint={t(tile.hintKey)}
              />
            ))}
          </div>
        </section>

        {/* `rows` à `null` = liste des athlètes indisponible : le bandeau ci-dessus l'a déjà dit,
            on n'ajoute rien et surtout pas un tableau vide. Le reste des états (aucun athlète,
            aucun résultat, le tableau) est tenu par la section elle-même. */}
        {rows == null ? null : (
          <AthleteTrackingSection
            rows={rows}
            plansLoaded={plansLoaded}
            onOpenSheet={openSheet}
            onInvite={() => setInvitationOpen(true)}
          />
        )}

        {follows == null ? null : (
          <EndedAthletesSection
            athletes={follows.ended}
            conversations={conversations.data}
            onOpenSheet={openSheet}
          />
        )}
      </div>

      {invitationOpen ? <InvitationPanel onClose={() => setInvitationOpen(false)} /> : null}
      {sheetAthlete == null ? null : (
        <AthleteSheetPanel athlete={sheetAthlete} onClose={() => openSheet(null)} />
      )}
    </AppShell>
  );
}
