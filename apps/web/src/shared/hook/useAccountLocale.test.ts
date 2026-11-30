import * as Sentry from "@sentry/react";
import { renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useAccountLocale } from "@/shared/hook/useAccountLocale";
import { authClient } from "@/shared/lib/auth";
import i18n, { changeLocale } from "@/shared/lib/i18n";

vi.mock("@/shared/lib/auth", () => ({ authClient: { useSession: vi.fn() } }));
vi.mock("@sentry/react", () => ({ captureException: vi.fn() }));

type Session = { data: { user: { locale: string | null } } | null };

function session(locale: string | null | undefined): Session {
  return { data: locale === undefined ? null : { user: { locale } } };
}

/** `undefined` : personne n'est connecté. */
function setup(initial: string | null | undefined) {
  vi.mocked(authClient.useSession).mockReturnValue(
    session(initial) as unknown as ReturnType<typeof authClient.useSession>,
  );
  const view = renderHook(() => useAccountLocale());
  return {
    /** Rejoue le rendu avec une autre session — connexion, déconnexion, langue changée. */
    sessionBecomes(next: string | null | undefined) {
      vi.mocked(authClient.useSession).mockReturnValue(
        session(next) as unknown as ReturnType<typeof authClient.useSession>,
      );
      view.rerender();
    },
  };
}

function browserLanguages(languages: readonly string[]) {
  vi.spyOn(navigator, "languages", "get").mockReturnValue(languages);
}

beforeEach(async () => {
  vi.clearAllMocks();
  await changeLocale("fr");
});

afterEach(() => {
  vi.restoreAllMocks();
  vi.doUnmock("@/shared/locale/en.json");
});

/** Le catalogue anglais pas encore chargé : la bascule vers l'anglais passe par son chunk. */
function englishNotLoadedYet() {
  i18n.removeResourceBundle("en", "translation");
}

describe("useAccountLocale", () => {
  it("met l'interface dans la langue du compte, quelle que soit celle du navigateur", async () => {
    browserLanguages(["fr-FR"]);
    setup("en");

    await vi.waitFor(() => expect(i18n.language).toBe("en"));
  });

  it("garde la langue du navigateur tant que personne n'est connecté", async () => {
    browserLanguages(["de-DE", "en-GB"]);
    setup(undefined);

    await vi.waitFor(() => expect(i18n.language).toBe("en"));
  });

  it("suit un changement de langue du compte, sans rechargement", async () => {
    browserLanguages(["fr-FR"]);
    const { sessionBecomes } = setup("fr");

    sessionBecomes("en");

    await vi.waitFor(() => expect(i18n.language).toBe("en"));
  });

  // Sans ça, le compte suivant sur ce navigateur verrait l'écran de connexion dans la langue du
  // précédent.
  it("rend la langue du navigateur à la déconnexion", async () => {
    browserLanguages(["fr-FR"]);
    const { sessionBecomes } = setup("en");
    await vi.waitFor(() => expect(i18n.language).toBe("en"));

    sessionBecomes(undefined);

    await vi.waitFor(() => expect(i18n.language).toBe("fr"));
  });

  // Le chunk anglais arrive APRÈS la déconnexion : il ne doit pas remettre la langue du compte
  // qu'on vient de quitter sur l'écran de connexion du suivant.
  it("une déconnexion pendant le chargement de l'anglais garde la langue du navigateur", async () => {
    englishNotLoadedYet();
    browserLanguages(["fr-FR"]);
    const { sessionBecomes } = setup("en");

    sessionBecomes(undefined);
    await vi.waitFor(() => expect(i18n.hasResourceBundle("en", "translation")).toBe(true));

    expect(i18n.language).toBe("fr");
  });

  it("remonte à Sentry un catalogue qui ne se charge pas, l'interface gardant sa langue", async () => {
    englishNotLoadedYet();
    vi.doMock("@/shared/locale/en.json", () => {
      throw new Error("chunk introuvable");
    });
    browserLanguages(["fr-FR"]);
    setup("en");

    await vi.waitFor(() => expect(Sentry.captureException).toHaveBeenCalledOnce());
    expect(i18n.language).toBe("fr");
  });

  it("fait suivre la langue du document", async () => {
    browserLanguages(["fr-FR"]);
    setup("en");

    await vi.waitFor(() => expect(document.documentElement.lang).toBe("en"));
  });
});
