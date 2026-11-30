import { describe, expect, it } from "vitest";
import { Locale, localeSchema, resolveLocale, supportedLocaleOf } from "./locale";

describe("Locale", () => {
  /**
   * Ces valeurs sont PERSISTÉES (`User.locale`, une `String` en base, défaut `"fr"`) et servent de
   * clé au catalogue de mails. En renommer une rendrait les comptes existants illisibles dans leur
   * langue, sans erreur : ils retomberaient en silence sur le repli.
   */
  it("expose les deux langues sous leur code persisté", () => {
    expect(Locale).toEqual({ FR: "fr", EN: "en" });
  });
});

describe("localeSchema", () => {
  it("accepte les langues que l'app parle", () => {
    expect(localeSchema.parse("fr")).toBe("fr");
    expect(localeSchema.parse("en")).toBe("en");
  });

  // Une étiquette avec région n'est pas une langue de compte : c'est au client de la ramener.
  it.each(["de", "en-GB", "FR", ""])("refuse « %s »", (value) => {
    expect(localeSchema.safeParse(value).success).toBe(false);
  });
});

describe("supportedLocaleOf", () => {
  it("ne garde que la langue d'une étiquette, quelle qu'en soit la casse", () => {
    expect(supportedLocaleOf("en-GB")).toBe("en");
    expect(supportedLocaleOf("fr-CA")).toBe("fr");
    expect(supportedLocaleOf("EN")).toBe("en");
    expect(supportedLocaleOf("fr")).toBe("fr");
  });

  it("rend null pour une langue que l'app ne parle pas, ou rien", () => {
    expect(supportedLocaleOf("de-DE")).toBeNull();
    expect(supportedLocaleOf("")).toBeNull();
    expect(supportedLocaleOf(null)).toBeNull();
    expect(supportedLocaleOf(undefined)).toBeNull();
  });
});

describe("resolveLocale", () => {
  it("prend la langue du compte, quelle que soit celle de l'appareil", () => {
    expect(resolveLocale("fr", ["en-US"])).toBe("fr");
    expect(resolveLocale("en", ["fr-FR"])).toBe("en");
  });

  it("sans compte, prend la première langue de l'appareil que l'app parle", () => {
    expect(resolveLocale(null, ["de-DE", "en-GB", "fr-FR"])).toBe("en");
    expect(resolveLocale(undefined, ["fr-BE"])).toBe("fr");
  });

  it("sans compte ni langue d'appareil parlée, rend le français", () => {
    expect(resolveLocale(null, ["de-DE", "es"])).toBe("fr");
    expect(resolveLocale(null, [])).toBe("fr");
  });

  // Rien ne devrait plus l'écrire (`localeSchema`), mais une ligne ancienne le pourrait.
  it("ignore une langue de compte illisible au profit de l'appareil", () => {
    expect(resolveLocale("de", ["en-US"])).toBe("en");
    expect(resolveLocale("en-GB", [])).toBe("fr");
  });
});
