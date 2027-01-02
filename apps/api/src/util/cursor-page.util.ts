import { CURSOR_PAGE_MAX_LIMIT } from "@cmv/shared";
import { BadRequestException } from "@nestjs/common";
import { refusal } from "../problem/refusal";

/**
 * Le curseur des flux lus du plus récent vers le passé (#77) : les messages d'un fil, puis les
 * notifications (#78) et la boîte des débriefs (#201), qui le reprennent tel quel — il n'y a pas
 * deux curseurs dans le projet.
 *
 * Une POSITION `(at, id)` — l'instant de la colonne de tri, `createdAt` d'un message, `updatedAt`
 * d'un débrief — et non l'id d'une ligne à relire :
 * - `createdAt` seul ne suffit pas, deux lignes peuvent le partager (#867 le rend rare dans un
 *   fil, pas impossible) ; l'id les départage, d'où le tri `createdAt desc, id desc` ;
 * - le curseur de Prisma (`cursor: { id }`) relit la ligne désignée pour en tirer sa position. Un
 *   id pris dans le fil d'un autre, ou une ligne supprimée entre deux pages, en ferait une question
 *   de tenancy ou une erreur. Une position, elle, ne désigne rien : appliquée sous le scope de
 *   l'acteur, elle ne rend que SES lignes, plus anciennes qu'un instant.
 *
 * Encodée en base64url pour rester opaque aux clients : ils n'ont pas à la lire, et ne s'y
 * fieraient pas le jour où elle change.
 */
export type CursorPosition = { at: Date; id: string };

/**
 * La colonne qui ordonne le flux. `updatedAt` n'est pas monotone — un débrief complété remonte —,
 * et c'est assumé là où il sert (`CoachFeedbackService.list`) : la ligne remontée saute des pages
 * suivantes, la relecture de la première la rend, et le client dédoublonne.
 */
export type CursorColumn = "createdAt" | "updatedAt";

/** Du plus récent au plus ancien, l'id départageant une égalité de date. */
export const NEWEST_FIRST = [{ createdAt: "desc" }, { id: "desc" }] as const;

/** Du plus récemment touché au plus ancien : l'ordre de la boîte des débriefs. */
export const RECENTLY_TOUCHED_FIRST = [{ updatedAt: "desc" }, { id: "desc" }] as const;

export function encodeCursor({ at, id }: CursorPosition): string {
  return Buffer.from(JSON.stringify([at.toISOString(), id])).toString("base64url");
}

/**
 * La position qu'un curseur reçu désigne. Le schéma de requête n'en a vérifié que la forme ; le
 * contenu se vérifie ici, et un curseur qui ne vient pas de `encodeCursor` est un 400 — pas une
 * première page servie en silence, que le client prendrait pour la suite.
 */
export function decodeCursor(cursor: string): CursorPosition {
  const position = readPosition(cursor);
  if (position == null) throw new BadRequestException(refusal("page.unreadableCursor"));
  return position;
}

function readPosition(cursor: string): CursorPosition | null {
  let parsed: unknown;
  try {
    parsed = JSON.parse(Buffer.from(cursor, "base64url").toString("utf8"));
  } catch {
    return null;
  }
  if (!Array.isArray(parsed) || parsed.length !== 2) return null;
  const [iso, id] = parsed;
  if (typeof iso !== "string" || typeof id !== "string" || id === "") return null;
  const at = new Date(iso);
  if (Number.isNaN(at.getTime()) || at.toISOString() !== iso) return null;
  return { at, id };
}

/** « Strictement avant la position », sur la colonne `K` : la borne d'index, puis les deux branches. */
type Before<K extends CursorColumn> = { [P in K]: { lte: Date } } & {
  OR: ({ [P in K]: { lt: Date } } | ({ [P in K]: Date } & { id: { lt: string } }))[];
};
/** Le complément : la position comprise, et tout ce qui est plus récent. */
type NotBefore<K extends CursorColumn> = { [P in K]: { gte: Date } } & {
  OR: ({ [P in K]: { gt: Date } } | ({ [P in K]: Date } & { id: { gte: string } }))[];
};

/**
 * Le filtre « strictement avant cette position », à poser à côté des conditions de la requête —
 * l'extension de tenancy ajoute la sienne sous `AND`, ce `OR` reste à l'intérieur. Rien sans
 * position : c'est la première page. L'appelant ne pose donc pas de condition à lui sur
 * la colonne de tri, qu'il écraserait.
 *
 * Deux branches plutôt qu'une comparaison de tuples `(createdAt, id) < (…)`, que Prisma n'exprime
 * qu'en SQL brut (règle dure n°1). La borne `createdAt <= …` qui les précède ne change rien au
 * résultat : elle donne à Postgres la plage à lire dans l'index `(…, createdAt)`, qu'un `OR` seul
 * ne lui donne pas — sans elle, chaque page profonde relirait tout ce qui est plus ancien.
 */
export function olderThan<K extends CursorColumn = "createdAt">(
  position: CursorPosition | null,
  column: K = "createdAt" as K,
): Before<K> | Record<string, never> {
  if (position == null) return {};
  return {
    [column]: { lte: position.at },
    OR: [{ [column]: { lt: position.at } }, { [column]: position.at, id: { lt: position.id } }],
  } as Before<K>;
}

/**
 * Le complément exact d'`olderThan` : ce qui n'est PAS plus ancien que la position, elle comprise.
 * C'est la page la plus récente relue depuis sa frontière (`?since=`) — `olderThan` et lui
 * partagent le fil sans trou ni recouvrement. Même borne d'index, même `OU` à l'intérieur.
 */
export function notOlderThan<K extends CursorColumn = "createdAt">(
  position: CursorPosition,
  column: K = "createdAt" as K,
): NotBefore<K> {
  return {
    [column]: { gte: position.at },
    OR: [{ [column]: { gt: position.at } }, { [column]: position.at, id: { gte: position.id } }],
  } as NotBefore<K>;
}

/**
 * La page la plus récente relue depuis `since`, à partir des lignes lues par `NEWEST_FIRST` sous
 * `notOlderThan`, avec `take: CURSOR_PAGE_MAX_LIMIT + 1` :
 * - tout tient sous le plafond → toutes les lignes, et `since` pour curseur — la frontière reste
 *   où elle était, même si la ligne qui la portait a disparu —, ou `null` s'il n'y a plus rien
 *   avant (`hasOlder`) ;
 * - ça déborde (le fil rouvert après une longue absence) → la page la plus récente, de `limit`,
 *   avec son curseur à elle : le client recoud ses pages d'avant à partir de lui.
 */
export async function windowSinceOf<T extends CreatedRow>(
  newestFirst: readonly T[],
  limit: number,
  since: string,
  hasOlder: () => Promise<boolean>,
): Promise<{ rows: T[]; nextCursor: string | null }> {
  if (newestFirst.length > CURSOR_PAGE_MAX_LIMIT) return cursorPageOf(newestFirst, limit);
  return { rows: newestFirst.toReversed(), nextCursor: (await hasOlder()) ? since : null };
}

/**
 * Une page à partir des lignes lues par `NEWEST_FIRST` avec `take: limit + 1` : la ligne de trop
 * dit qu'il en reste plus ancien, sans second comptage. Les lignes reviennent dans l'ordre où un
 * flux se lit — de la plus ancienne à la plus récente —, et le curseur de la page d'avant est la
 * position de la plus ancienne gardée.
 */
export function cursorPageOf<T extends CreatedRow>(
  newestFirst: readonly T[],
  limit: number,
): { rows: T[]; nextCursor: string | null } {
  const { rows, nextCursor } = newestFirstPageOf(newestFirst, limit, "createdAt");
  return { rows: rows.toReversed(), nextCursor };
}

/**
 * Une page lue par l'ordre de `column` avec `take: limit + 1`, laissée du plus récent au plus
 * ancien — l'ordre où se lit une BOÎTE, quand un fil se lit à l'envers (`cursorPageOf`). Le
 * curseur est la position de la plus ancienne gardée, sur la même colonne.
 */
export function newestFirstPageOf<
  K extends CursorColumn,
  T extends { id: string } & Record<K, Date>,
>(newestFirst: readonly T[], limit: number, column: K): { rows: T[]; nextCursor: string | null } {
  const rows = newestFirst.slice(0, limit);
  const oldest = rows.at(-1);
  const nextCursor =
    newestFirst.length > limit && oldest != null
      ? encodeCursor({ at: oldest[column], id: oldest.id })
      : null;
  return { rows, nextCursor };
}

/** Une ligne d'un flux ordonné par sa création : un message. */
type CreatedRow = { id: string; createdAt: Date };
