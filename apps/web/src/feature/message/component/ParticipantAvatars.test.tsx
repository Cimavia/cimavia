import { render } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import { ParticipantAvatars } from "./ParticipantAvatars";

const LEA = {
  userId: "u_lea",
  name: "Léa Martin",
  avatar: { imageUrl: "https://s3.test/lea.jpg", color: "rose" as const },
};
const TOM = {
  userId: "u_tom",
  name: "Tom Roux",
  avatar: { imageUrl: null, color: "teal" as const },
};
const ZOE = {
  userId: "u_zoe",
  name: "Zoé Petit",
  avatar: { imageUrl: null, color: "sand" as const },
};

describe("ParticipantAvatars", () => {
  it("montre la photo de l'un et les initiales colorées de l'autre (#119)", () => {
    const { container } = render(<ParticipantAvatars participants={[LEA, TOM]} max={3} />);

    expect(container.querySelector("img")).toHaveAttribute("src", "https://s3.test/lea.jpg");
    expect(container).toHaveTextContent("TR");
    expect(container.querySelector(".bg-cmv-decor-teal")).not.toBeNull();
  });

  it("s'arrête au plafond demandé", () => {
    const { container } = render(<ParticipantAvatars participants={[TOM, ZOE, LEA]} max={2} />);

    expect(container).toHaveTextContent("TRZP");
    expect(container.querySelector("img")).toBeNull();
  });

  // Plus personne (compte effacé) : une pastille neutre, sans couleur prêtée à qui n'existe plus.
  it("garde une pastille neutre quand il ne reste personne", () => {
    const { container } = render(<ParticipantAvatars participants={[]} max={2} />);

    const pastille = container.querySelector(".bg-cmv-surface-hi");
    expect(pastille).not.toBeNull();
    expect(pastille?.className).not.toContain("decor");
  });
});
