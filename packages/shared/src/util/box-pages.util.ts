import type { CursorPage } from "../dto/cursor-page.schema";

/**
 * Une BOÎTE telle que le cache client la tient : les pages chargées, la plus RÉCENTE d'abord, puis
 * chaque page plus ancienne à mesure qu'on descend. Une boîte se lit de haut en bas, du plus
 * récemment touché au plus ancien — l'inverse d'un fil (`MessagePages`), qui se lit en remontant.
 * Deux boîtes aujourd'hui : les débriefs du coach (#201) et l'historique de ses rappels (#106).
 *
 * Forme des requêtes infinies de TanStack, redite ici comme `MessagePages` : `@cmv/shared` n'en
 * dépend pas.
 */
export type BoxPages<T> = {
  pages: readonly CursorPage<T>[];
  pageParams: readonly unknown[];
};

/**
 * La boîte à afficher : les pages bout à bout, chaque ligne UNE fois. Fait pour l'option `select`
 * de la requête infinie.
 *
 * Le doublon est le prix du curseur sur `updatedAt` : une ligne chargée en page 3 qu'on retouche
 * (un débrief que l'athlète complète, un rappel qu'on rouvre puis retraite) remonte en tête — la
 * relecture de la page 1 la rend, la page 3 encore en cache la garde. On garde la PREMIÈRE
 * occurrence : une ligne ne fait que remonter, celle du haut est donc la plus fraîche.
 */
export function boxOfPages<T extends { id: string }>(data: BoxPages<T>): T[] {
  const seen = new Set<string>();
  const box: T[] = [];
  for (const page of data.pages) {
    for (const item of page.items) {
      if (seen.has(item.id)) continue;
      seen.add(item.id);
      box.push(item);
    }
  }
  return box;
}

/**
 * Les options d'une requête infinie de boîte, hors clé : la première page sans curseur, chaque
 * suivante au `nextCursor` de la précédente, la boîte rendue à plat (`boxOfPages`). Les deux boîtes
 * les lisent sur le web comme sur mobile ; chaque hook n'y ajoute que sa clé et ses réglages
 * (sondage, `enabled`, `placeholderData`).
 *
 * `select` est `boxOfPages` LUI-MÊME, jamais une flèche qui l'appelle : les hooks rappellent cette
 * fonction à chaque rendu, et TanStack ne garde le résultat de `select` que tant que sa référence
 * ne change pas. Une flèche neuve referait la boîte à chaque rendu — un tableau neuf, que tout ce
 * qui le suit (`useNextBoxPage`, les mémos de l'écran) prendrait pour une liste qui a changé.
 */
export function boxPagesOptions<T extends { id: string }>(
  readPage: (before: string | null) => Promise<CursorPage<T>>,
) {
  return {
    queryFn: ({ pageParam }: { pageParam: string | null }) => readPage(pageParam),
    initialPageParam: null as string | null,
    getNextPageParam: (lastPage: CursorPage<T>) => lastPage.nextCursor,
    select: boxOfPages<T>,
  };
}
