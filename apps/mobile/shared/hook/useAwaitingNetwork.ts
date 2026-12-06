import { onlineManager } from "@tanstack/react-query";
import { useSyncExternalStore } from "react";

/**
 * Vrai quand une mutation ATTEND LE RÉSEAU (#948) : lancée hors ligne, TanStack Query ne la fait
 * pas échouer, il la met en pause et la rejoue au retour du réseau. Sans rien qui le lise, le
 * bouton restait en chargement sans un mot — l'athlète ne savait ni que rien n'était parti, ni que
 * ça partirait.
 *
 * `isPaused` SEUL ne suffit pas : une mutation à `scope` (les notes vocales, #858) est aussi en
 * pause quand elle attend la précédente de sa file, réseau ou pas. Le réseau se lit donc à part, à
 * la source même de la pause — `onlineManager`, que `expo-network` nourrit (`shared/lib/query`).
 */
export function useAwaitingNetwork(isPaused: boolean): boolean {
  const isOnline = useSyncExternalStore(onlineManager.subscribe, () => onlineManager.isOnline());
  return isPaused && !isOnline;
}
