import type { MediaBatch } from "@cmv/shared";
import { MAX_FEEDBACK_PHOTOS, MAX_FEEDBACK_VIDEOS, MediaType, UploadMode } from "@cmv/shared";
import { onlineManager, QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ImagePickerAsset } from "expo-image-picker";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { athleteFeedbackApi } from "@/feature/feedback/api";
import { StorageUploadError } from "@/shared/lib/upload";
import { MediaRejectedError } from "@/shared/util/media.util";
import {
  pickFeedbackAssets,
  useAddFeedbackAudio,
  useAddFeedbackMedia,
  useDeleteFeedbackMedia,
} from "./useFeedbackMedia";

const {
  requestUrlMock,
  attachMock,
  completeMock,
  abortMock,
  prepareMediaMock,
  prepareAudioMock,
  releaseMediaMock,
  uploadFileMock,
  sendPartMock,
  partFailureMock,
  fileSizeMock,
  permissionMock,
  launchLibraryMock,
} = vi.hoisted(() => ({
  requestUrlMock: vi.fn(),
  attachMock: vi.fn(),
  completeMock: vi.fn(),
  abortMock: vi.fn(),
  prepareMediaMock: vi.fn(),
  prepareAudioMock: vi.fn(),
  releaseMediaMock: vi.fn(),
  uploadFileMock: vi.fn(),
  sendPartMock: vi.fn(),
  partFailureMock: vi.fn(),
  fileSizeMock: vi.fn(),
  permissionMock: vi.fn(),
  launchLibraryMock: vi.fn(),
}));

/**
 * Tout ce que le hook importe et qui mène à un module NATIF est coupé — sans `importOriginal`, qui
 * chargerait le vrai module et donc `expo-file-system` / `expo-image-manipulator` : le harnais
 * mobile n'a pas de transformeur Expo, et le vrai module casse à l'import (« Tranché en #59 »).
 *
 * Les clés de cache, elles, restent les VRAIES : les inventer ici ferait vérifier au test une clé
 * qu'il aurait lui-même choisie.
 */
vi.mock("@/feature/feedback/api", async () => ({
  athleteFeedbackApi: {
    requestMediaUploadUrl: requestUrlMock,
    attachMedia: attachMock,
    completeMediaUpload: completeMock,
    abortMediaUpload: abortMock,
    deleteMedia: vi.fn(),
  },
  myFeedbackKeys: (await import("@cmv/shared")).myFeedbackKeys,
}));

vi.mock("@/feature/plan/api", async () => ({
  myPlanKeys: (await import("@cmv/shared")).myPlanKeys,
}));

// `MediaRejectedError` est redéfinie ici et non importée : le hook la prend de CE module, donc les
// `instanceof` du code testé portent bien sur cette classe-là.
vi.mock("@/shared/util/media.util", () => ({
  MediaRejectedError: class extends Error {
    constructor(
      readonly reasonKey: string,
      readonly params: Record<string, string | number> = {},
    ) {
      super(reasonKey);
    }
  },
  prepareMedia: prepareMediaMock,
  prepareAudio: prepareAudioMock,
  releasePreparedMedia: releaseMediaMock,
}));

vi.mock("@/shared/lib/upload", () => ({
  StorageUploadError: class extends Error {
    constructor(readonly reason: "unreachable" | "rejected") {
      super(reason);
    }
  },
  uploadFileToStorage: uploadFileMock,
  sendStoragePart: sendPartMock,
  storagePartFailure: partFailureMock,
  storageFileSize: fileSizeMock,
}));

vi.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: permissionMock,
  launchImageLibraryAsync: launchLibraryMock,
}));

const SESSION_ID = "ss-1";

const asset = (fileName: string | null, type = "image") =>
  ({ fileName, type, uri: `file://${fileName}` }) as ImagePickerAsset;

const prepared = (size: number) => ({
  type: MediaType.IMAGE,
  uri: "file://voie.jpg",
  fileName: "voie.jpg",
  mimeType: "image/jpeg",
  size,
  compressed: true,
});

const batch = (
  assets: readonly ImagePickerAsset[],
): Omit<MediaBatch<ImagePickerAsset>, "send"> => ({
  items: assets,
  maxItems: MAX_FEEDBACK_PHOTOS + MAX_FEEDBACK_VIDEOS,
  remaining: {
    [MediaType.IMAGE]: MAX_FEEDBACK_PHOTOS,
    [MediaType.VIDEO]: MAX_FEEDBACK_VIDEOS,
    [MediaType.AUDIO]: 0,
  },
  kindOf: () => MediaType.IMAGE,
  nameOf: (item) => item.fileName ?? null,
  rejectedReason: () => ({ key: "refusé", params: {} }),
  failureReason: (error) => ({ message: String(error) }),
});

function wrapper({ children }: Readonly<{ children: ReactNode }>) {
  // `retry: false` : sans lui, une mutation en échec est rejouée et le test expire avant de voir
  // l'erreur qu'il vérifie.
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

beforeEach(() => {
  prepareMediaMock.mockResolvedValue(prepared(1_000));
  requestUrlMock.mockResolvedValue({
    mode: UploadMode.SINGLE,
    uploadUrl: "https://signed",
    storagePath: "k/1",
  });
  attachMock.mockResolvedValue({ id: "md-1" });
  uploadFileMock.mockResolvedValue(undefined);
  sendPartMock.mockResolvedValue(undefined);
  // Par défaut, un échec dont la provenance est inconnue : jamais réessayé.
  partFailureMock.mockReturnValue(null);
  // Le fichier sur le disque pèse ce que le ticket suppose : sinon la boucle refuse de partir.
  fileSizeMock.mockReturnValue(1_000);
  permissionMock.mockResolvedValue({ granted: true });
  launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("a.jpg")] });
});

describe("useAddFeedbackMedia", () => {
  it("signe, téléverse puis rattache chaque média du lot", async () => {
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    await act(() => result.current.addAssets(batch([asset("a.jpg"), asset("b.jpg")])));

    expect(requestUrlMock).toHaveBeenCalledTimes(2);
    expect(uploadFileMock).toHaveBeenCalledTimes(2);
    expect(attachMock).toHaveBeenCalledTimes(2);
    // Un seul geste, un seul push au coach : seul le premier rattachement le déclenche (#537).
    expect(attachMock.mock.calls.map((call) => call[1].continuesBatch)).toEqual([false, true]);
  });

  /**
   * Ce que l'écran affiche PENDANT le lot. Les envois sont libérés un par un : lire l'indicateur
   * après coup ne dirait rien de ce que l'athlète a vu.
   */
  it("nomme le média en cours d'envoi, puis s'éteint", async () => {
    const release: Array<() => void> = [];
    uploadFileMock.mockImplementation(() => new Promise<void>((r) => release.push(r)));
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    let batchDone: Promise<unknown> = Promise.resolve();
    await act(async () => {
      batchDone = result.current.addAssets(batch([asset("a.jpg"), asset("b.jpg")]));
      await Promise.resolve();
    });

    await waitFor(() =>
      expect(result.current.step).toEqual({
        index: 1,
        total: 2,
        fileName: "a.jpg",
        continuesBatch: false,
      }),
    );
    expect(result.current.isUploading).toBe(true);

    await act(async () => {
      release[0]?.();
      await Promise.resolve();
    });
    await waitFor(() =>
      expect(result.current.step).toEqual({
        index: 2,
        total: 2,
        fileName: "b.jpg",
        continuesBatch: true,
      }),
    );

    await act(async () => {
      release[1]?.();
      await batchDone;
    });
    expect(result.current.step).toBeNull();
    expect(result.current.isUploading).toBe(false);
  });

  /**
   * Une vidéo de trois minutes se réencode des dizaines de secondes avant son envoi (#80) : l'écran
   * doit dire la compression et son avancement, puis repartir de zéro pour l'envoi.
   */
  it("dit la compression d'une vidéo et son avancement, puis l'envoi repart de zéro", async () => {
    let finishCompression: () => void = () => undefined;
    prepareMediaMock.mockImplementation(
      (_asset: unknown, _profile: unknown, onCompress: (percent: number) => void) =>
        new Promise((resolve) => {
          onCompress(0);
          onCompress(40);
          finishCompression = () => resolve(prepared(1_000));
        }),
    );
    uploadFileMock.mockImplementation(() => new Promise<void>(() => undefined));
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    await act(async () => {
      void result.current.addAssets(batch([asset("clip.mp4")]));
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.compressing).toBe(true));
    expect(result.current.progress).toBe(40);

    await act(async () => {
      finishCompression();
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.compressing).toBe(false));
    expect(result.current.progress).toBe(0);
    expect(result.current.isUploading).toBe(true);
  });

  it("efface ce que la préparation a écrit, envoi abouti ou non", async () => {
    const sent = prepared(1_000);
    const failed = { ...prepared(2_000), uri: "file://perdu.jpg" };
    prepareMediaMock.mockResolvedValueOnce(sent).mockResolvedValueOnce(failed);
    uploadFileMock.mockResolvedValueOnce(undefined).mockRejectedValueOnce(new Error("réseau"));
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    await act(() => result.current.addAssets(batch([asset("a.jpg"), asset("b.jpg")])));

    expect(releaseMediaMock.mock.calls).toEqual([[sent], [failed]]);
  });

  // Le picker ne donne pas toujours de nom : `null` traverse plutôt qu'un libellé inventé ici —
  // c'est au RENDU de choisir quoi montrer (règle nullable).
  it("laisse le nom à null quand le picker n'en donne pas", async () => {
    const release: Array<() => void> = [];
    uploadFileMock.mockImplementation(() => new Promise<void>((r) => release.push(r)));
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    let batchDone: Promise<unknown> = Promise.resolve();
    await act(async () => {
      batchDone = result.current.addAssets(batch([asset(null)]));
      await Promise.resolve();
    });

    await waitFor(() => expect(result.current.step?.fileName).toBeNull());
    await act(async () => {
      release[0]?.();
      await batchDone;
    });
  });

  /**
   * Un média que la préparation refuse (trop lourd après compression, trop long, illisible) ne
   * doit RIEN déclencher : échouer ici coûte une compression, échouer après coûte un transfert
   * entier. Quel refus exactement, et sur quel plafond, c'est l'affaire du util partagé — ce test
   * ne vérifie que la conséquence côté hook, et la ligne de récapitulatif qui en sort.
   */
  it("ne demande aucune URL quand la préparation refuse le média", async () => {
    prepareMediaMock.mockRejectedValue(new MediaRejectedError("feedback.media.imageTooBig"));
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    let recap: Awaited<ReturnType<typeof result.current.addAssets>> = [];
    await act(async () => {
      recap = await result.current.addAssets(batch([asset("enorme.jpg")]));
    });

    expect(requestUrlMock).not.toHaveBeenCalled();
    expect(recap).toHaveLength(1);
  });

  it("découpe l'envoi quand l'API le demande, puis clôt l'upload", async () => {
    requestUrlMock.mockResolvedValue({
      mode: UploadMode.MULTIPART,
      storagePath: "k/1",
      uploadId: "up-1",
      partUrls: ["https://p1", "https://p2"],
      partSize: 500,
    });
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    await act(() => result.current.addAssets(batch([asset("longue.mp4")])));

    expect(uploadFileMock).not.toHaveBeenCalled();
    // Une requête par part, dans l'ordre, chacune sur sa plage du fichier.
    expect(sendPartMock.mock.calls.map(([, part]) => part)).toEqual([
      { partNumber: 1, url: "https://p1", start: 0, length: 500 },
      { partNumber: 2, url: "https://p2", start: 500, length: 500 },
    ]);
    expect(completeMock).toHaveBeenCalledWith(SESSION_ID, {
      storagePath: "k/1",
      uploadId: "up-1",
      partCount: 2,
    });
  });

  /**
   * Le gain de #152, vu du hook : la part 2 tombe sur une coupure, l'upload reste OUVERT, et la
   * part 1 déjà montée n'est pas jetée. C'est exactement ce qui, avant, faisait recommencer
   * 380 Mo à cause d'un accroc sur la 38ᵉ part.
   */
  it("réessaie une part coupée sans refaire l'envoi depuis le début", async () => {
    requestUrlMock.mockResolvedValue({
      mode: UploadMode.MULTIPART,
      storagePath: "k/1",
      uploadId: "up-1",
      partUrls: ["https://p1", "https://p2"],
      partSize: 500,
    });
    partFailureMock.mockReturnValue({ kind: "unreachable" });
    let attempts = 0;
    sendPartMock.mockImplementation((_uri: string, part: { partNumber: number }) => {
      if (part.partNumber !== 2) return Promise.resolve();
      attempts += 1;
      return attempts === 1 ? Promise.reject(new Error("coupure")) : Promise.resolve();
    });
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    await act(() => result.current.addAssets(batch([asset("longue.mp4")])));

    // La part 1 n'est PAS renvoyée : seule celle qui est tombée repart.
    expect(sendPartMock.mock.calls.map(([, part]) => part.partNumber)).toEqual([1, 2, 2]);
    expect(completeMock).toHaveBeenCalledWith(SESSION_ID, {
      storagePath: "k/1",
      uploadId: "up-1",
      partCount: 2,
    });
    expect(abortMock).not.toHaveBeenCalled();
  });

  /**
   * Les parts d'un upload jamais clos restent FACTURÉES sans apparaître à l'inventaire du bucket.
   * On n'abandonne donc que quand il n'y a plus rien à tenter.
   */
  it("abandonne l'upload découpé quand une part échoue définitivement", async () => {
    requestUrlMock.mockResolvedValue({
      mode: UploadMode.MULTIPART,
      storagePath: "k/1",
      uploadId: "up-1",
      partUrls: ["https://p1"],
      partSize: 1_000,
    });
    sendPartMock.mockRejectedValue(new Error("réseau"));
    abortMock.mockResolvedValue(undefined);
    const { result } = renderHook(() => useAddFeedbackMedia(SESSION_ID), { wrapper });

    await act(() => result.current.addAssets(batch([asset("longue.mp4")])));

    expect(abortMock).toHaveBeenCalledWith(SESSION_ID, { storagePath: "k/1", uploadId: "up-1" });
    expect(completeMock).not.toHaveBeenCalled();
  });
});

describe("useAddFeedbackAudio", () => {
  it("part de l'enregistreur, pas d'un picker, et suit le même flux", async () => {
    prepareAudioMock.mockReturnValue({
      type: MediaType.AUDIO,
      uri: "file://note.m4a",
      fileName: "note.m4a",
      mimeType: "audio/m4a",
      size: 500,
      durationSeconds: 12,
    });
    const { result } = renderHook(() => useAddFeedbackAudio(SESSION_ID), { wrapper });

    act(() => result.current.send({ uri: "file://note.m4a", durationSeconds: 12 }));

    await waitFor(() => expect(attachMock).toHaveBeenCalledOnce());
    expect(launchLibraryMock).not.toHaveBeenCalled();
    expect(attachMock.mock.calls[0]?.[1]).toMatchObject({ continuesBatch: false });
  });
});

/**
 * Le transport est neutre ; ses deux échecs prennent ICI les libellés du débrief — le stockage
 * injoignable (réseau) et le stockage qui refuse (url périmée, taille), que l'athlète ne traite pas
 * de la même façon.
 */
describe("useAddFeedbackAudio — les échecs du stockage", () => {
  it.each([
    ["unreachable", { kind: "unreachable" }, "feedback.media.storageUnreachable"],
    ["rejected", { kind: "status", status: 403 }, "feedback.media.storageRejected"],
  ] as const)("traduit un stockage %s en %s", async (reason, failure, key) => {
    prepareAudioMock.mockReturnValue({
      type: MediaType.AUDIO,
      uri: "file://note.m4a",
      fileName: "note.m4a",
      mimeType: "audio/m4a",
      size: 500,
      durationSeconds: 12,
    });
    uploadFileMock.mockRejectedValue(new StorageUploadError(reason, failure));
    const { result } = renderHook(() => useAddFeedbackAudio(SESSION_ID), { wrapper });

    act(() => result.current.send({ uri: "file://note.m4a", durationSeconds: 12 }));

    await waitFor(() => expect(result.current.error).not.toBeNull());
    expect(result.current.error).toBeInstanceOf(MediaRejectedError);
    expect((result.current.error as MediaRejectedError).reasonKey).toBe(key);
    expect(attachMock).not.toHaveBeenCalled();
  });
});

describe("useDeleteFeedbackMedia", () => {
  it("retire le média désigné du débrief de la séance", async () => {
    vi.mocked(athleteFeedbackApi.deleteMedia).mockResolvedValue(undefined as never);
    const { result } = renderHook(() => useDeleteFeedbackMedia(SESSION_ID), { wrapper });

    act(() => result.current.mutate("md-1"));

    await waitFor(() => expect(result.current.isSuccess).toBe(true));
    expect(athleteFeedbackApi.deleteMedia).toHaveBeenCalledWith(SESSION_ID, "md-1");
  });

  // Un 404 dit que le média est déjà parti ailleurs : la relecture fait tomber sa vignette, au
  // lieu de la laisser rendre le même 404 à chaque essai (#366).
  it("relit le débrief même quand le retrait échoue, et rend l'échec", async () => {
    const failure = new Error("Média introuvable");
    vi.mocked(athleteFeedbackApi.deleteMedia).mockRejectedValue(failure);
    const invalidate = vi.spyOn(QueryClient.prototype, "invalidateQueries");
    const { result } = renderHook(() => useDeleteFeedbackMedia(SESSION_ID), { wrapper });

    act(() => result.current.mutate("md-1"));

    await waitFor(() => expect(result.current.isError).toBe(true));
    expect(result.current.error).toBe(failure);
    await waitFor(() => expect(invalidate).toHaveBeenCalledTimes(3));
    invalidate.mockRestore();
  });
});

// L'écran quitté puis rouvert garde la ligne d'un retrait qui partira au retour du réseau (#948).
describe("useDeleteFeedbackMedia — retrait en attente du réseau (#948)", () => {
  it("garde la pause quand l'écran est quitté puis rouvert", async () => {
    vi.mocked(athleteFeedbackApi.deleteMedia).mockResolvedValue(undefined as never);
    act(() => onlineManager.setOnline(false));
    const queryClient = new QueryClient({ defaultOptions: { mutations: { retry: false } } });
    const sameClient = ({ children }: Readonly<{ children: ReactNode }>) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    );
    try {
      const first = renderHook(() => useDeleteFeedbackMedia(SESSION_ID), { wrapper: sameClient });
      act(() => first.result.current.mutate("md-1"));
      await waitFor(() => expect(first.result.current.isPaused).toBe(true));
      first.unmount();

      const reopened = renderHook(() => useDeleteFeedbackMedia(SESSION_ID), {
        wrapper: sameClient,
      });

      expect(reopened.result.current.isPaused).toBe(true);
      act(() => onlineManager.setOnline(true));
      await waitFor(() => expect(reopened.result.current.isPaused).toBe(false));
      expect(athleteFeedbackApi.deleteMedia).toHaveBeenCalledWith(SESSION_ID, "md-1");
    } finally {
      act(() => onlineManager.setOnline(true));
    }
  });
});

describe("pickFeedbackAssets", () => {
  it("ouvre la galerie sur une sélection multiple, photos et vidéos mêlées", async () => {
    await pickFeedbackAssets(8);

    // Un seul geste pour les deux familles : deux pickers séparés imposeraient deux allers-retours
    // pour joindre trois photos et une vidéo, le cas courant après une séance.
    expect(launchLibraryMock.mock.calls[0]?.[0]).toMatchObject({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true,
      selectionLimit: 8,
    });
  });

  // La permission est demandée au moment de l'USAGE, pas au lancement de l'app : l'athlète
  // comprend pourquoi on la lui demande.
  it("refuse explicitement quand l'accès à la galerie est refusé", async () => {
    permissionMock.mockResolvedValue({ granted: false });

    await expect(pickFeedbackAssets(8)).rejects.toMatchObject({
      reasonKey: "feedback.media.permission",
    });
    expect(launchLibraryMock).not.toHaveBeenCalled();
  });

  // Annuler n'est PAS une erreur : le lot est simplement vide, et rien ne s'affiche.
  it("rend une sélection vide quand l'athlète annule", async () => {
    launchLibraryMock.mockResolvedValue({ canceled: true });

    expect(await pickFeedbackAssets(8)).toEqual([]);
  });
});
