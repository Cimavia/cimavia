import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import { CmvButton } from "./CmvButton";

describe("CmvButton", () => {
  it("donne à un libellé la marge d'un bouton à texte", () => {
    const { getByRole } = renderWithProviders(<CmvButton>Enregistrer</CmvButton>);

    const button = getByRole("button", { name: "Enregistrer" });
    expect(button).toHaveClass("px-cmv-lg", "py-cmv-sm");
    expect(button).not.toHaveClass("size-6");
  });

  /**
   * #979 : une icône de 13 px logée dans la marge d'un libellé prenait 46 px de large, et
   * écrasait le titre d'une carte de la grille de semaine. Carré de 24 px : WCAG 2.2 AA, 2.5.8.
   */
  it("loge une icône seule dans un carré de 24 px, nommé par son titre", async () => {
    const onClick = vi.fn();
    const { user, getByRole, getByTestId } = renderWithProviders(
      <CmvButton icon={<span data-testid="icon" />} title="Retirer" onClick={onClick} />,
    );

    const button = getByRole("button", { name: "Retirer" });
    expect(button).toHaveClass("size-6", "items-center", "justify-center");
    expect(button).not.toHaveClass("px-cmv-lg");
    expect(button).toContainElement(getByTestId("icon"));
    await user.click(button);

    expect(onClick).toHaveBeenCalledOnce();
  });

  it("garde la variante d'une icône seule", () => {
    const { getByRole } = renderWithProviders(
      <CmvButton variant="ghost" icon={<span />} title="Retirer" />,
    );

    expect(getByRole("button", { name: "Retirer" })).toHaveClass("text-cmv-text-mid");
  });
});
