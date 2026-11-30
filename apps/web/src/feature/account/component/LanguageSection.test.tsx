import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageSection } from "@/feature/account/component/LanguageSection";
import { renderWithProviders } from "../../../../test/render";

const { useSessionMock, updateUserMock } = vi.hoisted(() => ({
  useSessionMock: vi.fn(),
  updateUserMock: vi.fn(),
}));

// Better Auth est coupé : ce qui s'éprouve ici est ce que la section LUI demande, et ce qu'elle
// fait de sa réponse. La bascule de l'écran elle-même est celle de `useAccountLocale`.
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => useSessionMock(), updateUser: updateUserMock },
}));

const FRENCH = "account.language.option.fr";
const ENGLISH = "account.language.option.en";

function accountIn(locale: string) {
  useSessionMock.mockReturnValue({ data: { user: { id: "u-1", locale } } });
}

beforeEach(() => {
  vi.clearAllMocks();
  accountIn("fr");
  updateUserMock.mockResolvedValue({ data: { status: true }, error: null });
});

describe("LanguageSection", () => {
  it("propose les deux langues, celle du compte enfoncée", () => {
    accountIn("en");
    renderWithProviders(<LanguageSection />);

    expect(screen.getByRole("button", { name: ENGLISH })).toHaveAttribute("aria-pressed", "true");
    expect(screen.getByRole("button", { name: FRENCH })).toHaveAttribute("aria-pressed", "false");
  });

  // Un lecteur d'écran prononcerait sinon « English » avec la voix de la page.
  it("donne à chaque langue la sienne, pour qu'un lecteur d'écran la prononce juste", () => {
    renderWithProviders(<LanguageSection />);

    expect(screen.getByRole("button", { name: ENGLISH })).toHaveAttribute("lang", "en");
    expect(screen.getByRole("button", { name: FRENCH })).toHaveAttribute("lang", "fr");
  });

  it("enregistre la langue choisie sur le compte", async () => {
    const { user } = renderWithProviders(<LanguageSection />);

    await user.click(screen.getByRole("button", { name: ENGLISH }));

    await waitFor(() => expect(updateUserMock).toHaveBeenCalledExactlyOnceWith({ locale: "en" }));
  });

  // Rien à écrire : un aller-retour pour reposer la même valeur ne ferait que fermer le choix.
  it("n'écrit rien quand on rechoisit la langue du compte", async () => {
    const { user } = renderWithProviders(<LanguageSection />);

    await user.click(screen.getByRole("button", { name: FRENCH }));

    expect(updateUserMock).not.toHaveBeenCalled();
  });

  // Une langue illisible en base s'affiche sous le français de repli : le choisir doit l'écrire,
  // sans quoi e-mails et push partiraient d'une valeur que l'écran ne montre pas.
  it("écrit la langue affichée quand celle du compte est illisible", async () => {
    accountIn("de");
    const { user } = renderWithProviders(<LanguageSection />);
    expect(screen.getByRole("button", { name: FRENCH })).toHaveAttribute("aria-pressed", "true");

    await user.click(screen.getByRole("button", { name: FRENCH }));

    await waitFor(() => expect(updateUserMock).toHaveBeenCalledExactlyOnceWith({ locale: "fr" }));
  });

  /**
   * Better Auth RÉSOUT sa promesse sur un refus, l'erreur dans le résultat : sans la relancer, la
   * mutation passerait pour réussie et la langue resterait la même sans un mot.
   */
  it("dit l'échec quand l'API refuse", async () => {
    updateUserMock.mockResolvedValue({ data: null, error: { status: 400 } });
    const { user } = renderWithProviders(<LanguageSection />);

    await user.click(screen.getByRole("button", { name: ENGLISH }));

    expect(await screen.findByText("account.language.error")).toBeInTheDocument();
  });

  it("dit l'échec quand le réseau manque", async () => {
    updateUserMock.mockRejectedValue(new TypeError("Failed to fetch"));
    const { user } = renderWithProviders(<LanguageSection />);

    await user.click(screen.getByRole("button", { name: ENGLISH }));

    expect(await screen.findByText("account.language.error")).toBeInTheDocument();
  });
});
