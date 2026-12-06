import {
  AttachmentDestination,
  type AttachmentTarget,
  attachmentTarget,
  FEEDBACK_EVENT_LABEL_KEY,
  type FeedbackEventMessageType,
  isFeedbackEventMessage,
  MESSAGE_ATTACHMENT_LABEL_KEY,
  type MessageAttachmentDto,
  type MessageDto,
  MessageType,
  type TrainingCapability,
  type VoiceNoteCue,
} from "@cmv/shared";
import { type Href, router } from "expo-router";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import { FileMessage } from "@/feature/message/component/FileMessage";
import {
  CmvAudioPlayer,
  CmvImageViewer,
  CmvText,
  CmvVideoPlayer,
  MEDIA_TONE,
  type MediaTone,
} from "@/shared/component";
import { useActingCapability } from "@/shared/hook/useExercisedCapability";
import { formatDate } from "@/shared/util/date.util";

type MessageBubbleProps = {
  message: MessageDto;
  mine: boolean;
  /**
   * Masque la puce « à propos de… » — pour les surfaces qui SONT la cible citée.
   *
   * Dans un débrief, tous les messages rattachés pointent ce même débrief : la puce y répéterait
   * à chaque bulle l'adresse de l'écran où l'on se trouve déjà.
   */
  hideAttachment?: boolean;
  /**
   * Re-signe le média d'un message quand son URL a expiré (#304). Fourni par la surface : elle
   * seule sait quelle requête porte le message — le fil, ou le débrief qu'il commente.
   */
  resolveMediaUrl: ResolveMediaUrl;
  /** Enchaîne la note vocale de ce message à celles du fil (#529) — sans effet sur un autre type. */
  voiceNoteCue?: VoiceNoteCue | undefined;
  /**
   * L'auteur d'une bulle REÇUE dans une conversation à plusieurs (#612) — `null` à deux ou pour
   * mes propres messages (`messageAuthorOf`). Son nom `null` : un compte effacé, rendu « — ».
   */
  author?: { name: string | null } | null;
};

export type ResolveMediaUrl = (mediaId: string) => Promise<string | null>;

// Rendu du contenu média. L'URL est signée (bucket privé) et gardée tant qu'elle est ouvrable.
function MediaContent({
  message,
  resolveMediaUrl,
  voiceNoteCue,
  tone,
}: Readonly<{
  message: MessageDto;
  resolveMediaUrl: ResolveMediaUrl;
  voiceNoteCue: VoiceNoteCue | undefined;
  tone: MediaTone;
}>) {
  const { t } = useTranslation();
  const media = message.media;
  if (media == null) return null;

  switch (message.type) {
    case MessageType.AUDIO:
      return (
        <CmvAudioPlayer
          url={media.url}
          durationSeconds={media.durationSeconds}
          resolveUrl={() => resolveMediaUrl(message.id)}
          cue={voiceNoteCue}
          tone={tone}
        />
      );
    case MessageType.IMAGE:
      return <CmvImageViewer url={media.url} />;
    case MessageType.VIDEO:
      // Sa vignette (#155), lue en plein écran dans l'app sur une URL vérifiée juste avant.
      return (
        <CmvVideoPlayer
          mediaId={message.id}
          durationSeconds={media.durationSeconds}
          sizeBytes={media.sizeBytes}
          resolveUrl={() => resolveMediaUrl(message.id)}
          tone={tone}
        />
      );
    case MessageType.FILE:
      return (
        <FileMessage
          messageId={message.id}
          media={media}
          resolveUrl={() => resolveMediaUrl(message.id)}
          tone={tone}
        />
      );
    default:
      // Un type que cette version ne connaît pas — un binaire resté en arrière quand l'API en a
      // appris un (#771). Le rendre en lecteur vidéo, comme avant, donnait une pastille qui ne
      // lisait rien ; il se DIT, et la mise à jour de l'app le montrera.
      return (
        <CmvText className={`${MEDIA_TONE[tone].muted} text-xs`}>
          {t("messages.unsupported")}
        </CmvText>
      );
  }
}

/**
 * « À propos de… » : ce sur quoi porte le message, en tête de bulle.
 *
 * Le libellé se compose ICI — l'API rend le titre et la date, le type choisit la clé i18n
 * (`MESSAGE_ATTACHMENT_LABEL_KEY`). La destination dépend de la capacité du LECTEUR : le coach et
 * son athlète n'ont pas les mêmes écrans. Sans destination, la puce reste un libellé — jamais un
 * lien mort.
 */
function AttachmentChip({ attachment }: Readonly<{ attachment: MessageAttachmentDto }>) {
  const { t } = useTranslation();
  // `useActingCapability` et non `useExercisedCapability` : ce dernier rend `null` pour tout compte
  // MONO-capacité — il répond à « faut-il poser `?as=` sur l'API », pas à « quel écran montrer ».
  const as = useActingCapability();
  const target = attachmentTarget(attachment, as);
  const label = (
    <CmvText className="text-cmv-text-mid text-xs">
      {t(MESSAGE_ATTACHMENT_LABEL_KEY[attachment.type], {
        title: attachment.sessionTitle,
        date: formatDate(attachment.scheduledDate),
      })}
    </CmvText>
  );

  return (
    <Pressable
      onPress={() => router.push(routeOf(target, as))}
      hitSlop={4}
      accessibilityRole="link"
    >
      {/* La BORDURE est ce qui dit qu'on peut appuyer : sur un fond sombre, le seul `bg-cmv-bg-1`
          ne se détachait pas assez de la bulle pour qu'on y voie autre chose qu'un intertitre.
          Le web la porte depuis le début — la puce se lit désormais pareil des deux côtés. */}
      <View className="self-start rounded-lg border border-cmv-border bg-cmv-bg-1 px-2 py-1">
        {label}
      </View>
    </Pressable>
  );
}

/**
 * La route d'un écran mobile pour une destination donnée.
 *
 * Le débrief s'adresse PAR SA SÉANCE des deux côtés — le coach l'ouvre dans sa boîte de réception
 * (`/feedbacks/[sessionId]`), l'athlète sur son propre écran d'écriture. Une fonction nommée
 * plutôt qu'un ternaire imbriqué : ce qui se lit ici est une règle de navigation, pas un
 * branchement.
 */
function routeOf(target: AttachmentTarget, as: TrainingCapability): Href {
  if (target.destination === AttachmentDestination.SESSION) {
    return `/session/${target.scheduledSessionId}`;
  }
  return as === "coach"
    ? `/feedbacks/${target.scheduledSessionId}`
    : `/session/${target.scheduledSessionId}/feedback`;
}

/**
 * Un AVIS de débrief n'est pas une parole : personne ne l'a écrit, le serveur l'a posé. Pas de
 * bulle, donc — ni fond, ni cadre —, mais le même bord que les messages de l'athlète, puisque c'est
 * son geste qu'on annonce. Cadré à droite, « Débrief déposé » se lirait comme une phrase qu'il
 * aurait tapée.
 *
 * Le libellé d'abord, le lien ensuite, sur une seule ligne : on lit ce qui s'est passé, puis où
 * aller le voir. La puce reste — c'est elle qui porte le LIEN, seul intérêt de l'avis.
 *
 * Reçoit le type DÉJÀ restreint par l'appelant, plutôt que le message entier à re-tester : un
 * second `isFeedbackEventMessage` ici n'aurait aucune entrée pour le faire mentir (#512).
 */
function FeedbackEventNotice({
  type,
  attachment,
}: Readonly<{ type: FeedbackEventMessageType; attachment: MessageAttachmentDto | null }>) {
  const { t } = useTranslation();

  return (
    <View className="max-w-[80%] flex-row items-center gap-2 self-start">
      <CmvText className="text-cmv-text-mid text-xs">{t(FEEDBACK_EVENT_LABEL_KEY[type])}</CmvText>
      {attachment == null ? null : <AttachmentChip attachment={attachment} />}
    </View>
  );
}

export function MessageBubble({
  message,
  mine,
  hideAttachment = false,
  resolveMediaUrl,
  voiceNoteCue,
  author = null,
}: Readonly<MessageBubbleProps>) {
  if (isFeedbackEventMessage(message.type)) {
    return <FeedbackEventNotice type={message.type} attachment={message.attachment} />;
  }

  return (
    <View
      className={`max-w-[80%] rounded-2xl px-3 py-2 ${
        mine ? "self-end bg-cmv-accent-fill" : "self-start bg-cmv-surface"
      }`}
    >
      {author == null ? null : (
        <CmvText className="mb-1 text-cmv-text-mid text-xs">{author.name ?? "—"}</CmvText>
      )}

      {/* `null` couvre DEUX cas : le message ne porte sur rien, ou sa cible a disparu (SetNull).
          Les deux se rendent pareil — une bulle ordinaire, pas un « à propos de quelque chose ». */}
      {message.attachment == null || hideAttachment ? null : (
        <View className="mb-2">
          <AttachmentChip attachment={message.attachment} />
        </View>
      )}

      {message.content != null ? (
        <CmvText className={mine ? "text-cmv-text-on-fill" : "text-cmv-text-hi"}>
          {message.content}
        </CmvText>
      ) : (
        <MediaContent
          message={message}
          resolveMediaUrl={resolveMediaUrl}
          voiceNoteCue={voiceNoteCue}
          // Sur l'aplat d'une bulle à soi, le média passe au blanc comme le texte (#949).
          tone={mine ? "fill" : "card"}
        />
      )}
    </View>
  );
}
