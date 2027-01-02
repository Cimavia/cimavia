declare const schemaMessage: (key: string) => string;
declare const z: {
  refine: (check: () => boolean, params: string | { message: string }) => unknown;
  string: (params: { error: string }) => unknown;
  length: (size: number, message: string) => unknown;
  regex: (pattern: RegExp, message: string) => unknown;
  max: (limit: number, message?: string) => unknown;
};

const TOO_LONG = "Trop long";

export const demo = [
  z.refine(() => false, { message: "Doit être un lundi" }), // ✗ useSchemaMessage
  z.regex(/a/, "Format attendu"), // ✗ useSchemaMessage
  z.max(3, `Trop ${"long"}`), // ✗ useSchemaMessage
  z.refine(() => false, "Doit être un lundi"), // ✗ useSchemaMessage
  z.length(3, "Trois attendus"), // ✗ useSchemaMessage
  z.string({ error: "Texte attendu" }), // ✗ useSchemaMessage
  z.max(3, TOO_LONG), // ✗ useSchemaMessage
  z.max(3, schemaMessage("document.tooLong")),
  Math.max(3, TOO_LONG.length),
  z.refine(() => false, { message: schemaMessage("plan.startsOnMonday") }),
  z.max(3),
];
