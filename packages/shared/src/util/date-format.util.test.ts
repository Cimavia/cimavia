import { describe, expect, it } from "vitest";
import {
  formatIsoDate,
  formatIsoDateRange,
  formatIsoDateTime,
  formatIsoDayLabel,
  formatIsoDayNumber,
  formatIsoFullDay,
  formatIsoInstantDate,
  formatIsoLongDay,
  formatIsoWeekday,
  formatRelativeOrDateTime,
  relativeTimeFrom,
} from "./date-format.util";

const NOW = new Date("2026-08-05T12:00:00Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms).toISOString();

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
const WEEK = 7 * DAY;

describe("formatIsoLongDay", () => {
  it("dit le jour et le mois en toutes lettres, sans l'année", () => {
    expect(formatIsoLongDay("2026-10-26", "fr-FR")).toBe("lundi 26 octobre");
  });
});

describe("relativeTimeFrom", () => {
  it("rend « à l'instant » sous la minute", () => {
    expect(relativeTimeFrom(ago(0), NOW)).toEqual({ unit: "now", value: 0 });
    expect(relativeTimeFrom(ago(59_000), NOW)).toEqual({ unit: "now", value: 0 });
  });

  it("compte en minutes, puis en heures, puis en jours", () => {
    expect(relativeTimeFrom(ago(MINUTE), NOW)).toEqual({ unit: "minute", value: 1 });
    expect(relativeTimeFrom(ago(59 * MINUTE), NOW)).toEqual({ unit: "minute", value: 59 });
    expect(relativeTimeFrom(ago(HOUR), NOW)).toEqual({ unit: "hour", value: 1 });
    expect(relativeTimeFrom(ago(23 * HOUR), NOW)).toEqual({ unit: "hour", value: 23 });
    expect(relativeTimeFrom(ago(DAY), NOW)).toEqual({ unit: "day", value: 1 });
  });

  it("tronque plutôt que d'arrondir : 90 min, c'est « il y a 1 h », pas 2", () => {
    expect(relativeTimeFrom(ago(90 * MINUTE), NOW)).toEqual({ unit: "hour", value: 1 });
  });

  it("rend la main au-delà d'une semaine — une date absolue informe alors davantage", () => {
    expect(relativeTimeFrom(ago(WEEK), NOW)).toEqual({ unit: "day", value: 7 });
    expect(relativeTimeFrom(ago(WEEK + DAY), NOW)).toBeNull();
  });

  // Un instant « dans le futur » : l'horloge de l'appareil retarde sur celle du serveur.
  const ahead = (ms: number) => new Date(NOW.getTime() + ms).toISOString();

  it("rend « à l'instant » sur un instant jusqu'à 2 min dans le futur — un simple décalage d'horloge", () => {
    expect(relativeTimeFrom(ahead(1_000), NOW)).toEqual({ unit: "now", value: 0 });
    expect(relativeTimeFrom(ahead(2 * MINUTE), NOW)).toEqual({ unit: "now", value: 0 });
  });

  it("rend null sur un instant illisible ou plus de 2 min dans le futur", () => {
    expect(relativeTimeFrom("pas-une-date", NOW)).toBeNull();
    expect(relativeTimeFrom(ahead(2 * MINUTE + 1), NOW)).toBeNull();
    expect(relativeTimeFrom(ahead(HOUR), NOW)).toBeNull();
  });
});

describe("formatRelativeOrDateTime", () => {
  // Faux traducteur : on vérifie QUELLE clé et QUEL compte sont demandés — c'est le contrat avec
  // les fichiers i18n des apps. Le libellé lui-même ne vit pas ici.
  const translate = (key: string, params: { count: number }) => `${key}#${params.count}`;

  it("demande la clé et le compte de l'unité choisie", () => {
    expect(formatRelativeOrDateTime(ago(3 * HOUR), NOW, "fr", translate)).toBe(
      "common.relativeTime.hour#3",
    );
    expect(formatRelativeOrDateTime(ago(0), NOW, "fr", translate)).toBe(
      "common.relativeTime.now#0",
    );
  });

  // Au-delà de la semaine il n'y a plus de forme relative pertinente : on bascule sur la date
  // absolue, dans la locale demandée — et le traducteur n'est alors pas sollicité du tout.
  it("bascule sur la date complète au-delà d'une semaine", () => {
    const old = ago(WEEK + DAY);
    const rendered = formatRelativeOrDateTime(old, NOW, "fr", translate);

    expect(rendered).not.toContain("common.relativeTime");
    expect(rendered).toBe(formatIsoDateTime(old, "fr"));
  });

  it("suit la locale pour la forme absolue", () => {
    const old = ago(WEEK + DAY);
    expect(formatRelativeOrDateTime(old, NOW, "en", translate)).toBe(formatIsoDateTime(old, "en"));
  });
});

describe("formatIsoInstantDate", () => {
  // 0 h 30 à Paris le 14, encore le 13 en UTC : le jour affiché est celui du lecteur (#321).
  it("rend le jour du lecteur, pas le jour UTC", () => {
    expect(formatIsoInstantDate("2026-09-13T22:30:00.000Z", "fr")).toBe("14 sept. 2026");
  });

  it("lève sur un instant illisible plutôt que d'afficher une date de repli", () => {
    expect(() => formatIsoInstantDate("hier", "fr")).toThrow("instant illisible");
  });
});

describe("formatIsoDate", () => {
  it("formate une date civile sans la faire reculer d'un jour", () => {
    expect(formatIsoDate("2026-10-12", "fr")).toBe("12 oct. 2026");
  });

  /**
   * Une date illisible LÈVE : afficher « Invalid Date », ou une date de repli, ferait passer une
   * donnée corrompue pour une vraie. L'appelant n'a pas à la recevoir — elle a été validée avant.
   */
  it("lève sur une date civile illisible plutôt que d'afficher n'importe quoi", () => {
    expect(() => formatIsoDate("2026-13-40", "fr")).toThrow(
      "[date] date civile illisible : 2026-13-40",
    );
  });
});

describe("formatIsoDateRange", () => {
  it("ne nomme le mois qu'une fois quand la semaine tient dans un seul mois", () => {
    expect(formatIsoDateRange("2026-10-12", "2026-10-18", "fr")).toBe("12 – 18 oct.");
  });

  // Le cas de #322 : le 28 est de septembre, l'en-tête disait « 28 – 4 oct. ».
  it("nomme le mois de chaque borne quand la semaine enjambe deux mois", () => {
    expect(formatIsoDateRange("2026-09-28", "2026-10-04", "fr")).toBe("28 sept. – 4 oct.");
  });

  it("ajoute l'année des deux côtés quand la semaine enjambe deux années", () => {
    expect(formatIsoDateRange("2026-12-28", "2027-01-03", "fr")).toBe(
      "28 déc. 2026 – 3 janv. 2027",
    );
  });

  // Même numéro de mois, années différentes : ce n'est PAS le même mois, le début doit le dire.
  it("ne confond pas deux mois de même numéro d'années différentes", () => {
    expect(formatIsoDateRange("2026-10-05", "2027-10-07", "fr")).toBe("5 oct. 2026 – 7 oct. 2027");
  });

  // En anglais, le mois précède le jour : c'est au DÉBUT qu'il s'écrit une fois, pas à la fin —
  // « 12 – Oct 18 » se lisait comme deux dates mal coupées (#89).
  it("place le mois partagé du côté où la langue l'écrit", () => {
    expect(formatIsoDateRange("2026-10-12", "2026-10-18", "en")).toBe("Oct 12 – 18");
    expect(formatIsoDateRange("2026-09-28", "2026-10-04", "en")).toBe("Sep 28 – Oct 4");
    expect(formatIsoDateRange("2026-12-28", "2027-01-03", "en")).toBe("Dec 28, 2026 – Jan 3, 2027");
  });

  it("lève sur une borne illisible, comme les autres formateurs", () => {
    expect(() => formatIsoDateRange("2026-09-28", "2026-10-40", "fr")).toThrow(
      "[date] date civile illisible : 2026-10-40",
    );
  });
});

/**
 * En anglais (#89). Les apps passent `i18n.language`, soit `en` et non `en-US` : c'est donc `en`
 * qu'on vérifie. L'ordre change (le mois avant le jour), la virgule apparaît, l'heure passe sur
 * douze heures — rien de tout ça ne se relit à l'œil dans un catalogue.
 */
describe("en anglais", () => {
  it("met le mois avant le jour, et l'année après une virgule", () => {
    expect(formatIsoDate("2026-10-14", "en")).toBe("Oct 14, 2026");
    expect(formatIsoFullDay("2026-10-14", "en")).toBe("Wed, Oct 14");
    expect(formatIsoLongDay("2026-10-26", "en")).toBe("Monday, October 26");
  });

  // « 14 Wed », et non « Wed 14 » : c'est le motif de l'anglais dans CLDR (`Ed` = `d E`), que
  // suit Intl. Le contourner demanderait une table de langues tenue à la main.
  it("garde les colonnes de jour de la vue semaine", () => {
    expect(formatIsoDayLabel("2026-10-14", "en")).toBe("14 Wed");
    expect(formatIsoWeekday("2026-10-14", "en")).toBe("WED");
    expect(formatIsoDayNumber("2026-10-14", "en")).toBe("14");
  });

  it("rend un instant sur douze heures, et son jour dans le fuseau du lecteur", () => {
    expect(formatIsoDateTime("2026-07-20T12:35:00.000Z", "en")).toBe("Jul 20, 2026, 02:35 PM");
    expect(formatIsoInstantDate("2026-09-13T22:30:00.000Z", "en")).toBe("Sep 14, 2026");
  });
});
