import { Locale, supportedLocaleOf } from "../locale";
import { formatMmSs } from "./media-format.util";

// Durées d'entraînement : saisie tolérante côté coach, rendu canonique partout.
//
// Distinct de `formatMmSs` (media-format.util), qui rend « m:ss » pour le compteur d'un lecteur.
// Ici la durée est une CONSIGNE écrite à la main — « 30 s » de gainage, « 2'30 » de repos — et
// s'écrit comme un coach l'écrit, dans sa langue (`NOTATION`).
//
// Ces deux fonctions vivent dans `@cmv/shared` parce que trois surfaces en dépendent — la grille
// du constructeur, le rendu athlète mobile et le rendu web. Trois implémentations divergeraient
// sur le premier cas limite venu (« 2m30 » accepté ici, refusé là).

const SECONDS_PER_MINUTE = 60;
export const TRAINING_DURATION_MAX_SECONDS = 24 * 60 * 60;

// « 150 » · « 2:30 » · « 2m30 » · « 2'30 » · « 2min30 » · « 30s » · « 3' ».
//
// Les secondes et leur espace de fin sont dans le MÊME groupe optionnel : écrits séparément
// (`\s*(\d{1,4})?\s*`), deux quantificateurs se disputaient la même suite d'espaces, ce qui
// donne autant de découpages à essayer que d'espaces — du retour arrière pour rien.
const MINUTES_SECONDS = /^(\d{1,4})\s*(?::|'|min|m)\s*(?:(\d{1,4})\s*)?s?$/i;
const SECONDS_ONLY = /^(\d{1,5})\s*s$/i;
const BARE_NUMBER = /^\d{1,5}$/;

/**
 * Une saisie libre → des secondes, ou `null` si elle n'est pas interprétable.
 *
 * Un nombre nu compte des SECONDES : « 150 » vaut 2'30, jamais 150 minutes. C'est ce que fait le
 * coach qui tape vite, et l'affichage canonique le lui confirme aussitôt.
 */
export function parseTrainingDuration(input: string | null | undefined): number | null {
  const value = input?.trim();
  // Stryker disable next-line ConditionalExpression: une saisie vide ne passe aucun motif, le raccourci ne change rien
  if (!value) return null;

  // Les motifs ne laissent passer que des chiffres : un total fini et positif, seul le plafond
  // reste à tenir.
  const bounded = (seconds: number): number | null =>
    seconds <= TRAINING_DURATION_MAX_SECONDS ? seconds : null;

  const minutesSeconds = MINUTES_SECONDS.exec(value);
  if (minutesSeconds) {
    const minutes = Number(minutesSeconds[1]);
    const seconds = minutesSeconds[2] ? Number(minutesSeconds[2]) : 0;
    // « 2:75 » vaut 3'15 : les secondes au-delà de 59 débordent sur les minutes plutôt que d'être
    // refusées. Le rendu canonique montre aussitôt ce qui a été compris, ce qui rattrape la faute
    // de frappe mieux qu'un refus muet.
    return bounded(minutes * SECONDS_PER_MINUTE + seconds);
  }

  const secondsOnly = SECONDS_ONLY.exec(value);
  if (secondsOnly) return bounded(Number(secondsOnly[1]));

  if (BARE_NUMBER.test(value)) return bounded(Number(value));

  return null;
}

type Notation = {
  /** Une minute pleine. */
  minutes: (minutes: number) => string;
  /** Des minutes et des secondes, celles-ci sur deux chiffres. */
  mixed: (minutes: number, seconds: string) => string;
};

/**
 * L'écriture de chaque langue (#950). « 2:30 » ne se lit pas comme une heure : ce format n'en écrit
 * jamais, une heure et demie fait « 90 min ». Chaque écriture se relit par `parseTrainingDuration`,
 * quelle que soit la langue : un champ remis en forme doit rester une saisie valide.
 */
const NOTATION: Record<Locale, Notation> = {
  [Locale.FR]: {
    minutes: (minutes) => `${minutes}'`,
    mixed: (minutes, seconds) => `${minutes}'${seconds}`,
  },
  [Locale.EN]: {
    minutes: (minutes) => `${minutes} min`,
    mixed: (minutes, seconds) => `${minutes}:${seconds}`,
  },
};

/**
 * Des secondes → l'écriture d'un coach. Trois formes selon la grandeur : « 45 s » sous la minute,
 * « 3' » (« 3 min » en anglais) sur une minute pleine, « 2'30 » (« 2:30 ») sinon.
 *
 * `locale` est la langue de l'interface (`i18n.language`), requise : un appelant qui l'oublie
 * écrirait en français à un anglophone. Une langue sans notation s'écrit à la française, celle du
 * produit — comme `resolveLocale`.
 *
 * `null` en entrée → `null` en sortie (règle dure n°5) : au rendu d'afficher « — ». Surtout pas
 * « 0 s », qui ferait passer une durée ABSENTE pour une durée nulle.
 *
 * Surchargée pour que le type porte l'invariant : un NOMBRE rend toujours une chaîne. Sans elle,
 * chaque appelant qui tient déjà un nombre écrivait un repli (`?? ""`, `?? "—"`) qu'aucune entrée
 * n'atteignait — et qui serait devenu un fallback silencieux le jour où l'invariant tombe (#512).
 */
export function formatTrainingDuration(seconds: number, locale: string): string;
export function formatTrainingDuration(
  seconds: number | null | undefined,
  locale: string,
): string | null;
export function formatTrainingDuration(
  seconds: number | null | undefined,
  locale: string,
): string | null {
  if (seconds == null) return null;
  const total = Math.max(0, Math.round(seconds));
  const minutes = Math.floor(total / SECONDS_PER_MINUTE);
  const rest = total % SECONDS_PER_MINUTE;

  if (minutes === 0) return `${rest} s`;
  const notation = NOTATION[supportedLocaleOf(locale) ?? Locale.FR];
  return rest === 0
    ? notation.minutes(minutes)
    : notation.mixed(minutes, String(rest).padStart(2, "0"));
}

/**
 * Le décompte du minuteur, redessiné chaque seconde en très grand. En anglais il garde « m:ss »
 * d'un bout à l'autre : la notation d'une consigne passerait de « 2:01 » à « 2 min » puis « 1:59 »,
 * et « 12 min » déborde d'un petit écran à cette taille (#950). Le français s'écrit comme la
 * consigne, l'apostrophe ne change pas la largeur.
 */
export function formatCountdown(seconds: number, locale: string): string {
  return supportedLocaleOf(locale) === Locale.EN
    ? formatMmSs(seconds)
    : formatTrainingDuration(seconds, locale);
}
