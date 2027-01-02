import { Locale, type ProblemFieldError } from "@cmv/shared";
import { HttpException } from "@nestjs/common";
import { type Refusal, refusalText } from "./refusal";

/**
 * Un refus dont le client lit la CAUSE, pas la phrase (RFC 9457, #698) : `problemType` est le
 * `type` du problème, un code (`ProblemType`) que chaque client traduit. `title` en dit la même
 * chose aux logs et à qui lit la réponse à la main — et au client qui ne traduit pas ce code, d'où
 * un refus nommé, rendu dans la langue de la requête (#936).
 *
 * `errorsIn` rend les erreurs de champ dans une langue, connue du seul filtre. `errors` les garde en
 * français, en propriété propre et non en accesseur : Pino ne copie dans la ligne de journal que
 * les propriétés de l'erreur elle-même.
 *
 * Sans `problemType`, un refus reste une `HttpException` ordinaire : le filtre le rend en
 * `about:blank`, avec le libellé HTTP pour titre et son message pour `detail`.
 */
export class ProblemException extends HttpException {
  readonly errors?: ProblemFieldError[];

  constructor(
    status: number,
    readonly problemType: string,
    title: string | Refusal,
    readonly detail?: string,
    readonly errorsIn?: (locale: Locale) => ProblemFieldError[],
  ) {
    super(title, status);
    if (errorsIn) this.errors = errorsIn(Locale.FR);
  }

  titleIn(locale: Locale): string {
    return refusalText(this.getResponse(), locale) ?? this.message;
  }
}
