import { capabilitiesOf, type TrainingCapability } from "@cmv/shared";
import { cmvColors } from "@cmv/tokens";
import { Ionicons } from "@expo/vector-icons";
import { useRouter } from "expo-router";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { Pressable, ScrollView, View } from "react-native";
import { AvatarSection } from "@/feature/account/component/AvatarSection";
import { DeleteAccountLink } from "@/feature/account/component/DeleteAccountLink";
import { LanguageSection } from "@/feature/account/component/LanguageSection";
import {
  capabilityErrorKey,
  useCapabilityUpdate,
} from "@/feature/account/hook/useCapabilityUpdate";
import { useLogout } from "@/feature/account/hook/useLogout";
import { LegalLinks } from "@/feature/legal";
import { NotificationEmailSection } from "@/feature/notification";
import { CmvButton, CmvScreen, CmvText, CmvWarningNotice } from "@/shared/component";
import { appVersionLabel } from "@/shared/lib/app-version";
import { authClient } from "@/shared/lib/auth";

// i18n-values account.capabilities.option: coach, athlete
// i18n-values account.capabilities.hint: coach, athlete
const OPTIONS: readonly TrainingCapability[] = ["coach", "athlete"];

// Profil : point d'entrée du compte — sa pastille (#119), ses casquettes, ses coachs (#599), ses
// notifications, sa langue.
export function ProfileScreen() {
  const { t } = useTranslation();
  const router = useRouter();
  const logout = useLogout();
  const { data: session, refetch } = authClient.useSession();
  const current = capabilitiesOf(session?.user);
  const version = appVersionLabel();

  const [selected, setSelected] = useState<Set<TrainingCapability>>(
    new Set(OPTIONS.filter((name) => (name === "coach" ? current.isCoach : current.isAthlete))),
  );
  const [error, setError] = useState<string | null>(null);
  const update = useCapabilityUpdate(() => {
    setError(null);
    // La barre d'onglets et l'espace courant dérivent tous deux de la session : la redemander
    // suffit à les recalculer, sans navigation ni rechargement.
    void refetch();
  });

  const isCoach = selected.has("coach");
  const isAthlete = selected.has("athlete");
  const unchanged = isCoach === current.isCoach && isAthlete === current.isAthlete;

  function toggle(name: TrainingCapability) {
    const next = new Set(selected);
    if (!next.delete(name)) next.add(name);
    setSelected(next);
    setError(null);
  }

  function onSave() {
    update.mutate(
      { isCoach, isAthlete },
      { onError: (cause) => setError(t(capabilityErrorKey(cause))) },
    );
  }

  return (
    <CmvScreen>
      <ScrollView contentContainerClassName="gap-6 p-4">
        <View className="gap-1">
          <CmvText className="font-cmv-display text-cmv-text-hi text-xl">
            {session?.user.name ?? "—"}
          </CmvText>
          <CmvText className="text-cmv-text-mid">{session?.user.email ?? "—"}</CmvText>
        </View>

        {/* Sous le nom qu'elle accompagne : c'est ce que les autres voient de soi. */}
        <AvatarSection />

        {/* « Mes coachs » (#599) : l'entrée de l'athlète vers ses coachs et ses invitations. Le
            planning n'y mène plus que sans coach — un athlète déjà suivi n'avait aucun chemin
            vers un second. Athlète seul : la route est gardée par capacité. */}
        {current.isAthlete ? (
          <Pressable
            onPress={() => router.push("/join")}
            accessibilityRole="button"
            className="flex-row items-center gap-3 rounded-lg border border-cmv-border bg-cmv-surface p-3"
          >
            <View className="flex-1 gap-1">
              <CmvText className="text-cmv-text-hi">{t("account.coaches.title")}</CmvText>
              <CmvText className="text-cmv-text-mid text-sm">{t("account.coaches.hint")}</CmvText>
            </View>
            <Ionicons name="chevron-forward" size={18} color={cmvColors.text.lo} />
          </Pressable>
        ) : null}

        <View className="gap-2">
          <CmvText className="font-cmv-display text-cmv-text-hi text-lg">
            {t("account.capabilities.title")}
          </CmvText>
          <CmvText className="text-cmv-text-mid text-sm">
            {t("account.capabilities.description")}
          </CmvText>

          {OPTIONS.map((name) => {
            const checked = selected.has(name);
            return (
              <Pressable
                key={name}
                onPress={() => toggle(name)}
                accessibilityRole="checkbox"
                accessibilityState={{ checked }}
                className={
                  checked
                    ? "gap-1 rounded-lg border border-cmv-accent bg-cmv-accent-soft p-3"
                    : "gap-1 rounded-lg border border-cmv-border bg-cmv-surface p-3"
                }
              >
                <CmvText className="text-cmv-text-hi">
                  {t(`account.capabilities.option.${name}`)}
                </CmvText>
                <CmvText className="text-cmv-text-mid text-sm">
                  {t(`account.capabilities.hint.${name}`)}
                </CmvText>
              </Pressable>
            );
          })}

          {/* L'avertissement ne s'affiche QUE sur un retrait effectif : rappeler ce qu'on garde
              n'a de sens qu'au moment où l'on s'apprête à le perdre de vue. */}
          {current.isCoach && !isCoach && (
            <CmvWarningNotice>{t("account.capabilities.warnCoach")}</CmvWarningNotice>
          )}
          {!isCoach && !isAthlete && (
            <CmvText className="text-cmv-error-on text-sm">
              {t("account.capabilities.atLeastOne")}
            </CmvText>
          )}
          {error != null && <CmvText className="text-cmv-error-on text-sm">{error}</CmvText>}

          <CmvButton
            label={update.isPending ? t("common.saving") : t("common.save")}
            onPress={onSave}
            disabled={unchanged || (!isCoach && !isAthlete) || update.isPending}
          />
        </View>

        {/* La ligne « Notifications » de la maquette (`athlete_profile.dc.html`), remplie sur
            place (#66). Quatre interrupteurs tiennent dans la page : un lien vers un écran qui
            n'aurait contenu qu'eux ferait payer une navigation pour rien. */}
        <NotificationEmailSection />

        {/* La ligne « Langue » de la maquette, remplie sur place comme les notifications (#88). */}
        <LanguageSection />

        {/* Depuis l'app, et pas seulement à l'inscription : l'App Store l'exige (règle 5.1.1), et
            c'est ici qu'on revient chercher ses droits une fois inscrit (#778). */}
        <View className="gap-2">
          <CmvText className="font-cmv-display text-cmv-text-hi text-lg">
            {t("legal.title")}
          </CmvText>
          <LegalLinks />
        </View>

        <CmvButton label={t("common.logout")} onPress={logout} />

        <DeleteAccountLink />

        {/* Ligne de pied de la maquette (`athlete_profile.dc.html`), SOUS la déconnexion : c'est la
            seule réponse à « tu es sur quelle version ? ». Sans OTA, chaque livraison est un build
            de store et un Athlete peut rester des semaines sur un binaire ancien sans le savoir —
            un retour de bêta sans ce numéro coûte un aller-retour à chaque fois. */}
        <CmvText className="text-center text-cmv-text-lo text-xs">
          {version == null ? t("account.about.unknown") : t("account.about.version", { version })}
        </CmvText>
      </ScrollView>
    </CmvScreen>
  );
}
