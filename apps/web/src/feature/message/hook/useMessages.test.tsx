import type { MessageDto, MessagePages } from "@cmv/shared";
import { act, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { messageKeys } from "@/feature/message/api";
import { renderWithQueryClient } from "../../../../test/query";
import {
  useConversations,
  useConversationWith,
  useSendMessage,
  useThreadMessages,
} from "./useMessages";

const {
  getMessagePageMock,
  getMessagesSinceMock,
  listConversationsMock,
  createConversationMock,
  sendMessageMock,
  toastErrorMock,
} = vi.hoisted(() => ({
  getMessagePageMock: vi.fn(),
  getMessagesSinceMock: vi.fn(),
  listConversationsMock: vi.fn(),
  createConversationMock: vi.fn(),
  sendMessageMock: vi.fn(),
  toastErrorMock: vi.fn(),
}));

vi.mock("@/feature/message/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/feature/message/api")>()),
  messageApi: {
    getMessagePage: getMessagePageMock,
    getMessagesSince: getMessagesSinceMock,
    listConversations: listConversationsMock,
    createConversation: createConversationMock,
    sendMessage: sendMessageMock,
  },
}));

vi.mock("@/shared/hook/useCapabilities", () => ({ useExercisedCapability: () => null }));
vi.mock("@/shared/hook/useMutationToast", () => ({
  useMutationToast: () => ({ onError: toastErrorMock }),
}));

// Deux signatures du MÊME fichier ne diffèrent que par leur heure : c'est ce que renvoie l'API.
const voiceNote = (signedAt: string): MessageDto => ({
  id: "m-voice",
  conversationId: "c1",
  senderId: "u1",
  type: "AUDIO",
  content: null,
  media: {
    url: `https://s3.test/note.m4a?X-Amz-Date=${signedAt}`,
    fileName: "note.m4a",
    mimeType: "audio/mp4",
    sizeBytes: 10,
    durationSeconds: 90,
  },
  scheduledSessionId: null,
  sessionFeedbackId: null,
  attachment: null,
  createdAt: "2026-09-25T12:00:00.000Z",
});

beforeEach(() => {
  getMessagePageMock.mockReset();
  getMessagesSinceMock.mockReset();
  listConversationsMock.mockReset().mockResolvedValue([]);
  createConversationMock.mockReset();
  sendMessageMock.mockReset();
  toastErrorMock.mockReset();
});

const textMessage = (id: string): MessageDto => ({
  ...voiceNote("0"),
  id,
  type: "TEXT",
  content: id,
  media: null,
});

describe("useThreadMessages", () => {
  /**
   * #304 : le fil est sondé toutes les 10 s et chaque réponse re-signe les médias. Remettre la
   * nouvelle URL au `<audio>` relançait son chargement — la note vocale repartait de zéro.
   */
  it("garde l'URL du média d'une réponse à l'autre tant qu'elle est ouvrable", async () => {
    getMessagePageMock.mockResolvedValueOnce({ items: [voiceNote("120000")], nextCursor: null });
    const { queryClient, wrapper } = renderWithQueryClient();
    const { result } = renderHook(() => useThreadMessages("c1"), { wrapper });
    await waitFor(() => expect(result.current.data).toBeDefined());
    const first = queryClient.getQueryData<MessagePages>(messageKeys.thread("c1", null));

    getMessagePageMock.mockResolvedValueOnce({ items: [voiceNote("120010")], nextCursor: null });
    await act(() => result.current.refetch());

    // Le CACHE, et non le rendu du hook : c'est lui que lisent toutes les surfaces, et il est à
    // jour dès que le rechargement rend la main — le rendu, lui, suit un tour plus tard.
    const cached = queryClient.getQueryData<MessagePages>(messageKeys.thread("c1", null));
    expect(getMessagePageMock).toHaveBeenCalledTimes(2);
    expect(cached?.pages[0]?.items[0]?.media?.url).toBe(
      "https://s3.test/note.m4a?X-Amz-Date=120000",
    );
    // Rien d'autre n'avait changé : le cache garde la même réponse, et rien ne se redessine.
    expect(cached).toBe(first);
  });

  it("rend le fil à plat, et charge la page d'avant par son curseur (#77)", async () => {
    getMessagePageMock
      .mockResolvedValueOnce({ items: [textMessage("m3"), textMessage("m4")], nextCursor: "c-m3" })
      .mockResolvedValueOnce({ items: [textMessage("m1"), textMessage("m2")], nextCursor: null });
    const { wrapper } = renderWithQueryClient();
    const { result } = renderHook(() => useThreadMessages("c1"), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    expect(result.current.hasNextPage).toBe(true);

    await act(() => result.current.fetchNextPage());

    expect(getMessagePageMock.mock.calls).toEqual([
      ["c1", null, null],
      ["c1", "c-m3", null],
    ]);
    await waitFor(() =>
      expect(result.current.data?.map(({ id }) => id)).toEqual(["m1", "m2", "m3", "m4"]),
    );
    expect(result.current.hasNextPage).toBe(false);
  });

  /**
   * Deux pages chargées, un message arrivé. Relue comme « les 50 plus récents », la plus récente
   * perdait m3 par le bas, et les pages d'avant glissaient d'autant. Elle se relit depuis sa
   * frontière, et la page d'avant, lue à l'instant, n'est pas redemandée (#782).
   */
  it("relit la page la plus récente depuis sa frontière, sans redemander la page d'avant", async () => {
    getMessagePageMock
      .mockResolvedValueOnce({ items: [textMessage("m3"), textMessage("m4")], nextCursor: "c-m3" })
      .mockResolvedValueOnce({ items: [textMessage("m1"), textMessage("m2")], nextCursor: null });
    const { wrapper } = renderWithQueryClient();
    const { result } = renderHook(() => useThreadMessages("c1"), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    await act(() => result.current.fetchNextPage());

    getMessagesSinceMock.mockResolvedValueOnce({
      items: [textMessage("m3"), textMessage("m4"), textMessage("m5")],
      nextCursor: "c-m3",
    });
    await act(() => result.current.refetch());

    expect(getMessagesSinceMock.mock.calls).toEqual([["c1", "c-m3", null]]);
    expect(getMessagePageMock).toHaveBeenCalledTimes(2);
    await waitFor(() =>
      expect(result.current.data?.map(({ id }) => id)).toEqual(["m1", "m2", "m3", "m4", "m5"]),
    );
  });

  // Un compte effacé quitte les fils de groupe : ses messages disparaissent, au lieu de rester
  // recousus du cache en tête de la page, devant de plus anciens qu'eux.
  it("ne garde rien de ce que la relecture ne porte plus", async () => {
    getMessagePageMock
      .mockResolvedValueOnce({ items: [textMessage("m3"), textMessage("m4")], nextCursor: "c-m3" })
      .mockResolvedValueOnce({ items: [textMessage("m1"), textMessage("m2")], nextCursor: null });
    const { wrapper } = renderWithQueryClient();
    const { result } = renderHook(() => useThreadMessages("c1"), { wrapper });
    await waitFor(() => expect(result.current.data).toHaveLength(2));
    await act(() => result.current.fetchNextPage());

    getMessagesSinceMock.mockResolvedValueOnce({ items: [textMessage("m4")], nextCursor: "c-m3" });
    await act(() => result.current.refetch());

    await waitFor(() =>
      expect(result.current.data?.map(({ id }) => id)).toEqual(["m1", "m2", "m4"]),
    );
  });
});

describe("useConversations", () => {
  // Le tableau de bord n'en tire qu'un compteur : il ne sonde pas toutes les 15 s pour autant.
  it("ne sonde pas quand l'appelant n'en tire qu'un compteur", async () => {
    const { wrapper, queryClient } = renderWithQueryClient();

    const { result } = renderHook(() => useConversations({ poll: false }), { wrapper });

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    const query = queryClient.getQueryCache().find({ queryKey: messageKeys.conversations(null) });
    expect(query?.options).toMatchObject({ refetchInterval: false });
  });
});

describe("useConversationWith", () => {
  // Pas d'athlète désigné, pas de fil : le get-or-create ne part pas à vide.
  it("ne résout aucun fil sans athlète désigné", () => {
    const { wrapper } = renderWithQueryClient();

    const { result } = renderHook(() => useConversationWith(null), { wrapper });

    expect(result.current.fetchStatus).toBe("idle");
    expect(createConversationMock).not.toHaveBeenCalled();
  });
});

describe("useSendMessage", () => {
  /**
   * Le texte refusé reste dans le champ (#339) : c'est ce toast qui dit pourquoi il n'est pas
   * parti. Le fil ET la réponse à un débrief passent par cette mutation (#922) — sans lui, les
   * deux se tairaient. Ce que le toast affiche, lui, est le contrat de `useMutationToast`.
   */
  it("dit l'échec d'un envoi par le toast des mutations", async () => {
    const refused = new Error("refusé");
    sendMessageMock.mockRejectedValue(refused);
    const { wrapper } = renderWithQueryClient();
    const { result } = renderHook(() => useSendMessage("c1", { sessionFeedbackId: "f-1" }), {
      wrapper,
    });

    await act(() => result.current.mutateAsync({ type: "TEXT", content: "Reçu" }).catch(() => {}));

    expect(sendMessageMock).toHaveBeenCalledWith(
      "c1",
      { type: "TEXT", content: "Reçu", sessionFeedbackId: "f-1" },
      null,
    );
    expect(toastErrorMock).toHaveBeenCalledOnce();
    expect(toastErrorMock.mock.lastCall?.[0]).toBe(refused);
  });
});
