import { ABOUT_BLANK, type Locale, type ProblemFieldError, toJsonPointer } from "@cmv/shared";
import { HttpStatus } from "@nestjs/common";
import type { ZodType } from "zod";
import { ProblemException } from "../problem/problem.exception";
import { schemaMessageIn } from "../problem/refusal";
import { issueMessageIn } from "./zod-issue-message";

// Une classe DTO fabriquée par createZodDto porte son schéma Zod en statique.
export type ZodDtoClass = { schema: ZodType };

// Valide `data` contre `schema` et renvoie la donnée typée, ou lève une 400 avec des
// erreurs structurées ({ detail, pointer }, RFC 9457) exploitables côté client. Un refus sans message écrit
// par le schéma reçoit le sien d'`issueMessageIn`, jamais le texte anglais de Zod (#319).
//
// La langue n'est connue qu'au filtre (#936), et un refus de Zod, une fois rendu, a perdu la valeur
// fautive dont son message dépend : il est donc REJOUÉ dans la langue de la réponse. Le coût ne
// porte que sur les refus, et la même donnée contre le même schéma redonne les mêmes.
export function zodSafeParse<T>(schema: ZodType<T>, data: unknown): T {
  const result = schema.safeParse(data);
  if (result.success) return result.data;
  throw new ProblemException(
    HttpStatus.BAD_REQUEST,
    ABOUT_BLANK,
    "Bad Request",
    undefined,
    (locale) => fieldErrorsIn(schema, data, locale),
  );
}

function fieldErrorsIn(schema: ZodType, data: unknown, locale: Locale): ProblemFieldError[] {
  const issues = schema.safeParse(data, { error: issueMessageIn(locale) }).error?.issues ?? [];
  return issues.map((issue) => ({
    detail: schemaMessageIn(issue.message, locale),
    pointer: toJsonPointer(issue.path),
  }));
}

/**
 * Fabrique une classe DTO à partir d'un schéma Zod partagé (@cmv/shared).
 * Le schéma vit dans @cmv/shared (partagé front↔back) ; cette classe n'est qu'un wrapper
 * NestJS pour que le pipe global (ZodBodyValidationPipe) valide via le metatype.
 * Usage : `class CreateInvitationDto extends createZodDto(createInvitationSchema) {}`.
 */
export function createZodDto<T>(schema: ZodType<T>) {
  // biome-ignore lint/complexity/noStaticOnlyClass: wrapper DTO — la classe sert de metatype porteur du schéma pour le pipe global.
  class ZodDto {
    static readonly schema = schema;
  }
  return ZodDto as unknown as { new (): T; schema: ZodType<T> };
}

export function hasSchema(metatype: unknown): metatype is ZodDtoClass {
  return typeof metatype === "function" && "schema" in metatype;
}
