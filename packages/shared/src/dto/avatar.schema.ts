import { z } from "zod";
import { uploadFileNameSchema } from "./upload.schema";

/**
 * La pastille d'identité d'une personne (#117) : sa photo, ou ses initiales sur une couleur.
 *
 * Les huit teintes de la famille DÉCORATIVE de `@cmv/tokens` (`decor`), sous les mêmes noms : la
 * couleur choisie s'écrit en base par ce nom, et chaque app en tire ses classes
 * `bg-cmv-decor-<nom>` / `text-cmv-decor-<nom>-on`.
 */
export const AVATAR_COLORS = [
  "sage",
  "sand",
  "lavender",
  "slate",
  "rust",
  "rose",
  "olive",
  "teal",
] as const;
export type AvatarColor = (typeof AVATAR_COLORS)[number];
export const avatarColorSchema = z.enum(AVATAR_COLORS);

export function isAvatarColor(value: string): value is AvatarColor {
  return (AVATAR_COLORS as readonly string[]).includes(value);
}

/**
 * La couleur d'une pastille : celle que la personne a choisie, sinon une teinte tirée de son id.
 *
 * Tirée et non fixe : une colonne de pastilles toutes de la même couleur ne distinguerait personne.
 * Tirée de l'ID, et non au hasard à chaque rendu, pour qu'elle ne change ni d'un écran à l'autre ni
 * d'une session à l'autre — et sans être écrite en base : aucun compte existant à rattraper.
 *
 * Un choix stocké qui ne serait plus une teinte connue (une teinte retirée de la palette) retombe
 * sur le tirage : la pastille garde une couleur que le design system sait rendre.
 */
export function avatarColorOf(userId: string, chosen: string | null): AvatarColor {
  if (chosen != null && isAvatarColor(chosen)) return chosen;
  // FNV-1a 32 bits : stable, sans dépendance, et assez dispersé sur des cuid pour que deux
  // comptes voisins tombent rarement sur la même teinte.
  let hash = 0x811c9dc5;
  for (let index = 0; index < userId.length; index += 1) {
    hash ^= userId.codePointAt(index) ?? 0;
    hash = Math.imul(hash, 0x01000193);
  }
  return AVATAR_COLORS[(hash >>> 0) % AVATAR_COLORS.length] as AvatarColor;
}

/**
 * Ce qu'une app reçoit pour dessiner la pastille de quelqu'un.
 *
 * `imageUrl` : URL GET signée de sa photo, `null` = pas de photo — un choix (rester en initiales),
 * jamais une photo indisponible remplacée par une image de repli. `color` est toujours là : c'est
 * le fond des initiales, résolu par l'API (`avatarColorOf`).
 */
export const avatarDtoSchema = z.object({
  imageUrl: z.url().nullable(),
  color: avatarColorSchema,
});
export type AvatarDto = z.infer<typeof avatarDtoSchema>;

/**
 * Les formats qu'une photo de profil peut avoir. Les deux apps réencodent avant l'envoi
 * (`AVATAR_MAX_DIMENSION_PX`), en JPEG ou en PNG pour une image transparente (`avatarEncodingOf`) ;
 * WebP reste admis pour un client qui enverrait l'image telle quelle, mais aucun HEIC : l'iPhone le convertit en JPEG au redimensionnement, et un
 * navigateur ne saurait pas l'afficher.
 */
export const AVATAR_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const;
export type AvatarMimeType = (typeof AVATAR_MIME_TYPES)[number];
export const avatarMimeTypeSchema = z.enum(AVATAR_MIME_TYPES);

/**
 * 2 Mo : une photo de 512 px en JPEG pèse moins de 200 Ko. La borne laisse passer un PNG non
 * compressé de cette taille, et refuse la photo d'appareil envoyée sans redimensionnement — qui
 * serait téléchargée à chaque liste où la personne apparaît.
 */
export const MAX_AVATAR_SIZE_BYTES = 2 * 1024 * 1024;

/**
 * Le plus grand côté d'une photo de profil, en pixels. Une CIBLE de redimensionnement côté client,
 * pas une borne que l'API vérifie : le binaire ne passe jamais par elle (règle 7), et le storage ne
 * rend que le type et la taille de ce qu'il a reçu. 512 px couvrent une pastille de 36 px sur un
 * écran à densité 3, et bien au-delà.
 */
export const AVATAR_MAX_DIMENSION_PX = 512;

const avatarFileSchema = {
  fileName: uploadFileNameSchema,
  mimeType: avatarMimeTypeSchema,
  size: z.number().int().positive().max(MAX_AVATAR_SIZE_BYTES),
};

/** Étape 1 : URL PUT signée pour la photo (le binaire ne transite jamais par l'API — règle 7). */
export const requestAvatarUploadUrlSchema = z.object(avatarFileSchema).strict();
export type RequestAvatarUploadUrlInput = z.infer<typeof requestAvatarUploadUrlSchema>;

/** Étape 2 : rattacher la photo envoyée au compte — elle remplace la précédente. */
export const attachAvatarSchema = z
  .object({ storagePath: z.string().min(1), ...avatarFileSchema })
  .strict();
export type AttachAvatarInput = z.infer<typeof attachAvatarSchema>;

/**
 * Choisir la couleur de ses initiales. Toujours une teinte : revenir au tirage n'est pas offert,
 * la teinte tirée étant une teinte comme une autre, qu'on peut choisir.
 */
export const updateAvatarColorSchema = z.object({ color: avatarColorSchema }).strict();
export type UpdateAvatarColorInput = z.infer<typeof updateAvatarColorSchema>;
