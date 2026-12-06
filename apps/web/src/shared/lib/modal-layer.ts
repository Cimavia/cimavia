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
 * Rend la fonction qui retire ce qu'ELLE a posé, et rien d'autre : un frère déjà inerte (un autre
 * panneau, l'écran d'une session perdue) le reste. Un élément ajouté à côté APRÈS l'ouverture n'est
 * pas couvert ; ce qui s'ajoute À L'INTÉRIEUR d'un frère éteint hérite, lui, de son inertie.
 */
export function inertOutside(element: HTMLElement): () => void {
  const touched: Element[] = [];
  for (let node = element; node !== document.body; ) {
    const parent = node.parentElement;
    if (parent == null) break;
    for (const sibling of parent.children) {
      if (
        sibling === node ||
        sibling.hasAttribute("inert") ||
        sibling.matches(LIVE_LAYER_SELECTOR)
      ) {
        continue;
      }
      sibling.setAttribute("inert", "");
      touched.push(sibling);
    }
    node = parent;
  }
  return () => {
    for (const sibling of touched) sibling.removeAttribute("inert");
  };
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
 * élément qui n'est pas rendu (`hidden`, `<details>` fermé), ni le bouton radio d'un groupe qui en
 * a un coché — Tab ne s'arrête que sur celui-là. Un bord mal lu laisserait le focus filer.
 */
function tabbablesIn(container: HTMLElement): HTMLElement[] {
  return [...container.querySelectorAll<HTMLElement>(TABBABLE)].filter(
    (candidate) =>
      candidate.tabIndex >= 0 &&
      candidate.closest("[inert]") == null &&
      isRendered(candidate) &&
      !isSkippedRadio(candidate, container),
  );
}

// jsdom ne connaît pas `checkVisibility` : tout y est rendu.
function isRendered(element: HTMLElement): boolean {
  return typeof element.checkVisibility !== "function" || element.checkVisibility();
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
