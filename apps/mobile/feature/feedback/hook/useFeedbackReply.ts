import type { FeedbackReplyInput, TrainingCapability } from "@cmv/shared";
import { feedbackReplyAttachment, feedbackReplySurface, isFollowEndedError } from "@cmv/shared";
import { useSendMessage } from "@/feature/message/hook/useConversation";
import { useSendMessageMedia } from "@/feature/message/hook/useMessageMedia";

/**
 * De quoi répondre à un débrief depuis le mobile.
 *
 * Le contrat et son pourquoi vivent dans `@cmv/shared` (`feedback-reply.util`). Ce qui diffère du
 * web, et qui justifie un hook par app plutôt qu'un seul : la barre d'envoi n'expose pas les mêmes
 * gestes. Ici la galerie s'ouvre et l'enregistreur natif rend une note vocale ; là-bas ce sont des
 * fichiers et `MediaRecorder`.
 *
 * `capability` : le titre de l'écran, coach ou athlète — requis, et pas le sélecteur (#343). Celui-ci
 * vit sur Factures et Messages ; laissé sur l'autre titre, il faisait refuser la réponse par l'API,
 * qui cherche le fil sous le titre reçu. Le web n'en a pas besoin : son titre vient du chemin.
 *
 * `onFollowEnded` : une réponse refusée parce que le suivi a pris fin (#911) — l'écran a lu ce qui
 * dit la fin du suivi avant la rupture, et c'est à lui de le relire (la séance côté athlète, les
 * liens côté coach) pour que la barre laisse place à la phrase de fin. Relire la seule liste des
 * fils, comme le fait l'envoi, ne fermerait rien : ces écrans ne la lisent pas.
 *
 * `sendError` : le dernier texte refusé, `null` s'il n'y en a pas (#922). Le texte reste dans le
 * champ (#339), c'est l'écran qui dit pourquoi il n'est pas parti. Le prochain envoi de texte
 * l'efface — la mutation repart. Ni la frappe ni un média n'y touchent : le texte refusé est
 * toujours dans le champ, et c'est de lui que l'erreur parle (comme dans le fil). Il vit ici et non
 * dans `feedbackReplySurface` : le web dit ce refus par le toast de ses mutations, il n'aurait rien
 * à en lire.
 *
 * `paused` : un texte ou une note vocale lancés hors ligne attendent le réseau (#948) — l'écran le
 * dit par `CmvAwaitingNetwork`.
 */
export function useFeedbackReply(
  input: FeedbackReplyInput,
  capability: TrainingCapability,
  onFollowEnded: () => void,
) {
  const attachment = feedbackReplyAttachment(input.feedbackId);
  const thread = input.conversationId ?? "";
  const send = useSendMessage(thread, { attachment, pinned: capability });
  const media = useSendMessageMedia(thread, {
    attachment,
    pinned: capability,
    onSent: input.onSent,
  });

  return {
    ...feedbackReplySurface(input, send.isPending, (content) =>
      send.mutateAsync(
        { type: "TEXT", content },
        {
          onSuccess: input.onSent,
          onError: (error) => {
            if (isFollowEndedError(error)) onFollowEnded();
          },
        },
      ),
    ),
    sendError: send.isError ? send.error : null,
    paused: send.isPaused || media.audioPaused,
    pickAndSend: media.pickAndSend,
    recordAndSend: media.recordAndSend,
    mediaBusy: media.isUploading,
    step: media.step,
    compressing: media.compressing,
    audioError: media.audioError,
    clearAudioError: media.clearAudioError,
  };
}
