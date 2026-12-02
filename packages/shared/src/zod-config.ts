import { z } from "zod";

/**
 * Zod sans compilation de code, dans les trois couches (#780).
 *
 * Zod 4 compile ses schémas d'objets en JavaScript par `new Function`, après avoir sondé
 * `Function("")`. Sous la CSP du web, sans `'unsafe-eval'`, la sonde échoue et Zod retombe de
 * lui-même sur l'interprétation : rien ne casse. Mais la sonde, échouée, part chez Sentry en
 * violation `script-src` — une par chargement de page, de quoi noyer les vraies. En `Report-Only`,
 * le temps du cycle d'observation (#780 → #816), chaque compilation partait aussi : 89 rapports
 * sur les seize parcours Playwright. Sous `jitless`, Zod ne sonde pas du tout.
 *
 * ICI, et non dans le web : le mode se fige à la DÉFINITION de chaque schéma, pas à sa première
 * validation (`$ZodObject`, `zod/v4/core/schemas.js`) — et nos schémas se définissent au chargement
 * de ce paquet. Le bundler du web range Zod et ce paquet dans un chunk commun, évalué en entier
 * avant le chunk d'entrée : un réglage posé par l'app arrivait après eux (mesuré). Premier module
 * du barrel, il passe avant le premier schéma, où que le bundler range le reste.
 *
 * Pour l'API et le mobile aussi, la configuration étant globale : leurs schémas valident des
 * requêtes et des formulaires de quelques champs, où la compilation ne fait rien gagner.
 */
z.config({ jitless: true });
