import { AVATAR_MAX_DIMENSION_PX, type AvatarMimeType } from "../dto/avatar.schema";

/**
 * Le carré à découper dans une photo pour en faire une photo de profil, et le côté auquel le
 * réduire. Web (canvas) et mobile (`expo-image-manipulator`) appliquent le même cadrage.
 *
 * Un CARRÉ centré : la pastille est carrée, et la remplir d'une photo en paysage (`object-cover`)
 * en couperait les bords à chaque affichage. Couper une fois, à l'envoi, garde le cadrage que la
 * personne voit dans l'aperçu — et n'envoie que les pixels qui s'afficheront.
 *
 * Jamais agrandie : une photo plus petite que la cible garde sa taille, l'agrandir n'apporterait
 * que du poids. `null` pour une image sans dimension lisible — rien à découper.
 */
export type AvatarCrop = { x: number; y: number; side: number; size: number };

export function avatarCropOf(width: number, height: number): AvatarCrop | null {
  if (!(width > 0 && height > 0)) return null;
  const side = Math.min(width, height);
  return {
    x: Math.floor((width - side) / 2),
    y: Math.floor((height - side) / 2),
    side,
    size: Math.min(side, AVATAR_MAX_DIMENSION_PX),
  };
}

/**
 * Le format dans lequel la photo préparée part au storage, et le nom sous lequel elle part.
 *
 * Une image qui peut porter de la transparence (le logo d'une entreprise, souvent un PNG) reste en
 * PNG : le JPEG n'a pas de canal alpha, et ses zones transparentes deviendraient NOIRES sur la
 * pastille. Tout le reste — une photo d'appareil, un HEIC d'iPhone, un type inconnu — part en JPEG,
 * dix fois plus léger pour une photo. Un PNG de 512 px tient sous la borne de 2 Mo.
 *
 * Le nom est toujours le même : celui d'origine n'apprendrait rien à personne — la photo ne se
 * télécharge nulle part —, et il dirait parfois plus qu'on ne croit (« IMG_à_la_maternité.jpg »).
 * La clé porte déjà un préfixe unique côté API.
 */
export type AvatarEncoding = {
  mimeType: Extract<AvatarMimeType, "image/jpeg" | "image/png">;
  fileName: string;
};

const MAY_BE_TRANSPARENT = new Set(["image/png", "image/webp", "image/gif"]);

export function avatarEncodingOf(sourceMimeType: string | null): AvatarEncoding {
  return sourceMimeType != null && MAY_BE_TRANSPARENT.has(sourceMimeType.toLowerCase())
    ? { mimeType: "image/png", fileName: "photo.png" }
    : { mimeType: "image/jpeg", fileName: "photo.jpg" };
}
