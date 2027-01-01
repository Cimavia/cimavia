declare const schemaMessage: (key: string) => string;
declare const z: {
  refine: (check: () => boolean, params: { message: string }) => unknown;
  regex: (pattern: RegExp, message: string) => unknown;
  max: (limit: number, message?: string) => unknown;
};

export const demo = [
  z.refine(() => false, { message: "Doit être un lundi" }), // ✗ useSchemaMessage
  z.regex(/a/, "Format attendu"), // ✗ useSchemaMessage
  z.max(3, `Trop ${"long"}`), // ✗ useSchemaMessage
  z.refine(() => false, { message: schemaMessage("plan.startsOnMonday") }),
  z.max(3),
];
