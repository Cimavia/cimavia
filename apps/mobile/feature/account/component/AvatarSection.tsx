import { AVATAR_COLORS } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { Pressable, View } from "react-native";
import {
  useMyAvatar,
  useRemoveAvatar,
  useUpdateAvatarColor,
  useUploadAvatar,
} from "@/feature/account/hook/useAvatar";
import { AvatarPhotoError } from "@/feature/account/lib/avatar-image";
import { CmvAvatar, CmvButton, CmvText } from "@/shared/component";
import { apiErrorMessage } from "@/shared/lib/api";
import { authClient } from "@/shared/lib/auth";

// i18n-values account.avatar.color: AVATAR_COLORS
// i18n-values account.avatar.error: permission, unreadable

/**
 * La pastille du compte (#119), en tête du Profil — ce que les autres voient à côté de son nom :
 * sa photo, ou ses initiales sur la couleur qu'il choisit. Jumelle de la section web.
 *
 * Le nuancier ne s'offre que sans photo : la couleur ne se voit qu'aux initiales, la proposer sous
 * une photo ferait croire qu'elle la teinte.
 */
export function AvatarSection() {
  const { t } = useTranslation();
  const { data: session } = authClient.useSession();
  const avatar = useMyAvatar();
  const upload = useUploadAvatar();
  const remove = useRemoveAvatar();
  const color = useUpdateAvatarColor();

  const name = session?.user.name ?? "";
  const current = avatar.data ?? null;
  const hasPhoto = current?.imageUrl != null;
  // Tant que la pastille n'est pas lue, ni nuancier ni retour aux initiales : aucune teinte ne
  // serait cochée, et l'une se choisirait à l'aveugle. L'envoi d'une photo, lui, reste possible.
  const known = current != null;
  const busy = upload.isPending || remove.isPending || color.isPending;
  const failure = upload.error ?? remove.error ?? color.error;

  // Un seul message, celui du dernier geste : l'échec d'un envoi ne doit pas rester affiché
  // par-dessus celui, plus récent, d'un changement de couleur.
  function start(gesture: () => void) {
    upload.reset();
    remove.reset();
    color.reset();
    gesture();
  }

  return (
    <View className="gap-3">
      <CmvText className="font-cmv-display text-cmv-text-hi text-lg">
        {t("account.avatar.title")}
      </CmvText>
      <CmvText className="text-cmv-text-mid text-sm">{t("account.avatar.description")}</CmvText>
      {avatar.isError && !known ? (
        <View accessibilityRole="alert">
          <CmvText className="text-cmv-error-on text-sm">{t("account.avatar.error.load")}</CmvText>
        </View>
      ) : null}

      <View className="flex-row items-center gap-4">
        <CmvAvatar name={name} avatar={current} size="lg" />
        <View className="flex-1 gap-2">
          <CmvButton
            label={
              upload.isPending
                ? t("account.avatar.sending")
                : t(hasPhoto ? "account.avatar.change" : "account.avatar.choose")
            }
            onPress={() => start(() => upload.mutate(undefined))}
            disabled={busy}
          />
          {hasPhoto ? (
            <Pressable
              accessibilityRole="button"
              onPress={() => start(() => remove.mutate(undefined))}
              disabled={busy}
              className="py-2"
            >
              <CmvText className="text-center text-cmv-accent-on">
                {t("account.avatar.useInitials")}
              </CmvText>
            </Pressable>
          ) : null}
        </View>
      </View>

      {!known || hasPhoto ? null : (
        <View className="gap-2">
          <CmvText className="text-cmv-text-mid text-sm">{t("account.avatar.colors")}</CmvText>
          <View
            accessibilityRole="radiogroup"
            accessibilityLabel={t("account.avatar.colors")}
            className="flex-row flex-wrap gap-2"
          >
            {AVATAR_COLORS.map((tint) => {
              const chosen = current?.color === tint;
              return (
                <Pressable
                  key={tint}
                  accessibilityRole="radio"
                  // `aria-checked` et non `accessibilityState`, comme `CmvToggleChip` : même sens
                  // en natif, et lisible par le rendu web des tests.
                  aria-checked={chosen}
                  aria-disabled={busy}
                  accessibilityLabel={t(`account.avatar.color.${tint}`)}
                  disabled={busy}
                  onPress={() => {
                    if (!chosen) start(() => color.mutate(tint));
                  }}
                  className={`rounded-lg border-2 p-0.5 ${chosen ? "border-cmv-accent" : "border-transparent"}`}
                >
                  <CmvAvatar name={name} avatar={{ imageUrl: null, color: tint }} />
                </Pressable>
              );
            })}
          </View>
        </View>
      )}

      {failure == null ? null : (
        <CmvText className="text-cmv-error-on text-sm">{failureMessage(failure, t)}</CmvText>
      )}
    </View>
  );
}

function failureMessage(error: Error, t: (key: string) => string): string {
  if (error instanceof AvatarPhotoError) return t(`account.avatar.error.${error.reason}`);
  return apiErrorMessage(error) ?? t("account.avatar.error.generic");
}
