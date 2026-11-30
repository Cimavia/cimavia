import { avatarColorOf } from "@cmv/shared";
import { describe, expect, it, vi } from "vitest";
import { planAthleteAvatar } from "./plan.mapper";

const sign = vi.fn(async (key: string) => `https://s3.test/${key}`);

describe("planAthleteAvatar (#119)", () => {
  it("signe la photo du destinataire, avec sa couleur", async () => {
    const athlete = { id: "a1", avatarPath: "user/a1/avatar/x-moi.jpg", avatarColor: "rose" };

    await expect(planAthleteAvatar({ athlete }, sign)).resolves.toEqual({
      imageUrl: "https://s3.test/user/a1/avatar/x-moi.jpg",
      color: "rose",
    });
  });

  it("rend les initiales sur la couleur tirée de l'id, sans rien signer", async () => {
    sign.mockClear();
    const athlete = { id: "a1", avatarPath: null, avatarColor: null };

    await expect(planAthleteAvatar({ athlete }, sign)).resolves.toEqual({
      imageUrl: null,
      color: avatarColorOf("a1", null),
    });
    expect(sign).not.toHaveBeenCalled();
  });

  // Un brouillon sans destinataire (#144) n'a personne à montrer : `null`, pas une pastille vide.
  it("rend null pour un brouillon sans destinataire", async () => {
    await expect(planAthleteAvatar({ athlete: null }, sign)).resolves.toBeNull();
  });
});
