import { ApiError } from "@cmv/shared";
import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { avatarApi } from "@/feature/account/api";
import { AvatarSection } from "@/feature/account/component/AvatarSection";
import { AvatarPhotoError, pickAvatarPhoto } from "@/feature/account/lib/avatar-image";
import { uploadFileToStorage } from "@/shared/lib/upload";
import { press, renderRn } from "../../../test/render";

vi.mock("@/feature/account/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/feature/account/api")>()),
  avatarApi: {
    get: vi.fn(),
    requestUploadUrl: vi.fn(),
    attach: vi.fn(),
    remove: vi.fn(),
    updateColor: vi.fn(),
  },
}));
// La préparation de la photo a son propre test (`avatar-image.test`).
vi.mock("@/feature/account/lib/avatar-image", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/feature/account/lib/avatar-image")>()),
  pickAvatarPhoto: vi.fn(),
}));
vi.mock("@/shared/lib/upload", () => ({ uploadFileToStorage: vi.fn() }));
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "u-1", name: "Léa Martin" } } }) },
}));

const INITIALS = { imageUrl: null, color: "sage" as const };
const PHOTO = { imageUrl: "https://s3.test/lea.jpg", color: "sage" as const };
const PREPARED = {
  uri: "file:///cache/avatar.jpg",
  size: 61_000,
  fileName: "photo.jpg",
  mimeType: "image/jpeg" as const,
};

const api = vi.mocked(avatarApi);

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue(INITIALS);
  vi.mocked(pickAvatarPhoto).mockResolvedValue(PREPARED);
  vi.mocked(uploadFileToStorage).mockResolvedValue(undefined);
  api.requestUploadUrl.mockResolvedValue({
    uploadUrl: "https://s3.test/put",
    storagePath: "k",
    expiresIn: 300,
  });
  api.attach.mockResolvedValue(PHOTO);
  api.remove.mockResolvedValue(INITIALS);
  api.updateColor.mockResolvedValue({ imageUrl: null, color: "rose" });
});

const swatch = (color: string) =>
  within(screen.getByRole("radiogroup")).getByRole("radio", {
    name: `account.avatar.color.${color}`,
  });

// La pastille du compte lue : sa teinte est cochée dans le nuancier.
async function loaded(color = "sage") {
  await waitFor(() => expect(swatch(color).getAttribute("aria-checked")).toBe("true"));
}

describe("AvatarSection (mobile)", () => {
  it("montre les initiales, la teinte du compte cochée, sans retour aux initiales", async () => {
    renderRn(<AvatarSection />);

    await loaded();
    expect(swatch("rose").getAttribute("aria-checked")).toBe("false");
    expect(screen.getByText("account.avatar.choose")).toBeTruthy();
    expect(screen.queryByText("account.avatar.useInitials")).toBeNull();
  });

  // Sans la teinte du compte, le nuancier ferait choisir à l'aveugle : il attend la lecture.
  it("n'offre ni nuancier ni retour aux initiales tant que la pastille n'est pas lue", () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderRn(<AvatarSection />);

    expect(screen.getByText("account.avatar.choose")).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull();
    expect(screen.queryByText("account.avatar.useInitials")).toBeNull();
  });

  it("dit que la pastille n'a pas pu être lue, l'envoi restant possible", async () => {
    api.get.mockRejectedValue(new Error("hors ligne"));
    renderRn(<AvatarSection />);

    expect(await screen.findByText("account.avatar.error.load")).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull();

    press(screen.getByText("account.avatar.choose"));

    await waitFor(() => expect(pickAvatarPhoto).toHaveBeenCalledOnce());
  });

  /**
   * Le parcours complet : la photo préparée part au storage par l'URL signée, puis se rattache sous
   * le nom neutre et le poids MESURÉ après compression — ceux que l'URL a signés.
   */
  it("envoie la photo préparée, puis la rattache", async () => {
    renderRn(<AvatarSection />);
    await loaded();

    press(screen.getByText("account.avatar.choose"));

    const declared = { fileName: "photo.jpg", mimeType: "image/jpeg", size: 61_000 };
    await waitFor(() =>
      expect(api.attach).toHaveBeenCalledExactlyOnceWith({ storagePath: "k", ...declared }),
    );
    expect(api.requestUploadUrl).toHaveBeenCalledExactlyOnceWith(declared);
    expect(uploadFileToStorage).toHaveBeenCalledWith(
      "https://s3.test/put",
      PREPARED.uri,
      "image/jpeg",
    );
    // La photo est là : le nuancier, qui ne teinte que les initiales, s'efface.
    expect(await screen.findByText("account.avatar.change")).toBeTruthy();
    expect(screen.queryByRole("radiogroup")).toBeNull();
  });

  // Le logo transparent d'une entreprise part en PNG : la déclaration suit ce que la préparation rend.
  it("déclare et envoie le format que la préparation a retenu", async () => {
    vi.mocked(pickAvatarPhoto).mockResolvedValue({
      uri: "file:///cache/logo.png",
      size: 90_000,
      fileName: "photo.png",
      mimeType: "image/png",
    });
    renderRn(<AvatarSection />);
    await loaded();

    press(screen.getByText("account.avatar.choose"));

    await waitFor(() =>
      expect(uploadFileToStorage).toHaveBeenCalledWith(
        "https://s3.test/put",
        "file:///cache/logo.png",
        "image/png",
      ),
    );
    expect(api.requestUploadUrl).toHaveBeenCalledExactlyOnceWith({
      fileName: "photo.png",
      mimeType: "image/png",
      size: 90_000,
    });
  });

  // Un autre appareil a changé la photo entre-temps : le message de l'API, et la pastille relue.
  it("relit la pastille quand un autre appareil l'a devancée", async () => {
    api.remove.mockRejectedValue(new ApiError(409, "Changée ailleurs", null));
    api.get.mockResolvedValueOnce(PHOTO).mockResolvedValue(INITIALS);
    renderRn(<AvatarSection />);

    press(await screen.findByText("account.avatar.useInitials"));

    expect(await screen.findByText("Changée ailleurs")).toBeTruthy();
    await loaded();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("ne demande rien quand la photothèque est refermée", async () => {
    vi.mocked(pickAvatarPhoto).mockResolvedValue(null);
    renderRn(<AvatarSection />);
    await loaded();

    press(screen.getByText("account.avatar.choose"));

    await waitFor(() => expect(pickAvatarPhoto).toHaveBeenCalledOnce());
    expect(api.requestUploadUrl).not.toHaveBeenCalled();
    await loaded();
  });

  it("dit pourquoi aucune photo n'est partie", async () => {
    vi.mocked(pickAvatarPhoto).mockRejectedValue(new AvatarPhotoError("permission"));
    renderRn(<AvatarSection />);
    await loaded();

    press(screen.getByText("account.avatar.choose"));

    expect(await screen.findByText("account.avatar.error.permission")).toBeTruthy();
  });

  it("dit le refus de l'API, ou l'échec générique", async () => {
    api.requestUploadUrl.mockRejectedValueOnce(new ApiError(400, "Format refusé", null));
    renderRn(<AvatarSection />);
    await loaded();

    press(screen.getByText("account.avatar.choose"));
    expect(await screen.findByText("Format refusé")).toBeTruthy();

    api.updateColor.mockRejectedValueOnce(new TypeError("Network request failed"));
    press(swatch("teal"));
    expect(await screen.findByText("account.avatar.error.generic")).toBeTruthy();
  });

  it("revient aux initiales", async () => {
    api.get.mockResolvedValue(PHOTO);
    renderRn(<AvatarSection />);

    press(await screen.findByText("account.avatar.useInitials"));

    await waitFor(() => expect(api.remove).toHaveBeenCalledOnce());
    await loaded();
  });

  it("enregistre la couleur choisie, et ne réécrit pas celle du compte", async () => {
    renderRn(<AvatarSection />);
    await loaded();

    press(swatch("sage"));
    expect(api.updateColor).not.toHaveBeenCalled();

    press(swatch("rose"));

    await waitFor(() => expect(api.updateColor).toHaveBeenCalledExactlyOnceWith({ color: "rose" }));
    await loaded("rose");
  });
});
