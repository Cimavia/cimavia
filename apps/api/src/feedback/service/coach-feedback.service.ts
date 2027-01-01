import type {
  CoachFeedbackCountsDto,
  CoachFeedbackPageDto,
  CoachFeedbackSummaryDto,
  FeedbackInboxQuery,
} from "@cmv/shared";
import {
  FEEDBACK_EVENT_MESSAGE_TYPES,
  FeedbackInboxSegment,
  required,
  searchMatcher,
} from "@cmv/shared";
import { Inject, Injectable, NotFoundException } from "@nestjs/common";
import type { Prisma, ScheduledSession, SessionFeedback } from "@prisma/client";
import { ClsService } from "nestjs-cls";
import { UserDirectoryService } from "../../account/service/user-directory.service";
import { PrismaService } from "../../infra/prisma/prisma.service";
import { refusal } from "../../problem/refusal";
import type { TenantPrisma } from "../../tenancy/tenancy.extension";
import { TENANT_PRISMA } from "../../tenancy/tenancy.module";
import { currentActor } from "../../tenancy/tenant-context.type";
import {
  decodeCursor,
  newestFirstPageOf,
  olderThan,
  RECENTLY_TOUCHED_FIRST,
} from "../../util/cursor-page.util";
import { toIsoDate } from "../../util/date.util";

/** Le compte des médias suffit au résumé : il n'en porte que le nombre. */
const WITH_MEDIA_COUNT = { _count: { select: { media: true } } } as const;
type FeedbackWithMediaCount = SessionFeedback & { _count: { media: number } };

/**
 * Lecture coach des débriefs : ceux de SES cycles, et ceux des cycles qu'on lui ouvre (#610). Le
 * scope tenant s'en porte garant — le débrief se lit à travers sa planification. Écriture réservée
 * à l'athlète : le coach ne fait que lire et marquer comme lu.
 *
 * « Lu » est à chaque Coach (`SessionFeedbackRead`) : C et M suivent le cycle de TI, et la lecture
 * de l'un ne l'éteint pas pour l'autre.
 */
@Injectable()
export class CoachFeedbackService {
  constructor(
    @Inject(TENANT_PRISMA) private readonly db: TenantPrisma,
    private readonly users: UserDirectoryService,
    // « Répondu » se lit dans les fils des AUTRES Coachs : voir `firstCoachReplyByFeedback`.
    private readonly prisma: PrismaService,
    private readonly cls: ClsService,
  ) {}

  /**
   * La boîte, page par page (#201), du plus récemment touché au plus ancien : c'est l'ordre utile
   * au coach, qui traite ce qui vient d'arriver. Toujours paginée — c'est la seule liste du produit
   * qui croît sans borne et sans geste, un débrief par séance et par athlète.
   *
   * Le segment et la recherche se décident ICI, sur toute la boîte : sur une page chargée, « non
   * lus » voudrait dire « non lus parmi les 30 derniers ».
   *
   * Le curseur porte `(updatedAt, id)`, qui n'est pas monotone : un débrief complété pendant qu'on
   * pagine remonte en tête et saute des pages suivantes. C'est assumé (#201) — la relecture de la
   * première page le rend, et le client dédoublonne (`boxOfPages`).
   */
  async list(query: FeedbackInboxQuery): Promise<CoachFeedbackPageDto> {
    // Décodé d'abord : un curseur illisible est un 400 sur tous les chemins, recherche vaine comprise.
    const position = query.before == null ? null : decodeCursor(query.before);
    const filter = await this.inboxFilter(query);
    if (filter == null) return { items: [], nextCursor: null };
    // Sans filtre de propriétaire : le scope ouvre aussi les débriefs des cycles partagés (#610).
    // Tout sous `AND` : le segment et le curseur portent chacun leur `OR`.
    const newestFirst = await this.db.sessionFeedback.findMany({
      where: { AND: [filter, olderThan(position, "updatedAt")] },
      orderBy: [...RECENTLY_TOUCHED_FIRST],
      take: query.limit + 1,
      include: WITH_MEDIA_COUNT,
    });
    const page = newestFirstPageOf(newestFirst, query.limit, "updatedAt");
    return { items: await this.summariesOf(page.rows), nextCursor: page.nextCursor };
  }

  /**
   * Le filtre du segment et de la recherche, ou `null` quand la recherche ne désigne personne —
   * une page vide, sans requête de plus.
   *
   * La recherche porte sur le NOM de l'athlète, et ne descend pas en SQL : le nom n'a pas de forme
   * comparable en base (#141 ne l'a posée que pour les exercices), et un `ILIKE` ferait cesser
   * « lea » de trouver « Léa ». Les athlètes de la boîte se comptent en dizaines, pas en milliers :
   * leurs noms passent donc par `searchMatcher`, la règle unique du dépôt, et la requête ne garde
   * que les débriefs de ceux qui répondent.
   *
   * Sans recherche, « à traiter » ne borne PAS les athlètes : la liste lue juste avant peut ignorer
   * celui dont le premier débrief arrive entre-temps, et la branche « non lu » doit le rattraper.
   */
  private async inboxFilter({
    segment,
    q,
  }: FeedbackInboxQuery): Promise<Prisma.SessionFeedbackWhereInput | null> {
    if (segment !== FeedbackInboxSegment.TO_PROCESS && q == null) {
      return segment === FeedbackInboxSegment.UNREAD ? this.unreadWhere() : {};
    }
    if (q == null) return this.toProcessWhere(await this.athleteIds());
    const athleteIds = await this.athletesNamed(q);
    if (athleteIds.length === 0) return null;
    const conditions: Prisma.SessionFeedbackWhereInput[] = [{ athleteId: { in: athleteIds } }];
    if (segment === FeedbackInboxSegment.UNREAD) conditions.push(this.unreadWhere());
    if (segment === FeedbackInboxSegment.TO_PROCESS)
      conditions.push(this.toProcessWhere(athleteIds));
    return { AND: conditions };
  }

  /** Les athlètes de la boîte : ceux d'au moins un débrief que l'acteur lit. */
  private async athleteIds(): Promise<string[]> {
    const groups = await this.db.sessionFeedback.groupBy({ by: ["athleteId"] });
    return groups.map((group) => group.athleteId);
  }

  /** Ceux dont le nom répond à la recherche, sans casse ni accent. */
  private async athletesNamed(q: string): Promise<string[]> {
    const athleteIds = await this.athleteIds();
    const names = await this.users.namesByIds(athleteIds);
    const matches = searchMatcher(q);
    return athleteIds.filter((athleteId) =>
      matches(required(names.get(athleteId), `[feedback] athlète ${athleteId} sans nom résolu`)),
    );
  }

  /**
   * Non lu par le Coach COURANT (#610) : aucune lecture de lui. Le filtre de relation échappe au
   * scope, d'où l'acteur nommé ici — il RESTREINT des débriefs déjà scopés, il n'en ouvre aucun.
   */
  private unreadWhere(): Prisma.SessionFeedbackWhereInput {
    return { reads: { none: { coachId: currentActor(this.cls).userId } } };
  }

  /**
   * « À traiter » (#202) : non lu, OU sans réponse d'un Coach — la règle de
   * `firstCoachReplyByFeedback`, dite en filtre : aucun message rattaché qui ne soit ni un avis,
   * ni de l'athlète du débrief.
   *
   * Une branche par athlète : Prisma ne compare pas `message.senderId` à `athleteId` sans SQL brut
   * (règle dure n°1). Autant de branches que d'athlètes dans la boîte — des dizaines —, chacune un
   * `NOT EXISTS` sur l'index `message(sessionFeedbackId)`.
   *
   * Le filtre de relation lit les messages de TOUS les fils, hors scope — c'est voulu, comme
   * `firstCoachReplyByFeedback` : C doit savoir que M a répondu. Il ne rend aucun message, il ne
   * fait que trier des débriefs que le scope ouvre déjà.
   *
   * Sur ses PROPRES débriefs, un Coach qui s'auto-coache ne se répond pas : pas de branche pour
   * lui, « à traiter » s'y réduit à « non lu ». Même réduction sur un cycle dont le suivi est
   * TERMINÉ (#909) : il reste lisible, mais plus personne n'y répond — sans quoi un débrief lu et
   * resté sans réponse ne quitterait jamais la file.
   */
  private toProcessWhere(athleteIds: readonly string[]): Prisma.SessionFeedbackWhereInput {
    const self = currentActor(this.cls).userId;
    const unanswered = athleteIds
      .filter((athleteId) => athleteId !== self)
      .map((athleteId) => ({
        athleteId,
        scheduledSession: { plan: { followEndedAt: null } },
        messages: {
          none: {
            type: { notIn: [...FEEDBACK_EVENT_MESSAGE_TYPES] },
            senderId: { not: athleteId },
          },
        },
      }));
    return { OR: [this.unreadWhere(), ...unanswered] };
  }

  /**
   * Les chiffres de la boîte et du tableau de bord (#201), servis plutôt que comptés sur une liste
   * qui n'est plus entière — le modèle de `GET /me/notifications/unread-count` (#111).
   *
   * Trois temps, dont le RÉSULTAT est borné par les athlètes et non par l'historique — les lectures,
   * elles, parcourent la boîte entière (dette P4-6) : ses athlètes, puis « à traiter » et les
   * non-lus par athlète en parallèle, puis le plus ancien non-lu de chacun — que le lien du tableau
   * de suivi ouvre (#704).
   */
  async counts(): Promise<CoachFeedbackCountsDto> {
    const athleteIds = await this.athleteIds();
    if (athleteIds.length === 0) return { toProcess: 0, unread: 0, byAthlete: [] };
    const [toProcess, unreadGroups] = await Promise.all([
      this.db.sessionFeedback.count({ where: this.toProcessWhere(athleteIds) }),
      this.db.sessionFeedback.groupBy({
        by: ["athleteId"],
        where: this.unreadWhere(),
        _count: { _all: true },
        _min: { updatedAt: true },
      }),
    ]);
    const oldestUnread = await this.oldestUnreadByAthlete(
      unreadGroups.flatMap((group) =>
        group._min.updatedAt == null
          ? []
          : [{ athleteId: group.athleteId, updatedAt: group._min.updatedAt }],
      ),
    );
    return {
      toProcess,
      unread: unreadGroups.reduce((sum, group) => sum + group._count._all, 0),
      byAthlete: unreadGroups.map((group) => ({
        athleteId: group.athleteId,
        unread: group._count._all,
        // Lu ou complété entre les deux lectures : il n'est plus à cette date. `null` plutôt
        // qu'un 500 — le compte reste juste, le lien ouvre la boîte, le prochain appel le retrouve.
        oldestUnreadId: oldestUnread.get(group.athleteId) ?? null,
      })),
    };
  }

  /**
   * L'id du plus ancien non-lu de chaque athlète, à partir de la date que `groupBy` a trouvée : une
   * requête pour tous, pas une par athlète. Deux non-lus à la même date se départagent par l'id,
   * comme le curseur.
   */
  private async oldestUnreadByAthlete(
    oldest: readonly { athleteId: string; updatedAt: Date }[],
  ): Promise<Map<string, string>> {
    if (oldest.length === 0) return new Map();
    const rows = await this.db.sessionFeedback.findMany({
      where: { AND: [this.unreadWhere(), { OR: [...oldest] }] },
      orderBy: { id: "asc" },
      select: { id: true, athleteId: true },
    });
    const byAthlete = new Map<string, string>();
    for (const row of rows) {
      if (!byAthlete.has(row.athleteId)) byAthlete.set(row.athleteId, row.id);
    }
    return byAthlete;
  }

  /**
   * UN débrief, par son id (#201) : le volet de lecture le résout ici, et non plus dans une liste
   * qui, paginée, ne le contiendrait plus — un lien vers un débrief de mars ouvrirait un volet vide.
   * Introuvable sous le scope = 404, qu'il n'existe pas ou qu'il ne soit pas lisible : l'acteur
   * n'a pas à savoir lequel.
   */
  async get(id: string): Promise<CoachFeedbackSummaryDto> {
    return required(
      (await this.summariesOf([await this.findReadableOrThrow(id)]))[0],
      `[feedback] débrief ${id} sans résumé`,
    );
  }

  /**
   * Le résumé de chaque débrief, dans l'ordre reçu : séance, lecture du Coach courant, première
   * réponse et noms, en un lot par relation — jamais une requête par ligne.
   */
  private async summariesOf(
    feedbacks: readonly FeedbackWithMediaCount[],
  ): Promise<CoachFeedbackSummaryDto[]> {
    if (feedbacks.length === 0) return [];
    const feedbackIds = feedbacks.map((feedback) => feedback.id);

    // ⚠️ La séance est chargée par une requête SCOPÉE à part, jamais par un `include` : les
    // include imbriqués échappent au scope tenant (piège n°2 du multi-tenant).
    const [sessions, reads, replies] = await Promise.all([
      this.db.scheduledSession.findMany({
        where: { id: { in: feedbacks.map((feedback) => feedback.scheduledSessionId) } },
      }),
      // Les lectures du Coach courant seul : le scope ne lui rend que les siennes.
      this.db.sessionFeedbackRead.findMany({
        where: { sessionFeedbackId: { in: feedbackIds } },
        select: { sessionFeedbackId: true, readAt: true },
      }),
      this.firstCoachReplyByFeedback(feedbacks),
    ]);
    const sessionById = new Map<string, ScheduledSession>(
      sessions.map((session) => [session.id, session]),
    );
    const readAt = new Map(reads.map((read) => [read.sessionFeedbackId, read.readAt]));

    // Le coach suit N athlètes : sans le nom, la liste serait une suite d'ids opaques — et la
    // pastille (#119) les reconnaît d'un coup d'œil. Les auteurs des réponses dans le même appel.
    const identities = await this.users.identitiesByIds([
      ...feedbacks.map((feedback) => feedback.athleteId),
      ...[...replies.values()].map((reply) => reply.senderId),
    ]);

    return feedbacks.map((feedback) => {
      // Les deux sont garantis par des FK : une absence signalerait une incohérence de données,
      // pas un cas métier — on lève plutôt que d'afficher un trou (règle n°5).
      const missing = `[feedback] débrief ${feedback.id} sans séance ou sans athlète résolu`;
      const session = required(sessionById.get(feedback.scheduledSessionId), missing);
      const athlete = required(identities.get(feedback.athleteId), missing);
      const reply = replies.get(feedback.id);
      return {
        id: feedback.id,
        scheduledSessionId: feedback.scheduledSessionId,
        planId: session.planId,
        athleteId: feedback.athleteId,
        athleteName: athlete.name,
        athleteAvatar: athlete.avatar,
        sessionTitle: session.title,
        scheduledDate: toIsoDate(session.scheduledDate),
        content: feedback.content,
        mediaCount: feedback._count.media,
        coachReadAt: readAt.get(feedback.id)?.toISOString() ?? null,
        // `null` = personne n'a encore répondu. Pas de date de repli (règle dure n°5).
        firstReply:
          reply == null
            ? null
            : {
                at: reply.createdAt.toISOString(),
                coachId: reply.senderId,
                coachName: required(
                  identities.get(reply.senderId)?.name,
                  `[feedback] auteur ${reply.senderId} de la réponse au débrief ${feedback.id} non résolu`,
                ),
              },
        createdAt: feedback.createdAt.toISOString(),
        updatedAt: feedback.updatedAt.toISOString(),
      };
    });
  }

  /** Le débrief, s'il est lisible par l'acteur courant ; 404 sinon, sans dire pourquoi. */
  private async findReadableOrThrow(id: string): Promise<FeedbackWithMediaCount> {
    const feedback = await this.db.sessionFeedback.findFirst({
      where: { id },
      include: WITH_MEDIA_COUNT,
    });
    if (feedback == null) {
      throw new NotFoundException(refusal("feedback.notFound"));
    }
    return feedback;
  }

  /**
   * « Répondu », DÉRIVÉ : le premier message d'un Coach rattaché à chaque débrief, dans N'IMPORTE
   * QUEL fil (#610) — C doit voir que M a déjà répondu à TI, sans quoi ils répondraient tous deux.
   *
   * Aucune colonne, aucun état à maintenir cohérent — même dispositif que `resolveInvoiceState`
   * (« en retard ») et `isReminderDue` (« dû »). Distinct de la lecture, qui repasse à « à relire »
   * quand l'athlète complète son débrief : « lu » et « répondu » sont deux axes.
   *
   * **Par le client de base**, et c'est la seule lecture de ce service à échapper au scope : le
   * message de M est dans le fil de M, que le scope ferme à C. Elle est sûre à deux conditions,
   * tenues ici :
   * - les débriefs viennent de la liste SCOPÉE — on ne regarde que ceux que l'acteur lit ;
   * - elle ne rend que la date et l'auteur, jamais le contenu, qui reste dans son fil.
   *
   * « D'un Coach » : l'auteur n'est pas l'athlète du débrief. Aujourd'hui, un fil n'a que ses deux
   * parties ; la règle tient encore quand il en aura plusieurs (#611). Les AVIS sont écartés
   * (#316) : ce sont des événements du serveur, signés de l'athlète, pas des réponses.
   *
   * UNE requête pour toute la liste, pas une par ligne. Prisma ne compare pas deux colonnes dans un
   * `where` sans SQL brut : le tri se fait ici, sur un lot déjà borné aux débriefs listés.
   */
  private async firstCoachReplyByFeedback(
    feedbacks: readonly { id: string; athleteId: string }[],
  ): Promise<Map<string, { senderId: string; createdAt: Date }>> {
    const athleteOf = new Map(feedbacks.map((feedback) => [feedback.id, feedback.athleteId]));
    const messages = await this.prisma.message.findMany({
      where: {
        sessionFeedbackId: { in: [...athleteOf.keys()] },
        type: { notIn: [...FEEDBACK_EVENT_MESSAGE_TYPES] },
      },
      orderBy: { createdAt: "asc" },
      select: { sessionFeedbackId: true, senderId: true, createdAt: true },
    });

    const firstReply = new Map<string, { senderId: string; createdAt: Date }>();
    for (const { sessionFeedbackId, senderId, createdAt } of messages) {
      if (sessionFeedbackId == null || senderId === athleteOf.get(sessionFeedbackId)) continue;
      // Les messages arrivent du plus ancien au plus récent : la première entrée est la bonne.
      if (!firstReply.has(sessionFeedbackId)) {
        firstReply.set(sessionFeedbackId, { senderId, createdAt });
      }
    }
    return firstReply;
  }

  /**
   * Marque un débrief comme lu par le Coach courant — chez lui seul (#610). Idempotent : rouvrir
   * un débrief déjà lu ne redate pas la lecture, sinon « à relire » perdrait son sens au premier
   * coup d'œil répété.
   */
  async markRead(id: string): Promise<CoachFeedbackSummaryDto> {
    // Le débrief d'un cycle qu'il ne lit pas est introuvable : 404, pas de lecture posée.
    const feedback = await this.findReadableOrThrow(id);
    // `coachId` injecté par le scope. Le doublon (double clic, deux onglets) est absorbé par
    // `skipDuplicates`, qui garde la première date : l'`upsert` est fermé par le client tenant.
    await this.db.sessionFeedbackRead.createMany({
      data: [{ sessionFeedbackId: id } as Prisma.SessionFeedbackReadCreateManyInput],
      skipDuplicates: true,
    });

    // Sa seule ligne, relue après la lecture posée : plus la boîte entière, qui ne se reconstruit
    // pas pour rendre un débrief (#201).
    return required(
      (await this.summariesOf([feedback]))[0],
      `[feedback] débrief ${id} sans résumé après lecture`,
    );
  }
}
