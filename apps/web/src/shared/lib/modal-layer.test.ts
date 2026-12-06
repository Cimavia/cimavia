import { afterEach, describe, expect, it, vi } from "vitest";
import { inertOutside, wrapTab } from "@/shared/lib/modal-layer";

afterEach(() => {
  document.body.replaceChildren();
});

/** Une `<section>` posée dans `body`, après celles d'avant : toutes sont sœurs. */
function section(id: string): HTMLElement {
  const element = document.createElement("section");
  element.id = id;
  document.body.append(element);
  return element;
}

describe("inertOutside", () => {
  /**
   * Deux panneaux ouverts côte à côte, fermés dans l'ordre où ils se sont ouverts : le premier
   * parti rallumait l'écran que le second éteignait encore.
   */
  it("garde inerte ce qu'un autre calque tient encore, quel que soit l'ordre des fermetures", () => {
    const screen = section("ecran");
    const first = section("premier");
    const second = section("second");
    const releaseFirst = inertOutside(first);
    const releaseSecond = inertOutside(second);

    releaseFirst();

    expect(screen.hasAttribute("inert")).toBe(true);
    expect(first.hasAttribute("inert")).toBe(true);
    releaseSecond();
    expect(screen.hasAttribute("inert")).toBe(false);
    expect(first.hasAttribute("inert")).toBe(false);
  });

  /** L'écran d'une session perdue (`RoleGate`) ne se rallume pas à la fermeture du panneau. */
  it("laisse inerte ce qui l'était avant lui", () => {
    const screen = section("ecran");
    const layer = section("calque");
    screen.setAttribute("inert", "");

    inertOutside(layer)();

    expect(screen.hasAttribute("inert")).toBe(true);
  });

  /** Un `ref` pas encore posé, ou un calque déjà sorti du document : rien autour à éteindre. */
  it("n'éteint rien autour d'un élément absent ou détaché", () => {
    const screen = section("ecran");

    inertOutside(null);
    inertOutside(document.createElement("section"));

    expect(screen.hasAttribute("inert")).toBe(false);
  });
});

/** Un conteneur focalisable, rempli de `html`, posé dans `body`. */
function container(html: string): HTMLElement {
  const element = document.createElement("div");
  element.tabIndex = -1;
  element.innerHTML = html;
  document.body.append(element);
  return element;
}

describe("wrapTab", () => {
  /**
   * Chrome rend −1 pour ces trois-là sans `tabindex` : Maj+Tab depuis le panneau les manquait.
   * jsdom ne focalise pas un lecteur : on regarde qui reçoit `focus()`.
   */
  it.each([
    ["un lecteur audio", "<audio controls></audio>"],
    ["un lecteur vidéo", "<video controls></video>"],
    ["une zone éditable", '<div contenteditable="true"></div>'],
  ])("tient %s sans tabindex pour un bord", (_, html) => {
    const panel = container(`<button type="button">Premier</button>${html}`);
    const last = panel.lastElementChild as HTMLElement;
    Object.defineProperty(last, "tabIndex", { get: () => -1 });
    const focus = vi.spyOn(last, "focus");
    panel.focus();

    wrapTab(panel, true);

    expect(focus).toHaveBeenCalledOnce();
  });

  it("écarte un élément qu'un tabindex négatif sort de l'ordre", () => {
    const panel = container(
      '<button type="button">Premier</button><button type="button" tabindex="-1">Hors</button>',
    );
    panel.focus();

    wrapTab(panel, true);

    expect(document.activeElement?.textContent).toBe("Premier");
  });

  /** Sans nom, un bouton radio ne forme de groupe avec personne : Tab s'y arrête. */
  it("tient un bouton radio sans nom pour un bord", () => {
    const panel = container(
      '<input type="radio" name="mode" checked /><input type="radio" aria-label="Seul" />',
    );
    panel.focus();

    wrapTab(panel, true);

    expect(document.activeElement?.getAttribute("aria-label")).toBe("Seul");
  });

  /** Sans option, `checkVisibility` répond « visible » pour `visibility: hidden`. */
  it("écarte un élément en visibility hidden", () => {
    const panel = container(
      '<button type="button">Premier</button><button type="button">Caché</button>',
    );
    const hidden = panel.lastElementChild as HTMLElement;
    hidden.checkVisibility = (options) => options?.visibilityProperty !== true;
    panel.focus();

    wrapTab(panel, true);

    expect(document.activeElement?.textContent).toBe("Premier");
  });
});
