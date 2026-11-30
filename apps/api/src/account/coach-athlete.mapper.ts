import { type CoachAthleteDto, required } from "@cmv/shared";
import type { CoachAthlete } from "@prisma/client";
import type { Identity, UserDirectoryService } from "./service/user-directory.service";

// Source unique du mapping de la relation coach↔athlète : `RelationService` (lecture) ET
// `InvitationService` (redemption) la renvoient — deux copies divergeraient tôt ou tard.
// Les noms viennent d'une résolution séparée (UserDirectoryService) : un nom manquant signale
// une donnée incohérente, on lève plutôt que d'afficher un blanc (règle dure n°5). Celui de
// l'entreprise aussi (#602) — c'est le `name` de son compte, résolu dans la même map. Un lien
// direct n'en a pas : `null` y veut dire « aucune entreprise ».
export function toCoachAthleteDto(
  relation: CoachAthlete,
  identitiesById: Map<string, Identity>,
  organizationNames: Map<string, string>,
): CoachAthleteDto {
  const missing = `[account] utilisateur introuvable pour la relation ${relation.id}`;
  const coach = required(identitiesById.get(relation.coachId), missing);
  const athlete = required(identitiesById.get(relation.athleteId), missing);

  return {
    id: relation.id,
    coachId: relation.coachId,
    coachName: coach.name,
    coachAvatar: coach.avatar,
    athleteId: relation.athleteId,
    athleteName: athlete.name,
    athleteAvatar: athlete.avatar,
    status: relation.status,
    invitedAt: relation.invitedAt.toISOString(),
    joinedAt: relation.joinedAt?.toISOString() ?? null,
    endedAt: relation.endedAt?.toISOString() ?? null,
    organizationName:
      relation.organizationId == null
        ? null
        : required(organizationNames.get(relation.organizationId), missing),
    // Une ligne `CoachAthlete` ne peut PAS être auto-relationnelle (CHECK `coach_athlete_not_self`,
    // #11) : ce qui vient d'ici n'est jamais soi. L'entrée d'auto-coaching est synthétisée à part.
    isSelf: false,
  };
}

/**
 * Les relations, nommées en UN aller-retour quel que soit leur nombre : les deux parties et
 * l'entreprise dont le lien est né (#602). Partagé par la lecture (`RelationService`) et
 * l'acceptation, qui rend désormais plusieurs liens d'un coup.
 */
export async function withNames(
  users: Pick<UserDirectoryService, "identitiesByIds" | "namesByIds">,
  relations: CoachAthlete[],
): Promise<CoachAthleteDto[]> {
  // Les deux parties avec leur pastille (#118) ; l'entreprise par son seul nom, sans pastille.
  const [identities, organizationNames] = await Promise.all([
    users.identitiesByIds(relations.flatMap((relation) => [relation.coachId, relation.athleteId])),
    users.namesByIds(relations.flatMap((relation) => relation.organizationId ?? [])),
  ]);
  return relations.map((relation) => toCoachAthleteDto(relation, identities, organizationNames));
}
