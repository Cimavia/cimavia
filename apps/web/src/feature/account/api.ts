import { createAccountErasureApi, createAvatarApi, createCapabilityApi } from "@cmv/shared";
import { api } from "@/shared/lib/api";

export { avatarKeys, capabilityKeys } from "@cmv/shared";
export const capabilityApi = createCapabilityApi(api);
export const accountErasureApi = createAccountErasureApi(api);
export const avatarApi = createAvatarApi(api);
