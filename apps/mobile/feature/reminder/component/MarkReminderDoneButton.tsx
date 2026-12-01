import { ReminderStatus } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { Pressable } from "react-native";
import { useReminderBusy, useUpdateReminderStatus } from "@/feature/reminder/hook/useReminders";
import { CmvText } from "@/shared/component";

/**
 * « Marquer fait » depuis le centre de notifications (#136) — pendant mobile du composant web, à
 * côté de « Repousser » : les deux gestes qu'on fait d'un rappel qu'on vient de lire, sans ouvrir
 * « Mes rappels ». « Abandonner » reste là-bas (« Tranché en #136 »).
 *
 * Même habit que le « Marquer fait » de la carte de « Mes rappels », pour qu'un geste ait la même
 * tête partout. Le hook invalide les rappels ET le centre : c'est la relecture qui retire l'entrée,
 * le rappel n'étant plus dû.
 */
export function MarkReminderDoneButton({ reminderId }: Readonly<{ reminderId: string }>) {
  const { t } = useTranslation();
  const updateStatus = useUpdateReminderStatus();
  /**
   * Fermé pendant tout geste en route sur ce rappel — un report compris —, puis une fois le rappel
   * fait : l'entrée ne quitte le centre qu'à la relecture, et un second appui d'ici là referait
   * le même envoi.
   */
  const disabled = useReminderBusy(reminderId) || updateStatus.isSuccess;

  return (
    <Pressable
      accessibilityRole="button"
      onPress={() => updateStatus.mutate({ id: reminderId, status: ReminderStatus.DONE })}
      disabled={disabled}
      className="rounded-lg border border-cmv-success-line bg-cmv-success-soft px-3 py-2"
    >
      <CmvText className="text-cmv-success-on text-sm">{t("reminder.markDone")}</CmvText>
    </Pressable>
  );
}
