import { ImageManipulator } from "expo-image-manipulator";
import * as ImagePicker from "expo-image-picker";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { AvatarPhotoError, pickAvatarPhoto } from "./avatar-image";

const { crop, resize, saveAsync } = vi.hoisted(() => ({
  crop: vi.fn(),
  resize: vi.fn(),
  saveAsync: vi.fn(),
}));

// La chaîne est fluide : `manipulate().crop().resize().renderAsync()`, pilotée pour lire ce que la
// préparation demande — le carré découpé, le côté visé, le format rendu.
vi.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: vi.fn() },
  SaveFormat: { JPEG: "jpeg", PNG: "png" },
}));
vi.mock("expo-file-system", () => ({
  File: class {
    size = 61_000;
    constructor(readonly uri: string) {}
  },
}));

const picker = vi.mocked(ImagePicker);

type Picked = { width: number; height: number; mimeType?: string };

function picks(asset: Picked | null) {
  picker.launchImageLibraryAsync.mockResolvedValue(
    asset == null
      ? ({ canceled: true, assets: null } as never)
      : ({ canceled: false, assets: [{ uri: "file:///dcim/moi.heic", ...asset }] } as never),
  );
}

beforeEach(() => {
  vi.clearAllMocks();
  picker.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: true } as never);
  const context = { crop, resize, renderAsync: async () => ({ saveAsync }) };
  crop.mockReturnValue(context);
  resize.mockReturnValue(context);
  vi.mocked(ImageManipulator.manipulate).mockReturnValue(context as never);
  saveAsync.mockResolvedValue({ uri: "file:///cache/avatar.jpg" });
});

describe("pickAvatarPhoto", () => {
  it("découpe le carré central, le réduit à 512 px et le réencode en JPEG", async () => {
    picks({ width: 4032, height: 3024, mimeType: "image/heic" });

    await expect(pickAvatarPhoto()).resolves.toEqual({
      uri: "file:///cache/avatar.jpg",
      size: 61_000,
      fileName: "photo.jpg",
      mimeType: "image/jpeg",
    });
    expect(picker.launchImageLibraryAsync).toHaveBeenCalledWith(
      expect.objectContaining({ mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1] }),
    );
    expect(crop).toHaveBeenCalledWith({ originX: 504, originY: 0, width: 3024, height: 3024 });
    expect(resize).toHaveBeenCalledWith({ width: 512, height: 512 });
    expect(saveAsync).toHaveBeenCalledWith({ format: "jpeg", compress: 0.85 });
  });

  // Le logo transparent d'une entreprise : en JPEG, sa transparence deviendrait un fond noir.
  it("garde en PNG une image qui peut être transparente", async () => {
    picks({ width: 800, height: 800, mimeType: "image/png" });

    await expect(pickAvatarPhoto()).resolves.toMatchObject({
      fileName: "photo.png",
      mimeType: "image/png",
    });
    expect(saveAsync).toHaveBeenCalledWith(expect.objectContaining({ format: "png" }));
  });

  // Android ne dit pas toujours le type : une photo, faute de mieux — le JPEG l'affiche partout.
  it("passe en JPEG une image dont le type n'est pas donné", async () => {
    picks({ width: 800, height: 800 });

    await expect(pickAvatarPhoto()).resolves.toMatchObject({ mimeType: "image/jpeg" });
    expect(saveAsync).toHaveBeenCalledWith(expect.objectContaining({ format: "jpeg" }));
  });

  it("rend null quand la personne referme la photothèque", async () => {
    picks(null);

    await expect(pickAvatarPhoto()).resolves.toBeNull();
    expect(ImageManipulator.manipulate).not.toHaveBeenCalled();
  });

  it("refuse sans l'accès aux photos, avant d'ouvrir la photothèque", async () => {
    picker.requestMediaLibraryPermissionsAsync.mockResolvedValue({ granted: false } as never);

    await expect(pickAvatarPhoto()).rejects.toEqual(new AvatarPhotoError("permission"));
    expect(picker.launchImageLibraryAsync).not.toHaveBeenCalled();
  });

  it("refuse une image sans dimension lisible", async () => {
    picks({ width: 0, height: 0 });

    await expect(pickAvatarPhoto()).rejects.toMatchObject({ reason: "unreadable" });
  });
});
