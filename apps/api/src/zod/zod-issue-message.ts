import { Locale } from "@cmv/shared";
import type { core } from "zod";

/**
 * Les messages des refus de Zod qui n'en portent pas d'écrit par nous (#319).
 *
 * Passée à `safeParse`, cette table ne joue QUE là où le schéma n'a rien dit : un `.refine` ou un
 * `.regex(…, { message })` garde le sien, c'est la précédence de Zod 4. Sans elle, c'est le texte
 * par défaut de la bibliothèque, en anglais, qui remontait jusqu'au toast (« Too big: expected
 * string to have <=200 characters »).
 *
 * Elle vit côté API et non côté client parce que le client ne reçoit que `{ path, message }` : il
 * ne saurait pas distinguer un message écrit par nous d'un message de Zod. Ils suivent donc le régime
 * de tous les refus de l'API : une table par langue (#936), choisie par celle de la requête — et le
 * contrôle [F] de `check:i18n`, qui lit `apps/api/src`.
 *
 * Aucun nom de champ : le message se lit à côté du geste qui l'a produit, et les `maxLength` posés
 * sur les champs empêchent déjà le cas le plus courant.
 */

type Bound = { count: string; plural: boolean; inclusive: boolean };
type Family = "string" | "array" | "number";

type IssueTexts = {
  numbers: Intl.NumberFormat;
  required: string;
  invalid: string;
  email: string;
  tooBig: Record<Family, (bound: Bound) => string>;
  tooSmall: Record<Family, (bound: Bound) => string>;
};

// Les bornes d'un texte ou d'une liste sont toujours inclusives sous Zod 4 : seul un nombre connaît
// `lt` / `gt`.
const TEXTS: Record<Locale, IssueTexts> = {
  [Locale.FR]: {
    numbers: new Intl.NumberFormat("fr-FR"),
    required: "Ce champ est requis.",
    invalid: "Valeur invalide.",
    email: "Cette adresse e-mail n'est pas valide.",
    tooBig: {
      string: (bound) => `Ce texte dépasse ${counted(bound, "caractère")}.`,
      array: (bound) => `Cette liste dépasse ${counted(bound, "élément")}.`,
      number: (bound) =>
        bound.inclusive
          ? `Cette valeur ne peut pas dépasser ${bound.count}.`
          : `Cette valeur doit rester sous ${bound.count}.`,
    },
    tooSmall: {
      string: (bound) => `Ce texte doit faire au moins ${counted(bound, "caractère")}.`,
      array: (bound) => `Cette liste doit compter au moins ${counted(bound, "élément")}.`,
      number: (bound) =>
        bound.inclusive
          ? `Cette valeur doit valoir au moins ${bound.count}.`
          : `Cette valeur doit dépasser ${bound.count}.`,
    },
  },
  [Locale.EN]: {
    numbers: new Intl.NumberFormat("en-GB"),
    required: "This field is required.",
    invalid: "Invalid value.",
    email: "This email address isn't valid.",
    tooBig: {
      string: (bound) => `This text is longer than ${counted(bound, "character")}.`,
      array: (bound) => `This list has more than ${counted(bound, "item")}.`,
      number: (bound) =>
        bound.inclusive
          ? `This value can't exceed ${bound.count}.`
          : `This value must stay below ${bound.count}.`,
    },
    tooSmall: {
      string: (bound) => `This text must be at least ${counted(bound, "character")} long.`,
      array: (bound) => `This list must have at least ${counted(bound, "item")}.`,
      number: (bound) =>
        bound.inclusive
          ? `This value must be at least ${bound.count}.`
          : `This value must be more than ${bound.count}.`,
    },
  },
};

// Le pluriel en -s suffit aux quatre noms employés, et au-delà de un dans les deux langues : une
// borne à zéro n'atteint jamais ces phrases (`min(0)` ne refuse rien).
function counted(bound: Bound, noun: string): string {
  return `${bound.count} ${noun}${bound.plural ? "s" : ""}`;
}

// `int` et `bigint` se disent comme un nombre, `set` comme une liste.
const ORIGIN_FAMILY: Record<string, Family> = {
  string: "string",
  array: "array",
  set: "array",
  number: "number",
  int: "number",
  bigint: "number",
};

function sizeMessage(
  texts: IssueTexts,
  table: IssueTexts["tooBig"],
  origin: string,
  limit: number | bigint,
  inclusive: boolean | undefined,
): string {
  const family = ORIGIN_FAMILY[origin];
  if (family === undefined) return texts.invalid;
  return table[family]({
    count: texts.numbers.format(limit),
    plural: Number(limit) > 1,
    inclusive: inclusive !== false,
  });
}

/** La table d'erreurs à passer à `safeParse` pour une langue. */
export function issueMessageIn(locale: Locale): core.$ZodErrorMap {
  const texts = TEXTS[locale];
  return (issue) => {
    switch (issue.code) {
      case "too_big":
        return sizeMessage(texts, texts.tooBig, issue.origin, issue.maximum, issue.inclusive);
      case "too_small":
        // Un texte vide refusé par `.min(1)` est un champ laissé vide, pas un texte « trop court ».
        if (issue.origin === "string" && Number(issue.minimum) === 1) {
          return texts.required;
        }
        return sizeMessage(texts, texts.tooSmall, issue.origin, issue.minimum, issue.inclusive);
      case "invalid_type":
        return issue.input === undefined ? texts.required : texts.invalid;
      case "invalid_format":
        return issue.format === "email" ? texts.email : texts.invalid;
      default:
        return texts.invalid;
    }
  };
}
