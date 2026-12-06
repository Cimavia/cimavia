import { type MutationKey, useIsMutating } from "@tanstack/react-query";

/**
 * Vrai quand une mutation de cette clé est en pause DANS LE CACHE — hors ligne, ou derrière une
 * autre de son `scope` (#948).
 *
 * Le `isPaused` de `useMutation` ne suffit pas : il ne parle que de la mutation que CET observateur
 * a lancée. Un écran quitté puis rouvert en monte un neuf, qui ne sait rien de l'envoi resté en
 * pause — il partira pourtant au retour du réseau. La ligne qui le disait disparaissait, et
 * l'athlète renvoyait le message, reçu deux fois par son coach. Le cache, lui, survit à l'écran.
 */
export function usePausedMutation(mutationKey: MutationKey): boolean {
  return useIsMutating({ mutationKey, predicate: (mutation) => mutation.state.isPaused }) > 0;
}
