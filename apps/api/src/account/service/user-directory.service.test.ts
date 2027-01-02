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

describe("UserDirectoryService.contactsByIds (#119)", () => {
  // L'entreprise voit l'adresse de ses membres (#601) — et désormais leur pastille.
  it("joint l'adresse à la pastille de chaque membre", async () => {
    const { directory, findMany } = directoryWith([
      {
        id: "u1",
        name: "Léa",
        email: "lea@cmv.test",
        avatarPath: "user/u1/avatar/k.jpg",
        avatarColor: "rose",
      },
    ]);

    const contacts = await directory.contactsByIds(["u1", "u1"]);

    expect(contacts.get("u1")).toEqual({
      name: "Léa",
      email: "lea@cmv.test",
      avatar: { imageUrl: "https://s3.test/user/u1/avatar/k.jpg", color: "rose" },
    });
    expect(findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { id: { in: ["u1"] } } }),
    );
  });

  it("ne lit rien sans id", async () => {
    const { directory, findMany } = directoryWith([]);

    await expect(directory.contactsByIds([])).resolves.toEqual(new Map());
    expect(findMany).not.toHaveBeenCalled();
  });
});

describe("UserDirectoryService.inviterById (#951)", () => {
  it("lit le nom et la langue de l'inviteur, et rien d'autre", async () => {
    const findUnique = vi.fn().mockResolvedValue({ name: "Marc", locale: "en" });
    const directory = new UserDirectoryService(
      { user: { findUnique } } as unknown as PrismaService,
      {} as StorageService,
    );

    await expect(directory.inviterById("u1")).resolves.toEqual({ name: "Marc", locale: "en" });
    expect(findUnique).toHaveBeenCalledWith({
      where: { id: "u1" },
      select: { name: true, locale: true },
    });
  });
});
