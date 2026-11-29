import type { useMessages } from "@/feature/message/hook/useConversation";
import { type NextPage, useNextPage } from "@/shared/hook/useNextPage";

type ThreadQuery = Pick<
  ReturnType<typeof useMessages>,
  "data" | "fetchNextPage" | "hasNextPage" | "isFetching" | "isFetchingNextPage"
>;

/** La remontée du fil telle que la liste l'affiche et la pilote (#77). */
export type OlderMessages = NextPage;

/**
 * La remontée du fil (#77) : le lecteur qui arrive en tête fait charger la page d'avant, qui
 * s'ajoute en TÊTE de `data` (`useNextPage`).
 *
 * Rien à retenir de la position, contrairement au web : la liste inversée est ancrée au bas, et
 * la page d'avant s'ajoute au bout opposé.
 */
export function useOlderMessages(query: ThreadQuery): OlderMessages {
  return useNextPage(query, "first");
}
