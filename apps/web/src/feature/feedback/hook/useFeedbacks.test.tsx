import { type CoachFeedbackSummaryDto, coachFeedbackKeys } from "@cmv/shared";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { coachFeedbackApi } from "@/feature/feedback/api";
import { renderWithQueryClient } from "../../../../test/query";
import {
  useFeedback,
  useFeedbackCounts,
  useFeedbackInbox,
  useMarkFeedbackRead,
  useSessionFeedback,
} from "./useFeedbacks";

const { toastMock } = vi.hoisted(() => ({ toastMock: { onSuccess: vi.fn(), onError: vi.fn() } }));

vi.mock("@/feature/feedback/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/feedback/api")>();
  return {
    ...actual,
    coachFeedbackApi: {
      ...actual.coachFeedbackApi,
      page: vi.fn(),
      get: vi.fn(),
      getBySession: vi.fn(),
      counts: vi.fn(),
      markRead: vi.fn(),
    },
  };
});
vi.mock("@/shared/hook/useMutationToast", () => ({ useMutationToast: () => toastMock }));

const summary = (id: string) => ({ id, coachReadAt: null }) as CoachFeedbackSummaryDto;
const TODO = { segment: "todo", q: "" } as const;

beforeEach(() => {
  vi.clearAllMocks();
  vi.mocked(coachFeedbackApi.page).mockResolvedValue({ items: [], nextCursor: null });
  vi.mocked(coachFeedbackApi.counts).mockResolvedValue({ toProcess: 0, unread: 0, byAthlete: [] });
  vi.mocked(coachFeedbackApi.markRead).mockResolvedValue(summary("f-1"));
});

describe("useFeedbackInbox (#201)", () => {
  function setup(filter: Parameters<typeof useFeedbackInbox>[0] = TODO) {
    const { wrapper, queryClient } = renderWithQueryClient();
    const { result } = renderHook(() => useFeedbackInbox(filter), { wrapper });
    return { result, queryClient };
  }

  it("demande la première page du segment, sans curseur", async () => {
    const { result } = setup();

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(coachFeedbackApi.page).toHaveBeenCalledWith(TODO, null);
  });

  /**
   * La page suivante part du curseur de la précédente, et la boîte se lit à plat, chaque débrief
   * une fois : celui que l'athlète a complété entre deux pages remonte en tête, et la page d'après
   * le rend encore (`inboxOfPages`).
   */
  it("descend par le curseur de la page précédente, et rend la boîte sans doublon", async () => {
    vi.mocked(coachFeedbackApi.page)
      .mockResolvedValueOnce({ items: [summary("f-3"), summary("f-2")], nextCursor: "c1" })
      .mockResolvedValueOnce({ items: [summary("f-2"), summary("f-1")], nextCursor: null });
    const { result } = setup();
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));

    await act(() => result.current.fetchNextPage());

    expect(coachFeedbackApi.page).toHaveBeenLastCalledWith(TODO, "c1");
    await waitFor(() =>
      expect(result.current.data?.map((feedback) => feedback.id)).toEqual(["f-3", "f-2", "f-1"]),
    );
    expect(result.current.hasNextPage).toBe(false);
  });

  // Le coach attend un retour en direct : la boîte ouverte sonde, sous la racine que tout périme.
  it("sonde, sous la clé de son segment et de sa recherche", async () => {
    const filter = { segment: "unread", q: "léa" } as const;
    const { result, queryClient } = setup(filter);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const query = queryClient.getQueryCache().find({ queryKey: coachFeedbackKeys.inbox(filter) });
    expect(query?.options).toMatchObject({ refetchInterval: 30_000 });
    expect(coachFeedbackKeys.inbox(filter)[0]).toBe(coachFeedbackKeys.all[0]);
  });

  // Passer à un autre segment garde la liste à l'écran le temps que la suivante arrive.
  it("garde la boîte précédente affichée pendant que la suivante arrive", async () => {
    const { wrapper } = renderWithQueryClient();
    vi.mocked(coachFeedbackApi.page).mockResolvedValueOnce({
      items: [summary("f-1")],
      nextCursor: null,
    });
    const { result, rerender } = renderHook(({ filter }) => useFeedbackInbox(filter), {
      wrapper,
      initialProps: { filter: TODO as Parameters<typeof useFeedbackInbox>[0] },
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    vi.mocked(coachFeedbackApi.page).mockReturnValue(new Promise(() => undefined));

    rerender({ filter: { segment: "all", q: "" } });

    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.data?.map((feedback) => feedback.id)).toEqual(["f-1"]);
  });
});

describe("useFeedback (#201)", () => {
  it("lit le débrief par son id, sous sa clé", async () => {
    vi.mocked(coachFeedbackApi.get).mockResolvedValue(summary("f-1"));
    const { wrapper } = renderWithQueryClient();

    const { result } = renderHook(() => useFeedback("f-1"), { wrapper });

    await waitFor(() => expect(result.current.data).toEqual(summary("f-1")));
    expect(coachFeedbackApi.get).toHaveBeenCalledWith("f-1");
  });

  it("ne demande rien sans id", () => {
    const { wrapper } = renderWithQueryClient();

    const { result } = renderHook(() => useFeedback(null), { wrapper });

    expect(result.current.data).toBeUndefined();
    expect(coachFeedbackApi.get).not.toHaveBeenCalled();
  });
});

describe("useSessionFeedback", () => {
  // La boîte ne le demande que pour résoudre un lien « à propos de… » : sans lui, rien ne part.
  it("ne demande rien sans séance", () => {
    const { wrapper } = renderWithQueryClient();

    renderHook(() => useSessionFeedback(null), { wrapper });

    expect(coachFeedbackApi.getBySession).not.toHaveBeenCalled();
  });
});

describe("useFeedbackCounts", () => {
  function countsPolling(poll?: boolean) {
    const { wrapper, queryClient } = renderWithQueryClient();
    const { result } = renderHook(
      () => useFeedbackCounts(poll === undefined ? undefined : { poll }),
      { wrapper },
    );
    return {
      result,
      options: () =>
        queryClient.getQueryCache().find({ queryKey: coachFeedbackKeys.counts() })?.options,
    };
  }

  it("sonde les comptes par défaut, sous la racine que le marquage lu périme", async () => {
    const { result, options } = countsPolling();

    await waitFor(() => expect(result.current.data?.toProcess).toBe(0));
    expect(options()).toMatchObject({ refetchInterval: 30_000 });
    expect(coachFeedbackKeys.counts()[0]).toBe(coachFeedbackKeys.all[0]);
  });

  it("ne sonde pas pour le tableau de bord", async () => {
    const { result, options } = countsPolling(false);

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(options()).toMatchObject({ refetchInterval: false });
  });
});

describe("useMarkFeedbackRead", () => {
  function setup() {
    const { wrapper, queryClient } = renderWithQueryClient();
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useMarkFeedbackRead(), { wrapper });
    return { result, invalidate, queryClient };
  }

  /**
   * Lu ici, la boîte, ses comptes et la tuile du tableau de bord le sont aussi : toute la racine
   * est périmée. Le volet, lui, prend tout de suite le résumé rendu — sans attendre sa relecture.
   */
  it("marque lu, pose le résumé sous la clé du volet, puis périme tous les débriefs", async () => {
    const read = { ...summary("f-1"), coachReadAt: "2026-11-28T10:00:00.000Z" };
    vi.mocked(coachFeedbackApi.markRead).mockResolvedValue(read);
    const { result, invalidate, queryClient } = setup();
    // `gcTime: 0` jetterait aussitôt une donnée que personne n'observe : on lit l'écriture.
    const write = vi.spyOn(queryClient, "setQueryData");

    act(() => result.current.mutate("f-1"));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(coachFeedbackApi.markRead).toHaveBeenCalledWith("f-1");
    expect(write).toHaveBeenCalledWith(coachFeedbackKeys.detail("f-1"), read);
    expect(invalidate).toHaveBeenCalledWith({ queryKey: coachFeedbackKeys.all });
    expect(toastMock.onError).not.toHaveBeenCalled();
  });

  it("dit l'échec, sans rien périmer", async () => {
    const failure = new Error("réseau");
    vi.mocked(coachFeedbackApi.markRead).mockRejectedValue(failure);
    const { result, invalidate } = setup();

    act(() => result.current.mutate("f-1"));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(toastMock.onError.mock.lastCall?.[0]).toBe(failure);
    expect(invalidate).not.toHaveBeenCalled();
  });
});
