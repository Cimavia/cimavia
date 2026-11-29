import { screen, within } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { press, renderRn } from "../../test/render";
import { CmvToggleChip } from "./CmvToggleChip";

describe("CmvToggleChip", () => {
  it.each([true, false])("dit son état choisi (%s) et remonte l'appui", (pressed) => {
    const onToggle = vi.fn();
    const { container } = renderRn(
      <CmvToggleChip pressed={pressed} onToggle={onToggle} label="Débriefs" />,
    );

    expect(screen.getByRole("radio", { name: "Débriefs" }).getAttribute("aria-checked")).toBe(
      String(pressed),
    );
    press(within(container).getByRole("radio", { name: "Débriefs" }));
    expect(onToggle).toHaveBeenCalledTimes(1);
  });

  /**
   * Android arrondit la largeur mesurée d'un texte : « À traiter » (#202) tombait un pixel trop
   * court et passait à la ligne, la pastille n'en montrait que « À ». Un libellé de pastille tient
   * sur une ligne — rendu `nowrap` sous `react-native-web`.
   */
  it("garde son libellé sur une seule ligne", () => {
    renderRn(<CmvToggleChip pressed onToggle={vi.fn()} label="À traiter" />);

    expect(getComputedStyle(screen.getByText("À traiter")).whiteSpace).toBe("nowrap");
  });
});
