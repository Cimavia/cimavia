import { afterEach, describe, expect, it } from "vitest";
import { inertOutside } from "@/shared/lib/modal-layer";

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
});
