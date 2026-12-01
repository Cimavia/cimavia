import type {
  CreateReminderInput,
  ReminderDto,
  ReminderHistoryPageDto,
  ReminderSummaryDto,
  UpdateReminderInput,
  UpdateReminderStatusInput,
} from "../dto/reminder.schema";
import { boxPagesOptions } from "../util/box-pages.util";
import type { ApiClient } from "./client";

/**
 * Appels HTTP des rappels du coach (#44), partagés web ↔ mobile.
 *
 * Deuxième module de ce genre après `createNotificationApi` (#48), et pour la même raison : la
 * plomberie HTTP n'a rien de spécifique à un client — mêmes routes, mêmes DTO, mêmes clés de cache.
 * Seule l'UI diffère. L'écrire deux fois, c'est garantir qu'un chemin change d'un côté sans l'autre.
 *
 * Ici la promotion est faite AVANT le second client : l'écran mobile (#46) attend la nav par rôle
 * (#35), mais rien ne justifiait de l'attendre pour partager ce qui l'est déjà par nature. Le jour
 * où il arrive, il n'a plus qu'un écran à écrire.
 *
 * Le client est INJECTÉ plutôt qu'importé : chaque app construit le sien (cookie de navigateur côté
 * web, SecureStore côté mobile). Ce module ne connaît que le contrat `ApiClient`.
 */
export const reminderKeys = {
  all: ["reminders"] as const,
  /** Les rappels à traiter (#106) : une seule lecture, bornée, sans page suivante. */
  pending: () => ["reminders", "pending"] as const,
  /** L'historique, par pages (#106) : la clé d'une requête infinie. */
  history: () => ["reminders", "history"] as const,
  // Sous la MÊME racine que les deux segments : toute mutation de rappel doit périmer le résumé aussi, et
  // `useReminderMutation` invalide déjà `all` d'un seul geste — le compteur suit sans une ligne de
  // plus. Une racine à part aurait laissé une tuile figée après un « marquer fait ».
  summary: () => ["reminders", "summary"] as const,
};

/**
 * La clé que porte toute mutation de rappel, posée par `useReminderMutation` des deux clients
 * (#136). Ce n'est pas une lecture : aucune invalidation ne la vise, elle sert à RETROUVER les
 * mutations en route.
 */
export const REMINDER_MUTATION_KEY = ["reminders", "mutation"] as const;

/**
 * Les mutations en route sur CE rappel (#136), au format des filtres de TanStack Query
 * (`useIsMutating`). Chaque geste d'un rappel — fait, repousser — a sa propre mutation : sans ce
 * filtre commun, « Repousser » restait ouvert pendant que « Marquer fait » partait, et un report
 * arrivé après coup redatait un rappel déjà fait.
 *
 * Le rappel se reconnaît à l'`id` des variables, que portent le statut et le report ; une création
 * n'en a pas et n'est jamais comptée.
 */
export function reminderMutationFilters(reminderId: string) {
  return {
    mutationKey: REMINDER_MUTATION_KEY,
    predicate: (mutation: { state: { variables: unknown } }) => {
      const variables = mutation.state.variables;
      return (
        typeof variables === "object" &&
        variables !== null &&
        "id" in variables &&
        variables.id === reminderId
      );
    },
  };
}

export type ReminderApi = {
  /**
   * Les rappels à traiter, le plus en retard en tête (#106) — `REMINDER_PAGE_SIZE` au plus, sans
   * page suivante : l'ordre de travail, imposé par l'API.
   */
  pending: () => Promise<ReminderDto[]>;
  /**
   * Une page de l'historique — faits et abandonnés —, du plus récemment touché au plus ancien
   * (#106). `before` est le `nextCursor` de la page précédente, `null` pour la première.
   */
  history: (before: string | null) => Promise<ReminderHistoryPageDto>;
  /**
   * Les compteurs, sans les lignes : la tuile du tableau de bord, et le total de chaque segment de
   * « Mes rappels » (#106). Le comptage est fait en SQL — charger les listes pour les mesurer
   * renoncerait à l'index.
   */
  summary: () => Promise<ReminderSummaryDto>;
  /** 400 si la cible n'appartient pas au coach — elle n'est pas contrainte par une clé étrangère. */
  create: (input: CreateReminderInput) => Promise<ReminderDto>;
  /** Fait / abandonné / rouvert : un toggle, réversible dans les deux sens. Idempotent. */
  updateStatus: (id: string, input: UpdateReminderStatusInput) => Promise<ReminderDto>;
  /**
   * Repousser l'échéance, corriger la note, ou les deux (#105). PATCH sur la RESSOURCE, là où le
   * statut a sa propre sous-route : ce sont deux gestes distincts, et les fondre obligerait un
   * simple report à transmettre un statut qu'il ne change pas.
   *
   * Idempotent lui aussi : un corps qui ne change rien ne redate pas le rappel. 404 si le rappel
   * n'est pas au coach courant — le scope ne le voit pas, il n'existe donc pas pour lui.
   */
  update: (id: string, input: UpdateReminderInput) => Promise<ReminderDto>;
};

export function createReminderApi(api: ApiClient): ReminderApi {
  return {
    pending: () => api.get<ReminderDto[]>("/reminders/pending"),
    history: (before) =>
      api.get<ReminderHistoryPageDto>(
        before == null
          ? "/reminders/handled"
          : `/reminders/handled?before=${encodeURIComponent(before)}`,
      ),
    summary: () => api.get<ReminderSummaryDto>("/reminders/summary"),
    create: (input) => api.post<ReminderDto>("/reminders", input),
    updateStatus: (id, input) => api.patch<ReminderDto>(`/reminders/${id}/status`, input),
    update: (id, input) => api.patch<ReminderDto>(`/reminders/${id}`, input),
  };
}

/**
 * Les trois lectures de « Mes rappels », clé et appel ensemble (#106) : les rappels à traiter,
 * l'historique par pages, le résumé. Le web et le mobile les lisent telles quelles, et n'y ajoutent
 * que leurs réglages (`enabled` de l'historique) — écrites deux fois, une clé aurait pu changer
 * d'un côté sans l'autre.
 *
 * L'API est passée à chaque lecture, et non liée une fois pour toutes : c'est elle que les tests
 * des apps remplacent, au module qui l'expose.
 */
export function reminderQueries(reminders: ReminderApi) {
  return {
    pending: { queryKey: reminderKeys.pending(), queryFn: () => reminders.pending() },
    history: { queryKey: reminderKeys.history(), ...boxPagesOptions(reminders.history) },
    summary: { queryKey: reminderKeys.summary(), queryFn: () => reminders.summary() },
  };
}
