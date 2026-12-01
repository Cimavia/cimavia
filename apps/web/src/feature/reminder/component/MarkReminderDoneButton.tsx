import { ReminderStatus } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { useReminderBusy, useUpdateReminderStatus } from "@/feature/reminder/hook/useReminders";
import { CmvButton } from "@/shared/component";

type MarkReminderDoneButtonProps = {
  reminderId: string;
};

/**
 * « Marquer fait » depuis le centre de notifications (#136) — l'autre moitié de ce qu'on fait d'un
 * rappel qu'on vient de lire, à côté de « Repousser » (#105). Sans lui, la cloche offrait de
 * décaler un rappel mais obligeait à ouvrir « Mes rappels » pour le solder.
 *
 * « Abandonner » n'y est PAS, délibérément (« Tranché en #136 ») : c'est le geste rare, et trois
 * boutons sur chaque entrée feraient de la cloche une barre d'actions. Il reste dans « Mes rappels ».
 *
 * Le hook fait le reste : toast du statut atteint, et invalidation des rappels ET du centre — c'est
 * elle qui retire l'entrée, le rappel n'étant plus dû.
 */
export function MarkReminderDoneButton({ reminderId }: Readonly<MarkReminderDoneButtonProps>) {
  const { t } = useTranslation();
  const updateStatus = useUpdateReminderStatus();
  /**
   * Fermé pendant tout geste en route sur ce rappel — un report compris —, puis une fois le rappel
   * fait : l'entrée ne quitte le centre qu'à la relecture, et un second appui d'ici là referait
   * le même envoi.
   */
  const disabled = useReminderBusy(reminderId) || updateStatus.isSuccess;

  return (
    <CmvButton
      variant="secondary"
      disabled={disabled}
      onClick={() => updateStatus.mutate({ id: reminderId, status: ReminderStatus.DONE })}
    >
      {t("reminder.markDone")}
    </CmvButton>
  );
}
