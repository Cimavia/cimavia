import { z } from "zod";
import type { TypesValuesOf } from "../type/generics.type";
import { avatarDtoSchema } from "./avatar.schema";

// Statut de la relation coach↔athlète.
// PENDING : invitation acceptée mais lien pas encore actif (réservé si besoin d'un palier) ;
// ACTIVE  : relation effective ;
// ENDED   : lien rompu par l'un ou l'autre (#909). La ligne reste — rompre n'efface rien, c'est
//           l'archive du couple, lisible des deux côtés et fermée en écriture (Tranché en #213).
//           Une nouvelle invitation nominative la ramène à ACTIVE.
export const CoachAthleteStatus = {
  PENDING: "PENDING",
  ACTIVE: "ACTIVE",
  ENDED: "ENDED",
} as const;

export type CoachAthleteStatus = TypesValuesOf<typeof CoachAthleteStatus>;

export const coachAthleteStatusSchema = z.enum(CoachAthleteStatus);

/**
 * Identifiant de la relation SYNTHÉTIQUE d'un compte avec lui-même (auto-coaching, #14).
 *
 * Un coach qui se coache n'a pas de ligne `CoachAthlete` — et ne doit pas en avoir : le CHECK
 * `coach_athlete_not_self` l'interdit depuis #11. Il apparaît pourtant dans sa propre liste
 * d'athlètes, pour pouvoir se désigner comme destinataire d'un cycle sans que le builder ni le
 * tableau de bord n'aient à connaître ce cas.
 *
 * Un identifiant réservé plutôt qu'une chaîne vide : il se reconnaît dans un log, et il ne peut
 * pas se confondre avec un `cuid` réel.
 */
export const SELF_RELATION_ID = "self";

// DTO de sortie : la relation telle que renvoyée par l'API.
// Les NOMS des deux parties sont portés par la relation : sans eux, le coach ne verrait dans son
// builder que des identifiants opaques, et devrait appeler une seconde route par athlète.
export const coachAthleteDtoSchema = z.object({
  id: z.string(),
  coachId: z.string(),
  coachName: z.string(),
  /** La pastille de chacun (#118) : sa photo, ou ses initiales sur sa couleur. */
  coachAvatar: avatarDtoSchema,
  athleteId: z.string(),
  athleteName: z.string(),
  athleteAvatar: avatarDtoSchema,
  status: coachAthleteStatusSchema,
  invitedAt: z.iso.datetime(),
  joinedAt: z.iso.datetime().nullable(),
  /**
   * La date de la rupture (#909), renseignée avec `ENDED` et seulement avec lui. `null` = suivi en
   * cours : un lien qui n'a pas pris fin n'a pas de date de fin, rien n'est indisponible.
   */
  endedAt: z.iso.datetime().nullable(),
  /**
   * L'entreprise dont le lien est né — « via F » (#602). `null` = lien DIRECT, noué par
   * l'invitation d'un Coach : « aucune entreprise », pas une donnée indisponible. Le rendu laisse
   * donc la place vide, sans « — ».
   */
  organizationName: z.string().nullable(),
  /**
   * Le compte est son PROPRE athlète (auto-coaching). Un drapeau plutôt qu'une comparaison
   * `coachId === athleteId` recopiée dans chaque écran : l'information est la même, mais elle est
   * ici nommée une fois pour toutes, et le jour où le modèle change il n'y a qu'un endroit à
   * suivre.
   */
  isSelf: z.boolean(),
});

export type CoachAthleteDto = z.infer<typeof coachAthleteDtoSchema>;

/**
 * A-t-on quelqu'un en face ? Un drapeau par espace (#198).
 *
 * Servi par une route SANS capacité exigée, et c'est tout l'intérêt : la navigation le lit avant
 * de savoir à quel titre elle s'affiche. Le déduire de `GET /athletes` et `GET /me/coaches` — toutes
 * deux gardées par capacité — ferait prendre un 403 à un compte mono-capacité sur chaque écran,
 * exactement la dérive que décrit `CmvRoleGate`.
 *
 * Ce n'est PAS une capacité : `isCoach` dit ce que le compte a le droit de faire, `asCoach` dit
 * s'il a quelqu'un à qui le faire. Un coach qui n'a pas encore d'athlète porte l'une sans l'autre.
 *
 * L'auto-coaching ne compte dans aucun des deux : le CHECK `coach_athlete_not_self` (#11) interdit
 * la ligne, et l'entrée synthétique de `GET /athletes` (#14) ne passe pas par ici.
 */
export const counterpartsDtoSchema = z.object({
  /**
   * Quelqu'un à qui écrire en Coach : un athlète TIERS actif, ou un autre Coach de l'une de ses
   * entreprises (#611). L'entrée synthétique de l'auto-coaching ne compte pas.
   */
  asCoach: z.boolean(),
  /** Un coach actif. Faux pour un athlète autonome comme pour un compte qui se coache seul. */
  asAthlete: z.boolean(),
});

export type CounterpartsDto = z.infer<typeof counterpartsDtoSchema>;

/**
 * Ce que rend un client tant que la réponse n'est pas là : « il y en a des deux côtés ».
 *
 * Permissif, et il DOIT l'être : « pas encore su » ne vaut jamais « absent ». Une entrée de nav qui
 * apparaît après coup se remarque à peine ; une entrée absente le temps d'un aller-retour envoie
 * ailleurs quiconque avait la messagerie en tête.
 *
 * Dans `@cmv/shared` et non dans chaque client : c'est le même arbitrage des deux côtés, et deux
 * copies divergeraient sans que rien ne devienne rouge — l'une des deux se mettrait à cacher au
 * démarrage ce que l'autre montre.
 */
export const UNKNOWN_COUNTERPARTS: CounterpartsDto = { asCoach: true, asAthlete: true };
