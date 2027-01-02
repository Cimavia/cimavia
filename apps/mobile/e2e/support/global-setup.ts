import { inspect } from "node:util";
import { resolveLocale } from "@cmv/shared";
import {
  assertOneDevice,
  buildApk,
  deviceLanguages,
  installApk,
  pinTimeZone,
  relayAdbServer,
  reverseApiPort,
  uninstallApk,
  waitForDevice,
} from "./device";
import { DEVICE_LOCALE_ENV } from "./env";

/**
 * Avant les parcours : l'appareil et son fuseau, puis la build, puis son installation. L'API de
 * test, elle, est déjà là — Playwright démarre ses `webServer` AVANT ce global setup.
 *
 * `CMV_E2E_SKIP_BUILD=1` réinstalle la dernière build sans la refaire : une relance ne paie pas
 * 5 à 10 minutes de Gradle quand seuls les flux ou le seed ont changé.
 *
 * Chaque étape faite inscrit de quoi la défaire, et le teardown les défait toutes, dans l'ordre
 * inverse, même si l'une échoue. Un build qui casse défait donc ce qui l'a précédé : Playwright ne
 * reçoit le teardown qu'en cas de succès, et l'émulateur du poste resterait sinon sur le fuseau de
 * la suite, sa détection automatique coupée.
 */
export default async function globalSetup(): Promise<() => Promise<void>> {
  const undo: Array<() => Promise<void>> = [];
  const teardown = async () => {
    const failures: unknown[] = [];
    // La liaison adb peut être coupée à cet instant : sans attendre son retour, le nettoyage ferait
    // échouer une suite verte. Un appareil parti pour de bon se dira étape par étape, ci-dessous.
    if (undo.length > 0) await waitForDevice(0).catch(() => undefined);
    for (const step of [...undo].reverse()) {
      try {
        await step();
      } catch (error) {
        failures.push(error);
      }
    }
    // Les erreurs vont dans le message : le rapport de Playwright n'affiche que lui, et un
    // `AggregateError` nu ne dirait pas quelle étape n'a pas été défaite (#899).
    if (failures.length > 0) {
      const causes = failures.map((failure) =>
        failure instanceof Error ? failure.message : inspect(failure),
      );
      throw new AggregateError(
        failures,
        `teardown e2e mobile incomplet :\n- ${causes.join("\n- ")}`,
      );
    }
  };

  try {
    const relay = await relayAdbServer();
    if (relay != null) undo.push(relay.close);
    await assertOneDevice();
    // Avant connexion, l'app parle la langue de l'appareil, que la suite ne touche pas (#88) : les
    // specs y prennent les libellés de ces écrans. Posée ici, elle atteint les workers, lancés après.
    process.env[DEVICE_LOCALE_ENV] = resolveLocale(null, await deviceLanguages());
    undo.push(await pinTimeZone());
    if (process.env.CMV_E2E_SKIP_BUILD !== "1") await buildApk();
    // Inscrit AVANT l'installation : une installation interrompue se retire aussi.
    undo.push(uninstallApk);
    await installApk();
    undo.push(await reverseApiPort());
  } catch (error) {
    // L'erreur du setup est celle qui compte : celles du nettoyage n'y ajoutent que du bruit.
    await teardown().catch(() => undefined);
    throw error;
  }
  return teardown;
}
