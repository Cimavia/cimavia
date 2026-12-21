import { isDebriefed, type ScheduledSessionSummaryDto } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { IoTrashOutline } from "react-icons/io5";
import { SessionDeleteButton } from "@/feature/plan/component/SessionDeleteButton";
import type { useWeekDrag, WeekSlot } from "@/feature/plan/hook/useWeekDrag";
import { CmvButton, CmvDragHandle } from "@/shared/component";
import { cn } from "@/shared/util/cn.util";
import { compositionSummary } from "@/shared/util/composition.util";
import { formatDayLabel } from "@/shared/util/date.util";

type PlanDayCellProps = {
  /** La semaine qui porte ce jour : une séance déposée ici y part avec sa date (#689). */
  weekId: string;
  date: string;
  sessions: readonly ScheduledSessionSummaryDto[];
  isBusy: boolean;
  /** Cycle diffusé : retirer une séance prévient l'athlète, la confirmation l'annonce. */
  isPublished: boolean;
  /**
   * En Lecture (#607), la séance s'ouvre pour se lire ; elle ne s'ajoute ni ne se glisse. Sans
   * poignée, aucun glisser ne part : les cibles de dépôt restent inertes.
   */
  readOnly: boolean;
  /** Le glisser du CYCLE : une case ne peut pas le tenir, une séance en sort. */
  drag: ReturnType<typeof useWeekDrag>;
  onAddSession: (date: string) => void;
  onEditSession: (session: ScheduledSessionSummaryDto) => void;
  /** Déplace d'un cran DANS la journée — le chemin clavier de la poignée. */
  onMoveWithinDay: (slot: WeekSlot, direction: -1 | 1) => void;
  onRemoveSession: (session: ScheduledSessionSummaryDto) => void;
};

/**
 * Un jour de la grille de semaine, et les séances qu'il porte (#148, élargi en #93).
 *
 * Pas de flèches ↑/↓ ici, contrairement au constructeur de séance : une case fait un septième de
 * la largeur, et deux boutons de plus par séance la rendraient illisible. La poignée EST le chemin
 * clavier — c'est un bouton focusable qui répond aux flèches. La poubelle (#690), elle, coûte UN
 * bouton, et rien ne la remplace : le glisser remplace les flèches, rien ne remplace la
 * suppression, sinon un détour par le panneau.
 *
 * Ce que le clavier ne fait PAS : sortir de la journée. Déplacer une séance vers un autre jour, de
 * n'importe quelle semaine du cycle, se fait au glisser, ou par le sélecteur « Jour » du panneau de
 * séance — qui couvre tout le cycle (#689) et est, lui, un chemin clavier complet. C'est ce qui
 * rend ce geste-ci accessoire plutôt qu'exclusif.
 */
export function PlanDayCell({
  weekId,
  date,
  sessions,
  isBusy,
  isPublished,
  readOnly,
  drag,
  onAddSession,
  onEditSession,
  onMoveWithinDay,
  onRemoveSession,
}: Readonly<PlanDayCellProps>) {
  const { t } = useTranslation();
  const slot = (index: number): WeekSlot => ({ weekId, date, index });
  const end = slot(sessions.length);

  return (
    <div
      {...drag.dayProps(end)}
      className={cn(
        "flex min-h-24 flex-col gap-cmv-xs rounded-cmv-md border border-cmv-border p-cmv-sm",
        drag.isDayOver(end) ? "bg-cmv-accent-soft" : "bg-cmv-bg-1",
      )}
    >
      <span className="text-cmv-caption text-cmv-text-lo">{formatDayLabel(date)}</span>

      {sessions.map((session, index) => (
        <div
          key={session.id}
          {...drag.cardProps(slot(index))}
          className={cn(
            "flex flex-wrap items-center gap-cmv-xs rounded-cmv-sm border border-cmv-border transition-colors",
            // La poubelle touchait le bord droit : le pendant de la marge de la poignée à gauche.
            // En Lecture, sans poubelle, le titre a déjà la sienne (#979).
            !readOnly && "pr-cmv-xs",
            drag.isDragging(slot(index)) && "opacity-40",
            drag.isOver(slot(index))
              ? "bg-cmv-accent-soft"
              : "bg-cmv-surface hover:border-cmv-border-hi hover:bg-cmv-surface-hi",
          )}
        >
          {/* La poignée est offerte même sur une séance SEULE dans sa journée : depuis #93 elle
              peut partir vers un autre jour, et l'affordance doit dire ce que le geste permet. */}
          {readOnly ? null : (
            <CmvDragHandle
              label={`${t("plan.week.moveSession")} ${index + 1}`}
              {...drag.handleProps(slot(index))}
              onMove={(direction) => onMoveWithinDay(slot(index), direction)}
            />
          )}
          {/* La carte n'est plus un `button` à elle seule : la poignée en est un, et un bouton
              dans un bouton n'est pas du HTML valide. Le titre porte donc l'ouverture. */}
          <button
            type="button"
            onClick={() => onEditSession(session)}
            className="flex min-w-0 flex-1 flex-col gap-cmv-xs px-cmv-sm py-cmv-xs text-left"
          >
            <span className="truncate text-cmv-caption text-cmv-text-hi">{session.title}</span>
            <span className="text-cmv-caption text-cmv-text-lo">
              {compositionSummary(session, t)}
            </span>
          </button>
          {/* Frère du titre, jamais dedans. Armée, la confirmation passe sous le titre, sur toute
              la carte : à côté, ses deux boutons et son avertissement l'écraseraient. À droite,
              `pr-cmv-xs` complète celle de la carte : 8 px de chaque côté, comme le titre. */}
          {readOnly ? null : (
            <SessionDeleteButton
              label={t("plan.session.deleteNamed", { title: session.title })}
              icon={<IoTrashOutline aria-hidden />}
              armedClassName="basis-full pl-cmv-sm pr-cmv-xs pb-cmv-xs"
              isDebriefed={isDebriefed(session)}
              isPublished={isPublished}
              disabled={isBusy}
              onConfirm={() => onRemoveSession(session)}
            />
          )}
        </div>
      ))}

      {readOnly ? null : (
        <CmvButton variant="ghost" onClick={() => onAddSession(date)} disabled={isBusy}>
          {t("plan.week.addSession")}
        </CmvButton>
      )}
    </div>
  );
}
