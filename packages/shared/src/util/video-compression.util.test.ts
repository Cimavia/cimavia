import { describe, expect, it } from "vitest";
import {
  VIDEO_TARGET_BITRATE_BPS,
  type VideoSource,
  videoCompression,
} from "./video-compression.util";

// Taille d'une vidéo de `seconds` secondes à `mbps` Mbit/s.
function sizeAt(mbps: number, seconds: number): number {
  return (mbps * 1_000_000 * seconds) / 8;
}

function source(width: number | null, height: number | null, mbps: number): VideoSource {
  return { width, height, sizeBytes: sizeAt(mbps, 60), durationSeconds: 60 };
}

describe("videoCompression", () => {
  it("ramène un original de caméra en portrait à 720 de large", () => {
    // 1080 × 1920 à 64 Mbit/s : un original de Pixel, tel que mesuré en #809.
    expect(videoCompression(source(1080, 1920, 64))).toEqual({
      kind: "compress",
      maxLongSidePx: 1280,
      bitrateBps: VIDEO_TARGET_BITRATE_BPS,
    });
  });

  it("compte le 720p sur le petit côté, en paysage comme en 4K", () => {
    expect(videoCompression(source(1920, 1080, 30))).toMatchObject({ maxLongSidePx: 1280 });
    expect(videoCompression(source(3840, 2160, 60))).toMatchObject({ maxLongSidePx: 1280 });
  });

  it("garde le ratio d'une vidéo en 4:3", () => {
    expect(videoCompression(source(1440, 1080, 30))).toMatchObject({ maxLongSidePx: 960 });
  });

  it("laisse partir une vidéo déjà en 720p sous le débit cible", () => {
    expect(videoCompression(source(720, 1280, 2))).toEqual({ kind: "keep" });
    expect(videoCompression(source(480, 854, 1))).toEqual({ kind: "keep" });
  });

  it("laisse partir une vidéo pile au débit cible", () => {
    expect(videoCompression(source(1280, 720, VIDEO_TARGET_BITRATE_BPS / 1_000_000))).toEqual({
      kind: "keep",
    });
  });

  it("réencode une vidéo en 720p trop lourde sans toucher à sa taille", () => {
    expect(videoCompression(source(720, 1280, 12))).toEqual({
      kind: "compress",
      maxLongSidePx: 1280,
      bitrateBps: VIDEO_TARGET_BITRATE_BPS,
    });
  });

  it("ne gonfle pas le débit d'une grande vidéo déjà légère, audio compris", () => {
    // L'audio repasse tel quel : la vidéo seule doit tenir sous le débit total de la source.
    expect(videoCompression(source(1080, 1920, 2))).toEqual({
      kind: "compress",
      maxLongSidePx: 1280,
      bitrateBps: 1_744_000,
    });
  });

  it("ne descend pas sous le plancher de l'encodeur", () => {
    expect(videoCompression(source(1080, 1920, 0.4))).toMatchObject({ bitrateBps: 500_000 });
  });

  it("compresse en 16:9 quand les dimensions manquent", () => {
    for (const [width, height] of [
      [null, null],
      [0, 0],
      [1080, 0],
    ] as const) {
      expect(videoCompression(source(width, height, 1))).toEqual({
        kind: "compress",
        maxLongSidePx: 1280,
        bitrateBps: 744_000,
      });
    }
  });

  it("compresse au débit cible quand la durée est nulle : le débit est inconnu", () => {
    expect(
      videoCompression({ width: 720, height: 1280, sizeBytes: 1_000, durationSeconds: 0 }),
    ).toEqual({ kind: "compress", maxLongSidePx: 1280, bitrateBps: VIDEO_TARGET_BITRATE_BPS });
  });
});
