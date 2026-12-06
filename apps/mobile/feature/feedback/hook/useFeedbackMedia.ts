import {
  MAX_FEEDBACK_VIDEO_DURATION_SECONDS,
  type MediaBatch,
  type MediaBatchStep,
  type MediaRecapLine,
  MediaType,
  type MultipartRetry,
  type MultipartUploadTicket,
  type RequestFeedbackUploadUrlInput,
  runMultipartUpload,
  sendMediaBatch,
  UploadMode,
} from "@cmv/shared";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import * as ImagePicker from "expo-image-picker";
import { useState } from "react";
import { athleteFeedbackApi, myFeedbackKeys } from "@/feature/feedback/api";
import { FEEDBACK_MEDIA_PROFILE } from "@/feature/feedback/constant";
import { myPlanKeys } from "@/feature/plan/api";
import { usePausedMutation } from "@/shared/hook/usePausedMutation";
import { useVoiceNoteUpload } from "@/shared/hook/useVoiceNoteUpload";
import {
  StorageUploadError,
  sendStoragePart,
  storageFileSize,
  storagePartFailure,
  uploadFileToStorage,
} from "@/shared/lib/upload";
import {
  MediaRejectedError,
  type PreparedMedia,
  prepareAudio,
  prepareMedia,
  releasePreparedMedia,
} from "@/shared/util/media.util";

// Après un ajout/retrait de média, la séance a pu passer en DONE : le planning et le détail
// doivent suivre, sinon ils afficheraient encore « À faire ».
function useInvalidateFeedback(sessionId: string) {
  const queryClient = useQueryClient();
  return () => {
    void queryClient.invalidateQueries({ queryKey: myFeedbackKeys.detail(sessionId) });
    void queryClient.invalidateQueries({ queryKey: myPlanKeys.session(sessionId) });
    void queryClient.invalidateQueries({ queryKey: myPlanKeys.visible() });
  };
}

/**
 * Ajoute des médias au débrief : sélection → compression → URL signée → upload direct →
 * rattachement.
 *
 * L'upload passe par le chemin natif et non `fetch` : le fichier est streamé depuis le disque, là
 * où un `blob` chargerait la vidéo ENTIÈRE en mémoire — mesuré sur appareil, c'est un
 * OutOfMemoryError dès 400 Mo (cf. `shared/lib/upload.ts`). Il pose aussi le `Content-Length`
 * exact, que l'URL signée impose (le storage rejette tout autre poids).
 *
 * La FILE elle-même n'est pas ici : `sendMediaBatch` (@cmv/shared) tient le tri, l'ordre et le
 * récapitulatif pour les quatre surfaces. Ce hook n'apporte que ce qui est propre au débrief
 * mobile — le transport, l'invalidation du cache, et l'état affiché pendant l'envoi.
 */
export function useAddFeedbackMedia(sessionId: string) {
  const invalidate = useInvalidateFeedback(sessionId);
  const [progress, setProgress] = useState(0);
  const [step, setStep] = useState<MediaBatchStep | null>(null);
  // Vrai tant que la vidéo en cours se réencode (#80) : `progress` dit alors la compression, pas
  // l'envoi — une vidéo de trois minutes y passe des dizaines de secondes.
  const [compressing, setCompressing] = useState(false);
  // Ce que la barre dit quand elle n'avance plus : sans ça, trois minutes de silence.
  const [retry, setRetry] = useState<MultipartRetry | null>(null);

  /**
   * Le cache est invalidé à CHAQUE média plutôt qu'à la fin : la grille se remplit au fur et à
   * mesure, et si le lot casse en route, ce qui est déjà passé reste visible.
   */
  const upload = async (asset: ImagePicker.ImagePickerAsset, current: MediaBatchStep) => {
    setStep(current);
    setProgress(0);
    setRetry(null);
    // Un média précédent a pu échouer en pleine compression : celui-ci repart de zéro.
    setCompressing(false);
    const media = await prepareMedia(asset, FEEDBACK_MEDIA_PROFILE, (percent) => {
      setCompressing(true);
      setProgress(percent);
    });
    setCompressing(false);
    setProgress(0);
    try {
      await uploadAndAttach(sessionId, media, setProgress, setRetry, current.continuesBatch);
    } finally {
      releasePreparedMedia(media);
    }
    invalidate();
  };

  // L'appelant décide de la POLITIQUE du lot (places restantes, plafond, libellés des refus) ;
  // le hook n'impose que l'envoi.
  const addAssets = (
    batch: Omit<MediaBatch<ImagePicker.ImagePickerAsset>, "send">,
  ): Promise<MediaRecapLine[]> =>
    sendMediaBatch({ ...batch, send: upload }).finally(() => {
      setStep(null);
      setRetry(null);
      setCompressing(false);
    });

  return { addAssets, isUploading: step != null, step, compressing, progress, retry };
}

/**
 * Débrief vocal (P5) : la note vocale vient de l'enregistreur partagé (pas d'un picker). Même flux
 * ensuite — URL signée → upload direct → rattachement — et le débrief passe en DONE.
 *
 * Les notes d'une même capture partent l'une après l'autre, et l'échec de l'une reste dit tant
 * qu'une nouvelle capture ne l'efface pas (`useVoiceNoteUpload`, #858) : l'avancement est donc
 * celui de la note qui part.
 */
export function useAddFeedbackAudio(sessionId: string) {
  const invalidate = useInvalidateFeedback(sessionId);
  const [progress, setProgress] = useState(0);
  const [retry, setRetry] = useState<MultipartRetry | null>(null);

  const upload = useVoiceNoteUpload(
    `feedback-audio:${sessionId}`,
    (audio) => {
      setProgress(0);
      setRetry(null);
      return uploadAndAttach(
        sessionId,
        prepareAudio(audio, FEEDBACK_MEDIA_PROFILE),
        setProgress,
        setRetry,
        // Une note vocale est un geste à elle seule : elle prévient toujours le coach.
        false,
      );
    },
    invalidate,
  );

  return { ...upload, progress, retry };
}

/**
 * Le cache se rafraîchit AUSSI sur un échec (#366) : un 404 dit que le média est déjà parti (retiré
 * depuis un autre appareil), et sans relecture sa vignette resterait là, à rendre le même 404 à
 * chaque essai. Sur une vraie panne, la relecture ne change rien — ou échoue, et le cache persisté
 * reste tel quel. L'échec lui-même se lit dans `error`, que la section affiche.
 *
 * `isPaused` dit qu'un retrait de la séance attend le réseau, lu dans le cache : il survit à
 * l'écran quitté puis rouvert (`usePausedMutation`, #948).
 */
export function useDeleteFeedbackMedia(sessionId: string) {
  const invalidate = useInvalidateFeedback(sessionId);
  const mutationKey = ["feedback-media-removal", sessionId];
  const isPaused = usePausedMutation(mutationKey);

  const mutation = useMutation({
    mutationKey,
    mutationFn: (mediaId: string) => athleteFeedbackApi.deleteMedia(sessionId, mediaId),
    onSettled: invalidate,
  });
  return { ...mutation, isPaused };
}

// Flux commun photo/vidéo/note vocale : URL signée → upload direct → rattachement. Le rattachement
// crée le débrief s'il n'existait pas encore et passe la séance en DONE (côté API).
async function uploadAndAttach(
  sessionId: string,
  media: PreparedMedia,
  onProgress: (percent: number) => void,
  onRetry: (retry: MultipartRetry | null) => void,
  continuesBatch: boolean,
) {
  const input = toUploadUrlInput(media);
  // C'est l'API qui décide de la forme de l'envoi, à partir de la seule taille : au-delà du seuil,
  // un PUT unique ne franchirait pas le bord réseau (cf. `upload.schema.ts`).
  const ticket = await athleteFeedbackApi.requestMediaUploadUrl(sessionId, input);
  try {
    if (ticket.mode === UploadMode.SINGLE) {
      await uploadFileToStorage(ticket.uploadUrl, media.uri, media.mimeType, onProgress);
    } else {
      await sendInParts(sessionId, ticket, media, onProgress, onRetry);
    }
  } catch (error) {
    throw toFeedbackMediaError(error);
  }

  // La suite d'un lot ne prévient pas le coach : le premier envoi abouti l'a déjà fait (#537).
  return athleteFeedbackApi.attachMedia(sessionId, {
    ...input,
    storagePath: ticket.storagePath,
    continuesBatch,
  });
}

/**
 * Envoi découpé : les parts, puis la clôture qui les recolle en un objet. Tant qu'elle n'a pas eu
 * lieu, rien n'existe dans le bucket — le rattachement porterait sur un chemin vide.
 *
 * La boucle, le réessai et l'abandon vivent dans `runMultipartUpload` (`@cmv/shared`) : ce qui
 * était écrit quatre fois — débrief et messagerie, web et mobile — l'est désormais une seule.
 * Il ne reste ici que ce qui appartient au débrief : quelle séance clore, et quel fichier découper.
 */
function sendInParts(
  sessionId: string,
  ticket: MultipartUploadTicket,
  media: PreparedMedia,
  onProgress: (percent: number) => void,
  onRetry: (retry: MultipartRetry | null) => void,
): Promise<void> {
  const upload = { storagePath: ticket.storagePath, uploadId: ticket.uploadId };
  return runMultipartUpload(ticket, storageFileSize(media.uri), {
    sendPart: (part, onSentBytes) => sendStoragePart(media.uri, part, onSentBytes),
    failureOf: storagePartFailure,
    complete: (partCount) =>
      athleteFeedbackApi.completeMediaUpload(sessionId, { ...upload, partCount }),
    abort: () => athleteFeedbackApi.abortMediaUpload(sessionId, upload),
    onProgress,
    onRetry,
  });
}

// Le transport est neutre (cf. `shared/lib/upload.ts`) : c'est ici que ses deux échecs prennent
// les libellés du débrief — les mêmes que ceux du PUT unique, l'athlète n'ayant que faire du mode.
function toFeedbackMediaError(error: unknown): unknown {
  if (error instanceof StorageUploadError) {
    return new MediaRejectedError(
      error.reason === "unreachable"
        ? "feedback.media.storageUnreachable"
        : "feedback.media.storageRejected",
    );
  }
  return error;
}

/**
 * Ouvre la galerie sur une sélection MULTIPLE, photos et vidéos mêlées (#156).
 *
 * Un seul geste pour les deux familles : deux pickers séparés obligeraient à deux allers-retours
 * pour joindre trois photos et une vidéo, ce qui est le cas courant après une séance.
 *
 * `selectionLimit` n'est PAS le garde-fou — il est ignoré sur Android avant 13. C'est la
 * répartition côté client (`splitByRemainingSlots`) qui tient le quota ; cette borne ne fait
 * qu'éviter d'ouvrir une sélection qu'on refuserait ensuite, là où la plateforme sait l'appliquer.
 */
export async function pickFeedbackAssets(
  selectionLimit: number,
): Promise<ImagePicker.ImagePickerAsset[]> {
  // La permission est demandée au moment de l'usage, pas au lancement de l'app : l'athlète
  // comprend pourquoi on la lui demande.
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) {
    throw new MediaRejectedError("feedback.media.permission");
  }

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images", "videos"],
    allowsMultipleSelection: true,
    selectionLimit,
    // Borne la CAPTURE : mieux vaut empêcher une vidéo de 3 min que la refuser après coup.
    videoMaxDuration: MAX_FEEDBACK_VIDEO_DURATION_SECONDS,
    quality: 1, // la compression photo est faite par nos soins (dimension + qualité maîtrisées)
  });

  return result.canceled ? [] : result.assets;
}

// Le même descripteur sert à demander l'URL et à rattacher : une seule source, pas de dérive
// possible entre la taille signée et la taille rattachée.
function toUploadUrlInput(media: PreparedMedia): RequestFeedbackUploadUrlInput {
  if (media.type === MediaType.IMAGE) {
    return {
      type: media.type,
      fileName: media.fileName,
      mimeType: media.mimeType,
      size: media.size,
    };
  }
  // VIDEO et AUDIO portent tous deux `durationSeconds` ; le cast couvre l'union que TS ne narrow
  // pas quand `type` et `mimeType` restent ouverts.
  return {
    type: media.type,
    fileName: media.fileName,
    mimeType: media.mimeType,
    size: media.size,
    durationSeconds: media.durationSeconds,
  } as RequestFeedbackUploadUrlInput;
}
