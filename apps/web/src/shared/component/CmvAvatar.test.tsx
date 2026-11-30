import { fireEvent, render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { CmvAvatar } from "./CmvAvatar";

describe("CmvAvatar", () => {
  it("affiche les initiales du nom sur sa couleur quand il n'y a pas de photo", () => {
    const { container } = render(
      <CmvAvatar name="Léa Martin" avatar={{ imageUrl: null, color: "rose" }} />,
    );

    expect(container).toHaveTextContent("LM");
    expect(container.querySelector("img")).toBeNull();
    expect(container.firstChild).toHaveClass("bg-cmv-decor-rose", "text-cmv-decor-rose-on");
  });

  it("préfère la photo aux initiales, sans l'annoncer une seconde fois", () => {
    const { container } = render(
      <CmvAvatar
        name="Léa Martin"
        avatar={{ imageUrl: "https://s3.test/lea.jpg", color: "rose" }}
      />,
    );

    const img = container.querySelector("img");
    expect(img).toHaveAttribute("src", "https://s3.test/lea.jpg");
    // Le nom est écrit à côté de la pastille : l'image n'a rien à dire de plus.
    expect(img).toHaveAttribute("alt", "");
    expect(container).not.toHaveTextContent("LM");
  });

  it("revient aux initiales colorées quand la photo ne se charge pas", () => {
    const { container } = render(
      <CmvAvatar
        name="Léa Martin"
        avatar={{ imageUrl: "https://s3.test/expiree.jpg", color: "teal" }}
      />,
    );

    fireEvent.error(container.querySelector("img") as HTMLImageElement);

    expect(container.querySelector("img")).toBeNull();
    expect(container).toHaveTextContent("LM");
    expect(container.firstChild).toHaveClass("bg-cmv-decor-teal");
  });

  it("garde un fond neutre tant qu'aucune pastille n'est servie", () => {
    const { container } = render(<CmvAvatar name="Léa Martin" avatar={null} />);

    expect(container.firstChild).toHaveClass("bg-cmv-surface-hi", "text-cmv-text-mid");
  });

  it("grandit pour l'écran de compte", () => {
    const { container } = render(<CmvAvatar name="Léa Martin" avatar={null} size="lg" />);

    expect(container.firstChild).toHaveClass("size-20");
  });
});
