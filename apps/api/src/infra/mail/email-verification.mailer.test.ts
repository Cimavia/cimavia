import type { EnvSchema } from "@cmv/shared";
import { EMAIL_VERIFICATION_TOKEN_TTL_HOURS, Locale } from "@cmv/shared";
import type { ConfigService } from "@nestjs/config";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  EmailVerificationMailer,
  EXISTING_ACCOUNT_NOTICE_INTERVAL_MS,
} from "./email-verification.mailer";
import { en } from "./locale/en";
import { fr } from "./locale/fr";
import { mailCatalog } from "./mail.catalog";
import type { MailDispatcher } from "./mail.dispatcher";
import type { MailMessage } from "./mail.service";

// Le lien tel que Better Auth le construit, `callbackURL` par défaut compris : une page de l'API.
const BETTER_AUTH_URL =
  "https://api.cimavia.fr/api/auth/verify-email?token=abc.def&callbackURL=%2F";

// Comme pour `PasswordResetMailer` : envoi, échec et détachement sont ceux de `MailDispatcher`.
function mailerWith(webUrl?: string) {
  const send = vi.fn<(message: MailMessage, onSettled?: (sent: boolean) => void) => void>();
  const config = { get: () => webUrl } as unknown as ConfigService<EnvSchema, true>;
  const dispatcher = { dispatch: send } as unknown as MailDispatcher;
  return { mailer: new EmailVerificationMailer(dispatcher, config), send };
}

describe("EmailVerificationMailer — lien de vérification", () => {
  /**
   * Le jeton reste intact, seule la page d'arrivée change : celle que l'API désigne, pas celle
   * qu'un client a envoyée. Barre finale de `WEB_URL` retirée, comme pour l'invitation.
   */
  it("ramène le lien sur la page web de vérification, jeton intact", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr/");

    mailer.sendVerification({
      to: "lea@example.com",
      locale: Locale.FR,
      url: BETTER_AUTH_URL,
    });

    const link = new URL(
      "https://api.cimavia.fr/api/auth/verify-email?token=abc.def&callbackURL=https%3A%2F%2Fapp.cimavia.fr%2Fverify-email",
    ).toString();
    expect(send).toHaveBeenCalledExactlyOnceWith({
      to: "lea@example.com",
      ...mailCatalog(Locale.FR).verifyEmail({
        url: link,
        expiresInHours: EMAIL_VERIFICATION_TOKEN_TTL_HOURS,
      }),
    });
  });

  // Sans WEB_URL, le lien vérifie quand même l'adresse : seule la page d'arrivée manque.
  it("garde le lien de Better Auth quand WEB_URL n'est pas configurée", () => {
    const { mailer, send } = mailerWith(undefined);

    mailer.sendVerification({ to: "lea@example.com", locale: null, url: BETTER_AUTH_URL });

    const message = send.mock.calls[0]?.[0];
    expect(message?.subject).toBe(fr.verifyEmail.subject);
    expect(message?.text).toContain(BETTER_AUTH_URL);
  });

  it("écrit dans la langue du compte et annonce la durée réellement configurée", () => {
    const { mailer, send } = mailerWith(undefined);

    mailer.sendVerification({
      to: "lea@example.com",
      locale: Locale.EN,
      url: BETTER_AUTH_URL,
    });

    const message = send.mock.calls[0]?.[0];
    expect(message?.subject).toBe(en.verifyEmail.subject);
    expect(message?.text).toContain(en.common.linkExpiry(EMAIL_VERIFICATION_TOKEN_TTL_HOURS));
  });

  // Le contrat qui compte (#924) : rien à attendre, ni pour l'inscription ni pour le renvoi.
  it("confie le message sans rien rendre à attendre", () => {
    const { mailer, send } = mailerWith(undefined);
    expect(
      mailer.sendVerification({ to: "lea@example.com", locale: null, url: BETTER_AUTH_URL }),
    ).toBeUndefined();
    expect(send).toHaveBeenCalledOnce();
  });
});

describe("EmailVerificationMailer — adresse déjà inscrite", () => {
  it("prévient le propriétaire, avec le lien de connexion tiré de WEB_URL", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr");

    mailer.sendExistingAccount({
      to: "lea@example.com",
      locale: Locale.FR,
      verified: true,
    });

    expect(send).toHaveBeenCalledExactlyOnceWith(
      {
        to: "lea@example.com",
        ...mailCatalog(Locale.FR).existingAccount({ loginUrl: "https://app.cimavia.fr/login" }),
      },
      expect.any(Function),
    );
  });

  it("envoie la consigne sans lien quand WEB_URL n'est pas configurée", () => {
    const { mailer, send } = mailerWith(undefined);

    mailer.sendExistingAccount({
      to: "lea@example.com",
      locale: Locale.EN,
      verified: true,
    });

    const message = send.mock.calls[0]?.[0];
    expect(message?.subject).toBe(en.existingAccount.subject);
    expect(message?.text).toContain(en.existingAccount.hint);
    expect(message?.html).not.toContain("<a ");
  });

  /**
   * Compte jamais confirmé : son mot de passe vient d'être effacé, « connecte-toi » serait faux.
   * Le propriétaire est mené au choix d'un mot de passe, qui confirmera l'adresse.
   */
  it("mène au choix d'un mot de passe quand le compte n'a jamais été confirmé", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr/");

    mailer.sendExistingAccount({ to: "lea@example.com", locale: Locale.FR, verified: false });

    expect(send).toHaveBeenCalledExactlyOnceWith(
      {
        to: "lea@example.com",
        ...mailCatalog(Locale.FR).pendingAccount({
          forgotPasswordUrl: "https://app.cimavia.fr/forgot-password",
        }),
      },
      expect.any(Function),
    );
  });
});

describe("EmailVerificationMailer — plafond des avis", () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const notice = (to: string) => ({ to, locale: Locale.FR, verified: true });

  /**
   * L'avis part sur une inscription anonyme : sans plafond par destinataire, rejouer le formulaire
   * remplirait la boîte de l'inscrit.
   */
  it("n'envoie qu'un avis par adresse dans l'heure, casse comprise", () => {
    vi.useFakeTimers();
    const { mailer, send } = mailerWith("https://app.cimavia.fr");

    mailer.sendExistingAccount(notice("lea@example.com"));
    mailer.sendExistingAccount(notice("Lea@Example.com"));
    mailer.sendExistingAccount(notice("tom@example.com"));

    expect(send.mock.calls.map(([message]) => message.to)).toEqual([
      "lea@example.com",
      "tom@example.com",
    ]);
  });

  it("renvoie l'avis une fois l'heure passée", () => {
    vi.useFakeTimers();
    const { mailer, send } = mailerWith("https://app.cimavia.fr");

    mailer.sendExistingAccount(notice("lea@example.com"));
    vi.advanceTimersByTime(EXISTING_ACCOUNT_NOTICE_INTERVAL_MS);
    mailer.sendExistingAccount(notice("lea@example.com"));

    expect(send).toHaveBeenCalledTimes(2);
  });

  /**
   * Un avis qui n'est pas parti rend son créneau : sans quoi un SMTP en panne au moment de la
   * première tentative laisserait le propriétaire sans nouvelles pour l'heure entière.
   */
  it("rend le créneau d'un avis qui n'est pas parti", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr");

    mailer.sendExistingAccount(notice("lea@example.com"));
    send.mock.calls[0]?.[1]?.(false);
    mailer.sendExistingAccount(notice("Lea@Example.com"));

    expect(send).toHaveBeenCalledTimes(2);
  });

  it("garde le créneau d'un avis parti", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr");

    mailer.sendExistingAccount(notice("lea@example.com"));
    send.mock.calls[0]?.[1]?.(true);
    mailer.sendExistingAccount(notice("lea@example.com"));

    expect(send).toHaveBeenCalledOnce();
  });
});
