import { type CoachFeedbackSummaryDto, FeedbackInboxSegment, replyBadge } from "@cmv/shared";
import { cmvColors } from "@cmv/tokens";
import { useQueryClient } from "@tanstack/react-query";
import { router } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import {
  ActivityIndicator,
  FlatList,
  Pressable,
  RefreshControl,
  ScrollView,
  View,
} from "react-native";
import { coachFeedbackKeys } from "@/feature/feedback/api";
import {
  useCoachFeedbackCounts,
  useCoachFeedbackInbox,
} from "@/feature/feedback/hook/useCoachFeedbacks";
import {
  CmvBadge,
  CmvErrorState,
  CmvPageLoadRow,
  CmvScreen,
  CmvText,
  CmvToggleChip,
} from "@/shared/component";
import { OfflineBanner } from "@/shared/component/OfflineBanner";
import { useAthleteLabel } from "@/shared/hook/useAthleteLabel";
import { useNextPage } from "@/shared/hook/useNextPage";
import { authClient } from "@/shared/lib/auth";
import { formatRelativeTime } from "@/shared/util/date.util";

/** « À traiter » d'abord, la file que le coach vient vider (#202) ; « Tous » au bout. */
const INBOX_SEGMENTS = [
  { value: FeedbackInboxSegment.TODO, labelKey: "feedback.coach.filter.todo" },
  { value: FeedbackInboxSegment.UNREAD, labelKey: "feedback.coach.filter.unread" },
  { value: FeedbackInboxSegment.ALL, labelKey: "feedback.coach.filter.all" },
] as const;

/** Le vide d'un segment : chacun dit ce qu'il trie, aucun ne dit « rien reçu » à tort. */
const EMPTY_SEGMENT = {
  [FeedbackInboxSegment.TODO]: {
    title: "feedback.coach.allDone.title",
    description: "feedback.coach.allDone.description",
  },
  [FeedbackInboxSegment.UNREAD]: {
    title: "feedback.coach.allRead.title",
    description: "feedback.coach.allRead.description",
  },
  [FeedbackInboxSegment.ALL]: {
    title: "feedback.coach.empty.title",
    description: "feedback.coach.empty.description",
  },
} as const;

type InboxQuery = Pick<
  ReturnType<typeof useCoachFeedbackInbox>,
  "data" | "isPending" | "isError" | "refetch"
>;

/**
 * Débriefs reçus par le coach (#33), servis par l'API par pages et par segment (#201, #202) — le
 * pendant de la boîte web, sans sa recherche (`useCoachFeedbackInbox`).
 *
 * « À traiter » par défaut : non lu, ou sans réponse d'aucun Coach. « Non lu » ne veut pas dire
 * « jamais ouvert » : `coachReadAt` — la lecture de CE Coach, propre à chacun sur un cycle partagé
 * (#610) — repasse à `null` quand l'athlète COMPLÈTE son débrief. Un débrief déjà traité peut donc
 * remonter dans la file — c'est voulu, sans quoi un ajout tardif resterait invisible.
 *
 * Des segments plutôt que les deux groupes d'avant (non lus, puis déjà lus) : la liste est
 * paginée, un groupe « déjà lus » au bout d'une page n'aurait plus été le bout de la boîte. Le
 * compteur suit « À traiter », compté par l'API sur toute la boîte.
 *
 * L'en-tête et ses segments restent hors de la liste : ils ne défilent pas avec elle.
 */
export function CoachFeedbacksScreen() {
  const { t } = useTranslation();
  const [segment, setSegment] = useState<FeedbackInboxSegment>(FeedbackInboxSegment.TODO);
  const inbox = useCoachFeedbackInbox(segment);
  const counts = useCoachFeedbackCounts();
  const nextPage = useNextPage(inbox, "last", segment);
  // Lu une fois pour toute la liste : chaque ligne s'y compare, pour reconnaître sa propre réponse.
  const viewerId = authClient.useSession().data?.user.id;
  const toProcess = counts.data?.toProcess ?? null;

  return (
    <CmvScreen>
      <OfflineBanner />

      <View className="px-4 pt-4">
        <CmvText className="font-cmv-display text-cmv-text-hi text-xl">
          {t("feedback.coach.title")}
        </CmvText>
        {/* Inconnu, le compte ne s'écrit pas : « 0 à traiter » sur une panne serait un mensonge. */}
        {toProcess == null ? null : (
          <CmvText className="text-cmv-text-mid text-sm">
            {t("feedback.coach.toProcessCount", { count: toProcess })}
          </CmvText>
        )}
      </View>

      <View className="pt-4">
        <ScrollView
          horizontal
          showsHorizontalScrollIndicator={false}
          accessibilityRole="radiogroup"
          accessibilityLabel={t("feedback.coach.filterLabel")}
          contentContainerClassName="gap-2 px-4"
        >
          {INBOX_SEGMENTS.map((option) => (
            <CmvToggleChip
              key={option.value}
              pressed={option.value === segment}
              onToggle={() => setSegment(option.value)}
              label={t(option.labelKey)}
            />
          ))}
        </ScrollView>
      </View>

      <FlatList
        data={inbox.data ?? []}
        keyExtractor={(feedback) => feedback.id}
        // `renderItem` lit l'auteur courant : `FlatList` est un `PureComponent`, l'état se déclare.
        extraData={viewerId}
        contentContainerClassName="gap-3 px-4 pb-4 pt-4"
        refreshControl={
          <RefreshControl
            // Le passage à un autre segment relit aussi, sous la liste précédente : ce n'est pas
            // un tirer-pour-rafraîchir, le spinner n'a pas à tourner.
            refreshing={inbox.isRefetching && !inbox.isPlaceholderData}
            onRefresh={() => {
              void inbox.refetch();
              void counts.refetch();
            }}
            // Le spinner est natif : il ignore les className, d'où la valeur (issue des tokens).
            tintColor={cmvColors.accent.DEFAULT}
          />
        }
        // La page suivante s'ajoute en QUEUE, sous ce que le coach lit : rien ne se décale.
        onEndReached={nextPage.loadMore}
        ListEmptyComponent={<InboxState inbox={inbox} segment={segment} />}
        ListFooterComponent={
          inbox.hasNextPage ? (
            <CmvPageLoadRow
              pages={nextPage}
              loadingLabel={t("feedback.coach.next.loading")}
              errorLabel={t("feedback.coach.next.error")}
            />
          ) : null
        }
        renderItem={({ item }) => <FeedbackRow feedback={item} viewerId={viewerId} />}
      />
    </CmvScreen>
  );
}

/**
 * Ce que la liste dit quand elle n'a pas de ligne : chargement, panne, ou le vide du segment.
 * « Aucun débrief » sur « À traiter » ferait croire au coach qu'il n'a rien reçu, quand il a tout
 * traité ; et sur une panne, ce serait un mensonge.
 */
function InboxState({
  inbox,
  segment,
}: Readonly<{ inbox: InboxQuery; segment: FeedbackInboxSegment }>) {
  const { t } = useTranslation();
  if (inbox.data == null && inbox.isError) return <CmvErrorState onRetry={() => inbox.refetch()} />;
  if (inbox.isPending) return <ActivityIndicator />;

  const empty = EMPTY_SEGMENT[segment];
  return (
    <View className="gap-2 rounded-lg border border-cmv-border border-dashed p-6">
      <CmvText className="text-cmv-text-hi">{t(empty.title)}</CmvText>
      <CmvText className="text-cmv-text-mid text-sm">{t(empty.description)}</CmvText>
    </View>
  );
}

// Une ligne mène au détail, qui porte le texte complet et les médias — le résumé n'en a que le
// compte. Un débrief déjà lu est atténué, pas masqué : sous « Tous », il reste consultable.
function FeedbackRow({
  feedback,
  viewerId,
}: Readonly<{ feedback: CoachFeedbackSummaryDto; viewerId: string | undefined }>) {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const athleteLabel = useAthleteLabel();
  const isRead = feedback.coachReadAt != null;
  // « Répondu par M » quand un autre Coach a répondu le premier (#610) : C n'y répond pas une
  // seconde fois sans le savoir.
  const reply = replyBadge(feedback, viewerId);

  return (
    <Pressable
      onPress={() => {
        // Le détail lit son résumé par l'id (#201) : la ligne le lui donne d'avance, il s'affiche
        // nommé sans attendre sa relecture.
        queryClient.setQueryData(coachFeedbackKeys.detail(feedback.id), feedback);
        router.push(`/feedbacks/${feedback.scheduledSessionId}`);
      }}
      className={`gap-1 rounded-lg border border-cmv-border p-4 ${isRead ? "bg-cmv-bg-1" : "bg-cmv-surface"}`}
    >
      <View className="flex-row items-center justify-between gap-2">
        <CmvText className={isRead ? "text-cmv-text-mid" : "text-cmv-text-hi"} numberOfLines={1}>
          {athleteLabel(feedback.athleteId, feedback.athleteName)}
        </CmvText>
        <CmvText className="text-cmv-text-lo text-xs">
          {formatRelativeTime(feedback.updatedAt)}
        </CmvText>
      </View>

      <CmvText className="text-cmv-text-mid text-xs" numberOfLines={1}>
        {feedback.sessionTitle}
      </CmvText>

      {reply == null ? null : (
        <View className="flex-row">
          <CmvBadge
            variant="success"
            label={
              reply.by == null
                ? t("feedback.coach.replied")
                : t("feedback.coach.repliedBy", { name: reply.by })
            }
          />
        </View>
      )}

      {/* Le texte est NULLABLE : un débrief peut n'être que des médias. On le dit plutôt que
          d'afficher une ligne vide. */}
      <CmvText className="text-cmv-text-lo text-sm" numberOfLines={2}>
        {feedback.content ?? t("feedback.coach.mediaOnly")}
      </CmvText>

      {feedback.mediaCount === 0 ? null : (
        <CmvText className="text-cmv-accent-on text-xs">
          {t("feedback.coach.mediaCount", { count: feedback.mediaCount })}
        </CmvText>
      )}
    </Pressable>
  );
}
