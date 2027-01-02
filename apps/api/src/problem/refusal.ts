import {
  type CatalogIn,
  type CatalogParams,
  Locale,
  namedSchemaMessage,
  renderText,
  type SchemaMessages,
} from "@cmv/shared";
import { en } from "./locale/en";
import { fr } from "./locale/fr";
import { schemaEn } from "./locale/schema.en";

/**
 * Les refus de l'API, dans la langue de qui les lit (#936).
 *
 * Le service qui refuse ne connaît pas cette langue, et n'a pas à la connaître : il nomme le refus
 * (`refusal("plan.notFound")`), et le filtre d'exception le rend dans celle de la requête. Entre
 * les deux, `message` porte la phrase FRANÇAISE — c'est elle qu'une `HttpException` prend pour
 * `exception.message`, donc ce que lisent les logs, Sentry et les tests : un même refus y garde un
 * seul texte, quelle que soit la langue de l'utilisateur.
 *
 * Un objet typé plutôt qu'i18next, comme pour les e-mails (`mail.catalog.ts`) : une clé sans
 * anglais ne compile pas.
 */
const CATALOG = { [Locale.FR]: fr, [Locale.EN]: en } as const satisfies Record<
  Locale,
  CatalogIn<typeof fr>
>;

/** Les messages des schémas partagés : le français est leur texte même, seul le reste se traduit. */
const SCHEMA_CATALOG: Record<Exclude<Locale, typeof Locale.FR>, CatalogIn<SchemaMessages>> = {
  [Locale.EN]: schemaEn,
};

export type RefusalKey = keyof typeof fr;

/** Un refus nommé : la réponse d'une `HttpException`, que le filtre relit. */
export type Refusal = {
  readonly message: string;
  readonly refusal: { readonly key: RefusalKey; readonly params?: unknown };
};

export function refusal<K extends RefusalKey>(
  key: K,
  ...params: CatalogParams<(typeof fr)[K]>
): Refusal {
  return {
    message: renderText(fr[key], params[0]),
    refusal: { key, params: params[0] },
  };
}

function isRefusal(response: unknown): response is Refusal {
  return typeof response === "object" && response !== null && "refusal" in response;
}

/** Le message qu'une `HttpException` porte : sa réponse est un texte, ou un objet à `message`. */
function messageOf(response: unknown): string | undefined {
  if (typeof response === "string") return response;
  const { message } = (response ?? {}) as { message?: unknown };
  if (typeof message === "string") return message;
  return Array.isArray(message) ? message.join(", ") : undefined;
}

/** Un message de schéma partagé dans la langue demandée ; un autre texte revient tel quel. */
export function schemaMessageIn(message: string, locale: Locale): string {
  const named = namedSchemaMessage(message);
  if (named === null || locale === Locale.FR) return message;
  return renderText(SCHEMA_CATALOG[locale][named.key], named.params);
}

/**
 * La phrase d'un refus dans la langue demandée. Un texte sans clé peut venir d'un schéma partagé,
 * qui sait se traduire ; sinon il revient tel quel : les pannes (5xx) et les refus de Nest ou de
 * Fastify, qu'aucune app n'affiche.
 */
export function refusalText(response: unknown, locale: Locale): string | undefined {
  if (isRefusal(response)) {
    const { key, params } = response.refusal;
    return renderText(CATALOG[locale][key], params);
  }
  const message = messageOf(response);
  return message === undefined ? undefined : schemaMessageIn(message, locale);
}
