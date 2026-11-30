import { Locale, resolveLocale } from "@cmv/shared";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { CmvSegmented, useToast } from "@/shared/component";
import { authClient } from "@/shared/lib/auth";

// i18n-values account.language.option: Locale
const LOCALES: readonly Locale[] = Object.values(Locale);

/**
 * La langue du compte (#88) — une section de l'écran Compte, ouverte à tous, Entreprise comprise.
 *
 * Bascule immédiate, sans bouton « Enregistrer », comme les notifications : un seul choix, sans
 * état intermédiaire à valider. La session relue après `updateUser` porte la nouvelle langue, et
 * `useAccountLocale` fait basculer l'écran — cette section n'appelle pas `changeLanguage` elle-même,
 * pour que l'interface ne parle jamais une langue que le compte n'a pas enregistrée.
 *
 * Chaque langue se nomme dans SA langue (« English » sous une interface française) : c'est par
 * elle qu'on retrouve son chemin dans une interface qu'on ne lit pas.
 */
export function LanguageSection() {
  const { t, i18n } = useTranslation();
  const { data: session } = authClient.useSession();
  const toast = useToast();

  const update = useMutation({
    mutationFn: async (locale: Locale) => {
      const { error } = await authClient.updateUser({ locale });
      if (error) throw error;
    },
    onError: () => toast.error(t("account.language.error")),
  });

  // Ce qui s'affiche coché, et ce qui est enregistré : une langue illisible en base (antérieure au
  // contrôle de l'API) s'affiche sous la langue de repli, et la choisir doit l'écrire.
  const stored = session?.user.locale;
  const current = resolveLocale(stored, [i18n.language]);

  return (
    <section className="flex max-w-xl flex-col gap-cmv-md">
      <h2 className="text-cmv-subtitle text-cmv-text-hi">{t("account.language.title")}</h2>
      <p className="text-cmv-caption text-cmv-text-mid">{t("account.language.description")}</p>
      <CmvSegmented
        ariaLabel={t("account.language.title")}
        options={LOCALES.map((locale) => ({
          value: locale,
          label: t(`account.language.option.${locale}`),
          // Chaque langue est nommée dans la sienne : un lecteur d'écran doit la prononcer ainsi.
          lang: locale,
        }))}
        value={current}
        onChange={(locale) => {
          if (locale !== stored) update.mutate(locale);
        }}
        disabled={update.isPending}
      />
    </section>
  );
}
