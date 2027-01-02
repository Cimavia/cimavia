import { Locale, schemaMessage } from "@cmv/shared";
import { NotFoundException } from "@nestjs/common";
import { describe, expect, it } from "vitest";
import { en } from "./locale/en";
import { fr } from "./locale/fr";
import { schemaEn } from "./locale/schema.en";
import { refusal, refusalText } from "./refusal";

describe("refusal (#936)", () => {
  it("garde la phrase française pour message : ce que lisent les logs et Sentry", () => {
    const exception = new NotFoundException(refusal("plan.notFound"));

    expect(exception.message).toBe("Planification introuvable");
  });

  it("se rend dans la langue demandée, paramètres compris", () => {
    const tooLong = refusal("plan.tooManyWeeks", { max: 52 });

    expect(refusalText(tooLong, Locale.FR)).toBe("Un cycle ne peut pas dépasser 52 semaines");
    expect(refusalText(tooLong, Locale.EN)).toBe("A cycle can't be longer than 52 weeks");
  });

  it("accorde le décompte anglais des séances", () => {
    const cited = (count: number) =>
      refusalText(refusal("exercise.usedInSessions", { count }), Locale.EN);

    expect(cited(1)).toBe("Exercise used in 1 session: remove it from there first");
    expect(cited(2)).toBe("Exercise used in 2 sessions: remove it from there first");
  });

  it("traduit aussi le message d'un schéma partagé, levé tel quel par un service", () => {
    const message = schemaMessage("grid.unknownMetric");

    expect(refusalText({ message }, Locale.EN)).toBe(
      "This column refers to a metric that can't be found.",
    );
  });

  it("laisse tel quel un texte sans traduction, et n'invente rien sans message", () => {
    expect(refusalText("Object storage non configuré", Locale.EN)).toBe(
      "Object storage non configuré",
    );
    expect(refusalText({ status: "degraded" }, Locale.EN)).toBeUndefined();
  });

  // Une entrée recopiée du français compilerait : c'est la seule chose que le type ne voit pas.
  it("n'a aucune entrée anglaise restée en français", () => {
    const params = { ids: ["a"], count: 2, max: 2, date: "d", week: 1, id: "i", param: "as" };
    const text = (entry: unknown) =>
      typeof entry === "function"
        ? entry({ ...params, reason: "r", received: 1, expected: 2 })
        : entry;
    const same = (Object.keys(fr) as (keyof typeof fr)[]).filter(
      (key) => text(fr[key]) === text(en[key]),
    );

    expect(same).toEqual([]);

    // Le français d'un message de schéma n'est lisible que rendu, par `schemaMessage`.
    const french = schemaMessage as (key: string, params: unknown) => string;
    const sameSchema = Object.entries(schemaEn)
      .filter(([key, entry]) => text(entry) === french(key, params))
      .map(([key]) => key);

    expect(sameSchema).toEqual([]);
  });
});
