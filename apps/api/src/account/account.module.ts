import { Module } from "@nestjs/common";
import { MailModule } from "../infra/mail/mail.module";
import { StorageModule } from "../infra/storage/storage.module";
import { AthleteSheetController } from "./controller/athlete-sheet.controller";
import { AvatarController } from "./controller/avatar.controller";
import { CapabilityController } from "./controller/capability.controller";
import { InvitationController } from "./controller/invitation.controller";
import { RelationController } from "./controller/relation.controller";
import { AthleteSheetService } from "./service/athlete-sheet.service";
import { AvatarService } from "./service/avatar.service";
import { CapabilityService } from "./service/capability.service";
import { CoachGraphService } from "./service/coach-graph.service";
import { CounterpartService } from "./service/counterpart.service";
import { InvitationService } from "./service/invitation.service";
import { OrganizationLinkService } from "./service/organization-link.service";
import { RelationService } from "./service/relation.service";
import { RelationEndService } from "./service/relation-end.service";
import { UserDirectoryService } from "./service/user-directory.service";

// Comptes, rôles, relation coach↔athlète et fiche athlète (cf. architecture-choice §2).
@Module({
  // MailModule : le second canal d'une invitation nominative (#146), pour une adresse qui n'a pas
  // encore de compte. Importé et non global — l'envoi d'e-mails n'a pas à être visible partout.
  // StorageModule : la photo de profil (#118), envoyée, signée et purgée comme tout média.
  imports: [MailModule, StorageModule],
  controllers: [
    InvitationController,
    RelationController,
    AthleteSheetController,
    CapabilityController,
    AvatarController,
  ],
  providers: [
    InvitationService,
    RelationService,
    RelationEndService,
    AthleteSheetService,
    CapabilityService,
    AvatarService,
    CounterpartService,
    UserDirectoryService,
    CoachGraphService,
    OrganizationLinkService,
  ],
  // Exporté pour la liste des débriefs (P4) : elle nomme l'athlète, et le nom ne vit que sur
  // `User` — table hors scope tenant, lue par ce seul service. Les liens d'une entreprise le sont
  // pour le Coach qui la rejoint (#602).
  exports: [UserDirectoryService, OrganizationLinkService],
})
export class AccountModule {}
