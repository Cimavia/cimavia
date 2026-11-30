import { ApiError, type AvatarColor, type AvatarDto } from "@cmv/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { avatarApi, avatarKeys } from "@/feature/account/api";
import { pickAvatarPhoto } from "@/feature/account/lib/avatar-image";
import { uploadFileToStorage } from "@/shared/lib/upload";

/** La pastille du compte courant (#119), telle que les autres la voient. */
export function useMyAvatar() {
  return useQuery<AvatarDto>({ queryKey: avatarKeys.mine, queryFn: () => avatarApi.get() });
}

/**
 * Chaque geste rend la pastille à jour : elle remplace le cache, sans relecture. `null` : rien n'a
 * changé (la personne a refermé la photothèque).
 */
function useAvatarMutation<Input>(mutationFn: (input: Input) => Promise<AvatarDto | null>) {
  const queryClient = useQueryClient();
  return useMutation({
    mutationFn,
    onSuccess: (avatar) => {
      if (avatar != null) queryClient.setQueryData(avatarKeys.mine, avatar);
    },
    // Devancé par un autre appareil (409) : la pastille affichée n'est plus la bonne, on la relit.
    onError: (error) => {
      if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: avatarKeys.mine });
      }
    },
  });
}

/**
 * Choisir une photo et l'envoyer : préparée sur le téléphone (`pickAvatarPhoto`), puis URL signée →
 * PUT direct vers le storage → rattachement. Le binaire ne transite jamais par l'API (règle 7).
 */
export function useUploadAvatar() {
  return useAvatarMutation(async () => {
    const photo = await pickAvatarPhoto();
    if (photo == null) return null;

    const declared = { fileName: photo.fileName, mimeType: photo.mimeType, size: photo.size };
    const { uploadUrl, storagePath } = await avatarApi.requestUploadUrl(declared);
    await uploadFileToStorage(uploadUrl, photo.uri, declared.mimeType);
    return avatarApi.attach({ storagePath, ...declared });
  });
}

/** Revenir aux initiales : la photo est retirée, pas mise de côté. */
export function useRemoveAvatar() {
  return useAvatarMutation(() => avatarApi.remove());
}

export function useUpdateAvatarColor() {
  return useAvatarMutation((color: AvatarColor) => avatarApi.updateColor({ color }));
}
