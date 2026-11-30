import { describe, expect, it } from "vitest";
import { AVATAR_MAX_DIMENSION_PX } from "../dto/avatar.schema";
import { avatarCropOf, avatarEncodingOf } from "./avatar.util";

describe("avatarCropOf", () => {
  it("découpe le carré central d'une photo en paysage, réduit à la cible", () => {
    expect(avatarCropOf(4032, 3024)).toEqual({
      x: 504,
      y: 0,
      side: 3024,
      size: AVATAR_MAX_DIMENSION_PX,
    });
  });

  it("découpe le carré central d'une photo en portrait", () => {
    expect(avatarCropOf(1000, 1501)).toEqual({ x: 0, y: 250, side: 1000, size: 512 });
  });

  // L'agrandir n'ajouterait que du poids : une petite photo garde sa taille.
  it("n'agrandit jamais une photo plus petite que la cible", () => {
    expect(avatarCropOf(300, 200)).toEqual({ x: 50, y: 0, side: 200, size: 200 });
  });

  it("rend null pour une image sans dimension lisible", () => {
    expect(avatarCropOf(0, 400)).toBeNull();
    expect(avatarCropOf(400, Number.NaN)).toBeNull();
  });
});

describe("avatarEncodingOf", () => {
  const PNG = { mimeType: "image/png", fileName: "photo.png" };
  const JPEG = { mimeType: "image/jpeg", fileName: "photo.jpg" };

  // Un logo transparent passé en JPEG aurait un fond noir sur sa pastille.
  it("garde en PNG ce qui peut porter de la transparence", () => {
    expect(avatarEncodingOf("image/png")).toEqual(PNG);
    expect(avatarEncodingOf("image/webp")).toEqual(PNG);
    expect(avatarEncodingOf("image/gif")).toEqual(PNG);
    expect(avatarEncodingOf("IMAGE/PNG")).toEqual(PNG);
  });

  it("passe en JPEG une photo, un HEIC ou un type inconnu", () => {
    expect(avatarEncodingOf("image/jpeg")).toEqual(JPEG);
    expect(avatarEncodingOf("image/heic")).toEqual(JPEG);
    expect(avatarEncodingOf("")).toEqual(JPEG);
    expect(avatarEncodingOf(null)).toEqual(JPEG);
  });
});
