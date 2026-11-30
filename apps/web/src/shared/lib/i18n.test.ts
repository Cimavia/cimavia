import { beforeEach, describe, expect, it, vi } from "vitest";

/**
 * L'instance i18n est un singleton de module : chaque test en reprend une neuve, sans catalogue
 * anglais chargé, pour éprouver le chargement lui-même.
 */
async function freshI18n() {
  vi.resetModules();
  return import("./i18n");
}

beforeEach(() => {
  vi.doUnmock("../locale/en.json");
});

describe("i18n (web)", () => {
  it("démarre en français, sans catalogue anglais dans le bundle", async () => {
    const { default: i18n } = await freshI18n();

    expect(i18n.language).toBe("fr");
    expect(i18n.hasResourceBundle("en", "translation")).toBe(false);
  });

  it("charge le catalogue anglais à la demande, puis bascule", async () => {
    const { default: i18n, changeLocale } = await freshI18n();

    await changeLocale("en");

    expect(i18n.language).toBe("en");
    expect(i18n.t("account.language.title")).toBe("Language");
    expect(document.documentElement.lang).toBe("en");
  });

  // Une déconnexion pendant le chargement de l'anglais : le chunk qui arrive ensuite ne doit pas
  // remettre la langue du compte qu'on vient de quitter.
  it("n'applique que la dernière langue demandée, quel que soit l'ordre des chargements", async () => {
    const { default: i18n, changeLocale } = await freshI18n();

    const english = changeLocale("en");
    await changeLocale("fr");
    await english;

    expect(i18n.language).toBe("fr");
  });

  // L'écran reste dans sa langue : pas de bascule sur des clés brutes faute de catalogue.
  it("rejette, sans changer de langue, quand le catalogue ne se charge pas", async () => {
    vi.doMock("../locale/en.json", () => {
      throw new Error("chunk introuvable");
    });
    const { default: i18n, changeLocale } = await freshI18n();

    await expect(changeLocale("en")).rejects.toThrow();

    expect(i18n.language).toBe("fr");
  });
});
