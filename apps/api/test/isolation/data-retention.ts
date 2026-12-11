import { Role } from "@cmv/shared";
import { InvitationStatus } from "@prisma/client";
import request from "supertest";
import { beforeAll, describe, expect, it, vi } from "vitest";
import { PrismaService } from "../../src/infra/prisma/prisma.service";
import { idOf, required, signUp, signUpUnverified } from "../support/actors";
import { app, baseURL } from "../support/app";

/**
 * La purge des données périmées (#944), au passage du tick. Le temps ne se simule pas : les lignes
 * sont posées ou antidatées en base, à un jour de part et d'autre de chaque seuil. Comptes préfixés
 * `purge-`. Le tick balaie toute la base : chaque affirmation ne porte que sur ces lignes-là.
 */
describe("Purge des données périmées au passage du tick", () => {
  const prisma = () => app.get(PrismaService);
  const DAY_MS = 86_400_000;
  const daysAgo = (days: number) => new Date(Date.now() - days * DAY_MS);

  const invitations: Record<string, string> = {};
  const accounts: Record<string, string> = {};
  const sessions = { expired: "", live: "" };
  let invitationNoticeId: string;
  let result: Record<string, number>;
  let athleteId: string;

  /** Un compte inscrit sans ouvrir son lien, antidaté de `days` jours. */
  async function unverifiedSince(email: string, days: number): Promise<string> {
    expect((await signUpUnverified(email)).status).toBe(200);
    const { id } = await prisma().user.update({
      where: { email },
      data: { createdAt: daysAgo(days), updatedAt: daysAgo(days) },
    });
    return id;
  }

  /**
   * La datation part après la réponse (`touchUnverified`, détachée) : le tick ne doit passer
   * qu'une fois le compte redaté, sans quoi le test jugerait l'ordre d'arrivée et pas la règle.
   */
  async function redated(email: string): Promise<void> {
    await vi.waitFor(async () => {
      const { updatedAt } = await prisma().user.findUniqueOrThrow({ where: { email } });
      expect(updatedAt.getTime()).toBeGreaterThan(daysAgo(1).getTime());
    });
  }

  beforeAll(async () => {
    const coach = await signUp("purge-coach@cmv.test", Role.COACH);
    const coachId = await idOf(coach);
    const athlete = await signUp("purge-athlete@cmv.test", Role.ATHLETE);
    athleteId = await idOf(athlete);

    const rows = {
      pendingOld: { status: InvitationStatus.PENDING, expiresAt: daysAgo(31) },
      declinedOld: { status: InvitationStatus.DECLINED, expiresAt: daysAgo(31) },
      revokedOld: { status: InvitationStatus.REVOKED, expiresAt: daysAgo(31) },
      acceptedOld: { status: InvitationStatus.ACCEPTED, expiresAt: daysAgo(31) },
      pendingRecent: { status: InvitationStatus.PENDING, expiresAt: daysAgo(29) },
    };
    for (const [key, data] of Object.entries(rows)) {
      const row = await prisma().invitation.create({
        data: { email: `purge-${key}@cmv.test`, coachId, ...data },
      });
      invitations[key] = row.id;
    }
    const notice = await prisma().notification.create({
      data: {
        recipientId: coachId,
        type: "INVITATION_DECLINED",
        entityType: "INVITATION",
        entityId: required(invitations.declinedOld, "invitation refusée"),
      },
    });
    invitationNoticeId = notice.id;

    sessions.expired = (
      await prisma().authSession.create({
        data: { userId: athleteId, token: "purge-expired", expiresAt: daysAgo(1) },
      })
    ).id;
    sessions.live = (
      await prisma().authSession.create({
        data: { userId: athleteId, token: "purge-live", expiresAt: daysAgo(-1) },
      })
    ).id;

    accounts.old = await unverifiedSince("purge-unverified-old@cmv.test", 8);
    accounts.recent = await unverifiedSince("purge-unverified-recent@cmv.test", 6);
    // Pris il y a 8 jours, puis le propriétaire tente de s'inscrire : l'avis l'envoie vers « mot
    // de passe oublié », et il lui faut le temps de le suivre.
    accounts.claimed = await unverifiedSince("purge-unverified-claimed@cmv.test", 8);
    expect((await signUpUnverified("purge-unverified-claimed@cmv.test")).status).toBe(200);
    await redated("purge-unverified-claimed@cmv.test");
    // Inscrit il y a 8 jours, il redemande la veille du seuil le lien de confirmation, ou celui de
    // « mot de passe oublié » : chaque lien doit encore mener à un compte quand il l'ouvre.
    accounts.resent = await unverifiedSince("purge-unverified-resent@cmv.test", 8);
    const resent = await request(baseURL)
      .post("/api/auth/send-verification-email")
      .send({ email: "purge-unverified-resent@cmv.test" });
    expect(resent.status).toBe(200);
    await redated("purge-unverified-resent@cmv.test");
    accounts.reset = await unverifiedSince("purge-unverified-reset@cmv.test", 8);
    const reset = await request(baseURL).post("/api/auth/request-password-reset").send({
      email: "purge-unverified-reset@cmv.test",
      redirectTo: "http://localhost:5173/reset-password",
    });
    expect(reset.status).toBe(200);
    await redated("purge-unverified-reset@cmv.test");
    const verified = await signUp("purge-verified-old@cmv.test", Role.ATHLETE);
    accounts.verified = await idOf(verified);
    await prisma().user.update({
      where: { id: accounts.verified },
      data: { createdAt: daysAgo(8), updatedAt: daysAgo(8) },
    });

    const res = await request(baseURL)
      .post("/internal/reminders/tick")
      .set("x-cimavia-tick-secret", "e2e-tick-secret-not-for-production");
    expect(res.status).toBe(200);
    result = res.body;
  });

  const invitationExists = async (key: string) =>
    (await prisma().invitation.count({ where: { id: required(invitations[key], key) } })) === 1;
  const userExists = async (key: string) =>
    (await prisma().user.count({ where: { id: required(accounts[key], key) } })) === 1;

  it("purge une invitation sans suite expirée depuis 31 jours, refusée et retirée comprises", async () => {
    expect(await invitationExists("pendingOld")).toBe(false);
    expect(await invitationExists("declinedOld")).toBe(false);
    expect(await invitationExists("revokedOld")).toBe(false);
    expect(result.purgedInvitations).toBeGreaterThanOrEqual(3);
  });

  it("emporte la notification qui désignait une invitation purgée", async () => {
    expect(await prisma().notification.count({ where: { id: invitationNoticeId } })).toBe(0);
  });

  it("garde une invitation expirée depuis 29 jours, et une acceptée quel que soit son âge", async () => {
    expect(await invitationExists("pendingRecent")).toBe(true);
    expect(await invitationExists("acceptedOld")).toBe(true);
  });

  it("purge une session expirée hier, garde celle qui expire demain", async () => {
    expect(await prisma().authSession.count({ where: { id: sessions.expired } })).toBe(0);
    expect(await prisma().authSession.count({ where: { id: sessions.live } })).toBe(1);
    expect(result.purgedSessions).toBeGreaterThanOrEqual(1);
  });

  it("efface un compte non confirmé depuis 8 jours, garde celui de 6 jours", async () => {
    expect(await userExists("old")).toBe(false);
    expect(await userExists("recent")).toBe(true);
    expect(result.purgedAccounts).toBeGreaterThanOrEqual(1);
  });

  it("compte les 7 jours depuis la dernière inscription sur l'adresse, pas depuis la première", async () => {
    expect(await userExists("claimed")).toBe(true);
  });

  it("compte aussi depuis le dernier lien envoyé à l'adresse, confirmation ou réinitialisation", async () => {
    expect(await userExists("resent")).toBe(true);
    expect(await userExists("reset")).toBe(true);
  });

  it("garde un compte confirmé, même inscrit depuis 8 jours", async () => {
    expect(await userExists("verified")).toBe(true);
  });
});
