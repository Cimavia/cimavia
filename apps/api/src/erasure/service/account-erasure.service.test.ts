import { ConflictException, HttpStatus, NotFoundException } from "@nestjs/common";
import { Prisma } from "@prisma/client";
import type { AuthService } from "@thallesp/nestjs-better-auth";
import type { ClsService } from "nestjs-cls";
import type { PinoLogger } from "nestjs-pino";
import { describe, expect, it, vi } from "vitest";
import type { CustomMetricService } from "../../custom-metric/service/custom-metric.service";
import type { ExerciseCopyService } from "../../exercise/service/exercise-copy.service";
import type { AccountErasedMailer } from "../../infra/mail/account-erased.mailer";
import type { PrismaService } from "../../infra/prisma/prisma.service";
import type { ObjectPurgeService } from "../../infra/storage/object-purge.service";
import type { TenantPrisma } from "../../tenancy/tenancy.extension";
import { AccountErasureService } from "./account-erasure.service";
import type { ErasureAttemptsService } from "./erasure-attempts.service";

const USER = {
  name: "Camille",
  email: "c@cmv.test",
  locale: "fr",
  emailVerified: true,
  updatedAt: new Date("2026-12-01T00:00:00Z"),
};
/** Le seuil de la purge des comptes non confirmés (#944), et un compte jamais confirmé d'avant lui. */
const STALE_BEFORE = new Date("2026-12-04T00:00:00Z");
const STALE = { ...USER, emailVerified: false };

/** Une transaction sur une base vide : `deleted` lignes `User` retirées. Chaque table est espionnée. */
function emptyTx(deleted: number) {
  const spyTable = () => ({
    findMany: vi.fn().mockResolvedValue([]),
    findFirst: vi.fn().mockResolvedValue(null),
    findUnique: vi.fn().mockResolvedValue(null),
    updateMany: vi.fn().mockResolvedValue({ count: 0 }),
    createMany: vi.fn().mockResolvedValue({ count: 0 }),
    deleteMany: vi.fn().mockResolvedValue({ count: deleted }),
  });
  const tables = new Map<PropertyKey, ReturnType<typeof spyTable>>();
  const tableOf = (model: PropertyKey) => {
    const table = tables.get(model) ?? spyTable();
    tables.set(model, table);
    return table;
  };
  // Les deux tables que les tests relisent ; toutes les autres répondent pareil.
  type Spied = Record<"user" | "invitation", ReturnType<typeof spyTable>>;
  return new Proxy({}, { get: (_target, model) => tableOf(model) }) as Spied;
}

function serviceWith(options: {
  user?: typeof USER | null;
  account?: { password: string | null } | null;
  passwordOk?: boolean;
  transaction?: () => Promise<unknown>;
  deleted?: number;
}) {
  const purge = { drainSafely: vi.fn().mockResolvedValue(0) };
  const mailer = { send: vi.fn().mockResolvedValue(undefined) };
  const attempts = { consume: vi.fn(), clear: vi.fn() };
  const verify = vi.fn().mockResolvedValue(options.passwordOk ?? true);
  const logger = { info: vi.fn(), warn: vi.fn() };
  const tx = emptyTx(options.deleted ?? 1);
  const prisma = {
    user: {
      findUnique: vi.fn().mockResolvedValue(options.user === undefined ? USER : options.user),
    },
    account: {
      findFirst: vi
        .fn()
        .mockResolvedValue(options.account === undefined ? { password: "h" } : options.account),
    },
    sessionExercise: { findMany: vi.fn().mockResolvedValue([]) },
    $transaction: vi.fn(
      options.transaction ?? ((run: (client: unknown) => Promise<unknown>) => run(tx)),
    ),
  };
  const service = new AccountErasureService(
    prisma as unknown as PrismaService,
    {} as TenantPrisma,
    {} as ClsService,
    {} as ExerciseCopyService,
    {} as CustomMetricService,
    purge as unknown as ObjectPurgeService,
    mailer as unknown as AccountErasedMailer,
    attempts as unknown as ErasureAttemptsService,
    { instance: { $context: Promise.resolve({ password: { verify } }) } } as unknown as AuthService,
    logger as unknown as PinoLogger,
  );
  return { service, purge, mailer, attempts, verify, prisma, logger, tx };
}

const REJECTED = expect.objectContaining({ status: HttpStatus.FORBIDDEN });

describe("AccountErasureService.eraseWithPassword", () => {
  it("refuse un mot de passe faux sans rien effacer, et l'essai reste compté", async () => {
    const { service, prisma, attempts } = serviceWith({ passwordOk: false });
    await expect(service.eraseWithPassword("u", "faux")).rejects.toEqual(REJECTED);
    expect(attempts.consume).toHaveBeenCalledWith("u");
    expect(attempts.clear).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it.each([
    ["sans compte à mot de passe", null],
    ["dont le mot de passe est vide", { password: null }],
  ])("refuse un compte %s, sans rien vérifier", async (_label, account) => {
    const { service, verify } = serviceWith({ account });
    await expect(service.eraseWithPassword("u", "x")).rejects.toEqual(REJECTED);
    expect(verify).not.toHaveBeenCalled();
  });

  it("libère l'essai dès le bon mot de passe : un 409 à rejouer n'use pas le plafond", async () => {
    const violation = new Prisma.PrismaClientKnownRequestError("fk", {
      code: "P2003",
      clientVersion: "test",
    });
    const { service, attempts, mailer } = serviceWith({
      transaction: () => Promise.reject(violation),
    });
    await expect(service.eraseWithPassword("u", "bon")).rejects.toBeInstanceOf(ConflictException);
    expect(attempts.clear).toHaveBeenCalledWith("u");
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it("confirme par e-mail et lance la purge", async () => {
    const { service, mailer, purge } = serviceWith({});
    await service.eraseWithPassword("u", "bon");
    expect(mailer.send).toHaveBeenCalledWith({ to: USER.email, locale: USER.locale });
    expect(purge.drainSafely).toHaveBeenCalledOnce();
  });
});

describe("AccountErasureService.erase", () => {
  it("répond introuvable pour un compte déjà parti, sans transaction", async () => {
    const { service, prisma } = serviceWith({ user: null });
    await expect(service.erase("u")).rejects.toBeInstanceOf(NotFoundException);
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("répond introuvable si un autre envoi a tout effacé pendant celui-ci", async () => {
    const { service, mailer } = serviceWith({ deleted: 0 });
    await expect(service.erase("u")).rejects.toBeInstanceOf(NotFoundException);
    expect(mailer.send).not.toHaveBeenCalled();
  });

  it("ne réécrit pas à la personne quand on rejoue après une restauration", async () => {
    const { service, mailer, logger } = serviceWith({});
    await service.erase("u", { notify: false });
    expect(mailer.send).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith({ userId: "u" }, "account.erased");
  });

  it("attend la purge : la commande ferme la base juste après", async () => {
    const { service, purge } = serviceWith({});
    let purged = false;
    purge.drainSafely.mockImplementation(async () => {
      await Promise.resolve();
      purged = true;
      return 0;
    });
    await service.erase("u");
    expect(purged).toBe(true);
  });
});

describe("AccountErasureService.eraseUnverified (#944)", () => {
  it("efface sans e-mail, au journal de rejeu, et seulement un compte encore périmé", async () => {
    const { service, mailer, logger, tx } = serviceWith({ user: STALE });
    await expect(service.eraseUnverified("u", STALE_BEFORE)).resolves.toBe(true);
    expect(tx.user.deleteMany).toHaveBeenCalledWith({
      where: { id: "u", emailVerified: false, updatedAt: { lt: STALE_BEFORE } },
    });
    expect(mailer.send).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith({ userId: "u" }, "account.erased");
  });

  it("ne cherche pas les invitations adressées : l'adresse n'est pas la sienne", async () => {
    const { service, tx } = serviceWith({ user: STALE });
    await service.eraseUnverified("u", STALE_BEFORE);
    for (const [args] of tx.invitation.findMany.mock.calls) {
      expect(args.where).not.toHaveProperty("email");
    }
  });

  it("rend false, sans lever, pour un compte confirmé, redaté ou parti entre-temps", async () => {
    const lost = serviceWith({ user: STALE, deleted: 0 }).service;
    await expect(lost.eraseUnverified("u", STALE_BEFORE)).resolves.toBe(false);
    const gone = serviceWith({ user: null }).service;
    await expect(gone.eraseUnverified("u", STALE_BEFORE)).resolves.toBe(false);
  });

  /** Confirmé, ou daté d'un lien parti depuis la sélection : la sélection ne fait plus foi. */
  it.each([
    ["confirmé", { ...STALE, emailVerified: true }],
    ["redaté à la seconde du seuil", { ...STALE, updatedAt: STALE_BEFORE }],
    ["redaté après le seuil", { ...STALE, updatedAt: new Date("2026-12-10T00:00:00Z") }],
  ])("ne touche à rien d'un compte %s, pas même aux citations des autres", async (_label, user) => {
    const { service, prisma } = serviceWith({ user });
    await expect(service.eraseUnverified("u", STALE_BEFORE)).resolves.toBe(false);
    expect(prisma.sessionExercise.findMany).not.toHaveBeenCalled();
    expect(prisma.$transaction).not.toHaveBeenCalled();
  });

  it("laisse remonter tout autre échec", async () => {
    const { service } = serviceWith({
      user: STALE,
      transaction: () => Promise.reject(new Error("base")),
    });
    await expect(service.eraseUnverified("u", STALE_BEFORE)).rejects.toThrow("base");
  });
});

describe("AccountErasureService.erase garde le comportement d'un compte prouvé", () => {
  it("cherche les invitations adressées à l'adresse, et supprime sans condition de confirmation", async () => {
    const { service, tx } = serviceWith({});
    await service.erase("u");
    expect(tx.user.deleteMany).toHaveBeenCalledWith({ where: { id: "u" } });
    expect(tx.invitation.findMany).toHaveBeenCalledWith(
      expect.objectContaining({ where: { email: { equals: USER.email, mode: "insensitive" } } }),
    );
  });

  /**
   * L'opérateur qui efface un compte jamais confirmé : l'adresse n'a jamais été prouvée. Ni les
   * invitations qui lui sont adressées — celles du vrai propriétaire —, ni un e-mail à une boîte qui
   * n'est peut-être pas celle de l'inscrit.
   */
  it("efface un compte jamais confirmé sans ses invitations adressées, ni e-mail", async () => {
    const { service, tx, mailer, logger } = serviceWith({ user: STALE });
    await service.erase("u");
    expect(tx.user.deleteMany).toHaveBeenCalledWith({ where: { id: "u" } });
    for (const [args] of tx.invitation.findMany.mock.calls) {
      expect(args.where).not.toHaveProperty("email");
    }
    expect(mailer.send).not.toHaveBeenCalled();
    expect(logger.info).toHaveBeenCalledWith({ userId: "u" }, "account.erased");
  });
});
