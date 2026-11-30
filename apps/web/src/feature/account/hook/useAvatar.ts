import { ApiError, type AvatarColor, type AvatarDto } from "@cmv/shared";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { avatarApi, avatarKeys } from "@/feature/account/api";
import { toAvatarFile, UnreadableAvatarImageError } from "@/feature/account/lib/avatar-image";
import { useMutationToast } from "@/shared/hook/useMutationToast";
import { uploadToSignedUrl } from "@/shared/lib/upload";

/** La pastille du compte courant (#119), telle que les autres la voient. */
export function useMyAvatar() {
  return useQuery<AvatarDto>({ queryKey: avatarKeys.mine, queryFn: () => avatarApi.get() });
}

/**
 * Chaque geste rend la pastille à jour : elle remplace le cache, sans relecture. Les listes où la
 * personne apparaît aux autres se rafraîchissent d'elles-mêmes — c'est chez eux qu'elle se voit.
 */
function useAvatarMutation<Input>(
  mutationFn: (input: Input) => Promise<AvatarDto>,
  successKey: string,
) {
  const queryClient = useQueryClient();
  const toast = useMutationToast();

  return useMutation({
    mutationFn,
    onSuccess: (avatar) => {
      queryClient.setQueryData(avatarKeys.mine, avatar);
      toast.onSuccess(successKey);
    },
    onError: (error) => {
      // Devancé par un autre appareil (409) : la pastille affichée n'est plus la bonne, on la relit.
      if (error instanceof ApiError && error.status === 409) {
        void queryClient.invalidateQueries({ queryKey: avatarKeys.mine });
      }
      if (error instanceof UnreadableAvatarImageError) {
        toast.onFailure("account.avatar.error.unreadable", error);
        return;
      }
      toast.onError(error);
    },
  });
}

/**
 * Envoyer une photo : réduite et réencodée ici (`toAvatarFile`), puis URL signée → PUT direct vers
 * le storage → rattachement. Le binaire ne transite jamais par l'API (règle 7).
 */
export function useUploadAvatar() {
  return useAvatarMutation(async (source: File) => {
    const { file, fileName, mimeType } = await toAvatarFile(source);
    const declared = { fileName, mimeType, size: file.size };
    const { uploadUrl, storagePath } = await avatarApi.requestUploadUrl(declared);
    await uploadToSignedUrl(uploadUrl, file, () => {});
    return avatarApi.attach({ storagePath, ...declared });
  }, "account.avatar.toast.photoSaved");
}

/** Revenir aux initiales : la photo est retirée, pas mise de côté. */
export function useRemoveAvatar() {
  return useAvatarMutation(() => avatarApi.remove(), "account.avatar.toast.photoRemoved");
}

export function useUpdateAvatarColor() {
  return useAvatarMutation(
    (color: AvatarColor) => avatarApi.updateColor({ color }),
    "account.avatar.toast.colorSaved",
  );
}
