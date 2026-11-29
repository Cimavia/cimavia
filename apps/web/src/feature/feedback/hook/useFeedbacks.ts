import type {
  CoachFeedbackCountsDto,
  CoachFeedbackSummaryDto,
  SessionFeedbackDto,
} from "@cmv/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { coachFeedbackApi, coachFeedbackKeys } from "@/feature/feedback/api";
import { useMutationToast } from "@/shared/hook/useMutationToast";
import { keepFeedbackUrls } from "@/shared/lib/signed-url";

const FEEDBACKS_POLL_MS = 30_000;

/**
 * `poll: false` pour les écrans qui n'affichent qu'un COMPTEUR tiré de cette liste (le tableau de
 * bord). Le sondage existe pour l'écran des débriefs, où le coach attend un retour en direct ; le
 * garder ailleurs ferait tourner une requête toutes les 30 s sur la page d'accueil, en permanence,
 * pour un chiffre que personne ne regarde changer.
 *
 * Ce qui reste actif dans les deux cas : `refetchOnWindowFocus` (défaut TanStack sur le web) — le
 * chiffre est donc à jour dès qu'on revient sur l'onglet, ce qui est le vrai moment où on le lit.
 */
export function useFeedbacks({ poll = true }: { poll?: boolean } = {}) {
  return useQuery<CoachFeedbackSummaryDto[]>({
    queryKey: coachFeedbackKeys.list(),
    queryFn: coachFeedbackApi.list,
    refetchInterval: poll ? FEEDBACKS_POLL_MS : false,
  });
}

/**
 * Les comptes de la boîte (#201) : ce qui reste à traiter, les non-lus, et le détail par athlète
 * du tableau de suivi. La boîte est paginée, la liste chargée ne les donne plus.
 *
 * `poll: false` pour le tableau de bord, comme `useFeedbacks` et pour la même raison. Même clé
 * de cache dans les deux cas : marquer un débrief lu les périme partout (`coachFeedbackKeys.all`).
 */
export function useFeedbackCounts({ poll = true }: { poll?: boolean } = {}) {
  return useQuery<CoachFeedbackCountsDto>({
    queryKey: coachFeedbackKeys.counts(),
    queryFn: coachFeedbackApi.counts,
    refetchInterval: poll ? FEEDBACKS_POLL_MS : false,
  });
}

export function useSessionFeedback(sessionId: string) {
  return useQuery<SessionFeedbackDto | null>({
    queryKey: coachFeedbackKeys.bySession(sessionId),
    queryFn: () => coachFeedbackApi.getBySession(sessionId),
    // Le débrief se recharge au retour sur l'onglet et au marquage lu : garder les URLs ouvrables.
    structuralSharing: keepFeedbackUrls,
  });
}

export function useMarkFeedbackRead() {
  const queryClient = useQueryClient();
  const toast = useMutationToast();

  return useMutation({
    mutationFn: (id: string) => coachFeedbackApi.markRead(id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: coachFeedbackKeys.all });
    },
    onError: toast.onError,
  });
}
