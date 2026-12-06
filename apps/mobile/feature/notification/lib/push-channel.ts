import { PUSH_CHANNEL_ID } from "@cmv/shared";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";

/**
 * Le canal qu'expo-notifications ouvre de lui-même quand un push ne nomme aucun canal existant.
 * Son nom vient d'une ressource Android, « Miscellaneous », que la langue du compte ne traduit pas
 * (#891) ; et une fois créé, Expo ne le renomme plus.
 */
const EXPO_FALLBACK_CHANNEL_ID = "expo_notifications_fallback_notification_channel";

/**
 * Les poses en file, une à la fois : la langue du compte remplace celle de l'appareil juste après
 * la connexion, et deux appels natifs en vol peuvent revenir dans le désordre — le canal garderait
 * alors l'ancien nom.
 */
let queue: Promise<void> = Promise.resolve();

/**
 * Pose le canal Android des push sous un nom traduit, puis retire le canal de repli d'Expo
 * qu'une version précédente a pu laisser dans Réglages › Cimavia › Notifications (#891).
 *
 * Reposé à chaque changement de nom : Android renomme un canal existant, mais n'en touche plus ni
 * l'importance à la hausse, ni la vibration, ni la visibilité. Ce que porte la PREMIÈRE pose est
 * donc définitif — d'où les réglages repris du canal de repli, qu'il remplace. Un échec reste
 * muet, comme l'enregistrement de l'appareil : au pire, le push tombe dans le repli, comme avant.
 */
export function ensurePushChannel(name: string): Promise<void> {
  if (Platform.OS !== "android") return Promise.resolve();
  queue = queue.then(() => applyPushChannel(name));
  return queue;
}

async function applyPushChannel(name: string): Promise<void> {
  try {
    const existed = (await Notifications.getNotificationChannelAsync(PUSH_CHANNEL_ID)) != null;
    const fallback = await Notifications.getNotificationChannelAsync(EXPO_FALLBACK_CHANNEL_ID);
    await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
      name,
      ...settingsFrom(fallback),
    });
    if (fallback == null) return;
    // Retirer un canal efface les notifications qu'il affiche : un push pas encore lu
    // disparaîtrait. On attend qu'aucune ne puisse y vivre, quitte à retirer le repli plus tard.
    const presented = await Notifications.getPresentedNotificationsAsync();
    if (presented.some((notification) => mayLiveInFallback(notification, existed))) return;
    await Notifications.deleteNotificationChannelAsync(EXPO_FALLBACK_CHANNEL_ID);
  } catch {
    // Canal indisponible sur cet appareil : le push part quand même, sous le canal de repli.
  }
}

/**
 * Les réglages du nouveau canal : ceux que l'utilisateur a laissés sur le canal de repli, ou à
 * défaut ceux qu'Expo lui donne à la création — importance haute, vibration. Un athlète qui avait
 * coupé « Miscellaneous » ne se remet pas à recevoir des bannières ; un autre ne perd pas la
 * vibration, qu'un canal Android neuf n'a PAS par défaut.
 *
 * Pas de `sound`, comme `timer-alert.ts` : sur un canal, c'est un nom de fichier embarqué, et
 * l'omettre laisse le son système — celui du repli.
 */
function settingsFrom(fallback: Notifications.NotificationChannel | null) {
  if (fallback == null) {
    return { importance: Notifications.AndroidImportance.HIGH, enableVibrate: true };
  }
  return {
    importance: fallback.importance,
    enableVibrate: fallback.enableVibrate,
    // Sans choix de l'utilisateur, Android n'impose rien et Expo le lit `UNKNOWN` — qu'il réécrirait
    // en PUBLIC, montrant le message écran verrouillé malgré un réglage global qui le cache.
    ...(fallback.lockscreenVisibility === Notifications.AndroidNotificationVisibility.UNKNOWN
      ? {}
      : { lockscreenVisibility: fallback.lockscreenVisibility }),
    ...(fallback.vibrationPattern == null ? {} : { vibrationPattern: fallback.vibrationPattern }),
  };
}

/**
 * Une notification affichée PEUT-elle vivre dans le canal de repli ? Expo ne dit que le canal
 * qu'elle DEMANDAIT, pas celui où elle est tombée — d'où la prudence :
 * - aucun canal lisible, ou le repli : oui ;
 * - le nôtre, s'il n'existait pas avant cette pose : oui — demandé par l'API, il manquait encore,
 *   et le push est tombé dans le repli (reçu entre la mise à jour et ce lancement) ;
 * - tout autre canal (le nôtre déjà là, les minuteurs) : non. Sans ce tri, le moindre push lu
 *   plus tard dans notre canal suffisait à garder « Miscellaneous » indéfiniment.
 */
function mayLiveInFallback(
  notification: Notifications.Notification,
  ownChannelExisted: boolean,
): boolean {
  const trigger = notification.request.trigger as { channelId?: unknown } | null;
  const requested = typeof trigger?.channelId === "string" ? trigger.channelId : null;
  if (requested == null || requested === EXPO_FALLBACK_CHANNEL_ID) return true;
  return requested === PUSH_CHANNEL_ID && !ownChannelExisted;
}
