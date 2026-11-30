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
} from "./date-format.util";
import { formatInvoicePeriod } from "./money.util";

/**
 * À New York, en anglais (#89). Le fichier tourne dans le projet Vitest `new-york`
 * (`vitest.config.ts`) : à l'ouest de Greenwich, une date civile lue en heure locale recule d'un
 * jour — minuit UTC y est encore la veille. C'est le seul fuseau où ce défaut se voit.
 *
 * Deux natures, deux comportements attendus : la date civile ne bouge pas, l'instant se décale.
 */

describe("le fuseau du projet", () => {
  // Sans lui, chaque test ci-dessous passerait à Paris sans rien prouver.
  it("est bien celui de New York, à l'ouest de Greenwich", () => {
    expect(Intl.DateTimeFormat().resolvedOptions().timeZone).toBe("America/New_York");
    expect(new Date("2026-07-01T12:00:00Z").getTimezoneOffset()).toBe(240);
  });
});

describe("une date civile, à New York", () => {
  it("garde son jour, quel que soit le formateur", () => {
    expect(formatIsoDate("2026-10-14", "en")).toBe("Oct 14, 2026");
    expect(formatIsoDayLabel("2026-10-14", "en")).toBe("14 Wed");
    expect(formatIsoFullDay("2026-10-14", "en")).toBe("Wed, Oct 14");
    expect(formatIsoLongDay("2026-10-26", "en")).toBe("Monday, October 26");
    expect(formatIsoWeekday("2026-10-14", "en")).toBe("WED");
    expect(formatIsoDayNumber("2026-10-14", "en")).toBe("14");
  });

  // Le 1er du mois est le cas qui mord : reculer d'un jour, c'est aussi changer de mois.
  it("ne fait pas basculer une plage dans le mois précédent", () => {
    expect(formatIsoDateRange("2026-09-01", "2026-09-07", "en")).toBe("Sep 1 – 7");
  });

  it("garde le mois d'une période de facturation", () => {
    expect(formatInvoicePeriod("2026-07", "en")).toBe("July 2026");
    expect(formatInvoicePeriod("2026-01", "en")).toBe("January 2026");
  });
});

describe("un instant, à New York", () => {
  // 2 h 30 UTC le 14 : 22 h 30 la veille à New York — le jour affiché est celui du lecteur.
  it("rend le jour du lecteur, pas le jour UTC", () => {
    expect(formatIsoInstantDate("2026-09-14T02:30:00.000Z", "en")).toBe("Sep 13, 2026");
  });

  it("rend l'heure du lecteur, sur douze heures", () => {
    expect(formatIsoDateTime("2026-07-20T12:35:00.000Z", "en")).toBe("Jul 20, 2026, 08:35 AM");
  });
});
