import type { Invoice } from "@prisma/client";
import { describe, expect, it } from "vitest";
import type { Identity } from "../account/service/user-directory.service";
import type { StorageService } from "../infra/storage/storage.service";
import { toInvoiceDto } from "./invoice.mapper";

const INVOICE = {
  id: "i1",
  planId: null,
  athleteId: "a1",
  coachId: "c1",
  status: "PENDING",
  amountCents: 4_000,
  dueDate: new Date("2026-11-01"),
  documentPath: null,
  documentFileName: null,
  documentMimeType: null,
  documentSizeBytes: null,
  erasedAthleteName: null,
  period: "2026-10",
  currency: "EUR",
  issuedAt: new Date("2026-10-01"),
  paidAt: null,
  note: null,
  createdAt: new Date("2026-10-01"),
  updatedAt: new Date("2026-10-01"),
} as Invoice;

const COACH: Identity = { name: "Camille", avatar: { imageUrl: null, color: "sage" } };
const ATHLETE: Identity = {
  name: "Alex",
  avatar: { imageUrl: "https://s3.test/alex.jpg", color: "teal" },
};
const storage = {} as StorageService;

describe("toInvoiceDto — pastille de l'athlète (#119)", () => {
  it("porte la pastille de l'athlète facturé", async () => {
    const identities = new Map([
      ["c1", COACH],
      ["a1", ATHLETE],
    ]);

    const dto = await toInvoiceDto(INVOICE, identities, new Map(), null, storage);

    expect(dto).toMatchObject({ athleteName: "Alex", athleteAvatar: ATHLETE.avatar });
  });

  // Parti (#256) : la facture garde son nom, figé, mais plus de visage ni de couleur à lui prêter.
  it("rend null pour un athlète parti, son nom figé sur la facture", async () => {
    const erased = { ...INVOICE, erasedAthleteName: "Alex D." } as Invoice;

    const dto = await toInvoiceDto(erased, new Map([["c1", COACH]]), new Map(), null, storage);

    expect(dto).toMatchObject({ athleteName: "Alex D.", athleteAvatar: null });
  });
});
