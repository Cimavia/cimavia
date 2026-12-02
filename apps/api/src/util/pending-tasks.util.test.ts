import { describe, expect, it, vi } from "vitest";
import { PendingTasks } from "./pending-tasks.util";

/** Une promesse que le test résout ou rejette quand il le décide. */
function deferred() {
  let resolve: () => void = () => undefined;
  let reject: (error: unknown) => void = () => undefined;
  const promise = new Promise<void>((res, rej) => {
    resolve = res;
    reject = rej;
  });
  return { promise, resolve, reject };
}

describe("PendingTasks", () => {
  it("rend la main sans attendre la tâche, et `settled` l'attend", async () => {
    const tasks = new PendingTasks(() => undefined);
    const task = deferred();
    let settled = false;

    tasks.run(task.promise);
    const waiting = tasks.settled().then(() => {
      settled = true;
    });
    await Promise.resolve();
    expect(settled).toBe(false);

    task.resolve();
    await waiting;
    expect(settled).toBe(true);
  });

  it("confie un rejet à `onError`, et l'attente aboutit quand même", async () => {
    const onError = vi.fn();
    const tasks = new PendingTasks(onError);
    const failure = new Error("smtp injoignable");

    tasks.run(Promise.reject(failure));

    await expect(tasks.settled()).resolves.toBeUndefined();
    expect(onError).toHaveBeenCalledExactlyOnceWith(failure);
  });

  // Le journal lui-même peut casser : rien ne doit alors remonter en `unhandledRejection`.
  it("un `onError` qui lève ne fait pas échouer l'attente", async () => {
    const tasks = new PendingTasks(() => {
      throw new Error("journal indisponible");
    });

    tasks.run(Promise.reject(new Error("smtp injoignable")));

    await expect(tasks.settled()).resolves.toBeUndefined();
  });

  it("n'appelle pas `onError` pour une tâche qui aboutit", async () => {
    const onError = vi.fn();
    const tasks = new PendingTasks(onError);

    tasks.run(Promise.resolve("livré"));
    await tasks.settled();

    expect(onError).not.toHaveBeenCalled();
  });

  // Un instantané : ce qui part pendant l'attente n'est pas attendu (voir `settled`).
  it("n'attend pas une tâche lancée après le début de l'attente", async () => {
    const tasks = new PendingTasks(() => undefined);
    const first = deferred();
    tasks.run(first.promise);
    const waiting = tasks.settled();

    tasks.run(new Promise(() => undefined));
    first.resolve();

    await expect(waiting).resolves.toBeUndefined();
  });

  it("oublie une tâche aboutie : une attente suivante rend la main tout de suite", async () => {
    const tasks = new PendingTasks(() => undefined);
    tasks.run(Promise.resolve());
    await tasks.settled();

    await expect(tasks.settled()).resolves.toBeUndefined();
  });
});
