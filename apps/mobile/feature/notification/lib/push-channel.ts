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
 * Reposé à chaque changement de nom : Android renomme un canal existant, et n'en relève jamais
 * l'importance. Pas de `sound`, comme `timer-alert.ts` : sur un canal, c'est un nom de fichier
 * embarqué, et l'omettre laisse le son système. Un échec reste muet, comme l'enregistrement de
 * l'appareil — au pire, le push tombe dans le canal de repli, comme avant.
 */
export function ensurePushChannel(name: string): Promise<void> {
  if (Platform.OS !== "android") return Promise.resolve();
  queue = queue.then(() => applyPushChannel(name));
  return queue;
}

async function applyPushChannel(name: string): Promise<void> {
  try {
    const fallback = await Notifications.getNotificationChannelAsync(EXPO_FALLBACK_CHANNEL_ID);
    await Notifications.setNotificationChannelAsync(PUSH_CHANNEL_ID, {
      name,
      // Le choix fait sur le canal de repli le suit : un athlète qui l'avait coupé ne doit pas
      // se remettre à recevoir des bannières. Sans lui, HIGH — l'importance du repli d'Expo, pour
      // qu'un push s'affiche comme avant la bascule.
      importance: fallback?.importance ?? Notifications.AndroidImportance.HIGH,
    });
    if (fallback == null) return;
    // Retirer un canal efface les notifications qu'il affiche : un push arrivé entre la mise à jour
    // et ce lancement disparaîtrait sans avoir été lu. On attend donc un tiroir vide, quitte à ne
    // retirer le repli qu'à un prochain lancement.
    if ((await Notifications.getPresentedNotificationsAsync()).length > 0) return;
    await Notifications.deleteNotificationChannelAsync(EXPO_FALLBACK_CHANNEL_ID);
  } catch {
    // Canal indisponible sur cet appareil : le push part quand même, sous le canal de repli.
  }
}
