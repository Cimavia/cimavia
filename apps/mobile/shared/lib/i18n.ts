import { resolveLocale } from "@cmv/shared";
import { getLocales } from "expo-localization";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locale/en.json";
import fr from "../locale/fr.json";

/**
 * Les langues du téléphone, dans l'ordre de préférence que lui a donné son propriétaire (#88).
 * Relues à chaque appel, non mises en cache : `useAccountLocale` les rappelle à chaque changement
 * de session. Un changement de langue du système sous l'app ouverte n'en déclenche aucun — assumé,
 * « Tranché en #88 » (`docs/dette/interface-et-i18n.md`).
 */
export function deviceLanguages(): string[] {
  return getLocales().map((locale) => locale.languageTag);
}

/**
 * i18n prêt dès le départ (règle dure).
 *
 * La langue de départ est celle du TÉLÉPHONE (#88) : c'est la seule connue avant la session, et
 * celle des écrans de connexion et d'inscription. `useAccountLocale` passe ensuite à celle du
 * compte, dès que la session la donne (`resolveLocale` porte l'ordre des deux). Les formateurs Intl
 * lisent `i18n.language` : dates et montants suivent du même coup.
 */
// `void` : les ressources sont en ligne, l'init est synchrone en pratique et sa promesse ne rejette
// pas — rien à attendre avant le premier rendu.
void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: resolveLocale(null, deviceLanguages()),
  fallbackLng: "fr",
  interpolation: { escapeValue: false },
});

export default i18n;
