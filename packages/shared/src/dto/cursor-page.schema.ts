import { z } from "zod";
import { schemaMessage } from "../schema-message";

/**
 * Pagination par CURSEUR, pour les flux lus du plus récent vers le passé (#77) : les messages
 * d'un fil d'abord, les notifications ensuite (#78), qui reprennent ces schémas tels quels.
 *
 * Un curseur et non un offset : des messages arrivent pendant qu'on remonte le fil, et un offset
 * décalerait d'autant la page suivante, qui sauterait ou répéterait des lignes. Les listes triées
 * et filtrées où l'on saute d'une page à l'autre (exercices, séances) suivent l'autre schéma,
 * `?page` / `?limit` (#79) : le curseur ne sait pas aller à la page 4.
 *
 * Le curseur est OPAQUE pour les clients : ils le reçoivent dans `nextCursor` et le rendent tel
 * quel dans `?before=`. Seule l'API sait ce qu'il contient, et c'est elle qui le refuse s'il est
 * illisible.
 */

/** Au-delà, une page n'en est plus une : c'est le fil entier, ce que la pagination retire. */
export const CURSOR_PAGE_MAX_LIMIT = 100;

/**
 * La forme d'un curseur, sans son contenu : de la base64url, d'une longueur qu'aucun curseur émis
 * n'approche. Le contenu, lui, se vérifie au décodage, côté API.
 */
export const pageCursorSchema = z
  .string()
  .min(1)
  .max(256)
  .regex(/^[\w-]+$/);

/**
 * `?before=<curseur>&limit=<n>` : la page de ce qui précède le curseur, la plus récente sans lui.
 *
 * `?since=<curseur>` : la page la plus récente RELUE depuis sa frontière — tout ce qui n'est pas
 * plus ancien que le curseur, ce qu'elle tenait et ce qui est arrivé depuis. C'est ainsi qu'un
 * client la relit sans faire glisser les pages d'avant, qui se relisent au même curseur : relue
 * comme « les `limit` plus récents », chaque arrivée en pousserait une vers la page d'avant. Elle
 * est bornée à `CURSOR_PAGE_MAX_LIMIT` : au-delà, l'API rend la page la plus récente, de `limit`,
 * avec un curseur neuf, et le client recoud ses pages à partir de lui. `before` et `since`
 * s'excluent.
 *
 * `.strict()` : un paramètre mal nommé (`?cursor=`, `?Before=`) serait sinon écarté, et l'API
 * servirait la page la plus récente avec le même `nextCursor` — une remontée qui boucle sur les
 * mêmes lignes. `as` y est donc déclaré : ces routes servent les deux capacités, et `?as=` arrive
 * dans la même requête. C'est l'intercepteur de tenancy qui le lit et le refuse au besoin ; ici, il
 * n'est que toléré.
 */
export function cursorPageQuerySchema(defaultLimit: number) {
  return z
    .object({ ...boxPageQueryShape(defaultLimit), since: pageCursorSchema.optional() })
    .strict()
    .refine((query) => query.before == null || query.since == null, {
      message: schemaMessage("page.beforeOrSince"),
    });
}

/**
 * `?before=<curseur>&limit=<n>&as=` seuls : la requête d'une BOÎTE, lue page par page depuis la
 * première (débriefs #201, historique des rappels #106) — sans `?since=`, qui ne sert qu'à relire
 * la page la plus récente d'un fil. Une forme et non un schéma : chaque boîte y ajoute ses filtres,
 * puis le `.strict()` qui refuse un paramètre mal nommé (cf. `cursorPageQuerySchema`).
 */
export function boxPageQueryShape(defaultLimit: number) {
  return {
    before: pageCursorSchema.optional(),
    limit: z.coerce.number().int().min(1).max(CURSOR_PAGE_MAX_LIMIT).default(defaultLimit),
    as: z.string().optional(),
  };
}

/**
 * Une page : ses lignes dans l'ordre où le flux se lit — un fil du plus ANCIEN au plus récent, la
 * boîte des débriefs du plus récent au plus ancien (#201) —, et le curseur de la page qui suit. `nextCursor` à `null` veut dire « rien de plus ancien », pas « inconnu » :
 * l'API le sait toujours, elle a demandé une ligne de plus que la page pour le savoir.
 */
export function cursorPageSchema<T extends z.ZodType>(item: T) {
  return z.object({
    items: z.array(item),
    nextCursor: pageCursorSchema.nullable(),
  });
}

/** Une page, côté type, quel que soit le flux. */
export type CursorPage<T> = { items: T[]; nextCursor: string | null };
