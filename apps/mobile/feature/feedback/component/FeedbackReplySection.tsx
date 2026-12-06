import type { MediaRecapLine, MessageDto } from "@cmv/shared";
import { mediaRecapText, nextVoiceNoteInThread } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import type { useFeedbackReply } from "@/feature/feedback/hook/useFeedbackReply";
import { Composer } from "@/feature/message/component/Composer";
import { MessageBubble, type ResolveMediaUrl } from "@/feature/message/component/MessageBubble";
import { MESSAGE_MEDIA_PROFILE } from "@/feature/message/constant";
import { CmvAwaitingNetwork, CmvText } from "@/shared/component";
import { useVoiceNoteChain } from "@/shared/hook/useVoiceNoteChain";
import { apiErrorMessage } from "@/shared/lib/api";
import { mediaErrorMessage } from "@/shared/util/media.util";

type Reply = ReturnType<typeof useFeedbackReply>;

/**
 * Les réponses à un débrief et la barre pour en écrire une — mais **pas au même endroit**.
 *
 * Les bulles défilent avec le débrief ; la barre est collée en bas de l'écran, hors de la zone
 * défilante, exactement comme dans la messagerie. Posée à l'intérieur du `ScrollView`, elle
 * descendait sous le contenu, s'arrêtait au padding de la page et fuyait sous le clavier — trois
 * symptômes d'une seule cause : ce n'est pas du contenu, c'est un plancher d'écran.
 *
 * D'où deux composants au lieu d'un : ils ne peuvent pas être frères dans l'arbre.
 */

/**
 * À la place des réponses, sur un débrief sans personne à qui répondre : celui d'une séance qu'on
 * s'est programmée soi-même, vu d'un côté comme de l'autre (#198, #599).
 *
 * La section GARDE son titre et n'affiche qu'une phrase : disparaître entièrement ferait chercher
 * la barre d'envoi en passant d'un débrief à l'autre. La phrase dit un état DÉFINITIF, là où
 * l'erreur de résolution annonçait à tort un incident passager.
 */
export function FeedbackReplySelf() {
  const { t } = useTranslation();

  return (
    <View className="gap-2">
      <CmvText className="font-cmv-display text-cmv-text-hi">{t("feedback.reply.title")}</CmvText>
      <CmvText className="text-cmv-text-mid">{t("feedback.reply.self")}</CmvText>
    </View>
  );
}

/** Les réponses déjà envoyées, dans le flux du débrief. */
export function FeedbackReplyMessages({
  messages,
  currentUserId,
  resolveMediaUrl,
}: Readonly<{
  messages: readonly MessageDto[];
  currentUserId: string;
  /** Re-signe le média d'une réponse : c'est le DÉBRIEF qui la porte ici, pas le fil. */
  resolveMediaUrl: ResolveMediaUrl;
}>) {
  const { t } = useTranslation();
  // Les réponses s'enchaînent comme un fil : un message non vocal arrête (#529).
  const chain = useVoiceNoteChain((id) => nextVoiceNoteInThread(messages, id));

  return (
    <View className="gap-3 border-cmv-border border-t pt-4">
      <CmvText className="text-cmv-text-mid text-xs uppercase">{t("feedback.reply.title")}</CmvText>

      {/* Aucun bloc vide quand personne n'a répondu : les bulles disparaissent, l'intitulé reste
          pour dire à quoi sert la barre en bas. Les bulles n'ont PAS leur puce « à propos de… » :
          elles pointent toutes ce débrief-ci. */}
      {messages.map((message) => (
        <MessageBubble
          key={message.id}
          message={message}
          mine={message.senderId === currentUserId}
          resolveMediaUrl={resolveMediaUrl}
          hideAttachment
          voiceNoteCue={chain.cueOf(message.id)}
        />
      ))}
    </View>
  );
}

/** Le plancher de l'écran : ce qui a échoué, puis de quoi répondre. */
export function FeedbackReplyComposer({
  reply,
  preUploadErrorKey,
  onPreUploadError,
  recap,
  onRecap,
}: Readonly<{
  reply: Reply;
  preUploadErrorKey: string | null;
  onPreUploadError: (key: string | null) => void;
  recap: readonly MediaRecapLine[];
  onRecap: (recap: readonly MediaRecapLine[]) => void;
}>) {
  const { t } = useTranslation();
  const mediaError = mediaErrorMessage(
    reply.audioError,
    preUploadErrorKey,
    t,
    MESSAGE_MEDIA_PROFILE,
  );

  return (
    <View>
      {/* L'échec de RÉSOLUTION du fil se dit à part : il ne vient pas de ce qu'on a écrit, et
          masquer la barre sans rien dire laisserait croire qu'on n'a pas le droit de répondre. */}
      {reply.hasThreadError ? (
        <CmvText className="px-4 pb-1 text-cmv-error-on text-sm">
          {t("feedback.reply.threadError")}
        </CmvText>
      ) : null}

      {/* Le texte refusé reste dans le champ (#339) : sans cette ligne, rien ne dirait qu'il n'est
          pas parti (#922). Un suivi terminé retire tout ce plancher (#911) : le refus qui l'a
          fermé ne se redit pas sous la phrase de fin. */}
      {reply.sendError == null ? null : (
        <CmvText className="px-4 pb-1 text-cmv-error-on text-sm">
          {apiErrorMessage(reply.sendError) ?? t("messages.sendError")}
        </CmvText>
      )}

      {mediaError == null ? null : (
        <CmvText className="px-4 pb-1 text-cmv-error-on text-sm">{mediaError}</CmvText>
      )}

      {/* Une ligne PAR fichier : « 2 sur 5 n'ont pas pu partir » ne dirait pas lesquels, ce qui
          laisserait la sélection entière à refaire. */}
      {recap.map((entry) => (
        <CmvText key={entry.id} className="px-4 pb-1 text-cmv-error-on text-sm">
          {`${entry.fileName ?? t("messages.media.unnamedFile")} — ${mediaRecapText(entry.reason, t)}`}
        </CmvText>
      ))}

      {/* Hors ligne, la réponse attend le réseau sans échouer (#948). */}
      <CmvAwaitingNetwork paused={reply.paused} className="px-4 pb-1" />

      <Composer
        onSendText={reply.sendText}
        onPickMedia={(source) => {
          onPreUploadError(null);
          onRecap([]);
          void reply.pickAndSend(onPreUploadError, source).then(onRecap);
        }}
        // Effacer au début d'une capture, pas à l'arrivée d'une note : une note relayée au plafond
        // tairait l'échec de la précédente (#858).
        onCaptureStart={() => {
          onPreUploadError(null);
          reply.clearAudioError();
        }}
        onRecordAudio={reply.recordAndSend}
        onMediaError={onPreUploadError}
        // Tant que le fil n'est pas résolu, écrire n'aboutirait nulle part : la barre reste visible
        // mais fermée, plutôt que d'accepter un texte qu'elle perdrait.
        sending={reply.sending || !reply.ready}
        mediaBusy={reply.mediaBusy || !reply.ready}
        step={reply.step}
        compressing={reply.compressing}
      />
    </View>
  );
}
