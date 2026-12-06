import { fireEvent } from "@testing-library/react";
import { StrictMode, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { describe, expect, it, onTestFinished, vi } from "vitest";
import { LIVE_LAYER } from "@/shared/lib/modal-layer";
import { renderWithProviders } from "../../../test/render";
import { CmvPanel } from "./CmvPanel";

const OUTER = "Facture d'août";
const INNER = "Programmer un rappel";

/**
 * Deux panneaux superposés, montés comme ils le sont en vrai : l'intérieur vit DANS l'arbre de
 * l'extérieur, comme `ScheduleReminderButton` dans le panneau de détail d'une facture.
 */
function NestedPanels({ onOuterClose }: Readonly<{ onOuterClose: () => void }>) {
  const [innerOpen, setInnerOpen] = useState(false);

  return (
    <CmvPanel open title={OUTER} onClose={onOuterClose}>
      <button type="button" onClick={() => setInnerOpen(true)}>
        Ouvrir le rappel
      </button>
      <CmvPanel open={innerOpen} title={INNER} onClose={() => setInnerOpen(false)}>
        <p>Note du rappel</p>
      </CmvPanel>
    </CmvPanel>
  );
}

describe("CmvPanel", () => {
  it("ne rend rien tant qu'il est fermé", () => {
    const { queryByRole } = renderWithProviders(
      <CmvPanel open={false} title={OUTER} onClose={() => {}}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    expect(queryByRole("dialog", { name: OUTER })).toBeNull();
  });

  it("ferme sur Échap quand il est seul", async () => {
    const onClose = vi.fn();
    const { user } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={onClose}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    await user.keyboard("{Escape}");

    expect(onClose).toHaveBeenCalledOnce();
  });

  it("ferme au clic sur le fond", async () => {
    const onClose = vi.fn();
    const { user, getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={onClose}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    await user.click(getByRole("button", { name: "common.close" }));

    expect(onClose).toHaveBeenCalledOnce();
  });

  /**
   * Ouvert au premier clic d'un double-clic, il se pose sous le pointeur : le second clic ne doit
   * ni toucher son fond ni ce qu'il porte (#363). Passé le délai d'un double-clic, tout agit.
   */
  it("absorbe le second clic du double-clic qui l'a ouvert", () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    onTestFinished(() => {
      vi.useRealTimers();
    });
    const onClose = vi.fn();
    const onCancel = vi.fn();
    const { getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={onClose}>
        <button type="button" onClick={onCancel}>
          Annuler
        </button>
      </CmvPanel>,
    );
    const backdrop = getByRole("button", { name: "common.close" });
    const cancel = getByRole("button", { name: "Annuler" });

    fireEvent.click(backdrop, { detail: 2 });
    fireEvent.click(cancel, { detail: 2 });
    expect(onClose).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();

    vi.setSystemTime(Date.now() + 500);
    fireEvent.click(cancel, { detail: 2 });
    fireEvent.click(backdrop, { detail: 2 });
    expect(onCancel).toHaveBeenCalledOnce();
    expect(onClose).toHaveBeenCalledOnce();
  });

  it("ferme sur un clic simple, ou au clavier, dès son ouverture", () => {
    const onClose = vi.fn();
    const { getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={onClose}>
        <p>Contenu</p>
      </CmvPanel>,
    );
    const backdrop = getByRole("button", { name: "common.close" });

    fireEvent.click(backdrop, { detail: 1 });
    fireEvent.click(backdrop, { detail: 0 });

    expect(onClose).toHaveBeenCalledTimes(2);
  });

  /**
   * LE cas qui justifie la pile. Sans elle, les deux panneaux posent leur écouteur sur `window`,
   * les deux sont appelés, et annuler le rappel referme la facture qu'on lisait derrière.
   */
  it("ne ferme que le panneau du dessus quand deux se superposent", async () => {
    const onOuterClose = vi.fn();
    const { user, getByRole, queryByRole } = renderWithProviders(
      <NestedPanels onOuterClose={onOuterClose} />,
    );

    await user.click(getByRole("button", { name: "Ouvrir le rappel" }));
    expect(getByRole("dialog", { name: INNER })).toBeTruthy();

    await user.keyboard("{Escape}");

    // Le rappel est parti…
    expect(queryByRole("dialog", { name: INNER })).toBeNull();
    // …et la facture est restée.
    expect(onOuterClose).not.toHaveBeenCalled();
    expect(getByRole("dialog", { name: OUTER })).toBeTruthy();
  });

  it("rend Échap au panneau du dessous une fois celui du dessus refermé", async () => {
    const onOuterClose = vi.fn();
    const { user, getByRole } = renderWithProviders(<NestedPanels onOuterClose={onOuterClose} />);

    await user.click(getByRole("button", { name: "Ouvrir le rappel" }));
    await user.keyboard("{Escape}{Escape}");

    // Le second Échap trouve la pile dépilée : c'est la facture qui répond.
    expect(onOuterClose).toHaveBeenCalledOnce();
  });

  /**
   * Les appelants passent tous une flèche EN LIGNE à `onClose`. Si l'effet en dépendait, chaque
   * rendu dépilerait puis réempilerait le panneau — et un panneau que rien n'a rouvert repasserait
   * devant celui du dessus.
   */
  it("garde son rang dans la pile quand le panneau du dessous se re-rend", async () => {
    const onOuterClose = vi.fn();

    function ReRendering() {
      const [, bump] = useState(0);
      return (
        <>
          <button type="button" onClick={() => bump((count) => count + 1)}>
            Re-rendre
          </button>
          <NestedPanels onOuterClose={onOuterClose} />
        </>
      );
    }

    const { user, getByRole, queryByRole } = renderWithProviders(<ReRendering />);

    await user.click(getByRole("button", { name: "Ouvrir le rappel" }));
    // `fireEvent` et non `user.click` : le bouton est derrière le panneau, inerte dans un
    // navigateur (#931). Seul le re-rendu compte ici ; le focus reste dans le panneau du dessus.
    fireEvent.click(getByRole("button", { name: "Re-rendre" }));
    await user.keyboard("{Escape}");

    expect(queryByRole("dialog", { name: INNER })).toBeNull();
    expect(onOuterClose).not.toHaveBeenCalled();
  });
});

describe("CmvPanel — la largeur réglable (#695)", () => {
  // Les huit usages d'avant n'en passent pas : ni poignée, ni largeur imposée.
  it("n'a pas de poignée sans largeur", () => {
    const { queryByRole, getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    expect(queryByRole("separator")).toBeNull();
    expect(getByRole("dialog", { name: OUTER })).toHaveClass("max-w-xl");
  });

  it("s'élargit par la poignée de son bord gauche", async () => {
    const onWidthChange = vi.fn();
    const { user, getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}} width={576} onWidthChange={onWidthChange}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    expect(getByRole("separator")).toHaveAttribute("aria-valuenow", "576");
    getByRole("separator").focus();
    await user.keyboard("{ArrowLeft}");

    expect(onWidthChange).toHaveBeenCalledWith(592);
  });

  // Enregistrée sur un grand écran : ramenée à la fenêtre (1024 px sous jsdom), fond compris.
  it("ramène une largeur trop grande à la fenêtre", () => {
    const { getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}} width={2000} onWidthChange={() => {}}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    expect(getByRole("separator")).toHaveAttribute("aria-valuenow", String(window.innerWidth - 48));
  });

  // Le panneau suit le pointeur seul : l'appelant n'apprend la largeur qu'au relâchement.
  it("ne rend la largeur qu'à la fin du geste", () => {
    const onWidthChange = vi.fn();
    const { getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}} width={576} onWidthChange={onWidthChange}>
        <p>Contenu</p>
      </CmvPanel>,
    );
    const edge = getByRole("separator");

    fireEvent.pointerDown(edge, { button: 0, buttons: 1, pointerId: 1, clientX: 500 });
    fireEvent.pointerMove(edge, { buttons: 1, pointerId: 1, clientX: 400 });
    expect(edge).toHaveAttribute("aria-valuenow", "676");
    expect(onWidthChange).not.toHaveBeenCalled();

    fireEvent.pointerUp(edge, { pointerId: 1 });
    expect(onWidthChange).toHaveBeenCalledExactlyOnceWith(676);
  });

  // Plus étroite que le minimum et la bande de fond réunis : la bande reste, le panneau cède.
  it("garde une bande de fond dans une fenêtre étroite", () => {
    const innerWidth = window.innerWidth;
    window.innerWidth = 300;
    onTestFinished(() => {
      window.innerWidth = innerWidth;
    });
    const { getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}} width={576} onWidthChange={() => {}}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    expect(getByRole("separator")).toHaveAttribute("aria-valuenow", "252");
    expect(getByRole("separator")).toHaveAttribute("aria-valuemin", "252");
  });

  it("rend son corps sans marge sur demande", () => {
    const { getByText } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}} flush>
        <p>Contenu</p>
      </CmvPanel>,
    );

    expect(getByText("Contenu").parentElement).not.toHaveClass("p-cmv-xl");
  });
});

/**
 * Un écran derrière, son bouton qui ouvre le panneau, et un panneau à deux champs : ce que la revue
 * de #929 a joué au clavier — Tab jusqu'à « Dupliquer » dans le bandeau, Entrée (#931).
 */
function Screen({ autoFocus = false }: Readonly<{ autoFocus?: boolean }>) {
  const [open, setOpen] = useState(false);

  return (
    <>
      <button type="button">Dupliquer</button>
      <button type="button" onClick={() => setOpen(true)}>
        Ouvrir
      </button>
      <CmvPanel open={open} title={OUTER} onClose={() => setOpen(false)}>
        {/* biome-ignore lint/a11y/noAutofocus: le cas éprouvé — un champ du panneau qui prend le focus. */}
        <input aria-label="Premier" autoFocus={autoFocus} />
        <button type="button">Dernier</button>
      </CmvPanel>
    </>
  );
}

describe("CmvPanel — modal (#931)", () => {
  async function openPanel(autoFocus = false) {
    const view = renderWithProviders(<Screen autoFocus={autoFocus} />);
    await view.user.click(view.getByRole("button", { name: "Ouvrir" }));
    return view;
  }

  it("s'annonce comme une fenêtre modale", async () => {
    const { getByRole } = await openPanel();

    expect(getByRole("dialog", { name: OUTER })).toHaveAttribute("aria-modal", "true");
  });

  it("prend le focus à l'ouverture", async () => {
    const { getByRole } = await openPanel();

    expect(getByRole("dialog", { name: OUTER })).toHaveFocus();
  });

  it("laisse le focus au champ qui le prend de lui-même", async () => {
    const { getByRole } = await openPanel(true);

    expect(getByRole("textbox", { name: "Premier" })).toHaveFocus();
  });

  it("boucle Tab du dernier élément au premier, et Maj+Tab du premier au dernier", async () => {
    const { user, getByRole } = await openPanel();
    const first = getByRole("textbox", { name: "Premier" });
    const last = getByRole("button", { name: "Dernier" });

    await user.tab();
    expect(first).toHaveFocus();
    await user.tab();
    expect(last).toHaveFocus();
    await user.tab();
    expect(first).toHaveFocus();
    await user.tab({ shift: true });
    expect(last).toHaveFocus();
  });

  it("mène Maj+Tab du panneau lui-même au dernier élément", async () => {
    const { user, getByRole } = await openPanel();

    await user.tab({ shift: true });

    expect(getByRole("button", { name: "Dernier" })).toHaveFocus();
  });

  it("garde le focus dans un panneau sans rien à atteindre", async () => {
    const view = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}}>
        <p>Contenu</p>
      </CmvPanel>,
    );

    await view.user.tab();

    expect(view.getByRole("dialog", { name: OUTER })).toHaveFocus();
  });

  /**
   * jsdom ne connaît pas `inert` : il pose l'attribut sans rien en tirer. Le navigateur, lui, retire
   * ce qu'il couvre du clavier et des lecteurs d'écran — c'est l'attribut qui s'éprouve ici.
   */
  it("rend l'écran derrière inerte, puis le rend à la fermeture", async () => {
    const { user, getByRole } = await openPanel();
    const behind = getByRole("button", { name: "Dupliquer" });

    expect(behind.closest("[inert]")).not.toBeNull();
    expect(getByRole("dialog", { name: OUTER }).closest("[inert]")).toBeNull();

    await user.keyboard("{Escape}");

    expect(behind.closest("[inert]")).toBeNull();
  });

  it("rend le focus à ce qui l'a ouvert", async () => {
    const { user, getByRole } = await openPanel();
    // Le focus parti dans un champ, qui disparaît avec le panneau.
    await user.tab();

    await user.keyboard("{Escape}");

    expect(getByRole("button", { name: "Ouvrir" })).toHaveFocus();
  });

  // Les toasts restent lisibles, et se ferment, au-dessus d'un panneau ouvert.
  it("laisse actifs les toasts", async () => {
    await openPanel();

    expect(document.querySelector("[aria-live]")?.closest("[inert]")).toBeNull();
  });

  it("n'éteint, sous deux panneaux, que le reste de celui du dessous", async () => {
    const { user, getByRole } = renderWithProviders(<NestedPanels onOuterClose={() => {}} />);
    const opener = getByRole("button", { name: "Ouvrir le rappel" });
    opener.focus();
    await user.click(opener);

    expect(opener.closest("[inert]")).not.toBeNull();
    expect(getByRole("dialog", { name: INNER }).closest("[inert]")).toBeNull();

    await user.keyboard("{Escape}");

    expect(opener.closest("[inert]")).toBeNull();
    expect(opener).toHaveFocus();
  });
});

describe("CmvPanel — modal (#931), cas de bord", () => {
  /**
   * La séance planifiée monte un panneau « chargement », puis le vrai à l'arrivée des données : le
   * second s'ouvre le focus sur le premier, qui disparaît.
   */
  it("rend le focus à l'opener d'un panneau qu'il a remplacé", async () => {
    function Swap() {
      const [step, setStep] = useState<"closed" | "loading" | "loaded">("closed");
      return (
        <>
          <button type="button" onClick={() => setStep("loading")}>
            Ouvrir
          </button>
          {step === "loading" ? (
            <CmvPanel key="loading" open title={OUTER} onClose={() => setStep("closed")}>
              <button type="button" onClick={() => setStep("loaded")}>
                Charger
              </button>
            </CmvPanel>
          ) : null}
          {step === "loaded" ? (
            <CmvPanel key="loaded" open title={OUTER} onClose={() => setStep("closed")}>
              <p>Séance</p>
            </CmvPanel>
          ) : null}
        </>
      );
    }
    const { user, getByRole } = renderWithProviders(<Swap />);
    await user.click(getByRole("button", { name: "Ouvrir" }));
    await user.click(getByRole("button", { name: "Charger" }));

    await user.keyboard("{Escape}");

    expect(getByRole("button", { name: "Ouvrir" })).toHaveFocus();
  });

  /**
   * « Enregistrer les modifications ? » est un `showModal` porté par le panneau de la séance
   * planifiée, que son parent DÉMONTE (il est toujours `open`) : React défait alors le panneau
   * avant ses enfants, et le navigateur refuse le focus hors d'un dialogue encore modal. jsdom ne
   * le refuse pas : un enfant qui reprend le focus en partant joue ce refus.
   */
  it("rend le focus à ce qui l'a ouvert même quand un enfant le retenait à la fermeture", async () => {
    function Holder() {
      const held = useRef<HTMLButtonElement>(null);
      useLayoutEffect(() => () => held.current?.focus(), []);
      return createPortal(
        <button ref={held} type="button">
          Enregistrer
        </button>,
        document.body,
      );
    }
    function Guarded() {
      const [open, setOpen] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setOpen(true)}>
            Ouvrir
          </button>
          {open ? (
            <CmvPanel open title={OUTER} onClose={() => setOpen(false)}>
              <Holder />
            </CmvPanel>
          ) : null}
        </>
      );
    }
    const { user, getByRole } = renderWithProviders(<Guarded />);
    await user.click(getByRole("button", { name: "Ouvrir" }));

    await user.keyboard("{Escape}");

    expect(getByRole("button", { name: "Ouvrir" })).toHaveFocus();
  });

  // « Enregistrer les modifications ? », la reconnexion : Échap posé dans une fenêtre au-dessus est à elle.
  it("ne se ferme pas sur un Échap venu d'ailleurs", async () => {
    const onClose = vi.fn();
    const { user, getByRole } = renderWithProviders(
      <>
        <input aria-label="Au-dessus" {...LIVE_LAYER} />
        <CmvPanel open title={OUTER} onClose={onClose}>
          <p>Contenu</p>
        </CmvPanel>
      </>,
    );
    getByRole("textbox", { name: "Au-dessus" }).focus();

    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
  });

  /**
   * La reconnexion par-dessus (ou `RoleGate`) éteint l'écran qui porte le panneau, et le focus
   * retombe sur `body` : Échap est pour la reconnexion, pas pour le panneau caché.
   */
  it("ne se ferme pas sur Échap une fois rendu inerte", async () => {
    const onClose = vi.fn();
    const { user, getByTestId } = renderWithProviders(
      <div data-testid="ecran">
        <CmvPanel open title={OUTER} onClose={onClose}>
          <p>Contenu</p>
        </CmvPanel>
      </div>,
    );
    getByTestId("ecran").setAttribute("inert", "");
    (document.activeElement as HTMLElement).blur();

    await user.keyboard("{Escape}");

    expect(onClose).not.toHaveBeenCalled();
  });

  // Tab ne s'arrête que sur le bouton coché d'un groupe : c'est lui, le dernier élément.
  it("boucle depuis le bouton coché d'un groupe radio final", async () => {
    const { user, getByRole } = renderWithProviders(
      <CmvPanel open title={OUTER} onClose={() => {}}>
        <input aria-label="Premier" />
        <input type="radio" name="mode" aria-label="A" defaultChecked />
        <input type="radio" name="mode" aria-label="B" />
      </CmvPanel>,
    );
    getByRole("radio", { name: "A" }).focus();

    await user.tab();

    expect(getByRole("textbox", { name: "Premier" })).toHaveFocus();
  });

  /**
   * Le mode strict défait puis rejoue l'effet d'un panneau monté ouvert — celui de la séance
   * planifiée : entre les deux, le focus rendu au bouton qui l'a ouvert.
   */
  it("laisse le focus au champ qui le prend d'un panneau monté ouvert, en mode strict", async () => {
    function Mounting() {
      const [shown, setShown] = useState(false);
      return (
        <>
          <button type="button" onClick={() => setShown(true)}>
            Ouvrir
          </button>
          {shown ? (
            <CmvPanel open title={OUTER} onClose={() => setShown(false)}>
              {/* biome-ignore lint/a11y/noAutofocus: le cas éprouvé — un champ du panneau qui prend le focus. */}
              <input aria-label="Premier" autoFocus />
            </CmvPanel>
          ) : null}
        </>
      );
    }
    const { user, getByRole } = renderWithProviders(
      <StrictMode>
        <Mounting />
      </StrictMode>,
    );

    await user.click(getByRole("button", { name: "Ouvrir" }));

    expect(getByRole("textbox", { name: "Premier" })).toHaveFocus();
  });
});
