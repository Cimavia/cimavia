import { feedbackSaveMutation, type SessionFeedbackDto } from "@cmv/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { athleteFeedbackApi, myFeedbackKeys } from "@/feature/feedback/api";
import { usePausedMutation } from "@/shared/hook/usePausedMutation";
import { keepFeedbackUrls } from "@/shared/lib/signed-url";

export function useSessionFeedback(sessionId: string) {
  return useQuery<SessionFeedbackDto | null>({
    queryKey: myFeedbackKeys.detail(sessionId),
    queryFn: () => athleteFeedbackApi.get(sessionId),
    // Même raison que côté coach : un rechargement ne doit pas relancer les lecteurs.
    structuralSharing: keepFeedbackUrls,
  });
}

/**
 * Écrit le débrief. Ce que l'écriture fait au cache — séance, cycle, liste coach, refus — est
 * commun aux deux clients : voir `feedbackSaveMutation`. Le refus y pèse plus qu'au web : la séance
 * en cache est persistée ici, et tenue pour fraîche cinq minutes.
 *
 * `isPaused` dit qu'un enregistrement de la séance attend, lu dans le cache : il survit à l'écran
 * quitté puis rouvert (`usePausedMutation`, #948).
 */
export function useUpsertFeedback(
  sessionId: string,
  onSaved?: Parameters<typeof feedbackSaveMutation>[3],
) {
  const mutationKey = ["feedback-save", sessionId];
  const isPaused = usePausedMutation(mutationKey);
  const mutation = useMutation({
    ...feedbackSaveMutation(useQueryClient(), athleteFeedbackApi, sessionId, onSaved),
    mutationKey,
    // L'un après l'autre : rejoués ensemble au retour du réseau, deux enregistrements faits hors
    // ligne pouvaient finir dans le désordre, et l'ancien texte écraser le nouveau (#948).
    scope: { id: `feedback-save:${sessionId}` },
  });
  return { ...mutation, isPaused };
}
