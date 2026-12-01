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
import { useMutationToast } from "@/shared/hook/useMutationToast";
import { formatDateTime } from "@/shared/util/date.util";

// Valeurs attendues derrière les clés i18n assemblées de ce fichier — lues par
// `pnpm check:i18n`, qui vérifie qu'elles existent toutes au catalogue.
// i18n-values reminder.toast: ReminderStatus, created, snoozed

/** Les rappels à traiter, le plus en retard en tête (#106) : une lecture bornée, sans page suivante. */
export function usePendingReminders() {
  return useQuery(reminderQueries(reminderApi).pending);
}

/**
 * L'historique — faits et abandonnés —, par pages (#106) : le plus récemment touché d'abord, les
 * suivantes à la demande (`fetchNextPage`, quand le coach descend). `data` est l'historique à plat,
 * chaque rappel une fois (`boxOfPages`) : un rappel rouvert puis retraité pendant qu'on descend
 * remonte en tête, et la page d'où il vient le garde encore.
 *
 * `enabled` : l'historique ne se lit qu'au segment qui le montre. Les totaux des segments viennent
 * du résumé, pas des lignes chargées — rien ne justifie de le demander pour l'écran « À traiter ».
 */
export function useReminderHistory(enabled: boolean) {
  return useInfiniteQuery({ ...reminderQueries(reminderApi).history, enabled });
}

/**
 * Les compteurs seuls, sans les lignes : la tuile du tableau de bord, et le total de chaque segment
 * de « Mes rappels » (#106) — les segments ne sont plus chargés en entier. Même racine de cache que
 * les deux segments, donc toute mutation de rappel le périme déjà (cf. `useReminderMutation`) — il
 * n'y a pas d'invalidation de plus à écrire.
 */
export function useReminderSummary() {
  return useQuery(reminderQueries(reminderApi).summary);
}

/**
 * Toute mutation de rappel invalide AUSSI le centre de notifications : un rappel dû y figure comme
 * entrée calculée (#51), et le badge le compte. Sans cette seconde invalidation, marquer un rappel
 * fait le retirait de la liste mais le laissait dans la cloche jusqu'au prochain polling.
 *
 * C'est un couplage assumé et explicite, dans un seul sens (les rappels connaissent le centre, pas
 * l'inverse) — les deux racines de cache sont distinctes précisément pour qu'on ait à l'écrire.
 */
function useReminderMutation<TInput>(mutationFn: (input: TInput) => Promise<ReminderDto>) {
  const queryClient = useQueryClient();
  const toast = useMutationToast();

  return useMutation({
    // Ce qui permet à un geste de savoir qu'un autre est en route sur le même rappel (#136).
    mutationKey: REMINDER_MUTATION_KEY,
    mutationFn,
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: reminderKeys.all });
      void queryClient.invalidateQueries({ queryKey: notificationKeys.all });
    },
    onError: toast.onError,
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
  const toast = useMutationToast();
  const mutation = useReminderMutation((input: CreateReminderInput) => reminderApi.create(input));

  return {
    ...mutation,
    mutate: (input: CreateReminderInput, onDone?: () => void) =>
      mutation.mutate(input, {
        onSuccess: () => {
          toast.onSuccess("reminder.toast.created");
          onDone?.();
        },
      }),
  };
}

/**
 * Report d'échéance et correction de note (#105). Le toast nomme la NOUVELLE échéance plutôt que de
 * dire « rappel mis à jour » : le geste se fait en un clic depuis un raccourci, sans que le coach
 * ait vu la date qu'il vient de choisir — la lui montrer est le seul moyen de la vérifier.
 *
 * `readAt` n'est pas transmis : c'est l'API qui l'efface quand l'échéance bouge. Le laisser au
 * client permettrait à « repousser » d'éteindre son propre badge.
 */
export function useUpdateReminder() {
  const toast = useMutationToast();
  const mutation = useReminderMutation(
    ({ id, input }: { id: string; input: UpdateReminderInput }) => reminderApi.update(id, input),
  );

  return {
    ...mutation,
    mutate: (input: { id: string; input: UpdateReminderInput }) =>
      mutation.mutate(input, {
        onSuccess: (reminder) =>
          toast.onSuccess("reminder.toast.snoozed", { date: formatDateTime(reminder.dueAt) }),
      }),
  };
}

export function useUpdateReminderStatus() {
  const toast = useMutationToast();
  const mutation = useReminderMutation(
    ({ id, status }: { id: string; status: ReminderStatusType }) =>
      reminderApi.updateStatus(id, { status }),
  );

  return {
    ...mutation,
    mutate: (input: { id: string; status: ReminderStatusType }) =>
      mutation.mutate(input, {
        // Un seul toast par transition, la clé étant dérivée du statut visé : trois messages
        // distincts plutôt qu'un « rappel mis à jour » qui ne dirait pas ce qui a changé.
        onSuccess: (reminder) => toast.onSuccess(`reminder.toast.${reminder.status}`),
      }),
  };
}
