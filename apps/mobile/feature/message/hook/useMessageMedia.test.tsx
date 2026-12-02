import {
  ApiError,
  MAX_MESSAGE_MEDIA_BATCH,
  type MediaRecapLine,
  MessageType,
  messageKeys,
  UploadMode,
} from "@cmv/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import type { ImagePickerAsset } from "expo-image-picker";
import type { ReactNode } from "react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useExercisedCapability } from "@/shared/hook/useExercisedCapability";
import { useSendMessageMedia } from "./useMessageMedia";

const {
  requestUrlMock,
  sendMessageMock,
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
  pickFileMock,
  discardPickedMock,
} = vi.hoisted(() => ({
  requestUrlMock: vi.fn(),
  sendMessageMock: vi.fn(),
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
  pickFileMock: vi.fn(),
  discardPickedMock: vi.fn(),
}));

/**
 * Tout ce qui mène à un module NATIF est coupé sans `importOriginal` : le harnais mobile n'a pas
 * de transformeur Expo, et charger le vrai module casse à l'import (« Tranché en #59 »). Les clés
 * de cache restent les vraies — les inventer ferait vérifier une clé choisie par le test.
 */
vi.mock("@/feature/message/api", async () => ({
  messageApi: {
    requestUploadUrl: requestUrlMock,
    sendMessage: sendMessageMock,
    completeMediaUpload: completeMock,
    abortMediaUpload: abortMock,
  },
  messageKeys: (await import("@cmv/shared")).messageKeys,
}));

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

vi.mock("@/shared/hook/useExercisedCapability", () => ({
  useExercisedCapability: vi.fn(() => null),
}));

vi.mock("expo-image-picker", () => ({
  requestMediaLibraryPermissionsAsync: permissionMock,
  launchImageLibraryAsync: launchLibraryMock,
}));

vi.mock("expo-document-picker", () => ({ getDocumentAsync: pickFileMock }));

vi.mock("@/shared/lib/message-file", () => ({ discardPickedFile: discardPickedMock }));

const CONVERSATION_ID = "cv-1";

/**
 * Un fichier tel que le sélecteur le rend : copié dans le cache, sous son nom affiché. La taille
 * qu'il DÉCLARE est celle du fournisseur ; celle de la copie, `fileSizeMock` la donne.
 */
const pickedFile = (name: string, mimeType = "application/pdf") => ({
  name,
  mimeType,
  size: 2_000,
  uri: `file:///cache/DocumentPicker/${name}`,
  lastModified: 0,
});

const asset = (fileName: string | null, type = "image") =>
  ({ fileName, type, uri: `file://${fileName}` }) as ImagePickerAsset;

function wrapper({ children }: Readonly<{ children: ReactNode }>) {
  const queryClient = new QueryClient({
    defaultOptions: { queries: { retry: false, gcTime: 0 }, mutations: { retry: false } },
  });
  return <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>;
}

const setup = () => renderHook(() => useSendMessageMedia(CONVERSATION_ID), { wrapper });

/** Le refus de SÉLECTION, qui précède tout envoi et n'a donc pas de ligne de récapitulatif. */
const onPickError = vi.fn();

beforeEach(() => {
  onPickError.mockClear();
  prepareMediaMock.mockImplementation((item: ImagePickerAsset) =>
    Promise.resolve({
      type: MessageType.IMAGE,
      uri: item.uri,
      fileName: item.fileName ?? "sans-nom.jpg",
      mimeType: "image/jpeg",
      size: 1_000,
    }),
  );
  requestUrlMock.mockResolvedValue({
    mode: UploadMode.SINGLE,
    uploadUrl: "https://signed",
    storagePath: "k/1",
  });
  sendMessageMock.mockResolvedValue({ id: "msg-1" });
  uploadFileMock.mockResolvedValue(undefined);
  permissionMock.mockResolvedValue({ granted: true });
  sendPartMock.mockResolvedValue(undefined);
  // Par défaut, un échec dont la provenance est inconnue : jamais réessayé.
  partFailureMock.mockReturnValue(null);
  // Le fichier sur le disque pèse ce que le ticket suppose : sinon la boucle refuse de partir.
  fileSizeMock.mockReturnValue(1_000);
  completeMock.mockResolvedValue(undefined);
  abortMock.mockResolvedValue(undefined);
});

// Deux parts pour les 1 000 octets du média préparé : le ticket et le fichier doivent s'accorder.
const partsTicket = {
  mode: UploadMode.MULTIPART,
  storagePath: "k/1",
  uploadId: "up-1",
  partUrls: ["https://p1", "https://p2"],
  partSize: 500,
};

describe("useSendMessageMedia", () => {
  /**
   * Le chemin découpé n'était couvert nulle part côté messagerie : seul le débrief l'était, alors
   * que les deux surfaces portaient le même code.
   */
  it("découpe l'envoi quand l'API le demande, puis clôt l'upload", async () => {
    requestUrlMock.mockResolvedValue(partsTicket);
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("longue.mp4")] });
    const { result } = setup();

    await act(() => result.current.pickAndSend(onPickError, "media"));

    expect(uploadFileMock).not.toHaveBeenCalled();
    expect(sendPartMock.mock.calls.map(([, part]) => part)).toEqual([
      { partNumber: 1, url: "https://p1", start: 0, length: 500 },
      { partNumber: 2, url: "https://p2", start: 500, length: 500 },
    ]);
    expect(completeMock).toHaveBeenCalledWith(
      CONVERSATION_ID,
      { storagePath: "k/1", uploadId: "up-1", partCount: 2 },
      null,
    );
    expect(abortMock).not.toHaveBeenCalled();
  });

  // Le titre exercé traverse jusqu'à l'abandon : un envoi est une écriture dans un fil, et
  // renoncer en est une aussi.
  it("abandonne l'upload découpé quand une part échoue définitivement", async () => {
    requestUrlMock.mockResolvedValue(partsTicket);
    sendPartMock.mockRejectedValue(new Error("réseau"));
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("longue.mp4")] });
    const { result } = setup();

    await act(() => result.current.pickAndSend(onPickError, "media"));

    expect(abortMock).toHaveBeenCalledWith(
      CONVERSATION_ID,
      { storagePath: "k/1", uploadId: "up-1" },
      null,
    );
    expect(completeMock).not.toHaveBeenCalled();
    expect(sendMessageMock).not.toHaveBeenCalled();
  });

  it("envoie un message par média, dans l'ordre de la sélection", async () => {
    launchLibraryMock.mockResolvedValue({
      canceled: false,
      assets: [asset("a.jpg"), asset("b.jpg")],
    });
    const { result } = setup();

    await act(() => result.current.pickAndSend(onPickError, "media"));

    // Chaque média EST un message : deux fichiers font deux messages, pas un message à deux
    // pièces jointes.
    expect(sendMessageMock).toHaveBeenCalledTimes(2);
    expect(uploadFileMock).toHaveBeenCalledTimes(2);
    // Mais un seul geste : seul le premier prévient le destinataire (#537).
    expect(sendMessageMock.mock.calls.map((call) => call[1].continuesBatch)).toEqual([false, true]);
    // Ce que la préparation a écrit sur l'appareil part après chaque envoi (#80).
    expect(releaseMediaMock).toHaveBeenCalledTimes(2);
  });

  it("dit la compression d'une vidéo tant qu'elle dure, puis l'envoi", async () => {
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("clip.mp4")] });
    let finishCompression: () => void = () => undefined;
    prepareMediaMock.mockImplementation(
      (_asset: unknown, _profile: unknown, onCompress: (percent: number) => void) =>
        new Promise((resolve) => {
          onCompress(0);
          finishCompression = () =>
            resolve({
              type: "IMAGE",
              uri: "file://a",
              fileName: "a",
              mimeType: "image/jpeg",
              size: 1,
            });
        }),
    );
    uploadFileMock.mockImplementation(() => new Promise<void>(() => undefined));
    const { result } = setup();

    await act(async () => {
      void result.current.pickAndSend(onPickError, "media");
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.compressing).toBe(true));

    await act(async () => {
      finishCompression();
      await Promise.resolve();
    });
    await waitFor(() => expect(result.current.compressing).toBe(false));
    expect(result.current.isUploading).toBe(true);
  });

  it("ouvre la galerie sur une sélection multiple, bornée au plafond du lot", async () => {
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [] });
    const { result } = setup();

    await act(() => result.current.pickAndSend(onPickError, "media"));

    expect(launchLibraryMock.mock.calls[0]?.[0]).toMatchObject({
      mediaTypes: ["images", "videos"],
      allowsMultipleSelection: true,
      selectionLimit: MAX_MESSAGE_MEDIA_BATCH,
    });
  });

  /**
   * Le fil n'a AUCUN quota — rien ne borne donc naturellement une sélection. Le plafond est une
   * borne d'usage côté client, et le surplus est RÉCAPITULÉ plutôt que perdu en silence.
   */
  it("plafonne le lot et rend une ligne par média laissé de côté", async () => {
    launchLibraryMock.mockResolvedValue({
      canceled: false,
      assets: Array.from({ length: MAX_MESSAGE_MEDIA_BATCH + 2 }, (_unused, index) =>
        asset(`photo-${index}.jpg`),
      ),
    });
    const { result } = setup();

    let recap: Awaited<ReturnType<typeof result.current.pickAndSend>> = [];
    await act(async () => {
      recap = await result.current.pickAndSend(onPickError, "media");
    });

    expect(sendMessageMock).toHaveBeenCalledTimes(MAX_MESSAGE_MEDIA_BATCH);
    expect(recap).toHaveLength(2);
    expect(recap[0]?.fileName).toBe(`photo-${MAX_MESSAGE_MEDIA_BATCH}.jpg`);
  });

  // Un échec au milieu du lot n'emporte pas ce qui suit — c'est LA règle de #156.
  it("poursuit le lot après un échec et nomme le média fautif", async () => {
    launchLibraryMock.mockResolvedValue({
      canceled: false,
      assets: [asset("a.jpg"), asset("b.jpg"), asset("c.jpg")],
    });
    uploadFileMock.mockImplementation((_url: string, uri: string) =>
      uri.includes("b.jpg") ? Promise.reject(new Error("réseau")) : Promise.resolve(),
    );
    const { result } = setup();

    let recap: Awaited<ReturnType<typeof result.current.pickAndSend>> = [];
    await act(async () => {
      recap = await result.current.pickAndSend(onPickError, "media");
    });

    expect(sendMessageMock).toHaveBeenCalledTimes(2);
    expect(recap).toHaveLength(1);
    expect(recap[0]?.fileName).toBe("b.jpg");
  });

  it("garde le message d'un refus de l'API, plutôt que la panne générique", async () => {
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("a.jpg")] });
    requestUrlMock.mockRejectedValue(new ApiError(409, "Conversation fermée", null));
    const { result } = setup();

    let recap: MediaRecapLine[] = [];
    await act(async () => {
      recap = await result.current.pickAndSend(onPickError, "media");
    });

    expect(recap).toEqual([
      expect.objectContaining({ reason: { message: "Conversation fermée" } }),
    ]);
  });

  /**
   * Le refus de la galerie précède tout envoi : il passe par le rappel d'erreur, pas par un
   * récapitulatif — il n'y a aucun fichier à nommer.
   */
  it("signale à part le refus d'accès à la galerie", async () => {
    permissionMock.mockResolvedValue({ granted: false });
    const { result } = setup();

    let recap: Awaited<ReturnType<typeof result.current.pickAndSend>> = [];
    await act(async () => {
      recap = await result.current.pickAndSend(onPickError, "media");
    });

    expect(onPickError).toHaveBeenCalledWith("messages.media.permission");
    expect(recap).toEqual([]);
    expect(launchLibraryMock).not.toHaveBeenCalled();
  });

  // Annuler n'est PAS une erreur : rien ne part, rien ne s'affiche.
  it("ne dit rien quand la sélection est annulée", async () => {
    launchLibraryMock.mockResolvedValue({ canceled: true });
    const { result } = setup();

    let recap: Awaited<ReturnType<typeof result.current.pickAndSend>> = [];
    await act(async () => {
      recap = await result.current.pickAndSend(onPickError, "media");
    });

    expect(recap).toEqual([]);
    expect(onPickError).not.toHaveBeenCalled();
    expect(requestUrlMock).not.toHaveBeenCalled();
  });

  it("nomme le média en cours d'envoi, puis s'éteint", async () => {
    launchLibraryMock.mockResolvedValue({
      canceled: false,
      assets: [asset("a.jpg"), asset("b.jpg")],
    });
    const release: Array<() => void> = [];
    uploadFileMock.mockImplementation(() => new Promise<void>((r) => release.push(r)));
    const { result } = setup();

    let batchDone: Promise<unknown> = Promise.resolve();
    await act(async () => {
      batchDone = result.current.pickAndSend(onPickError, "media");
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
    await waitFor(() => expect(result.current.step?.index).toBe(2));

    await act(async () => {
      release[1]?.();
      await batchDone;
    });
    expect(result.current.step).toBeNull();
    expect(result.current.isUploading).toBe(false);
  });

  it("envoie une note vocale sans ouvrir la galerie", async () => {
    prepareAudioMock.mockReturnValue({
      type: MessageType.AUDIO,
      uri: "file://note.m4a",
      fileName: "note.m4a",
      mimeType: "audio/m4a",
      size: 500,
      durationSeconds: 9,
    });
    const { result } = setup();

    act(() => result.current.recordAndSend({ uri: "file://note.m4a", durationSeconds: 9 }));

    await waitFor(() => expect(sendMessageMock).toHaveBeenCalledOnce());
    expect(launchLibraryMock).not.toHaveBeenCalled();
    expect(sendMessageMock.mock.calls[0]?.[1]).toMatchObject({ continuesBatch: false });
  });

  // Une note vocale enregistrée depuis un débrief part au titre de son écran, pas du sélecteur.
  it("transmet le titre imposé par l'écran (#343)", () => {
    renderHook(() => useSendMessageMedia(CONVERSATION_ID, { pinned: "coach" }), { wrapper });

    expect(useExercisedCapability).toHaveBeenLastCalledWith("coach");
  });

  /** #309 : un média envoyé change l'aperçu du fil dans la liste du coach, comme un texte. */
  it("invalide la liste des fils après l'envoi, pas le fil de l'athlète", async () => {
    const queryClient = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    queryClient.setQueryData(messageKeys.conversations(null), []);
    queryClient.setQueryData(messageKeys.conversationWithCoach("coach_1"), { id: CONVERSATION_ID });
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("bloc.jpg")] });
    const { result } = renderHook(() => useSendMessageMedia(CONVERSATION_ID), {
      wrapper: ({ children }: Readonly<{ children: ReactNode }>) => (
        <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
      ),
    });

    await act(() => result.current.pickAndSend(onPickError, "media"));

    expect(queryClient.getQueryState(messageKeys.conversations(null))?.isInvalidated).toBe(true);
    expect(
      queryClient.getQueryState(messageKeys.conversationWithCoach("coach_1"))?.isInvalidated,
    ).toBe(false);
  });

  it("porte l'échec d'une note vocale à part, là où le lot a son récapitulatif", async () => {
    prepareAudioMock.mockImplementation(() => {
      throw new Error("trop longue");
    });
    const { result } = setup();

    act(() => result.current.recordAndSend({ uri: "file://note.m4a", durationSeconds: 9 }));

    await waitFor(() => expect(result.current.audioError).toBeInstanceOf(Error));
  });

  it("signale une galerie en panne par l'échec générique", async () => {
    launchLibraryMock.mockRejectedValue(new Error("galerie"));
    const { result } = setup();

    await act(() => result.current.pickAndSend(onPickError, "media"));

    expect(onPickError).toHaveBeenCalledWith("messages.media.uploadError");
  });
});

/**
 * Ce que dit chaque échec d'un fichier du lot. Les deux pannes du stockage ne se confondent pas :
 * « vérifie ta connexion » sur une signature refusée enverrait chercher la panne au mauvais endroit.
 */
describe("useSendMessageMedia — la raison d'un fichier refusé", () => {
  async function recapOf(failure: unknown, fileName: string | null = "a.jpg") {
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset(fileName)] });
    uploadFileMock.mockRejectedValue(failure);
    const { result } = setup();
    let recap: Awaited<ReturnType<typeof result.current.pickAndSend>> = [];
    await act(async () => {
      recap = await result.current.pickAndSend(onPickError, "media");
    });
    return recap;
  }

  it.each([
    ["injoignable", "unreachable", { kind: "unreachable" }, "messages.media.storageUnreachable"],
    [
      "refusant l'envoi",
      "rejected",
      { kind: "status", status: 403 },
      "messages.media.storageRejected",
    ],
  ] as const)("nomme un stockage %s", async (_, reason, failure, key) => {
    const { StorageUploadError } = await import("@/shared/lib/upload");

    const recap = await recapOf(new StorageUploadError(reason, failure));

    expect(recap[0]?.reason).toEqual({ key, params: {} });
  });

  it("garde la clé d'un refus métier, paramètres compris", async () => {
    const { MediaRejectedError } = await import("@/shared/util/media.util");
    prepareMediaMock.mockRejectedValue(
      new MediaRejectedError("messages.media.tooLarge", { max: 50 }),
    );
    launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("a.jpg")] });
    const { result } = setup();

    let recap: Awaited<ReturnType<typeof result.current.pickAndSend>> = [];
    await act(async () => {
      recap = await result.current.pickAndSend(onPickError, "media");
    });

    expect(recap[0]?.reason).toEqual({ key: "messages.media.tooLarge", params: { max: 50 } });
  });

  /** Sans nom d'origine, la ligne existe quand même : c'est l'écran qui la nommera. */
  it("rend la ligne d'un fichier sans nom sans en inventer un", async () => {
    const recap = await recapOf(new Error("réseau"), null);

    expect(recap).toHaveLength(1);
    expect(recap[0]?.fileName).toBeNull();
  });

  describe("les fichiers PDF (#771)", () => {
    it("ouvre le sélecteur sur les seuls PDF, puis envoie la copie au poids mesuré", async () => {
      pickFileMock.mockResolvedValue({ canceled: false, assets: [pickedFile("plan.pdf")] });
      const { result } = setup();

      let recap: unknown[] = [];
      await act(async () => {
        recap = await result.current.pickAndSend(onPickError, "file");
      });

      expect(pickFileMock).toHaveBeenCalledWith({ type: ["application/pdf"], multiple: true });
      expect(launchLibraryMock).not.toHaveBeenCalled();
      // Rien à compresser : un PDF part tel quel.
      expect(prepareMediaMock).not.toHaveBeenCalled();
      expect(fileSizeMock).toHaveBeenCalledWith("file:///cache/DocumentPicker/plan.pdf");
      // Le poids de la copie, et non les 2 000 octets que le fournisseur annonçait : c'est elle
      // que le storage reçoit, au poids signé.
      const descriptor = {
        type: MessageType.FILE,
        fileName: "plan.pdf",
        mimeType: "application/pdf",
        size: 1_000,
      };
      expect(requestUrlMock).toHaveBeenCalledWith(CONVERSATION_ID, descriptor, null);
      expect(uploadFileMock).toHaveBeenCalledWith(
        "https://signed",
        "file:///cache/DocumentPicker/plan.pdf",
        "application/pdf",
      );
      expect(sendMessageMock).toHaveBeenCalledWith(
        CONVERSATION_ID,
        { ...descriptor, storagePath: "k/1", continuesBatch: false },
        null,
      );
      expect(recap).toEqual([]);
    });

    it("efface chaque copie du sélecteur à la fin du lot, envoyée ou refusée", async () => {
      pickFileMock.mockResolvedValue({
        canceled: false,
        assets: [pickedFile("plan.pdf"), pickedFile("photo.png", "image/png")],
      });
      const { result } = setup();

      await act(() => result.current.pickAndSend(onPickError, "file"));

      expect(discardPickedMock).toHaveBeenCalledWith("file:///cache/DocumentPicker/plan.pdf");
      expect(discardPickedMock).toHaveBeenCalledWith("file:///cache/DocumentPicker/photo.png");
    });

    it("ne touche pas aux fichiers de la galerie", async () => {
      launchLibraryMock.mockResolvedValue({ canceled: false, assets: [asset("a.jpg")] });
      const { result } = setup();

      await act(() => result.current.pickAndSend(onPickError, "media"));

      expect(discardPickedMock).not.toHaveBeenCalled();
    });

    it("ne dit rien d'une sélection annulée", async () => {
      pickFileMock.mockResolvedValue({ canceled: true, assets: null });
      const { result } = setup();

      await act(() => result.current.pickAndSend(onPickError, "file"));

      expect(requestUrlMock).not.toHaveBeenCalled();
      expect(onPickError).not.toHaveBeenCalled();
    });

    it.each([
      [
        "un fichier qui n'est pas un PDF",
        pickedFile("photo.png", "image/png"),
        1_000,
        "messages.media.unsupported",
      ],
      ["un fichier illisible", pickedFile("vide.pdf"), 0, "messages.media.unreadable"],
      [
        "un fichier trop lourd",
        pickedFile("gros.pdf"),
        21 * 1024 * 1024,
        "messages.media.fileTooBig",
      ],
    ])("refuse %s avant tout envoi, et le dit sur sa ligne", async (_case, file, size, key) => {
      fileSizeMock.mockReturnValue(size);
      pickFileMock.mockResolvedValue({ canceled: false, assets: [file] });
      const { result } = setup();

      let recap: MediaRecapLine[] = [];
      await act(async () => {
        recap = await result.current.pickAndSend(onPickError, "file");
      });

      expect(requestUrlMock).not.toHaveBeenCalled();
      expect(recap).toEqual([
        expect.objectContaining({ fileName: file.name, reason: expect.objectContaining({ key }) }),
      ]);
    });

    it("dit l'échec du sélecteur lui-même à part, sans récapitulatif", async () => {
      pickFileMock.mockRejectedValue(new Error("sélecteur indisponible"));
      const { result } = setup();

      await act(() => result.current.pickAndSend(onPickError, "file"));

      expect(onPickError).toHaveBeenCalledWith("messages.media.uploadError");
    });
  });
});
