import { Locale, RESET_PASSWORD_TOKEN_TTL_HOURS } from "@cmv/shared";
import { describe, expect, it, vi } from "vitest";
import { en } from "./locale/en";
import { fr } from "./locale/fr";
import type { MailDispatcher } from "./mail.dispatcher";
import type { MailMessage } from "./mail.service";
import { PasswordResetMailer } from "./password-reset.mailer";

const URL = "https://app.cimavia.fr/reset-password?token=abc&callbackURL=%2F";

// L'envoi lui-même, son échec et son détachement sont ceux de `MailDispatcher`, éprouvés par son
// propre test : le double se contente d'enregistrer le message confié.
function mailerWithSpy() {
  const send = vi.fn<(message: MailMessage) => void>();
  return { mailer: new PasswordResetMailer({ dispatch: send } as unknown as MailDispatcher), send };
}

describe("PasswordResetMailer", () => {
  it("compose le message dans la langue du compte", () => {
    const { mailer, send } = mailerWithSpy();
    mailer.send({ to: "coach@example.com", locale: Locale.EN, url: URL });

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ to: "coach@example.com", subject: en.resetPassword.subject }),
    );
  });

  // `User.locale` est un `String` en base, pas un enum Prisma : le service reçoit ce que la base
  // contient, y compris une valeur qu'aucune version du produit n'a jamais posée.
  it.each([[null], ["es"]])("replie sur le français pour la langue %p", (locale) => {
    const { mailer, send } = mailerWithSpy();
    mailer.send({ to: "coach@example.com", locale, url: URL });

    expect(send).toHaveBeenCalledWith(
      expect.objectContaining({ subject: fr.resetPassword.subject }),
    );
  });

  // La durée annoncée doit être celle que Better Auth applique vraiment — d'où la constante
  // partagée, lue des deux côtés plutôt que réécrite dans le texte.
  it("annonce la durée de validité réellement configurée", () => {
    const { mailer, send } = mailerWithSpy();
    mailer.send({ to: "coach@example.com", locale: Locale.FR, url: URL });

    const message = send.mock.calls[0]?.[0];
    expect(message?.text).toContain(fr.common.linkExpiry(RESET_PASSWORD_TOKEN_TTL_HOURS));
  });

  it("porte le lien dans les deux corps", () => {
    const { mailer, send } = mailerWithSpy();
    mailer.send({ to: "coach@example.com", locale: Locale.FR, url: URL });

    const message = send.mock.calls[0]?.[0];
    expect(message?.text).toContain(URL);
    expect(message?.html).toContain("token=abc&amp;callbackURL");
  });

  /**
   * Le contrat qui compte (#924) : rien à attendre. Better Auth ne reçoit pas de promesse de
   * l'envoi — sans quoi la demande pour une adresse inscrite paierait le SMTP, et sa durée,
   * différente de celle d'une adresse inconnue, révélerait l'existence du compte.
   */
  it("confie le message sans rien rendre à attendre", () => {
    const { mailer, send } = mailerWithSpy();
    expect(mailer.send({ to: "coach@example.com", locale: Locale.FR, url: URL })).toBeUndefined();
    expect(send).toHaveBeenCalledOnce();
  });
});
