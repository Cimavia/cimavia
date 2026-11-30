import { screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { renderRn } from "@/test/render";
import { CmvAvatar } from "./CmvAvatar";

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
});
