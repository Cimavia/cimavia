import {
  FEEDBACK_PHOTO_MAX_DIMENSION_PX,
  type FeedbackVideoMimeType,
  isAllowedFeedbackVideoMime,
  MediaType,
  megabytesOf,
  minutesOf,
  type VideoCompression,
  videoCompression,
} from "@cmv/shared";
import * as Sentry from "@sentry/react-native";
import { File } from "expo-file-system";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import type { ImagePickerAsset } from "expo-image-picker";
import type { TFunction } from "i18next";
import { Platform } from "react-native";
import { Video } from "react-native-compressor";
import type { RecordedAudio } from "@/shared/component";
import { apiErrorMessage } from "@/shared/lib/api";

/**
 * Préparation d'un média avant envoi, côté MOBILE — partagée par le débrief et la messagerie (#96).
 *
 * Promue depuis les `media.util.ts` du débrief et de la messagerie, qui étaient copie l'un de
 * l'autre à ceci près qu'ils avaient commencé à DIVERGER : les plafonds étaient vérifiés dans le util
 * côté messagerie et dans le hook côté débrief, une photo gardait son nom ici et recevait un
 * horodatage là, et le même refus portait deux noms de clé. C'est le déclencheur que #96 attendait.
 *
 * Elle s'arrête au mobile, volontairement : #96 refuse un util partagé mobile↔web, les deux
 * implémentations n'ayant rien en commun — ici `expo-image-manipulator` et `ImagePickerAsset`, là
 * `File`/`Blob`/`<video>`. Ce qui EST commun aux deux plateformes vit dans les schémas Zod de
 * `@cmv/shared` (mimes, tailles, durées), et c'est ce que ce module consomme.
 *
 * Ce qui varie d'une feature à l'autre est passé en `MediaProfile`, jamais deviné.
 */

/**
 * Les clés i18n des refus, **littérales et fournies par la feature** plutôt qu'assemblées depuis un
 * préfixe. Une clé assemblée n'est vue ni par TypeScript ni par `check:i18n` ; déclarées en clair,
 * elles sont vérifiées comme n'importe quelle autre.
 *
 * Cette table est plus courte que sa jumelle web (#26), et les trois absences se justifient une par
 * une : pas d'`imageFormat` — c'est nous qui produisons le JPEG, jamais un mime tiers ; pas
 * d'`audioFormat` — `expo-audio` en preset HIGH_QUALITY ne rend que du m4a ; pas d'`unsupported` —
 * `assetMediaKind` est TOTALE, le picker ne rendant qu'images et vidéos. En revanche `uploadError`
 * s'y ajoute, qui n'existe pas côté web : c'est le repli de `mediaErrorMessage`, plus bas.
 */
export type MediaRejectionKeys = {
  imageTooBig: string;
  videoFormat: string;
  videoTooBig: string;
  videoTooLong: string;
  audioTooBig: string;
  audioTooLong: string;
  unreadable: string;
  uploadError: string;
};

export type MediaProfile = {
  imageMaxBytes: number;
  videoMaxBytes: number;
  videoMaxDurationSeconds: number;
  audioMaxBytes: number;
  audioMaxDurationSeconds: number;
  keys: MediaRejectionKeys;
};

/**
 * Un fichier prêt à partir : la taille est MESURÉE sur le fichier final (après compression), jamais
 * celle annoncée par le picker — l'API signe l'URL avec, et le storage la vérifie.
 *
 * Discriminé sur `MediaType` et non `MessageType` : les deux portent les mêmes valeurs de chaîne,
 * `MessageType` n'ajoutant que `TEXT`, qui n'est pas un média.
 */
export type PreparedMedia =
  | {
      type: typeof MediaType.IMAGE;
      uri: string;
      fileName: string;
      // Le littéral, et non `FeedbackImageMimeType` : `preparePhoto` réencode TOUT en JPEG, si
      // bien qu'aucun autre mime ne peut sortir d'ici.
      mimeType: "image/jpeg";
      size: number;
      // Toujours vrai : `uri` est le JPEG que `preparePhoto` a écrit dans le cache, à effacer après
      // l'envoi comme la copie d'une vidéo.
      compressed: true;
    }
  | {
      type: typeof MediaType.VIDEO;
      uri: string;
      fileName: string;
      mimeType: FeedbackVideoMimeType;
      size: number;
      durationSeconds: number;
      // Vrai : `uri` est la copie réencodée, à effacer après l'envoi (`releasePreparedMedia`).
      // Faux : c'est le fichier de la galerie, qui n'est pas à nous.
      compressed: boolean;
    }
  | {
      type: typeof MediaType.AUDIO;
      uri: string;
      fileName: string;
      // Idem : l'enregistreur mobile n'a pas d'autre sortie. C'est plus étroit que
      // `FeedbackAudioMimeType` ET que `MessageAudioMimeType`, donc acceptable des deux côtés.
      mimeType: "audio/m4a";
      size: number;
      durationSeconds: number;
    };

/**
 * Refus métier destiné à l'utilisateur (fichier trop lourd, format non géré) : porte une clé i18n
 * et ses paramètres. Distinct d'une panne technique, qui remonte telle quelle.
 *
 * Les `params` ne sont pas du confort : sans eux, les messages citaient les plafonds EN DUR et se
 * sont mis à mentir dès que les constantes ont bougé — sans qu'aucune porte ne le voie,
 * `check:i18n` vérifiant l'existence des clés et non la véracité de leur contenu.
 */
export class MediaRejectedError extends Error {
  constructor(
    readonly reasonKey: string,
    readonly params: Record<string, string | number> = {},
  ) {
    super(reasonKey);
  }
}

function fileSize(uri: string, profile: MediaProfile): number {
  const size = new File(uri).size;
  if (size == null) {
    throw new MediaRejectedError(profile.keys.unreadable);
  }
  return size;
}

/**
 * Compresse une photo AVANT l'upload (CDC §10) : redimensionnée au plus grand côté puis réencodée
 * en JPEG. Une photo de smartphone fait 3 à 8 Mo ; on descend à quelques centaines de Ko sans perte
 * visible sur un écran — c'est autant de stockage et de data en moins pour l'athlète, souvent en 4G
 * depuis une salle.
 */
async function preparePhoto(
  asset: ImagePickerAsset,
  profile: MediaProfile,
): Promise<PreparedMedia> {
  const context = ImageManipulator.manipulate(asset.uri);
  // Une seule dimension est contrainte : `expo-image-manipulator` conserve le ratio, et borner les
  // deux déformerait une photo prise en paysage.
  const resized =
    asset.width >= asset.height
      ? context.resize({ width: FEEDBACK_PHOTO_MAX_DIMENSION_PX })
      : context.resize({ height: FEEDBACK_PHOTO_MAX_DIMENSION_PX });

  const image = await resized.renderAsync();
  const saved = await image.saveAsync({ format: SaveFormat.JPEG, compress: 0.8 });

  const size = fileSize(saved.uri, profile);
  // Après compression, donc : c'est la taille finale qui est signée dans l'URL, et le storage
  // refuse tout autre poids.
  if (size > profile.imageMaxBytes) {
    throw new MediaRejectedError(profile.keys.imageTooBig, {
      max: megabytesOf(profile.imageMaxBytes),
    });
  }

  // Le nom SOURCE est conservé quand il y en a un, avec l'extension refaite d'après le résultat.
  // Ce n'est pas cosmétique : c'est ce nom que le coach lit dans la galerie du débrief côté web
  // (`FeedbackMediaGallery`), où « voie-rouge-8a.jpg » dit ce qu'un horodatage ne dit pas. Le repli
  // horodaté ne sert qu'aux captures caméra, qui n'ont pas de nom. Aucun risque de collision de
  // part ni d'autre : la clé objet porte déjà un préfixe UUID côté API.
  const name = baseName(asset.fileName) ?? `photo-${Date.now()}`;

  return {
    type: MediaType.IMAGE,
    uri: saved.uri,
    fileName: `${name}.jpg`,
    mimeType: "image/jpeg",
    size,
    compressed: true,
  };
}

/**
 * Où en est la compression d'une vidéo, en pourcents. Appelé à 0 dès qu'elle commence : c'est ce
 * qui dit à l'écran que la vidéo se prépare, avant que son envoi ne commence.
 */
export type CompressionProgress = (percent: number) => void;

/**
 * La vidéo est réencodée en 720p avant l'envoi (#80), selon `videoCompression` (@cmv/shared) : un
 * original de caméra pèse 53 à 69 Mbit/s, plus que ce que tient une 5G réelle (#809).
 *
 * La durée est contrôlée AVANT tout : elle est déjà connue de l'asset, là où mesurer et réencoder
 * le fichier coûte, ce qu'une vidéo trop longue ne mérite pas. La taille, elle, l'est APRÈS la
 * compression : c'est la taille finale qui est signée dans l'URL, et un original trop lourd peut
 * passer une fois réduit.
 *
 * Une compression qui échoue n'empêche pas l'envoi : l'original part, comme avant #80, et l'échec
 * remonte à Sentry. Refuser bloquerait un débrief pour une affaire de confort de lecture.
 *
 * Une copie qui ne pèse pas MOINS que l'original est écartée, et l'original part : le plancher de
 * l'encodeur, l'audio recopié ou réencodé, un encodeur matériel qui dépasse sa cible peuvent
 * alourdir une source déjà légère — l'athlète enverrait alors plus lourd, et moins net.
 */
async function prepareVideo(
  asset: ImagePickerAsset,
  profile: MediaProfile,
  onCompress: CompressionProgress | undefined,
): Promise<PreparedMedia> {
  const sourceMime = asset.mimeType;
  if (sourceMime == null || !isAllowedFeedbackVideoMime(sourceMime)) {
    throw new MediaRejectedError(profile.keys.videoFormat);
  }

  // `duration` est en millisecondes côté picker, en secondes côté API.
  if (asset.duration == null) {
    throw new MediaRejectedError(profile.keys.unreadable);
  }
  const durationSeconds = Math.ceil(asset.duration / 1000);
  if (durationSeconds > profile.videoMaxDurationSeconds) {
    throw new MediaRejectedError(profile.keys.videoTooLong, {
      max: profile.videoMaxDurationSeconds,
    });
  }

  const sourceSize = fileSize(asset.uri, profile);
  const decision = videoCompression({
    width: asset.width,
    height: asset.height,
    sizeBytes: sourceSize,
    // La durée EXACTE, et non celle arrondie pour l'API : un clip de 1,1 s compté pour 2 verrait
    // son débit presque divisé par deux, et partirait tel quel au-dessus de la cible.
    durationSeconds: asset.duration / 1000,
  });
  let copy =
    decision.kind === "compress" ? await compressVideo(asset.uri, decision, onCompress) : null;
  if (copy != null && copy.size >= sourceSize) {
    releasePreparedMedia({ uri: copy.uri, compressed: true });
    copy = null;
  }
  const prepared = describeVideo(asset, sourceMime, sourceSize, copy);

  if (prepared.size > profile.videoMaxBytes) {
    releasePreparedMedia(prepared);
    throw new MediaRejectedError(profile.keys.videoTooBig, {
      max: megabytesOf(profile.videoMaxBytes),
    });
  }
  return { ...prepared, durationSeconds };
}

/** La copie réencodée d'une vidéo, mesurée. */
type VideoCopy = { uri: string; size: number };

/**
 * La vidéo qui partira : la copie réencodée — toujours un mp4, sous le nom source quand il y en a
 * un —, ou l'original, tel quel.
 */
function describeVideo(
  asset: ImagePickerAsset,
  sourceMime: FeedbackVideoMimeType,
  sourceSize: number,
  copy: VideoCopy | null,
): Omit<Extract<PreparedMedia, { type: typeof MediaType.VIDEO }>, "durationSeconds"> {
  if (copy == null) {
    return {
      type: MediaType.VIDEO,
      uri: asset.uri,
      fileName: asset.fileName ?? `video-${Date.now()}.mp4`,
      mimeType: sourceMime,
      size: sourceSize,
      compressed: false,
    };
  }
  const name = baseName(asset.fileName) ?? `video-${Date.now()}`;
  return {
    type: MediaType.VIDEO,
    uri: copy.uri,
    fileName: `${name}.mp4`,
    mimeType: "video/mp4",
    size: copy.size,
    compressed: true,
  };
}

/**
 * L'encodeur natif : H.264 en mp4, le grand côté borné, le débit visé, et rien des métadonnées de
 * l'original — sa position GPS ne quitte pas le téléphone.
 *
 * `null` quand il n'a pas de copie à rendre : la vidéo partira telle quelle. Un échec, ou une copie
 * dont la taille est illisible, est dit à Sentry plutôt que tu — et la copie illisible effacée, la
 * vidéo de la galerie restant, elle, lisible. Une copie rendue à l'URI de l'original n'en est pas
 * une : l'effacer après l'envoi effacerait la vidéo de l'utilisateur.
 */
async function compressVideo(
  uri: string,
  decision: Extract<VideoCompression, { kind: "compress" }>,
  onCompress: CompressionProgress | undefined,
): Promise<VideoCopy | null> {
  onCompress?.(0);
  // Le natif peut livrer son dernier avancement APRÈS avoir rendu la copie : relayé, il rallumerait
  // « Compression… » pendant tout l'envoi qui suit.
  let settled = false;
  let copyUri: string;
  try {
    copyUri = await Video.compress(
      uri,
      {
        compressionMethod: "manual",
        maxSize: decision.maxLongSidePx,
        bitrate: decision.bitrateBps,
        preserveMetadata: false,
        // Sans diviseur, Android relaie l'avancement à CHAQUE image encodée — des milliers de
        // rappels pour une centaine de valeurs utiles. À 1, le natif n'émet que lorsque le
        // pourcentage entier progresse.
        progressDivider: 1,
      },
      (ratio) => {
        if (!settled) onCompress?.(Math.round(ratio * 100));
      },
    );
  } catch (error) {
    reportCompressionFailure(decision, error instanceof Error ? error.message : null);
    return null;
  } finally {
    settled = true;
  }

  if (copyUri === uri) return null;
  const size = new File(copyUri).size;
  if (size == null) {
    releasePreparedMedia({ uri: copyUri, compressed: true });
    reportCompressionFailure(decision, "taille de la copie illisible");
    return null;
  }
  return { uri: copyUri, size };
}

function reportCompressionFailure(
  decision: Extract<VideoCompression, { kind: "compress" }>,
  cause: string | null,
): void {
  Sentry.captureMessage("Compression d'une vidéo en échec", {
    level: "warning",
    tags: { platform: Platform.OS },
    extra: { cause, maxLongSidePx: decision.maxLongSidePx, bitrateBps: decision.bitrateBps },
  });
}

/**
 * Efface ce que la préparation a écrit sur l'appareil : la copie réencodée d'une vidéo, qui pèse
 * des dizaines de Mo, et le JPEG d'une photo. À appeler après l'envoi, abouti ou non. Ce qui n'est
 * pas une copie — la vidéo de la galerie, une note vocale, un fichier — n'est pas touché.
 */
export function releasePreparedMedia(media: { uri: string; compressed?: boolean }): void {
  if (media.compressed !== true) return;
  try {
    const file = new File(media.uri);
    if (file.exists) file.delete();
  } catch {
    // Rien de plus à faire : le cache de l'OS finira par partir.
  }
}

/**
 * Aiguillage commun aux deux features. L'aiguillage lui-même — « tout ce qui n'est pas une vidéo
 * est une photo » — est celui qu'`assetMediaKind` reproduit pour répartir un lot dans les places
 * restantes : deux lectures différentes feraient qu'un média occupe une place de photo et se
 * prépare comme une vidéo.
 */
export function prepareMedia(
  asset: ImagePickerAsset,
  profile: MediaProfile,
  onCompress?: CompressionProgress,
): Promise<PreparedMedia> {
  return asset.type === "video"
    ? prepareVideo(asset, profile, onCompress)
    : preparePhoto(asset, profile);
}

/**
 * Note vocale enregistrée (expo-audio, preset HIGH_QUALITY → m4a/AAC). Taille mesurée sur le
 * fichier ; durée déclarée par l'enregistreur (pas de décodage — cf. dette P4-2).
 */
export function prepareAudio(audio: RecordedAudio, profile: MediaProfile): PreparedMedia {
  if (audio.durationSeconds > profile.audioMaxDurationSeconds) {
    throw new MediaRejectedError(profile.keys.audioTooLong, {
      max: minutesOf(profile.audioMaxDurationSeconds),
    });
  }
  const size = fileSize(audio.uri, profile);
  if (size > profile.audioMaxBytes) {
    throw new MediaRejectedError(profile.keys.audioTooBig, {
      max: megabytesOf(profile.audioMaxBytes),
    });
  }
  return {
    type: MediaType.AUDIO,
    uri: audio.uri,
    fileName: `note-${Date.now()}.m4a`,
    mimeType: "audio/m4a",
    size,
    durationSeconds: audio.durationSeconds,
  };
}

/**
 * Ce que dit un envoi de média qui a échoué.
 *
 * Trois provenances, trois traitements, et aucune ne se masque : un refus métier (format non géré,
 * note trop longue) porte sa propre clé i18n ; un refus de l'API garde son message, une panne
 * (réseau, 5xx) le message générique ; le refus d'une permission — micro, galerie — précède tout envoi et arrive donc à la main, hors
 * mutation.
 */
export function mediaErrorMessage(
  error: unknown,
  manualKey: string | null,
  t: TFunction,
  profile: MediaProfile,
): string | null {
  if (manualKey != null) return t(manualKey);
  if (error == null) return null;
  if (error instanceof MediaRejectedError) return t(error.reasonKey, error.params);
  return apiErrorMessage(error) ?? t(profile.keys.uploadError);
}

function baseName(fileName: string | null | undefined): string | null {
  if (fileName == null) return null;
  const withoutExtension = fileName.replace(/\.[^.]+$/, "");
  return withoutExtension.length === 0 ? null : withoutExtension;
}
