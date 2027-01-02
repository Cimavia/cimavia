import { type Locale, resolveLocale } from "@cmv/shared";

/**
 * La langue dans laquelle répondre (#936) : la première d'`Accept-Language` que l'app parle, le
 * français sinon — un appel sans en-tête, ou dans une langue sans catalogue.
 *
 * C'est l'en-tête et non `User.locale` : un refus peut tomber avant toute session, et la langue du
 * compte demanderait une lecture en base pour dire non. Les apps y mettent la langue qu'elles
 * AFFICHENT, jamais celle du système, que le navigateur enverrait à sa place.
 *
 * Les poids (`;q=`) ne sont pas lus : nos clients envoient une seule langue, et les navigateurs
 * rangent déjà les leurs par préférence.
 */
export function requestLocale(header: string | string[] | undefined): Locale {
  const tags = [header ?? []].flat().flatMap((value) => value.split(","));
  return resolveLocale(
    null,
    tags.map((tag) => tag.split(";")[0]?.trim() ?? ""),
  );
}
