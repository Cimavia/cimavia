import { describe, expect, it } from "vitest";
import {
  AVATAR_COLORS,
  attachAvatarSchema,
  avatarColorOf,
  avatarDtoSchema,
  isAvatarColor,
  MAX_AVATAR_SIZE_BYTES,
  requestAvatarUploadUrlSchema,
  updateAvatarColorSchema,
} from "./avatar.schema";

describe("avatarColorOf", () => {
  it("rend la couleur choisie quand elle en est une", () => {
    expect(avatarColorOf("u1", "rose")).toBe("rose");
  });

  it("tire une teinte de l'id quand rien n'est choisi, la même à chaque appel", () => {
    const drawn = avatarColorOf("cmabc123", null);
    expect(AVATAR_COLORS).toContain(drawn);
    expect(avatarColorOf("cmabc123", null)).toBe(drawn);
  });

  /** Une teinte retirée de la palette ne doit pas laisser une pastille sans classe à rendre. */
  it("retombe sur le tirage quand le choix stocké n'est plus une teinte", () => {
    expect(avatarColorOf("cmabc123", "fuchsia")).toBe(avatarColorOf("cmabc123", null));
  });

  /**
   * Le tirage n'a de sens que s'il disperse : sur 200 ids voisins, chaque teinte sort, et aucune
   * ne prend plus d'un tiers des comptes.
   */
  it("répartit des ids voisins sur toute la palette", () => {
    const counts = new Map<string, number>();
    for (let index = 0; index < 200; index += 1) {
      const color = avatarColorOf(`cmuser${index}`, null);
      counts.set(color, (counts.get(color) ?? 0) + 1);
    }
    expect(counts.size).toBe(AVATAR_COLORS.length);
    expect(Math.max(...counts.values())).toBeLessThan(200 / 3);
  });

  it("vérifie qu'une chaîne est une teinte", () => {
    expect(isAvatarColor("teal")).toBe(true);
    expect(isAvatarColor("error")).toBe(false);
  });
});

describe("avatarDtoSchema", () => {
  it("accepte une pastille sans photo, jamais sans couleur", () => {
    expect(avatarDtoSchema.safeParse({ imageUrl: null, color: "sage" }).success).toBe(true);
    expect(avatarDtoSchema.safeParse({ imageUrl: null, color: null }).success).toBe(false);
  });
});

describe("schémas d'envoi de la photo", () => {
  const file = { fileName: "moi.jpg", mimeType: "image/jpeg", size: 150_000 };

  it("acceptent une photo JPEG, PNG ou WebP sous la borne", () => {
    for (const mimeType of ["image/jpeg", "image/png", "image/webp"]) {
      expect(requestAvatarUploadUrlSchema.safeParse({ ...file, mimeType }).success).toBe(true);
    }
    expect(attachAvatarSchema.safeParse({ ...file, storagePath: "user/u1/avatar/x" }).success).toBe(
      true,
    );
  });

  it("refusent un autre format, dont le HEIC qu'un navigateur n'affiche pas", () => {
    for (const mimeType of ["image/heic", "image/gif", "application/pdf"]) {
      expect(requestAvatarUploadUrlSchema.safeParse({ ...file, mimeType }).success).toBe(false);
    }
  });

  it("refusent une photo au-delà de 2 Mo, et acceptent la borne", () => {
    expect(
      requestAvatarUploadUrlSchema.safeParse({ ...file, size: MAX_AVATAR_SIZE_BYTES }).success,
    ).toBe(true);
    expect(
      requestAvatarUploadUrlSchema.safeParse({ ...file, size: MAX_AVATAR_SIZE_BYTES + 1 }).success,
    ).toBe(false);
  });

  it("refusent un champ inconnu, et un rattachement sans clé", () => {
    expect(requestAvatarUploadUrlSchema.safeParse({ ...file, width: 512 }).success).toBe(false);
    expect(attachAvatarSchema.safeParse(file).success).toBe(false);
  });
});

describe("updateAvatarColorSchema", () => {
  it("n'accepte qu'une teinte de la palette", () => {
    expect(updateAvatarColorSchema.safeParse({ color: "olive" }).success).toBe(true);
    expect(updateAvatarColorSchema.safeParse({ color: "success" }).success).toBe(false);
    expect(updateAvatarColorSchema.safeParse({ color: null }).success).toBe(false);
  });
});
