import type { EnvSchema, InvitationRole } from "@cmv/shared";
import { Injectable } from "@nestjs/common";
import { ConfigService } from "@nestjs/config";
import { mailCatalog } from "./mail.catalog";
import { MailDispatcher } from "./mail.dispatcher";
import { webPage } from "./web-page";

/**
 * L'e-mail d'invitation (#146) — le second canal d'une invitation nominative, et le seul qui
 * atteigne une adresse **sans compte**.
 *
 * C'est le cas le plus courant : on invite quelqu'un précisément parce qu'il n'est pas encore là.
 * Le centre de notifications ne peut rien pour lui, le push non plus — il n'a ni compte ni
 * application. Sans ce canal, saisir une adresse restait un geste sans effet, ce que #146 existe
 * pour corriger.
 *
 * **Il n'est pas soumis à l'opt-in** des notifications par e-mail (#65), et ce n'est pas un
 * oubli : cet opt-in est un réglage de compte, et le destinataire n'en a pas. Les trois types
 * `INVITATION_*` restent d'ailleurs hors de `EMAILABLE_NOTIFICATION_TYPES` — ils s'adressent, eux,
 * à des comptes existants.
 *
 * **La langue est le français**, faute de mieux : `mailStringsFor(null)` replie sur elle, et il n'y
 * a aucun `User.locale` à lire pour quelqu'un qui n'existe pas encore. C'est un écart assumé que
 * seule une invitation portant une langue pourrait fermer.
 *
 * Ne lève jamais, comme les deux autres mailers : `MailService.send` absorbe l'échec, et
 * l'appelant est la création d'invitation, qui a déjà réussi et commité.
 *
 * Et n'attend pas l'envoi (`MailDispatcher`, #924) : cet e-mail ne part que vers une adresse SANS
 * compte — un compte reçoit une notification à la place. L'attendre faisait répondre la création
 * plus lentement pour une adresse inconnue, et sa durée disait au Coach, ou à l'entreprise, qui est
 * inscrit chez nous.
 */
@Injectable()
export class InvitationMailer {
  private readonly registerUrl: string | null;

  constructor(
    private readonly mail: MailDispatcher,
    config: ConfigService<EnvSchema, true>,
  ) {
    // Sans `WEB_URL`, le lien disparaît et le message part quand même : la consigne — s'inscrire
    // avec CETTE adresse — est le contenu, le lien n'est qu'un raccourci.
    //
    // ⚠️ `apps/web/src/routes/register.tsx` — voir `webPage` (dette I-2).
    this.registerUrl = webPage(config, "/register");
  }

  send(params: { to: string; coachName: string | null; expiresInDays: number }): void {
    const template = mailCatalog(null).invitation({
      coachName: params.coachName,
      expiresInDays: params.expiresInDays,
      registerUrl: this.registerUrl,
    });
    this.mail.dispatch({ to: params.to, ...template });
  }

  /**
   * L'invitation d'une entreprise, vers une adresse sans compte : à rejoindre son équipe (#601), ou
   * ses athlètes (#602). Même lien d'inscription : c'est là que se coche la capacité du rôle, sans
   * quoi l'invitation resterait inacceptable.
   */
  sendOrganizationInvitation(params: {
    to: string;
    role: InvitationRole;
    organizationName: string;
    expiresInDays: number;
  }): void {
    const template = mailCatalog(null).organizationInvitation({
      role: params.role,
      organizationName: params.organizationName,
      expiresInDays: params.expiresInDays,
      registerUrl: this.registerUrl,
    });
    this.mail.dispatch({ to: params.to, ...template });
  }
}
