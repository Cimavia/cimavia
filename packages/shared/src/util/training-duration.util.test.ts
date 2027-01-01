import { describe, expect, it } from "vitest";
import {
  formatCountdown,
  formatTrainingDuration,
  parseTrainingDuration,
  TRAINING_DURATION_MAX_SECONDS,
} from "./training-duration.util";

describe("parseTrainingDuration", () => {
  it.each([
    ["150", 150],
    ["2:30", 150],
    ["2m30", 150],
    ["2min30", 150],
    ["2'30", 150],
    ["  2'30  ", 150],
    ["2'", 120],
    ["3:00", 180],
    ["30s", 30],
    ["30 s", 30],
    ["2 m 30 s", 150],
    ["12:30", 750],
    ["0", 0],
  ])("interprète %s", (input, expected) => {
    expect(parseTrainingDuration(input)).toBe(expected);
  });

  it("compte un nombre nu en SECONDES, jamais en minutes", () => {
    expect(parseTrainingDuration("90")).toBe(90);
  });

  it("fait déborder les secondes sur les minutes plutôt que de refuser", () => {
    // « 2:75 » vaut 3'15. Le rendu canonique montre aussitôt ce qui a été compris — c'est ce qui
    // rattrape la faute de frappe, mieux qu'un refus muet.
    expect(parseTrainingDuration("2:75")).toBe(195);
    expect(formatTrainingDuration(parseTrainingDuration("2:75"), "fr")).toBe("3'15");
  });

  it.each([
    ["abc", "du texte"],
    ["", "une chaîne vide"],
    ["-30", "une durée négative"],
    ["2h30", "une unité non gérée"],
    ["1e3", "une écriture exponentielle"],
    // Chaque motif est ancré des deux côtés : un préfixe ou une traîne ne passe pas.
    ["x2:30", "un préfixe avant les minutes"],
    ["2:30x", "une traîne après les secondes"],
    ["x30s", "un préfixe avant les secondes seules"],
    ["30sx", "une traîne après les secondes seules"],
    ["x150", "un préfixe avant un nombre nu"],
    ["150x", "une traîne après un nombre nu"],
  ])("refuse %s — %s", (input) => {
    expect(parseTrainingDuration(input)).toBeNull();
  });

  it("refuse une durée absente", () => {
    expect(parseTrainingDuration(null)).toBeNull();
    expect(parseTrainingDuration(undefined)).toBeNull();
  });

  it("refuse au-delà du plafond de 24 h", () => {
    expect(parseTrainingDuration(String(TRAINING_DURATION_MAX_SECONDS))).toBe(
      TRAINING_DURATION_MAX_SECONDS,
    );
    expect(parseTrainingDuration(String(TRAINING_DURATION_MAX_SECONDS + 1))).toBeNull();
  });
});

describe("formatTrainingDuration", () => {
  // Aux bornes de chaque forme, dans les deux langues. Une heure et demie reste en minutes : c'est
  // ce qui empêche « 2:30 » de se lire comme une heure (#950).
  it.each([
    [0, "0 s", "0 s"],
    [59, "59 s", "59 s"],
    [60, "1'", "1 min"],
    [61, "1'01", "1:01"],
    [90, "1'30", "1:30"],
    [3600, "60'", "60 min"],
    [5430, "90'30", "90:30"],
  ])("rend %s secondes en « %s », en anglais « %s »", (seconds, french, english) => {
    expect(formatTrainingDuration(seconds, "fr")).toBe(french);
    expect(formatTrainingDuration(seconds, "en")).toBe(english);
  });

  it("ne lit que la langue d'une étiquette régionale, et s'écrit à la française sinon", () => {
    expect(formatTrainingDuration(150, "en-GB")).toBe("2:30");
    expect(formatTrainingDuration(150, "de")).toBe("2'30");
  });

  it("rend null sur une durée absente — jamais « 0 s »", () => {
    expect(formatTrainingDuration(null, "fr")).toBeNull();
    expect(formatTrainingDuration(undefined, "en")).toBeNull();
  });

  // Un champ remis en forme à la sortie se relit à la validation suivante : une écriture que la
  // saisie ne comprendrait pas fermerait l'enregistrement sur une valeur juste.
  it.each(["fr", "en"])("se relit par la saisie tolérante (%s)", (locale) => {
    for (const seconds of [0, 59, 60, 61, 90, 3600, 5430]) {
      expect(parseTrainingDuration(formatTrainingDuration(seconds, locale))).toBe(seconds);
    }
  });
});

describe("formatCountdown", () => {
  it.each([
    [720, "12:00"],
    [121, "2:01"],
    [120, "2:00"],
    [45, "0:45"],
    [0, "0:00"],
  ])("garde m:ss en anglais, minute pleine comprise (%i s)", (seconds, expected) => {
    expect(formatCountdown(seconds, "en")).toBe(expected);
  });

  it.each([
    [121, "2'01"],
    [120, "2'"],
    [45, "45 s"],
  ])("s'écrit comme la consigne en français (%i s)", (seconds, expected) => {
    expect(formatCountdown(seconds, "fr")).toBe(expected);
  });
});
