import type {
  CoachFeedbackCountsDto,
  CoachFeedbackPageDto,
  CoachFeedbackSummaryDto,
  FeedbackInboxFilter,
  SessionFeedbackDto,
} from "../dto/feedback.schema";
import type { ApiClient } from "./client";

/**
 * Appels HTTP de la LECTURE des débriefs par le coach, partagés web ↔ mobile.
 *
 * Le pendant exact de `createAthleteFeedbackApi` : même entité, autre bout. L'athlète ÉCRIT sous
 * `/me/scheduled-sessions/:id/feedback` (`@Roles([ATHLETE])`), le coach LIT sous `/feedbacks`
 * (`@Roles([COACH])`). Deux contrôleurs, deux gardes, deux modules — pas deux copies.
 *
 * `coachReadAt` est le pivot de cette surface : la lecture du Coach COURANT (#610), il alimente sa
 * tuile « Débriefs à relire », et il **repasse à `null`** quand l'athlète complète son débrief. « Non lu » veut donc dire « quelque
 * chose reste à lire », pas « jamais ouvert » — d'où une route de marquage explicite plutôt qu'un
 * effet de bord de la lecture.
 */

/**
 * Racine distincte de `myFeedbackKeys` (`["my-feedback"]`), qui désigne la surface athlète. Un
 * singulier contre un pluriel « marcherait » tant qu'un rôle exclut l'autre, et casserait en
 * silence avec la double capacité (#7).
 */
export const coachFeedbackKeys = {
  all: ["feedbacks"] as const,
  list: () => ["feedbacks", "list"] as const,
  /**
   * La boîte paginée (#201), une requête infinie par segment et par recherche : changer de segment
   * ne mélange pas ses pages à celles de l'autre. Le terme est coupé comme l'API le coupe — « léa »
   * et « léa  » sont la même boîte.
   */
  inbox: (filter: FeedbackInboxFilter) =>
    ["feedbacks", "inbox", filter.segment, filter.q.trim()] as const,
  /** UN débrief par son id : le volet de lecture ne le cherche plus dans une liste incomplète. */
  detail: (feedbackId: string) => ["feedbacks", "detail", feedbackId] as const,
  /** Les chiffres de la boîte et du tableau de bord, servis par l'API. */
  counts: () => ["feedbacks", "counts"] as const,
  bySession: (sessionId: string) => ["feedbacks", "session", sessionId] as const,
};

export type CoachFeedbackApi = {
  /** Tous les débriefs reçus, du plus récemment touché au plus ancien (ordre imposé par l'API). */
  list: () => Promise<CoachFeedbackSummaryDto[]>;
  /**
   * Une page de la boîte (#201) : la plus récente sans `before`, sinon celle qui suit ce curseur,
   * filtrée par l'API — jamais sur la page chargée.
   */
  page: (filter: FeedbackInboxFilter, before: string | null) => Promise<CoachFeedbackPageDto>;
  /** Un débrief par son id ; 404 s'il n'est pas lisible par le Coach courant. */
  get: (feedbackId: string) => Promise<CoachFeedbackSummaryDto>;
  /** À traiter, non lus, et non lus par athlète. */
  counts: () => Promise<CoachFeedbackCountsDto>;
  /** `null` si la séance n'a pas encore été débriefée — l'absence est un état normal. */
  getBySession: (sessionId: string) => Promise<SessionFeedbackDto | null>;
  /** Pose la lecture du Coach courant. Idempotent : rouvrir ne redate pas la lecture. */
  markRead: (feedbackId: string) => Promise<CoachFeedbackSummaryDto>;
};

export function createCoachFeedbackApi(api: ApiClient): CoachFeedbackApi {
  return {
    list: () => api.get<CoachFeedbackSummaryDto[]>("/feedbacks"),
    page: (filter, before) =>
      api.get<CoachFeedbackPageDto>(`/feedbacks${inboxQuery(filter, before)}`),
    get: (feedbackId) => api.get<CoachFeedbackSummaryDto>(`/feedbacks/${feedbackId}`),
    counts: () => api.get<CoachFeedbackCountsDto>("/feedbacks/counts"),
    getBySession: (sessionId) =>
      api.get<SessionFeedbackDto | null>(`/scheduled-sessions/${sessionId}/feedback`),
    markRead: (feedbackId) => api.post<CoachFeedbackSummaryDto>(`/feedbacks/${feedbackId}/read`),
  };
}

/**
 * `?segment=…&q=…&before=…`, assemblée à la main comme `pageQuery` des messages : le paquet
 * compilé pour l'API n'a pas `URLSearchParams`. Une recherche vide n'est pas envoyée.
 */
function inboxQuery(filter: FeedbackInboxFilter, before: string | null): string {
  const q = filter.q.trim();
  const params = [
    `segment=${filter.segment}`,
    q === "" ? null : `q=${encodeURIComponent(q)}`,
    before == null ? null : `before=${encodeURIComponent(before)}`,
  ].filter((param) => param != null);
  return `?${params.join("&")}`;
}
