import { fileURLToPath } from "node:url";

/**
 * Mutation testing de la tenancy (#626) : l'extension Prisma qui scope chaque requête à l'acteur
 * courant (règle dure n°1), l'interceptor qui pose cet acteur, et le décorateur qui dit à quel titre
 * une route l'exerce. Un mutant qui survit ici est un filtre qu'on pourrait retirer sans qu'aucun
 * test ne le voie. La garde des capacités (`CapabilitiesGuard`) n'en est pas : elle répond 403, elle
 * ne scope rien.
 *
 * Le juge est la suite e2e (`vitest.config.mutation.ts`) : une base Postgres et un SILO réels.
 * Chaque worker a sa base et ses ports (`vitest.config.e2e.ts`, #677), et une passe dure encore
 * assez pour rester hors des PR (« Tranché en #677 »). Elle tourne dans le fuseau de la machine,
 * comme le job `E2E` de la CI : le runner Vitest de Stryker impose des threads, et un `TZ` posé ici
 * changerait le fuseau de toute la suite, pas seulement le sien.
 */

/** @type {import("@stryker-mutator/api/core").PartialStrykerOptions} */
export default {
  // Stryker cherche ses plugins à côté de son propre paquet : sous pnpm, ce dossier ne contient que
  // ses dépendances à lui. Le runner se résout donc depuis ce paquet-ci, qui le déclare.
  plugins: [fileURLToPath(import.meta.resolve("@stryker-mutator/vitest-runner"))],
  testRunner: "vitest",
  vitest: { configFile: "vitest.config.mutation.ts" },
  mutate: [
    "src/tenancy/**/*.ts",
    "!src/tenancy/**/*.test.ts",
    "!src/tenancy/tenancy.module.ts",
    "src/auth/decorator/require-capability.decorator.ts",
  ],
  coverageAnalysis: "perTest",
  // Un runner hébergé a 4 vCPU : un pour Stryker, Postgres et SILO, trois pour les suites. Chaque
  // worker a sa base et ses ports (#677) ; le bucket SILO reste commun, ses clés étant uniques.
  // 91 % des mutants sont « statiques » — touchés par les fixtures d'un `beforeAll` — et rejouent
  // toute la suite : sans parallélisme, la passe ne tenait plus dans son délai. Ils la rejouent
  // jusqu'au premier test en échec, d'où l'ordre fixé du plus rapide au plus lent (#815) :
  // unitaires d'abord (`vitest.config.mutation.ts`), `tenancy.ts` en tête de l'isolation.
  concurrency: 3,
  // Chaque passe reboote Nest et la connexion Prisma avant le premier test. Stryker compte un
  // Timeout comme un mutant TUÉ : avec la marge par défaut (5 s), une passe lente gonflerait le
  // score sans qu'aucune assertion n'ait rien vu. Un timeout reste donc l'exception à expliquer :
  // 64 le 07/12, des mutants que seul un test placé en fin de passe tuait (#815).
  timeoutMS: 60_000,
  // La passe à blanc rejoue toute la suite, instrumentée, avant le premier mutant. Elle prenait
  // 4 min 52 en CI le 07/12, sous le délai par défaut de 5 min, et le dépassait en local (#815) :
  // au-delà, le job échoue sans juger un seul mutant. Trois fois la mesure.
  dryRunTimeoutMinutes: 15,
  reporters: ["clear-text", "progress", "html", "json"],
  htmlReporter: { fileName: "reports/mutation/mutation.html" },
  jsonReporter: { fileName: "reports/mutation/mutation.json" },
  // Un survivant ici est un filtre tenant qu'on pourrait retirer sans que rien ne le voie : le seuil
  // ne descend pas. Un mutant que nul test ne peut tuer se déclare à sa ligne (« Tranché en #626 »).
  thresholds: { high: 100, low: 100, break: 100 },
};
