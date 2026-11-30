import { type AvatarDto, INVITATION_CARD_KEY, type PendingInvitationDto } from "@cmv/shared";
import { useTranslation } from "react-i18next";
import { useAcceptInvitation, useDeclineInvitation } from "@/feature/coach/hook/useMyCoach";
import { CmvAvatar, CmvButton, CmvCard, CmvConfirmButton } from "@/shared/component";
import { formatDateTime } from "@/shared/util/date.util";

/**
 * Une invitation qui attend l'athlète (#146), posée au-dessus de « Mes coachs ».
 *
 * Elle s'affiche qu'il ait déjà des coachs ou non, et reste acceptable dans les deux cas depuis
 * #599 : un athlète est suivi par 0..N coachs. Refuser vide la liste d'attente de l'inviteur.
 *
 * L'émetteur est un Coach, ou une entreprise depuis #602 (maquette entreprise, frame 8) : la carte
 * nomme alors les Coachs qui le suivront, tous ceux de l'entreprise — accepter n'en choisit aucun.
 *
 * Elle est le SEUL chemin pour rejoindre un coach depuis #390 : il n'y a plus de code à saisir.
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
    <CmvCard>
      <div className="flex flex-col gap-cmv-md">
        <div className="flex items-center gap-cmv-sm">
          {/* Le visage de qui invite (#119) : on rejoint une personne, pas un nom. */}
          <CmvAvatar name={issuer.name} avatar={issuer.avatar} />
          <div className="flex flex-col gap-cmv-xs">
            <h2 className="text-cmv-subtitle text-cmv-text-hi">
              {t(keys.title, { name: issuer.name })}
            </h2>
            <p className="text-cmv-caption text-cmv-text-mid">
              {t("coach.invitation.expires", { date: formatDateTime(invitation.expiresAt) })}
            </p>
          </div>
        </div>

        {issuer.kind === "organization" ? <FutureCoaches coaches={issuer.coaches} /> : null}

        <div className="flex flex-wrap items-center gap-cmv-sm">
          <CmvButton disabled={busy} onClick={() => accept.mutate(invitation.id)}>
            {accept.isPending
              ? t("coach.invitation.joining")
              : t(keys.accept, { name: issuer.name })}
          </CmvButton>

          {/* Armé comme une suppression : le refus est sans retour, l'inviteur devra réémettre. */}
          <CmvConfirmButton
            label={t("coach.invitation.decline")}
            confirmLabel={t("coach.invitation.declineConfirm")}
            cancelLabel={t("common.cancel")}
            disabled={busy}
            onConfirm={() => decline.mutate(invitation.id)}
          />
        </div>

        <p className="text-cmv-caption text-cmv-text-lo">
          {t(keys.declineHint, { name: issuer.name })}
        </p>
      </div>
    </CmvCard>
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
      <p className="text-cmv-body text-cmv-text-mid">
        {t("coach.invitation.fromOrganization.noCoach")}
      </p>
    );
  }
  return (
    <div className="flex flex-col gap-cmv-xs">
      <p className="text-cmv-caption text-cmv-text-mid">
        {t("coach.invitation.fromOrganization.coaches")}
      </p>
      <ul className="flex flex-wrap gap-cmv-md">
        {/* Deux Coachs peuvent porter le même nom ; la liste, figée, ne se réordonne jamais. */}
        {coaches.map(({ name, avatar }, index) => (
          <li key={`${index}:${name}`} className="flex items-center gap-cmv-sm">
            <CmvAvatar name={name} avatar={avatar} />
            <span className="text-cmv-text-hi">{name}</span>
          </li>
        ))}
      </ul>
    </div>
  );
}
