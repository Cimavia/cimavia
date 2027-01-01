import { STATUS_CODES } from "node:http";
import { ABOUT_BLANK, Locale, type ProblemDetails, redactUrlSecrets } from "@cmv/shared";
import { HttpException, HttpStatus } from "@nestjs/common";
import { ProblemException } from "./problem.exception";
import { refusalText } from "./refusal";

/**
 * Le statut que la réponse portera. Une `HttpException` donne le sien ; une erreur de Fastify
 * (corps trop gros, JSON invalide, type de contenu refusé) porte `statusCode` et traverse aussi le
 * filtre de Nest : sans cette lecture, un 413 serait pris pour un bug et rendu en 500.
 */
export function statusOf(exception: unknown): number {
  if (exception instanceof HttpException) return exception.getStatus();
  const statusCode = (exception as { statusCode?: unknown } | null)?.statusCode;
  return typeof statusCode === "number" && statusCode >= 400 && statusCode <= 599
    ? statusCode
    : HttpStatus.INTERNAL_SERVER_ERROR;
}

/**
 * Le `detail`, ou rien. Une exception que personne n'a prévue n'en a pas : son message s'adresse
 * aux logs, jamais au client. Les refus de Fastify en ont un, en anglais — Nest les convertit en
 * `HttpException` avant le filtre — mais aucune app ne les provoque : ni média ni corps énorme.
 */
function detailOf(exception: unknown, title: string, locale: Locale): string | undefined {
  if (!(exception instanceof HttpException)) return undefined;
  const message = refusalText(exception.getResponse(), locale);
  // Le « Unauthorized » d'un 401 répète le titre : il n'apprend rien.
  return message === title ? undefined : message;
}

/**
 * Le problème (RFC 9457) que la réponse rend pour `exception`. `instance` est l'URL de la requête :
 * le jeton d'un appareil voyage dans le chemin, donc elle — comme `detail`, qui cite le chemin d'une
 * route inconnue — passe par `redactUrlSecrets`. `locale` est la langue de la requête (#936).
 */
export function problemOf(
  exception: unknown,
  status: number,
  url?: string,
  locale: Locale = Locale.FR,
): ProblemDetails {
  const problem: ProblemDetails = {
    type: ABOUT_BLANK,
    title: STATUS_CODES[status] ?? "Error",
    status,
  };
  if (exception instanceof ProblemException) {
    problem.type = exception.problemType;
    problem.title = exception.titleIn(locale);
    const errors = exception.errorsIn?.(locale);
    if (errors) problem.errors = errors;
  }

  const detail =
    exception instanceof ProblemException
      ? exception.detail
      : detailOf(exception, problem.title, locale);
  if (detail !== undefined) problem.detail = redactUrlSecrets(detail);
  if (url !== undefined) problem.instance = redactUrlSecrets(url);
  return problem;
}
