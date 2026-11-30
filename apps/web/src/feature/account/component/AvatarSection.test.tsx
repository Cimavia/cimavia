import { ApiError } from "@cmv/shared";
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { avatarApi } from "@/feature/account/api";
import { AvatarSection } from "@/feature/account/component/AvatarSection";
import { toAvatarFile, UnreadableAvatarImageError } from "@/feature/account/lib/avatar-image";
import { uploadToSignedUrl } from "@/shared/lib/upload";
import { renderWithProviders } from "../../../../test/render";

vi.mock("@/feature/account/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/account/api")>();
  return {
    ...actual,
    avatarApi: {
      get: vi.fn(),
      requestUploadUrl: vi.fn(),
      attach: vi.fn(),
      remove: vi.fn(),
      updateColor: vi.fn(),
    },
  };
});
// jsdom ne décode ni n'encode d'image : la compression a son propre test (`avatar-image.test`).
vi.mock("@/feature/account/lib/avatar-image", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/feature/account/lib/avatar-image")>()),
  toAvatarFile: vi.fn(),
}));
vi.mock("@/shared/lib/upload", () => ({ uploadToSignedUrl: vi.fn() }));
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "u-1", name: "Léa Martin" } } }) },
}));

const INITIALS = { imageUrl: null, color: "sage" as const };
const PHOTO = { imageUrl: "https://s3.test/lea.jpg", color: "sage" as const };
const COMPRESSED = new File(["jpeg"], "photo.jpg", { type: "image/jpeg" });
const PREPARED = { file: COMPRESSED, fileName: "photo.jpg", mimeType: "image/jpeg" as const };

const api = vi.mocked(avatarApi);

beforeEach(() => {
  vi.clearAllMocks();
  api.get.mockResolvedValue(INITIALS);
  vi.mocked(toAvatarFile).mockResolvedValue(PREPARED);
  vi.mocked(uploadToSignedUrl).mockResolvedValue(undefined);
  api.requestUploadUrl.mockResolvedValue({
    uploadUrl: "https://s3.test/put",
    storagePath: "k",
    expiresIn: 300,
  });
  api.attach.mockResolvedValue(PHOTO);
  api.remove.mockResolvedValue(INITIALS);
  api.updateColor.mockResolvedValue({ imageUrl: null, color: "rose" });
});

// Le HEIC d'un iPhone : `image/*` le laisse choisir, la compression dira si elle sait le lire.
async function choose(user: ReturnType<typeof renderWithProviders>["user"]) {
  const heic = new File(["raw"], "IMG_0042.HEIC", { type: "image/heic" });
  await user.upload(screen.getByTestId("avatar-file"), heic);
}

const swatch = (color: string) =>
  screen.getByRole("button", { name: `account.avatar.color.${color}` });

// La pastille du compte lue : sa teinte est enfoncée dans le nuancier.
async function loaded(color = "sage") {
  await waitFor(() => expect(swatch(color)).toHaveAttribute("aria-pressed", "true"));
}

describe("AvatarSection", () => {
  it("montre les initiales sur leur couleur, la teinte du compte enfoncée", async () => {
    renderWithProviders(<AvatarSection />);

    await loaded();
    expect(swatch("rose")).toHaveAttribute("aria-pressed", "false");
    expect(screen.getByRole("button", { name: "account.avatar.choose" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "account.avatar.useInitials" })).toBeNull();
  });

  // Sans la teinte du compte, le nuancier ferait choisir à l'aveugle : il attend la lecture.
  it("n'offre ni nuancier ni retour aux initiales tant que la pastille n'est pas lue", () => {
    api.get.mockReturnValue(new Promise(() => {}));
    renderWithProviders(<AvatarSection />);

    expect(screen.getByRole("button", { name: "account.avatar.choose" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "account.avatar.color.sage" })).toBeNull();
    expect(screen.queryByRole("button", { name: "account.avatar.useInitials" })).toBeNull();
  });

  it("dit que la pastille n'a pas pu être lue, l'envoi restant possible", async () => {
    api.get.mockRejectedValue(new Error("hors ligne"));
    renderWithProviders(<AvatarSection />);

    expect(await screen.findByRole("alert")).toHaveTextContent("account.avatar.error.load");
    expect(screen.getByRole("button", { name: "account.avatar.choose" })).toBeEnabled();
    expect(screen.queryByRole("button", { name: "account.avatar.color.sage" })).toBeNull();
  });

  /**
   * Le parcours complet : la photo compressée part au storage par l'URL signée, puis se rattache
   * sous le nom neutre et la taille COMPRESSÉE — ceux que l'URL a signés.
   */
  it("envoie la photo compressée, puis la rattache", async () => {
    const { user } = renderWithProviders(<AvatarSection />);
    await loaded();

    await choose(user);

    const declared = { fileName: "photo.jpg", mimeType: "image/jpeg", size: COMPRESSED.size };
    await waitFor(() =>
      expect(api.attach).toHaveBeenCalledExactlyOnceWith({ storagePath: "k", ...declared }),
    );
    expect(api.requestUploadUrl).toHaveBeenCalledExactlyOnceWith(declared);
    expect(uploadToSignedUrl).toHaveBeenCalledWith(
      "https://s3.test/put",
      COMPRESSED,
      expect.any(Function),
    );
    expect(await screen.findByText("account.avatar.toast.photoSaved")).toBeInTheDocument();
    // La photo est là : le nuancier, qui ne teinte que les initiales, s'efface.
    expect(document.querySelector('img[src="https://s3.test/lea.jpg"]')).not.toBeNull();
    expect(screen.queryByRole("button", { name: "account.avatar.color.sage" })).toBeNull();
    expect(screen.getByRole("button", { name: "account.avatar.change" })).toBeInTheDocument();
  });

  // Le logo transparent d'une entreprise part en PNG : la déclaration suit ce que la préparation rend.
  it("déclare le format que la préparation a retenu", async () => {
    const logo = new File(["png"], "photo.png", { type: "image/png" });
    vi.mocked(toAvatarFile).mockResolvedValue({
      file: logo,
      fileName: "photo.png",
      mimeType: "image/png",
    });
    const { user } = renderWithProviders(<AvatarSection />);
    await loaded();

    await choose(user);

    await waitFor(() =>
      expect(api.requestUploadUrl).toHaveBeenCalledExactlyOnceWith({
        fileName: "photo.png",
        mimeType: "image/png",
        size: logo.size,
      }),
    );
  });

  it("dit qu'une image illisible n'est pas partie", async () => {
    vi.mocked(toAvatarFile).mockRejectedValue(new UnreadableAvatarImageError());
    const { user } = renderWithProviders(<AvatarSection />);
    await loaded();

    await choose(user);

    expect(await screen.findByText("account.avatar.error.unreadable")).toBeInTheDocument();
    expect(api.requestUploadUrl).not.toHaveBeenCalled();
  });

  it("dit le refus de l'API", async () => {
    api.requestUploadUrl.mockRejectedValue(new ApiError(400, "Format refusé", null));
    const { user } = renderWithProviders(<AvatarSection />);
    await loaded();

    await choose(user);

    expect(await screen.findByText("Format refusé")).toBeInTheDocument();
    expect(api.attach).not.toHaveBeenCalled();
  });

  // Un autre appareil a changé la photo entre-temps : le message de l'API, et la pastille relue.
  it("relit la pastille quand un autre appareil l'a devancée", async () => {
    api.remove.mockRejectedValue(new ApiError(409, "Changée ailleurs", null));
    api.get.mockResolvedValueOnce(PHOTO).mockResolvedValue(INITIALS);
    const { user } = renderWithProviders(<AvatarSection />);

    await user.click(await screen.findByRole("button", { name: "account.avatar.useInitials" }));

    expect(await screen.findByText("Changée ailleurs")).toBeInTheDocument();
    await loaded();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it("revient aux initiales", async () => {
    api.get.mockResolvedValue(PHOTO);
    const { user } = renderWithProviders(<AvatarSection />);

    await user.click(await screen.findByRole("button", { name: "account.avatar.useInitials" }));

    await waitFor(() => expect(api.remove).toHaveBeenCalledOnce());
    await loaded();
    expect(screen.getByRole("button", { name: "account.avatar.choose" })).toBeInTheDocument();
    expect(screen.getByText("account.avatar.toast.photoRemoved")).toBeInTheDocument();
  });

  it("enregistre la couleur choisie, et ne réécrit pas celle du compte", async () => {
    const { user } = renderWithProviders(<AvatarSection />);
    await loaded();

    await user.click(swatch("sage"));
    expect(api.updateColor).not.toHaveBeenCalled();

    await user.click(swatch("rose"));

    await waitFor(() => expect(api.updateColor).toHaveBeenCalledExactlyOnceWith({ color: "rose" }));
    await loaded("rose");
  });
});
