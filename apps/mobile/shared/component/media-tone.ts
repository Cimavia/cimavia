import { cmvColors } from "@cmv/tokens";

/**
 * Le fond sur lequel un média est posé (#949) : une carte (`surface`), ou l'aplat `accent-fill`
 * d'une bulle à soi. Sur l'aplat, seul le blanc tient AA (4.58:1) : `text-hi` y tombe à 3.85,
 * `text-mid` à 2.22, `error-on` à 1.91. Tout le texte passe donc au blanc, erreurs comprises —
 * l'échec se dit par sa phrase, pas par sa couleur.
 */
export type MediaTone = "card" | "fill";

type MediaToneStyle = {
  /** Texte principal : libellé, compteur. */
  text: string;
  /** Texte secondaire : durée, taille d'un fichier. */
  muted: string;
  /** Échec de lecture ou d'ouverture. */
  error: string;
  /** Icône seule, en valeur : `Ionicons` et `ActivityIndicator` ne lisent pas de className. */
  icon: string;
  /** Rail de la barre de lecture, et ce qui le remplit (≥ 3:1, WCAG 1.4.11). */
  track: string;
  progress: string;
};

export const MEDIA_TONE: Record<MediaTone, MediaToneStyle> = {
  card: {
    text: "text-cmv-text-hi",
    muted: "text-cmv-text-mid",
    error: "text-cmv-error-on",
    icon: cmvColors.text.hi,
    track: "bg-cmv-border",
    progress: "bg-cmv-text-hi",
  },
  // Le rail `border` tombait à 2.66:1 sur l'aplat ; `bg-0` y tient 4.21.
  fill: {
    text: "text-cmv-text-on-fill",
    muted: "text-cmv-text-on-fill",
    error: "text-cmv-text-on-fill",
    icon: cmvColors.text["on-fill"],
    track: "bg-cmv-bg-0",
    progress: "bg-cmv-text-on-fill",
  },
};
