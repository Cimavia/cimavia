import { Module } from "@nestjs/common";
import { AccountErasedMailer } from "./account-erased.mailer";
import { EmailVerificationMailer } from "./email-verification.mailer";
import { InvitationMailer } from "./invitation.mailer";
import { MailDispatcher } from "./mail.dispatcher";
import { MailService } from "./mail.service";
import { NotificationMailer } from "./notification.mailer";
import { PasswordResetMailer } from "./password-reset.mailer";

// Infra transverse : envoi d'e-mails transactionnels (cf. architecture-choice §2 infra/).
// Même contrat que StorageModule — un fournisseur SMTP se remplace par des variables d'env.
@Module({
  providers: [
    MailService,
    MailDispatcher,
    AccountErasedMailer,
    PasswordResetMailer,
    EmailVerificationMailer,
    NotificationMailer,
    InvitationMailer,
  ],
  exports: [
    MailService,
    MailDispatcher,
    AccountErasedMailer,
    PasswordResetMailer,
    EmailVerificationMailer,
    NotificationMailer,
    InvitationMailer,
  ],
})
export class MailModule {}
