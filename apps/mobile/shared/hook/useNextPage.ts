import {
  type OlderPageResult,
  olderPageOutcome,
  type PageEnd,
  shouldLoadOlderPage,
} from "@cmv/shared";
import { useCallback, useEffect, useState } from "react";
import type { CmvPageLoad } from "@/shared/component";

/** Ce qu'une liste par pages expose de sa requête infinie, en ce qu'en lit son chargement. */
export type PagedQuery = {
  data: readonly { id: string }[] | undefined;
  fetchNextPage: () => Promise<OlderPageResult>;
  hasNextPage: boolean;
  isFetching: boolean;
  isFetchingNextPage: boolean;
};

/** Le chargement d'une page de plus, tel que la liste le pilote et que son pied l'affiche. */
export type NextPage = CmvPageLoad & {
  /** Le lecteur est arrivé au bout de la liste (`onEndReached`). */
  loadMore: () => void;
};

/**
 * La page de plus d'une `FlatList` (#77, #201) : le lecteur qui arrive au bout la fait charger. Ce
 * qui l'arrête — liste entière, page en route, échec — est `shouldLoadOlderPage`, la même règle
 * qu'au web. `end` est le bout où elle s'ajoute : la tête pour le fil, la queue pour la boîte.
 *
 * L'échec est retenu ICI, et non lu de la requête : une relecture réussie efface l'erreur de
 * TanStack, mais ne charge pas la page, et la liste ne rappelle `onEndReached` qu'une fois par
 * longueur de contenu. Le lecteur resté au bout n'aurait plus ni bouton, ni page. Seul
 * « Réessayer » le lève — ou le passage à une autre liste (`listKey`), qui repart de son début.
 *
 * Une page INTERROMPUE — annulée sans erreur par une relecture lancée pendant qu'elle était en
 * route (`olderPageOutcome`) — se redemande une fois la relecture finie : la liste a déjà dit
 * qu'elle était au bout, et ne le redirait qu'à une autre longueur de contenu.
 */
export function useNextPage(query: PagedQuery, end: PageEnd, listKey = ""): NextPage {
  const { fetchNextPage, hasNextPage, isFetching, isFetchingNextPage } = query;
  const edgeId = (end === "first" ? query.data?.[0] : query.data?.at(-1))?.id ?? null;
  const [failedList, setFailedList] = useState<string | null>(null);
  const [interruptedList, setInterruptedList] = useState<string | null>(null);
  const failed = failedList === listKey;

  const retry = useCallback(() => {
    setFailedList(null);
    void fetchNextPage().then((result) => {
      const outcome = olderPageOutcome(edgeId, result, end);
      setFailedList(outcome === "failed" ? listKey : null);
      setInterruptedList(outcome === "interrupted" ? listKey : null);
    });
  }, [fetchNextPage, edgeId, end, listKey]);

  useEffect(() => {
    if (interruptedList !== listKey || isFetching) return;
    setInterruptedList(null);
    retry();
  }, [interruptedList, listKey, isFetching, retry]);

  const loadMore = useCallback(() => {
    if (shouldLoadOlderPage({ hasNextPage, isFetchingNextPage, isFetchNextPageError: failed })) {
      retry();
    }
  }, [hasNextPage, isFetchingNextPage, failed, retry]);

  return { loading: isFetchingNextPage, failed, loadMore, retry };
}
