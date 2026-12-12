import {
  EXERCISE_TAG_FILTER_MAX,
  EXERCISE_TAG_MAX_LENGTH,
  EXERCISE_TITLE_MAX_LENGTH,
  ProblemType,
  Role,
} from "@cmv/shared";
import { beforeAll, describe, expect, it } from "vitest";
import { type Agent, required, signUp } from "../support/actors";
import { blocksOf } from "../support/blocks";
import {
  type DocumentFile,
  jpeg,
  pdf,
  putExerciseFile,
  uploadInstructionImage,
} from "../support/fixtures";
import { ANY_VERSION, deleteAtLatest, patchAtLatest, versionOf } from "../support/version";

/** Les ids que `GET /exercises?search=` ramène à cet acteur — la requête doit réussir. */
async function idsFound(agent: Agent, search: string): Promise<string[]> {
  const res = await agent.get("/exercises").query({ search });
  expect(res.status).toBe(200);
  return res.body.map((exercise: { id: string }) => exercise.id);
}

describe("Isolation bibliothèque d'exercices (P2)", () => {
  let coachA: Agent;
  let coachB: Agent;
  let athlete: Agent;
  let exerciseAId: string;

  beforeAll(async () => {
    coachA = await signUp("ex-coach-a@cmv.test", Role.COACH);
    coachB = await signUp("ex-coach-b@cmv.test", Role.COACH);
    athlete = await signUp("ex-athlete@cmv.test", Role.ATHLETE);

    const created = await coachA.post("/exercises").send({
      title: "Gainage dynamique",
      instructions: [{ type: "PARAGRAPH", content: [{ text: "4×45 s" }] }],
      tags: ["Gainage", "renfo"],
    });
    expect(created.status).toBe(201);
    exerciseAId = created.body.id;
    expect(typeof created.body.coachId).toBe("string");
    expect(created.body.documents).toEqual([]);
    expect(created.body.tags).toEqual(["gainage", "renfo"]);

    const decoy = await coachB.post("/exercises").send({
      title: "Traction",
      tags: ["poulie"],
    });
    expect(decoy.status).toBe(201);
  });

  it("un coach ne voit que SES tags", async () => {
    const own = await coachA.get("/exercises/tags");
    expect(own.status).toBe(200);
    expect(own.body).toEqual(["gainage", "renfo"]);

    const other = await coachB.get("/exercises/tags");
    expect(other.body).toEqual(["poulie"]);
  });

  it("le filtre par tag ne franchit pas la frontière du coach", async () => {
    const own = await coachA.get("/exercises").query({ tag: "Gainage" });
    expect(own.body).toHaveLength(1);
    expect(own.body[0].id).toBe(exerciseAId);

    // Le tag existe, mais chez l'autre coach : la liste doit rester vide, pas fuir l'exercice.
    const other = await coachB.get("/exercises").query({ tag: "gainage" });
    expect(other.body).toHaveLength(0);
  });

  it("plusieurs tags : ce qui porte l'UN d'eux, sans doublon (#654)", async () => {
    const force = await coachA.post("/exercises").send({ title: "Tirage lesté", tags: ["force"] });
    expect(force.status).toBe(201);
    const ids = async (query: string) =>
      ((await coachA.get(`/exercises?${query}`)).body as { id: string }[]).map((row) => row.id);

    expect(new Set(await ids("tag=force&tag=Gainage"))).toEqual(
      new Set([force.body.id, exerciseAId]),
    );
    // Deux tags de la MÊME ligne la ramènent une fois.
    expect(await ids("tag=gainage&tag=renfo")).toEqual([exerciseAId]);
    expect(await ids("tag=force")).toEqual([force.body.id]);
    // Une valeur vide ne filtre rien : la liste entière.
    expect(new Set(await ids("tag="))).toEqual(new Set([force.body.id, exerciseAId]));

    await deleteAtLatest(coachA, `/exercises/${force.body.id}`);
  });

  it("refuse un tag qui ne peut pas en être un, plutôt que de rendre toute la liste", async () => {
    const tooLong = "x".repeat(EXERCISE_TAG_MAX_LENGTH + 1);
    expect((await coachA.get(`/exercises?tag=gainage&tag=${tooLong}`)).status).toBe(400);
  });

  it("reçoit jusqu'au plafond de tags, et refuse au-delà", async () => {
    const query = (count: number) =>
      ["gainage", ...Array.from({ length: count - 1 }, (_, i) => `t${i}`)]
        .map((tag) => `tag=${tag}`)
        .join("&");
    // Toute la liste arrive : le tag cité en premier retrouve son exercice.
    const atLimit = await coachA.get(`/exercises?${query(EXERCISE_TAG_FILTER_MAX)}`);
    expect(atLimit.body.map((row: { id: string }) => row.id)).toEqual([exerciseAId]);
    expect((await coachA.get(`/exercises?${query(EXERCISE_TAG_FILTER_MAX + 1)}`)).status).toBe(400);
  });

  /**
   * Fastify rend un tableau quand une clé est répétée. Lue brute, `?search=` le portait jusqu'au
   * `.trim()` du contrôleur : un 500 et une alerte Sentry (#352). La requête entière passe
   * désormais par Zod, et chaque refus dit quelle clé est en cause.
   */
  it.each([
    ["une recherche répétée", "search=a&search=b", "#/search"],
    ["un scope répété", "scope=mine&scope=shared", "#/scope"],
    [
      "une recherche plus longue qu'aucun titre",
      `search=${"x".repeat(EXERCISE_TITLE_MAX_LENGTH + 1)}`,
      "#/search",
    ],
    ["une clé inconnue", "athleteId=ath_1", "#"],
  ])("refuse %s (400), jamais en 500", async (_label, query, pointer) => {
    const res = await coachA.get(`/exercises?${query}`);
    expect(res.status).toBe(400);
    expect(res.body.errors).toEqual([expect.objectContaining({ pointer })]);
  });

  it("une recherche faite d'espaces ne cherche rien : toute la liste", async () => {
    const all = await coachA.get("/exercises");
    const blank = await coachA.get("/exercises").query({ search: "   " });
    expect(blank.status).toBe(200);
    expect(blank.body).toEqual(all.body);
  });

  it("un coach ne liste que SES exercices", async () => {
    const own = await coachA.get("/exercises");
    expect(own.status).toBe(200);
    expect(own.body).toHaveLength(1);
    expect(own.body[0].id).toBe(exerciseAId);

    // coachB a le sien : la liste n'est pas vide, elle est simplement disjointe.
    const other = await coachB.get("/exercises");
    expect(other.body.map((e: { id: string }) => e.id)).not.toContain(exerciseAId);
  });

  /**
   * La recherche par titre est insensible aux accents (#141), et le reste APRÈS un renommage.
   * Ce second point est le seul que rien d'autre ne protège : `titleSearch` est écrite sous la
   * même garde que `title`, et si elles divergeaient, l'exercice deviendrait introuvable par
   * l'ancien mot comme par le nouveau — sans erreur, sans log, sans rien à l'écran.
   */
  it("trouve un titre accentué sans l'accent, et suit le renommage", async () => {
    const created = await coachA.post("/exercises").send({ title: "Échauffement — dévers" });
    expect(created.status).toBe(201);
    const id: string = created.body.id;

    // Les quatre façons de le taper ramènent la même ligne — c'est le défaut de l'issue.
    for (const typed of ["echauffement", "Échauffement", "DEVERS", "dévers"]) {
      expect(await idsFound(coachA, typed)).toContain(id);
    }

    // Et le scope tenant s'applique toujours : la recherche ne le fait pas sauter.
    expect(await idsFound(coachB, "echauffement")).toHaveLength(0);

    const renamed = await coachA.patch(`/exercises/${id}`).send({
      expectedUpdatedAt: await versionOf(coachA, `/exercises/${id}`),
      title: "Gainage postural",
    });
    expect(renamed.status).toBe(200);
    expect(renamed.body.title).toBe("Gainage postural");

    // La forme comparable a suivi : l'ancien mot ne ramène plus rien, le nouveau ramène la ligne.
    expect(await idsFound(coachA, "echauffement")).toHaveLength(0);
    expect(await idsFound(coachA, "POSTURAL")).toContain(id);
  });

  /**
   * NFD ne décompose pas « œ » (#358) : la ligature est repliée à l'ÉCRITURE de `titleSearch` comme
   * à la LECTURE du terme. Si un seul des deux côtés la repliait, « nœud » tapé tel quel ne
   * trouverait plus son propre titre — c'est ce que la reprise des lignes déjà en base évite aussi.
   */
  it("trouve un titre à ligature, qu'on la tape ou non", async () => {
    const created = await coachA.post("/exercises").send({ title: "Nœud de huit" });
    expect(created.status).toBe(201);
    const id: string = created.body.id;

    for (const typed of ["noeud", "nœud", "NŒUD"]) {
      expect(await idsFound(coachA, typed)).toContain(id);
    }
    expect(await idsFound(coachB, "noeud")).toHaveLength(0);
  });

  /**
   * Les tags d'un exercice se REMPLACENT (replace-all) : les envoyer redéfinit la liste, les omettre
   * n'y touche pas, `[]` la vide. Un vidage qui laisserait l'ancienne liste en place ferait mentir
   * le filtre par tag — l'exercice resterait trouvé par un mot que le coach a retiré.
   */
  it("remplace, garde ou vide les tags selon ce que la modification envoie", async () => {
    const created = await coachA
      .post("/exercises")
      .send({ title: "Poutre à doigts", tags: ["doigts", "force"] });
    const id: string = created.body.id;

    const retagged = await coachA.patch(`/exercises/${id}`).send({
      expectedUpdatedAt: await versionOf(coachA, `/exercises/${id}`),
      instructions: [{ type: "PARAGRAPH", content: [{ text: "Réglette 15 mm" }] }],
      tags: ["Poutre"],
    });
    expect(retagged.status).toBe(200);
    expect(retagged.body).toMatchObject({
      instructions: [{ type: "PARAGRAPH", content: [{ text: "Réglette 15 mm" }] }],
      tags: ["poutre"],
    });

    // Sans `tags`, la liste reste celle d'avant — un renommage ne doit pas détagguer l'exercice.
    const renamed = await coachA
      .patch(`/exercises/${id}`)
      .send({ expectedUpdatedAt: await versionOf(coachA, `/exercises/${id}`), instructions: null });
    expect(renamed.body).toMatchObject({ instructions: null, tags: ["poutre"] });

    const cleared = await coachA
      .patch(`/exercises/${id}`)
      .send({ expectedUpdatedAt: await versionOf(coachA, `/exercises/${id}`), tags: [] });
    expect(cleared.status).toBe(200);
    expect(cleared.body.tags).toEqual([]);
    // Le tag ne vit plus nulle part : ni dans la liste du coach, ni dans le filtre.
    expect((await coachA.get("/exercises/tags")).body).not.toContain("poutre");
    expect((await coachA.get("/exercises").query({ tag: "poutre" })).body).toEqual([]);

    await deleteAtLatest(coachA, `/exercises/${id}`);
  });

  it("compte les séances MODÈLES qui référencent l'exercice, pas les copies diffusées", async () => {
    const fresh = await coachA.post("/exercises").send({ title: "Gainage latéral" });
    expect(fresh.body.usedInSessionCount).toBe(0);

    const session = await coachA.post("/sessions").send({
      title: "Circuit court",
      blocks: blocksOf({ exerciseId: fresh.body.id, note: "3×30 s" }),
    });
    expect(session.status).toBe(201);

    const used = await coachA.get(`/exercises/${fresh.body.id}`);
    expect(used.body.usedInSessionCount).toBe(1);

    // Retirer l'exercice de la séance le fait redescendre : le compte est lu, jamais stocké.
    await coachA.put(`/sessions/${session.body.id}`).send({
      expectedUpdatedAt: session.body.updatedAt,
      title: "Circuit court",
      blocks: [],
    });
    expect((await coachA.get(`/exercises/${fresh.body.id}`)).body.usedInSessionCount).toBe(0);

    await deleteAtLatest(coachA, `/sessions/${session.body.id}`);
    await deleteAtLatest(coachA, `/exercises/${fresh.body.id}`);
  });

  it("un coach ne peut PAS lire l'exercice d'un autre coach", async () => {
    const res = await coachB.get(`/exercises/${exerciseAId}`);
    expect(res.status).toBe(404);
  });

  it("la consigne structurée fait l'aller-retour sans perte", async () => {
    const instructions = [
      { type: "HEADING", content: [{ text: "Mise en place" }] },
      { type: "PARAGRAPH", content: [{ text: "Coudes ", marks: ["BOLD"] }, { text: "serrés." }] },
    ];

    const created = await coachA
      .post("/exercises")
      .send({ title: "Tractions lestées", instructions });
    expect(created.status).toBe(201);

    // Relecture : le JSON ne doit ni se réordonner ni perdre ses marques d'inline.
    const read = await coachA.get(`/exercises/${created.body.id}`);
    expect(read.body.instructions).toEqual(instructions);
  });

  // Le dosage vit dans la grille du bloc de séance (#723) : l'exercice n'en porte plus.
  it("refuse un exercice qui porte encore des blocs (400)", async () => {
    const res = await coachA.post("/exercises").send({ title: "Ancien modèle", blocks: [] });
    expect(res.status).toBe(400);
  });

  it("un coach ne peut PAS modifier ni supprimer l'exercice d'un autre coach", async () => {
    const patch = await coachB.patch(`/exercises/${exerciseAId}`).send({
      expectedUpdatedAt: await versionOf(coachA, `/exercises/${exerciseAId}`),
      title: "intrusion",
    });
    expect(patch.status).toBe(404);
    const del = await coachB
      .delete(`/exercises/${exerciseAId}`)
      .query({ expectedUpdatedAt: ANY_VERSION });
    expect(del.status).toBe(404);
    const still = await coachA.get(`/exercises/${exerciseAId}`);
    expect(still.body.title).toBe("Gainage dynamique");
  });

  it("un athlète n'a aucun accès à la bibliothèque (route coach)", async () => {
    expect((await athlete.get("/exercises")).status).toBe(403);
    expect((await athlete.post("/exercises").send({ title: "x" })).status).toBe(403);
  });

  it("attache un document LINK, visible dans le détail de l'exercice", async () => {
    const attached = await coachA
      .post(`/exercises/${exerciseAId}/documents`)
      .send({ type: "LINK", url: "https://youtu.be/demo" });
    expect(attached.status).toBe(201);
    expect(attached.body.type).toBe("LINK");
    expect(attached.body.url).toBe("https://youtu.be/demo");
    expect(attached.body.fileName).toBeNull();

    const detail = await coachA.get(`/exercises/${exerciseAId}`);
    expect(detail.body.documents).toHaveLength(1);
    expect(detail.body.documents[0].id).toBe(attached.body.id);
  });

  it("distingue l'image de consigne de la pièce jointe", async () => {
    const link = await coachA
      .post(`/exercises/${exerciseAId}/documents`)
      .send({ type: "LINK", url: "https://exemple.test/fiche" });
    // Un LINK est toujours une pièce jointe : le lien inline de la consigne est une MARQUE sur du
    // texte, pas un document rattaché.
    expect(link.body.usage).toBe("ATTACHMENT");

    const file = jpeg("position-basse.jpg");
    const image = await coachA.post(`/exercises/${exerciseAId}/documents`).send({
      type: "FILE",
      storagePath: await putExerciseFile(coachA, exerciseAId, file),
      ...file,
      usage: "INSTRUCTION",
    });
    expect(image.status).toBe(201);
    expect(image.body.usage).toBe("INSTRUCTION");

    await coachA.delete(`/exercises/${exerciseAId}/documents/${link.body.id}`);
    await coachA.delete(`/exercises/${exerciseAId}/documents/${image.body.id}`);
  });

  // Le geste le plus courant de la bibliothèque, et le seul qu'aucun e2e ne faisait : sur la preview,
  // il finissait en 500 sans qu'un test le voie (#649).
  it("rattache un PDF en pièce jointe, visible dans le détail de l'exercice", async () => {
    const file = pdf("programme.pdf");
    const attached = await coachA.post(`/exercises/${exerciseAId}/documents`).send({
      type: "FILE",
      storagePath: await putExerciseFile(coachA, exerciseAId, file),
      ...file,
    });
    expect(attached.status).toBe(201);
    expect(attached.body).toMatchObject({
      type: "FILE",
      fileName: "programme.pdf",
      mimeType: "application/pdf",
      usage: "ATTACHMENT",
    });

    const detail = await coachA.get(`/exercises/${exerciseAId}`);
    expect(
      (detail.body.documents as { id: string }[]).filter(({ id }) => id === attached.body.id),
    ).toHaveLength(1);

    await coachA.delete(`/exercises/${exerciseAId}/documents/${attached.body.id}`);
  });

  // La ligne d'abord, l'objet ensuite (#75) : retiré, le document n'a plus d'objet derrière lui.
  it("retirer un document retire son objet du stockage", async () => {
    const file = pdf("a-retirer.pdf");
    const attached = await coachA.post(`/exercises/${exerciseAId}/documents`).send({
      type: "FILE",
      storagePath: await putExerciseFile(coachA, exerciseAId, file),
      ...file,
    });
    expect((await fetch(attached.body.url)).status).toBe(200);

    const removed = await coachA.delete(`/exercises/${exerciseAId}/documents/${attached.body.id}`);

    expect(removed.status).toBe(204);
    expect((await fetch(attached.body.url)).status).toBe(404);
  });

  it("refuse un PDF comme image de consigne", async () => {
    // Le PDF reste une pièce jointe légitime, mais il n'a aucun rendu inline dans un document —
    // ni sur le web ni en React Native.
    const upload = await coachA
      .post(`/exercises/${exerciseAId}/documents/upload-url`)
      .send({ fileName: "fiche.pdf", mimeType: "application/pdf", size: 2048 });
    const res = await coachA.post(`/exercises/${exerciseAId}/documents`).send({
      type: "FILE",
      storagePath: upload.body.storagePath,
      fileName: "fiche.pdf",
      mimeType: "application/pdf",
      size: 2048,
      usage: "INSTRUCTION",
    });
    expect(res.status).toBe(400);
  });

  it("un coach ne peut PAS agir sur les documents de l'exercice d'un autre coach", async () => {
    const attach = await coachB
      .post(`/exercises/${exerciseAId}/documents`)
      .send({ type: "LINK", url: "https://x.test" });
    expect(attach.status).toBe(404);

    const uploadUrl = await coachB
      .post(`/exercises/${exerciseAId}/documents/upload-url`)
      .send({ fileName: "a.pdf", mimeType: "application/pdf", size: 1000 });
    expect(uploadUrl.status).toBe(404);

    /**
     * La suppression ne relit PAS l'exercice avant le document : seul le scope tenant sur
     * `ExerciseDocument` la garde. D'où les deux angles — le document d'un autre coach, et celui
     * d'un AUTRE exercice du même coach cité sous le mauvais parent.
     */
    const doc = await coachA
      .post(`/exercises/${exerciseAId}/documents`)
      .send({ type: "LINK", url: "https://a.test/video" });
    const sibling = await coachA.post("/exercises").send({ title: "Voisin" });
    const docsOfA = async () =>
      ((await coachA.get(`/exercises/${exerciseAId}`)).body.documents as { id: string }[]).map(
        (d) => d.id,
      );

    const foreign = await coachB.delete(`/exercises/${exerciseAId}/documents/${doc.body.id}`);
    const wrongParent = await coachA.delete(
      `/exercises/${sibling.body.id}/documents/${doc.body.id}`,
    );
    expect([foreign.status, wrongParent.status]).toEqual([404, 404]);
    expect(wrongParent.body.detail).toBe("Document introuvable");
    expect(await docsOfA()).toContain(doc.body.id);

    await coachA.delete(`/exercises/${exerciseAId}/documents/${doc.body.id}`);
    await deleteAtLatest(coachA, `/exercises/${sibling.body.id}`);
    expect(await docsOfA()).not.toContain(doc.body.id);
  });

  // Le fail-closed « storage non configuré → 503 » est couvert par le test unitaire de
  // StorageService : les e2e tournent désormais avec le SILO du docker-compose, sans quoi le
  // flux médias de P4 (upload signé → rattachement → purge) ne serait pas testable.
  it("URL d'upload : signée sur le bucket privé", async () => {
    const res = await coachA
      .post(`/exercises/${exerciseAId}/documents/upload-url`)
      .send({ fileName: "demo.pdf", mimeType: "application/pdf", size: 1000 });
    expect(res.status).toBe(201);
    expect(res.body.uploadUrl).toContain("X-Amz-Signature");
    expect(res.body.storagePath).toContain(`/exercises/${exerciseAId}/`);
  });

  it("URL d'upload : type MIME et taille validés par le schéma partagé (400)", async () => {
    // Contraintes portées par requestUploadUrlSchema (@cmv/shared) → rejet AVANT le service.
    const badType = await coachA
      .post(`/exercises/${exerciseAId}/documents/upload-url`)
      .send({ fileName: "x.exe", mimeType: "application/x-msdownload", size: 1000 });
    expect(badType.status).toBe(400);

    const tooBig = await coachA
      .post(`/exercises/${exerciseAId}/documents/upload-url`)
      .send({ fileName: "gros.pdf", mimeType: "application/pdf", size: 50 * 1024 * 1024 });
    expect(tooBig.status).toBe(400);
  });

  // Sans la taille dans la signature, un coach déclarait 1 Ko puis poussait ce qu'il voulait — et
  // le mobile de l'athlète télécharge ces documents d'office (#95, #317).
  it("le storage refuse un envoi plus lourd que la taille signée", async () => {
    const file = jpeg("menteuse.jpg");
    const signed = await coachA.post(`/exercises/${exerciseAId}/documents/upload-url`).send(file);
    expect(signed.status).toBe(201);

    const tooBig = await fetch(signed.body.uploadUrl, {
      method: "PUT",
      body: Buffer.alloc(file.size * 2, 1),
      headers: { "content-type": file.mimeType },
    });
    expect(tooBig.ok).toBe(false);
  });

  // Signée mais jamais envoyée : la ligne désignerait un objet absent, que le mobile de l'athlète
  // chercherait en vain à télécharger.
  it("refuse de rattacher une clé où rien n'a été envoyé (404)", async () => {
    const file = jpeg("fantome.jpg");
    const signed = await coachA.post(`/exercises/${exerciseAId}/documents/upload-url`).send(file);

    const res = await coachA
      .post(`/exercises/${exerciseAId}/documents`)
      .send({ type: "FILE", storagePath: signed.body.storagePath, ...file });
    expect(res.status).toBe(404);
  });

  // Le rattachement redit le ticket ; le storage, qui a reçu l'objet, tranche.
  it("refuse un rattachement qui ne redit pas le type ou la taille de l'objet reçu (409)", async () => {
    const file = jpeg("redite.jpg");
    const storagePath = await putExerciseFile(coachA, exerciseAId, file);
    const attach = (declared: Partial<DocumentFile>) =>
      coachA
        .post(`/exercises/${exerciseAId}/documents`)
        .send({ type: "FILE", storagePath, ...file, ...declared });

    expect((await attach({ size: 1 })).status).toBe(409);
    expect((await attach({ mimeType: "image/png" })).status).toBe(409);
    // L'objet reste rattachable tel qu'il a été envoyé : le refus ne l'a pas consommé.
    const honest = await attach({});
    expect(honest.status).toBe(201);
    await coachA.delete(`/exercises/${exerciseAId}/documents/${honest.body.id}`);
  });

  it("le pipe de validation global est actif (titre vide, champ inconnu → 400)", async () => {
    expect((await coachA.post("/exercises").send({ title: "" })).status).toBe(400);
    // `category` a disparu du contrat en #163 : le schéma est strict, l'envoyer encore est un 400.
    expect((await coachA.post("/exercises").send({ title: "x", category: "RENFO" })).status).toBe(
      400,
    );
  });

  it("un refus de validation sort en français, sans écraser les messages écrits (#319)", async () => {
    const tooLong = await coachA.post("/exercises").send({ title: "x".repeat(201) });
    expect(tooLong.status).toBe(400);
    expect(tooLong.body.errors).toEqual([
      { pointer: "#/title", detail: "Ce texte dépasse 200 caractères." },
    ]);

    const empty = await coachA.post("/exercises").send({ title: "" });
    expect(empty.body.errors).toEqual([{ pointer: "#/title", detail: "Ce champ est requis." }]);

    // Le message écrit par le schéma garde la main sur la table de l'API.
    const duplicateTag = await coachA.post("/exercises").send({ title: "x", tags: ["a", "a"] });
    expect(duplicateTag.status).toBe(400);
    expect(duplicateTag.body.errors[0].detail).toBe(
      "Un exercice ne peut pas porter deux fois le même tag.",
    );
  });
});

describe("Images de consigne : possédées, et recopiées en variante (#315)", () => {
  let coachA: Agent;
  let coachB: Agent;
  let sourceId: string;
  let imageId: string;
  let attachmentId: string;

  const paragraph = { type: "PARAGRAPH", content: [{ text: "Prise large." }] };
  const documentsOf = async (exerciseId: string) =>
    (await coachA.get(`/exercises/${exerciseId}`)).body.documents as {
      id: string;
      usage: string;
      url: string;
    }[];

  beforeAll(async () => {
    coachA = await signUp("variant-coach-a@cmv.test", Role.COACH);
    coachB = await signUp("variant-coach-b@cmv.test", Role.COACH);

    const source = await coachA.post("/exercises").send({
      title: "Tractions",
      tags: ["force"],
    });
    expect(source.status).toBe(201);
    sourceId = source.body.id;
    imageId = await uploadInstructionImage(coachA, sourceId);
    const attachment = await coachA
      .post(`/exercises/${sourceId}/documents`)
      .send({ type: "LINK", url: "https://exemple.test/demo" });
    attachmentId = attachment.body.id;
    const withImage = await coachA.patch(`/exercises/${sourceId}`).send({
      expectedUpdatedAt: await versionOf(coachA, `/exercises/${sourceId}`),
      instructions: [paragraph, { type: "IMAGE", mediaId: imageId, width: "SMALL" }],
    });
    expect(withImage.status).toBe(200);
  });

  it("la variante cite SES images de consigne, et laisse les pièces jointes à la source", async () => {
    const variant = await coachA
      .post(`/exercises/${sourceId}/duplicate`)
      .send({ title: "Tractions (variante)" });
    expect(variant.status).toBe(201);
    expect(variant.body.title).toBe("Tractions (variante)");
    expect(variant.body.tags).toEqual(["force"]);

    const [copy] = variant.body.documents;
    expect(variant.body.documents).toHaveLength(1);
    expect(copy.id).not.toBe(imageId);
    expect(copy.usage).toBe("INSTRUCTION");
    expect(variant.body.instructions).toEqual([
      paragraph,
      { type: "IMAGE", mediaId: copy.id, width: "SMALL" },
    ]);
    expect((await documentsOf(sourceId)).map((d) => d.id)).toEqual(
      expect.arrayContaining([imageId, attachmentId]),
    );
  });

  it("supprimer la source garde l'image que la variante affiche", async () => {
    const source = await coachA.post("/exercises").send({ title: "Dips" });
    const image = await uploadInstructionImage(coachA, source.body.id);
    await coachA.patch(`/exercises/${source.body.id}`).send({
      expectedUpdatedAt: await versionOf(coachA, `/exercises/${source.body.id}`),
      instructions: [{ type: "IMAGE", mediaId: image }],
    });
    const variant = await coachA
      .post(`/exercises/${source.body.id}/duplicate`)
      .send({ title: "Dips (variante)" });

    expect((await deleteAtLatest(coachA, `/exercises/${source.body.id}`)).status).toBe(204);

    const [copy] = await documentsOf(variant.body.id);
    expect((await fetch(required(copy, "image de la variante").url)).status).toBe(200);

    // La dernière ligne qui porte la clé part : l'objet part avec elle.
    expect((await deleteAtLatest(coachA, `/exercises/${variant.body.id}`)).status).toBe(204);
    expect((await fetch(required(copy, "image de la variante").url)).status).toBe(404);
  });

  it("un coach ne duplique PAS l'exercice d'un autre coach", async () => {
    const res = await coachB.post(`/exercises/${sourceId}/duplicate`).send({ title: "Volée" });
    expect(res.status).toBe(404);
  });

  it("refuse à la création une consigne qui cite une image (400) : l'exercice n'en a aucune", async () => {
    const res = await coachA
      .post("/exercises")
      .send({ title: "Copie à la main", instructions: [{ type: "IMAGE", mediaId: imageId }] });
    expect(res.status).toBe(400);
    expect(res.body.detail).toBe("La consigne cite une image qui n'appartient pas à cet exercice");
  });

  it.each([
    ["l'image d'un autre exercice du coach", async () => imageId],
    [
      "une pièce jointe de l'exercice lui-même",
      async (targetId: string) =>
        (
          await coachA
            .post(`/exercises/${targetId}/documents`)
            .send({ type: "LINK", url: "https://exemple.test/cible" })
        ).body.id as string,
    ],
  ])("refuse à la modification %s (400), sans rien écrire", async (_label, citedOf) => {
    const target = await coachA.post("/exercises").send({ title: "Cible" });
    const cited = await citedOf(target.body.id);

    const res = await coachA.patch(`/exercises/${target.body.id}`).send({
      expectedUpdatedAt: await versionOf(coachA, `/exercises/${target.body.id}`),
      title: "Cible renommée",
      instructions: [paragraph, { type: "IMAGE", mediaId: cited }],
    });
    expect(res.status).toBe(400);

    const after = await coachA.get(`/exercises/${target.body.id}`);
    expect(after.body.title).toBe("Cible");
    expect(after.body.instructions).toBeNull();
  });

  it("refuse l'image d'un autre coach (400)", async () => {
    const own = await coachB.post("/exercises").send({ title: "Chez B" });
    const res = await coachB.patch(`/exercises/${own.body.id}`).send({
      expectedUpdatedAt: await versionOf(coachB, `/exercises/${own.body.id}`),
      instructions: [{ type: "IMAGE", mediaId: imageId }],
    });
    expect(res.status).toBe(400);
  });

  it("refuse une consigne fournie par le client : elle vient de la source", async () => {
    const res = await coachA
      .post(`/exercises/${sourceId}/duplicate`)
      .send({ title: "x", instructions: [{ type: "IMAGE", mediaId: imageId }] });
    expect(res.status).toBe(400);
  });
});

/**
 * Une image que la consigne ne cite plus restait rattachée : invisible dans la consigne, filtrée
 * des pièces jointes, donc insupprimable — et recopiée dans chaque séance planifiée (#330).
 */
describe("Images retirées de la consigne (#330)", () => {
  let coach: Agent;

  const documentsOf = async (exerciseId: string) =>
    (await coach.get(`/exercises/${exerciseId}`)).body.documents as { id: string; url: string }[];
  const urlOf = async (exerciseId: string, documentId: string) =>
    required(
      (await documentsOf(exerciseId)).find(({ id }) => id === documentId),
      `document ${documentId}`,
    ).url;
  /** Un exercice dont la consigne cite une image réellement envoyée. */
  const illustrated = async (title: string) => {
    const created = await coach.post("/exercises").send({ title });
    expect(created.status).toBe(201);
    const path = `/exercises/${created.body.id}`;
    const image = await uploadInstructionImage(coach, created.body.id);
    const res = await patchAtLatest(coach, path, {
      instructions: [{ type: "IMAGE", mediaId: image }],
    });
    expect(res.status).toBe(200);
    return { id: created.body.id as string, path, image, url: await urlOf(created.body.id, image) };
  };

  beforeAll(async () => {
    coach = await signUp("orphan-images-coach@cmv.test", Role.COACH);
  });

  it("remplacer l'image retire l'ancienne, ligne et objet", async () => {
    const exercise = await illustrated("Gainage");
    const replacement = await uploadInstructionImage(coach, exercise.id);

    const res = await patchAtLatest(coach, exercise.path, {
      instructions: [{ type: "IMAGE", mediaId: replacement }],
    });

    expect(res.status).toBe(200);
    expect(res.body.documents.map(({ id }: { id: string }) => id)).toEqual([replacement]);
    expect((await fetch(exercise.url)).status).toBe(404);
  });

  it("garde les images d'une modification qui n'envoie pas la consigne", async () => {
    const exercise = await illustrated("Pompes");

    expect((await patchAtLatest(coach, exercise.path, { title: "Pompes larges" })).status).toBe(
      200,
    );

    expect((await documentsOf(exercise.id)).map(({ id }) => id)).toEqual([exercise.image]);
    expect((await fetch(exercise.url)).status).toBe(200);
  });

  it("effacer la consigne retire ses images, pas les pièces jointes", async () => {
    const exercise = await illustrated("Squat");
    const link = await coach
      .post(`${exercise.path}/documents`)
      .send({ type: "LINK", url: "https://exemple.test/squat" });
    expect(link.status).toBe(201);

    expect((await patchAtLatest(coach, exercise.path, { instructions: null })).status).toBe(200);

    expect((await documentsOf(exercise.id)).map(({ id }) => id)).toEqual([link.body.id]);
  });

  it("garde l'objet qu'une variante affiche encore", async () => {
    const source = await illustrated("Fentes");
    const variant = await coach
      .post(`${source.path}/duplicate`)
      .send({ title: "Fentes (variante)" });
    expect(variant.status).toBe(201);

    expect((await patchAtLatest(coach, source.path, { instructions: null })).status).toBe(200);

    expect(await documentsOf(source.id)).toEqual([]);
    const [copy] = await documentsOf(variant.body.id);
    expect((await fetch(required(copy, "image de la variante").url)).status).toBe(200);
  });
});

describe("Métriques maison du coach (#162)", () => {
  let coachA: Agent;
  let coachB: Agent;
  let metricAId: string;

  beforeAll(async () => {
    coachA = await signUp("metric-coach-a@cmv.test", Role.COACH);
    coachB = await signUp("metric-coach-b@cmv.test", Role.COACH);

    const created = await coachA.post("/custom-metrics").send({
      label: "Cotation maison",
      unit: null,
      valueType: "SCALE",
      scale: ["facile", "moyen", "dur"],
    });
    expect(created.status).toBe(201);
    metricAId = created.body.id;
    expect(created.body.scale).toEqual(["facile", "moyen", "dur"]);
  });

  it("un coach ne liste que SES métriques", async () => {
    const own = await coachA.get("/custom-metrics");
    expect(own.status).toBe(200);
    expect(own.body).toHaveLength(1);
    expect(own.body[0].label).toBe("Cotation maison");

    expect((await coachB.get("/custom-metrics")).body).toHaveLength(0);
  });

  it("un coach ne peut ni modifier ni supprimer la métrique d'un autre", async () => {
    const patch = await coachB.patch(`/custom-metrics/${metricAId}`).send({
      label: "Intrusion",
      unit: null,
      valueType: "NUMBER",
      scale: null,
    });
    expect(patch.status).toBe(404);
    expect((await coachB.delete(`/custom-metrics/${metricAId}`)).status).toBe(404);
  });

  it("refuse deux métriques de même nom chez le MÊME coach, pas entre coachs", async () => {
    const duplicate = await coachA
      .post("/custom-metrics")
      .send({ label: "Cotation maison", unit: null, valueType: "NUMBER", scale: null });
    expect(duplicate.status).toBe(409);

    // Le même libellé chez un AUTRE coach est légitime : l'unicité est par tenant.
    const elsewhere = await coachB
      .post("/custom-metrics")
      .send({ label: "Cotation maison", unit: null, valueType: "NUMBER", scale: null });
    expect(elsewhere.status).toBe(201);
    await coachB.delete(`/custom-metrics/${elsewhere.body.id}`);
  });

  it("tient l'invariant type/paliers dans les deux sens", async () => {
    // SCALE sans paliers : aucune saisie ne serait possible.
    const noSteps = await coachA
      .post("/custom-metrics")
      .send({ label: "Sans paliers", unit: null, valueType: "SCALE", scale: null });
    expect(noSteps.status).toBe(400);

    // Paliers sur un type qui n'en veut pas : donnée morte, et un rendu qui ne saurait qu'en faire.
    const strayScale = await coachA
      .post("/custom-metrics")
      .send({ label: "Nombre paliers", unit: "pts", valueType: "NUMBER", scale: ["a", "b"] });
    expect(strayScale.status).toBe(400);
  });

  it("la mise à jour REMPLACE la définition", async () => {
    const res = await coachA
      .patch(`/custom-metrics/${metricAId}`)
      .send({ label: "Indice technique", unit: "pts", valueType: "NUMBER", scale: null });
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      id: metricAId,
      label: "Indice technique",
      unit: "pts",
      valueType: "NUMBER",
      scale: null,
    });
  });
});

/**
 * Les métriques suggérées d'un exercice (#718) : les colonnes qu'il préremplit dans un bloc, sans
 * valeur. Elles citent le catalogue du propriétaire de l'exercice, comme ses blocs.
 */
describe("Métriques suggérées d'un exercice (#718)", () => {
  const reps = { source: "CATALOG", key: "REPETITIONS", unit: "REPS" };
  const load = { source: "CATALOG", key: "LOAD", unit: "KILOGRAMS" };
  let coachA: Agent;
  let coachB: Agent;
  let gradeId: string;

  beforeAll(async () => {
    coachA = await signUp("suggested-coach-a@cmv.test", Role.COACH);
    coachB = await signUp("suggested-coach-b@cmv.test", Role.COACH);
    const grade = await coachA
      .post("/custom-metrics")
      .send({ label: "Cotation", unit: null, valueType: "SCALE", scale: ["6a", "6b"] });
    gradeId = grade.body.id;
  });

  const patchAtLatest = async (id: string, fields: object) =>
    coachA.patch(`/exercises/${id}`).send({
      expectedUpdatedAt: await versionOf(coachA, `/exercises/${id}`),
      ...fields,
    });

  it("un exercice sans métrique en suggère aucune", async () => {
    const created = await coachA.post("/exercises").send({ title: "Respiration" });
    expect(created.body.suggestedMetrics).toEqual([]);
    await deleteAtLatest(coachA, `/exercises/${created.body.id}`);
  });

  it("font l'aller-retour dans l'ordre, et la métrique maison arrive avec sa définition", async () => {
    const custom = { source: "CUSTOM", customMetricId: gradeId };
    const created = await coachA
      .post("/exercises")
      .send({ title: "Voie", suggestedMetrics: [custom, reps] });
    expect(created.status).toBe(201);
    expect(created.body.suggestedMetrics).toEqual([custom, reps]);
    expect(created.body.customMetrics.map((m: { id: string }) => m.id)).toEqual([gradeId]);

    const id: string = created.body.id;
    expect((await coachA.get(`/exercises/${id}`)).body.suggestedMetrics).toEqual([custom, reps]);
    await deleteAtLatest(coachA, `/exercises/${id}`);
  });

  it("remplace, garde ou vide les métriques selon ce que la modification envoie", async () => {
    const created = await coachA
      .post("/exercises")
      .send({ title: "Squat", suggestedMetrics: [reps] });
    const id: string = created.body.id;

    const replaced = await patchAtLatest(id, { suggestedMetrics: [load, reps] });
    expect(replaced.status).toBe(200);
    expect(replaced.body.suggestedMetrics).toEqual([load, reps]);

    // Sans `suggestedMetrics`, la liste reste celle d'avant : un renommage ne la vide pas.
    const renamed = await patchAtLatest(id, { title: "Squat avant" });
    expect(renamed.body.suggestedMetrics).toEqual([load, reps]);

    const cleared = await patchAtLatest(id, { suggestedMetrics: [] });
    expect(cleared.body.suggestedMetrics).toEqual([]);
    await deleteAtLatest(coachA, `/exercises/${id}`);
  });

  it("refuse la même métrique deux fois (400)", async () => {
    const res = await coachA
      .post("/exercises")
      .send({ title: "Doublon", suggestedMetrics: [reps, { ...reps, unit: "REPS_PER_SIDE" }] });
    expect(res.status).toBe(400);
  });

  it("refuse la métrique maison d'un autre coach (400)", async () => {
    const res = await coachB
      .post("/exercises")
      .send({ title: "Intrus", suggestedMetrics: [{ source: "CUSTOM", customMetricId: gradeId }] });
    expect(res.status).toBe(400);
    expect(res.body.detail).toMatch(/catalogue du propriétaire/);
  });

  // Dette EX-2 : une métrique supprimée laisse une citation orpheline. La refuser bloquerait tout
  // enregistrement de l'exercice qui la porte.
  it("garde une métrique maison supprimée depuis, sans bloquer l'enregistrement", async () => {
    const gone = await coachA
      .post("/custom-metrics")
      .send({ label: "Éphémère", unit: null, valueType: "NUMBER", scale: null });
    const orphan = { source: "CUSTOM", customMetricId: gone.body.id };
    const created = await coachA
      .post("/exercises")
      .send({ title: "Orphelin", suggestedMetrics: [orphan, reps] });
    const id: string = created.body.id;
    expect((await coachA.delete(`/custom-metrics/${gone.body.id}`)).status).toBe(204);

    const saved = await patchAtLatest(id, { suggestedMetrics: [reps, orphan] });
    expect(saved.status).toBe(200);
    expect(saved.body.suggestedMetrics).toEqual([reps, orphan]);
    expect(saved.body.customMetrics).toEqual([]);
    await deleteAtLatest(coachA, `/exercises/${id}`);
  });
});

/**
 * Un exercice refuse une écriture fondée sur une version périmée (#604) : deux onglets — bientôt
 * deux Coachs d'une même entreprise — ouverts sur le même exercice s'écrasaient sans un message.
 */
describe("Exercice — version lue (#604)", () => {
  let coach: Agent;
  let exerciseId: string;

  const path = () => `/exercises/${exerciseId}`;
  const patch = (body: Record<string, unknown>, expectedUpdatedAt: string) =>
    coach.patch(path()).send({ ...body, expectedUpdatedAt });
  const current = async () => (await coach.get(path())).body;

  beforeAll(async () => {
    coach = await signUp("exercise-version-coach@cmv.test", Role.COACH);
    const created = await coach.post("/exercises").send({ title: "Suspensions", tags: ["force"] });
    exerciseId = created.body.id;
  });

  it("écrit quand la version lue est la dernière, et la fait avancer", async () => {
    const before = await current();
    const write = await patch({ title: "Suspensions 7/3" }, before.updatedAt);

    expect(write.status).toBe(200);
    expect(write.body.title).toBe("Suspensions 7/3");
    expect(write.body.updatedAt).not.toBe(before.updatedAt);
  });

  // Les tags font partie de l'exercice : les réécrire seuls doit aussi changer la version.
  it("fait avancer la version sur une écriture de tags seuls", async () => {
    const before = await current();
    const write = await patch({ tags: ["force", "doigts"] }, before.updatedAt);

    expect(write.status).toBe(200);
    expect(write.body.updatedAt).not.toBe(before.updatedAt);
  });

  it("refuse une écriture fondée sur une version périmée, et la base garde la première", async () => {
    const read = await current();
    expect((await patch({ title: "Écrit dans l'onglet 1" }, read.updatedAt)).status).toBe(200);
    const kept = await current();

    const stale = await patch({ title: "Écrit dans l'onglet 2", tags: [] }, read.updatedAt);

    expect(stale.status).toBe(409);
    expect(stale.body.type).toBe(ProblemType.STALE_WRITE);
    expect(stale.headers["content-type"]).toContain("application/problem+json");
    // Rien de l'écriture refusée ne passe — ni le titre, ni les tags qu'elle aurait vidés.
    expect(await current()).toEqual(kept);
  });

  /**
   * L'onglet 1 retire l'image de la consigne, ce qui supprime son document (#330) ; l'onglet 2,
   * resté sur l'ancienne version, la cite encore. C'est un conflit d'édition, pas une saisie invalide : 409, pour que
   * le builder propose de recharger plutôt qu'un « enregistrement impossible ».
   */
  it("répond 409, pas 400, à une version périmée qui cite une image retirée depuis", async () => {
    const image = await uploadInstructionImage(coach, exerciseId);
    const withImage = await patch(
      { instructions: [{ type: "IMAGE", mediaId: image }] },
      (await current()).updatedAt,
    );
    expect(withImage.status).toBe(200);

    expect((await patch({ instructions: null }, withImage.body.updatedAt)).status).toBe(200);

    const stale = await patch(
      { instructions: [{ type: "IMAGE", mediaId: image }] },
      withImage.body.updatedAt,
    );

    expect(stale.status).toBe(409);
    expect(stale.body.type).toBe(ProblemType.STALE_WRITE);
  });

  // La comparaison et l'écriture tiennent en une requête : lancées ensemble, une seule passe.
  it("ne laisse passer qu'une écriture sur deux lancées ensemble", async () => {
    const read = await current();
    const [first, second] = await Promise.all([
      patch({ title: "Course A" }, read.updatedAt),
      patch({ title: "Course B" }, read.updatedAt),
    ]);

    expect([first.status, second.status].sort()).toEqual([200, 409]);
    const winner = first.status === 200 ? "Course A" : "Course B";
    expect((await current()).title).toBe(winner);
  });

  it("refuse une écriture qui ne dit pas quelle version elle a lue", async () => {
    const before = await current();
    const write = await coach.patch(path()).send({ title: "Sans version" });

    expect(write.status).toBe(400);
    expect(await current()).toEqual(before);
  });

  // « Recharger » n'y trouverait rien : un exercice supprimé se dit 404, pas 409.
  it("répond 404 sur un exercice supprimé, même muni de sa dernière version", async () => {
    const doomed = await coach.post("/exercises").send({ title: "À supprimer" });
    expect((await deleteAtLatest(coach, `/exercises/${doomed.body.id}`)).status).toBe(204);

    const write = await coach
      .patch(`/exercises/${doomed.body.id}`)
      .send({ title: "Trop tard", expectedUpdatedAt: doomed.body.updatedAt });

    expect(write.status).toBe(404);
  });
});
