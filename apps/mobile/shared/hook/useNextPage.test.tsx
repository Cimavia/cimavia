import { act, renderHook, waitFor } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { type PagedQuery, useNextPage } from "./useNextPage";

const rows = (...ids: string[]) => ids.map((id) => ({ id }));

function query(overrides: Partial<PagedQuery> = {}): PagedQuery {
  return {
    data: rows("f3", "f2"),
    fetchNextPage: vi.fn().mockResolvedValue({ isFetchNextPageError: false, hasNextPage: false }),
    hasNextPage: true,
    isFetching: false,
    isFetchingNextPage: false,
    ...overrides,
  } as PagedQuery;
}

/**
 * Ce que le fil (`end: "first"`) en éprouve est dans `useOlderMessages.test` : ici, ce que la
 * descente de la boîte des débriefs (#201) y ajoute — la queue, et une liste par segment.
 */
describe("useNextPage", () => {
  /**
   * La boîte descend : la page s'ajoute en QUEUE. Lue en tête, chaque page arrivée — la tête est
   * restée la même — passerait pour interrompue, et se redemanderait aussitôt.
   */
  it("tient pour arrivée la page qui a changé la queue de la liste", async () => {
    const inbox = query({
      fetchNextPage: vi.fn().mockResolvedValue({
        isFetchNextPageError: false,
        hasNextPage: true,
        data: rows("f3", "f2", "f1"),
      }),
    });
    const { result, rerender } = renderHook(({ q }) => useNextPage(q, "last", "todo"), {
      initialProps: { q: inbox },
    });

    act(() => result.current.loadMore());
    await act(() => Promise.resolve());
    rerender({ q: { ...inbox, isFetching: true } });
    rerender({ q: { ...inbox, isFetching: false } });

    await act(() => Promise.resolve());
    expect(inbox.fetchNextPage).toHaveBeenCalledOnce();
  });

  it("redemande la page interrompue, la queue restée la même", async () => {
    // Interrompue d'abord — la queue n'a pas bougé —, puis arrivée au bout de la boîte.
    const fetchNextPage = vi
      .fn()
      .mockResolvedValueOnce({
        isFetchNextPageError: false,
        hasNextPage: true,
        data: rows("f3", "f2"),
      })
      .mockResolvedValue({ isFetchNextPageError: false, hasNextPage: false });
    const inbox = query({ fetchNextPage });
    const { result, rerender } = renderHook(({ q }) => useNextPage(q, "last", "todo"), {
      initialProps: { q: inbox },
    });

    act(() => result.current.loadMore());
    await act(() => Promise.resolve());
    rerender({ q: { ...inbox, isFetching: false } });

    await waitFor(() => expect(fetchNextPage).toHaveBeenCalledTimes(2));
    await act(() => Promise.resolve());
    expect(fetchNextPage).toHaveBeenCalledTimes(2);
  });

  /**
   * L'échec appartient à la boîte qui l'a pris : passer à un autre segment repart de sa tête, et
   * sa première arrivée au bout charge, sans « Réessayer » hérité.
   */
  it("oublie l'échec en passant à une autre liste", async () => {
    const inbox = query({
      fetchNextPage: vi.fn().mockResolvedValue({ isFetchNextPageError: true }),
    });
    const { result, rerender } = renderHook(({ key }) => useNextPage(inbox, "last", key), {
      initialProps: { key: "todo" },
    });

    act(() => result.current.loadMore());
    await waitFor(() => expect(result.current.failed).toBe(true));

    rerender({ key: "all" });
    expect(result.current.failed).toBe(false);
    act(() => result.current.loadMore());
    expect(inbox.fetchNextPage).toHaveBeenCalledTimes(2);
  });
});
