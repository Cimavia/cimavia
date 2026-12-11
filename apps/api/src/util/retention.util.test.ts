import { describe, expect, it } from "vitest";
import { daysBefore, retentionCutoff } from "./retention.util";

describe("retentionCutoff", () => {
  it("recule de la durée de rétention, à la milliseconde", () => {
    expect(retentionCutoff(new Date("2026-11-23T10:00:00.000Z"))).toEqual(
      new Date("2026-05-27T10:00:00.000Z"),
    );
  });
});

describe("daysBefore", () => {
  it("recule d'autant de jours de 24 h, à la milliseconde", () => {
    expect(daysBefore(new Date("2026-11-03T10:00:00.000Z"), 7)).toEqual(
      new Date("2026-10-27T10:00:00.000Z"),
    );
  });
});
