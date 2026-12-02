import { InvitationRole, Role } from "@cmv/shared";
import request from "supertest";
import { afterEach, beforeAll, beforeEach, describe, expect, it } from "vitest";
import { fr } from "../../src/infra/mail/locale/fr";
import { type Agent, PASSWORD, signUp, signUpUnverified, signUpWith } from "../support/actors";
import { baseURL, holdMails, sentMails } from "../support/app";
import { takeVerificationToken } from "../support/verification";

/**
 * Aucune route n'attend l'e-mail qu'elle envoie selon qu'un compte existe (#924).
 *
 * La réponse est la même pour une adresse inscrite et une inconnue ; sa DURÉE ne l'était pas : la
 * route attendait l'aller-retour SMTP du seul côté où l'e-mail part, des centaines de millisecondes
 * mesurables depuis l'extérieur. Mesurer l'écart serait fragile ; on prouve plus fort — un serveur
 * SMTP qui ne répond pas (`holdMails`) n'empêche aucune de ces routes de répondre.
 *
 * Sur l'ancien code, chaque requête restait pendue jusqu'à son délai.
 */

/** Bien en deçà du délai d'un cas : une route qui attendrait l'envoi échoue ici, nommément. */
const ANSWER_WITHIN_MS = 2_000;

describe("Les e-mails selon l'existence d'un compte ne retardent pas la réponse (#924)", () => {
  let release: () => Promise<void> = () => Promise.resolve();
  let coach: Agent;
  let company: Agent;

  beforeAll(async () => {
    await signUp("timing-reset@cmv.test", Role.ATHLETE);
    await signUp("timing-pris@cmv.test", Role.ATHLETE);
    await signUpUnverified("timing-attente@cmv.test");
    coach = await signUp("timing-coach@cmv.test", Role.COACH);
    company = await signUpWith("timing-entreprise@cmv.test", {
      isCoach: false,
      isAthlete: false,
      isCompany: true,
    });
  });

  beforeEach(() => {
    sentMails.length = 0;
    release = holdMails();
  });

  // Libérer même quand un cas échoue : un envoi retenu bloquerait les domaines suivants.
  afterEach(() => release());

  const anonymous = () => request(baseURL);

  /** L'e-mail parti vers cette adresse, une fois le serveur libéré. */
  async function deliveredTo(email: string) {
    await release();
    return sentMails.filter((mail) => mail.to === email);
  }

  it("mot de passe oublié, pour un compte qui existe", async () => {
    const res = await anonymous()
      .post("/api/auth/request-password-reset")
      .timeout(ANSWER_WITHIN_MS)
      .send({ email: "timing-reset@cmv.test", redirectTo: "http://localhost:5173/reset-password" });

    expect(res.status).toBe(200);
    expect(await deliveredTo("timing-reset@cmv.test")).toEqual([
      expect.objectContaining({ subject: fr.resetPassword.subject }),
    ]);
  });

  it("inscription d'une adresse neuve", async () => {
    const res = await signUpUnverified("timing-neuf@cmv.test").timeout(ANSWER_WITHIN_MS);

    expect(res.status).toBe(200);
    expect(await deliveredTo("timing-neuf@cmv.test")).toEqual([
      expect.objectContaining({ subject: fr.verifyEmail.subject }),
    ]);
  });

  it("inscription sur une adresse déjà prise", async () => {
    const res = await signUpUnverified("timing-pris@cmv.test").timeout(ANSWER_WITHIN_MS);

    expect(res.status).toBe(200);
    expect(await deliveredTo("timing-pris@cmv.test")).toEqual([
      expect.objectContaining({ subject: fr.existingAccount.subject }),
    ]);
  });

  // La seule qui appelle l'envoi sans passer par le mécanisme d'arrière-plan de Better Auth.
  it("renvoi du lien de vérification", async () => {
    const res = await anonymous()
      .post("/api/auth/send-verification-email")
      .timeout(ANSWER_WITHIN_MS)
      .send({ email: "timing-attente@cmv.test" });

    expect(res.status).toBe(200);
    expect(await deliveredTo("timing-attente@cmv.test")).toHaveLength(1);
  });

  it("connexion refusée faute de vérification, qui renvoie le lien", async () => {
    const res = await anonymous()
      .post("/api/auth/sign-in/email")
      .timeout(ANSWER_WITHIN_MS)
      .send({ email: "timing-attente@cmv.test", password: PASSWORD });

    expect(res.status).toBe(403);
    await release();
    expect(takeVerificationToken(sentMails, "timing-attente@cmv.test")).not.toBe("");
  });

  it("invitation d'un Coach vers une adresse sans compte", async () => {
    const res = await coach
      .post("/invitations")
      .timeout(ANSWER_WITHIN_MS)
      .send({ email: "timing-invite@cmv.test" });

    expect(res.status).toBe(201);
    expect(await deliveredTo("timing-invite@cmv.test")).toHaveLength(1);
  });

  it("invitation d'une entreprise vers une adresse sans compte", async () => {
    const res = await company
      .post("/organization/invitations")
      .timeout(ANSWER_WITHIN_MS)
      .send({ email: "timing-recrue@cmv.test", role: InvitationRole.COACH });

    expect(res.status).toBe(201);
    expect(await deliveredTo("timing-recrue@cmv.test")).toHaveLength(1);
  });
});
