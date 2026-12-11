type Steps = Record<string, () => Promise<unknown>>;
type Results<T extends Steps> = { [K in keyof T]: Awaited<ReturnType<T[K]>> };

/**
 * Lance des étapes INDÉPENDANTES l'une après l'autre, dans l'ordre de leurs clés, et les tente
 * toutes même si l'une échoue (#944). Une seule qui lève les fait toutes échouer à la fin
 * (`AggregateError`), une fois les autres faites : l'appelant voit l'échec, et aucune étape n'a
 * attendu derrière une autre qui ne la concernait pas.
 *
 * Pour le tick : un rappel qui lève à chaque passage ne doit pas tenir en base, au-delà de ce que
 * la politique annonce, les données périmées que la suite du passage efface.
 */
export async function runEveryStep<T extends Steps>(
  steps: T,
  message: string,
): Promise<Results<T>> {
  const results: Partial<Record<keyof T, unknown>> = {};
  const failures: unknown[] = [];
  for (const [name, step] of Object.entries(steps)) {
    try {
      results[name as keyof T] = await step();
    } catch (error) {
      failures.push(error);
    }
  }
  if (failures.length > 0) throw new AggregateError(failures, message);
  return results as Results<T>;
}
