import { shouldLoadOlderPage } from "@cmv/shared";
import { useCallback, useState } from "react";
import type { CmvPageLoad } from "@/shared/component";
import { useWhenInView } from "@/shared/hook/useWhenInView";

/** Ce qu'une boîte par pages expose de sa requête infinie, en ce qu'en lit sa descente. */
export type BoxQuery = {
  data: readonly { id: string }[] | undefined;
  fetchNextPage: () => Promise<{ isFetchNextPageError: boolean }>;
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
};

/**
 * La descente dans une boîte — les débriefs (#201), l'historique des rappels (#106) : le coach qui
 * arrive au pied de la liste fait charger la page suivante. La page s'ajoute EN DESSOUS de ce qu'il
 * lit : rien à retenir de sa position, à la différence de la remontée du fil (`useOlderMessages`).
 *
 * Le repère est observé à neuf à chaque nouvelle dernière ligne — une page trop courte pour le
 * repousser en redemande une — et à chaque fin de relecture : un sondage lancé pendant qu'une page
 * était en route l'annule sans erreur, et le repère resté à l'écran ne se manifesterait plus.
 *
 * L'échec est retenu ICI, pour la boîte qui l'a pris (`boxKey`) : un sondage réussi efface
 * l'erreur de TanStack sans charger la page — le coach resté au pied n'aurait plus ni bouton, ni
 * page. Seul « Réessayer » le lève, ou le passage à une autre boîte, qui repart de sa tête.
 */
export function useNextBoxPage(query: BoxQuery, boxKey = ""): CmvPageLoad {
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
