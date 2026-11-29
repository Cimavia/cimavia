import { type CoachFeedbackSummaryDto, coachFeedbackKeys, FeedbackInboxSegment } from "@cmv/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { coachFeedbackApi } from "@/feature/feedback/api";
import {
  useCoachFeedback,
  useCoachFeedbackCounts,
  useCoachFeedbackDetail,
  useCoachFeedbackInbox,
  useMarkFeedbackRead,
} from "@/feature/feedback/hook/useCoachFeedbacks";

// Seuls les appels sont remplacés : `coachFeedbackKeys` reste le VRAI, sinon le test vérifierait
// une clé de cache qu'il a lui-même inventée.
vi.mock("@/feature/feedback/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/feature/feedback/api")>();
  return {
    ...original,
    coachFeedbackApi: {
      ...original.coachFeedbackApi,
      page: vi.fn(),
      get: vi.fn(),
      counts: vi.fn(),
      getBySession: vi.fn(),
      markRead: vi.fn(),
    },
  };
});

let queryClient: QueryClient;

function wrapper({ children }: Readonly<{ children: ReactNode }>) {
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  vi.clearAllMocks();
  queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
});

const summary = (id: string) => ({ id, coachReadAt: null }) as CoachFeedbackSummaryDto;

describe("useCoachFeedbackInbox (#201)", () => {
  /**
   * La page suivante part du curseur de la précédente, et la boîte se lit à plat, chaque débrief
   * une fois : celui que l'athlète a complété entre deux pages remonte en tête (`inboxOfPages`).
   */
  it("demande le segment sans recherche, descend par le curseur, et rend la boîte sans doublon", async () => {
    vi.mocked(coachFeedbackApi.page)
      .mockResolvedValueOnce({ items: [summary("f-3"), summary("f-2")], nextCursor: "c1" })
      .mockResolvedValueOnce({ items: [summary("f-2"), summary("f-1")], nextCursor: null });
    const todo = { segment: FeedbackInboxSegment.TO_PROCESS, q: "" };
    const { result } = renderHook(() => useCoachFeedbackInbox(FeedbackInboxSegment.TO_PROCESS), {
      wrapper,
    });
    await waitFor(() => expect(result.current.hasNextPage).toBe(true));
    expect(coachFeedbackApi.page).toHaveBeenCalledWith(todo, null);

    await act(() => result.current.fetchNextPage());

    expect(coachFeedbackApi.page).toHaveBeenLastCalledWith(todo, "c1");
    await waitFor(() =>
      expect(result.current.data?.map((feedback) => feedback.id)).toEqual(["f-3", "f-2", "f-1"]),
    );
    // Sous la racine, et sans sonder : le premier plan et le tirer-pour-rafraîchir y suffisent.
    const query = queryClient.getQueryCache().find({ queryKey: coachFeedbackKeys.inbox(todo) });
    expect(query?.options).not.toHaveProperty("refetchInterval");
  });

  // Passer à un autre segment garde la liste à l'écran le temps que la suivante arrive.
  it("garde la boîte précédente affichée pendant que la suivante arrive", async () => {
    vi.mocked(coachFeedbackApi.page).mockResolvedValueOnce({
      items: [summary("f-1")],
      nextCursor: null,
    });
    const { result, rerender } = renderHook(({ segment }) => useCoachFeedbackInbox(segment), {
      wrapper,
      initialProps: { segment: FeedbackInboxSegment.TO_PROCESS as FeedbackInboxSegment },
    });
    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    vi.mocked(coachFeedbackApi.page).mockReturnValue(new Promise(() => undefined));

    rerender({ segment: FeedbackInboxSegment.ALL });

    expect(result.current.isPlaceholderData).toBe(true);
    expect(result.current.data?.map((feedback) => feedback.id)).toEqual(["f-1"]);
  });
});

describe("useCoachFeedback (#201)", () => {
  it("lit le résumé par l'id du débrief, sous sa clé", async () => {
    vi.mocked(coachFeedbackApi.get).mockResolvedValue(summary("f-1"));

    const { result } = renderHook(() => useCoachFeedback("f-1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(coachFeedbackApi.get).toHaveBeenCalledWith("f-1");
    expect(queryClient.getQueryData(coachFeedbackKeys.detail("f-1"))).toEqual(summary("f-1"));
  });

  // Le détail ne donne l'id qu'une fois chargé : d'ici là, rien ne part.
  it("ne demande rien sans id", () => {
    const { result } = renderHook(() => useCoachFeedback(null), { wrapper });

    expect(result.current.data).toBeUndefined();
    expect(coachFeedbackApi.get).not.toHaveBeenCalled();
  });
});

describe("useCoachFeedbackDetail", () => {
  it("lit le débrief de la séance sous sa propre clé", async () => {
    const feedback = { id: "f-1", media: [], messages: [] } as never;
    vi.mocked(coachFeedbackApi.getBySession).mockResolvedValue(feedback);

    const { result } = renderHook(() => useCoachFeedbackDetail("s-1"), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(coachFeedbackApi.getBySession).toHaveBeenCalledWith("s-1");
    expect(queryClient.getQueryData(coachFeedbackKeys.bySession("s-1"))).toEqual(feedback);
  });
});

describe("useCoachFeedbackCounts", () => {
  // Sous la racine : marquer un débrief lu fait tomber la tuile avec la boîte.
  it("lit les comptes sous la racine des débriefs, sans sonder", async () => {
    const counts = { toProcess: 1, unread: 1, byAthlete: [] };
    vi.mocked(coachFeedbackApi.counts).mockResolvedValue(counts);

    const { result } = renderHook(() => useCoachFeedbackCounts(), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(queryClient.getQueryData(coachFeedbackKeys.counts())).toEqual(counts);
    expect(coachFeedbackKeys.counts()[0]).toBe(coachFeedbackKeys.all[0]);
    expect(
      queryClient.getQueryCache().find({ queryKey: coachFeedbackKeys.counts() })?.options,
    ).not.toHaveProperty("refetchInterval");
  });
});

describe("useMarkFeedbackRead", () => {
  /**
   * La RACINE : la boîte, ses comptes, le résumé du détail et la tuile « Débriefs à relire » du
   * tableau de bord tombent ensemble.
   */
  it("marque le débrief lu, puis invalide toute la racine des débriefs", async () => {
    vi.mocked(coachFeedbackApi.markRead).mockResolvedValue(undefined as never);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const { result } = renderHook(() => useMarkFeedbackRead(), { wrapper });

    result.current.mutate("f-1");

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(coachFeedbackApi.markRead).toHaveBeenCalledWith("f-1");
    expect(invalidate).toHaveBeenCalledWith({ queryKey: coachFeedbackKeys.all });
  });
});
