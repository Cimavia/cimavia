import { MediaType, type SessionFeedbackDto } from "@cmv/shared";
import { onlineManager } from "@tanstack/react-query";
import { act, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FeedbackMediaSection } from "@/feature/feedback/component/FeedbackMediaSection";
import {
  pickFeedbackAssets,
  useAddFeedbackAudio,
  useAddFeedbackMedia,
  useDeleteFeedbackMedia,
} from "@/feature/feedback/hook/useFeedbackMedia";
import { CmvButton, type RecordedAudio } from "@/shared/component";
import { ApiError } from "@/shared/lib/api";
import { MediaRejectedError } from "@/shared/util/media.util";
import { press, pressButton, renderRn } from "@/test/render";

/**
 * Les trois hooks sont remplacés : leur transport (permission, compression, URL signée, upload) a
 * ses propres tests dans `useFeedbackMedia.test.tsx`. Ce qui s'éprouve ICI est ce que la section
 * ajoute par-dessus — la préséance des messages d'erreur, le récapitulatif d'un lot partiel, et ce
 * qu'elle transmet au `MediaPicker`.
 */
vi.mock("@/feature/feedback/hook/useFeedbackMedia", () => ({
  pickFeedbackAssets: vi.fn(),
  useAddFeedbackMedia: vi.fn(),
  useAddFeedbackAudio: vi.fn(),
  useDeleteFeedbackMedia: vi.fn(),
}));

const addAssets = vi.fn();
const removeReset = vi.fn();
const clearAudioError = vi.fn();

beforeEach(() => {
  addAssets.mockResolvedValue([]);
  vi.mocked(useAddFeedbackMedia).mockReturnValue({
    addAssets,
    isUploading: false,
    step: null,
    progress: 0,
  } as unknown as ReturnType<typeof useAddFeedbackMedia>);
  vi.mocked(useAddFeedbackAudio).mockReturnValue({
    send: vi.fn(),
    clearError: clearAudioError,
    isPending: false,
    error: null,
    progress: 0,
  } as unknown as ReturnType<typeof useAddFeedbackAudio>);
  vi.mocked(useDeleteFeedbackMedia).mockReturnValue({
    mutate: vi.fn(),
    reset: removeReset,
    isPending: false,
    error: null,
  } as unknown as ReturnType<typeof useDeleteFeedbackMedia>);
});

/**
 * Seul `CmvAudioRecorder` est remplacé, par deux boutons : « démarrer » lance une capture à la
 * main, « enregistrer » rend un audio tout fait. Le vrai a besoin d'un micro :
 * `useAudioRecorderState` ne peut pas basculer en enregistrement sous un runtime sans pont natif,
 * donc `onRecorded` serait hors d'atteinte. Ce qui s'éprouve ici est ce que la SECTION fait d'une
 * capture et d'une note vocale rendue, pas la façon dont le micro les produit.
 *
 * « enregistrer » sans « démarrer » est une note RELAYÉE au plafond (#856) : elle arrive pendant
 * une capture déjà lancée.
 */
vi.mock("@/shared/component", async (importOriginal) => ({
  ...(await importOriginal<Record<string, unknown>>()),
  CmvAudioRecorder: ({
    onRecorded,
    onRecordingChange,
  }: {
    onRecorded: (audio: RecordedAudio) => void;
    onRecordingChange?: (recording: boolean) => void;
  }) => (
    <>
      <CmvButton label="démarrer" onPress={() => onRecordingChange?.(true)} />
      <CmvButton
        label="enregistrer"
        onPress={() => onRecorded({ uri: "file:///note.m4a", durationSeconds: 3 })}
      />
    </>
  ),
}));

/** Un débrief sans média : les quotas partent alors du maximum. */
const emptyFeedback = { id: "fb-1", media: [] } as unknown as SessionFeedbackDto;

/** Deux photos rattachées — de quoi vérifier que c'est bien LA tuile pressée qui part. */
const twoPhotos = {
  id: "fb-1",
  media: [
    { id: "p-1", type: MediaType.IMAGE, url: "https://x/1.jpg", durationSeconds: null },
    { id: "p-2", type: MediaType.IMAGE, url: "https://x/2.jpg", durationSeconds: null },
  ],
} as unknown as SessionFeedbackDto;

/** Un débrief dont les 20 photos et les 10 vidéos sont prises. */
const fullFeedback = {
  id: "fb-1",
  media: [
    ...Array.from({ length: 20 }, (_, i) => ({ id: `p${i}`, type: MediaType.IMAGE })),
    ...Array.from({ length: 10 }, (_, i) => ({ id: `v${i}`, type: MediaType.VIDEO })),
  ],
} as unknown as SessionFeedbackDto;

describe("FeedbackMediaSection", () => {
  it("dit le refus de la galerie sans rien envoyer", async () => {
    vi.mocked(pickFeedbackAssets).mockRejectedValue(
      new MediaRejectedError("feedback.media.permission"),
    );
    const { container, findByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    pressButton(container, "feedback.media.addMedia");

    expect(await findByText("feedback.media.permission")).toBeTruthy();
    expect(addAssets).not.toHaveBeenCalled();
  });

  it("retombe sur le message générique quand le refus n'est pas métier", async () => {
    vi.mocked(pickFeedbackAssets).mockRejectedValue(new Error("boom"));
    const { container, findByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    pressButton(container, "feedback.media.addMedia");

    expect(await findByText("feedback.media.uploadError")).toBeTruthy();
  });

  it("ne dit RIEN quand la sélection est annulée — ce n'est pas une erreur", async () => {
    vi.mocked(pickFeedbackAssets).mockResolvedValue([]);
    const { container, queryByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    pressButton(container, "feedback.media.addMedia");

    await waitFor(() => {
      expect(vi.mocked(pickFeedbackAssets)).toHaveBeenCalled();
    });
    expect(queryByText("feedback.media.uploadError")).toBeNull();
    expect(addAssets).not.toHaveBeenCalled();
  });

  it("liste média par média ce qui n'a pas été joint", async () => {
    vi.mocked(pickFeedbackAssets).mockResolvedValue([{ uri: "file:///a.jpg" }] as never);
    addAssets.mockResolvedValue([
      {
        id: "0",
        fileName: "trop-lourde.mp4",
        reason: { key: "feedback.media.videoTooBig", params: {} },
      },
      { id: "1", fileName: null, reason: { message: "le serveur a refusé ce fichier" } },
    ]);
    const { container, findByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    pressButton(container, "feedback.media.addMedia");

    expect(await findByText(/trop-lourde\.mp4/)).toBeTruthy();
    // Un média sans nom garde sa ligne : c'est le libellé qui manque, pas le refus.
    expect(await findByText(/le serveur a refusé ce fichier/)).toBeTruthy();
  });

  it("borne le lot aux places restantes, tous types confondus", async () => {
    vi.mocked(pickFeedbackAssets).mockResolvedValue([]);
    const { container } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    pressButton(container, "feedback.media.addMedia");

    // 20 photos + 10 vidéos : la galerie ne doit pas laisser en choisir davantage.
    await waitFor(() => {
      expect(vi.mocked(pickFeedbackAssets)).toHaveBeenCalledWith(30);
    });
  });

  it("ferme l'ajout quand les quotas photo et vidéo sont épuisés", () => {
    const { container } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={fullFeedback} />,
    );

    pressButton(container, "feedback.media.addMedia");

    expect(vi.mocked(pickFeedbackAssets)).not.toHaveBeenCalled();
  });

  it("garde le message de l'API quand elle refuse le fichier", () => {
    vi.mocked(useAddFeedbackAudio).mockReturnValue({
      send: vi.fn(),
      clearError: clearAudioError,
      isPending: false,
      error: new ApiError(409, "le serveur a refusé ce fichier", null),
      progress: 0,
    } as unknown as ReturnType<typeof useAddFeedbackAudio>);

    const { queryByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    // Un refus métier porte sa clé i18n ; un refus de l'API garde son message.
    expect(queryByText("le serveur a refusé ce fichier")).not.toBeNull();
  });

  it("dit la clé du refus quand l'échec vient d'une règle métier", () => {
    vi.mocked(useAddFeedbackAudio).mockReturnValue({
      send: vi.fn(),
      clearError: clearAudioError,
      isPending: false,
      error: new MediaRejectedError("feedback.media.audioTooBig"),
      progress: 0,
    } as unknown as ReturnType<typeof useAddFeedbackAudio>);

    const { queryByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    expect(queryByText("feedback.media.audioTooBig")).not.toBeNull();
  });

  /**
   * Une note vocale ou un retrait lancés hors ligne attendent le réseau sans échouer (#948). La
   * pause de la mutation est posée à la main : c'est la LIGNE qu'on éprouve ici, sur le réseau que
   * lit TanStack Query.
   */
  describe("envoi en attente du réseau (#948)", () => {
    afterEach(() => {
      act(() => onlineManager.setOnline(true));
    });

    function pause(which: "audio" | "removal") {
      if (which === "audio") {
        vi.mocked(useAddFeedbackAudio).mockReturnValue({
          send: vi.fn(),
          clearError: clearAudioError,
          isPending: true,
          isPaused: true,
          error: null,
          progress: 0,
        } as unknown as ReturnType<typeof useAddFeedbackAudio>);
      } else {
        vi.mocked(useDeleteFeedbackMedia).mockReturnValue({
          mutate: vi.fn(),
          reset: removeReset,
          isPending: true,
          isPaused: true,
          error: null,
        } as unknown as ReturnType<typeof useDeleteFeedbackMedia>);
      }
    }

    it.each([
      ["une note vocale", "audio", "common.awaitingNetwork"],
      ["un retrait", "removal", "feedback.media.removeAwaitingNetwork"],
    ] as const)("dit qu'%s lancé hors ligne se fera au retour du réseau", (_, which, line) => {
      pause(which);
      act(() => onlineManager.setOnline(false));

      const { queryByText } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      expect(queryByText(line)).not.toBeNull();
    });

    /**
     * `reset` remet l'observateur au repos : la ligne s'éteignait, le retrait en attente partait
     * quand même au retour du réseau. Un nouveau geste n'efface que l'ÉCHEC d'un retrait.
     */
    it("garde un retrait en attente quand un autre geste commence", async () => {
      pause("removal");
      act(() => onlineManager.setOnline(false));
      vi.mocked(pickFeedbackAssets).mockResolvedValue([]);
      const { container } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      pressButton(container, "démarrer");
      pressButton(container, "feedback.media.addMedia");

      await waitFor(() => expect(vi.mocked(pickFeedbackAssets)).toHaveBeenCalled());
      expect(removeReset).not.toHaveBeenCalled();
    });
  });

  describe("retrait refusé (#366)", () => {
    function failRemoval(error: unknown) {
      vi.mocked(useDeleteFeedbackMedia).mockReturnValue({
        mutate: vi.fn(),
        reset: removeReset,
        isPending: false,
        isError: true,
        error,
      } as unknown as ReturnType<typeof useDeleteFeedbackMedia>);
    }

    // Panne réseau, 5xx : rien d'actionnable côté API, c'est le retrait qui se nomme — pas
    // « L'envoi a échoué », qui parlerait d'un ajout.
    it.each([
      ["une panne réseau", new Error("Network request failed")],
      ["une erreur du storage", new ApiError(500, "Internal server error", null)],
    ])("dit l'échec du retrait sur %s", (_, error) => {
      failRemoval(error);

      const { queryByText } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      expect(queryByText("feedback.media.removeError")).not.toBeNull();
      expect(queryByText("feedback.media.uploadError")).toBeNull();
    });

    it("garde le message de l'API quand elle a de quoi le dire", () => {
      failRemoval(new ApiError(404, "Média introuvable", null));

      const { queryByText } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      expect(queryByText("Média introuvable")).not.toBeNull();
      expect(queryByText("feedback.media.removeError")).toBeNull();
    });

    // Avant #366, une note vocale ratée plus tôt masquait l'échec du retrait.
    it("ne se laisse pas masquer par l'échec d'une note vocale", () => {
      vi.mocked(useAddFeedbackAudio).mockReturnValue({
        send: vi.fn(),
        clearError: clearAudioError,
        isPending: false,
        error: new MediaRejectedError("feedback.media.audioTooLong"),
        progress: 0,
      } as unknown as ReturnType<typeof useAddFeedbackAudio>);
      failRemoval(new Error("Network request failed"));

      const { queryByText } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      expect(queryByText("feedback.media.audioTooLong")).not.toBeNull();
      expect(queryByText("feedback.media.removeError")).not.toBeNull();
    });

    it("ne dit rien tant que le retrait n'a pas échoué", () => {
      const { queryByText } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      expect(queryByText("feedback.media.removeError")).toBeNull();
    });

    // La session perdue est l'affaire de `SessionGuard` (#439) : « vérifie ta connexion » mentirait.
    it("se tait sur un 401", () => {
      failRemoval(new ApiError(401, "Unauthorized", null));

      const { queryByText } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      expect(queryByText("feedback.media.removeError")).toBeNull();
      expect(queryByText("Unauthorized")).toBeNull();
    });

    // Sans ça, « Le retrait a échoué » survivait à tout jusqu'au retrait suivant.
    it.each([
      ["l'ajout de photos", "feedback.media.addMedia"],
      ["une capture au micro", "démarrer"],
    ])("s'efface au geste suivant : %s", async (_, button) => {
      vi.mocked(pickFeedbackAssets).mockResolvedValue([]);
      failRemoval(new Error("Network request failed"));
      const { container } = renderRn(
        <FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />,
      );

      pressButton(container, button);

      await waitFor(() => expect(removeReset).toHaveBeenCalledTimes(1));
    });
  });

  it("rattache la note vocale que l'enregistreur lui rend", () => {
    const send = vi.fn();
    vi.mocked(useAddFeedbackAudio).mockReturnValue({
      send,
      clearError: clearAudioError,
      isPending: false,
      error: null,
      progress: 0,
    } as unknown as ReturnType<typeof useAddFeedbackAudio>);
    const { container } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    pressButton(container, "enregistrer");

    expect(send).toHaveBeenCalledWith({ uri: "file:///note.m4a", durationSeconds: 3 });
  });

  it("efface le refus de la galerie et l'échec d'une note dès qu'une capture démarre", async () => {
    vi.mocked(pickFeedbackAssets).mockRejectedValue(
      new MediaRejectedError("feedback.media.permission"),
    );
    const { container, findByText, queryByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );
    pressButton(container, "feedback.media.addMedia");
    expect(await findByText("feedback.media.permission")).toBeTruthy();

    pressButton(container, "démarrer");

    // Le refus portait sur la GALERIE : le laisser affiché pendant la capture ferait croire que la
    // note vocale a échoué.
    expect(queryByText("feedback.media.permission")).toBeNull();
    expect(clearAudioError).toHaveBeenCalledOnce();
  });

  // #858 : une note relayée au plafond arrive pendant une capture déjà lancée. L'échec d'envoi de
  // la note d'avant doit rester dit — l'Athlete la croirait partie.
  it("n'efface rien quand une note relayée arrive", async () => {
    vi.mocked(pickFeedbackAssets).mockRejectedValue(
      new MediaRejectedError("feedback.media.permission"),
    );
    const { container, findByText, queryByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );
    pressButton(container, "feedback.media.addMedia");
    expect(await findByText("feedback.media.permission")).toBeTruthy();
    // Le geste galerie a remis le retrait à zéro ; seule compte la suite.
    removeReset.mockClear();

    pressButton(container, "enregistrer");

    expect(queryByText("feedback.media.permission")).not.toBeNull();
    expect(clearAudioError).not.toHaveBeenCalled();
    expect(removeReset).not.toHaveBeenCalled();
  });

  /**
   * Un seul avancement à l'écran : celui de l'envoi en cours. Une note vocale au repos ne doit pas
   * couvrir le lot de photos qui peine à partir.
   */
  it("suit l'envoi des photos plutôt que la note vocale au repos", () => {
    vi.mocked(useAddFeedbackMedia).mockReturnValue({
      addAssets,
      isUploading: true,
      step: null,
      progress: 40,
      retry: { attempt: 2, maxAttempts: 6 },
    } as unknown as ReturnType<typeof useAddFeedbackMedia>);
    const { queryByText } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );

    expect(queryByText("feedback.media.retrying")).not.toBeNull();
  });

  it("retire le média que l'athlète désigne, et lui seul", () => {
    const mutate = vi.fn();
    vi.mocked(useDeleteFeedbackMedia).mockReturnValue({
      mutate,
      reset: removeReset,
      isPending: false,
      error: null,
    } as unknown as ReturnType<typeof useDeleteFeedbackMedia>);
    const { container } = renderRn(<FeedbackMediaSection sessionId="ss-1" feedback={twoPhotos} />);

    // Deux tuiles, donc deux boutons « retirer » : c'est celui de la SECONDE qu'on presse.
    const removes = within(container).getAllByText("feedback.media.remove");
    press(removes[1] as Element);

    expect(mutate).toHaveBeenCalledWith("p-2");
  });

  it("part du maximum quand aucun débrief n'existe encore", async () => {
    vi.mocked(pickFeedbackAssets).mockResolvedValue([]);
    const { container } = renderRn(<FeedbackMediaSection sessionId="ss-1" feedback={null} />);

    pressButton(container, "feedback.media.addMedia");

    await waitFor(() => {
      expect(vi.mocked(pickFeedbackAssets)).toHaveBeenCalledWith(30);
    });
  });
});

/**
 * Ces quatre-là sont passées à `sendMediaBatch` (@cmv/shared) et jamais appelées par la section
 * elle-même : c'est le lot qui les invoque, sur chaque média qu'il écarte. Elles décident du
 * LIBELLÉ que l'athlète lit, et c'est exactement là qu'un défaut a déjà été trouvé — le débrief
 * mobile nommait `photoTooBig` ce que la messagerie et le web appelaient `imageTooBig`, si bien
 * qu'un même refus portait deux noms. On les récupère telles qu'elles ont été transmises, puis on
 * les appelle.
 */
describe("FeedbackMediaSection — ce que la section dicte au lot", () => {
  async function batchOptions() {
    vi.mocked(pickFeedbackAssets).mockResolvedValue([{ uri: "file:///a.jpg" }] as never);
    const { container } = renderRn(
      <FeedbackMediaSection sessionId="ss-1" feedback={emptyFeedback} />,
    );
    pressButton(container, "feedback.media.addMedia");
    await waitFor(() => {
      expect(addAssets).toHaveBeenCalled();
    });
    return addAssets.mock.calls[0]?.[0] as {
      nameOf: (asset: { fileName?: string | null }) => string | null;
      rejectedReason: (rejection: { kind: MediaType }) => { key: string };
      failureReason: (error: unknown) => { key?: string; message?: string };
    };
  }

  it("nomme un média par son nom de fichier, et `null` quand il n'en a pas", async () => {
    const { nameOf } = await batchOptions();
    expect(nameOf({ fileName: "photo.jpg" })).toBe("photo.jpg");
    // `null` et non `""` : le libellé est INDISPONIBLE, ce n'est pas un nom vide (règle dure n°5).
    expect(nameOf({ fileName: null })).toBeNull();
  });

  it("distingue le quota vidéo du quota photo dans le refus", async () => {
    const { rejectedReason } = await batchOptions();
    expect(rejectedReason({ kind: MediaType.VIDEO }).key).toBe("feedback.media.noSlotVideo");
    expect(rejectedReason({ kind: MediaType.IMAGE }).key).toBe("feedback.media.noSlotImage");
  });

  it("garde le message d'un refus de l'API, la clé pour un refus métier", async () => {
    const { failureReason } = await batchOptions();
    expect(failureReason(new MediaRejectedError("feedback.media.videoTooBig")).key).toBe(
      "feedback.media.videoTooBig",
    );
    expect(failureReason(new ApiError(413, "trop lourd pour le serveur", null)).message).toBe(
      "trop lourd pour le serveur",
    );
    // Une panne muette retombe sur le message générique plutôt que sur une ligne vide — un 5xx
    // aussi, dont le message s'adresse aux logs (#649).
    expect(failureReason(new Error("boom")).key).toBe("feedback.media.uploadError");
    expect(failureReason(new ApiError(500, "Internal server error", null)).key).toBe(
      "feedback.media.uploadError",
    );
  });
});
