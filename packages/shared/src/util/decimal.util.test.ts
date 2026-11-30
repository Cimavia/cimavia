import { describe, expect, it } from "vitest";
import { decimalPlaces, formatDecimal, parseDecimal, roundedLike } from "./decimal.util";

describe("parseDecimal", () => {
  it.each([
    ["12", 12],
    ["12,5", 12.5],
    ["12.5", 12.5],
    ["  12,5  ", 12.5],
    [",5", 0.5],
    [",55", 0.55],
    ["0,5", 0.5],
    ["12,", 12],
    ["-2,5", -2.5],
    ["0", 0],
  ])("interprète %s", (input, expected) => {
    expect(parseDecimal(input, "fr")).toBe(expected);
  });

  it("lit le point comme un séparateur décimal, jamais comme un séparateur de milliers", () => {
    expect(parseDecimal("1.500", "fr")).toBe(1.5);
    expect(parseDecimal("1.500", "en")).toBe(1.5);
  });

  it.each([
    ["abc", "du texte"],
    ["", "une chaîne vide"],
    ["   ", "des espaces"],
    ["12,5,3", "deux séparateurs"],
    ["12 5", "une espace au milieu"],
    ["1e3", "une écriture exponentielle"],
    ["0x10", "de l'hexadécimal"],
    ["Infinity", "l'infini"],
    ["-", "un signe seul"],
    [",", "un séparateur seul"],
  ])("refuse %s — %s", (input) => {
    expect(parseDecimal(input, "fr")).toBeNull();
  });

  it("refuse une saisie absente", () => {
    expect(parseDecimal(null, "fr")).toBeNull();
    expect(parseDecimal(undefined, "fr")).toBeNull();
  });

  // Un anglophone qui tape « 1,500 » veut 1 500 : la lire 1,5 changerait la consigne en silence.
  it.each(["1,500", "12,500", "-1,500", "0,125"])(
    "refuse %s en anglais, où la virgule groupe les milliers (#89)",
    (input) => {
      expect(parseDecimal(input, "en")).toBeNull();
    },
  );

  it("garde la virgule décimale en français, même devant trois chiffres", () => {
    expect(parseDecimal("1,500", "fr")).toBe(1.5);
    expect(parseDecimal("0,125", "fr")).toBe(0.125);
  });

  // Une virgule qui ne précède pas trois chiffres ne groupe aucun millier : rien d'ambigu.
  it.each([
    ["12,5", 12.5],
    ["1,25", 1.25],
    ["1234,567", 1234.567],
    [",500", 0.5],
  ])("lit %s en anglais comme un décimal", (input, expected) => {
    expect(parseDecimal(input, "en")).toBe(expected);
  });
});

describe("formatDecimal", () => {
  it("écrit le séparateur de la langue du lecteur", () => {
    expect(formatDecimal(12.5, "fr")).toBe("12,5");
    expect(formatDecimal(12.5, "en")).toBe("12.5");
  });

  it("n'ajoute aucun séparateur de milliers, pour que l'écriture se ressaisisse telle quelle", () => {
    expect(formatDecimal(1500, "fr")).toBe("1500");
    // En anglais, la virgule des milliers se lirait comme une décimale à la ressaisie (#89).
    expect(formatDecimal(1500.25, "en")).toBe("1500.25");
    expect(parseDecimal(formatDecimal(1500.25, "fr"), "fr")).toBe(1500.25);
    expect(parseDecimal(formatDecimal(1500.25, "en"), "en")).toBe(1500.25);
  });

  it("rend le nombre exact, sans l'arrondir à trois décimales", () => {
    expect(formatDecimal(0.1234, "fr")).toBe("0,1234");
  });

  it("écrit un entier sans décimale", () => {
    expect(formatDecimal(12, "fr")).toBe("12");
    expect(formatDecimal(-2.5, "fr")).toBe("-2,5");
  });
});

describe("decimalPlaces", () => {
  it.each([
    [12, 0],
    [12.5, 1],
    [0.25, 2],
    [-2.125, 3],
  ])("compte les décimales de %s", (value, expected) => {
    expect(decimalPlaces(value)).toBe(expected);
  });

  it("ne compte pas une écriture exponentielle", () => {
    expect(decimalPlaces(1e-7)).toBeNull();
  });
});

describe("roundedLike", () => {
  it("ramène le calcul aux décimales de ses opérandes", () => {
    expect(roundedLike(0 + 3 * 0.1, 0, 0.1)).toBe(0.3);
    expect(roundedLike(60 + 2.25, 60, 2.25)).toBe(62.25);
  });

  it("garde un entier entier", () => {
    expect(roundedLike(62, 60, 2)).toBe(62);
  });

  it("laisse le calcul tel quel si un opérande s'écrit en exponentielle", () => {
    expect(roundedLike(1e-7 + 0.1, 1e-7, 0.1)).toBe(1e-7 + 0.1);
  });
});
