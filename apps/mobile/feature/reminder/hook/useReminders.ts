import type {
  CreateReminderInput,
  ReminderDto,
  ReminderStatusType,
  UpdateReminderInput,
} from "@cmv/shared";
import {
  notificationKeys,
  REMINDER_MUTATION_KEY,
  reminderMutationFilters,
  reminderQueries,
} from "@cmv/shared";
import {
  useInfiniteQuery,
  useIsMutating,
  useMutation,
  useQuery,
  useQueryClient,
} from "@tanstack/react-query";
import { reminderApi, reminderKeys } from "@/feature/reminder/api";

/** Les rappels à traiter, le plus en retard en tête (#106) : une lecture bornée, sans page suivante. */
export function usePendingReminders() {
  return useQuery(reminderQueries(reminderApi).pending);
}

/**
 * L'historique — faits et abandonnés —, par pages (#106) : le plus récemment touché d'abord, les
 * suivantes à la demande (`onEndReached`). `data` est l'historique à plat, chaque rappel une fois
 * (`boxOfPages`). Même requête qu'au web.
 *
 * `enabled` : l'historique ne se lit qu'au segment qui le montre — les totaux viennent du résumé.
 */
export function useReminderHistory(enabled: boolean) {
  return useInfiniteQuery({ ...reminderQueries(reminderApi).history, enabled });
}

/**
 * Les compteurs seuls, sans les lignes : la tuile du tableau de bord, et le total de chaque segment
 * de « Mes rappels » (#106). Même racine de cache que les deux segments, donc toute mutation le
 * périme déjà.
 */
export function useReminderSummary() {
  return useQuery(reminderQueries(reminderApi).summary);
}

/**
 * Toute mutation de rappel invalide AUSSI le centre de notifications : un rappel dû y figure comme
 * entrée calculée (#51), et le badge de l'onglet Notifs le compte. Sans cette seconde invalidation,
 * marquer un rappel fait le retirerait de la liste mais le laisserait dans la pastille.
 *
 * Couplage assumé et explicite, dans un seul sens (les rappels connaissent le centre, pas
 * l'inverse) — les deux racines sont distinctes précisément pour qu'on ait à l'écrire. Même
 * dispositif que côté web.
 */
function useReminderMutation<TInput>(mutationFn: (input: TInput) => Promise<ReminderDto>) {
  const queryClient = useQueryClient();

  return useMutation({
    // Ce qui permet à un geste de savoir qu'un autre est en route sur le même rappel (#136).
    mutationKey: REMINDER_MUTATION_KEY,
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reminderKeys.all });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
  });
}

/**
 * Une mutation est-elle en route sur CE rappel, quel que soit le geste qui l'a lancée (#136) ?
 * « Marquer fait » et « Repousser » ont chacun la leur : sans ce verrou commun, l'un restait ouvert
 * pendant que l'autre partait, et un report arrivé après coup redatait un rappel déjà fait.
 */
export function useReminderBusy(reminderId: string): boolean {
  return useIsMutating(reminderMutationFilters(reminderId)) > 0;
}

export function useCreateReminder() {
  return useReminderMutation((input: CreateReminderInput) => reminderApi.create(input));
}

// Fait / abandonné / rouvert : un toggle réversible dans les deux sens, idempotent côté API.
export function useUpdateReminderStatus() {
  return useReminderMutation(({ id, status }: { id: string; status: ReminderStatusType }) =>
    reminderApi.updateStatus(id, { status }),
  );
}

// Report d'échéance (#105). `readAt` n'est pas transmis : c'est l'API qui l'efface quand
// l'échéance bouge, sans quoi « repousser » pourrait éteindre son propre badge.
export function useUpdateReminder() {
  return useReminderMutation(({ id, input }: { id: string; input: UpdateReminderInput }) =>
    reminderApi.update(id, input),
  );
}
