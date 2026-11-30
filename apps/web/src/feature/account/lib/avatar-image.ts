import { type AvatarEncoding, avatarCropOf, avatarEncodingOf } from "@cmv/shared";

/** L'image choisie ne se décode pas (HEIC hors Safari, fichier abîmé) : rien à envoyer. */
export class UnreadableAvatarImageError extends Error {
  constructor() {
    super("Image illisible");
  }
}

/** La photo prête à partir, avec le type et le nom qu'elle déclare (`avatarEncodingOf`). */
export type AvatarFile = AvatarEncoding & { file: File };

// Qualité du réencodage JPEG (le PNG l'ignore) : sans perte visible sur une pastille, et 512 px
// pèsent alors ~60 Ko.
const JPEG_QUALITY = 0.85;

/**
 * La photo choisie, prête à partir : son carré central (`avatarCropOf`), réduit à 512 px au plus et
 * réencodé — une photo d'appareil de 5 Mo ne doit pas être téléchargée à chaque liste où la
 * personne apparaît. En JPEG, sauf une image qui peut être transparente, gardée en PNG.
 *
 * `createImageBitmap` redresse la photo selon son EXIF : un portrait pris au téléphone ne part pas
 * couché.
 */
export async function toAvatarFile(source: Blob): Promise<AvatarFile> {
  const bitmap = await createImageBitmap(source).catch(() => {
    throw new UnreadableAvatarImageError();
  });
  try {
    const crop = avatarCropOf(bitmap.width, bitmap.height);
    if (crop == null) throw new UnreadableAvatarImageError();

    const canvas = document.createElement("canvas");
    canvas.width = crop.size;
    canvas.height = crop.size;
    const context = canvas.getContext("2d");
    if (context == null) throw new UnreadableAvatarImageError();
    context.drawImage(bitmap, crop.x, crop.y, crop.side, crop.side, 0, 0, crop.size, crop.size);

    const encoding = avatarEncodingOf(source.type);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, encoding.mimeType, JPEG_QUALITY),
    );
    if (blob == null) throw new UnreadableAvatarImageError();
    return { ...encoding, file: new File([blob], encoding.fileName, { type: encoding.mimeType }) };
  } finally {
    bitmap.close();
  }
}
