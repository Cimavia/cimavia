import { configDefaults, defineConfig } from "vitest/config";

/**
 * La couverture est produite à CHAQUE `pnpm test` (pas derrière un script séparé) : c'est le
 * rapport lu par SonarCloud, et un rapport qu'on oublie de générer vaut zéro pour la Quality Gate.
 *
 * Ce fichier est typechecké par `tsconfig.json` (#384) : sans quoi rien ne signalait `all: true`,
 * morte depuis Vitest 4 et ignorée en silence, que ce commentaire disait active.
 */

// `.stryker-tmp` : le bac à sable du mutation testing (#626), une copie du paquet. Un `pnpm test`
// lancé pendant un run, ou après un run interrompu, y rejouerait chaque test.
const EXCLUDE = [...configDefaults.exclude, ".stryker-tmp/**"];

/**
 * Les tests qui ne valent qu'À L'OUEST de Greenwich (#89) : une date civile lue en heure locale y
 * recule d'un jour, et c'est là seulement qu'un test peut le voir. À Paris, un instant à minuit UTC
 * reste le même jour ; à New York, il tombe la veille.
 */
const NEW_YORK_TESTS = "src/**/*.new-york.test.ts";

/**
 * Les tests tournent À PARIS, pas dans le fuseau de la machine (#382). Les runners de la CI sont en
 * UTC : là, « l'heure locale » et « l'heure UTC » ne font qu'un, et un test qui doit distinguer les
 * deux — changement d'heure, date du jour (#321) — passe quelle que soit l'implémentation. Paris
 * est aussi le fuseau du produit : c'est celui où un écart se paierait.
 */
const paris = { env: { TZ: "Europe/Paris" }, exclude: [...EXCLUDE, NEW_YORK_TESTS] };

const newYork = {
  name: "new-york",
  env: { TZ: "America/New_York" },
  include: [NEW_YORK_TESTS],
  exclude: EXCLUDE,
};

/**
 * Stryker n'a que Paris : son runner impose `pool: "threads"`, où le fuseau appartient au process
 * et ne suit plus `env.TZ` — il le pose lui-même avant de lancer ses workers (`stryker.config.mjs`),
 * et le signale par `CMV_STRYKER`. Les tests de New York y tourneraient à Paris et y échoueraient.
 */
const byTimeZone =
  process.env.CMV_STRYKER == null
    ? {
        projects: [
          { extends: true, test: { name: "paris", ...paris } },
          { extends: true, test: newYork },
        ],
      }
    : paris;

export default defineConfig({
  test: {
    ...byTimeZone,
    coverage: {
      provider: "v8",
      reporter: ["text-summary", "lcov"],
      // `include` fait désormais ce que faisait `all` : rapporter aussi les fichiers qu'aucun test
      // n'importe. Sans lui, un module non testé disparaîtrait du lcov — et Sonar lit un fichier
      // absent comme 0 %, pas comme non mesuré (« Tranché en #57 »).
      include: ["src/**/*.ts"],
      // Chaque ligne a sa jumelle dans `sonar.coverage.exclusions`. Le baril de réexport n'a aucune
      // branche à couvrir. `src/type/**` n'y est plus : des types seuls ne produisent aucune ligne
      // dans le lcov, et un code exécutable qui y arriverait doit être mesuré.
      exclude: ["src/index.ts", "src/**/*.test.ts"],
    },
  },
});
