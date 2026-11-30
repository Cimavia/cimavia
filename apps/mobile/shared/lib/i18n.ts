import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import en from "../locale/en.json";
import fr from "../locale/fr.json";

/**
 * i18n prêt dès le départ (règle dure).
 *
 * `lng: "fr"` reste forcé tant que `en.json` se remplit (#87) : il tombe avec la détection de
 * langue (#88), jamais avant. Un téléphone en anglais lirait sinon un catalogue partiel, replié en
 * silence sur le français, avec des dates anglaises (les formateurs Intl lisent `i18n.language`).
 */
// `void` : les ressources sont en ligne, l'init est synchrone en pratique et sa promesse ne rejette
// pas — rien à attendre avant le premier rendu.
void i18n.use(initReactI18next).init({
  resources: { fr: { translation: fr }, en: { translation: en } },
  lng: "fr",
  fallbackLng: "fr",
  interpolation: { escapeValue: false },
});

export default i18n;
