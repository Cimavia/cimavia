import type {
  AttachAvatarInput,
  AvatarDto,
  RequestAvatarUploadUrlInput,
  UpdateAvatarColorInput,
} from "../dto/avatar.schema";
import type { UploadUrlDto } from "../dto/exercise.schema";
import type { ApiClient } from "./client";

/**
 * La pastille du compte courant (#118, #119), partagée web ↔ mobile : une seule route, la cible est
 * toujours l'acteur.
 */
export const avatarKeys = {
  mine: ["avatar", "mine"] as const,
};

export type AvatarApi = {
  get: () => Promise<AvatarDto>;
  /** Étape 1 : URL PUT signée — la photo part directement vers le storage (règle 7). */
  requestUploadUrl: (input: RequestAvatarUploadUrlInput) => Promise<UploadUrlDto>;
  /** Étape 2 : rattacher la photo envoyée ; elle remplace la précédente. */
  attach: (input: AttachAvatarInput) => Promise<AvatarDto>;
  /** Retirer sa photo : retour aux initiales. */
  remove: () => Promise<AvatarDto>;
  updateColor: (input: UpdateAvatarColorInput) => Promise<AvatarDto>;
};

export function createAvatarApi(api: ApiClient): AvatarApi {
  return {
    get: () => api.get<AvatarDto>("/me/avatar"),
    requestUploadUrl: (input) => api.post<UploadUrlDto>("/me/avatar/upload-url", input),
    attach: (input) => api.put<AvatarDto>("/me/avatar", input),
    remove: () => api.delete<AvatarDto>("/me/avatar"),
    updateColor: (input) => api.patch<AvatarDto>("/me/avatar", input),
  };
}
