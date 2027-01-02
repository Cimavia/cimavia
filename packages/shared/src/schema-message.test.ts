import { describe, expect, it } from "vitest";
import { createPlanSchema } from "./dto/plan.schema";
import {
  SESSION_MAX_EXERCISES,
  SESSION_TOO_MANY_EXERCISES_MESSAGE,
} from "./dto/session-limits.schema";
import { namedSchemaMessage } from "./schema-message";

describe("schemaMessage (#936)", () => {
  it("donne au schéma sa phrase française, que l'API sait renommer", () => {
    const issues = createPlanSchema.safeParse({ startDate: "2027-01-05" }).error?.issues ?? [];
    const monday = issues.find((issue) => issue.path[0] === "startDate")?.message ?? "";

    expect(monday).toBe("La date de début doit être un lundi");
    expect(namedSchemaMessage(monday)).toEqual({ key: "plan.startsOnMonday", params: undefined });
  });

  it("retient les paramètres du texte", () => {
    expect(SESSION_TOO_MANY_EXERCISES_MESSAGE).toBe(
      `Une séance ne peut pas dépasser ${SESSION_MAX_EXERCISES} exercices.`,
    );
    expect(namedSchemaMessage(SESSION_TOO_MANY_EXERCISES_MESSAGE)).toEqual({
      key: "session.tooManyExercises",
      params: { max: SESSION_MAX_EXERCISES },
    });
  });

  it("ne reconnaît pas un texte qu'aucun schéma n'a écrit", () => {
    expect(namedSchemaMessage("Ce champ est requis.")).toBeNull();
  });
});
