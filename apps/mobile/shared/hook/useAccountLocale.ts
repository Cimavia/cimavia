import { resolveLocale } from "@cmv/shared";
import { useEffect } from "react";
import { authClient } from "@/shared/lib/auth";
import i18n, { deviceLanguages } from "@/shared/lib/i18n";

/**
 * Met l'interface dans la langue du COMPTE dès que la session la donne, et la rend à celle du
 * téléphone à la déconnexion (#88).
 *
 * La langue du compte suit la personne d'un appareil à l'autre, et c'est celle de ses e-mails et de
 * ses push : l'interface ne doit pas en parler une autre. Elle se change dans le profil ; la session
 * relue après `updateUser` la ramène ici, et l'écran bascule sans redémarrage.
 *
 * Appelé depuis `RootLayout`, comme `useSentryUser` et pour la même raison : c'est le seul composant
 * monté sur toutes les routes, écrans d'authentification compris.
 */
export function useAccountLocale(): void {
  const { data } = authClient.useSession();
  const accountLocale = data?.user.locale;

  useEffect(() => {
    const locale = resolveLocale(accountLocale, deviceLanguages());
    if (i18n.language !== locale) void i18n.changeLanguage(locale);
  }, [accountLocale]);
}
