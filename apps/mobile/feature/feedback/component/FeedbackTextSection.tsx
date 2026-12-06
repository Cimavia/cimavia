import type { FeedbackBlockTracking, SessionFeedbackDto } from "@cmv/shared";
import { draftAfterLoad } from "@cmv/shared";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { FeedbackForm } from "@/feature/feedback/component/FeedbackForm";
import { useUpsertFeedback } from "@/feature/feedback/hook/useSessionFeedback";
import { CmvAwaitingNetwork, CmvText } from "@/shared/component";
import { apiErrorMessage } from "@/shared/lib/api";

type FeedbackTextSectionProps = {
  sessionId: string;
  /** `null` tant qu'aucun débrief n'existe : le champ part alors vide. */
  feedback: SessionFeedbackDto | null;
  /** Le suivi par bloc (#722) — absent quand la séance n'a pas pu être chargée : on n'envoie alors AUCUN décompte. */
  blockTracking?: FeedbackBlockTracking;
  trackingDirty?: boolean;
  /** Reçoit le suivi PARTI — `undefined` si l'envoi n'en portait pas. */
  onSaved?: (sent: FeedbackBlockTracking | undefined) => void;
};

// Le texte libre du débrief : saisie, enregistrement, et ce que l'enregistrement a donné.
export function FeedbackTextSection({
  sessionId,
  feedback,
  blockTracking,
  trackingDirty = false,
  onSaved,
}: Readonly<FeedbackTextSectionProps>) {
  const { t } = useTranslation();
  const upsert = useUpsertFeedback(sessionId, onSaved);
  const [content, setContent] = useState("");

  /**
   * Le formulaire part de ce qui est déjà enregistré (débrief repris en plusieurs fois). On
   * n'examine le champ QUE quand l'identité du débrief chargé change : réécrire à chaque render
   * effacerait la frappe en cours dès qu'une requête d'arrière-plan se termine. Et l'examen ne
   * réécrit pas une frappe : cette identité naît au premier média joint, texte en cours (#284).
   *
   * Ajusté PENDANT le render, pas dans un effet : c'est de l'état dérivé d'une donnée chargée, et
   * la version en `useEffect` mentait au linter (elle lisait `content` sans en dépendre) tout en
   * affichant un render de trop avec l'ancien texte.
   */
  const [synced, setSynced] = useState<SessionFeedbackDto | null>(null);
  if ((feedback?.id ?? null) !== (synced?.id ?? null)) {
    setSynced(feedback);
    setContent(draftAfterLoad(content, synced?.content ?? null, feedback?.content ?? null));
  }

  // Un premier débrief vide reste légitime (« séance faite, rien à signaler ») ; ré-enregistrer
  // un texte inchangé, non.
  const canSubmit = feedback == null || content !== (feedback.content ?? "") || trackingDirty;

  return (
    <>
      <FeedbackForm
        value={content}
        onChange={setContent}
        onSubmit={() =>
          upsert.mutate({
            content: content.length === 0 ? null : content,
            ...(blockTracking == null ? {} : { blockTracking }),
          })
        }
        isSaving={upsert.isPending}
        canSubmit={canSubmit}
      />

      {/* Hors ligne, l'enregistrement attend le réseau sans échouer (#948) : le bouton tourne, et
          seule cette ligne dit pourquoi — texte et suivi des exercices partent ensemble. */}
      <CmvAwaitingNetwork paused={upsert.isPaused} />

      {upsert.isError ? (
        <CmvText className="text-cmv-error-on text-sm">
          {apiErrorMessage(upsert.error) ?? t("feedback.saveError")}
        </CmvText>
      ) : null}

      {/* En vert : le terracotta se lisait comme le rouge de l'erreur juste au-dessus (#570). Le
          message reste en place — le mobile n'a pas de toast, il dit tout sur place. */}
      {upsert.isSuccess && !canSubmit ? (
        <CmvText className="text-cmv-success-on text-sm">{t("feedback.saved")}</CmvText>
      ) : null}
    </>
  );
}
