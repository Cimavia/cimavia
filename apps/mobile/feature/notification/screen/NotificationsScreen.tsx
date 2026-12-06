import {
  NOTIFICATION_LABEL_KEY,
  type NotificationCategoryType,
  type NotificationDto,
  notificationFilterChoices,
  notificationSubject,
  parseReminderFeedId,
} from "@cmv/shared";
import { cmvColors } from "@cmv/tokens";
import { useQueryClient } from "@tanstack/react-query";
import { useFocusEffect } from "expo-router";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { ActivityIndicator, Pressable, RefreshControl, ScrollView, View } from "react-native";
import { notificationKeys } from "@/feature/notification/api";
import { NotificationCategoryFilter } from "@/feature/notification/component/NotificationCategoryFilter";
import {
  useMarkAllNotificationsRead,
  useMarkNotificationRead,
  useNotifications,
} from "@/feature/notification/hook/useNotifications";
import { openDestination, routeForNotification } from "@/feature/notification/util/route.util";
import { MarkReminderDoneButton } from "@/feature/reminder/component/MarkReminderDoneButton";
import { SnoozeReminderButton } from "@/feature/reminder/component/SnoozeReminderButton";
import { CmvErrorState, CmvScreen, CmvText } from "@/shared/component";
import { OfflineBanner } from "@/shared/component/OfflineBanner";
import { useCapabilities } from "@/shared/hook/useCapabilities";
import { useActingCapability, useCapabilitySwitch } from "@/shared/hook/useExercisedCapability";
import { formatFullDay, formatRelativeTime } from "@/shared/util/date.util";

/**
 * Centre de notifications (#50) : la trace de ce qui a été poussé en push. Le push est éphémère —
 * téléphone éteint, permission refusée, notification balayée — cet écran est ce qui reste.
 */
export function NotificationsScreen() {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  // Les destinations dépendent du titre sous lequel on ouvre la notification (#344) : celui de son
  // type, que le compte doit posséder ; le titre exercé ne départage que ce que le type laisse ouvert.
  const capabilities = useCapabilities();
  const acting = useActingCapability();
  const capabilitySwitch = useCapabilitySwitch();
  // Le filtre du centre (#694), `null` = « Toutes ».
  const [category, setCategory] = useState<NotificationCategoryType | null>(null);
  const {
    data: notifications,
    isPending,
    isError,
    isRefetching,
    refetch,
  } = useNotifications(category);
  const markRead = useMarkNotificationRead();
  const markAllRead = useMarkAllNotificationsRead();

  /**
   * À chaque passage au premier plan : retour à « Toutes », puis relecture. C'est l'écran où l'on
   * vient justement voir ce qui est arrivé pendant qu'on regardait ailleurs — le cache persisté ne
   * suffit pas.
   *
   * Le filtre n'est PAS mémorisé (#694), comme sur le web : le badge d'onglet compte toutes les
   * catégories, un filtre retenu y opposerait une liste vide. Il faut le remettre à zéro ici parce
   * que l'onglet reste monté d'une visite à l'autre, son état aussi.
   *
   * Chaque catégorie a son entrée de cache, fraîche cinq minutes : toutes sont donc PÉRIMÉES ici,
   * sans être relues, pour qu'une pastille reprise pendant la visite relise sa liste. Une
   * fraîcheur nulle aurait fait le même travail, mais aussi relu la liste à chaque retour de l'app
   * au premier plan, onglet monté et pas regardé.
   *
   * Puis « Toutes » seule est relue — par invalidation et non `refetch`, qui viserait la catégorie
   * AVANT la remise à zéro : déjà affichée, elle repart tout de suite ; sinon, le rendu suivant la
   * lit, périmée. Une seule requête dans les deux cas.
   */
  useFocusEffect(
    useCallback(() => {
      setCategory(null);
      void queryClient.invalidateQueries({
        queryKey: notificationKeys.lists(),
        refetchType: "none",
      });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.list(null) });
    }, [queryClient]),
  );

  const hasNotifications = notifications != null && notifications.length > 0;
  const hasUnread = (notifications ?? []).some((notification) => notification.readAt == null);

  /**
   * Marquer lue AU TOUCHER, pas à l'ouverture de l'écran : vider le badge parce qu'on a jeté un
   * œil ferait disparaître le signal avant qu'il ait servi.
   *
   * Puis on **invalide tout le cache** avant de naviguer. Une notification ne dit pas seulement
   * « va là » : elle dit « l'état serveur a changé », donc ce qui est déjà en cache est périmé.
   * Le cache mobile est PERSISTÉ et frais 5 min : sans cette invalidation, on atterrirait sur un
   * planning ou un fil affichant précisément la version d'avant l'événement qu'on vient
   * d'annoncer.
   *
   * Le sélecteur de titre bascule AVANT la navigation, sur un compte qui cumule : une facture émise
   * se lit en athlète, et Factures montrerait sinon celles du coach (#344).
   */
  function onSelect(notification: NotificationDto) {
    if (notification.readAt == null) markRead.mutate(notification.id);
    void queryClient.invalidateQueries();
    openDestination(routeForNotification(notification, capabilities, acting), capabilitySwitch);
  }

  return (
    <CmvScreen>
      <OfflineBanner />

      <View className="flex-row items-center justify-between gap-2 px-4 pt-4">
        <CmvText className="font-cmv-display text-cmv-text-hi text-xl">
          {t("notification.title")}
        </CmvText>
        {hasUnread ? (
          <Pressable
            onPress={() => markAllRead.mutate(category)}
            hitSlop={8}
            accessibilityRole="button"
          >
            <CmvText className="text-cmv-accent-on text-sm">
              {t("notification.markAllRead")}
            </CmvText>
          </Pressable>
        ) : null}
      </View>

      <NotificationCategoryFilter
        choices={notificationFilterChoices(capabilities)}
        category={category}
        onChange={setCategory}
      />

      <ScrollView
        contentContainerClassName="gap-3 px-4 pb-4 pt-4"
        refreshControl={
          <RefreshControl
            refreshing={isRefetching}
            onRefresh={() => refetch()}
            // Le spinner est natif : il ignore les className, d'où la valeur (issue des tokens).
            tintColor={cmvColors.accent.DEFAULT}
          />
        }
      >
        {isPending ? <ActivityIndicator /> : null}

        {isError && notifications == null ? <CmvErrorState onRetry={() => refetch()} /> : null}

        {!isPending && !isError && !hasNotifications ? (
          <View className="gap-2 rounded-lg border border-cmv-border border-dashed p-6">
            <CmvText className="text-cmv-text-hi">{t("notification.empty.title")}</CmvText>
            {/* Le vide d'un filtre n'est pas le vide du centre : il ne promet pas ce qui arrivera. */}
            <CmvText className="text-cmv-text-mid text-sm">
              {t(
                category == null ? "notification.empty.description" : "notification.empty.category",
              )}
            </CmvText>
          </View>
        ) : null}

        {(notifications ?? []).map((notification) => (
          <NotificationCard key={notification.id} notification={notification} onSelect={onSelect} />
        ))}
      </ScrollView>
    </CmvScreen>
  );
}

type NotificationCardProps = {
  notification: NotificationDto;
  onSelect: (notification: NotificationDto) => void;
};

function NotificationCard({ notification, onSelect }: Readonly<NotificationCardProps>) {
  const { t } = useTranslation();
  const isUnread = notification.readAt == null;

  // Le libellé est rendu ICI, pas stocké : c'est ce qui permettra à une notification déjà reçue
  // de s'afficher en anglais le jour où en.json arrive. `actorName` peut manquer (utilisateur
  // introuvable à l'émission) — on nomme alors personne plutôt que d'afficher un trou.
  // Le sujet passe par `notificationSubject` : il peut être une VALEUR (note du coach, titre de
  // cycle), une CLÉ à traduire (motif d'un rappel auto-généré, #47) ou une DATE à mettre en forme
  // (journée réordonnée, #148). La précédence vit dans @cmv/shared pour que les deux clients ne la
  // réécrivent pas chacun de son côté.
  const label = t(NOTIFICATION_LABEL_KEY[notification.type], {
    actor: notification.actorName ?? t("notification.someone"),
    subject: notificationSubject(notification, t, formatFullDay) ?? "—",
  });

  /**
   * Un rappel dû (#51) porte un id d'ENTRÉE préfixé, pas un id de table : c'est le seul type qui se
   * marque fait ou se repousse d'ici (#136), comme dans la cloche web. `null` = notification
   * persistée ordinaire, aucun geste à offrir.
   */
  const reminderId = parseReminderFeedId(notification.id);

  /**
   * La carte est une `View`, et seul le texte est touchable : les gestes du rappel vivent DESSOUS,
   * hors de la zone qui ouvre la destination — sinon un doigt posé entre deux boutons naviguerait
   * au lieu de ne rien faire. La bordure reste sur la carte entière.
   */
  return (
    <View
      className={
        isUnread
          ? "gap-3 rounded-lg border border-cmv-accent-line bg-cmv-bg-1 p-4"
          : "gap-3 rounded-lg border border-cmv-border bg-cmv-bg-1 p-4"
      }
    >
      <Pressable
        onPress={() => onSelect(notification)}
        accessibilityRole="button"
        className="flex-row gap-3"
      >
        {/* La pastille marque le non-lu ; l'espace reste pris pour que les cartes s'alignent. */}
        <View
          className={
            isUnread
              ? "mt-1.5 size-2 rounded-full bg-cmv-accent"
              : "mt-1.5 size-2 rounded-full bg-transparent"
          }
        />
        <View className="flex-1 gap-1">
          <CmvText className="text-cmv-text-hi">{label}</CmvText>
          <CmvText className="text-cmv-text-lo text-xs">
            {formatRelativeTime(notification.createdAt)}
          </CmvText>
        </View>
      </Pressable>

      {/* L'écran reste en place : l'entrée disparaît d'elle-même à la relecture du centre, que la
          mutation invalide, le rappel n'étant plus dû. */}
      {reminderId == null ? null : (
        <View className="flex-row flex-wrap items-center gap-2 pl-5">
          <MarkReminderDoneButton reminderId={reminderId} />
          <SnoozeReminderButton reminderId={reminderId} />
        </View>
      )}
    </View>
  );
}
