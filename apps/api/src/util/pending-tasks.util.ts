/**
 * Ce qu'une requête lance sans l'attendre (#350, #924) : un push, un e-mail. La requête rend sa
 * réponse, la tâche continue — et quelqu'un doit encore savoir qu'elle est en route.
 *
 * - **Un rejet est rattrapé** : plus personne n'attend la promesse, il deviendrait une
 *   `unhandledRejection`, qui arrête le process. Il est confié à `onError` (le journal de
 *   l'appelant : Pino → Axiom, et Sentry par son intégration Pino). Un `onError` qui lève à son
 *   tour ne casse rien non plus : l'attente de `settled` doit aboutir.
 * - **Chaque tâche est suivie jusqu'à son terme**, pour l'arrêt de l'API et pour les tests
 *   (`settled`).
 */
export class PendingTasks {
  private readonly tasks = new Set<Promise<void>>();

  constructor(private readonly onError: (error: unknown) => void) {}

  run(task: Promise<unknown>): void {
    const tracked: Promise<void> = task
      .then(
        () => undefined,
        (error: unknown) => this.onError(error),
      )
      .catch(() => undefined)
      .finally(() => this.tasks.delete(tracked));
    this.tasks.add(tracked);
  }

  /**
   * Attend que ce qui est DÉJÀ parti aboutisse ou échoue. Une suite de tests s'en sert avant
   * d'affirmer qu'un envoi est parti, ou surtout qu'il ne l'est PAS : sans elle, un non-envoi se
   * lirait avant l'envoi.
   *
   * Un instantané, pas « jusqu'à ce que plus rien ne soit en route » : à l'arrêt, Nest détruit les
   * modules AVANT de fermer le serveur HTTP, et sous trafic une attente qui recommencerait tant
   * qu'arrivent des tâches ne rendrait jamais la main.
   */
  async settled(): Promise<void> {
    await Promise.all(this.tasks);
  }
}
