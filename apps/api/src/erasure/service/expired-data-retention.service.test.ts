import { InvitationStatus, NotificationEntityType } from "@prisma/client";
import type { PinoLogger } from "nestjs-pino";
import { describe, expect, it, vi } from "vitest";
import type { PrismaService } from "../../infra/prisma/prisma.service";
import type { AccountErasureService } from "./account-erasure.service";
import {
  ExpiredDataRetentionService,
  UNVERIFIED_PURGE_BATCH,
} from "./expired-data-retention.service";

const NOW = new Date("2026-12-11T10:00:00.000Z");

function serviceWith(options: {
  invitations?: { id: string }[];
  users?: { id: string }[];
  eraseUnverified?: (id: string) => Promise<boolean>;
}) {
  const prisma = {
    notification: { deleteMany: vi.fn().mockResolvedValue({ count: 0 }) },
    invitation: {
      findMany: vi.fn().mockResolvedValue(options.invitations ?? []),
      deleteMany: vi.fn(async ({ where }: { where: { id: { in: string[] } } }) => ({
        count: where.id.in.length,
      })),
    },
    authSession: { deleteMany: vi.fn().mockResolvedValue({ count: 4 }) },
    user: { findMany: vi.fn().mockResolvedValue(options.users ?? []) },
    // La forme tableau : chaque requête est déjà une promesse, la transaction les attend toutes.
    $transaction: vi.fn((queries: Promise<unknown>[]) => Promise.all(queries)),
  };
  const erasure = {
    eraseUnverified: vi.fn(options.eraseUnverified ?? (async () => true)),
  };
  const logger = { error: vi.fn() };
  const service = new ExpiredDataRetentionService(
    prisma as unknown as PrismaService,
    erasure as unknown as AccountErasureService,
    logger as unknown as PinoLogger,
  );
  return { service, prisma, erasure, logger };
}

describe("ExpiredDataRetentionService.purgeExpiredInvitations", () => {
  it("vise les invitations sans suite expirées depuis plus de 30 jours, jamais une acceptée", async () => {
    const { service, prisma } = serviceWith({});
    await service.purgeExpiredInvitations(NOW);
    expect(prisma.invitation.findMany).toHaveBeenCalledWith({
      where: {
        status: { not: InvitationStatus.ACCEPTED },
        expiresAt: { lt: new Date("2026-11-11T10:00:00.000Z") },
      },
      select: { id: true },
    });
  });

  it("n'ouvre pas de transaction quand rien n'a expiré", async () => {
    const { service, prisma } = serviceWith({});
    expect(await service.purgeExpiredInvitations(NOW)).toBe(0);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("emporte leurs notifications avec elles, dans la même transaction, et rend leur nombre", async () => {
    const { service, prisma } = serviceWith({ invitations: [{ id: "a" }, { id: "b" }] });
    expect(await service.purgeExpiredInvitations(NOW)).toBe(2);
    expect(prisma.notification.deleteMany).toHaveBeenCalledWith({
      where: { entityType: NotificationEntityType.INVITATION, entityId: { in: ["a", "b"] } },
    });
    expect(prisma.invitation.deleteMany).toHaveBeenCalledWith({
      where: { id: { in: ["a", "b"] } },
    });
    expect(prisma.$transaction).toHaveBeenCalledOnce();
  });
});

describe("ExpiredDataRetentionService.purgeExpiredSessions", () => {
  it("supprime les sessions expirées, sans délai, et rend leur nombre", async () => {
    const { service, prisma } = serviceWith({});
    expect(await service.purgeExpiredSessions(NOW)).toBe(4);
    expect(prisma.authSession.deleteMany).toHaveBeenCalledWith({
      where: { expiresAt: { lt: NOW } },
    });
  });
});

describe("ExpiredDataRetentionService.purgeUnverifiedAccounts", () => {
  it("vise les comptes non confirmés intouchés depuis 7 jours, les plus anciens d'abord, par lot", async () => {
    const { service, prisma } = serviceWith({});
    await service.purgeUnverifiedAccounts(NOW);
    expect(prisma.user.findMany).toHaveBeenCalledWith({
      where: { emailVerified: false, updatedAt: { lt: new Date("2026-12-04T10:00:00.000Z") } },
      orderBy: { updatedAt: "asc" },
      take: UNVERIFIED_PURGE_BATCH,
      select: { id: true },
    });
  });

  it("efface chacun par le chemin d'effacement, sans compter un compte confirmé entre-temps", async () => {
    const { service, erasure } = serviceWith({
      users: [{ id: "a" }, { id: "b" }, { id: "c" }],
      eraseUnverified: async (id) => id !== "b",
    });
    expect(await service.purgeUnverifiedAccounts(NOW)).toBe(2);
    expect(erasure.eraseUnverified.mock.calls).toEqual([["a"], ["b"], ["c"]]);
  });

  it("journalise un échec et passe au suivant", async () => {
    const failure = new Error("base");
    const { service, logger } = serviceWith({
      users: [{ id: "a" }, { id: "b" }],
      eraseUnverified: async (id) => {
        if (id === "a") throw failure;
        return true;
      },
    });
    expect(await service.purgeUnverifiedAccounts(NOW)).toBe(1);
    expect(logger.error).toHaveBeenCalledWith({ err: failure, userId: "a" }, expect.any(String));
  });
});

describe("ExpiredDataRetentionService.purgeUnverifiedAccounts, son budget", () => {
  it("s'arrête quand le budget est épuisé : le reste attend le tick suivant", async () => {
    const { service, erasure } = serviceWith({ users: [{ id: "a" }, { id: "b" }] });
    expect(await service.purgeUnverifiedAccounts(NOW, 0)).toBe(0);
    expect(erasure.eraseUnverified).not.toHaveBeenCalled();
  });
});

describe("ExpiredDataRetentionService.purge", () => {
  it("rend les trois comptes", async () => {
    const { service } = serviceWith({ invitations: [{ id: "a" }], users: [{ id: "u" }] });
    expect(await service.purge(NOW)).toEqual({
      purgedInvitations: 1,
      purgedSessions: 4,
      purgedAccounts: 1,
    });
  });

  it("tente les autres purges quand une échoue, puis fait remonter l'échec", async () => {
    const failure = new Error("invitations");
    const { service, prisma, erasure } = serviceWith({ users: [{ id: "u" }] });
    prisma.invitation.findMany.mockRejectedValueOnce(failure);

    await expect(service.purge(NOW)).rejects.toMatchObject({ errors: [failure] });
    expect(prisma.authSession.deleteMany).toHaveBeenCalledOnce();
    expect(erasure.eraseUnverified).toHaveBeenCalledWith("u");
  });
});
