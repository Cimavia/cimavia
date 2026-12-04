/**
 * Ce que le mobile fait d'une vidéo avant de l'envoyer (#80) : la réencoder en 720p, ou la laisser.
 *
 * Un original de caméra pèse 53 à 69 Mbit/s (mesuré en #809) : plus que ce que tient une 5G réelle,
 * si bien que le Coach le regardait charger sans fin hors wifi. Le serveur ne décode rien — le
 * pipeline serveur a été écarté en #80, faute d'hébergeur de production où faire tourner un worker
 * (#962) — c'est donc le téléphone qui réduit, avant l'envoi.
 *
 * Pur, donc en `@cmv/shared` : c'est ici que se DÉCIDE ce qu'est une vidéo trop lourde. Le mobile
 * ne fait que passer la décision à l'encodeur natif.
 */

// Le 720p du CDC, compté sur le PETIT côté : une vidéo portrait de 1080 × 1920 devient 720 × 1280,
// pas 405 × 720.
export const VIDEO_MAX_SHORT_SIDE_PX = 720;

// Le débit visé. Un 720p de 180 s y pèse 68 Mo, vingt fois moins qu'un original de caméra, et passe
// par un lien mobile ordinaire. Plus bas, le geste sportif que le Coach analyse se brouille.
export const VIDEO_TARGET_BITRATE_BPS = 3_000_000;

// Le format quand les dimensions de la source manquent : 16:9, le cas de toute caméra de téléphone.
// Un 4:3 sans dimensions sortirait en 1280 × 960 — au-delà du 720p, mais borné : l'encodeur ne
// borne que le grand côté, et viser 720 sur lui ramènerait le cas courant à 720 × 405.
const DEFAULT_ASPECT_RATIO = 16 / 9;

// L'audio garde sa part du débit, sans quoi la copie d'une source déjà légère pèserait plus lourd
// qu'elle. Sur Android, l'encodeur recopie la piste audio telle quelle ; sur iOS, il la réencode
// en AAC stéréo à 128 kbit/s, 44,1 kHz. 256 kbit/s : l'AAC le plus riche des caméras de
// téléphone, donc la plus grosse part que l'audio peut prendre sur l'une ou l'autre plateforme.
const AUDIO_ALLOWANCE_BPS = 256_000;

// Le plancher du débit vidéo, celui que l'encodeur s'impose lui-même pour ses plus petites tailles.
const MIN_VIDEO_BITRATE_BPS = 500_000;

/**
 * La source, telle que le picker la décrit. Les dimensions peuvent manquer — `null`, ou `0` que le
 * picker rend parfois — : la décision ne les devine pas, elle compresse par précaution.
 */
export type VideoSource = {
  width: number | null;
  height: number | null;
  sizeBytes: number;
  durationSeconds: number;
};

/**
 * `keep` : la vidéo part telle quelle. `compress` : l'encodeur borne son GRAND côté à
 * `maxLongSidePx` — c'est ce qu'il sait faire, en gardant le ratio — et vise `bitrateBps`.
 */
export type VideoCompression =
  | { kind: "keep" }
  | { kind: "compress"; maxLongSidePx: number; bitrateBps: number };

function isKnown(dimension: number | null): dimension is number {
  return dimension != null && dimension > 0;
}

/**
 * La décision pour une vidéo.
 *
 * Une vidéo déjà dans les clous — 720p ou moins sur le petit côté, ET un débit qui ne dépasse pas la
 * cible — part telle quelle : la réencoder ne ferait que dégrader l'image. Le débit vidéo visé,
 * audio compris, ne dépasse pas le débit total de la source, qu'il gonflerait sans rien gagner —
 * sauf sous le plancher de l'encodeur, qu'aucune caméra n'approche.
 *
 * Un débit inconnu (durée nulle) ne prouve pas que la vidéo est légère : elle est compressée.
 */
export function videoCompression(source: VideoSource): VideoCompression {
  const sourceBitrate =
    source.durationSeconds > 0 ? (source.sizeBytes * 8) / source.durationSeconds : null;
  const bitrateBps =
    sourceBitrate == null
      ? VIDEO_TARGET_BITRATE_BPS
      : Math.min(
          Math.max(Math.round(sourceBitrate) - AUDIO_ALLOWANCE_BPS, MIN_VIDEO_BITRATE_BPS),
          VIDEO_TARGET_BITRATE_BPS,
        );

  if (!isKnown(source.width) || !isKnown(source.height)) {
    return {
      kind: "compress",
      maxLongSidePx: Math.round(VIDEO_MAX_SHORT_SIDE_PX * DEFAULT_ASPECT_RATIO),
      bitrateBps,
    };
  }

  const shortSide = Math.min(source.width, source.height);
  const longSide = Math.max(source.width, source.height);
  const fits = shortSide <= VIDEO_MAX_SHORT_SIDE_PX;
  if (fits && sourceBitrate != null && sourceBitrate <= VIDEO_TARGET_BITRATE_BPS) {
    return { kind: "keep" };
  }

  return {
    kind: "compress",
    // Déjà en 720p ou moins : seul le débit est en cause, la taille ne bouge pas.
    maxLongSidePx: fits ? longSide : Math.round((longSide * VIDEO_MAX_SHORT_SIDE_PX) / shortSide),
    bitrateBps,
  };
}
