import { type AvatarDto, INVITATION_CARD_KEY, type PendingInvitationDto } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAcceptInvitation, useDeclineInvitation } from "@/feature/coach/hook/useMyCoach";
import { CmvAvatar, CmvButton, CmvConfirmButton, CmvText } from "@/shared/component";
import { apiErrorMessage } from "@/shared/lib/api";
import { formatDateTime } from "@/shared/util/date.util";

/**
 * Une invitation qui attend l'athlète (#146) — jumelle de celle du web, et la parité est le point :
 * les deux surfaces doivent proposer les mêmes gestes, sous les mêmes conditions.
 *
 * Elle s'affiche qu'il ait déjà des coachs ou non, et reste acceptable dans les deux cas depuis
 * #599 : un athlète est suivi par 0..N coachs. Refuser vide la liste d'attente de l'inviteur.
 *
 * L'émetteur est un Coach, ou une entreprise depuis #602 : la carte nomme alors les Coachs qui le
 * suivront, tous ceux de l'entreprise — accepter n'en choisit aucun.
 */
export function PendingInvitationCard({
  invitation,
}: Readonly<{ invitation: PendingInvitationDto }>) {
  const { t } = useTranslation();
  const accept = useAcceptInvitation();
  const decline = useDeclineInvitation();

  const { issuer } = invitation;
  // Les textes selon l'émetteur (#602), une seule table pour les deux clients.
  const keys = INVITATION_CARD_KEY[issuer.kind];
  const busy = accept.isPending || decline.isPending;

  return (
    <View className="gap-3 rounded-lg border border-cmv-border bg-cmv-surface p-4">
      <View className="flex-row items-center gap-3">
        {/* Le visage de qui invite (#119) : on rejoint une personne, pas un nom. */}
        <CmvAvatar name={issuer.name} avatar={issuer.avatar} />
        <View className="flex-1 gap-1">
          <CmvText className="font-cmv-display text-cmv-text-hi text-lg">
            {t(keys.title, { name: issuer.name })}
          </CmvText>
          <CmvText className="text-cmv-text-lo text-xs">
            {t("coach.invitation.expires", { date: formatDateTime(invitation.expiresAt) })}
          </CmvText>
        </View>
      </View>

      {issuer.kind === "organization" ? <FutureCoaches coaches={issuer.coaches} /> : null}

      <CmvButton
        label={
          accept.isPending ? t("coach.invitation.joining") : t(keys.accept, { name: issuer.name })
        }
        onPress={() => accept.mutate(invitation.id)}
        disabled={busy}
      />

      {/* Armé en deux temps comme une suppression : le refus est sans retour, l'inviteur devra
          réémettre. */}
      <CmvConfirmButton
        label={t("coach.invitation.decline")}
        confirmLabel={t("coach.invitation.declineConfirm")}
        cancelLabel={t("common.cancel")}
        disabled={busy}
        onConfirm={() => decline.mutate(invitation.id)}
      />

      <CmvText className="text-cmv-text-lo text-xs">
        {t(keys.declineHint, { name: issuer.name })}
      </CmvText>

      {/* Le mobile n'a pas de toasts : l'échec se dit sur place. L'acceptation échouait en silence (#365) — le bouton repassait à son libellé, et l'athlète
          recliquait en boucle sur une invitation expirée ou déjà utilisée. */}
      {accept.isError ? (
        <CmvText className="text-cmv-error-on text-sm">
          {apiErrorMessage(accept.error) ??
            (issuer.kind === "coach"
              ? t("coach.invitation.joinError")
              : t("coach.invitation.fromOrganization.acceptError"))}
        </CmvText>
      ) : null}
      {decline.isError ? (
        <CmvText className="text-cmv-error-on text-sm">
          {apiErrorMessage(decline.error) ?? t("coach.invitation.declineError")}
        </CmvText>
      ) : null}
    </View>
  );
}

/**
 * Les Coachs qui suivront l'athlète s'il accepte. Liste VIDE = l'entreprise n'en a pas encore :
 * ils le suivront dès leur arrivée (#602) — un état à dire, pas une donnée manquante.
 */
function FutureCoaches({
  coaches,
}: Readonly<{ coaches: ReadonlyArray<{ name: string; avatar: AvatarDto }> }>) {
  const { t } = useTranslation();

  if (coaches.length === 0) {
    return (
      <CmvText className="text-cmv-text-mid text-sm">
        {t("coach.invitation.fromOrganization.noCoach")}
      </CmvText>
    );
  }
  return (
    <View className="gap-1">
      <CmvText className="text-cmv-text-lo text-xs">
        {t("coach.invitation.fromOrganization.coaches")}
      </CmvText>
      {/* Deux Coachs peuvent porter le même nom ; la liste, figée, ne se réordonne jamais. */}
      {coaches.map(({ name, avatar }, index) => (
        <View key={`${index}:${name}`} className="flex-row items-center gap-2">
          <CmvAvatar name={name} avatar={avatar} />
          <CmvText className="text-cmv-text-hi">{name}</CmvText>
        </View>
      ))}
    </View>
  );
}
