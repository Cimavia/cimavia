import { type AvatarColor, type AvatarDto, initialsOf } from "@cmv/shared";
import { useState } from "react";

/**
 * Pastille d'identité : la photo de profil si elle existe, ses initiales sur sa couleur sinon.
 *
 * L'image passe AVANT les initiales parce qu'elle est plus reconnaissable d'un coup d'œil dans une
 * liste — c'est toute la raison d'être d'un avatar. Les initiales ne sont pas un pis-aller : rester
 * en initiales est un choix offert (#119), et elles restent un repère stable et sans requête.
 *
 * La couleur vient de la famille DÉCORATIVE (`decor`, #119), jamais d'une famille d'état : une
 * pastille distingue deux personnes, elle ne signale rien (arbitrage #37).
 */

// Écrites en entier : Tailwind ne génère que les classes qu'il lit telles quelles.
const TINTS: Readonly<Record<AvatarColor, string>> = {
  sage: "bg-cmv-decor-sage text-cmv-decor-sage-on",
  sand: "bg-cmv-decor-sand text-cmv-decor-sand-on",
  lavender: "bg-cmv-decor-lavender text-cmv-decor-lavender-on",
  slate: "bg-cmv-decor-slate text-cmv-decor-slate-on",
  rust: "bg-cmv-decor-rust text-cmv-decor-rust-on",
  rose: "bg-cmv-decor-rose text-cmv-decor-rose-on",
  olive: "bg-cmv-decor-olive text-cmv-decor-olive-on",
  teal: "bg-cmv-decor-teal text-cmv-decor-teal-on",
};

const SIZES = {
  md: "size-9 rounded-cmv-md text-cmv-caption",
  lg: "size-20 rounded-cmv-lg text-cmv-title",
} as const;

// Nom vide → aucune initiale (`initialsOf` rend ""), la pastille reste un carré coloré : c'est
// l'information exacte, là où un « ? » inventerait un signal.
type CmvAvatarProps = {
  name: string;
  /**
   * Sa photo et sa couleur, telles que l'API les sert. Requise : un appel qui l'oublierait
   * retomberait sans bruit sur le fond neutre. `null` : la personne n'est pas (encore) connue de
   * l'écran — fond neutre, aucune couleur inventée.
   */
  avatar: AvatarDto | null;
  size?: keyof typeof SIZES;
};

export function CmvAvatar({ name, avatar, size = "md" }: Readonly<CmvAvatarProps>) {
  // L'URL d'une photo qui n'a pas pu se charger (expirée, storage injoignable) : les initiales
  // reprennent sa place plutôt qu'une image cassée. Gardée par URL, pour qu'une photo remplacée
  // retente sa chance.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const base = `flex shrink-0 items-center justify-center overflow-hidden ${SIZES[size]}`;
  const imageUrl = avatar?.imageUrl ?? null;

  if (imageUrl != null && imageUrl !== failedUrl) {
    return (
      <span className={`${base} bg-cmv-surface-hi`}>
        {/* `alt` vide et `aria-hidden` : le nom est écrit juste à côté, l'annoncer deux fois
            alourdirait la lecture au lecteur d'écran sans rien ajouter. */}
        <img
          src={imageUrl}
          alt=""
          aria-hidden="true"
          className="size-full object-cover"
          onError={() => setFailedUrl(imageUrl)}
        />
      </span>
    );
  }

  const tint = avatar == null ? "bg-cmv-surface-hi text-cmv-text-mid" : TINTS[avatar.color];
  return (
    <span className={`${base} font-cmv-display ${tint}`} aria-hidden="true">
      {initialsOf(name)}
    </span>
  );
}
