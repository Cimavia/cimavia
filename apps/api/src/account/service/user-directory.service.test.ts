import { avatarColorOf } from "@cmv/shared";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../infra/prisma/prisma.service";
import type { StorageService } from "../../infra/storage/storage.service";
import { UserDirectoryService } from "./user-directory.service";

function directoryWith(users: object[]) {
  const findMany = vi.fn().mockResolvedValue(users);
  const createCacheableDownloadUrl = vi.fn(async (key: string) => `https://s3.test/${key}`);
  const directory = new UserDirectoryService(
    { user: { findMany } } as unknown as PrismaService,
    { createCacheableDownloadUrl } as unknown as StorageService,
  );
  return { directory, findMany, createCacheableDownloadUrl };
}

describe("UserDirectoryService.identitiesByIds (#118)", () => {
  it("nomme chaque compte et dessine sa pastille : photo signée, ou initiales en couleur", async () => {
    const { directory, createCacheableDownloadUrl } = directoryWith([
      { id: "u1", name: "Léa", avatarPath: "user/u1/avatar/k.jpg", avatarColor: "rose" },
      { id: "u2", name: "Tom", avatarPath: null, avatarColor: null },
    ]);

    const identities = await directory.identitiesByIds(["u1", "u2"]);

    expect(identities.get("u1")).toEqual({
      name: "Léa",
      avatar: { imageUrl: "https://s3.test/user/u1/avatar/k.jpg", color: "rose" },
    });
    expect(identities.get("u2")).toEqual({
      name: "Tom",
      avatar: { imageUrl: null, color: avatarColorOf("u2", null) },
    });
    expect(createCacheableDownloadUrl).toHaveBeenCalledOnce();
  });

  it("lit chaque compte une fois, et rien sans id", async () => {
    const { directory, findMany } = directoryWith([]);

    await directory.identitiesByIds(["u1", "u1", "u2"]);
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["u1", "u2"] } } }),
    );

    findMany.mockClear();
    await expect(directory.identitiesByIds([])).resolves.toEqual(new Map());
    expect(findMany).not.toHaveBeenCalled();
  });
});
