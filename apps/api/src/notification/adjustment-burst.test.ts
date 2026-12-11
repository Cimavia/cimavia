import { NotificationType } from "@cmv/shared";
import { describe, expect, it } from "vitest";
import {
  ADJUSTMENT_BURST_WINDOW_MS,
  burstWindowStart,
  continuesBurst,
  isBurstAdjustment,
  isPlanChange,
  PLAN_CHANGE_TYPES,
} from "./adjustment-burst";

const NOW = new Date("2026-12-11T10:00:00.000Z");
const ago = (ms: number) => new Date(NOW.getTime() - ms);
const MINUTE = 60_000;

describe("continuesBurst — un ajustement se tait-il (#98)", () => {
  it("pousse quand aucun push du cycle n'est parti", () => {
    expect(continuesBurst({ lastPushedAt: null, lastReadAt: null }, NOW)).toBe(false);
  });

  it("se tait derrière un push récent que personne n'a lu", () => {
    expect(continuesBurst({ lastPushedAt: ago(3 * MINUTE), lastReadAt: null }, NOW)).toBe(true);
  });

  it("une milliseconde avant ses dix minutes, la rafale continue", () => {
    const trace = { lastPushedAt: ago(ADJUSTMENT_BURST_WINDOW_MS - 1), lastReadAt: null };
    expect(continuesBurst(trace, NOW)).toBe(true);
  });

  // Fixe, pas glissante : un coach qui retouche sans pause revibre toutes les dix minutes.
  it("pousse à nouveau dix minutes pile après le dernier push", () => {
    const trace = { lastPushedAt: ago(ADJUSTMENT_BURST_WINDOW_MS), lastReadAt: null };
    expect(continuesBurst(trace, NOW)).toBe(false);
  });

  // L'athlète a touché le push : il a rechargé son cycle, la suite doit le prévenir — même si les
  // lignes muettes d'entre-temps, elles, restent non lues.
  it("une lecture postérieure au dernier push le réarme", () => {
    const trace = { lastPushedAt: ago(3 * MINUTE), lastReadAt: ago(MINUTE) };
    expect(continuesBurst(trace, NOW)).toBe(false);
  });

  it("une lecture antérieure au dernier push ne réarme rien", () => {
    const trace = { lastPushedAt: ago(MINUTE), lastReadAt: ago(3 * MINUTE) };
    expect(continuesBurst(trace, NOW)).toBe(true);
  });

  it("une lecture à la milliseconde du push compte comme postérieure : dans le doute, on pousse", () => {
    const at = ago(MINUTE);
    expect(continuesBurst({ lastPushedAt: at, lastReadAt: at }, NOW)).toBe(false);
  });

  it("une lecture sans push parti ne tait rien", () => {
    expect(continuesBurst({ lastPushedAt: null, lastReadAt: ago(MINUTE) }, NOW)).toBe(false);
  });
});

describe("burstWindowStart", () => {
  it("recule de la fenêtre, sans toucher à l'instant reçu", () => {
    const now = new Date(NOW);
    expect(burstWindowStart(now)).toEqual(ago(10 * MINUTE));
    expect(now).toEqual(NOW);
  });
});

describe("isBurstAdjustment — qui peut se taire", () => {
  it("les quatre ajustements en rafale, et eux seuls", () => {
    expect(PLAN_CHANGE_TYPES.filter(isBurstAdjustment)).toEqual([
      NotificationType.PLAN_UPDATED,
      NotificationType.PLAN_SESSION_ADDED,
      NotificationType.PLAN_SESSION_REMOVED,
      NotificationType.PLAN_SESSIONS_REORDERED,
    ]);
  });
});

describe("isPlanChange — la famille relue par la rafale", () => {
  it("les six types d'un cycle, et eux seuls", () => {
    expect(Object.values(NotificationType).filter(isPlanChange)).toEqual([...PLAN_CHANGE_TYPES]);
  });
});
