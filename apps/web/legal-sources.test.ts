import { LEGAL_DOCUMENTS, LEGAL_LOCALES, Locale, required } from "@cmv/shared";
import { describe, expect, it } from "vitest";
import { type LegalSource, legalTitle, readLegalSources } from "./legal-pages";

/** « 1er janvier 2027 », « 30 décembre 2026 » et « 30 December 2026 » → `2026-12-30`, selon la langue du document. */
function updatedOn({ locale, fragment }: LegalSource): string {
  const [, day, name, year] = required(
    /class="updated">[^<]*?(\d{1,2})(?:er)? (\p{L}+) (\d{4})</u.exec(fragment),
    "date de mise à jour",
  );
  const monthName = new Intl.DateTimeFormat(locale, { month: "long", timeZone: "UTC" });
  const month = Array.from({ length: 12 }, (_, index) =>
    monthName.format(Date.UTC(2026, index)),
  ).indexOf(name ?? "");
  if (month === -1) throw new Error(`mois inconnu en ${locale} : ${name}`);
  return new Date(Date.UTC(Number(year), month, Number(day))).toISOString().slice(0, 10);
}

/** La suite des titres, puces et cellules : ce qu'une clause ajoutée d'un seul côté fait bouger. */
function structureOf({ fragment }: LegalSource): string[] {
  return [...fragment.matchAll(/<(h[1-3]|ol|ul|li|table|tr|t[hd])\b/g)].map(([, tag]) => tag ?? "");
}

/**
 * Les textes réellement présents sous `legal/` contre la table de `@cmv/shared` (#778). Les apps
 * construisent leurs liens depuis la table, nginx sert les fichiers : un document listé sans
 * fichier serait un lien vers une 404, un fichier hors table une page que personne n'atteint.
 */
describe("les documents légaux", () => {
  const sources = readLegalSources();

  it("existent, et eux seuls, dans chaque langue rédigée", () => {
    const published = sources.map(({ locale, document }) => `${locale}/${document}`);
    const expected = LEGAL_LOCALES.flatMap((locale) =>
      LEGAL_DOCUMENTS.map(({ document }) => `${locale}/${document}`),
    );
    expect(published.toSorted()).toEqual(expected.toSorted());
  });

  it.each(sources)("$locale/$document porte un titre", (source) => {
    expect(legalTitle(source)).not.toBe("");
  });

  /** L'original français de chaque traduction : son lien est la clause qui dit lequel fait foi. */
  const original = (document: string) => `../fr/${document}`;

  /**
   * Tout lien qui ne sort pas du site vise un document publié, par son nom nu (`href="terms"`) :
   * c'est la seule forme que nginx résout. `./terms`, `terms.html` ou `/legal/fr/terms` tomberaient
   * sur une 404 — ou, pour le dernier, figeraient la langue. Deux exceptions : la page de l'app où
   * s'achève la suppression du compte (#795), sur la même origine, et l'original d'une traduction.
   */
  it.each(sources)("$locale/$document ne renvoie qu'à des documents publiés", (source) => {
    const known = new Set<string>([
      ...LEGAL_DOCUMENTS.map(({ document }) => document),
      "/account/delete",
      ...(source.locale === Locale.FR ? [] : [original(source.document)]),
    ]);
    const internal = [...source.fragment.matchAll(/href="([^"]*)"/g)]
      .map(([, href]) => href ?? "")
      .filter((href) => !/^(?:https:\/\/|mailto:)/.test(href));
    expect(internal.filter((href) => !known.has(href))).toEqual([]);
  });

  /**
   * Un champ à remplir, `&lt;adresse postale&gt;` ou `mailto:&lt;contact&gt;@…`, ne part jamais en
   * ligne : le texte publié mentirait sur l'éditeur, et un `mailto:` invalide laisserait la personne
   * sans moyen d'exercer ses droits. Rouge tant que les champs ne sont pas remplis — c'est voulu :
   * ce test bloque le merge, pas le développement.
   */
  it.each(sources)("$locale/$document n'a plus de champ à remplir", (source) => {
    expect(source.fragment.match(/&lt;[^&]*&gt;/g) ?? []).toEqual([]);
  });

  /**
   * Une traduction suit son original (#938) : le français fait foi, et une clause ajoutée, retirée
   * ou amendée d'un seul côté ferait accepter à un anglophone un autre texte. La date de mise à jour
   * est ce qui change à CHAQUE amendement : amender l'un sans l'autre rend ce test rouge.
   */
  describe.each(sources.filter(({ locale }) => locale !== Locale.FR))(
    "la traduction $locale/$document",
    (translation) => {
      const french = required(
        sources.find(
          ({ locale, document }) => locale === Locale.FR && document === translation.document,
        ),
        `original français de ${translation.document}`,
      );

      it("dit que le français fait foi, et y mène", () => {
        expect(translation.fragment).toContain(`href="${original(translation.document)}"`);
      });

      it("porte la date de son original", () => {
        expect(updatedOn(translation)).toBe(updatedOn(french));
      });

      it("a les mêmes titres, listes et tableaux que son original", () => {
        expect(structureOf(translation)).toEqual(structureOf(french));
      });
    },
  );
});
