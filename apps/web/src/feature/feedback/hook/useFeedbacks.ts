import {
  type CoachFeedbackCountsDto,
  type CoachFeedbackSummaryDto,
  type FeedbackInboxFilter,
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
import { useMutationToast } from "@/shared/hook/useMutationToast";
import { keepFeedbackUrls } from "@/shared/lib/signed-url";

const FEEDBACKS_POLL_MS = 30_000;

/**
 * La boîte des débriefs, par pages (#201) : la plus récemment touchée d'abord, les suivantes à la
 * demande (`fetchNextPage`, quand le coach descend). `data` est la boîte à plat, chaque débrief une
 * fois (`inboxOfPages`).
 *
 * Le segment et la recherche font partie de la clé : chacun est sa propre boîte, servie par l'API.
 * `keepPreviousData` garde la liste affichée pendant que la suivante arrive — passer de « À
 * traiter » à « Tous » ne la fait pas clignoter en « chargement ».
 *
 * Le sondage relit les pages chargées, une à une, et elles seules : le coach attend un retour en
 * direct ; `refetchOnWindowFocus` (défaut TanStack) le complète.
 */
export function useFeedbackInbox(filter: FeedbackInboxFilter) {
  return useInfiniteQuery({
    queryKey: coachFeedbackKeys.inbox(filter),
    queryFn: ({ pageParam }) => coachFeedbackApi.page(filter, pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage) => lastPage.nextCursor,
    select: inboxOfPages,
    placeholderData: keepPreviousData,
    refetchInterval: FEEDBACKS_POLL_MS,
  });
}

/**
 * UN débrief, par son id (#201) : le volet ouvert. La boîte est paginée, celui qu'un lien désigne
 * n'y est pas forcément chargé — ni dans le segment affiché. L'écran le confronte à la ligne de la
 * boîte quand elle y est (`openedFeedback`) : elle seule est sondée.
 */
export function useFeedback(id: string | null) {
  return useQuery<CoachFeedbackSummaryDto>({
    queryKey: coachFeedbackKeys.detail(id ?? ""),
    queryFn: () => coachFeedbackApi.get(id as string),
    enabled: id != null,
  });
}

/**
 * Les comptes de la boîte (#201) : ce qui reste à traiter, les non-lus, et le détail par athlète
 * du tableau de suivi. La boîte est paginée, la liste chargée ne les donne plus.
 *
 * `poll: false` pour le tableau de bord, qui n'en tire que des chiffres : la page d'accueil reste
 * ouverte longtemps, et une requête toutes les 30 s pour un chiffre que personne ne regarde changer
 * serait de trop. `refetchOnWindowFocus` le rafraîchit au moment où on le lit vraiment. Même clé
 * dans les deux cas : marquer un débrief lu les périme partout (`coachFeedbackKeys.all`).
 */
export function useFeedbackCounts({ poll = true }: { poll?: boolean } = {}) {
  return useQuery<CoachFeedbackCountsDto>({
    queryKey: coachFeedbackKeys.counts(),
    queryFn: coachFeedbackApi.counts,
    refetchInterval: poll ? FEEDBACKS_POLL_MS : false,
  });
}

/**
 * Le débrief d'une séance, en entier. `null` → rien ne part : la boîte ne le demande que pour
 * résoudre un lien « à propos de… », qui désigne la séance et non le débrief.
 */
export function useSessionFeedback(sessionId: string | null) {
  return useQuery<SessionFeedbackDto | null>({
    queryKey: coachFeedbackKeys.bySession(sessionId ?? ""),
    queryFn: () => coachFeedbackApi.getBySession(sessionId as string),
    enabled: sessionId != null,
    // Le débrief se recharge au retour sur l'onglet et au marquage lu : garder les URLs ouvrables.
    structuralSharing: keepFeedbackUrls,
  });
}

/**
 * Marque lu. Le résumé rendu par l'API se pose aussitôt sous la clé du volet, puis toute la racine
 * se périme : la boîte, ses comptes et la tuile du tableau de bord en dépendent.
 */
export function useMarkFeedbackRead() {
  const queryClient = useQueryClient();
  const toast = useMutationToast();

  return useMutation({
    mutationFn: (id: string) => coachFeedbackApi.markRead(id),
    onSuccess: (summary) => {
      queryClient.setQueryData(coachFeedbackKeys.detail(summary.id), summary);
      void queryClient.invalidateQueries({ queryKey: coachFeedbackKeys.all });
    },
    onError: toast.onError,
  });
}
