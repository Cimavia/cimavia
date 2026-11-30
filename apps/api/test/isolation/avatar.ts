import { avatarColorOf, MAX_AVATAR_SIZE_BYTES, Role } from "@cmv/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { StorageService } from "../../src/infra/storage/storage.service";
import { type Agent, idOf, link, signUp, signUpWith } from "../support/actors";
import { app } from "../support/app";

const AVATAR = "/me/avatar";
const COMPANY = { isCoach: false, isAthlete: false, isCompany: true };

type AvatarFile = { fileName: string; mimeType: string; size: number };
const photo = (fileName = "moi.jpg"): AvatarFile => ({
  fileName,
  mimeType: "image/jpeg",
  size: 40_000,
});

/** Le parcours réel : URL signée → PUT direct vers le storage. Rend la clé, pas encore rattachée. */
async function upload(agent: Agent, file: AvatarFile = photo()): Promise<string> {
  const signed = await agent.post(`${AVATAR}/upload-url`).send(file);
  expect(signed.status).toBe(201);
  const put = await fetch(signed.body.uploadUrl, {
    method: "PUT",
    body: Buffer.alloc(file.size, 1),
    headers: { "content-type": file.mimeType },
  });
  expect(put.status).toBe(200);
  return signed.body.storagePath;
}

async function attachPhoto(agent: Agent, fileName = "moi.jpg"): Promise<string> {
  const storagePath = await upload(agent, photo(fileName));
  const attached = await agent.put(AVATAR).send({ storagePath, ...photo(fileName) });
  expect(attached.status).toBe(200);
  return storagePath;
}

describe("Photo de profil et couleur des initiales (#118, #119)", () => {
  let storage: StorageService;
  let coach: Agent;
  let athlete: Agent;
  let coachId: string;
  let athleteId: string;

  /** L'objet est-il encore au storage ? Relu par une URL fraîche, sans passer par l'API. */
  const stored = async (key: string) => (await fetch(await storage.createDownloadUrl(key))).status;
  const athleteRowOf = async (agent: Agent) =>
    (await agent.get("/athletes")).body.find(
      (row: { athleteId: string }) => row.athleteId === athleteId,
    );
  const coachRowOf = async (agent: Agent) =>
    (await agent.get("/me/coaches")).body.find(
      (row: { coachId: string }) => row.coachId === coachId,
    );

  beforeAll(async () => {
    storage = app.get(StorageService);
    coach = await signUp("avatar-coach@cmv.test", Role.COACH);
    athlete = await signUp("avatar-athlete@cmv.test", Role.ATHLETE);
    coachId = await idOf(coach);
    athleteId = await link(coach, athlete);
  });

  it("rend les initiales sur la couleur que l'id décide, tant que rien n'est choisi", async () => {
    const res = await athlete.get(AVATAR);

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ imageUrl: null, color: avatarColorOf(athleteId, null) });
  });

  it("rattache la photo envoyée, que le coach voit dans sa liste", async () => {
    const storagePath = await attachPhoto(athlete);

    const own = (await athlete.get(AVATAR)).body;
    expect(storagePath.startsWith(`user/${athleteId}/avatar/`)).toBe(true);
    // Fichier privé : l'URL de lecture est signée, jamais publique.
    expect(own.imageUrl).toContain("X-Amz-Signature");
    const image = await fetch(own.imageUrl);
    expect(image.status).toBe(200);
    // La signature est stable sur sa fenêtre : le cache garde la photo, pas plus longtemps.
    expect(image.headers.get("cache-control")).toMatch(/^private, max-age=\d+$/);

    expect((await athleteRowOf(coach)).athleteAvatar.imageUrl).toContain(storagePath);
  });

  it("remplace la photo, et retire l'ancienne du storage", async () => {
    const before = await attachPhoto(athlete, "avant.jpg");
    const after = await attachPhoto(athlete, "apres.jpg");

    expect((await athlete.get(AVATAR)).body.imageUrl).toContain(after);
    expect(await stored(before)).toBe(404);
    expect(await stored(after)).toBe(200);
  });

  // La clé vient du client : celle d'un autre compte ne se rattache pas, même réellement envoyée.
  it("refuse de rattacher la photo d'un autre compte (403)", async () => {
    const theirs = await upload(coach);
    const current = (await athlete.get(AVATAR)).body;

    const res = await athlete.put(AVATAR).send({ storagePath: theirs, ...photo() });

    expect(res.status).toBe(403);
    expect((await athlete.get(AVATAR)).body).toEqual(current);
  });

  it("refuse un type ou un poids hors bornes, dès l'URL signée (400)", async () => {
    const gif = { ...photo("moi.gif"), mimeType: "image/gif" };
    const heavy = { ...photo(), size: MAX_AVATAR_SIZE_BYTES + 1 };

    expect((await athlete.post(`${AVATAR}/upload-url`).send(gif)).status).toBe(400);
    expect((await athlete.post(`${AVATAR}/upload-url`).send(heavy)).status).toBe(400);
  });

  // Le ticket signe le poids annoncé ; le rattachement relit l'objet et refuse un écart (#468).
  it("refuse un rattachement qui dément l'objet envoyé (409)", async () => {
    const storagePath = await upload(athlete);

    const res = await athlete.put(AVATAR).send({ storagePath, ...photo(), size: 1_000 });

    expect(res.status).toBe(409);
  });

  // Seul /me/avatar écrit la photo : le champ `image` de Better Auth n'est pas une porte dérobée.
  it("refuse une photo posée par /update-user (400)", async () => {
    const res = await athlete
      .post("/api/auth/update-user")
      .send({ image: "https://ailleurs.test/moi.jpg" });

    expect(res.status).toBe(400);
  });

  it("retire la photo, et la retire du storage : retour aux initiales", async () => {
    const storagePath = await attachPhoto(athlete, "dernier.jpg");

    const res = await athlete.delete(AVATAR);

    expect(res.status).toBe(200);
    expect(res.body.imageUrl).toBeNull();
    expect(await stored(storagePath)).toBe(404);
    expect((await athleteRowOf(coach)).athleteAvatar.imageUrl).toBeNull();
    // Sans photo, le retrait redit l'état atteint.
    expect((await athlete.delete(AVATAR)).status).toBe(200);
  });

  it("garde la couleur choisie, que l'athlète voit sur son coach", async () => {
    const res = await coach.patch(AVATAR).send({ color: "lavender" });

    expect(res.status).toBe(200);
    expect(res.body).toEqual({ imageUrl: null, color: "lavender" });
    expect((await coachRowOf(athlete)).coachAvatar).toEqual({ imageUrl: null, color: "lavender" });
    expect((await coach.patch(AVATAR).send({ color: "fuchsia" })).status).toBe(400);
  });

  // Tout compte a une pastille, Entreprise comprise : son logo, sans capacité exigée.
  it("ouvre la pastille au compte Entreprise", async () => {
    const company = await signUpWith("avatar-company@cmv.test", COMPANY);

    await attachPhoto(company, "logo.jpg");

    expect((await company.get(AVATAR)).body.imageUrl).toContain("X-Amz-Signature");
  });
});
