import {
  buildAthleteRows,
  countOverdueInvoices,
  countPendingInvoices,
  splitFollows,
  todayIsoDate,
} from "@cmv/shared";
import { cmvColors } from "@cmv/tokens";
import { router } from "expo-router";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, RefreshControl, ScrollView, View } from "react-native";
import { useAthletes } from "@/feature/athlete";
import { OrganizationInvitationCard } from "@/feature/company/component/OrganizationInvitationCard";
import { useMyOrganizationInvitations } from "@/feature/company/hook/useOrganizationInvitations";
import { AthleteRowCard } from "@/feature/dashboard/component/AthleteRowCard";
import { DashboardTile } from "@/feature/dashboard/component/DashboardTile";
import { EndedAthletesSection } from "@/feature/dashboard/component/EndedAthletesSection";
import { InvitationSection } from "@/feature/dashboard/component/InvitationSection";
import { useCoachFeedbackCounts } from "@/feature/feedback/hook/useCoachFeedbacks";
import { useInvoices } from "@/feature/invoice/hook/useInvoices";
import { useConversations } from "@/feature/message/hook/useConversation";
import { useReminderSummary } from "@/feature/reminder/hook/useReminders";
import { CmvErrorState, CmvScreen, CmvText } from "@/shared/component";
import { OfflineBanner } from "@/shared/component/OfflineBanner";
import { useOpenAs } from "@/shared/hook/useExercisedCapability";
import { authClient } from "@/shared/lib/auth";

/**
 * Tableau de bord du coach sur mobile (#30).
 *
 * Aucun compteur n'est calculé ici : les dérivations vivent dans `@cmv/shared`, testées, et sont
 * les MÊMES que celles du tableau de bord web (#52). L'écran choisit quoi montrer, pas quoi
 * compter — sinon deux plateformes finiraient par ne pas compter pareil.
 *
 * Cinq tuiles et non les sept du web :
 *  - « Rappels dus » a rejoint le lot en #46, l'écran mobile existant désormais — c'est cette
 *    tuile qui en est la porte d'entrée, l'écran ne vivant pas dans la barre d'onglets ;
 *  - « Planifications » n'a toujours **pas d'écran mobile** (le builder est web-only, #20) — une
 *    tuile qui annonce du travail sans y mener est un cul-de-sac (arbitrage #52) ;
 *  - « Notifications non lues » ferait doublon avec la **pastille de l'onglet Notifs**, visible en
 *    permanence à 200 px de là.
 *
 * Les trois tuiles « à traiter » mènent à leur écran : la facturation depuis #32, les débriefs
 * depuis #33, les rappels depuis #46. Une tuile qui annonce du travail sans y mener serait un
 * cul-de-sac (#52).
 */
export function CoachDashboardScreen() {
  const { t } = useTranslation();
  const { data: session } = authClient.useSession();

  const athletes = useAthletes();
  const feedbackCounts = useCoachFeedbackCounts();
  // En titre de coach, quel que soit le sélecteur (#343) : celui-ci vit sur Factures et Messages, et
  // un compte double revenu de ses factures « en tant qu'athlète » y lirait ses factures REÇUES.
  const invoices = useInvoices("coach");
  const conversations = useConversations("coach");
  // La tuile compte les factures du coach : elle ouvre Factures au même titre.
  const openAsCoach = useOpenAs("coach");
  // Le RÉSUMÉ, pas la liste : deux entiers comptés en SQL, là où `useReminders` rapporterait
  // jusqu'à 200 lignes pour qu'on en mesure une.
  const reminders = useReminderSummary();
  /**
   * Les entreprises qui invitent ce Coach (#601). HORS de `sources` : leur absence est le cas
   * ordinaire, et une panne ici ne fausse aucune tuile — on ne rend alors rien, sans bandeau.
   */
  const organizationInvitations = useMyOrganizationInvitations();

  // `todayIsoDate()` et non un instant : `Invoice.dueDate` est une date CIVILE, la lire en heure
  // locale ferait basculer de jour aux abords de minuit.
  const today = todayIsoDate();

  /**
   * Les suivis en cours d'un côté, ceux qui ont pris fin de l'autre (#911) : la tuile et les lignes
   * ne comptent que les premiers, les seconds se relisent à part. `null` = liste illisible.
   */
  const follows = athletes.data == null ? null : splitFollows(athletes.data);

  /**
   * La jointure des quatre listes vit dans `@cmv/shared`, testée : l'écran ne fait que la rendre.
   * `plans` est volontairement absent — `GET /plans` est une surface coach que le mobile n'a pas,
   * et le builder reste web-only (#20). `buildAthleteRows` tolère chaque source manquante colonne
   * par colonne : les lignes existent, sans cycle.
   */
  const rows = buildAthleteRows({
    athletes: follows?.ongoing,
    plans: undefined,
    feedbackCounts: feedbackCounts.data?.byAthlete,
    conversations: conversations.data,
    invoices: invoices.data,
    today,
  });

  // `reminders` en fait partie bien qu'il n'alimente aucune ligne du tableau : c'est ce qui lui vaut
  // le bandeau d'erreur, le tirer-pour-rafraîchir et la reprise après panne, comme les autres.
  const sources = [athletes, feedbackCounts, invoices, conversations, reminders];
  const isPending = sources.some((source) => source.isPending);
  const hasFailedSource = sources.some((source) => source.isError);
  const isRefetching = sources.some((source) => source.isRefetching);
  // Ne rejoue QUE ce qui a échoué : réinterroger les sources saines gaspillerait des requêtes.
  const retry = () => {
    for (const source of sources) {
      if (source.isError) void source.refetch();
    }
  };

  // Le tirer-pour-rafraîchir, lui, rejoue TOUT : c'est le geste par lequel le coach demande
  // explicitement de l'à-jour, pas une reprise après panne.
  const refreshAll = () => {
    for (const source of sources) {
      void source.refetch();
    }
    void organizationInvitations.refetch();
  };

  return (
    <CmvScreen>
      <OfflineBanner />

      <ScrollView
        contentContainerClassName="gap-6 p-4"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={refreshAll}
            // Le spinner est natif : il ignore les className, d'où la valeur (issue des tokens).
            tintColor={cmvColors.accent.DEFAULT}
          />
        }
      >
        <CmvText className="font-cmv-display text-cmv-text-hi text-xl">
          {t("dashboard.welcome", { name: session?.user.name ?? "—" })}
        </CmvText>

        {/* En tête, comme sur le web : c'est la seule chose de l'écran qui attend une réponse. */}
        {(organizationInvitations.data ?? []).map((invitation) => (
          <OrganizationInvitationCard key={invitation.id} invitation={invitation} />
        ))}

        {isPending ? <ActivityIndicator /> : null}

        {/* Au-dessus des tuiles, jamais à leur place : celles qui ONT répondu restent lisibles,
            seules celles qui manquent affichent « — ». Une panne partielle n'efface pas l'écran. */}
        {hasFailedSource ? <CmvErrorState onRetry={retry} /> : null}

        <View className="gap-3">
          <CmvText className="text-cmv-text-mid text-xs uppercase">
            {t("dashboard.section.todo")}
          </CmvText>
          <View className="flex-row gap-3">
            <DashboardTile
              label={t("dashboard.tiles.feedback")}
              // Les NON-LUS, pas « À traiter » : la tuile dit ce qui attend une lecture (#202).
              count={feedbackCounts.data?.unread ?? null}
              hint={t("dashboard.tiles.feedbackHint")}
              tone="warning"
              onPress={() => router.push("/feedbacks")}
            />
            <DashboardTile
              label={t("dashboard.tiles.overdueInvoices")}
              count={countOverdueInvoices(invoices.data, today)}
              hint={t("dashboard.tiles.overdueInvoicesHint")}
              tone="error"
              onPress={() => openAsCoach("/invoices")}
            />
          </View>

          {/* `dueCount` et non `pendingCount` : les deux nombres s'EMBOÎTENT (un rappel dû est un
              rappel à traiter dont l'échéance est passée), les afficher tous deux montrerait deux
              fois les mêmes rappels. Le web n'expose que celui-ci pour la même raison (#52). */}
          <View className="flex-row gap-3">
            <DashboardTile
              label={t("dashboard.tiles.reminders")}
              count={reminders.data?.dueCount ?? null}
              hint={t("dashboard.tiles.remindersHint")}
              tone="warning"
              onPress={() => router.push("/reminders")}
            />
          </View>
        </View>

        <View className="gap-3">
          <CmvText className="text-cmv-text-mid text-xs uppercase">
            {t("dashboard.section.overview")}
          </CmvText>
          <View className="flex-row gap-3">
            <DashboardTile
              label={t("dashboard.tiles.athletes")}
              count={follows?.ongoing.length ?? null}
              hint={t("dashboard.tiles.athletesHint")}
            />
            {/* EXCLUT les factures en retard : les deux tuiles partitionnent l'impayé, personne
                n'est compté deux fois (cf. `countPendingInvoices`, tranché en #52). */}
            <DashboardTile
              label={t("dashboard.tiles.invoices")}
              count={countPendingInvoices(invoices.data, today)}
              hint={t("dashboard.tiles.invoicesHint")}
            />
          </View>
        </View>

        <InvitationSection />

        {/* `null` = liste d'athlètes indisponible : le bandeau d'erreur l'a déjà dit, on n'affiche
            pas une liste vide qui laisserait croire que le coach n'a aucun athlète. */}
        {rows == null ? null : (
          <View className="gap-3">
            <CmvText className="text-cmv-text-mid text-xs uppercase">
              {t("dashboard.section.athletes")}
            </CmvText>

            {rows.length === 0 ? (
              <CmvText className="text-cmv-text-lo text-sm">{t("athlete.empty")}</CmvText>
            ) : (
              rows.map((row) => <AthleteRowCard key={row.athleteId} row={row} />)
            )}
          </View>
        )}

        {follows == null ? null : (
          <EndedAthletesSection athletes={follows.ended} conversations={conversations.data} />
        )}
      </ScrollView>
    </CmvScreen>
  );
}
