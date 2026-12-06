import {
  type MouseEvent,
  type ReactNode,
  type RefObject,
  useEffect,
  useLayoutEffect,
  useRef,
  useState,
} from "react";
import { useTranslation } from "react-i18next";
import { CmvResizeHandle } from "@/shared/component/CmvResizeHandle";
import { useViewportSize } from "@/shared/hook/useViewportSize";
import { inertOutside, wrapTab } from "@/shared/lib/modal-layer";
import { cn } from "@/shared/util/cn.util";
import { clamp } from "@/shared/util/resize.util";

// md = formulaire simple (exercice) ; lg = mise en page à deux colonnes (builder de séance).
type CmvPanelSize = "md" | "lg";

const SIZE_CLASSES: Record<CmvPanelSize, string> = {
  md: "max-w-xl",
  lg: "max-w-5xl",
};

/**
 * Les bornes d'une largeur réglable (#695) : au plus étroit, celle du panneau de la cloche ; au plus
 * large, la fenêtre moins une bande de fond — il faut encore pouvoir cliquer à côté pour fermer. La
 * bande l'emporte sur le minimum : une fenêtre plus étroite que les deux rétrécit le panneau.
 */
const PANEL_MIN_WIDTH = 320;
// Le délai de double-clic par défaut de Windows, le plus long des systèmes courants.
const DOUBLE_CLICK_MS = 500;
const BACKDROP_STRIP = 48;

type CmvPanelProps = {
  open: boolean;
  title: string;
  description?: string | undefined;
  onClose: () => void;
  children: ReactNode;
  // Zone d'actions en pied de panneau (Annuler / Enregistrer).
  footer?: ReactNode;
  size?: CmvPanelSize;
  /**
   * Largeur réglable, en px (#695) : le bord gauche devient une poignée. Les deux vont ensemble ;
   * sans elles, `size` décide, comme avant. Ramenée à la fenêtre au rendu, sans être réécrite.
   * `onWidthChange` n'est appelé qu'à la FIN d'un geste : le panneau suit le pointeur seul.
   */
  width?: number | undefined;
  onWidthChange?: ((width: number) => void) | undefined;
  /** Corps sans marge : pour une liste dont les lignes portent leur propre filet. */
  flush?: boolean | undefined;
};

/**
 * Les panneaux OUVERTS, du plus ancien au plus récent — pour qu'Échap ne ferme que celui du dessus.
 *
 * Deux panneaux peuvent se superposer : le panneau de détail d'une facture porte « Programmer un
 * rappel », qui ouvre le sien. Chacun posant son écouteur sur `window`, tous étaient appelés — et
 * annuler le rappel refermait aussi la facture qu'on lisait derrière. Un état de module plutôt
 * qu'un contexte : la pile décrit ce qui est à l'écran, pas ce qu'un arbre React contient, et deux
 * panneaux montés dans deux sous-arbres différents se superposent aussi bien.
 */
const openPanels: object[] = [];

/**
 * Panneau latéral (slide-over) — support des formulaires exercice / séance (cf. maquette). Modal
 * depuis #931 : voir `useModalPanel`.
 */
export function CmvPanel({
  open,
  title,
  description,
  onClose,
  children,
  footer,
  size = "md",
  width,
  onWidthChange,
  flush = false,
}: Readonly<CmvPanelProps>) {
  const { t } = useTranslation();
  /**
   * `onClose` est lu dans une ref plutôt que déclaré en dépendance : les appelants passent une
   * flèche en ligne, l'effet se relancerait donc à chaque rendu — et la pile serait redépilée puis
   * réempilée, plaçant sur le dessus un panneau que rien n'a rouvert. L'effet ne dépend ainsi que
   * de l'OUVERTURE, qui est exactement ce que la pile suit.
   */
  const onCloseRef = useRef(onClose);
  onCloseRef.current = onClose;
  const { rootRef, panelRef } = useModalPanel(open, onCloseRef);
  // La largeur pendant un glisser, avant d'être rendue à l'appelant : lui ne re-rend qu'à la fin.
  const [draftWidth, setDraftWidth] = useState<number | null>(null);
  // Refermé pendant un glisser (Échap, clic sur le fond) : la poignée part sans conclure, et son
  // brouillon ne doit pas rouvrir le panneau à une largeur que rien n'a retenue.
  useEffect(() => {
    if (!open) setDraftWidth(null);
  }, [open]);

  /**
   * Le second clic d'un double-clic appartient au geste qui a OUVERT le panneau — une carte de
   * séance, une ligne de liste. Le panneau vient de se poser sous le pointeur : ce clic tomberait
   * sur son fond ou sur « Annuler », et le refermerait aussitôt (#363). Il est absorbé, le temps
   * d'un double-clic ; ensuite, un double-clic dans le panneau agit comme partout. Au clavier,
   * `detail` vaut 0 : rien n'est absorbé.
   */
  const openedAt = useRef(0);
  function absorbOpeningGesture(event: MouseEvent) {
    if (event.detail < 2 || Date.now() - openedAt.current >= DOUBLE_CLICK_MS) return;
    event.stopPropagation();
    event.preventDefault();
  }

  // Avant la peinture : aucun clic ne peut tomber sur le panneau avant que sa fenêtre soit posée.
  useLayoutEffect(() => {
    if (open) openedAt.current = Date.now();
  }, [open]);

  if (!open) return null;

  const resizable =
    width == null || onWidthChange == null
      ? null
      : {
          width: draftWidth ?? width,
          onWidthDraft: setDraftWidth,
          onWidthChange: (next: number) => {
            setDraftWidth(null);
            onWidthChange(next);
          },
        };

  return (
    <div
      ref={rootRef}
      className="fixed inset-0 z-50 flex justify-end"
      onClickCapture={absorbOpeningGesture}
    >
      <button
        type="button"
        aria-label={t("common.close")}
        onClick={onClose}
        className="absolute inset-0 bg-cmv-bg-0/70"
      />
      {/* Un `<dialog>` OUVERT par son attribut, jamais par `showModal` : rendu en place, sous les
          toasts et la reconnexion (voir `modal-layer.ts`). `aria-modal` dit au lecteur d'écran que
          rien d'autre n'est atteignable ; un `aside` resterait une région annexe. `m-0` et la
          couleur héritée défont la feuille du navigateur, qui centre un dialogue et le peint en
          noir sur blanc. */}
      <dialog
        ref={panelRef}
        open
        aria-modal="true"
        aria-label={title}
        tabIndex={-1}
        className={cn(
          "relative m-0 flex h-full w-full flex-col border-cmv-border border-l bg-cmv-bg-1 text-[color:inherit] shadow-xl focus:outline-none",
          resizable == null && SIZE_CLASSES[size],
        )}
        // Bornée en CSS, aux mêmes bornes que la poignée : seul le panneau réglable lit la fenêtre.
        style={
          resizable == null
            ? undefined
            : {
                width: `min(${resizable.width}px, calc(100vw - ${BACKDROP_STRIP}px))`,
                minWidth: `min(${PANEL_MIN_WIDTH}px, calc(100vw - ${BACKDROP_STRIP}px))`,
              }
        }
      >
        {resizable == null ? null : <PanelWidthHandle {...resizable} />}
        <header className="flex flex-col gap-cmv-xs border-cmv-border border-b p-cmv-xl">
          <h2 className="text-cmv-title text-cmv-text-hi">{title}</h2>
          {description == null ? null : (
            <p className="text-cmv-caption text-cmv-text-mid">{description}</p>
          )}
        </header>

        <div className={cn("flex-1 overflow-y-auto", !flush && "p-cmv-xl")}>{children}</div>

        {footer == null ? null : (
          <footer className="flex justify-end gap-cmv-sm border-cmv-border border-t p-cmv-xl">
            {footer}
          </footer>
        )}
      </dialog>
    </div>
  );
}

/**
 * Ce qui rend le panneau MODAL (#931) : la pile des panneaux ouverts, Échap, l'écran derrière rendu
 * inerte, le focus qui entre puis revient, et Tab bouclé. Le fond cliquable ne retenait que la
 * souris : au clavier, Tab sortait du panneau et Entrée déclenchait les boutons de l'écran
 * recouvert. Pourquoi `inert` et pas `<dialog>` : voir `modal-layer.ts`.
 */
function useModalPanel(open: boolean, onCloseRef: RefObject<() => void>) {
  const rootRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDialogElement>(null);
  // L'identité de CETTE ouverture dans la pile : seul le panneau du dessus boucle Tab.
  const selfRef = useRef<object | null>(null);
  /**
   * Ce qui avait le focus DANS le panneau quand son effet a été défait. Le mode strict défait puis
   * rejoue l'effet d'un panneau monté ouvert : le focus rendu à l'opener entre les deux, le champ
   * `autoFocus` le perdait au profit du panneau.
   */
  const resumeRef = useRef<Focusable | null>(null);

  /**
   * Ce qui avait le focus quand le panneau s'est ouvert, lu AU RENDU qui l'ouvre : un champ
   * `autoFocus` du panneau le prend pendant le commit, avant tout effet, et passerait pour l'opener.
   * Le double rendu du mode strict relit la même valeur.
   */
  const opener = useRef<Focusable | null>(null);
  const wasOpen = useRef(false);
  if (open !== wasOpen.current) {
    wasOpen.current = open;
    if (open) opener.current = focusedElement();
  }

  // Échap ferme le panneau. Effet monté seulement quand le panneau est ouvert.
  useEffect(() => {
    if (!open) return;
    // Une identité propre à CETTE ouverture — deux panneaux se distinguent par leur objet.
    const self = {};
    selfRef.current = self;
    openPanels.push(self);

    /**
     * Seulement depuis le panneau — ou d'un focus perdu, retombé sur `body` : Échap dans une fenêtre
     * posée par-dessus (la reconnexion, « Enregistrer les modifications ? ») est à elle, et fermait
     * aussi le panneau caché derrière.
     *
     * Et jamais d'un panneau rendu inerte : la reconnexion, ou `RoleGate` sous une session perdue,
     * éteignent l'écran qui le porte, ce qui fait justement retomber le focus sur `body`. Échap
     * lançait alors la garde de fermeture du panneau caché, par-dessus la reconnexion.
     */
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "Escape" || event.defaultPrevented || openPanels.at(-1) !== self) return;
      const root = rootRef.current;
      if (root?.closest("[inert]") != null) return;
      const target = event.target;
      if (target === document.body || (target instanceof Node && root?.contains(target))) {
        onCloseRef.current();
      }
    };
    window.addEventListener("keydown", onKeyDown);

    return () => {
      window.removeEventListener("keydown", onKeyDown);
      // Inscrit par CETTE ouverture et retiré une seule fois : l'index est toujours trouvé.
      openPanels.splice(openPanels.lastIndexOf(self), 1);
    };
  }, [open, onCloseRef]);

  /**
   * L'écran derrière devient inerte, le focus entre, Tab boucle, et le focus revient à l'opener à
   * la fermeture. Effet de MISE EN PAGE : sa remise en état passe pendant le commit qui ferme, si
   * bien qu'un appelant qui focalise lui-même après un `flushSync` (la cloche) trouve l'écran déjà
   * rendu au clavier.
   *
   * Tab s'écoute sur le panneau lui-même, et seul celui du dessus le boucle : le second panneau vit
   * DANS le premier, son Tab remonte jusqu'à lui.
   */
  useLayoutEffect(() => {
    if (!open) return;
    // Ouvert, le `<dialog>` est rendu, et React pose ses `ref` avant les effets de mise en page.
    const panel = panelRef.current as HTMLDialogElement;
    // Son parent est la racine du panneau, fond compris : tout le reste s'éteint.
    const release = inertOutside(panel.parentElement);
    openers.set(panel, opener.current);
    const resume = resumeRef.current;
    resumeRef.current = null;
    if (resume != null && panel.contains(resume)) resume.focus();
    if (!panel.contains(document.activeElement)) panel.focus();
    const back = opener.current;
    const trapTab = (event: KeyboardEvent) => {
      if (event.key !== "Tab" || event.defaultPrevented || openPanels.at(-1) !== selfRef.current) {
        return;
      }
      if (wrapTab(panel, event.shiftKey)) event.preventDefault();
    };
    panel.addEventListener("keydown", trapTab);
    return () => {
      panel.removeEventListener("keydown", trapTab);
      const active = document.activeElement;
      resumeRef.current = panel.contains(active) ? (active as Focusable) : null;
      release();
      giveFocusBack(back);
    };
  }, [open]);

  return { rootRef, panelRef };
}

/**
 * Rend le focus à l'opener, et le rend encore une fois le commit fini s'il s'est perdu entre-temps.
 * React défait le panneau AVANT ses enfants : un `<dialog>` qu'il porte, ouvert en `showModal`
 * (« Enregistrer les modifications ? »), est encore dans la couche supérieure quand ce nettoyage
 * passe, et le navigateur refuse tout focus hors de lui. Le dialogue parti, le focus tombait sur
 * `body`. Le second essai ne vient que dans ce cas : un appelant qui a placé le focus lui-même (la
 * cloche) le garde.
 */
function giveFocusBack(opener: Focusable | null) {
  returnTarget(opener)?.focus();
  queueMicrotask(() => {
    if (document.activeElement === document.body) returnTarget(opener)?.focus();
  });
}

/** Ce qui prend le focus : un élément HTML ou SVG — tous deux ont `focus()`. */
type Focusable = Element & HTMLOrSVGElement;

// Seul un élément focalisable peut avoir le focus ; sans focus, `null`.
function focusedElement(): Focusable | null {
  return document.activeElement as Focusable | null;
}

/**
 * Ce qui a ouvert chaque panneau, par son `<dialog>`. Un panneau peut en REMPLACER un autre : la
 * séance planifiée monte un panneau « chargement », puis le vrai à l'arrivée des données. Le second
 * s'ouvre le focus sur le premier, qui disparaît ; c'est l'opener du premier qu'il faut lui rendre.
 */
const openers = new WeakMap<Element, Focusable | null>();

/**
 * Où rendre le focus : l'opener s'il est encore là, sinon celui du panneau qui le contenait, et
 * ainsi de suite. `closest` marche aussi dans un sous-arbre détaché. Un opener démonté sans panneau
 * (la ligne supprimée, la bascule de la cloche) : rien à rendre.
 */
function returnTarget(opener: Focusable | null): Focusable | null | undefined {
  let candidate: Focusable | null | undefined = opener;
  while (candidate != null && !candidate.isConnected) {
    const panel: Element | null = candidate.closest('dialog[aria-modal="true"]');
    candidate = panel == null ? null : openers.get(panel);
  }
  return candidate;
}

type PanelWidthHandleProps = {
  width: number;
  onWidthDraft: (width: number) => void;
  onWidthChange: (width: number) => void;
};

/**
 * La poignée du bord gauche, à part pour que SEUL un panneau réglable suive la fenêtre : la cloche
 * monte le sien en permanence, les autres usages n'ont pas à se re-rendre à chaque redimensionnement.
 */
function PanelWidthHandle({ width, onWidthDraft, onWidthChange }: Readonly<PanelWidthHandleProps>) {
  const viewport = useViewportSize();
  const maxWidth = viewport.width - BACKDROP_STRIP;
  const minWidth = Math.min(PANEL_MIN_WIDTH, maxWidth);

  return (
    <CmvResizeHandle
      axis="x"
      size={clamp(width, minWidth, maxWidth)}
      min={minWidth}
      max={maxWidth}
      onResize={onWidthDraft}
      onResizeEnd={onWidthChange}
      className="-left-1 absolute inset-y-0 z-10"
    />
  );
}
