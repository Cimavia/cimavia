import { Locale } from "@cmv/shared";
import i18n from "i18next";
import { initReactI18next } from "react-i18next";
import fr from "../locale/fr.json";

type Translation = typeof fr;

/**
 * Le catalogue de chaque langue. Le français, langue par défaut du produit, est dans le bundle ;
 * les autres sont des chunks chargés à la demande (#88). Les embarquer tous ferait payer à chaque
 * Coach, au premier affichage, un catalogue qu'il ne lira pas — 71 Ko pour l'anglais, de quoi
 * crever le budget du bundle initial (#629). Une langue ajoutée à `Locale` sans catalogue ne
 * compile pas.
 */
const CATALOGS: Record<Locale, () => Promise<{ default: Translation }>> = {
  [Locale.FR]: () => Promise.resolve({ default: fr }),
  [Locale.EN]: () => import("../locale/en.json"),
};

/**
 * i18n prêt dès le départ (règle dure), en français : c'est la seule langue sans chargement.
 * `main.tsx` passe à celle du navigateur AVANT de monter l'app, `useAccountLocale` ensuite à celle
 * du compte, dès que la session la donne.
 *
 * `<html lang>` suit chaque changement : un lecteur d'écran prononcerait sinon de l'anglais avec
 * une voix française, et le navigateur proposerait de traduire une page déjà dans sa langue.
 * Branché AVANT `init`, qui pose la première langue par ce même événement.
 */
i18n.on("languageChanged", (language) => {
  document.documentElement.lang = language;
});

// `void` : la ressource est en ligne, l'init est synchrone en pratique et sa promesse ne rejette
// pas — rien à attendre avant le premier rendu.
void i18n.use(initReactI18next).init({
  resources: { [Locale.FR]: { translation: fr } },
  lng: Locale.FR,
  fallbackLng: Locale.FR,
  interpolation: { escapeValue: false },
});

/** La dernière langue demandée : seule elle s'applique, quel que soit l'ordre des chargements. */
let requested: Locale = Locale.FR;

/**
 * Passe l'interface dans `locale`, son catalogue chargé d'abord : l'écran ne bascule qu'une fois
 * TOUT le catalogue là, jamais sur des clés brutes ni un mélange des deux langues.
 *
 * Une demande dépassée par une autre pendant son chargement ne s'applique pas : un compte anglais
 * qui se déconnecte avant l'arrivée du catalogue doit retrouver la langue du navigateur, pas
 * l'anglais au retour du chunk. C'est pourquoi l'appeler vers la langue déjà affichée n'est pas
 * vain : la demande en cours tombe. Un chargement qui échoue rejette ; l'interface reste dans sa
 * langue.
 */
export async function changeLocale(locale: Locale): Promise<void> {
  requested = locale;
  if (!i18n.hasResourceBundle(locale, "translation")) {
    const { default: translation } = await CATALOGS[locale]();
    i18n.addResourceBundle(locale, "translation", translation);
  }
  if (requested === locale && i18n.language !== locale) await i18n.changeLanguage(locale);
}

export default i18n;
