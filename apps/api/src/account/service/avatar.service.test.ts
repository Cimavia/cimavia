import { avatarColorOf } from "@cmv/shared";
import { ConflictException, ForbiddenException, NotFoundException } from "@nestjs/common";
import type { ClsService } from "nestjs-cls";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../infra/prisma/prisma.service";
import type { ObjectPurgeService } from "../../infra/storage/object-purge.service";
import { StorageService } from "../../infra/storage/storage.service";
import type { TenantContext } from "../../tenancy/tenant-context.type";
import { AvatarService } from "./avatar.service";

const ACTOR: TenantContext = {
  userId: "usr_a",
  capabilities: { isCoach: false, isAthlete: true, isCompany: false },
  exercised: null,
};
const UUID = "0f8fad5b-d9cb-469f-a165-70867728950e";
const OWN_KEY = `user/usr_a/avatar/${UUID}-moi.jpg`;
const FILE = { fileName: "moi.jpg", mimeType: "image/jpeg" as const, size: 150_000 };

type Row = { id: string; avatarPath: string | null; avatarColor: string | null };
type Where = { id: string; avatarPath?: string | null };

/** La ligne `user` en mémoire : `updateMany` n'écrit que si son filtre la désigne encore. */
function serviceWith(row: Omit<Row, "id"> | null) {
  const db: { row: Row | null } = { row: row == null ? null : { id: "usr_a", ...row } };
  const user = {
    findUnique: vi.fn(async () => (db.row == null ? null : { ...db.row })),
    updateMany: vi.fn(async ({ where, data }: { where: Where; data: Partial<Row> }) => {
      const current = db.row;
      const matches =
        current != null &&
        current.id === where.id &&
        (!("avatarPath" in where) || current.avatarPath === where.avatarPath);
      if (!matches) return { count: 0 };
      db.row = { ...current, ...data };
      return { count: 1 };
    }),
  };
  const storage = {
    createUploadUrl: vi.fn().mockResolvedValue("https://s3.test/put"),
    createCacheableDownloadUrl: vi.fn(async (key: string) => `https://s3.test/${key}`),
    // La vraie garde de clé : c'est elle qu'on veut voir refuser le dossier d'un autre.
    assertAttachable: vi.fn(async (prefix: string, key: string) =>
      StorageService.prototype.assertAttachable.call(
        { assertUploadedAsDeclared: vi.fn() },
        prefix,
        key,
        FILE,
      ),
    ),
  };
  const purge = { deleteOrDefer: vi.fn().mockResolvedValue(undefined) };
  const service = new AvatarService(
    { user } as unknown as PrismaService,
    { get: () => ACTOR } as unknown as ClsService,
    storage as unknown as StorageService,
    purge as unknown as ObjectPurgeService,
  );
  return { service, user, storage, purge, db };
}

describe("AvatarService", () => {
  it("rend les initiales sur la couleur tirée de l'id quand rien n'est choisi", async () => {
    const { service } = serviceWith({ avatarPath: null, avatarColor: null });

    await expect(service.get()).resolves.toEqual({
      imageUrl: null,
      color: avatarColorOf("usr_a", null),
    });
  });

  it("signe la photo pour la fenêtre en cours, avec la couleur choisie", async () => {
    const { service, storage } = serviceWith({ avatarPath: OWN_KEY, avatarColor: "teal" });

    await expect(service.get()).resolves.toEqual({
      imageUrl: `https://s3.test/${OWN_KEY}`,
      color: "teal",
    });
    expect(storage.createCacheableDownloadUrl).toHaveBeenCalledWith(OWN_KEY);
  });

  it("répond introuvable pour une session dont le compte est parti", async () => {
    const { service } = serviceWith(null);

    await expect(service.get()).rejects.toBeInstanceOf(NotFoundException);
  });

  it("signe l'envoi sous le dossier du compte courant, taille et type compris", async () => {
    const { service, storage } = serviceWith({ avatarPath: null, avatarColor: null });

    const ticket = await service.requestUploadUrl(FILE);

    expect(ticket.storagePath).toMatch(/^user\/usr_a\/avatar\/[0-9a-f-]{36}-moi\.jpg$/);
    expect(storage.createUploadUrl).toHaveBeenCalledWith(
      ticket.storagePath,
      "image/jpeg",
      expect.any(Number),
      150_000,
    );
  });

  it("rattache la nouvelle photo, puis purge l'ancienne", async () => {
    const previous = `user/usr_a/avatar/${UUID.replace("0f", "1a")}-avant.jpg`;
    const { service, user, purge } = serviceWith({ avatarPath: previous, avatarColor: null });

    const avatar = await service.attach({ ...FILE, storagePath: OWN_KEY });

    // Sous la photo LUE : un geste concurrent qui l'a changée entre-temps fait échouer l'écriture.
    expect(user.updateMany).toHaveBeenCalledWith({
      where: { id: "usr_a", avatarPath: previous },
      data: { avatarPath: OWN_KEY },
    });
    expect(purge.deleteOrDefer).toHaveBeenCalledExactlyOnceWith(previous);
    expect(avatar.imageUrl).toBe(`https://s3.test/${OWN_KEY}`);
  });

  /**
   * Un retrait au téléphone passe entre la lecture et l'écriture d'un envoi au web : l'envoi perd
   * (409), sa photo part — rien ne la cite —, et le retrait reste ce que le compte voit.
   */
  it("refuse un rattachement que la photo a devancé, et purge la photo envoyée", async () => {
    const previous = `user/usr_a/avatar/${UUID.replace("0f", "1a")}-avant.jpg`;
    const { service, user, purge, db } = serviceWith({ avatarPath: previous, avatarColor: null });
    user.findUnique.mockImplementationOnce(async () => {
      const seen = { ...(db.row as Row) };
      (db.row as Row).avatarPath = null;
      return seen;
    });

    await expect(service.attach({ ...FILE, storagePath: OWN_KEY })).rejects.toBeInstanceOf(
      ConflictException,
    );
    expect(db.row?.avatarPath).toBeNull();
    expect(purge.deleteOrDefer).toHaveBeenCalledExactlyOnceWith(OWN_KEY);
  });

  it("refuse un retrait que la photo a devancé, sans rien purger", async () => {
    const other = `user/usr_a/avatar/${UUID.replace("0f", "2b")}-web.jpg`;
    const { service, user, purge, db } = serviceWith({ avatarPath: OWN_KEY, avatarColor: null });
    user.findUnique.mockImplementationOnce(async () => {
      const seen = { ...(db.row as Row) };
      (db.row as Row).avatarPath = other;
      return seen;
    });

    await expect(service.remove()).rejects.toBeInstanceOf(ConflictException);
    expect(db.row?.avatarPath).toBe(other);
    expect(purge.deleteOrDefer).not.toHaveBeenCalled();
  });

  it("répond introuvable pour un compte effacé entre la lecture et l'écriture", async () => {
    const { service, user, db } = serviceWith({ avatarPath: OWN_KEY, avatarColor: null });
    user.findUnique.mockImplementationOnce(async () => {
      const seen = { ...(db.row as Row) };
      db.row = null;
      return seen;
    });

    await expect(service.remove()).rejects.toBeInstanceOf(NotFoundException);
  });

  it("ne purge rien quand la même photo est rattachée deux fois", async () => {
    const { service, purge } = serviceWith({ avatarPath: OWN_KEY, avatarColor: null });

    await service.attach({ ...FILE, storagePath: OWN_KEY });

    expect(purge.deleteOrDefer).not.toHaveBeenCalled();
  });

  it("refuse la clé d'un autre compte, sans rien écrire", async () => {
    const { service, user, purge } = serviceWith({ avatarPath: null, avatarColor: null });

    await expect(
      service.attach({ ...FILE, storagePath: `user/usr_b/avatar/${UUID}-moi.jpg` }),
    ).rejects.toBeInstanceOf(ForbiddenException);
    expect(user.updateMany).not.toHaveBeenCalled();
    expect(purge.deleteOrDefer).not.toHaveBeenCalled();
  });

  it("retire la photo et purge l'objet : la pastille revient aux initiales", async () => {
    const { service, purge } = serviceWith({ avatarPath: OWN_KEY, avatarColor: "rose" });

    await expect(service.remove()).resolves.toEqual({ imageUrl: null, color: "rose" });
    expect(purge.deleteOrDefer).toHaveBeenCalledExactlyOnceWith(OWN_KEY);
  });

  it("retire sans rien écrire quand il n'y a pas de photo", async () => {
    const { service, user, purge } = serviceWith({ avatarPath: null, avatarColor: null });

    await service.remove();

    expect(user.updateMany).not.toHaveBeenCalled();
    expect(purge.deleteOrDefer).not.toHaveBeenCalled();
  });

  it("écrit la couleur choisie sur le compte courant", async () => {
    const { service, user } = serviceWith({ avatarPath: null, avatarColor: null });

    await expect(service.updateColor({ color: "olive" })).resolves.toEqual({
      imageUrl: null,
      color: "olive",
    });
    expect(user.updateMany).toHaveBeenCalledWith({
      where: { id: "usr_a" },
      data: { avatarColor: "olive" },
    });
  });

  // Effacé pendant la requête (#256) : 404 comme les autres gestes, pas un P2025 en 500.
  it("répond introuvable quand le compte est parti avant le changement de couleur", async () => {
    const { service } = serviceWith(null);

    await expect(service.updateColor({ color: "olive" })).rejects.toBeInstanceOf(NotFoundException);
  });
});
