import type { FeedbackMediaDto } from "@cmv/shared";
import { MediaType, nextVoiceNoteInFeedback } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { myFeedbackKeys } from "@/feature/feedback/api";
import { CmvAudioPlayer, CmvImageViewer, CmvText, CmvVideoPlayer } from "@/shared/component";
import { useFreshMediaUrl } from "@/shared/hook/useFreshMediaUrl";
import { useVoiceNoteChain } from "@/shared/hook/useVoiceNoteChain";

type MediaGridProps = {
  media: FeedbackMediaDto[];
  // Porte la requête à re-signer quand une URL de lecture a expiré dans le cache.
  sessionId: string;
  onRemove: (mediaId: string) => void;
  isRemoving: boolean;
};

/**
 * Les médias déjà rattachés. Les URLs sont signées à durée courte : la grille exige donc le
 * réseau, comme les documents de séance (dette P3-3).
 *
 * Photos/vidéos vivent dans une grille de vignettes ; les notes vocales (P5), qui ne tiennent pas
 * dans une vignette, s'affichent en lignes avec un lecteur — et s'enchaînent dans l'ordre du
 * débrief, photos et vidéos sautées (#529).
 */
export function MediaGrid({ media, sessionId, onRemove, isRemoving }: Readonly<MediaGridProps>) {
  const { t } = useTranslation();
  const freshUrl = useFreshMediaUrl(myFeedbackKeys.detail(sessionId));
  const chain = useVoiceNoteChain((id) => nextVoiceNoteInFeedback(media, id));

  if (media.length === 0) return null;

  const tiles = media.filter((item) => item.type !== MediaType.AUDIO);
  const audios = media.filter((item) => item.type === MediaType.AUDIO);

  return (
    <View className="gap-3">
      {tiles.length > 0 ? (
        <View className="flex-row flex-wrap gap-2">
          {tiles.map((item) => (
            <View key={item.id} className="gap-1">
              {item.type === MediaType.IMAGE ? (
                <CmvImageViewer
                  url={item.url}
                  containerClassName="h-24 w-24 overflow-hidden rounded-lg border border-cmv-border bg-cmv-surface"
                />
              ) : (
                // Vignette tirée sur l'appareil (#92) ; la pastille tient la tuile en attendant.
                <CmvVideoPlayer
                  mediaId={item.id}
                  durationSeconds={item.durationSeconds}
                  sizeBytes={item.sizeBytes}
                  resolveUrl={() => freshUrl(item.id)}
                  containerClassName="h-24 w-24 items-center justify-center gap-1 rounded-lg border border-cmv-border bg-cmv-surface"
                  thumbnailClassName="h-24 w-24 overflow-hidden rounded-lg border border-cmv-border bg-cmv-surface"
                />
              )}

              <Pressable
                onPress={() => onRemove(item.id)}
                disabled={isRemoving}
                accessibilityRole="button"
              >
                <CmvText className="text-center text-cmv-error-on text-xs">
                  {t("feedback.media.remove")}
                </CmvText>
              </Pressable>
            </View>
          ))}
        </View>
      ) : null}

      {audios.map((item) => (
        <View
          key={item.id}
          className="flex-row items-center gap-3 rounded-lg border border-cmv-border bg-cmv-surface px-3 py-2"
        >
          <View className="flex-1">
            <CmvAudioPlayer
              url={item.url}
              durationSeconds={item.durationSeconds}
              resolveUrl={() => freshUrl(item.id)}
              cue={chain.cueOf(item.id)}
            />
          </View>
          <Pressable
            onPress={() => onRemove(item.id)}
            disabled={isRemoving}
            accessibilityRole="button"
          >
            <CmvText className="text-cmv-error-on text-xs">{t("feedback.media.remove")}</CmvText>
          </Pressable>
        </View>
      ))}
    </View>
  );
}
