import type {
  MediaRecapLine,
  MediaRecapReason,
  MediaRejection,
  SessionFeedbackDto,
} from "@cmv/shared";
import { isUnauthorizedError, MediaType, mediaRecapText, remainingMediaSlots } from "@cmv/shared";
import type { ImagePickerAsset } from "expo-image-picker";
import type { TFunction } from "i18next";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { MediaGrid } from "@/feature/feedback/component/MediaGrid";
import { MediaPicker } from "@/feature/feedback/component/MediaPicker";
import { FEEDBACK_MEDIA_PROFILE } from "@/feature/feedback/constant";
import {
  pickFeedbackAssets,
  useAddFeedbackAudio,
  useAddFeedbackMedia,
  useDeleteFeedbackMedia,
} from "@/feature/feedback/hook/useFeedbackMedia";
import { CmvAwaitingNetwork, CmvText } from "@/shared/component";
import { apiErrorMessage } from "@/shared/lib/api";
import { MediaRejectedError, mediaErrorMessage } from "@/shared/util/media.util";
import { assetMediaKind } from "@/shared/util/media-kind.util";

type FeedbackMediaSectionProps = {
  sessionId: string;
  /** `null` tant qu'aucun débrief n'existe : les quotas partent alors du maximum. */
  feedback: SessionFeedbackDto | null;
};

/**
 * Photos, vidéos et audio d'un débrief. Autonome : les trois mutations et l'erreur d'ajout ne
 * servent qu'ici, l'écran n'a pas à les porter pour afficher son champ texte.
 */
export function FeedbackMediaSection({ sessionId, feedback }: Readonly<FeedbackMediaSectionProps>) {
  const { t } = useTranslation();
  const addMedia = useAddFeedbackMedia(sessionId);
  const addAudio = useAddFeedbackAudio(sessionId);
  const removeMedia = useDeleteFeedbackMedia(sessionId);

  /**
   * Le refus qui PRÉCÈDE l'envoi — permission de la galerie, permission ou durée du micro. Un seul
   * état pour les deux sources, comme la messagerie : ils n'étaient jamais lus séparément (fusionnés
   * par un `??` au point d'usage), et les tenir à part faisait survivre le refus de l'un au geste
   * qui répondait à l'autre.
   */
  const [preUploadErrorKey, setPreUploadErrorKey] = useState<string | null>(null);
  // Ce qui n'a pas été joint au dernier lot, média par média (#156).
  const [recap, setRecap] = useState<readonly MediaRecapLine[]>([]);

  /**
   * L'ÉCHEC seul : `reset` détacherait aussi l'écran d'un retrait en attente du réseau, qui
   * partirait quand même à son retour — la grille, qui lit `isPending` sur l'écran, le croirait
   * fini et rendrait la main sur la vignette (#948).
   */
  function clearRemoveError() {
    if (removeMedia.isError) removeMedia.reset();
  }

  const photosLeft = remainingMediaSlots(feedback, MediaType.IMAGE);
  const videosLeft = remainingMediaSlots(feedback, MediaType.VIDEO);
  const audiosLeft = remainingMediaSlots(feedback, MediaType.AUDIO);

  /**
   * Une sélection entière, d'un seul geste. Le tri, la file et le récapitulatif sont tenus par
   * `sendMediaBatch` (@cmv/shared) : l'écran ne fournit que ce qui lui est propre — les places
   * restantes et les libellés de ses refus.
   */
  async function onAddMedia() {
    setPreUploadErrorKey(null);
    setRecap([]);
    // Un nouveau geste efface l'échec du précédent, retrait compris : sans ça, « Le retrait a
    // échoué » survivait à tout jusqu'au retrait suivant.
    clearRemoveError();

    let picked: ImagePickerAsset[];
    try {
      picked = await pickFeedbackAssets(photosLeft + videosLeft);
    } catch (error) {
      setPreUploadErrorKey(
        error instanceof MediaRejectedError ? error.reasonKey : "feedback.media.uploadError",
      );
      return;
    }
    if (picked.length === 0) return; // sélection annulée : ce n'est pas une erreur

    setRecap(
      await addMedia.addAssets({
        items: picked,
        // Le lot ne peut pas dépasser ce que les quotas laissent : au-delà, inutile de compresser.
        maxItems: photosLeft + videosLeft,
        remaining: {
          [MediaType.IMAGE]: photosLeft,
          [MediaType.VIDEO]: videosLeft,
          [MediaType.AUDIO]: audiosLeft,
        },
        kindOf: assetMediaKind,
        nameOf: (asset) => asset.fileName ?? null,
        rejectedReason,
        failureReason,
      }),
    );
  }

  const error = mediaErrorMessage(addAudio.error, preUploadErrorKey, t, FEEDBACK_MEDIA_PROFILE);
  /**
   * Le retrait a sa ligne à lui (#366). Fondu dans l'erreur d'ajout, il disait « L'envoi a échoué »
   * pour une suppression, et une note vocale ratée plus tôt le masquait.
   */
  const removeError = removeErrorMessage(removeMedia.error, t);

  return (
    <View className="gap-3 border-cmv-border border-t pt-4">
      <CmvText className="text-cmv-text-mid text-sm">{t("feedback.media.title")}</CmvText>

      <MediaGrid
        media={feedback?.media ?? []}
        sessionId={sessionId}
        onRemove={(mediaId) => removeMedia.mutate(mediaId)}
        isRemoving={removeMedia.isPending}
      />

      {removeError == null ? null : (
        <CmvText className="text-cmv-error-on text-sm">{removeError}</CmvText>
      )}

      <MediaPicker
        photosLeft={photosLeft}
        videosLeft={videosLeft}
        audiosLeft={audiosLeft}
        onAddMedia={() => {
          void onAddMedia();
        }}
        // Une capture lancée à la main efface les échecs précédents ; une note relayée au plafond,
        // elle, part sans rien effacer — l'échec de la note d'avant resterait sinon tu (#858).
        onCaptureStart={() => {
          setPreUploadErrorKey(null);
          clearRemoveError();
          addAudio.clearError();
        }}
        onRecordAudio={addAudio.send}
        onRecorderError={setPreUploadErrorKey}
        isUploading={addMedia.isUploading || addAudio.isPending}
        progress={addMedia.isUploading ? addMedia.progress : addAudio.progress}
        retry={addMedia.isUploading ? addMedia.retry : addAudio.retry}
        step={addMedia.step}
        compressing={addMedia.compressing}
      />

      {recap.length === 0 ? null : (
        <View className="gap-1">
          <CmvText className="text-cmv-text-mid text-xs">{t("feedback.media.recapTitle")}</CmvText>
          {/* La clé est le RANG DU MÉDIA dans la sélection, porté par la ligne : deux médias
              peuvent avoir le même nom, mais jamais le même rang. */}
          {recap.map((entry) => (
            <CmvText key={entry.id} className="text-cmv-error-on text-sm">
              {`${entry.fileName ?? t("feedback.media.unnamedFile")} — ${mediaRecapText(entry.reason, t)}`}
            </CmvText>
          ))}
        </View>
      )}

      {error == null ? null : <CmvText className="text-cmv-error-on text-sm">{error}</CmvText>}

      {/* Une note vocale ou un retrait lancés hors ligne attendent le réseau sans échouer (#948).
          Photos et vidéos, elles, ne passent pas par une mutation : hors ligne elles échouent, et
          le récapitulatif le dit déjà. */}
      <CmvAwaitingNetwork paused={addAudio.isPaused} />
      <CmvAwaitingNetwork
        paused={removeMedia.isPaused}
        label={t("feedback.media.removeAwaitingNetwork")}
      />
    </View>
  );
}

/**
 * Ce que dit un refus qui précède l'envoi. `tooMany` et `noSlot` disent la même chose ici, et c'est
 * exact : le plafond du lot EST la somme des places restantes. `unsupported` ne peut pas survenir —
 * la galerie ne rend que des images et des vidéos, et `assetMediaKind` est total.
 */
/**
 * Ce que dit un retrait refusé (#366) — `null` quand il n'y a rien à dire :
 * - pas d'échec ;
 * - un 401 : la session est perdue, `SessionGuard` le traite (#439) ; « vérifie ta connexion »
 *   enverrait l'athlète chercher une panne réseau qui n'existe pas.
 * Sinon le message de l'API (« Média introuvable », limite de débit), ou le libellé du retrait.
 */
function removeErrorMessage(error: unknown, t: TFunction): string | null {
  if (error == null || isUnauthorizedError(error)) return null;
  return apiErrorMessage(error) ?? t("feedback.media.removeError");
}

function rejectedReason({ kind }: MediaRejection): MediaRecapReason {
  return {
    key: kind === MediaType.VIDEO ? "feedback.media.noSlotVideo" : "feedback.media.noSlotImage",
    params: {},
  };
}

function failureReason(error: unknown): MediaRecapReason {
  if (error instanceof MediaRejectedError) return { key: error.reasonKey, params: error.params };
  const message = apiErrorMessage(error);
  return message == null ? { key: "feedback.media.uploadError", params: {} } : { message };
}
