import { describe, expect, it } from "vitest";
import { requestLocale } from "./request-locale";

describe("requestLocale (#936)", () => {
  it.each([
    ["en", "en"],
    ["en-GB,en;q=0.9,fr;q=0.8", "en"],
    ["fr-FR, en;q=0.5", "fr"],
    // L'espagnol n'a pas de catalogue : la préférence suivante l'emporte.
    ["es, en;q=0.8", "en"],
    [["de", "en"], "en"],
  ])("lit la première langue que l'app parle : %s → %s", (header, locale) => {
    expect(requestLocale(header)).toBe(locale);
  });

  it.each([undefined, "", "*", "es", "undefined"])("répond en français pour « %s »", (header) => {
    expect(requestLocale(header)).toBe("fr");
  });
});
