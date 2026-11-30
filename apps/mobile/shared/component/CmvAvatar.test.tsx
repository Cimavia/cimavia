import { screen } from "@testing-library/react";
import type { ReactNode } from "react";
import { describe, expect, it, vi } from "vitest";
import { renderRn } from "@/test/render";
import { CmvAvatar } from "./CmvAvatar";

// NativeWind ne pose pas `className` dans le DOM de test : le texte est doublé pour que la taille
// des initiales reste observable.
vi.mock("./CmvText", () => ({
  CmvText: ({ className, children }: Readonly<{ className?: string; children?: ReactNode }>) => (
    <span data-class={className}>{children}</span>
  ),
}));

const images = () => [...document.querySelectorAll("img")].map((img) => img.getAttribute("src"));

describe("CmvAvatar (mobile)", () => {
  it("affiche les initiales quand il n'y a pas de photo", () => {
    renderRn(<CmvAvatar name="Léa Martin" avatar={{ imageUrl: null, color: "rose" }} />);

    expect(screen.getByText("LM")).toBeTruthy();
    expect(images()).toEqual([]);
  });

  it("préfère la photo aux initiales", () => {
    renderRn(
      <CmvAvatar
        name="Léa Martin"
        avatar={{ imageUrl: "https://s3.test/lea.jpg", color: "rose" }}
      />,
    );

    expect(images()).toEqual(["https://s3.test/lea.jpg"]);
    expect(screen.queryByText("LM")).toBeNull();
  });

  it("rend les initiales tant qu'aucune pastille n'est servie", () => {
    renderRn(<CmvAvatar name="Léa Martin" avatar={null} />);

    expect(screen.getByText("LM")).toBeTruthy();
  });

  // L'en-tête d'une fiche pèse plus que ses lignes : ses initiales ne prennent pas leur taille.
  it("grossit les initiales de l'en-tête d'une fiche", () => {
    renderRn(
      <CmvAvatar name="Léa Martin" avatar={{ imageUrl: null, color: "rose" }} size="header" />,
    );

    expect(screen.getByText("LM").dataset.class).toContain("text-base");
    expect(screen.getByText("LM").dataset.class).not.toContain("text-xs");
  });
});
