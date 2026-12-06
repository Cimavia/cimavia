/**
 * Le fond sur lequel un média est posé (#949) : une carte (`surface`), ou l'aplat `accent-fill`
 * d'une bulle à soi. Sur l'aplat, seul le blanc tient AA (4.58:1) : `text-mid` y tombe à 2.22,
 * `error-on` à 1.91. Tout le texte passe donc au blanc, erreurs comprises — l'échec se dit par sa
 * phrase, pas par sa couleur.
 */
export type MediaTone = "card" | "fill";

type MediaToneStyle = {
  /** Texte secondaire : taille d'un fichier, type non pris en charge. */
  muted: string;
  /** Échec de lecture. */
  error: string;
};

export const MEDIA_TONE: Record<MediaTone, MediaToneStyle> = {
  card: { muted: "text-cmv-text-mid", error: "text-cmv-error-on" },
  fill: { muted: "text-cmv-text-on-fill", error: "text-cmv-text-on-fill" },
};
