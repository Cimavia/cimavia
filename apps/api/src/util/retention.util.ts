/**
 * Combien de temps une trace TRAITÉE reste en base avant que le tick ne la purge (#107, #76) : un
 * rappel fait ou écarté, une notification lue. Six mois — de quoi rouvrir un rappel écarté par
 * erreur ou relire une notification de la saison, sans qu'aucune des deux tables grossisse à vie.
 *
 * Une seule durée pour les deux, parce qu'elles répondent à la même question : combien de temps
 * garder ce que son destinataire a déjà vu ou réglé. Ce qui n'est PAS traité — rappel à faire,
 * notification non lue — n'est jamais purgé, quelle que soit son ancienneté : elle est le signal.
 *
 * En jours de 24 h, et non en mois civils : la borne n'a pas à tomber à minuit, et un changement
 * d'heure qui la décale d'une heure ne change rien à ce qu'elle protège.
 */
export const HANDLED_RETENTION_DAYS = 180;

/**
 * Combien de temps une invitation qui n'a pas abouti — sans réponse, refusée, retirée — reste en base
 * APRÈS son expiration (#944). Un mois : son émetteur la voit encore « expirée » ou « refusée », de
 * quoi la renvoyer ou solder la ligne, puis l'adresse d'une personne qui n'a pas de lien avec lui
 * s'efface. Une invitation acceptée n'est jamais purgée : elle est la trace d'un lien, et son
 * adresse est celle d'un compte.
 */
export const EXPIRED_INVITATION_RETENTION_DAYS = 30;

/**
 * Combien de temps un compte dont l'adresse n'a jamais été confirmée reste en base (#944), depuis
 * la dernière inscription sur son adresse. Une semaine, comme la durée d'une invitation : le lien vaut 24 h, mais chaque
 * connexion refusée en renvoie un, et la semaine laisse ces renvois. Au-delà, rien ne se perd — un
 * compte jamais confirmé n'a jamais ouvert de session (#270) — et se réinscrire suffit.
 */
export const UNVERIFIED_ACCOUNT_RETENTION_DAYS = 7;

const DAY_MS = 86_400_000;

/** `days` jours de 24 h avant `now`. */
export function daysBefore(now: Date, days: number): Date {
  return new Date(now.getTime() - days * DAY_MS);
}

/** L'instant avant lequel une trace traitée est purgée — `now` vient de l'appelant. */
export function retentionCutoff(now: Date): Date {
  return daysBefore(now, HANDLED_RETENTION_DAYS);
}
