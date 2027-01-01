/**
 * Un catalogue de textes typé, hors i18next (#936) : chaque entrée est un texte, ou une fonction de
 * ses paramètres. Le français donne la forme, et `CatalogIn` l'impose aux autres langues : une clé
 * oubliée ou un paramètre de trop ne compile pas.
 */
// biome-ignore lint/suspicious/noExplicitAny: le paramètre est celui que chaque entrée déclare.
export type CatalogText = string | ((params: any) => string);

export type CatalogIn<Source extends Record<string, CatalogText>> = {
  readonly [K in keyof Source]: Source[K] extends (params: infer P) => string
    ? (params: P) => string
    : string;
};

/** Les arguments qui suivent la clé : les paramètres du texte, ou rien s'il n'en a pas. */
export type CatalogParams<Text> = Text extends (params: infer P) => string ? [params: P] : [];

export function renderText(text: CatalogText, params: unknown): string {
  return typeof text === "function" ? text(params) : text;
}
