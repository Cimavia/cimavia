import { render } from "@testing-library/react";
import { ThemeProvider } from "expo-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import RootLayout, { ErrorBoundary } from "@/app/_layout";
import { CmvCrashScreen } from "@/shared/component/CmvCrashScreen";
import { useAccountLocale } from "@/shared/hook/useAccountLocale";
import { useSentryUser } from "@/shared/hook/useSentryUser";
import { navigationTheme } from "@/shared/theme/navigation";

vi.mock("@/shared/hook/useSentryUser", () => ({ useSentryUser: vi.fn() }));
vi.mock("@/shared/hook/useAccountLocale", () => ({ useAccountLocale: vi.fn() }));

beforeEach(() => {
  vi.clearAllMocks();
});

/**
 * Ce test vit ICI et non à côté de `app/_layout.tsx`, contre l'usage du dépôt — et ce n'est pas
 * un choix de rangement.
 *
 * Expo-router construit ses routes par `require.context(APP_ROOT, true, /.*\.[tj]sx?$/)` : TOUT
 * fichier `.ts`/`.tsx` sous `app/` est embarqué comme une route, seuls `+api` et `+html` étant
 * exclus. Un fichier de test y importerait `vitest`, donc `vite`, dont le code Node contient un
 * `import(filepath)` dynamique que Metro refuse — et le bundle mobile ENTIER cesse de se
 * construire, avec une erreur qui ne nomme ni le test ni la route.
 *
 * Contrairement à TanStack côté web, qui avertit et se laisse configurer, expo-router n'offre
 * aucun moyen d'ignorer un fichier. `app/` ne peut donc contenir aucun test, jamais.
 */
describe("layout racine", () => {
  it("expose l'écran de crash sous le nom qu'expo-router branche", () => {
    /**
     * Ce test ne vérifie pas un comportement mais un CÂBLAGE, invisible autrement : expo-router
     * n'enveloppe le layout dans son `Try` que si le fichier exporte un nom `ErrorBoundary`
     * exactement. Renommer cet export, ou le retirer en « nettoyant » un fichier qui n'a par
     * ailleurs aucune raison de contenir autre chose qu'un shell, ferait retomber l'app au
     * comportement d'avant — fermeture pure et simple — sans qu'aucun test ne devienne rouge.
     */
    expect(ErrorBoundary).toBe(CmvCrashScreen);
  });

  it("pose l'identité Sentry ici, et pas dans un écran", () => {
    render(<RootLayout />);

    // C'est le seul composant monté sur TOUTES les routes. Déplacer cet appel dans un écran —
    // même celui du tableau de bord — le retirerait des écrans d'authentification, où un crash
    // redeviendrait anonyme. Ce test est ce qui rend ce déplacement rouge.
    expect(useSentryUser).toHaveBeenCalled();
  });

  it("pose la langue du compte ici, et pas dans un écran", () => {
    render(<RootLayout />);

    // Même raison que l'identité Sentry : ailleurs, les écrans de connexion garderaient la langue
    // du compte précédent après une déconnexion.
    expect(useAccountLocale).toHaveBeenCalled();
  });

  it("donne le thème au ThemeProvider d'expo-router, le seul que lisent ses navigateurs", () => {
    render(<RootLayout />);

    // expo-router embarque sa propre copie de React Navigation, avec son propre contexte : un
    // ThemeProvider importé de `@react-navigation/native` compile, se monte, et n'atteint aucun
    // navigateur — le fond des piles restait blanc, et la pastille d'onglet rouge (#945).
    expect(vi.mocked(ThemeProvider).mock.lastCall?.[0]).toMatchObject({ value: navigationTheme });
  });
});
