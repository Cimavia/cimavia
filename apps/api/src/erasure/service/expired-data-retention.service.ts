import { Injectable } from "@nestjs/common";
import { InvitationStatus, NotificationEntityType } from "@prisma/client";
import { InjectPinoLogger, type PinoLogger } from "nestjs-pino";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { chunked } from "../../infra/storage/object-citations";
import {
  daysBefore,
  EXPIRED_INVITATION_RETENTION_DAYS,
  UNVERIFIED_ACCOUNT_RETENTION_DAYS,
} from "../../util/retention.util";
import { AccountErasureService } from "./account-erasure.service";

/**
 * Comptes non confirmés effacés en un passage, au plus, et le temps qu'on y passe. Chacun est une
 * transaction d'effacement entière : une vague d'inscriptions jamais confirmées s'écoule sur
 * plusieurs ticks. Le budget tient le passage loin des 60 s qu'attend le cron (`--max-time` de
 * `reminder-tick.yml`), avec les 20 s de la file des objets (`OBJECT_PURGE_BUDGET_MS`).
 */
export const UNVERIFIED_PURGE_BATCH = 50;
export const UNVERIFIED_PURGE_BUDGET_MS = 15_000;

export type ExpiredDataPurge = {
  purgedInvitations: number;
  purgedSessions: number;
  purgedAccounts: number;
};

/**
 * La limitation de la conservation (#944, RGPD art. 5-1-e) : ce qui a cessé de servir s'efface au
 * passage du tick récurrent, comme les notifications lues (#76) et les rappels traités (#107). Pas
 * de second cron.
 *
 * Par le client de BASE, sur un prédicat de date seul : un tick n'a pas d'acteur, et aucune de ces
 * suppressions ne dépend d'un tenant — c'est l'exception de `NotificationRetentionService`.
 *
 * Les `Verification` (liens de réinitialisation) n'y sont pas : Better Auth retire déjà toutes les
 * lignes expirées à chaque lecture d'un jeton (« Tranché en #944 »).
 */
@Injectable()
export class ExpiredDataRetentionService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly erasure: AccountErasureService,
    @InjectPinoLogger(ExpiredDataRetentionService.name) private readonly logger: PinoLogger,
  ) {}

  /**
   * Les trois purges, chacune tentée même si une autre échoue : une invitation qui bloque ne doit
   * pas laisser vivre sessions et comptes au-delà de ce qu'annonce la politique. Un échec remonte
   * quand même, une fois les autres faites : le job rouge le dit au passage.
   */
  async purge(now: Date): Promise<ExpiredDataPurge> {
    const failures: unknown[] = [];
    const attempt = async (run: () => Promise<number>) => {
      try {
        return await run();
      } catch (error) {
        failures.push(error);
        return 0;
      }
    };
    const result = {
      purgedInvitations: await attempt(() => this.purgeExpiredInvitations(now)),
      purgedSessions: await attempt(() => this.purgeExpiredSessions(now)),
      purgedAccounts: await attempt(() => this.purgeUnverifiedAccounts(now)),
    };
    if (failures.length > 0) {
      throw new AggregateError(
        failures,
        "purge des données périmées : échec, repris au tick suivant",
      );
    }
    return result;
  }

  /**
   * Les invitations qui n'ont pas abouti, expirées depuis plus de `EXPIRED_INVITATION_RETENTION_DAYS`
   * — sans réponse, refusées ou retirées —, avec leurs notifications : celles-ci ne la désignent que
   * par son id, sans clé étrangère, et rien d'autre ne les emporterait. Jamais une acceptée.
   *
   * Lues d'abord sans ouvrir de fenêtre : une invitation expirée ne s'accepte plus, rien ne la fait
   * sortir du prédicat entre la lecture et la suppression. Une transaction par lot, et non une pour
   * tout : un arriéré dépasserait le délai d'une transaction interactive, et ne serait jamais
   * validé. Un lot interrompu n'a rien perdu — le passage suivant reprend ce qui reste.
   */
  async purgeExpiredInvitations(now: Date): Promise<number> {
    const expired = await this.prisma.invitation.findMany({
      where: {
        status: { not: InvitationStatus.ACCEPTED },
        expiresAt: { lt: daysBefore(now, EXPIRED_INVITATION_RETENTION_DAYS) },
      },
      select: { id: true },
    });
    let purged = 0;
    for (const ids of chunked(expired.map((invitation) => invitation.id))) {
      const [, { count }] = await this.prisma.$transaction([
        this.prisma.notification.deleteMany({
          where: { entityType: NotificationEntityType.INVITATION, entityId: { in: ids } },
        }),
        this.prisma.invitation.deleteMany({ where: { id: { in: ids } } }),
      ]);
      purged += count;
    }
    return purged;
  }

  /**
   * Les sessions d'authentification expirées, sans délai : Better Auth refuse déjà une session
   * expirée, et ne la supprime que si son jeton revient — celle d'un appareil perdu reste sinon.
   */
  async purgeExpiredSessions(now: Date): Promise<number> {
    const { count } = await this.prisma.authSession.deleteMany({
      where: { expiresAt: { lt: now } },
    });
    return count;
  }

  /**
   * Les comptes dont l'adresse n'a jamais été confirmée, intouchés depuis plus de
   * `UNVERIFIED_ACCOUNT_RETENTION_DAYS`, par le chemin d'effacement (`eraseUnverified`) et jamais
   * par une suppression brute : la cascade ne sait rien des notifications, ni des objets stockés.
   *
   * `updatedAt` et non `createdAt` : une nouvelle inscription sur l'adresse date le compte
   * (`onExistingUserSignUp`), et laisse 7 jours entiers au propriétaire pour suivre l'avis. Rien
   * d'autre n'écrit un compte sans session.
   *
   * Un échec est journalisé (Pino → Axiom, Sentry) sans arrêter les suivants : un compte qui lève à
   * chaque passage ne doit pas bloquer la purge des autres. Le plus ancien d'abord, pour que celui
   * qui lève ne prive les autres que d'une place dans le lot.
   */
  async purgeUnverifiedAccounts(now: Date, budgetMs = UNVERIFIED_PURGE_BUDGET_MS): Promise<number> {
    const deadline = Date.now() + budgetMs;
    const stale = await this.prisma.user.findMany({
      where: {
        emailVerified: false,
        updatedAt: { lt: daysBefore(now, UNVERIFIED_ACCOUNT_RETENTION_DAYS) },
      },
      orderBy: { updatedAt: "asc" },
      take: UNVERIFIED_PURGE_BATCH,
      select: { id: true },
    });
    let erased = 0;
    for (const { id } of stale) {
      if (Date.now() >= deadline) break;
      try {
        if (await this.erasure.eraseUnverified(id)) erased += 1;
      } catch (err) {
        this.logger.error(
          { err, userId: id },
          "compte non confirmé : effacement repris au tick suivant",
        );
      }
    }
    return erased;
  }
}
