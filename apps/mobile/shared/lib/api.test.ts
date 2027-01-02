import i18n from "i18next";
import { afterEach, describe, expect, it, vi } from "vitest";
// Le catalogue réel, comme au démarrage de l'app : le test lit le texte, donc que la clé existe.
import "./i18n";

vi.mock("@/shared/lib/auth", () => ({ authClient: { getCookie: () => "session=a" } }));

// `@cmv/shared` retient le `fetch` du runtime à l'import, et l'amorçage des tests l'a déjà chargé : le
// faux se pose, puis les modules se relisent.
const fetchMock = vi.fn(async (_url: string, _init: { headers: Record<string, string> }) => ({
  ok: true,
  status: 204,
  headers: { get: () => null },
  text: async () => "",
}));
vi.stubGlobal("fetch", fetchMock);
vi.resetModules();
const { ApiError, api, apiErrorMessage } = await import("./api");

// iOS enverrait la langue du SYSTÈME : l'API rendrait ses refus dans une autre langue que l'écran
// (#936).
describe("api", () => {
  afterEach(() => i18n.changeLanguage("fr"));

  it("envoie la session et la langue affichée, relues à chaque requête", async () => {
    await api.get("/plans");
    await i18n.changeLanguage("en");
    await api.get("/plans");

    expect(fetchMock.mock.calls.map(([, init]) => init.headers)).toEqual([
      { Cookie: "session=a", "Accept-Language": "fr" },
      { Cookie: "session=a", "Accept-Language": "en" },
    ]);
  });
});

// La décision, cas par cas, est éprouvée dans `@cmv/shared` ; ici, le câblage au catalogue (#782).
describe("apiErrorMessage", () => {
  it("dit le 429 de la limite de débit en français", () => {
    expect(apiErrorMessage(new ApiError(429, "Trop de requêtes", null))).toBe(
      "Trop de demandes d'affilée. Patiente un instant, puis réessaie.",
    );
  });
});
