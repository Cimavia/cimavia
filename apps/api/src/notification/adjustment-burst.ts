import { NotificationType } from "@cmv/shared";

/**
 * Un cycle diffusé, ou l'un de ses ajustements : l'athlète en est prévenu, sans nom d'acteur.
 *
 * LISTÉS plutôt que lus dans `NOTIFICATION_ENTITY_TYPE` (#351) : `emitPlanChange` fixe le
 * destinataire et tait l'acteur, et viser un cycle ne suffit pas à le justifier — un futur type
 * « cycle copié par X », destiné au coach, y entrerait sans erreur. L'ajouter ici est une décision.
 *
 * C'est aussi la famille que relit la rafale (#98) : le push d'une diffusion ou d'un report en
 * ouvre une, au même titre que celui d'un ajustement.
 */
export const PLAN_CHANGE_TYPES = [
  NotificationType.PLAN_PUBLISHED,
  NotificationType.PLAN_UPDATED,
  NotificationType.PLAN_SESSION_ADDED,
  NotificationType.PLAN_SESSION_REMOVED,
  NotificationType.PLAN_SESSIONS_REORDERED,
  NotificationType.PLAN_RESCHEDULED,
] as const;

export type PlanChangeType = (typeof PLAN_CHANGE_TYPES)[number];

export function isPlanChange(type: NotificationType): type is PlanChangeType {
  return (PLAN_CHANGE_TYPES as readonly NotificationType[]).includes(type);
}

/**
 * Les ajustements qui arrivent en RAFALE, quand le coach remanie une semaine : seuls eux peuvent
 * se taire (#98). La diffusion et le report poussent toujours — ils n'arrivent pas en rafale, et
 * le report dit dans son texte de combien le cycle a glissé.
 */
export const BURST_ADJUSTMENT_TYPES = [
  NotificationType.PLAN_UPDATED,
  NotificationType.PLAN_SESSION_ADDED,
  NotificationType.PLAN_SESSION_REMOVED,
  NotificationType.PLAN_SESSIONS_REORDERED,
] as const satisfies readonly PlanChangeType[];

export type BurstAdjustmentType = (typeof BURST_ADJUSTMENT_TYPES)[number];

export function isBurstAdjustment(type: NotificationType): type is BurstAdjustmentType {
  return (BURST_ADJUSTMENT_TYPES as readonly NotificationType[]).includes(type);
}

/**
 * Dix minutes, FIXES : comptées depuis le dernier push PARTI, pas depuis la dernière retouche. Une
 * fenêtre glissante tairait sans fin un coach qui enchaîne ses retouches à moins de dix minutes
 * d'écart ; celle-ci borne le silence — une rafale d'une demi-heure vibre trois fois, pas une.
 */
export const ADJUSTMENT_BURST_WINDOW_MS = 10 * 60_000;

/**
 * Ce que la base dit des notifications de la famille, chez cet athlète et sur ce cycle. `null` veut
 * dire « aucune » — jamais « illisible » : une lecture en panne ne produit pas cet objet, l'appelant
 * pousse alors. Les deux dates viennent de l'horloge de l'API, qui seule les écrit.
 */
export type CycleTrace = {
  /**
   * Le dernier push qu'Expo a accepté pour l'une d'elles (`pushedAt`) — daté de l'écriture de sa
   * ligne, pour qu'une lecture au centre postérieure à la ligne compte même si elle a devancé Expo.
   */
  lastPushedAt: Date | null;
  /** La lecture la plus récente, de n'importe laquelle d'entre elles. */
  lastReadAt: Date | null;
};

/** Le début de la fenêtre : rien de plus ancien ne peut ni prolonger une rafale, ni la réarmer. */
export function burstWindowStart(now: Date): Date {
  return new Date(now.getTime() - ADJUSTMENT_BURST_WINDOW_MS);
}

/**
 * Le nouvel ajustement prolonge-t-il une rafale déjà annoncée ? Alors il se tait : l'athlète a déjà
 * un push à toucher, et il verra l'état COURANT du cycle en l'ouvrant.
 *
 * C'est un push PARTI qui ouvre la rafale, pas une trace : une ligne dont le push n'a jamais quitté
 * l'API (aucun appareil, Expo en panne) n'a prévenu personne, et ne doit faire taire personne.
 *
 * Une lecture postérieure à ce push réarme le suivant — toucher le push marque sa ligne lue, et
 * l'athlète vient alors de recharger son cycle. N'importe quelle ligne de la famille compte : la
 * DERNIÈRE seule ne suffirait pas, les retouches muettes d'entre-temps restant non lues. Une
 * lecture à la milliseconde du push compte comme postérieure : dans le doute, on pousse.
 */
export function continuesBurst(trace: CycleTrace, now: Date): boolean {
  const { lastPushedAt, lastReadAt } = trace;
  if (lastPushedAt == null) return false;
  if (now.getTime() - lastPushedAt.getTime() >= ADJUSTMENT_BURST_WINDOW_MS) return false;
  return lastReadAt == null || lastReadAt < lastPushedAt;
}
