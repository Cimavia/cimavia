/**
 * Ce qu'il faut à un calque MODAL rendu en place, sans `<dialog>` (#931) : rendre inerte ce qui
 * l'entoure, et boucler la tabulation sur lui.
 *
 * `showModal` aurait fait les deux sans code, mais il pose le calque dans la couche supérieure du
 * navigateur, au-dessus de tout `z-index` : les toasts y passaient dessous, inertes, et la fenêtre
 * de reconnexion — rendue après lui — n'y répondait plus.
 */

/**
 * Un calque posé dans `body` qui reste actif sous un panneau ouvert : les toasts, la fenêtre de
 * reconnexion. À étaler sur son élément racine.
 */
export const LIVE_LAYER = { "data-live-layer": "" } as const;

const LIVE_LAYER_SELECTOR = "[data-live-layer]";

/**
 * Rend inerte tout ce qui entoure `element` : à chaque niveau, en remontant jusqu'à `body`, ses
 * frères. Le calque reste donc rendu là où il vit — sous un écran que `RoleGate` rend inerte, il
 * l'est avec lui —, et un second panneau, monté DANS le premier, n'éteint que le reste du premier.
 *
 * Rend la fonction qui lâche ce qu'ELLE tient, et rien d'autre : un frère que deux calques éteignent
 * ne se rallume qu'au départ du dernier, quel que soit l'ordre des fermetures ; un frère déjà rendu
 * inerte par autre chose (l'écran d'une session perdue) n'est pas à eux et le reste. Un élément
 * ajouté à côté APRÈS l'ouverture n'est pas couvert ; ce qui s'ajoute À L'INTÉRIEUR d'un frère
 * éteint hérite, lui, de son inertie.
 */
export function inertOutside(element: Element | null): () => void {
  const held: Element[] = [];
  // Un élément absent — un `ref` pas encore posé — ou détaché n'a rien autour à éteindre.
  let node = element;
  while (node?.parentElement != null && node !== document.body) {
    const parent = node.parentElement;
    for (const sibling of parent.children) {
      if (sibling !== node && !sibling.matches(LIVE_LAYER_SELECTOR) && hold(sibling)) {
        held.push(sibling);
      }
    }
    node = parent;
  }
  return () => {
    for (const sibling of held) letGo(sibling);
  };
}

/**
 * Combien de calques tiennent chaque élément éteint. Sans ce compte, le premier calque à se fermer
 * rallumait ce que le second éteignait encore — le second l'avait trouvé inerte et passé.
 */
const holds = new WeakMap<Element, number>();

/** Éteint `element` pour un calque de plus ; `false` s'il l'était déjà par autre chose. */
function hold(element: Element): boolean {
  const count = holds.get(element);
  if (count == null) {
    if (element.hasAttribute("inert")) return false;
    element.setAttribute("inert", "");
  }
  holds.set(element, (count ?? 0) + 1);
  return true;
}

// `held` ne contient que des éléments comptés par `hold`.
function letGo(element: Element) {
  const left = (holds.get(element) as number) - 1;
  if (left > 0) {
    holds.set(element, left);
    return;
  }
  holds.delete(element);
  element.removeAttribute("inert");
}

const TABBABLE = [
  "a[href]",
  "audio[controls]",
  "video[controls]",
  "iframe",
  "summary",
  "button:not([disabled])",
  "input:not([disabled]):not([type='hidden'])",
  "select:not([disabled])",
  "textarea:not([disabled])",
  "[contenteditable]:not([contenteditable='false'])",
  "[tabindex]",
].join(",");

/**
 * Ce que Tab atteint dans `container`, dans l'ordre du document : ni un sous-arbre inerte, ni un
 * élément qui n'est pas rendu (`hidden`, `<details>` fermé, `visibility: hidden`), ni le bouton
 * radio d'un groupe qui en a un coché — Tab ne s'arrête que sur celui-là. Un bord mal lu laisserait
 * le focus filer.
 */
function tabbablesIn(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (candidate) =>
      inTabOrder(candidate) &&
      candidate.closest("[inert]") == null &&
      isRendered(candidate) &&
      !isSkippedRadio(candidate, container),
  );
}

/**
 * Sans attribut `tabindex`, ce que retient `TABBABLE` est atteignable par nature — Chrome rend
 * pourtant `tabIndex === -1` pour un `<audio controls>`, un `<video controls>` ou un
 * `contenteditable`, et le dernier champ du panneau n'était plus un bord.
 */
function inTabOrder(element: HTMLElement): boolean {
  return !element.hasAttribute("tabindex") || element.tabIndex >= 0;
}

/**
 * Sans option, `checkVisibility` tient pour visible un élément en `visibility: hidden`, que Tab
 * saute. jsdom ne connaît pas `checkVisibility` : tout y est rendu.
 */
function isRendered(element: HTMLElement): boolean {
  return (
    typeof element.checkVisibility !== "function" ||
    element.checkVisibility({ visibilityProperty: true, checkVisibilityCSS: true })
  );
}

function isSkippedRadio(element: HTMLElement, container: HTMLElement): boolean {
  if (!(element instanceof HTMLInputElement) || element.type !== "radio" || element.checked) {
    return false;
  }
  if (element.name === "") return false;
  return [...container.querySelectorAll<HTMLInputElement>('input[type="radio"]:checked')].some(
    (radio) => radio.name === element.name,
  );
}

/**
 * Boucle Tab et Maj+Tab sur `container` : du dernier élément au premier, et inversement. Rend
 * `true` quand elle a pris le geste en charge — l'appelant empêche alors celui du navigateur. Seuls
 * les bords le sont : entre eux, le navigateur avance seul. Sans rien à atteindre, le focus reste
 * où il est.
 *
 * L'inertie suffirait au navigateur — hors du calque, rien n'est atteignable —, mais Tab passerait
 * par sa barre d'adresse avant de revenir au premier champ. Le calque lui-même (`tabIndex={-1}`,
 * focalisé à l'ouverture) compte comme un bord : Maj+Tab y mène au dernier élément.
 */
export function wrapTab(container: HTMLElement, backwards: boolean): boolean {
  const tabbables = tabbablesIn(container);
  const first = tabbables.at(0);
  const last = tabbables.at(-1);
  if (first == null || last == null) return true;
  const active = document.activeElement;
  if (backwards && (active === first || active === container)) {
    last.focus();
    return true;
  }
  if (!backwards && active === last) {
    first.focus();
    return true;
  }
  return false;
}
