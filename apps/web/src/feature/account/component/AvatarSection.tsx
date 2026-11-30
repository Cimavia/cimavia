import { AVATAR_COLORS, AVATAR_MIME_TYPES } from "@cmv/shared";
import { useId, useRef } from "react";
import { useTranslation } from "react-i18next";
import {
  useMyAvatar,
  useRemoveAvatar,
  useUpdateAvatarColor,
  useUploadAvatar,
} from "@/feature/account/hook/useAvatar";
import { CmvAvatar, CmvButton } from "@/shared/component";
import { authClient } from "@/shared/lib/auth";
import { cn } from "@/shared/util/cn.util";

// i18n-values account.avatar.color: AVATAR_COLORS

/**
 * La pastille du compte (#119) — ce que les autres voient à côté de son nom : sa photo, ou ses
 * initiales sur la couleur qu'il choisit. Ouverte à tous, Entreprise comprise (son logo).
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
  const input = useRef<HTMLInputElement>(null);
  const colorsLabel = useId();

  const current = avatar.data ?? null;
  const hasPhoto = current?.imageUrl != null;
  // Tant que la pastille n'est pas lue, ni nuancier ni retour aux initiales : aucune teinte ne
  // serait cochée, et l'une se choisirait à l'aveugle. L'envoi d'une photo, lui, reste possible.
  const known = current != null;
  const busy = upload.isPending || remove.isPending || color.isPending;
  let uploadLabel = hasPhoto ? "account.avatar.change" : "account.avatar.choose";
  if (upload.isPending) uploadLabel = "account.avatar.sending";

  return (
    <section className="flex max-w-xl flex-col gap-cmv-md">
      <h2 className="text-cmv-subtitle text-cmv-text-hi">{t("account.avatar.title")}</h2>
      <p className="text-cmv-caption text-cmv-text-mid">{t("account.avatar.description")}</p>
      {avatar.isError && !known && (
        <p role="alert" className="text-cmv-caption text-cmv-error-on">
          {t("account.avatar.error.load")}
        </p>
      )}

      <div className="flex flex-wrap items-center gap-cmv-md">
        <CmvAvatar name={session?.user.name ?? ""} avatar={current} size="lg" />
        <div className="flex flex-wrap gap-cmv-sm">
          <CmvButton variant="secondary" onClick={() => input.current?.click()} disabled={busy}>
            {t(uploadLabel)}
          </CmvButton>
          {hasPhoto && (
            <CmvButton variant="ghost" onClick={() => remove.mutate()} disabled={busy}>
              {t("account.avatar.useInitials")}
            </CmvButton>
          )}
        </div>
        {/* `image/*` et non la seule liste de l'API : la photo est réencodée ici (JPEG, ou PNG
            si elle peut être transparente), un format que le navigateur décode suffit — et Safari décode le HEIC de l'iPhone. */}
        <input
          ref={input}
          type="file"
          accept={["image/*", ...AVATAR_MIME_TYPES].join(",")}
          className="hidden"
          data-testid="avatar-file"
          onChange={(event) => {
            const file = event.target.files?.[0];
            // Remis à vide : rechoisir le même fichier après un échec doit relancer l'envoi.
            event.target.value = "";
            if (file != null) upload.mutate(file);
          }}
        />
      </div>

      {known && !hasPhoto && (
        <div className="flex flex-col gap-cmv-xs">
          <span id={colorsLabel} className="text-cmv-caption text-cmv-text-mid">
            {t("account.avatar.colors")}
          </span>
          <fieldset aria-labelledby={colorsLabel} className="flex flex-wrap gap-cmv-sm">
            {AVATAR_COLORS.map((tint) => {
              const chosen = current?.color === tint;
              return (
                <button
                  key={tint}
                  type="button"
                  aria-pressed={chosen}
                  aria-label={t(`account.avatar.color.${tint}`)}
                  disabled={busy}
                  onClick={() => {
                    if (!chosen) color.mutate(tint);
                  }}
                  className={cn(
                    "rounded-cmv-md border-2 p-0.5 disabled:opacity-50",
                    chosen ? "border-cmv-accent" : "border-transparent",
                  )}
                >
                  <CmvAvatar
                    name={session?.user.name ?? ""}
                    avatar={{ imageUrl: null, color: tint }}
                  />
                </button>
              );
            })}
          </fieldset>
        </div>
      )}
    </section>
  );
}
