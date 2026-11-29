import {
  type CoachFeedbackCountsDto,
  type CoachFeedbackSummaryDto,
  type FeedbackInboxSegment,
  inboxOfPages,
  type SessionFeedbackDto,
} from "@cmv/shared";
import {
  keepPreviousData,
  useInfiniteQuery,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { coachFeedbackApi, coachFeedbackKeys } from "@/feature/feedback/api";
import { keepFeedbackUrls } from "@/shared/lib/signed-url";

/**
 * La boîte des débriefs du coach, par pages (#201) : la plus récemment touchée d'abord, les
 * suivantes à la demande (`onEndReached`). `data` est la boîte à plat, chaque débrief une fois
 * (`inboxOfPages`). Le segment fait partie de la clé : chacun est sa propre boîte, servie par l'API,
 * et `keepPreviousData` garde la liste à l'écran le temps que la suivante arrive.
 *
 * Pas de recherche sur mobile : le coach y vide sa file, il ne cherche pas quelqu'un — c'est le
 * geste du poste de travail. Pas de sondage non plus : le rafraîchissement vient du retour au
 * premier plan (`focusManager`) et du tirer-pour-rafraîchir, pas d'un intervalle qui viderait la
 * batterie.
 */
export function useCoachFeedbackInbox(segment: FeedbackInboxSegment) {
  const filter = { segment, q: "" };
  return useInfiniteQuery({
    queryKey: coachFeedbackKeys.inbox(filter),
    queryFn: ({ pageParam }) => coachFeedbackApi.page(filter, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    select: inboxOfPages,
    placeholderData: keepPreviousData,
  });
}

/**
 * UN débrief par son id (#201) : le résumé que le détail affiche — nom de l'athlète, état lu. La
 * boîte est paginée, celui qu'une notification désigne n'y est pas forcément chargé. `null` →
 * rien ne part, le temps que le détail donne l'id.
 */
export function useCoachFeedback(feedbackId: string | null) {
  return useQuery<CoachFeedbackSummaryDto>({
    queryKey: coachFeedbackKeys.detail(feedbackId ?? ""),
    queryFn: () => coachFeedbackApi.get(feedbackId as string),
    enabled: feedbackId != null,
  });
}

/**
 * Les comptes de la boîte (#201), pour la tuile et les lignes du tableau de bord : la boîte est
 * paginée, la page chargée ne les donne plus. Pas de sondage, pour la raison de la boîte.
 */
export function useCoachFeedbackCounts() {
  return useQuery<CoachFeedbackCountsDto>({
    queryKey: coachFeedbackKeys.counts(),
    queryFn: coachFeedbackApi.counts,
  });
}

/**
 * Le débrief d'une séance, vu par le coach : texte ET médias, que le résumé de la liste ne porte
 * pas (il n'en donne que le compte).
 */
export function useCoachFeedbackDetail(sessionId: string) {
  return useQuery<SessionFeedbackDto | null>({
    queryKey: coachFeedbackKeys.bySession(sessionId),
    queryFn: () => coachFeedbackApi.getBySession(sessionId),
    // Le débrief se recharge au premier plan et à chaque réponse : garder les URLs ouvrables.
    structuralSharing: keepFeedbackUrls,
  });
}

/**
 * Pose `coachReadAt`. Idempotent côté API — rouvrir ne redate pas la lecture.
 *
 * Invalide la racine entière : la boîte, ses comptes, le résumé du détail ET la tuile « Débriefs à
 * relire » du tableau de bord en dépendent, et ils doivent tomber ensemble.
 */
export function useMarkFeedbackRead() {
  const queryClient = useQueryClient();

  return useMutation({
    mutationFn: (feedbackId: string) => coachFeedbackApi.markRead(feedbackId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: coachFeedbackKeys.all });
    },
  });
}
