import type { CursorPage } from "../dto/cursor-page.schema";
import {
  type CoachFeedbackSummaryDto,
  FeedbackInboxSegment,
  type MediaType,
  maxFeedbackMediaCount,
} from "../dto/feedback.schema";

/**
 * Les segments de la boîte, dans l'ordre où le web et le mobile les montrent (#202) : « À traiter »
 * d'abord, la file que le Coach vient vider ; « Tous » au bout. Une table et non deux recopies :
 * l'ordre et les libellés sont une seule décision, comme `MESSAGE_ATTACHMENT_LABEL_KEY`.
 */
export const FEEDBACK_INBOX_SEGMENTS = [
  { value: FeedbackInboxSegment.TO_PROCESS, labelKey: "feedback.inbox.filter.todo" },
  { value: FeedbackInboxSegment.UNREAD, labelKey: "feedback.inbox.filter.unread" },
  { value: FeedbackInboxSegment.ALL, labelKey: "feedback.inbox.filter.all" },
] as const satisfies readonly { value: FeedbackInboxSegment; labelKey: string }[];

/**
 * Le vide d'un segment, sans recherche : chacun dit ce qu'il trie, aucun ne dit « rien reçu » à
 * tort — « À traiter » vide veut dire « tout est traité », pas « aucun débrief ».
 */
export const FEEDBACK_INBOX_EMPTY_KEY = {
  [FeedbackInboxSegment.TO_PROCESS]: {
    title: "feedback.inbox.allDone.title",
    description: "feedback.inbox.allDone.description",
  },
  [FeedbackInboxSegment.UNREAD]: {
    title: "feedback.inbox.allRead.title",
    description: "feedback.inbox.allRead.description",
  },
  [FeedbackInboxSegment.ALL]: {
    title: "feedback.inbox.empty.title",
    description: "feedback.inbox.empty.description",
  },
} as const satisfies Record<FeedbackInboxSegment, { title: string; description: string }>;

/**
 * La boîte telle que le cache client la tient depuis #201 : les pages chargées, la plus RÉCENTE
 * d'abord, puis chaque page plus ancienne à mesure qu'on descend. Forme des requêtes infinies de
 * TanStack, redite ici comme `MessagePages` : `@cmv/shared` n'en dépend pas.
 */
export type FeedbackInboxPages = {
  pages: readonly CursorPage<CoachFeedbackSummaryDto>[];
  pageParams: readonly unknown[];
};

/**
 * La boîte à afficher, du plus récemment touché au plus ancien : les pages bout à bout, chaque
 * débrief UNE fois. Fait pour l'option `select` de la requête infinie.
 *
 * Le doublon est le prix du curseur sur `updatedAt` (#201) : un débrief chargé en page 3, que
 * l'athlète complète, remonte en tête — la relecture de la page 1 le rend, la page 3 encore en cache
 * le garde. On garde la PREMIÈRE occurrence : une ligne ne fait que remonter, celle du haut est
 * donc la plus fraîche.
 */
export function inboxOfPages(data: FeedbackInboxPages): CoachFeedbackSummaryDto[] {
  const seen = new Set<string>();
  const inbox: CoachFeedbackSummaryDto[] = [];
  for (const page of data.pages) {
    for (const feedback of page.items) {
      if (seen.has(feedback.id)) continue;
      seen.add(feedback.id);
      inbox.push(feedback);
    }
  }
  return inbox;
}

/**
 * Le débrief à montrer OUVERT (#201) : sa lecture par l'id (`detail`), ou la ligne de la boîte
 * (`row`) quand elle est plus récente.
 *
 * La lecture par l'id n'est pas sondée, la boîte l'est : quand l'athlète complète le débrief ouvert,
 * c'est la ligne qui l'apprend la première — nouveau texte, `coachReadAt` repassé à `null`, et le
 * volet doit le remarquer lu. `updatedAt` en décide : il bouge quand l'athlète écrit, pas quand le
 * Coach lit. À date égale, la lecture par l'id gagne : c'est elle que le marquage lu vient
 * d'écrire, la ligne ne l'a pas encore relu.
 *
 * Sans lecture par l'id — en route, ou en panne —, la ligne suffit : le volet ne se vide pas sous
 * un débrief que la liste montre. Ni l'un ni l'autre : `null`.
 */
export function openedFeedback(
  row: CoachFeedbackSummaryDto | undefined,
  detail: CoachFeedbackSummaryDto | undefined,
): CoachFeedbackSummaryDto | null {
  if (detail == null) return row ?? null;
  if (row != null && row.updatedAt > detail.updatedAt) return row;
  return detail;
}

/** Ce dont dépend le badge « Répondu » d'une ligne de débrief. */
export type FeedbackReplyState = { firstReply: { coachId: string; coachName: string } | null };

/**
 * Le badge « Répondu » d'un débrief, vu par le Coach `viewerId` (#610) :
 * - `null` : personne n'a répondu, pas de badge ;
 * - `{ by: null }` : la première réponse est la sienne — « Répondu », sans nom ;
 * - `{ by: "M" }` : un autre Coach a répondu le premier — « Répondu par M ».
 *
 * On ne nomme que ce qui n'est pas à soi, comme « Partagé par M » (#607) : son propre nom sur
 * chaque ligne noierait celles qui comptent.
 *
 * `viewerId` absent (session pas encore lue) : on nomme. Taire un nom à tort ferait passer la
 * réponse de M pour la sienne ; le nommer à tort ne trompe personne.
 */
export function replyBadge(
  feedback: FeedbackReplyState,
  viewerId: string | undefined,
): { by: string | null } | null {
  const reply = feedback.firstReply;
  if (reply == null) return null;
  return { by: reply.coachId === viewerId ? null : reply.coachName };
}

/**
 * Ce dont dépend « reste-t-il de la place pour ce type de média ? » : la liste des médias déjà
 * attachés, et rien d'autre.
 */
export type FeedbackMediaSlots = { media: readonly { type: MediaType }[] };

/**
 * Combien de médias de ce type l'athlète peut encore joindre.
 *
 * Le quota ne peut PAS vivre dans le schéma Zod : il dépend de l'état en base, que seul le service
 * connaît (il compte, puis rejette en 409). Cette dérivation est ce qui permet au client d'éteindre
 * le bouton d'ajout **avant** d'envoyer un fichier pour rien — et `maxFeedbackMediaCount` reste la
 * source unique de la valeur, des deux côtés.
 *
 * `feedback` à `null` = aucun débrief encore créé : tous les emplacements sont libres. C'est un
 * état légitime, pas une absence de donnée — un débrief média-seul commence forcément là.
 */
export function remainingMediaSlots(
  feedback: FeedbackMediaSlots | null | undefined,
  type: MediaType,
): number {
  const used = feedback?.media.filter((item) => item.type === type).length ?? 0;
  return maxFeedbackMediaCount(type) - used;
}

/**
 * Ce que devient le texte en cours de saisie quand un débrief (re)chargé est examiné — à chaque
 * changement de son identité, qui naît notamment au premier média joint (#284). Même règle, champ
 * par champ, pour les termes de facturation du builder web, réexaminés à chaque lecture (#334).
 *
 * Le brouillon gagne dès qu'il diffère du texte chargé au dernier examen : l'athlète a écrit
 * depuis, et rien ne détruit une saisie en cours — pas même un texte écrit entre-temps sur un autre
 * appareil, que l'enregistrement écrasera comme l'upsert le fait déjà. Sinon, le champ reprend le
 * texte chargé : un débrief se complète en plusieurs fois.
 *
 * On compare plutôt qu'on ne lève un drapeau à la frappe : un drapeau remis à zéro par
 * l'enregistrement perdrait ce qui a été tapé pendant l'envoi.
 *
 * `null` (aucun texte, ou aucun débrief) et le champ vide se valent ici : le champ ne sait pas les
 * distinguer, et c'est bien « rien d'écrit » dans les deux cas.
 */
export function draftAfterLoad(
  draft: string,
  lastLoaded: string | null,
  loaded: string | null,
): string {
  return draft === (lastLoaded ?? "") ? (loaded ?? "") : draft;
}
