import { catalog, type Translate } from "@cmv/e2e/catalog";
import { Locale } from "@cmv/shared";
import en from "../../shared/locale/en.json" with { type: "json" };
import fr from "../../shared/locale/fr.json" with { type: "json" };
import { DEVICE_LOCALE_ENV } from "./env";

/**
 * Le catalogue du mobile. Les flux Maestro reçoivent leurs libellés de lui, en variables : un flux
 * n'écrit aucun texte en dur.
 *
 * Celui-ci est celui de l'app CONNECTÉE, qui parle la langue du compte (#88) : `fr`, celle de tout
 * compte du seed.
 */
export const label = catalog("mobile", fr);

const CATALOGS: Record<Locale, Translate> = {
  [Locale.FR]: label,
  [Locale.EN]: catalog("mobile", en, Locale.EN),
};

/**
 * Les libellés des écrans d'AVANT connexion, qui parlent la langue de l'appareil (#88) — l'anglais
 * sur un AVD neuf, celui de la CI compris. Lue au premier appel : le global setup l'a posée avant de
 * lancer les workers. Absente, la suite n'a pas vu d'appareil, et rien ne dit quelle langue chercher.
 */
export function beforeLoginLabel(key: string): string {
  const locale = process.env[DEVICE_LOCALE_ENV];
  const language = Object.values(Locale).find((candidate) => candidate === locale);
  if (language == null) {
    throw new Error(
      `${DEVICE_LOCALE_ENV} absente ou inconnue (${locale}) : le global setup l'aurait posée.`,
    );
  }
  return CATALOGS[language](key);
}
