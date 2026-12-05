import { ApiError, MediaType, VIDEO_TARGET_BITRATE_BPS } from "@cmv/shared";
import * as Sentry from "@sentry/react-native";
import type { ImagePickerAsset } from "expo-image-picker";
import type { TFunction } from "i18next";
import { Video } from "react-native-compressor";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FEEDBACK_MEDIA_PROFILE } from "@/feature/feedback/constant";
import { MESSAGE_MEDIA_PROFILE } from "@/feature/message/constant";
import {
  MediaRejectedError,
  mediaErrorMessage,
  prepareAudio,
  prepareMedia,
  releasePreparedMedia,
} from "./media.util";

/**
 * Les deux modules natifs sont déjà coupés par `test/native.tsx`, mais avec des valeurs FIXES
 * (`size = 0`, `manipulate` qui ne rend rien). Ici on les redéclare pour pouvoir les PILOTER : la
 * taille mesurée est précisément ce que ce module décide d'accepter ou de refuser.
 */
const { fileSizes, deleted, undeletable, missing, resize, saveAsync } = vi.hoisted(() => ({
  fileSizes: new Map<string, number | null>(),
  // Les fichiers effacés : une copie réencodée doit partir, l'original de la galerie jamais.
  deleted: [] as string[],
  // Les fichiers dont l'effacement lève, comme un fichier que l'OS a déjà repris.
  undeletable: new Set<string>(),
  // Les fichiers qui n'existent plus sur l'appareil.
  missing: new Set<string>(),
  resize: vi.fn(),
  saveAsync: vi.fn(),
}));

vi.mock("expo-file-system", () => ({
  File: class {
    size: number | null;
    exists: boolean;
    constructor(readonly uri: string) {
      this.exists = !missing.has(uri);
      this.size = fileSizes.has(uri) ? (fileSizes.get(uri) ?? null) : 0;
    }
    delete() {
      if (undeletable.has(this.uri)) throw new Error("fichier introuvable");
      deleted.push(this.uri);
    }
  },
}));

vi.mock("expo-image-manipulator", () => ({
  // La chaîne est fluide : `manipulate().resize()` rend le contexte, qu'on rend `renderAsync`.
  ImageManipulator: {
    manipulate: vi.fn(() => {
      const context = { resize };
      resize.mockReturnValue({ renderAsync: async () => ({ saveAsync }) });
      return context;
    }),
  },
  SaveFormat: { JPEG: "jpeg" },
}));

const COMPRESSED_URI = "file:///cache/compressed.jpg";

/**
 * `Partial` ne suffit pas sous `exactOptionalPropertyTypes` : plusieurs cas d'ici valent justement
 * de poser `undefined` EXPLICITEMENT — un asset sans nom, sans mime, sans durée — et c'est ce que
 * `Partial` refuse.
 */
type AssetOverride = { [K in keyof ImagePickerAsset]?: ImagePickerAsset[K] | undefined };

const photo = (over: AssetOverride = {}) =>
  ({
    type: "image",
    uri: "file:///dcim/source.heic",
    width: 4032,
    height: 3024,
    fileName: "voie-rouge-8a.heic",
    ...over,
  }) as ImagePickerAsset;

const video = (over: AssetOverride = {}) =>
  ({
    type: "video",
    uri: "file:///dcim/clip.mp4",
    mimeType: "video/mp4",
    duration: 12_000,
    fileName: "clip.mp4",
    width: 1920,
    height: 1080,
    ...over,
  }) as ImagePickerAsset;

/** Le refus attendu, lu sur la clé ET sur ses paramètres : c'est la phrase entière qui compte. */
async function rejection(run: () => unknown): Promise<MediaRejectedError> {
  try {
    await run();
  } catch (error) {
    if (error instanceof MediaRejectedError) return error;
    throw error;
  }
  throw new Error("aucun refus levé");
}

beforeEach(() => {
  fileSizes.clear();
  deleted.length = 0;
  undeletable.clear();
  missing.clear();
  saveAsync.mockResolvedValue({ uri: COMPRESSED_URI });
});

describe("prepareMedia — photo", () => {
  it("compresse en jpeg, garde le nom source et mesure la taille du fichier FINAL", async () => {
    fileSizes.set(COMPRESSED_URI, 400_000);

    const media = await prepareMedia(photo(), FEEDBACK_MEDIA_PROFILE);

    expect(media).toEqual({
      type: MediaType.IMAGE,
      uri: COMPRESSED_URI,
      fileName: "voie-rouge-8a.jpg",
      mimeType: "image/jpeg",
      size: 400_000,
      compressed: true,
    });
  });

  /**
   * Le nom source est ce que le coach LIT dans la galerie web du débrief. Un horodatage ne lui
   * dirait rien ; il n'a donc sa place que là où il n'y a pas de nom du tout.
   */
  it("horodate seulement quand l'asset n'a pas de nom, ou n'en a qu'une extension", async () => {
    const capture = await prepareMedia(photo({ fileName: undefined }), FEEDBACK_MEDIA_PROFILE);
    expect(capture.fileName).toMatch(/^photo-\d+\.jpg$/);

    const stripped = await prepareMedia(photo({ fileName: ".jpg" }), FEEDBACK_MEDIA_PROFILE);
    expect(stripped.fileName).toMatch(/^photo-\d+\.jpg$/);
  });

  /**
   * UNE seule dimension est contrainte, celle du plus grand côté : `expo-image-manipulator` garde
   * le ratio, et borner les deux déformerait la photo.
   */
  it("borne la largeur d'un paysage et la hauteur d'un portrait", async () => {
    await prepareMedia(photo({ width: 4032, height: 3024 }), FEEDBACK_MEDIA_PROFILE);
    expect(resize).toHaveBeenLastCalledWith({ width: 1600 });

    await prepareMedia(photo({ width: 3024, height: 4032 }), FEEDBACK_MEDIA_PROFILE);
    expect(resize).toHaveBeenLastCalledWith({ height: 1600 });
  });

  it("refuse une photo encore trop lourde APRÈS compression, en citant le plafond", async () => {
    fileSizes.set(COMPRESSED_URI, 200 * 1024 * 1024);

    const error = await rejection(() => prepareMedia(photo(), FEEDBACK_MEDIA_PROFILE));

    expect(error.reasonKey).toBe("feedback.media.imageTooBig");
    expect(error.params).toEqual({ max: 100 });
  });

  it("refuse un fichier dont la taille est illisible plutôt que d'en inventer une", async () => {
    fileSizes.set(COMPRESSED_URI, null);

    const error = await rejection(() => prepareMedia(photo(), FEEDBACK_MEDIA_PROFILE));

    expect(error.reasonKey).toBe("feedback.media.unreadable");
  });
});

const SOURCE_URI = "file:///dcim/clip.mp4";
const COPY_URI = "file:///cache/clip-720p.mp4";

describe("prepareMedia — vidéo", () => {
  beforeEach(() => {
    vi.mocked(Video.compress).mockResolvedValue(COPY_URI);
  });

  it("réencode un original de caméra en 720p, sans ses métadonnées, et mesure la COPIE", async () => {
    // 12 s à 64 Mbit/s : un original de Pixel, tel que mesuré en #809.
    fileSizes.set(SOURCE_URI, 96_000_000);
    fileSizes.set(COPY_URI, 4_500_000);

    const media = await prepareMedia(
      video({ duration: 11_400, mimeType: "video/quicktime", fileName: "clip.mov" }),
      MESSAGE_MEDIA_PROFILE,
    );

    expect(Video.compress).toHaveBeenCalledWith(
      SOURCE_URI,
      {
        compressionMethod: "manual",
        maxSize: 1280,
        bitrate: VIDEO_TARGET_BITRATE_BPS,
        preserveMetadata: false,
        progressDivider: 1,
      },
      expect.any(Function),
    );
    // Toujours un mp4 en sortie, sous le nom source.
    expect(media).toEqual({
      type: MediaType.VIDEO,
      uri: COPY_URI,
      fileName: "clip.mp4",
      mimeType: "video/mp4",
      size: 4_500_000,
      durationSeconds: 12,
      compressed: true,
    });
  });

  it("mesure le débit d'un clip court sur sa durée exacte, pas sur la durée arrondie", async () => {
    // 1,1 s à 5 Mbit/s : compté pour 2 s, le débit tomberait à 2,75 Mbit/s, sous la cible.
    fileSizes.set(SOURCE_URI, 687_500);
    fileSizes.set(COPY_URI, 400_000);

    const media = await prepareMedia(
      video({ width: 720, height: 1280, duration: 1_100 }),
      FEEDBACK_MEDIA_PROFILE,
    );

    expect(Video.compress).toHaveBeenCalled();
    // L'API, elle, reçoit toujours la durée arrondie à la seconde supérieure.
    expect(media).toMatchObject({ uri: COPY_URI, durationSeconds: 2 });
  });

  it("laisse partir telle quelle une vidéo déjà en 720p et légère", async () => {
    // 12 s à 2 Mbit/s.
    fileSizes.set(SOURCE_URI, 3_000_000);

    const media = await prepareMedia(video({ width: 1280, height: 720 }), MESSAGE_MEDIA_PROFILE);

    expect(Video.compress).not.toHaveBeenCalled();
    expect(media).toEqual({
      type: MediaType.VIDEO,
      uri: SOURCE_URI,
      fileName: "clip.mp4",
      mimeType: "video/mp4",
      size: 3_000_000,
      durationSeconds: 12,
      compressed: false,
    });
  });

  it("dit le début de la compression, puis son avancement en pourcents", async () => {
    fileSizes.set(SOURCE_URI, 96_000_000);
    vi.mocked(Video.compress).mockImplementation(async (_uri, _options, onProgress) => {
      onProgress?.(0.426);
      return COPY_URI;
    });
    const onCompress = vi.fn();

    await prepareMedia(video(), FEEDBACK_MEDIA_PROFILE, onCompress);

    expect(onCompress.mock.calls).toEqual([[0], [43]]);
  });

  it("tait l'avancement que le natif livre après avoir rendu la copie", async () => {
    fileSizes.set(SOURCE_URI, 96_000_000);
    let late: (ratio: number) => void = () => undefined;
    vi.mocked(Video.compress).mockImplementation(async (_uri, _options, onProgress) => {
      late = (ratio) => onProgress?.(ratio);
      return COPY_URI;
    });
    const onCompress = vi.fn();

    await prepareMedia(video(), FEEDBACK_MEDIA_PROFILE, onCompress);
    late(1);

    expect(onCompress.mock.calls).toEqual([[0]]);
  });

  it("envoie l'original quand l'encodeur échoue, et le dit à Sentry", async () => {
    fileSizes.set(SOURCE_URI, 96_000_000);
    vi.mocked(Video.compress).mockRejectedValue(new Error("codec indisponible"));

    const media = await prepareMedia(video(), MESSAGE_MEDIA_PROFILE);

    expect(media).toMatchObject({ uri: SOURCE_URI, size: 96_000_000, compressed: false });
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "Compression d'une vidéo en échec",
      expect.objectContaining({
        level: "warning",
        extra: { cause: "codec indisponible", maxLongSidePx: 1280, bitrateBps: 3_000_000 },
      }),
    );
  });

  it("envoie aussi l'original quand l'encodeur rejette sans dire pourquoi", async () => {
    fileSizes.set(SOURCE_URI, 96_000_000);
    vi.mocked(Video.compress).mockRejectedValue("échec natif");

    const media = await prepareMedia(video(), MESSAGE_MEDIA_PROFILE);

    expect(media).toMatchObject({ uri: SOURCE_URI, compressed: false });
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "Compression d'une vidéo en échec",
      expect.objectContaining({ extra: expect.objectContaining({ cause: null }) }),
    );
  });

  it("ne prend pas pour une copie l'original que l'encodeur rendrait tel quel", async () => {
    fileSizes.set(SOURCE_URI, 96_000_000);
    vi.mocked(Video.compress).mockResolvedValue(SOURCE_URI);

    const media = await prepareMedia(video(), MESSAGE_MEDIA_PROFILE);
    releasePreparedMedia(media);

    expect(media).toMatchObject({ uri: SOURCE_URI, compressed: false });
    expect(deleted).toEqual([]);
  });

  it("accepte un original au-delà du plafond une fois réduit sous lui", async () => {
    fileSizes.set(SOURCE_URI, 2000 * 1024 * 1024);
    fileSizes.set(COPY_URI, 60_000_000);

    const media = await prepareMedia(video({ duration: 170_000 }), MESSAGE_MEDIA_PROFILE);

    expect(media).toMatchObject({ uri: COPY_URI, size: 60_000_000 });
  });

  it("refuse une vidéo encore trop lourde après compression, en citant le plafond en MÉGAOCTETS, et efface la copie", async () => {
    fileSizes.set(SOURCE_URI, 3000 * 1024 * 1024);
    fileSizes.set(COPY_URI, 2000 * 1024 * 1024);

    const error = await rejection(() => prepareMedia(video(), MESSAGE_MEDIA_PROFILE));

    expect(error.reasonKey).toBe("messages.media.videoTooBig");
    expect(error.params).toEqual({ max: 1000 });
    expect(deleted).toEqual([COPY_URI]);
  });

  it("refuse l'original trop lourd quand l'encodeur échoue, sans rien effacer", async () => {
    fileSizes.set(SOURCE_URI, 2000 * 1024 * 1024);
    vi.mocked(Video.compress).mockRejectedValue(new Error("codec indisponible"));

    const error = await rejection(() => prepareMedia(video(), MESSAGE_MEDIA_PROFILE));

    expect(error.reasonKey).toBe("messages.media.videoTooBig");
    expect(error.params).toEqual({ max: 1000 });
    expect(deleted).toEqual([]);
  });

  /**
   * Le plancher de l'encodeur, l'audio recopié, un encodeur matériel au-delà de sa cible : la copie
   * d'une source déjà légère peut peser plus qu'elle. L'athlète enverrait plus lourd, et moins net.
   */
  it("envoie l'original quand la copie ne pèse pas moins que lui, et efface la copie", async () => {
    fileSizes.set(SOURCE_URI, 3_000_000);
    fileSizes.set(COPY_URI, 3_000_000);

    const media = await prepareMedia(video(), FEEDBACK_MEDIA_PROFILE);

    expect(media).toMatchObject({ uri: SOURCE_URI, size: 3_000_000, compressed: false });
    expect(deleted).toEqual([COPY_URI]);
  });

  it("envoie l'original quand la copie est illisible, l'efface et le dit à Sentry", async () => {
    fileSizes.set(SOURCE_URI, 96_000_000);
    fileSizes.set(COPY_URI, null);

    const media = await prepareMedia(video(), FEEDBACK_MEDIA_PROFILE);

    expect(media).toMatchObject({ uri: SOURCE_URI, size: 96_000_000, compressed: false });
    expect(deleted).toEqual([COPY_URI]);
    expect(Sentry.captureMessage).toHaveBeenCalledWith(
      "Compression d'une vidéo en échec",
      expect.objectContaining({
        extra: expect.objectContaining({ cause: "taille de la copie illisible" }),
      }),
    );
  });

  it("horodate une vidéo sans nom, copie ou original", async () => {
    fileSizes.set(SOURCE_URI, 96_000_000);
    const copy = await prepareMedia(video({ fileName: undefined }), MESSAGE_MEDIA_PROFILE);
    expect(copy.fileName).toMatch(/^video-\d+\.mp4$/);

    fileSizes.set(SOURCE_URI, 3_000_000);
    const original = await prepareMedia(
      video({ fileName: undefined, width: 1280, height: 720 }),
      MESSAGE_MEDIA_PROFILE,
    );
    expect(original.fileName).toMatch(/^video-\d+\.mp4$/);
  });

  it("refuse un format que le schéma n'accepte pas, et l'absence de format", async () => {
    const unknown = await rejection(() =>
      prepareMedia(video({ mimeType: "video/x-matroska" }), MESSAGE_MEDIA_PROFILE),
    );
    expect(unknown.reasonKey).toBe("messages.media.videoFormat");

    const absent = await rejection(() =>
      prepareMedia(video({ mimeType: undefined }), MESSAGE_MEDIA_PROFILE),
    );
    expect(absent.reasonKey).toBe("messages.media.videoFormat");
  });

  it("refuse une vidéo dont le picker ne donne pas la durée", async () => {
    const error = await rejection(() =>
      prepareMedia(video({ duration: undefined }), MESSAGE_MEDIA_PROFILE),
    );
    expect(error.reasonKey).toBe("messages.media.unreadable");
  });

  it("refuse une vidéo trop longue en citant le plafond en SECONDES", async () => {
    const error = await rejection(() =>
      prepareMedia(video({ duration: 240_000 }), MESSAGE_MEDIA_PROFILE),
    );

    expect(error.reasonKey).toBe("messages.media.videoTooLong");
    expect(error.params).toEqual({ max: 180 });
  });

  /**
   * La durée est connue de l'asset ; la taille et la compression demandent le fichier. Contrôler
   * la durée d'abord évite de réencoder une vidéo qu'on refusera de toute façon.
   */
  it("ne mesure ni ne réencode une vidéo déjà trop longue", async () => {
    fileSizes.set(SOURCE_URI, 2000 * 1024 * 1024);

    const error = await rejection(() =>
      prepareMedia(video({ duration: 240_000 }), MESSAGE_MEDIA_PROFILE),
    );

    expect(error.reasonKey).toBe("messages.media.videoTooLong");
    expect(Video.compress).not.toHaveBeenCalled();
  });
});

describe("releasePreparedMedia", () => {
  it("efface la copie réencodée, jamais un fichier qui n'en est pas une", () => {
    releasePreparedMedia({ uri: COPY_URI, compressed: true });
    releasePreparedMedia({ uri: SOURCE_URI, compressed: false });
    releasePreparedMedia({ uri: "file:///cache/note.m4a" });

    expect(deleted).toEqual([COPY_URI]);
  });

  it("efface le jpeg qu'une photo préparée a laissé dans le cache", async () => {
    fileSizes.set(COMPRESSED_URI, 400_000);

    releasePreparedMedia(await prepareMedia(photo(), FEEDBACK_MEDIA_PROFILE));

    expect(deleted).toEqual([COMPRESSED_URI]);
  });

  it("laisse une copie que l'OS a déjà reprise", () => {
    missing.add(COPY_URI);

    releasePreparedMedia({ uri: COPY_URI, compressed: true });

    expect(deleted).toEqual([]);
  });

  it("ne lève pas quand la copie ne peut pas être effacée", () => {
    undeletable.add(COPY_URI);

    expect(() => releasePreparedMedia({ uri: COPY_URI, compressed: true })).not.toThrow();
  });
});

describe("prepareAudio", () => {
  const recorded = { uri: "file:///cache/note.m4a", durationSeconds: 42 };

  it("nomme la note vocale, la mesure et reporte la durée déclarée par l'enregistreur", () => {
    fileSizes.set(recorded.uri, 900_000);

    const media = prepareAudio(recorded, FEEDBACK_MEDIA_PROFILE);

    expect(media).toMatchObject({
      type: MediaType.AUDIO,
      uri: recorded.uri,
      mimeType: "audio/m4a",
      size: 900_000,
      durationSeconds: 42,
    });
    expect(media.fileName).toMatch(/^note-\d+\.m4a$/);
  });

  it("refuse une note trop longue en citant le plafond en MINUTES", () => {
    const error = expectRejection(() =>
      prepareAudio({ ...recorded, durationSeconds: 400 }, FEEDBACK_MEDIA_PROFILE),
    );

    expect(error.reasonKey).toBe("feedback.media.audioTooLong");
    expect(error.params).toEqual({ max: 5 });
  });

  /**
   * LA raison d'être du profil : la même note vocale de 20 Mo est légitime dans un débrief
   * (100 Mo) et refusée dans un fil (10 Mo). Si ce test tombe, c'est que le plafond a cessé
   * d'être lu sur le profil pour redevenir une constante en dur.
   */
  it("applique le plafond de taille du PROFIL, pas un plafond unique", () => {
    fileSizes.set(recorded.uri, 20 * 1024 * 1024);

    expect(prepareAudio(recorded, FEEDBACK_MEDIA_PROFILE).size).toBe(20 * 1024 * 1024);

    const error = expectRejection(() => prepareAudio(recorded, MESSAGE_MEDIA_PROFILE));
    expect(error.reasonKey).toBe("messages.media.audioTooBig");
    expect(error.params).toEqual({ max: 10 });
  });
});

describe("mediaErrorMessage", () => {
  const t = ((key: string, params?: Record<string, unknown>) =>
    params == null ? key : `${key}:${JSON.stringify(params)}`) as unknown as TFunction;

  it("dit d'abord le refus qui a précédé l'envoi, avant toute erreur d'envoi", () => {
    const ignored = new MediaRejectedError("feedback.media.imageTooBig");
    expect(mediaErrorMessage(ignored, "feedback.media.permission", t, FEEDBACK_MEDIA_PROFILE)).toBe(
      "feedback.media.permission",
    );
  });

  it("ne dit rien quand rien n'a échoué", () => {
    expect(mediaErrorMessage(null, null, t, FEEDBACK_MEDIA_PROFILE)).toBeNull();
  });

  it("traduit un refus métier avec ses paramètres, pour que le plafond cité soit le vrai", () => {
    const error = new MediaRejectedError("feedback.media.audioTooLong", { max: 5 });
    expect(mediaErrorMessage(error, null, t, FEEDBACK_MEDIA_PROFILE)).toBe(
      'feedback.media.audioTooLong:{"max":5}',
    );
  });

  it("garde le message de l'API sur une panne technique, sans le remplacer par un libellé", () => {
    const error = new ApiError(409, "Ce débrief est complet", null);
    expect(mediaErrorMessage(error, null, t, FEEDBACK_MEDIA_PROFILE)).toBe(
      "Ce débrief est complet",
    );
  });

  it("se replie sur la clé du PROFIL quand l'erreur ne dit rien d'exploitable", () => {
    expect(mediaErrorMessage(new Error("boom"), null, t, FEEDBACK_MEDIA_PROFILE)).toBe(
      "feedback.media.uploadError",
    );
    expect(mediaErrorMessage(new Error("boom"), null, t, MESSAGE_MEDIA_PROFILE)).toBe(
      "messages.media.uploadError",
    );
  });
});

/** Variante synchrone de `rejection`, pour les préparations qui ne rendent pas de promesse. */
function expectRejection(run: () => unknown): MediaRejectedError {
  try {
    run();
  } catch (error) {
    if (error instanceof MediaRejectedError) return error;
    throw error;
  }
  throw new Error("aucun refus levé");
}
