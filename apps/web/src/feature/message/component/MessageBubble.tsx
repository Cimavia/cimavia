import {
  AttachmentDestination,
  attachmentTarget,
  FEEDBACK_EVENT_LABEL_KEY,
  type FeedbackEventMessageType,
  isFeedbackEventMessage,
  MESSAGE_ATTACHMENT_LABEL_KEY,
  type MessageAttachmentDto,
  type MessageDto,
  MessageType,
  type VoiceNoteCue,
} from "@cmv/shared";
import { Link } from "@tanstack/react-router";
import { useTranslation } from "react-i18next";
import { FileMessage } from "@/feature/message/component/FileMessage";
import { ImageMessage } from "@/feature/message/component/ImageMessage";
import { CmvMediaPlayer, MEDIA_TONE, type MediaTone } from "@/shared/component";
import { useActingCapability } from "@/shared/hook/useCapabilities";
import { cn } from "@/shared/util/cn.util";
import { formatDate } from "@/shared/util/date.util";

type MessageBubbleProps = {
  message: MessageDto;
  mine: boolean;
  /**
   * L'auteur à nommer en tête de bulle, dans une conversation à plusieurs (`messageAuthorOf`) :
   * `null` pour n'en nommer aucun, `{ name: null }` pour un auteur qu'on ne connaît plus — « — ».
   * Neutre (`text-mid`) : c'est le nom qui distingue les auteurs, pas une couleur (#598).
   */
  author?: { name: string | null } | null;
  /**
   * Masque la puce « à propos de… » — pour les surfaces qui SONT la cible citée.
   *
   * Dans un débrief, tous les messages rattachés pointent ce même débrief : la puce y répéterait
   * à chaque bulle l'adresse de la page où l'on se trouve déjà.
   */
  hideAttachment?: boolean;
  /**
   * Re-signe le média d'un message quand son URL a lâché en cours de lecture (#304). Fourni par la
   * surface : elle seule sait quelle requête porte le message — le fil, ou le débrief qu'il
   * commente.
   */
  resolveMediaUrl: ResolveMediaUrl;
  /** Enchaîne la note vocale de ce message à celles du fil (#529) — sans effet sur un autre type. */
  voiceNoteCue?: VoiceNoteCue;
};

export type ResolveMediaUrl = (mediaId: string) => Promise<string | null>;

/**
 * Rendu d'un média reçu (URL GET signée). Le web lit tout nativement — pas de lib : le lecteur du
 * navigateur pour une note vocale ou une vidéo, <img> pour une photo, un onglet pour un fichier.
 *
 * Chaque type a SA branche, et ce qui n'en a pas tombe sur un libellé neutre — jamais sur un
 * lecteur (#771). Le client ne valide pas le DTO : un type ajouté côté serveur arrive ici tel quel,
 * et le lire comme une vidéo afficherait un lecteur cassé.
 */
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
  const resolveUrl = () => resolveMediaUrl(message.id);

  switch (message.type) {
    case MessageType.IMAGE:
      return <ImageMessage url={media.url} alt={media.fileName} />;
    case MessageType.AUDIO:
      return (
        <CmvMediaPlayer
          kind="audio"
          url={media.url}
          resolveUrl={resolveUrl}
          className="max-w-full"
          cue={voiceNoteCue}
          tone={tone}
        />
      );
    case MessageType.VIDEO:
      return (
        <CmvMediaPlayer
          kind="video"
          url={media.url}
          resolveUrl={resolveUrl}
          className="max-h-80 rounded-cmv-md"
          tone={tone}
        />
      );
    case MessageType.FILE:
      return <FileMessage media={media} resolveUrl={resolveUrl} tone={tone} />;
    default:
      return (
        <p className={cn("text-cmv-caption", MEDIA_TONE[tone].muted)}>
          {t("messages.unsupported")}
        </p>
      );
  }
}

/**
 * `self-start` n'est pas cosmétique : la bulle est un `flex-col`, dont les enfants s'étirent par
 * défaut — sans lui, la puce fait toute la largeur du message et cesse d'être une pastille.
 */
const CHIP =
  "inline-flex max-w-full items-center self-start rounded-cmv-sm border border-cmv-border bg-cmv-bg-1 px-cmv-sm py-cmv-xs text-cmv-caption text-cmv-text-mid";

/**
 * « À propos de… » : ce sur quoi porte le message, en tête de bulle.
 *
 * Le libellé se compose ICI et non côté serveur — l'API rend le titre et la date, le type choisit
 * la clé i18n (`MESSAGE_ATTACHMENT_LABEL_KEY`).
 *
 * La destination dépend de la capacité du LECTEUR, pas de celle de l'auteur : le coach et son
 * athlète n'ont pas les mêmes écrans. Quand il n'y a nulle part où aller, la puce reste un libellé
 * — jamais un lien mort.
 */
function AttachmentChip({ attachment }: Readonly<{ attachment: MessageAttachmentDto }>) {
  const { t } = useTranslation();
  // `useActingCapability` et non `useExercisedCapability` : ce dernier rend `null` pour tout compte
  // MONO-capacité — il répond à « faut-il poser `?as=` sur l'API », pas à « quel écran montrer ».
  const as = useActingCapability();
  const target = attachmentTarget(attachment, as);
  const label = t(MESSAGE_ATTACHMENT_LABEL_KEY[attachment.type], {
    title: attachment.sessionTitle,
    date: formatDate(attachment.scheduledDate),
  });

  // Aucune semaine de planning n'est transmise, ni vers la séance ni vers le débrief : on n'arrive
  // pas du planning, et « Mon planning » rouvrira donc son défaut (#251).
  if (target.destination === AttachmentDestination.SESSION) {
    return (
      <Link
        to="/sessions/$sessionId"
        params={{ sessionId: target.scheduledSessionId }}
        search={{ from: undefined }}
        className={cn(CHIP, "hover:text-cmv-text-hi")}
      >
        {label}
      </Link>
    );
  }

  // Le débrief, adressé PAR SA SÉANCE des deux côtés : le coach l'ouvre dans sa boîte de réception,
  // l'athlète sur son propre écran d'écriture.
  if (as === "coach") {
    return (
      <Link
        to="/feedbacks"
        search={{ feedback: undefined, session: target.scheduledSessionId }}
        className={cn(CHIP, "hover:text-cmv-text-hi")}
      >
        {label}
      </Link>
    );
  }

  return (
    <Link
      to="/sessions/$sessionId/feedback"
      params={{ sessionId: target.scheduledSessionId }}
      search={{ from: undefined }}
      className={cn(CHIP, "hover:text-cmv-text-hi")}
    >
      {label}
    </Link>
  );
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
    <div className="flex max-w-[70%] flex-row items-center gap-cmv-sm self-start">
      <p className="text-cmv-caption text-cmv-text-mid">{t(FEEDBACK_EVENT_LABEL_KEY[type])}</p>
      {attachment == null ? null : <AttachmentChip attachment={attachment} />}
    </div>
  );
}

export function MessageBubble({
  message,
  mine,
  author = null,
  hideAttachment = false,
  resolveMediaUrl,
  voiceNoteCue,
}: Readonly<MessageBubbleProps>) {
  if (isFeedbackEventMessage(message.type)) {
    return <FeedbackEventNotice type={message.type} attachment={message.attachment} />;
  }

  return (
    <div
      className={cn(
        "flex max-w-[70%] flex-col rounded-cmv-lg px-cmv-md py-cmv-sm",
        mine
          ? "self-end bg-cmv-accent-fill text-cmv-text-on-fill"
          : "self-start bg-cmv-surface text-cmv-text-hi",
      )}
    >
      {author == null ? null : (
        <span className="mb-cmv-xs text-cmv-caption text-cmv-text-mid">{author.name ?? "—"}</span>
      )}

      {/* `null` couvre DEUX cas : le message ne porte sur rien, ou sa cible a disparu (SetNull).
          Les deux se rendent pareil — une bulle ordinaire, pas un « à propos de quelque chose ». */}
      {message.attachment == null || hideAttachment ? null : (
        <div className="mb-cmv-sm">
          <AttachmentChip attachment={message.attachment} />
        </div>
      )}

      {message.content != null ? (
        <p className="whitespace-pre-wrap break-words">{message.content}</p>
      ) : (
        <MediaContent
          message={message}
          resolveMediaUrl={resolveMediaUrl}
          voiceNoteCue={voiceNoteCue}
          // Sur l'aplat d'une bulle à soi, le média passe au blanc comme le texte (#949).
          tone={mine ? "fill" : "card"}
        />
      )}
    </div>
  );
}
