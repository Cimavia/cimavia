import type { PinoLogger } from "nestjs-pino";
import { describe, expect, it, vi } from "vitest";
import { MailDispatcher } from "./mail.dispatcher";
import type { MailMessage, MailService } from "./mail.service";

const MESSAGE: MailMessage = {
  to: "lea@example.com",
  subject: "Réinitialiser ton mot de passe",
  text: "texte",
  html: "<p>html</p>",
};

function dispatcherWith(send: (message: MailMessage) => Promise<boolean>) {
  const logger = { error: vi.fn() };
  const dispatcher = new MailDispatcher(
    logger as unknown as PinoLogger,
    {
      send,
    } as unknown as MailService,
  );
  return { dispatcher, logger };
}

describe("MailDispatcher", () => {
  /**
   * Le contrat de #924 : la requête ne paie pas l'envoi. Un serveur SMTP qui ne répond pas encore
   * ne retient pas `dispatch` — c'est ce qui rend la durée de la réponse indépendante de
   * l'existence du compte.
   */
  it("rend la main sans attendre l'envoi, que l'arrêt de l'application attend", async () => {
    let deliver: (sent: boolean) => void = () => undefined;
    const send = vi.fn(() => new Promise<boolean>((resolve) => (deliver = resolve)));
    const { dispatcher } = dispatcherWith(send);
    let settled = false;

    expect(dispatcher.dispatch(MESSAGE)).toBeUndefined();
    expect(send).toHaveBeenCalledExactlyOnceWith(MESSAGE);
    const waiting = dispatcher.onApplicationShutdown().then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    deliver(true);
    await waiting;
    expect(settled).toBe(true);
  });

  // `MailService.send` ne lève pas ; s'il le faisait un jour, personne n'attend plus la promesse.
  it("journalise un envoi qui lève malgré tout", async () => {
    const failure = new Error("transport détruit");
    const { dispatcher, logger } = dispatcherWith(() => Promise.reject(failure));

    dispatcher.dispatch(MESSAGE);
    await dispatcher.settled();

    expect(logger.error).toHaveBeenCalledExactlyOnceWith(
      { err: failure },
      "Échec d'un e-mail parti après la réponse",
    );
  });

  it("rend à `onSettled` ce qu'a rendu l'envoi", async () => {
    const { dispatcher } = dispatcherWith(() => Promise.resolve(false));
    const onSettled = vi.fn();

    dispatcher.dispatch(MESSAGE, onSettled);
    await dispatcher.settled();

    expect(onSettled).toHaveBeenCalledExactlyOnceWith(false);
  });
});
