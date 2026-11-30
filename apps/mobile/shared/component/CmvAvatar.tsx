import { type AvatarColor, type AvatarDto, initialsOf } from "@cmv/shared";
import { useState } from "react";
import { Image, View } from "react-native";
import { CmvText } from "./CmvText";

/**
 * Pastille d'identité : la photo de profil si elle existe, ses initiales sur sa couleur sinon —
 * pendant mobile de `CmvAvatar` (web).
 *
 * La couleur vient de la famille DÉCORATIVE (`decor`, #119), jamais d'une famille d'état : une
 * pastille distingue deux personnes, elle ne signale rien (tranché en #598, arbitrage #37). Un nom
 * vide rend un carré sans initiale : l'information exacte, là où un « ? » l'inventerait.
 */

// Écrites en entier : NativeWind ne génère que les classes qu'il lit telles quelles.
const TINTS: Readonly<Record<AvatarColor, { box: string; text: string }>> = {
  sage: { box: "bg-cmv-decor-sage", text: "text-cmv-decor-sage-on" },
  sand: { box: "bg-cmv-decor-sand", text: "text-cmv-decor-sand-on" },
  lavender: { box: "bg-cmv-decor-lavender", text: "text-cmv-decor-lavender-on" },
  slate: { box: "bg-cmv-decor-slate", text: "text-cmv-decor-slate-on" },
  rust: { box: "bg-cmv-decor-rust", text: "text-cmv-decor-rust-on" },
  rose: { box: "bg-cmv-decor-rose", text: "text-cmv-decor-rose-on" },
  olive: { box: "bg-cmv-decor-olive", text: "text-cmv-decor-olive-on" },
  teal: { box: "bg-cmv-decor-teal", text: "text-cmv-decor-teal-on" },
};
const NEUTRAL = { box: "border border-cmv-border bg-cmv-surface-hi", text: "text-cmv-text-mid" };

// `md` : une ligne de liste ; `header` : l'en-tête d'une fiche, qui pèse plus que ses lignes ;
// `lg` : sa propre pastille, au Profil.
const SIZES = {
  md: { box: "h-9 w-9 rounded-md", text: "text-xs" },
  header: { box: "h-11 w-11 rounded-md", text: "text-base" },
  lg: { box: "h-20 w-20 rounded-xl", text: "text-2xl" },
} as const;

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
  // L'URL d'une photo qui n'a pas pu se charger : les initiales reprennent sa place plutôt qu'un
  // carré vide. Gardée par URL, pour qu'une photo remplacée retente sa chance.
  const [failedUrl, setFailedUrl] = useState<string | null>(null);
  const dimensions = SIZES[size];
  const imageUrl = avatar?.imageUrl ?? null;

  if (imageUrl != null && imageUrl !== failedUrl) {
    return (
      <View className={`overflow-hidden bg-cmv-surface-hi ${dimensions.box}`}>
        {/* Décorative : le nom est écrit à côté, le lecteur d'écran n'a rien à en dire de plus. */}
        <Image
          source={{ uri: imageUrl }}
          accessibilityIgnoresInvertColors
          accessible={false}
          className="h-full w-full"
          resizeMode="cover"
          onError={() => setFailedUrl(imageUrl)}
        />
      </View>
    );
  }

  const tint = avatar == null ? NEUTRAL : TINTS[avatar.color];
  return (
    <View className={`items-center justify-center ${dimensions.box} ${tint.box}`}>
      <CmvText className={`font-cmv-display ${dimensions.text} ${tint.text}`}>
        {initialsOf(name)}
      </CmvText>
    </View>
  );
}
