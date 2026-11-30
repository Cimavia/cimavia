import { type AvatarDto, avatarColorOf } from "@cmv/shared";
import { buildObjectKey } from "../infra/storage/object-key";

/** Ce qu'il faut d'une ligne `user` pour dessiner sa pastille. */
export type AvatarSource = { id: string; avatarPath: string | null; avatarColor: string | null };

/** Le `select` Prisma qui charge exactement `AvatarSource`. */
export const AVATAR_SELECT = { id: true, avatarPath: true, avatarColor: true } as const;

/**
 * Le dossier des photos d'un compte (#118). Recalculé depuis l'id de la SESSION, jamais lu dans la
 * requête : c'est lui qui borne le rattachement (`assertAttachable`). Recopié dans
 * `orphan-sweep.ts` (`FAMILY_PREFIXES`), que l'infra ne peut pas importer d'ici.
 */
export function avatarKeyPrefix(userId: string): string {
  return `user/${userId}/avatar/`;
}

export function buildAvatarKey(userId: string, fileName: string): string {
  return buildObjectKey(avatarKeyPrefix(userId), fileName);
}

/**
 * La pastille d'un compte : la photo signée s'il en a une, et toujours une couleur. `sign` est
 * injecté pour que la règle se teste sans storage — c'est `createCacheableDownloadUrl` en vrai.
 */
export async function toAvatarDto(
  user: AvatarSource,
  sign: (key: string) => Promise<string>,
): Promise<AvatarDto> {
  return {
    imageUrl: user.avatarPath == null ? null : await sign(user.avatarPath),
    color: avatarColorOf(user.id, user.avatarColor),
  };
}
