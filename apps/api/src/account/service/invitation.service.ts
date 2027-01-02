import {
  type CoachAthleteDto,
  CoachAthleteStatus,
  type CreateInvitationInput,
  type InvitationDto,
  InvitationRole,
  InvitationStatus,
  normalizeEmail,
  type PendingInvitationDto,
  required,
} from "@cmv/shared";
import { ConflictException, Inject, Injectable } from "@nestjs/common";
import type { CoachAthlete, Invitation, Prisma } from "@prisma/client";
import { InvitationMailer } from "../../infra/mail/invitation.mailer";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { isUniqueViolation } from "../../infra/prisma/prisma-error";
import { NotificationService } from "../../notification/notification.service";
import { refusal } from "../../problem/refusal";
import type { TenantPrisma } from "../../tenancy/tenancy.extension";
import { TENANT_PRISMA } from "../../tenancy/tenancy.module";
import { withNames } from "../coach-athlete.mapper";
import {
  assertActionable,
  INVITATION_TTL_DAYS,
  invitationExpiry,
  pendingFor,
  removeDeclined,
  revokePending,
} from "../invitation.lifecycle";
import { issuerOf, toInvitationDto, toPendingInvitationDto } from "../invitation.mapper";
import { CoachGraphService } from "./coach-graph.service";
import { OrganizationLinkService } from "./organization-link.service";
import { type Identity, UserDirectoryService } from "./user-directory.service";

const ALREADY_FOLLOWED = refusal("relation.alreadyFollowed");

/**
 * Le Coach d'une invitation créée par CE service : la route `POST /invitations` est gardée
 * `coach`, et le tenancy layer y injecte `coachId`. Son absence serait une incohérence.
 */
function issuingCoach(invitation: Pick<Invitation, "id" | "coachId">): string {
  return required(
    invitation.coachId,
    `[account] invitation de Coach sans Coach : ${invitation.id}`,
  );
}

@Injectable()
export class InvitationService {
  constructor(
    // Client scopé (coach) : coachId injecté automatiquement.
    @Inject(TENANT_PRISMA) private readonly db: TenantPrisma,
    // Client de base (non scopé) : redemption = flux d'onboarding cross-tenant.
    private readonly prisma: PrismaService,
    private readonly users: UserDirectoryService,
    private readonly notifications: NotificationService,
    private readonly mailer: InvitationMailer,
    private readonly graph: CoachGraphService,
    private readonly organizationLinks: OrganizationLinkService,
  ) {}

  // Coach : invite une adresse, pour sept jours. coachId injecté par le tenancy layer.
  async create(input: CreateInvitationInput): Promise<InvitationDto> {
    const invitation = await this.db.invitation.create({
      // coachId injecté par le tenancy layer (extension Prisma) — d'où le cast.
      data: {
        // Normalisée dès l'entrée : c'est cette colonne qu'on compare à l'adresse d'une session.
        email: normalizeEmail(input.email),
        expiresAt: invitationExpiry(),
      } satisfies Omit<
        Prisma.InvitationUncheckedCreateInput,
        "coachId"
      > as Prisma.InvitationUncheckedCreateInput,
    });
    await this.announce(invitation);
    return toInvitationDto(invitation);
  }

  /**
   * Prévenir l'invité — par le canal qu'il a (#146).
   *
   * Deux issues, et l'important est ce qu'elles ont en commun : **la réponse HTTP est identique**.
   * Le coach reçoit son invitation dans les deux cas — sinon la route dirait qui est inscrit chez
   * nous. (Une troisième, l'invitation générique qui ne prévenait personne, a disparu en #390.)
   *
   * - **Adresse rattachée à un compte athlète** : notification (centre + push). Il a une
   *   application où lire, l'e-mail n'ajouterait rien qu'il n'y verra pas.
   * - **Tout le reste** — pas de compte, ou un compte qui ne porte pas la capacité athlète :
   *   e-mail. C'est le cas le PLUS COURANT, celui du nouvel athlète qu'on invite, et c'est
   *   exactement lui qui ne recevait rien jusqu'ici.
   *
   * Aucune des deux branches ne fait échouer la création : les deux appelés absorbent leurs
   * pannes, comme le veut la règle 2 de `NotificationService`. Et aucune ne la fait attendre un
   * envoi : push et e-mail partent après la réponse (#350, #924) — sa durée, sinon, dirait ce que
   * son corps tait.
   */
  private async announce(invitation: Invitation) {
    const coachId = issuingCoach(invitation);
    // Résolu une fois pour les deux canaux : c'est la même question — qui invite ? Le coach est
    // l'acteur courant : son nom introuvable serait une donnée incohérente, pas un e-mail anonyme.
    const coach = required(
      await this.users.inviterById(coachId),
      `[account] coach introuvable pour l'invitation ${invitation.id}`,
    );

    const athleteId = await this.users.athleteIdByEmail(invitation.email);
    if (athleteId != null) {
      await this.notifications.notifyInvitationReceived({
        athleteId,
        inviterId: coachId,
        invitationId: invitation.id,
      });
      return;
    }

    this.mailer.send({
      to: invitation.email,
      coachName: coach.name,
      locale: coach.locale,
      // L'e-mail part à la création : la durée annoncée est exactement celle qui reste.
      expiresInDays: INVITATION_TTL_DAYS,
    });
  }

  /**
   * Coach : liste ses invitations (scopé coachId), sauf celles qu'il a retirées (#524). Retirer est
   * SON geste : il n'a rien à y apprendre, et la ligne n'a plus d'action à lui offrir.
   */
  async listMine(): Promise<InvitationDto[]> {
    const invitations = await this.db.invitation.findMany({
      where: { status: { not: InvitationStatus.REVOKED } },
      orderBy: { createdAt: "desc" },
    });
    return invitations.map(toInvitationDto);
  }

  /**
   * Coach : efface une invitation REFUSÉE (#146), le seul état qui s'efface — voir
   * `removeDeclined`. Client TENANT : `Invitation` est scopée `coachId` pour la capacité coach, et
   * l'invitation d'un autre émetteur rend donc **404** et non 403.
   */
  async remove(id: string): Promise<void> {
    await removeDeclined(this.db.invitation, id);
  }

  /**
   * Coach : retire une invitation EN ATTENTE (#524) — partie à la mauvaise adresse, ou devenue sans
   * objet. Client TENANT comme `remove` ; la transition elle-même est décrite par `revokePending`.
   */
  async revoke(id: string): Promise<void> {
    await revokePending(this.db.invitation, id);
  }

  /**
   * Athlète : les invitations qui l'ATTENDENT (#146) — depuis #390, le seul chemin par lequel une
   * invitation lui parvient : il n'y a plus de code à saisir.
   *
   * Quatre filtres, et chacun retire quelque chose de différent :
   * - **l'adresse de la SESSION**, jamais un paramètre. Un `?email=` transformerait cette route en
   *   annuaire : qui a été invité, et par quel coach.
   * - **`PENDING`**, ce qui écarte aussi ce qu'on a déjà refusé — un refus vide la liste, sinon il
   *   ne servirait à rien.
   * - **non expirée**, l'expiration n'étant pas un statut mais une date : une invitation périmée
   *   serait proposée puis refusée à l'acceptation ;
   * - **le rôle athlète** (#601) : l'invitation d'une entreprise à devenir Coach ne s'accepte pas
   *   d'ici, et ne doit pas y apparaître.
   *
   * Celle d'une entreprise à devenir son athlète (#602), si : elle nomme alors les Coachs qui le
   * suivront — lui excepté, s'il en est un.
   *
   * Client de BASE, comme `accept` : `Invitation` n'a pas de scope athlète dans `TENANT_SCOPES`,
   * et le client tenant lèverait (fail closed) plutôt que de rendre une liste vide.
   */
  async listForMe(athlete: { id: string; email: string }): Promise<PendingInvitationDto[]> {
    const invitations = await this.prisma.invitation.findMany({
      where: pendingFor(athlete.email, InvitationRole.ATHLETE),
      orderBy: { createdAt: "desc" },
    });
    if (invitations.length === 0) return [];

    const issuerIds = invitations.map((invitation) => {
      const issuer = issuerOf(invitation);
      return issuer.kind === "coach" ? issuer.coachId : issuer.organizationId;
    });
    const coaches = await this.prisma.organizationCoach.findMany({
      where: { organizationId: { in: issuerIds }, coachId: { not: athlete.id } },
      orderBy: { createdAt: "asc" },
      select: { organizationId: true, coachId: true },
    });
    const identities = await this.users.identitiesByIds([
      ...issuerIds,
      ...coaches.map((coach) => coach.coachId),
    ]);

    const coachesByOrganization = new Map<string, Identity[]>();
    for (const coach of coaches) {
      const identity = required(
        identities.get(coach.coachId),
        `[account] coach introuvable pour l'entreprise ${coach.organizationId}`,
      );
      coachesByOrganization.set(coach.organizationId, [
        ...(coachesByOrganization.get(coach.organizationId) ?? []),
        identity,
      ]);
    }
    return invitations.map((invitation) =>
      toPendingInvitationDto(invitation, identities, coachesByOrganization),
    );
  }

  /**
   * L'invitation que désigne `id`, si CET athlète peut encore l'accepter ou la refuser — voir
   * `assertActionable`. Client de BASE : l'athlète n'est pas l'acteur du scope de `Invitation`.
   */
  // `db` : la transaction qui la relit, quand elle tient déjà une connexion et un verrou —
  // repasser par le pool attendrait une seconde connexion sous ce verrou.
  private async findActionable(
    athlete: { email: string },
    id: string,
    db: Pick<Prisma.TransactionClient, "invitation"> = this.prisma,
  ) {
    const found = await db.invitation.findUnique({ where: { id } });
    const invitation = assertActionable(found, {
      email: athlete.email,
      role: InvitationRole.ATHLETE,
      revoked:
        found?.organizationId == null
          ? refusal("invitation.revokedByCoach")
          : refusal("invitation.revokedByCompany"),
    });
    return { ...invitation, issuer: issuerOf(invitation) };
  }

  /**
   * Athlète : refuse une invitation (#146). Une transition à part entière, d'où sa propre route —
   * la règle « un seul chemin vers une transition » (#105) n'interdit pas deux transitions
   * distinctes.
   *
   * Un athlète DÉJÀ LIÉ peut refuser, et c'est même le cas utile : cela vide la liste d'attente du
   * coach, qui saurait enfin que son invitation n'aboutira pas.
   *
   * Le refus d'une invitation d'entreprise (#602) ne notifie personne : le compte Entreprise n'en
   * reçoit pas en v1, il le lit dans sa liste — comme le refus d'un Coach (#601).
   */
  async decline(athlete: { id: string; email: string }, id: string): Promise<void> {
    const invitation = await this.findActionable(athlete, id);

    await this.prisma.invitation.update({
      where: { id: invitation.id },
      data: { status: InvitationStatus.DECLINED },
    });
    if (invitation.issuer.kind === "organization") return;
    // APRÈS l'écriture, comme partout : une notification est un effet de bord, et l'action métier
    // a déjà réussi quand elle part.
    await this.notifications.notifyInvitationDeclined({
      coachId: invitation.issuer.coachId,
      athleteId: athlete.id,
      invitationId: invitation.id,
    });
  }

  /**
   * Athlète : rejoint qui l'a invité. Client de base (l'athlète n'est pas encore lié).
   *
   * Rend une LISTE depuis #602 : l'invitation d'une entreprise le lie à chacun de ses Coachs — et
   * à aucun si elle n'en a pas encore. Celle d'un Coach en rend un seul.
   *
   * L'invitation d'un Coach dont le lien est rompu (#909) le RÉACTIVE plutôt que d'en créer un
   * second (un lien par couple) : le suivi reprend, et avec lui l'écriture dans ses cycles. Une
   * invitation d'avant la rupture n'y arrive pas : la rupture l'a retirée (`endLink`). Celle
   * d'une entreprise, non — son rattachement saute les liens existants, rompus compris : quitter un
   * Coach ne s'annule pas parce qu'une entreprise invite.
   */
  async accept(athlete: { id: string; email: string }, id: string): Promise<CoachAthleteDto[]> {
    const invitation = await this.findActionable(athlete, id);
    if (invitation.issuer.kind === "organization") {
      return this.organizationLinks.athleteJoins(athlete, {
        id: invitation.id,
        organizationId: invitation.issuer.organizationId,
      });
    }

    const { coachId } = invitation.issuer;
    // Un lien par COUPLE (#599) : un athlète a 0..N coachs, mais un seul lien avec chacun.
    const existing = await this.prisma.coachAthlete.findUnique({
      where: { coachId_athleteId: { coachId, athleteId: athlete.id } },
    });
    if (existing != null && existing.status !== CoachAthleteStatus.ENDED) {
      throw new ConflictException(ALREADY_FOLLOWED);
    }
    // Accepter exige la capacité athlète : seul un compte qui CUMULE peut présenter la sienne
    // (#9/#10). Ce refus-là n'est pas une boucle, il a son propre message.
    if (coachId === athlete.id) {
      throw new ConflictException(refusal("invitation.ownCoach"));
    }
    await this.graph.assertNoCycle([coachId], [athlete.id]);

    const relation = await this.prisma.$transaction(async (tx) => {
      // Le lien d'abord, l'invitation ensuite : l'ordre de la rupture (`endLink`), qui verrouille
      // le lien puis retire les invitations en attente — l'ordre inverse s'interbloquerait avec
      // elle.
      const joined =
        existing == null
          ? await createLink(tx, coachId, athlete.id)
          : await reopenLink(tx, existing.id);
      // L'invitation se RÉSERVE sous condition qu'elle soit encore en attente : une rupture
      // concurrente l'a peut-être retirée, et une invitation d'avant la rupture ne la défait pas.
      const claimed = await tx.invitation.updateMany({
        where: { id: invitation.id, status: InvitationStatus.PENDING },
        data: { status: InvitationStatus.ACCEPTED, acceptedById: athlete.id },
      });
      if (claimed.count === 0) {
        // Le refus que mérite son état : retirée (410), déjà utilisée, expirée.
        await this.findActionable(athlete, invitation.id, tx);
        throw new ConflictException(refusal("invitation.alreadyUsed"));
      }
      return joined;
    });
    await this.notifications.notifyInvitationAccepted({
      coachId,
      athleteId: athlete.id,
      invitationId: invitation.id,
    });

    return withNames(this.users, [relation]);
  }
}

/**
 * Le premier lien du couple. Deux invitations du même Coach acceptées ensemble le créent chacune :
 * la seconde bute sur l'unicité du couple, et reçoit le refus d'un lien déjà actif plutôt qu'un 500.
 */
async function createLink(
  tx: Prisma.TransactionClient,
  coachId: string,
  athleteId: string,
): Promise<CoachAthlete> {
  try {
    return await tx.coachAthlete.create({
      data: { coachId, athleteId, status: CoachAthleteStatus.ACTIVE, joinedAt: new Date() },
    });
  } catch (error) {
    if (isUniqueViolation(error)) throw new ConflictException(ALREADY_FOLLOWED);
    throw error;
  }
}

/**
 * Le lien rompu, rendu ACTIF (#909) — et les cycles du couple rouverts, dans la même transaction
 * que la rupture les avait fermés. Il reprend comme un lien neuf : rejoint aujourd'hui, et DIRECT —
 * c'est le Coach qui l'a réinvité, plus l'entreprise dont il était peut-être né.
 *
 * Conditionné sur ENDED : une seconde acceptation concurrente ne trouve plus rien à rouvrir, et
 * reçoit le refus d'un lien déjà actif.
 */
async function reopenLink(tx: Prisma.TransactionClient, id: string): Promise<CoachAthlete> {
  const { count } = await tx.coachAthlete.updateMany({
    where: { id, status: CoachAthleteStatus.ENDED },
    data: {
      status: CoachAthleteStatus.ACTIVE,
      endedAt: null,
      joinedAt: new Date(),
      organizationId: null,
    },
  });
  if (count === 0) throw new ConflictException(ALREADY_FOLLOWED);
  const relation = await tx.coachAthlete.findUniqueOrThrow({ where: { id } });
  await tx.plan.updateMany({
    where: {
      coachId: relation.coachId,
      athleteId: relation.athleteId,
      followEndedAt: { not: null },
    },
    data: { followEndedAt: null },
  });
  return relation;
}
