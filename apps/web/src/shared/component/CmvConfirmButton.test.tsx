import { describe, expect, it, vi } from "vitest";
import { renderWithProviders } from "../../../test/render";
import { CmvConfirmButton } from "./CmvConfirmButton";

function setup(over: Partial<Parameters<typeof CmvConfirmButton>[0]> = {}) {
  const onConfirm = vi.fn();
  const view = renderWithProviders(
    <CmvConfirmButton
      label="Supprimer"
      confirmLabel="Confirmer"
      cancelLabel="Annuler"
      onConfirm={onConfirm}
      {...over}
    />,
  );
  return { ...view, onConfirm };
}

describe("CmvConfirmButton", () => {
  it("confirme en deux temps", async () => {
    const { user, getByRole, onConfirm } = setup();

    await user.click(getByRole("button", { name: "Supprimer" }));
    expect(onConfirm).not.toHaveBeenCalled();
    await user.click(getByRole("button", { name: "Confirmer" }));

    expect(onConfirm).toHaveBeenCalledOnce();
  });

  it("n'écrit l'avertissement qu'une fois armé", async () => {
    const { user, getByRole, queryByText } = setup({ confirmHint: "L'athlète sera prévenu" });

    expect(queryByText("L'athlète sera prévenu")).not.toBeInTheDocument();
    await user.click(getByRole("button", { name: "Supprimer" }));

    expect(queryByText("L'athlète sera prévenu")).toBeInTheDocument();
  });

  /**
   * #313 : la raison posée sur le bouton lui-même ne s'affichait jamais — un bouton désactivé ne
   * reçoit pas le survol, et son propre `title` masquait celui de l'enveloppe. Elle vit donc sur
   * l'enveloppe, et le bouton laisse passer le pointeur jusqu'à elle.
   */
  it("désactive le bouton et porte la raison sur une enveloppe qui reçoit le survol", () => {
    const { getByRole, getByTitle } = setup({ disabledReason: "Séance débriefée" });

    const button = getByRole("button", { name: "Supprimer" });
    expect(button).toBeDisabled();
    const wrapper = getByTitle("Séance débriefée");
    expect(wrapper).toContainElement(button);
    expect(wrapper).toHaveClass("[&>button]:pointer-events-none");
  });

  // #690 : sur une carte étroite, l'état armé passe sous le titre au lieu d'écraser la carte.
  it("pose l'état armé où l'appelant le place", async () => {
    const { user, getByRole } = setup({ armedClassName: "basis-full" });

    await user.click(getByRole("button", { name: "Supprimer" }));

    expect(getByRole("button", { name: "Confirmer" }).parentElement).toHaveClass("basis-full");
  });

  // #231 : insérer une semaine ne détruit rien — ni au repos, ni armé, le rouge n'y a sa place.
  it("prend le ton d'un changement à chaque temps, fermé compris", async () => {
    const { user, getByRole } = setup({ tone: "change" });

    const rest = getByRole("button", { name: "Supprimer" });
    expect(rest).toHaveClass("text-cmv-accent-on");
    expect(rest).not.toHaveClass("text-cmv-error-on");
    await user.click(rest);

    expect(getByRole("button", { name: "Confirmer" })).toHaveClass("text-cmv-accent-on");
  });

  it("reste au ton d'une suppression par défaut", () => {
    expect(setup().getByRole("button", { name: "Supprimer" })).toHaveClass("text-cmv-error-on");
  });

  it("garde le ton d'un changement sur un bouton fermé", () => {
    const { getByRole } = setup({ tone: "change", disabledReason: "Semaine faite" });

    expect(getByRole("button", { name: "Supprimer" })).toHaveClass("text-cmv-accent-on");
  });

  it("garde l'icône d'un bouton-icône fermé, et son nom accessible", () => {
    const { getByRole, queryByText } = setup({
      disabledReason: "Séance débriefée",
      icon: <span data-testid="icon" />,
    });

    // Le libellé ne s'écrit pas à la place de l'icône : c'est le `title` qui nomme le bouton.
    const button = getByRole("button", { name: "Supprimer" });
    expect(button).toBeDisabled();
    expect(queryByText("Supprimer")).toBeNull();
  });

  // #979 : la poubelle d'une carte de la grille prenait la largeur d'un bouton à texte.
  it.each([
    ["au repos", {}],
    ["fermée", { disabledReason: "Séance débriefée" }],
  ])("donne à l'icône la forme carrée, %s", (_state, over) => {
    const button = setup({ icon: <span />, ...over }).getByRole("button", { name: "Supprimer" });

    expect(button).toHaveClass("size-6");
    expect(button).not.toHaveClass("px-cmv-lg");
  });
});
