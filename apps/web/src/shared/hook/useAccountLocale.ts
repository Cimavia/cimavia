import { resolveLocale } from "@cmv/shared";
import * as Sentry from "@sentry/react";
import { useEffect } from "react";
import { authClient } from "@/shared/lib/auth";
import { changeLocale } from "@/shared/lib/i18n";

/**
 * Met l'interface dans la langue du COMPTE dès que la session la donne, et la rend à celle du
 * navigateur à la déconnexion (#88).
 *
 * La langue du compte suit la personne d'un navigateur à l'autre, et c'est celle de ses e-mails :
 * l'interface ne doit pas en parler une autre. Elle se change dans le compte ; la session relue
 * après `updateUser` la ramène ici, et l'écran bascule sans rechargement.
 *
 * Le catalogue d'une langue arrive à la demande (`changeLocale`) : l'écran bascule une fois chargé.
 * Chaque changement de session lui est passé, même vers la langue déjà affichée : c'est elle qui
 * annule une bascule encore en chargement — une déconnexion pendant que l'anglais arrive. Un
 * chargement en échec garde l'interface dans sa langue et part à Sentry ; le prochain rechargement
 * de la page retente.
 *
 * La langue du compte arrive avec la session : une app rechargée s'affiche d'abord dans celle du
 * navigateur, le temps de la lire. Assumé — c'est l'attente de la session qui s'affiche alors.
 *
 * Appelé depuis `routes/__root.tsx`, comme `useSentryUser` et pour la même raison : c'est le seul
 * composant monté sur toutes les routes, écrans d'authentification compris.
 */
export function useAccountLocale(): void {
  const { data } = authClient.useSession();
  const accountLocale = data?.user.locale;

  useEffect(() => {
    const locale = resolveLocale(accountLocale, navigator.languages);
    changeLocale(locale).catch((error: unknown) => Sentry.captureException(error));
  }, [accountLocale]);
}
