import { z } from "zod";
import type { TypesValuesOf } from "./type/generics.type";

// Langue de l'utilisateur : celles dont l'app a un catalogue (`fr.json`, `en.json` — #87).
export const Locale = {
  FR: "fr",
  EN: "en",
} as const;

export type Locale = TypesValuesOf<typeof Locale>;

/**
 * `User.locale` est une `String` en base, pas un enum Prisma : c'est ce schéma qui le borne, à
 * l'inscription comme au changement de langue (#88). Sans lui, « de » s'enregistrait et le compte
 * lisait l'app et ses e-mails en français sans que rien ne le dise.
 */
export const localeSchema = z.enum(Locale);

const LOCALES: readonly string[] = Object.values(Locale);

/** Une langue que l'app parle, telle quelle (« en », pas « en-GB ») — la garde des catalogues. */
export function isLocale(value: string): value is Locale {
  return LOCALES.includes(value);
}

/**
 * La langue d'une étiquette BCP 47 que l'app parle — « en-GB » → `en`, « fr-CA » → `fr` —, ou
 * `null` si elle n'en parle pas. Seule la langue compte : la région ne choisit aucun catalogue.
 */
export function supportedLocaleOf(tag: string | null | undefined): Locale | null {
  const language = tag?.split("-")[0]?.toLowerCase();
  return language != null && isLocale(language) ? language : null;
}

/**
 * La langue de l'interface (#88), dans cet ordre :
 *
 * 1. celle du COMPTE, dès qu'il y a une session — choisie à l'inscription, changée dans le compte.
 *    Elle suit la personne d'un appareil à l'autre, et c'est aussi celle de ses e-mails et de ses
 *    push : l'interface ne doit pas en parler une autre ;
 * 2. avant connexion, la première langue de l'APPAREIL que l'app parle, dans l'ordre de préférence
 *    du système (`navigator.languages`, `getLocales()` d'expo-localization) ;
 * 3. sinon le français.
 *
 * Le français final n'est pas une valeur de repli qui masquerait une donnée manquante (règle n°5) :
 * c'est la langue par défaut du produit, celle d'un appareil réglé dans une langue que l'app ne
 * parle pas. Une langue de compte illisible — rien ne devrait plus en écrire depuis `localeSchema` —
 * est traitée comme absente, plutôt que d'imposer le français à qui a un appareil en anglais.
 */
export function resolveLocale(
  accountLocale: string | null | undefined,
  deviceTags: readonly string[],
): Locale {
  if (accountLocale != null && isLocale(accountLocale)) return accountLocale;
  for (const tag of deviceTags) {
    const locale = supportedLocaleOf(tag);
    if (locale != null) return locale;
  }
  return Locale.FR;
}
