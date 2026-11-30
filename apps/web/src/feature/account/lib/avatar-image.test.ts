import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { toAvatarFile, UnreadableAvatarImageError } from "./avatar-image";

// jsdom n'a ni décodeur d'image ni canvas : les deux sont simulés, et ce qui s'éprouve est ce que
// la fonction LEUR demande — le carré découpé, la taille visée, le format rendu.
const drawImage = vi.fn();
const close = vi.fn();
let encoded: Blob | null;
let context: { drawImage: typeof drawImage } | null;

function decodesAs(width: number, height: number) {
  vi.stubGlobal("createImageBitmap", vi.fn().mockResolvedValue({ width, height, close }));
}

beforeEach(() => {
  vi.clearAllMocks();
  encoded = new Blob(["jpeg"], { type: "image/jpeg" });
  context = { drawImage };
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(
    () => context as unknown as CanvasRenderingContext2D,
  );
  vi.spyOn(HTMLCanvasElement.prototype, "toBlob").mockImplementation((done) => done(encoded));
});

afterEach(() => {
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("toAvatarFile", () => {
  it("découpe le carré central, le réduit à 512 px et le rend en JPEG", async () => {
    decodesAs(4032, 3024);

    const prepared = await toAvatarFile(new Blob(["source"], { type: "image/heic" }));

    expect(drawImage).toHaveBeenCalledWith(expect.anything(), 504, 0, 3024, 3024, 0, 0, 512, 512);
    expect(HTMLCanvasElement.prototype.toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      "image/jpeg",
      0.85,
    );
    expect(prepared).toMatchObject({ fileName: "photo.jpg", mimeType: "image/jpeg" });
    expect(prepared.file.name).toBe("photo.jpg");
    expect(prepared.file.type).toBe("image/jpeg");
    expect(close).toHaveBeenCalledOnce();
  });

  // Le logo transparent d'une entreprise : en JPEG, sa transparence deviendrait un fond noir.
  it("garde en PNG une image qui peut être transparente", async () => {
    decodesAs(800, 800);
    encoded = new Blob(["png"], { type: "image/png" });

    const prepared = await toAvatarFile(new Blob(["logo"], { type: "image/png" }));

    expect(HTMLCanvasElement.prototype.toBlob).toHaveBeenCalledWith(
      expect.any(Function),
      "image/png",
      0.85,
    );
    expect(prepared).toMatchObject({ fileName: "photo.png", mimeType: "image/png" });
    expect(prepared.file.type).toBe("image/png");
  });

  // HEIC hors Safari, fichier abîmé : un refus nommé, que l'écran traduit.
  it("refuse une image que le navigateur ne décode pas", async () => {
    vi.stubGlobal("createImageBitmap", vi.fn().mockRejectedValue(new DOMException("bad")));

    await expect(toAvatarFile(new Blob(["?"]))).rejects.toBeInstanceOf(UnreadableAvatarImageError);
  });

  it("refuse une image sans dimension, et libère son décodage", async () => {
    decodesAs(0, 0);

    await expect(toAvatarFile(new Blob(["?"]))).rejects.toBeInstanceOf(UnreadableAvatarImageError);
    expect(close).toHaveBeenCalledOnce();
  });

  it("refuse quand le canvas ne se dessine ou ne s'encode pas", async () => {
    decodesAs(600, 600);
    context = null;
    await expect(toAvatarFile(new Blob(["?"]))).rejects.toBeInstanceOf(UnreadableAvatarImageError);

    context = { drawImage };
    encoded = null;
    await expect(toAvatarFile(new Blob(["?"]))).rejects.toBeInstanceOf(UnreadableAvatarImageError);
  });
});
