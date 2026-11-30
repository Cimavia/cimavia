import { describe, expect, it } from "vitest";
import {
  organizationAthleteDtoSchema,
  organizationCoachDtoSchema,
  pendingOrganizationInvitationDtoSchema,
} from "./organization.schema";

const AVATAR = { imageUrl: null, color: "sage" };

const MEMBER = {
  coachId: "u_coach",
  name: "Claire Dumas",
  avatar: AVATAR,
  email: "claire@example.com",
  joinedAt: "2026-03-12T09:00:00.000Z",
};

const PENDING = {
  id: "inv_1",
  organizationName: "Fontainebleau Escalade",
  organizationAvatar: AVATAR,
  expiresAt: "2026-10-16T09:00:00.000Z",
  createdAt: "2026-10-09T09:00:00.000Z",
};

describe("organizationCoachDtoSchema", () => {
  it("accepte un membre complet", () => {
    expect(organizationCoachDtoSchema.safeParse(MEMBER).success).toBe(true);
  });

  // Un membre sans nom signale une donnée incohérente, il ne s'affiche pas en blanc (règle n°5).
  it("refuse un membre sans nom", () => {
    expect(organizationCoachDtoSchema.safeParse({ ...MEMBER, name: null }).success).toBe(false);
  });
});

describe("organizationAthleteDtoSchema", () => {
  const ATHLETE = {
    athleteId: "u_athlete",
    name: "Thomas Imbert",
    avatar: AVATAR,
    email: "thomas@example.com",
    joinedAt: "2026-10-09T09:00:00.000Z",
    coaches: [{ coachId: "u_coach", name: "Claire Dumas", avatar: AVATAR }],
  };

  // Liste vide = l'entreprise n'a pas encore de Coach (#602) : un état, pas une donnée manquante.
  it("accepte un athlète suivi, ou pas encore", () => {
    expect(organizationAthleteDtoSchema.safeParse(ATHLETE).success).toBe(true);
    expect(organizationAthleteDtoSchema.safeParse({ ...ATHLETE, coaches: [] }).success).toBe(true);
  });

  it("refuse un athlète sans nom, ou un Coach sans nom", () => {
    expect(organizationAthleteDtoSchema.safeParse({ ...ATHLETE, name: null }).success).toBe(false);
    const unnamedCoach = {
      ...ATHLETE,
      coaches: [{ coachId: "u_coach", name: null, avatar: AVATAR }],
    };
    expect(organizationAthleteDtoSchema.safeParse(unnamedCoach).success).toBe(false);
  });
});

describe("pendingOrganizationInvitationDtoSchema", () => {
  it("accepte une invitation nommée", () => {
    expect(pendingOrganizationInvitationDtoSchema.safeParse(PENDING).success).toBe(true);
  });

  it("refuse une invitation dont l'entreprise ne se nomme pas", () => {
    expect(
      pendingOrganizationInvitationDtoSchema.safeParse({ ...PENDING, organizationName: null })
        .success,
    ).toBe(false);
  });
});
