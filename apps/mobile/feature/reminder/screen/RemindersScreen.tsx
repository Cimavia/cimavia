import { type ReminderDto, ReminderStatus } from "@cmv/shared";
import { cmvColors } from "@cmv/tokens";
import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, FlatList, Pressable, RefreshControl, View } from "react-native";
import { reminderKeys } from "@/feature/reminder/api";
import { ReminderCard } from "@/feature/reminder/component/ReminderCard";
import {
  usePendingReminders,
  useReminderHistory,
  useReminderSummary,
  useUpdateReminderStatus,
} from "@/feature/reminder/hook/useReminders";
import { CmvErrorState, CmvPageLoadRow, CmvScreen, CmvText } from "@/shared/component";
import { OfflineBanner } from "@/shared/component/OfflineBanner";
import { useNextPage } from "@/shared/hook/useNextPage";

// Valeurs attendues derrière les clés i18n assemblées de ce fichier — lues par
// `pnpm check:i18n`, qui vérifie qu'elles existent toutes au catalogue.
// i18n-values reminder.segment: SEGMENTS
// i18n-values reminder.segmentName: SEGMENTS
// i18n-values reminder.empty: SEGMENTS

// Deux vues, deux lectures (#106) : à traiter (l'ordre de travail, imposé par l'API, borné) et
// traités (l'historique, par pages). Un rappel abandonné n'est pas supprimé — il reste une
// information.
const SEGMENTS = ["PENDING", "HANDLED"] as const;
type Segment = (typeof SEGMENTS)[number];

/**
 * « Mes rappels » sur mobile (#46) — outil PRIVÉ du coach.
 *
 * L'écran n'est pas un onglet : il vit sous `app/reminders/`, atteint depuis la tuile du tableau de
 * bord, comme `/feedbacks` (#33). La garde de capacité est dans le `_layout`, JAMAIS ici — les
 * hooks React s'exécutent avant tout `return`, une garde en tête d'écran laisserait donc partir
 * `GET /reminders/pending`, qui répond 403 à un athlète (tranché en #20).
 *
 * Chaque segment est sa propre lecture depuis #106, et l'historique ne part qu'à son ouverture,
 * puis descend par pages (`onEndReached`). Les totaux des segments viennent du résumé, compté par
 * l'API : tirés des lignes chargées, ils diraient « Traités (50) » quand il y en a 130.
 *
 * La lecture n'est pas réécrite : `createReminderApi` et les clés de cache viennent de
 * `@cmv/shared`, la pastille d'état et le libellé de cible aussi. Seul le rendu est propre au
 * mobile. L'en-tête et ses segments restent hors de la liste : ils ne défilent pas avec elle.
 */
export function RemindersScreen() {
  const { t } = useTranslation();
  const [segment, setSegment] = useState<Segment>("PENDING");
  const pending = usePendingReminders();
  const history = useReminderHistory(segment === "HANDLED");
  const summary = useReminderSummary();
  const nextPage = useNextPage(history, "last");
  const updateStatus = useUpdateReminderStatus();

  const shown = segment === "PENDING" ? pending : history;
  const totals = summary.data;
  // Une invalidation de la racine, et non deux `refetch` : elle ne relit que les lectures ACTIVES
  // — l'historique fermé n'est pas demandé, là où `refetch` passerait outre `enabled`. Et elle reste
  // la même d'un segment à l'autre : changer de segment ne relance pas le retour au premier plan.
  const queryClient = useQueryClient();
  const refresh = useCallback(() => {
    void queryClient.invalidateQueries({ queryKey: reminderKeys.all });
  }, [queryClient]);

  // Refetch au retour au premier plan — notamment à l'arrivée depuis une notification de rappel
  // dû : sans ça, le cache persisté afficherait l'état d'avant l'événement annoncé.
  useFocusEffect(refresh);

  return (
    <CmvScreen>
      <OfflineBanner />

      <View className="gap-3 px-4 pt-4">
        <CmvText className="font-cmv-display text-cmv-text-hi text-xl">
          {t("reminder.title")}
        </CmvText>

        <View className="flex-row gap-2" accessibilityRole="tablist">
          {SEGMENTS.map((value) => (
            <Pressable
              key={value}
              onPress={() => setSegment(value)}
              accessibilityRole="tab"
              aria-selected={segment === value}
              className={`rounded-lg border px-3 py-2 ${
                segment === value
                  ? "border-cmv-accent-line bg-cmv-accent-soft"
                  : "border-cmv-border bg-cmv-bg-1"
              }`}
            >
              <CmvText
                className={`text-sm ${segment === value ? "text-cmv-accent-on" : "text-cmv-text-mid"}`}
              >
                {/* Inconnu, le total ne s'écrit pas : « Traités (0) » sur une panne mentirait. */}
                {totals == null
                  ? t(`reminder.segmentName.${value}`)
                  : t(`reminder.segment.${value}`, {
                      count: value === "PENDING" ? totals.pendingCount : totals.handledCount,
                    })}
              </CmvText>
            </Pressable>
          ))}
        </View>
      </View>

      <FlatList
        data={shown.data ?? []}
        keyExtractor={(reminder) => reminder.id}
        // `renderItem` lit l'envoi en cours : `FlatList` est un `PureComponent`, l'état se déclare.
        extraData={updateStatus.isPending}
        contentContainerClassName="gap-3 px-4 pb-4 pt-4"
        refreshControl={
          <RefreshControl
            // Une page de plus en route n'est pas un tirer-pour-rafraîchir : le spinner se tait.
            refreshing={shown.isRefetching && !history.isFetchingNextPage}
            onRefresh={refresh}
            // Le spinner est natif : il ignore les className, d'où la valeur (issue des tokens).
            tintColor={cmvColors.accent.DEFAULT}
          />
        }
        // La page suivante s'ajoute en QUEUE, sous ce que le coach lit : rien ne se décale.
        onEndReached={segment === "HANDLED" ? nextPage.loadMore : undefined}
        ListEmptyComponent={<SegmentState segment={segment} query={shown} onRetry={refresh} />}
        ListFooterComponent={
          segment === "HANDLED" && history.hasNextPage ? (
            <CmvPageLoadRow
              pages={nextPage}
              loadingLabel={t("reminder.history.next.loading")}
              errorLabel={t("reminder.history.next.error")}
            />
          ) : null
        }
        renderItem={({ item }) => (
          <ReminderCard
            reminder={item}
            busy={updateStatus.isPending}
            onMarkDone={() => updateStatus.mutate({ id: item.id, status: ReminderStatus.DONE })}
            onDismiss={() => updateStatus.mutate({ id: item.id, status: ReminderStatus.DISMISSED })}
            onReopen={() => updateStatus.mutate({ id: item.id, status: ReminderStatus.PENDING })}
          />
        )}
      />
    </CmvScreen>
  );
}

type SegmentQuery = {
  data: readonly ReminderDto[] | undefined;
  isPending: boolean;
  isError: boolean;
};

/**
 * Ce que la liste dit quand elle n'a pas de ligne : chargement, panne, ou le vide du segment.
 * Erreur, vide et chargement sont trois états distincts : « aucun rappel » sur une panne réseau
 * serait un mensonge. La panne d'un segment n'éteint pas l'autre : chacun a sa lecture.
 */
function SegmentState({
  segment,
  query,
  onRetry,
}: Readonly<{ segment: Segment; query: SegmentQuery; onRetry: () => void }>) {
  const { t } = useTranslation();
  if (query.isPending) return <ActivityIndicator />;
  if (query.isError && query.data == null) return <CmvErrorState onRetry={onRetry} />;
  return (
    <View className="gap-2 rounded-lg border border-cmv-border border-dashed p-6">
      <CmvText className="text-cmv-text-hi">{t(`reminder.empty.${segment}.title`)}</CmvText>
      <CmvText className="text-cmv-text-mid text-sm">
        {t(`reminder.empty.${segment}.description`)}
      </CmvText>
    </View>
  );
}
