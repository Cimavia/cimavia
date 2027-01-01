import { ABOUT_BLANK, Locale, schemaMessage } from "@cmv/shared";
import { describe, expect, it } from "vitest";
import { z } from "zod";
import { ProblemException } from "../problem/problem.exception";
import { zodSafeParse } from "./zod.util";

// L'espace fine insécable que pose `Intl.NumberFormat("fr-FR")` entre les milliers.
const THIN = " ";

function refusal(schema: z.ZodType, data: unknown): { detail: string; pointer: string }[] {
  try {
    zodSafeParse(schema, data);
  } catch (error) {
    expect(error).toBeInstanceOf(ProblemException);
    expect(error).toMatchObject({ problemType: ABOUT_BLANK, status: 400 });
    return (error as ProblemException).errors ?? [];
  }
  throw new Error("zodSafeParse aurait dû refuser");
}

function message(schema: z.ZodType, data: unknown): string | undefined {
  return refusal(schema, data)[0]?.detail;
}

describe("zodSafeParse", () => {
  it("rend la donnée validée", () => {
    expect(zodSafeParse(z.object({ title: z.string() }), { title: "Bloc" })).toEqual({
      title: "Bloc",
    });
  });

  it("refuse en 400 avec le JSON Pointer du champ fautif, ou # à la racine", () => {
    expect(refusal(z.object({ plan: z.object({ title: z.string() }) }), { plan: {} })).toEqual([
      { pointer: "#/plan/title", detail: "Ce champ est requis." },
    ]);
    expect(refusal(z.string(), 3)).toEqual([{ pointer: "#", detail: "Valeur invalide." }]);
  });
});

describe("zodSafeParse — un refus sans message écrit sort en français (#319)", () => {
  it("dit la borne d'un texte trop long, jamais le texte anglais de Zod", () => {
    expect(message(z.string().max(200), "x".repeat(201))).toBe("Ce texte dépasse 200 caractères.");
    expect(message(z.string().max(5000), "x".repeat(5001))).toBe(
      `Ce texte dépasse 5${THIN}000 caractères.`,
    );
    expect(message(z.string().max(1), "xy")).toBe("Ce texte dépasse 1 caractère.");
  });

  it("dit d'un texte vide refusé par min(1) qu'il est requis, pas qu'il est trop court", () => {
    expect(message(z.string().min(1), "")).toBe("Ce champ est requis.");
    expect(message(z.string().min(2), "x")).toBe("Ce texte doit faire au moins 2 caractères.");
  });

  it("dit la borne d'une liste, singulier compris", () => {
    expect(message(z.array(z.string()).max(3), ["a", "b", "c", "d"])).toBe(
      "Cette liste dépasse 3 éléments.",
    );
    expect(message(z.array(z.string()).min(1), [])).toBe(
      "Cette liste doit compter au moins 1 élément.",
    );
    expect(message(z.set(z.string()).max(1), new Set(["a", "b"]))).toBe(
      "Cette liste dépasse 1 élément.",
    );
    expect(message(z.array(z.string()).length(2), ["a"])).toBe(
      "Cette liste doit compter au moins 2 éléments.",
    );
  });

  it("dit la borne d'un nombre, entier ou non, inclusive ou non — seul un nombre a lt et gt", () => {
    expect(message(z.number().max(10), 11)).toBe("Cette valeur ne peut pas dépasser 10.");
    expect(message(z.number().int().lt(10), 10)).toBe("Cette valeur doit rester sous 10.");
    expect(message(z.number().min(0), -5)).toBe("Cette valeur doit valoir au moins 0.");
    expect(message(z.number().positive(), 0)).toBe("Cette valeur doit dépasser 0.");
    expect(message(z.bigint().max(5n), 6n)).toBe("Cette valeur ne peut pas dépasser 5.");
  });

  it("dit qu'un champ absent est requis, et qu'un type faux est invalide", () => {
    expect(message(z.object({ title: z.string() }), {})).toBe("Ce champ est requis.");
    expect(message(z.object({ title: z.string() }), { title: 42 })).toBe("Valeur invalide.");
  });

  it("nomme une adresse e-mail invalide, et se replie sur « Valeur invalide. » ailleurs", () => {
    expect(message(z.email(), "pas-une-adresse")).toBe("Cette adresse e-mail n'est pas valide.");
    expect(message(z.uuid(), "pas-un-uuid")).toBe("Valeur invalide.");
    expect(message(z.enum(["A", "B"]), "C")).toBe("Valeur invalide.");
    expect(message(z.date().max(new Date(0)), new Date(1))).toBe("Valeur invalide.");
    expect(message(z.object({}).strict(), { inconnu: 1 })).toBe("Valeur invalide.");
  });

  it("laisse intact un message écrit par le schéma — refine comme regex", () => {
    expect(
      message(
        z.string().refine((value) => value === "lundi", { message: "Doit être un lundi" }),
        "mardi",
      ),
    ).toBe("Doit être un lundi");
    expect(message(z.string().regex(/^h/, { message: "Lien en http" }), "ftp")).toBe(
      "Lien en http",
    );
    expect(message(z.string().max(2, { message: "Titre trop long" }), "abc")).toBe(
      "Titre trop long",
    );
  });
});

describe("zodSafeParse — un refus se rend dans la langue de la requête (#936)", () => {
  function inEnglish(schema: z.ZodType, data: unknown): string | undefined {
    try {
      zodSafeParse(schema, data);
    } catch (error) {
      return (error as ProblemException).errorsIn?.(Locale.EN)[0]?.detail;
    }
    throw new Error("zodSafeParse aurait dû refuser");
  }

  it.each([
    [z.string().max(5000), "x".repeat(5001), "This text is longer than 5,000 characters."],
    [z.string().max(1), "xy", "This text is longer than 1 character."],
    [z.string().min(1), "", "This field is required."],
    [z.string().min(2), "x", "This text must be at least 2 characters long."],
    [z.array(z.string()).max(1), ["a", "b"], "This list has more than 1 item."],
    [z.array(z.string()).min(2), [], "This list must have at least 2 items."],
    [z.number().max(10), 11, "This value can't exceed 10."],
    [z.number().lt(10), 10, "This value must stay below 10."],
    [z.number().min(0), -5, "This value must be at least 0."],
    [z.number().positive(), 0, "This value must be more than 0."],
    [z.object({ title: z.string() }), {}, "This field is required."],
    [z.object({ title: z.string() }), { title: 42 }, "Invalid value."],
    [z.email(), "pas-une-adresse", "This email address isn't valid."],
    [z.enum(["A", "B"]), "C", "Invalid value."],
  ])("%#. dit en anglais le défaut de Zod", (schema, data, expected) => {
    expect(inEnglish(schema, data)).toBe(expected);
  });

  it("dit en anglais le message écrit par un schéma partagé", () => {
    const schema = z
      .string()
      .refine(() => false, { message: schemaMessage("plan.startsOnMonday") });

    expect(inEnglish(schema, "mardi")).toBe("The start date must be a Monday");
  });

  // Pino ne copie que les propriétés propres d'une erreur : en accesseur, la ligne de journal
  // perdrait les champs fautifs.
  it("garde les erreurs en français en propriété propre, pour la ligne de journal", () => {
    try {
      zodSafeParse(z.string().min(1), "");
    } catch (error) {
      expect(Object.entries(error as object)).toContainEqual([
        "errors",
        [{ detail: "Ce champ est requis.", pointer: "#" }],
      ]);
    }
    expect.assertions(1);
  });
});
