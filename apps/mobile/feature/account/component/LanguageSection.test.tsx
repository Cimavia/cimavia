import { screen, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { LanguageSection } from "@/feature/account/component/LanguageSection";
import { authClient } from "@/shared/lib/auth";
import { press, renderRn } from "../../../test/render";

// Better Auth est coupé : ce qui s'éprouve ici est ce que la section LUI demande, et ce qu'elle
// fait de sa réponse. La bascule de l'app elle-même est celle de `useAccountLocale`.
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: vi.fn(), updateUser: vi.fn() },
}));

const updateUser = vi.mocked(authClient.updateUser);
const FRENCH = "account.language.option.fr";
const ENGLISH = "account.language.option.en";

function accountIn(locale: string) {
  vi.mocked(authClient.useSession).mockReturnValue({
    data: { user: { id: "u-1", locale } },
  } as unknown as ReturnType<typeof authClient.useSession>);
}

const chip = (container: HTMLElement, name: string) =>
  within(container).getByRole("radio", { name });

beforeEach(() => {
  vi.clearAllMocks();
  accountIn("fr");
  updateUser.mockResolvedValue({ data: { status: true }, error: null } as never);
});

describe("LanguageSection (mobile)", () => {
  it("propose les deux langues, celle du compte cochée", () => {
    accountIn("en");
    const { container } = renderRn(<LanguageSection />);

    expect(chip(container, ENGLISH).getAttribute("aria-checked")).toBe("true");
    expect(chip(container, FRENCH).getAttribute("aria-checked")).toBe("false");
  });

  // C'est par cet écran qu'on retrouve son chemin dans une langue qu'on ne lit pas : le lecteur
  // d'écran doit dire de quoi le groupe est le choix.
  it("nomme le groupe des langues", () => {
    renderRn(<LanguageSection />);

    expect(screen.getByRole("radiogroup", { name: "account.language.title" })).toBeTruthy();
  });

  it("enregistre la langue choisie sur le compte", async () => {
    const { container } = renderRn(<LanguageSection />);

    press(chip(container, ENGLISH));

    await waitFor(() => expect(updateUser).toHaveBeenCalledExactlyOnceWith({ locale: "en" }));
  });

  // Rien à écrire : un aller-retour pour reposer la même valeur ne ferait que fermer le choix.
  it("n'écrit rien quand on rechoisit la langue du compte", () => {
    const { container } = renderRn(<LanguageSection />);

    press(chip(container, FRENCH));

    expect(updateUser).not.toHaveBeenCalled();
  });

  // Une langue illisible en base s'affiche sous le français de repli : le choisir doit l'écrire,
  // sans quoi e-mails et push partiraient d'une valeur que l'écran ne montre pas.
  it("écrit la langue affichée quand celle du compte est illisible", async () => {
    accountIn("de");
    const { container } = renderRn(<LanguageSection />);
    expect(chip(container, FRENCH).getAttribute("aria-checked")).toBe("true");

    press(chip(container, FRENCH));

    await waitFor(() => expect(updateUser).toHaveBeenCalledExactlyOnceWith({ locale: "fr" }));
  });

  /**
   * Better Auth RÉSOUT sa promesse sur un refus, l'erreur dans le résultat : sans la relancer, la
   * mutation passerait pour réussie et la langue resterait la même sans un mot.
   */
  it("dit l'échec quand l'API refuse", async () => {
    updateUser.mockResolvedValue({ data: null, error: { status: 400 } } as never);
    const { container } = renderRn(<LanguageSection />);

    press(chip(container, ENGLISH));

    expect(await screen.findByText("account.language.error")).toBeTruthy();
  });

  it("dit l'échec quand le réseau manque", async () => {
    updateUser.mockRejectedValue(new TypeError("Network request failed"));
    const { container } = renderRn(<LanguageSection />);

    press(chip(container, ENGLISH));

    expect(await screen.findByText("account.language.error")).toBeTruthy();
  });
});
