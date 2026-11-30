import { describe, expect, it, vi } from "vitest";
import { avatarKeys, createAvatarApi } from "./avatar.api";
import type { ApiClient } from "./client";

const AVATAR = { imageUrl: null, color: "sage" };
const FILE = { fileName: "moi.jpg", mimeType: "image/jpeg" as const, size: 40_000 };

function build() {
  const client = {
    get: vi.fn().mockResolvedValue(AVATAR),
    post: vi.fn().mockResolvedValue({ uploadUrl: "u", storagePath: "k", expiresIn: 300 }),
    put: vi.fn().mockResolvedValue(AVATAR),
    patch: vi.fn().mockResolvedValue(AVATAR),
    delete: vi.fn().mockResolvedValue(AVATAR),
  };
  return { client, avatars: createAvatarApi(client as unknown as ApiClient) };
}

describe("createAvatarApi", () => {
  it("lit et retire la pastille du compte courant", async () => {
    const { client, avatars } = build();

    await expect(avatars.get()).resolves.toEqual(AVATAR);
    await expect(avatars.remove()).resolves.toEqual(AVATAR);

    expect(client.get).toHaveBeenCalledExactlyOnceWith("/me/avatar");
    expect(client.delete).toHaveBeenCalledExactlyOnceWith("/me/avatar");
  });

  it("demande l'url signée, puis rattache la clé envoyée", async () => {
    const { client, avatars } = build();

    await avatars.requestUploadUrl(FILE);
    await avatars.attach({ storagePath: "k", ...FILE });

    expect(client.post).toHaveBeenCalledExactlyOnceWith("/me/avatar/upload-url", FILE);
    expect(client.put).toHaveBeenCalledExactlyOnceWith("/me/avatar", { storagePath: "k", ...FILE });
  });

  it("enregistre la couleur choisie", async () => {
    const { client, avatars } = build();

    await avatars.updateColor({ color: "rose" });

    expect(client.patch).toHaveBeenCalledExactlyOnceWith("/me/avatar", { color: "rose" });
  });

  // Web et mobile écrivent ce cache après chaque geste : une clé renommée d'un seul côté le
  // laisserait servir l'ancienne pastille.
  it("range la pastille sous une clé de cache unique", () => {
    expect(avatarKeys.mine).toEqual(["avatar", "mine"]);
  });
});
