import { type Account, PASSWORD, Seed } from "@cmv/e2e/seed";
import { test as base } from "@playwright/test";
import { linkApiPort } from "./device";
import { API_URL } from "./env";
import { beforeLoginLabel, label } from "./i18n";
import { runFlow } from "./maestro";

/** Joue un flux de `e2e/flows/` sur l'appareil, avec ses variables. */
type Flow = (flow: string, vars: Record<string, string>) => Promise<void>;

/**
 * Le `test` des parcours : un jeu de données propre à chaque test, posé par l'API, dont les
 * sessions HTTP se ferment avec lui. Pas de navigateur : l'écran, c'est Maestro (`flow`).
 */
export const test = base.extend<{ seed: Seed; flow: Flow }>({
  seed: async ({ playwright }, use) => {
    const seed = new Seed(playwright.request, {
      apiUrl: API_URL,
      seriesName: label("block.preset.series"),
    });
    await use(seed);
    await seed.dispose();
  },
  // Le flux meurt avec son test. Un test expiré, Playwright passe à la relance ou au suivant : un
  // Maestro resté vivant y piloterait encore l'appareil, deux flux sur un écran.
  //
  // Le lien vers l'API est reposé avant chaque flux : une connexion adb qui saute en cours de suite
  // l'emporte, et tous les parcours suivants échoueraient sur l'écran de connexion, retry compris
  // (#899). Le global setup garde le sien, qui porte le nettoyage.
  // biome-ignore lint/correctness/noEmptyPattern: Playwright exige un premier argument déstructuré.
  flow: async ({}, use, testInfo) => {
    const controller = new AbortController();
    await use(async (flow, vars) => {
      await linkApiPort();
      await runFlow(testInfo, flow, vars, controller.signal);
    });
    controller.abort();
  },
});

export { expect } from "@playwright/test";

/**
 * Ce que le sous-flux `common/login.yaml` attend : le compte, et les libellés de l'écran — dans la
 * langue de l'appareil, celle d'avant connexion (#88).
 */
export function loginVars(account: Account): Record<string, string> {
  return {
    EMAIL: account.email,
    PASSWORD,
    EMAIL_LABEL: beforeLoginLabel("common.email"),
    PASSWORD_LABEL: beforeLoginLabel("common.password"),
    LOGIN_SUBMIT: beforeLoginLabel("auth.login.submit"),
  };
}
