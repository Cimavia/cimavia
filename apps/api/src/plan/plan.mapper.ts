import type {
  AccessGrantDto,
  AvatarDto,
  CoachGrantDto,
  MyAccess,
  PlanDto,
  PlanSummaryDto,
  PlanWeekDto,
  ScheduledSessionSummaryDto,
} from "@cmv/shared";
import { planWeekRange, required } from "@cmv/shared";
import type { Prisma } from "@prisma/client";
import { ACCESS_INCLUDE } from "../access/access.mapper";
import { AVATAR_SELECT, type AvatarSource, toAvatarDto } from "../account/avatar.mapper";
import { KEPT_BLOCK_WHERE } from "../session/session-block.mapper";
import { toIsoDate } from "../util/date.util";

// L'athlète destinataire : un cycle sans son nom ne se lit pas dans une liste, et sa pastille
// (#119) le fait reconnaître d'un coup d'œil.
const PLAN_ATHLETE_INCLUDE = { select: { name: true, email: true, ...AVATAR_SELECT } } as const;

// Le plan en liste : pas de contenu, juste de quoi le situer (nb de semaines, nb de séances).
export const PLAN_COUNTS_INCLUDE = {
  _count: { select: { weeks: true, scheduledSessions: true } },
  athlete: PLAN_ATHLETE_INCLUDE,
  // Son auteur : l'athlète suivi par plusieurs coachs lit de qui vient chaque cycle (#599).
  coach: { select: { name: true } },
} satisfies Prisma.PlanInclude;

export type PlanWithCounts = Prisma.PlanGetPayload<{
  include: typeof PLAN_COUNTS_INCLUDE;
}>;

// Le plan en détail : semaines ordonnées, séances ordonnées par jour puis par position dans la
// journée, nombre d'exercices et de blocs par séance — un bloc retiré, vide, ne compte pas (#744).
// Forme rendue par l'API après chaque écriture.
export const PLAN_DETAIL_INCLUDE = {
  weeks: {
    orderBy: { weekNumber: "asc" },
    include: {
      sessions: {
        orderBy: [{ scheduledDate: "asc" }, { position: "asc" }],
        include: {
          _count: { select: { exercises: true, blocks: { where: KEPT_BLOCK_WHERE } } },
        },
      },
    },
  },
  _count: { select: { weeks: true, scheduledSessions: true } },
  athlete: PLAN_ATHLETE_INCLUDE,
  coach: { select: { name: true } },
} satisfies Prisma.PlanInclude;

export type PlanWithWeeks = Prisma.PlanGetPayload<{
  include: typeof PLAN_DETAIL_INCLUDE;
}>;

/**
 * Les mêmes, lus par un Coach : avec de quoi dire son droit sur le cycle (#607). L'athlète n'en
 * charge rien — il n'a pas de droit d'accès, et les lignes d'entreprise ne le regardent pas.
 */
export const COACH_PLAN_COUNTS_INCLUDE = {
  ...PLAN_COUNTS_INCLUDE,
  ...ACCESS_INCLUDE,
} satisfies Prisma.PlanInclude;
export const COACH_PLAN_DETAIL_INCLUDE = {
  ...PLAN_DETAIL_INCLUDE,
  ...ACCESS_INCLUDE,
} satisfies Prisma.PlanInclude;

/**
 * Ce que le DTO dit des accès au cycle : le droit du Coach courant, et les droits accordés — aux
 * entreprises et aux Coachs (#608) — pour le propriétaire seul. `ATHLETE_PLAN_ACCESS` pour
 * l'athlète, qui n'a ni l'un ni les autres.
 */
export type PlanAccess = {
  myAccess: MyAccess | null;
  grants: AccessGrantDto[] | null;
  coachGrants: CoachGrantDto[] | null;
};
export const ATHLETE_PLAN_ACCESS: PlanAccess = { myAccess: null, grants: null, coachGrants: null };

type ScheduledSessionWithCount = PlanWithWeeks["weeks"][number]["sessions"][number];

export function toScheduledSessionSummaryDto(
  session: ScheduledSessionWithCount,
): ScheduledSessionSummaryDto {
  return {
    id: session.id,
    planId: session.planId,
    planWeekId: session.planWeekId,
    sourceSessionId: session.sourceSessionId,
    title: session.title,
    notes: session.notes,
    scheduledDate: toIsoDate(session.scheduledDate),
    position: session.position,
    status: session.status,
    exerciseCount: session._count.exercises,
    blockCount: session._count.blocks,
    updatedAt: session.updatedAt.toISOString(),
  };
}

// Les bornes de la semaine ne sont pas stockées : elles se déduisent du `startDate` du plan.
// `planWeekRange` ne rend null que sur une donnée corrompue (weekNumber < 1) → on lève, plutôt
// que de servir une plage inventée (règle dure n°5 : pas de fallback silencieux).
export function toPlanWeekDto(
  week: PlanWithWeeks["weeks"][number],
  planStartDate: Date,
): PlanWeekDto {
  const range = required(
    planWeekRange(toIsoDate(planStartDate), week.weekNumber),
    `[plan] semaine ${week.id} : weekNumber ${week.weekNumber} invalide`,
  );
  return {
    id: week.id,
    weekNumber: week.weekNumber,
    type: week.type,
    note: week.note,
    startDate: range.startDate,
    endDate: range.endDate,
    updatedAt: week.updatedAt.toISOString(),
    sessions: week.sessions.map(toScheduledSessionSummaryDto),
  };
}

/**
 * La pastille du destinataire, signée à part : le mapper reste synchrone, et la signature se teste
 * sans storage. `null` pour un brouillon sans destinataire (#144).
 */
export function planAthleteAvatar(
  plan: { athlete: AvatarSource | null },
  sign: (key: string) => Promise<string>,
): Promise<AvatarDto | null> {
  return plan.athlete == null ? Promise.resolve(null) : toAvatarDto(plan.athlete, sign);
}

export function toPlanSummaryDto(
  plan: PlanWithCounts,
  access: PlanAccess,
  athleteAvatar: AvatarDto | null,
): PlanSummaryDto {
  return {
    id: plan.id,
    coachId: plan.coachId,
    coachName: plan.coach.name,
    myAccess: access.myAccess,
    athleteId: plan.athleteId,
    // La relation suit la colonne : un brouillon sans destinataire (#144) n'a pas d'athlète à
    // nommer. Les quatre champs disent la MÊME absence — il n'y a pas de cycle nommé sans athlète.
    athleteName: plan.athlete?.name ?? null,
    athleteEmail: plan.athlete?.email ?? null,
    athleteAvatar,
    title: plan.title,
    description: plan.description,
    startDate: toIsoDate(plan.startDate),
    status: plan.status,
    publishedAt: plan.publishedAt?.toISOString() ?? null,
    followEndedAt: plan.followEndedAt?.toISOString() ?? null,
    weekCount: plan._count.weeks,
    sessionCount: plan._count.scheduledSessions,
    createdAt: plan.createdAt.toISOString(),
    updatedAt: plan.updatedAt.toISOString(),
  };
}

export function toPlanDto(
  plan: PlanWithWeeks,
  access: PlanAccess,
  athleteAvatar: AvatarDto | null,
): PlanDto {
  return {
    ...toPlanSummaryDto(plan, access, athleteAvatar),
    grants: access.grants,
    coachGrants: access.coachGrants,
    weeks: plan.weeks.map((week) => toPlanWeekDto(week, plan.startDate)),
  };
}
