import type { EnvSchema } from "@cmv/shared";
import { InvitationRole, Locale } from "@cmv/shared";
import type { ConfigService } from "@nestjs/config";
import { describe, expect, it, vi } from "vitest";
import { InvitationMailer } from "./invitation.mailer";
import { mailCatalog } from "./mail.catalog";
import type { MailDispatcher } from "./mail.dispatcher";
import type { MailMessage } from "./mail.service";

function mailerWith(webUrl?: string) {
  const send = vi.fn<(message: MailMessage) => void>();
  const config = { get: () => webUrl } as unknown as ConfigService<EnvSchema, true>;
  return {
    mailer: new InvitationMailer({ dispatch: send } as unknown as MailDispatcher, config),
    send,
  };
}

const PARAMS = { to: "invite@example.com", coachName: "Marc Keller", locale: Locale.FR };
const PRIVACY_URL = "https://app.cimavia.fr/legal/fr/privacy";

describe("InvitationMailer", () => {
  /**
   * Le lien pointe sur la route d'inscription du web, barre finale de `WEB_URL` retirée : un
   * `https://app.cimavia.fr//register` passe chez certains serveurs et pas chez d'autres.
   */
  it("envoie le gabarit français, avec le lien d'inscription tiré de WEB_URL", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr/");

    mailer.send({ ...PARAMS, expiresInDays: 7 });

    expect(send).toHaveBeenCalledExactlyOnceWith({
      to: "invite@example.com",
      ...mailCatalog(Locale.FR).invitation({
        coachName: "Marc Keller",
        expiresInDays: 7,
        registerUrl: "https://app.cimavia.fr/register",
        privacyUrl: PRIVACY_URL,
      }),
    });
  });

  /**
   * L'adresse vient du Coach, pas de la personne : RGPD art. 14 veut qu'elle soit informée dès ce
   * premier message (#943). Le lien vit dans les DEUX corps — un client qui refuse le HTML ne lit
   * que le texte —, en français comme l'e-mail, et sans la barre finale de `WEB_URL`.
   */
  it("renvoie à la politique de confidentialité, dans le texte comme dans le html", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr/");

    mailer.send({ ...PARAMS, expiresInDays: 7 });

    const message = send.mock.calls[0]?.[0];
    expect(message?.text).toContain(`Politique de confidentialité : ${PRIVACY_URL}`);
    expect(message?.html).toContain(`<a href="${PRIVACY_URL}">${PRIVACY_URL}</a>`);
  });

  // Sans WEB_URL, le message part quand même : la consigne EST le contenu, le lien un raccourci.
  it("envoie la consigne sans lien quand WEB_URL n'est pas configurée", () => {
    const { mailer, send } = mailerWith(undefined);

    mailer.send({ ...PARAMS, coachName: null, expiresInDays: 3 });

    const message = send.mock.calls[0]?.[0];
    expect(message).toEqual({
      to: "invite@example.com",
      ...mailCatalog(Locale.FR).invitation({
        coachName: null,
        expiresInDays: 3,
        registerUrl: null,
        privacyUrl: null,
      }),
    });
    expect(message?.html).not.toContain("<a href");
  });

  // L'invitation d'une entreprise (#601) : même transport, même lien, son propre gabarit.
  it("envoie l'invitation d'une entreprise avec le même lien d'inscription", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr");

    mailer.sendOrganizationInvitation({
      to: "julie@example.com",
      role: InvitationRole.ATHLETE,
      organizationName: "Fontainebleau Escalade",
      locale: Locale.FR,
      expiresInDays: 7,
    });

    expect(send).toHaveBeenCalledExactlyOnceWith({
      to: "julie@example.com",
      ...mailCatalog(Locale.FR).organizationInvitation({
        role: InvitationRole.ATHLETE,
        organizationName: "Fontainebleau Escalade",
        expiresInDays: 7,
        registerUrl: "https://app.cimavia.fr/register",
        privacyUrl: PRIVACY_URL,
      }),
    });
    const message = send.mock.calls[0]?.[0];
    expect(message?.text).toContain(`Politique de confidentialité : ${PRIVACY_URL}`);
    expect(message?.html).toContain(`<a href="${PRIVACY_URL}">${PRIVACY_URL}</a>`);
  });

  // La langue de l'inviteur (#951) vaut pour tout l'e-mail, politique liée comprise.
  it("écrit en anglais pour un inviteur anglophone, Coach ou entreprise", () => {
    const { mailer, send } = mailerWith("https://app.cimavia.fr");
    const links = {
      expiresInDays: 7,
      registerUrl: "https://app.cimavia.fr/register",
      privacyUrl: "https://app.cimavia.fr/legal/en/privacy",
    };

    mailer.send({ ...PARAMS, locale: Locale.EN, expiresInDays: 7 });
    mailer.sendOrganizationInvitation({
      to: "julie@example.com",
      role: InvitationRole.COACH,
      organizationName: "Peak Climbing",
      locale: Locale.EN,
      expiresInDays: 7,
    });

    expect(send.mock.calls.map(([message]) => message)).toEqual([
      {
        to: "invite@example.com",
        ...mailCatalog(Locale.EN).invitation({ coachName: "Marc Keller", ...links }),
      },
      {
        to: "julie@example.com",
        ...mailCatalog(Locale.EN).organizationInvitation({
          role: InvitationRole.COACH,
          organizationName: "Peak Climbing",
          ...links,
        }),
      },
    ]);
  });
});
