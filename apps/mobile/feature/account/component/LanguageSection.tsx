import { Locale, resolveLocale } from "@cmv/shared";
import { useMutation } from "@tanstack/react-query";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { CmvText, CmvToggleChip } from "@/shared/component";
import { authClient } from "@/shared/lib/auth";

// i18n-values account.language.option: Locale
const LOCALES: readonly Locale[] = Object.values(Locale);

/**
 * La langue du compte (#88), choisie sur place dans le Profil.
 *
 * La maquette (`athlete_profile.dc.html`) en fait une ligne « Langue · Français » qui ouvrirait un
 * écran à elle ; deux pastilles tiennent dans la page, et un écran qui n'aurait contenu qu'elles
 * ferait payer une navigation pour rien — le raisonnement de #66 pour les notifications.
 *
 * Bascule immédiate : la session relue après `updateUser` porte la nouvelle langue, et
 * `useAccountLocale` fait basculer l'app. Cette section n'appelle pas `changeLanguage` elle-même,
 * pour que l'interface ne parle jamais une langue que le compte n'a pas enregistrée.
 *
 * Chaque langue se nomme dans SA langue (« English » sous une interface française) : c'est par elle
 * qu'on retrouve son chemin dans une interface qu'on ne lit pas.
 */
export function LanguageSection() {
  const { t, i18n } = useTranslation();
  const { data: session } = authClient.useSession();

  const update = useMutation({
    mutationFn: async (locale: Locale) => {
      const { error } = await authClient.updateUser({ locale });
      if (error) throw error;
    },
  });

  // Ce qui s'affiche coché, et ce qui est enregistré : une langue illisible en base (antérieure au
  // contrôle de l'API) s'affiche sous la langue de repli, et la choisir doit l'écrire.
  const stored = session?.user.locale;
  const current = resolveLocale(stored, [i18n.language]);

  function choose(locale: Locale) {
    if (locale !== stored && !update.isPending) update.mutate(locale);
  }

  return (
    <View className="gap-2">
      <CmvText className="font-cmv-display text-cmv-text-hi text-lg">
        {t("account.language.title")}
      </CmvText>
      <CmvText className="text-cmv-text-mid text-sm">{t("account.language.description")}</CmvText>
      <View
        accessibilityRole="radiogroup"
        accessibilityLabel={t("account.language.title")}
        className="flex-row gap-2"
      >
        {LOCALES.map((locale) => (
          <CmvToggleChip
            key={locale}
            pressed={locale === current}
            onToggle={() => choose(locale)}
            label={t(`account.language.option.${locale}`)}
            // Chaque langue est nommée dans la sienne : VoiceOver doit la prononcer ainsi.
            accessibilityLanguage={locale}
          />
        ))}
      </View>
      {update.isError ? (
        <CmvText className="text-cmv-error-on text-sm">{t("account.language.error")}</CmvText>
      ) : null}
    </View>
  );
}
