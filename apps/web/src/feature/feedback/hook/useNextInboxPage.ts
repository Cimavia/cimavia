import { shouldLoadOlderPage } from "@cmv/shared";
import { useCallback, useState } from "react";
import type { useFeedbackInbox } from "@/feature/feedback/hook/useFeedbacks";
import type { CmvPageLoad } from "@/shared/component";
import { useWhenInView } from "@/shared/hook/useWhenInView";

type InboxQuery = Pick<
  ReturnType<typeof useFeedbackInbox>,
  "data" | "fetchNextPage" | "hasNextPage" | "isFetching" | "isFetchingNextPage"
>;

/**
 * La descente dans la boîte (#201) : le coach qui arrive au pied de la liste fait charger la page
 * suivante. La page s'ajoute EN DESSOUS de ce qu'il lit : rien à retenir de sa position, à la
 * différence de la remontée du fil (`useOlderMessages`).
 *
 * Le repère est observé à neuf à chaque nouveau dernier débrief — une page trop courte pour le
 * repousser en redemande une — et à chaque fin de relecture : un sondage lancé pendant qu'une page
 * était en route l'annule sans erreur, et le repère resté à l'écran ne se manifesterait plus.
 *
 * L'échec est retenu ICI, pour la boîte qui l'a pris (`boxKey`) : un sondage réussi efface
 * l'erreur de TanStack sans charger la page — le coach resté au pied n'aurait plus ni bouton, ni
 * page. Seul « Réessayer » le lève, ou le passage à une autre boîte, qui repart de sa tête.
 */
export function useNextInboxPage(query: InboxQuery, boxKey: string): CmvPageLoad {
  const [failedBox, setFailedBox] = useState<string | null>(null);
  const failed = failedBox === boxKey;
  const { fetchNextPage, hasNextPage, isFetching, isFetchingNextPage } = query;
  const lastId = query.data?.at(-1)?.id ?? null;

  const load = useCallback(() => {
    setFailedBox(null);
    void fetchNextPage().then((result) => {
      if (result.isFetchNextPageError) setFailedBox(boxKey);
    });
  }, [fetchNextPage, boxKey]);

  const sentinelRef = useWhenInView(() => {
    if (shouldLoadOlderPage({ hasNextPage, isFetchingNextPage, isFetchNextPageError: failed })) {
      load();
    }
  }, `${boxKey}|${lastId}|${isFetching}`);

  return { sentinelRef, loading: isFetchingNextPage, failed, retry: load };
}
