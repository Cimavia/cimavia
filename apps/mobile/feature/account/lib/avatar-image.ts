import { type AvatarEncoding, avatarCropOf, avatarEncodingOf } from "@cmv/shared";
import { ImageManipulator, SaveFormat } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { storageFileSize } from "@/shared/lib/upload";

/** Pourquoi aucune photo n'est partie : la clé i18n du message que l'écran affiche. */
export type AvatarPhotoFailure = "permission" | "unreadable";

export class AvatarPhotoError extends Error {
  constructor(readonly reason: AvatarPhotoFailure) {
    super(reason);
  }
}

/**
 * La photo prête à partir : le fichier sur le disque, son poids réel — celui que l'URL signera —,
 * et le type et le nom qu'elle déclare (`avatarEncodingOf`).
 */
export type AvatarPhoto = AvatarEncoding & { uri: string; size: number };

// Qualité du réencodage JPEG (le PNG l'ignore) : sans perte visible sur une pastille, et 512 px
// pèsent alors ~60 Ko.
const JPEG_QUALITY = 0.85;

/**
 * Choisir une photo dans la photothèque et la préparer, ou `null` si la personne renonce.
 *
 * Le sélecteur propose son propre cadrage carré (`allowsEditing`) : la personne choisit ce qu'elle
 * montre. Le carré central est redécoupé quand même (`avatarCropOf`) — Android peut rendre l'image
 * entière quand l'éditeur n'est pas disponible —, puis réduit à 512 px et réencodé en JPEG : le
 * HEIC d'un iPhone part ainsi en JPEG, que tout le monde sait afficher. Une image qui peut être
 * transparente (le logo d'une entreprise) reste en PNG, sans quoi son fond deviendrait noir.
 */
export async function pickAvatarPhoto(): Promise<AvatarPhoto | null> {
  // Demandée au moment du geste, pas au lancement de l'app : on comprend pourquoi.
  const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
  if (!permission.granted) throw new AvatarPhotoError("permission");

  const result = await ImagePicker.launchImageLibraryAsync({
    mediaTypes: ["images"],
    allowsEditing: true,
    aspect: [1, 1],
    quality: 1, // la compression est faite ici, dimension et qualité maîtrisées
  });
  const asset = result.canceled ? null : (result.assets[0] ?? null);
  if (asset == null) return null;

  const crop = avatarCropOf(asset.width, asset.height);
  if (crop == null) throw new AvatarPhotoError("unreadable");

  const image = await ImageManipulator.manipulate(asset.uri)
    .crop({ originX: crop.x, originY: crop.y, width: crop.side, height: crop.side })
    .resize({ width: crop.size, height: crop.size })
    .renderAsync();
  const encoding = avatarEncodingOf(asset.mimeType ?? null);
  const saved = await image.saveAsync({
    format: encoding.mimeType === "image/png" ? SaveFormat.PNG : SaveFormat.JPEG,
    compress: JPEG_QUALITY,
  });
  return { ...encoding, uri: saved.uri, size: storageFileSize(saved.uri) };
}
