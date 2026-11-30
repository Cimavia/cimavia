import { renderHook } from "@testing-library/react";
import { getLocales } from "expo-localization";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAccountLocale } from "@/shared/hook/useAccountLocale";
import { authClient } from "@/shared/lib/auth";
import i18n from "@/shared/lib/i18n";

vi.mock("@/shared/lib/auth", () => ({ authClient: { useSession: vi.fn() } }));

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

/** Les langues réglées sur le téléphone, dans l'ordre de préférence. */
function phoneLanguages(tags: readonly string[]) {
  // Seul `languageTag` est lu : le reste d'un `Locale` d'expo-localization n'apprendrait rien.
  vi.mocked(getLocales).mockReturnValue(
    tags.map((languageTag) => ({ languageTag })) as unknown as ReturnType<typeof getLocales>,
  );
}

beforeEach(async () => {
  vi.clearAllMocks();
  await i18n.changeLanguage("fr");
});

describe("useAccountLocale (mobile)", () => {
  it("met l'interface dans la langue du compte, quelle que soit celle du téléphone", () => {
    phoneLanguages(["fr-FR"]);
    setup("en");

    expect(i18n.language).toBe("en");
  });

  it("garde la langue du téléphone tant que personne n'est connecté", () => {
    phoneLanguages(["de-DE", "en-GB"]);
    setup(undefined);

    expect(i18n.language).toBe("en");
  });

  it("suit un changement de langue du compte, sans redémarrage", () => {
    phoneLanguages(["fr-FR"]);
    const { sessionBecomes } = setup("fr");

    sessionBecomes("en");

    expect(i18n.language).toBe("en");
  });

  // La session mobile survit à la fermeture de l'app : sans ça, le compte suivant sur ce téléphone
  // verrait l'écran de connexion dans la langue du précédent.
  it("rend la langue du téléphone à la déconnexion", () => {
    phoneLanguages(["fr-FR"]);
    const { sessionBecomes } = setup("en");

    sessionBecomes(undefined);

    expect(i18n.language).toBe("fr");
  });
});
