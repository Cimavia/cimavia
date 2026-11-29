import { describe, expect, it } from "vitest";
import { myFeedbackKeys } from "./athlete-feedback.api";
import type { ApiClient } from "./client";
import { coachFeedbackKeys, createCoachFeedbackApi } from "./coach-feedback.api";

// Client factice : on n'exerce pas le réseau ici (c'est le rôle des e2e), mais le CONTRAT —
// quel verbe sur quel chemin. C'est ce qui casse en silence quand une route bouge côté API.
function spyClient() {
  const calls: { method: string; path: string; body?: unknown }[] = [];
  const record =
    (method: string) =>
    <T>(path: string, body?: unknown) => {
      calls.push({ method, path, body });
      return Promise.resolve(undefined as T);
    };
  const api: ApiClient = {
    get: record("GET"),
    post: record("POST"),
    patch: record("PATCH"),
    put: record("PUT"),
    delete: record("DELETE"),
  };
  return { api, calls };
}

describe("createCoachFeedbackApi", () => {
  /**
   * Les routes du COACH ne sont pas sous `/me` : c'est `CoachFeedbackController`
   * (`@Roles([COACH])`), pas `SessionFeedbackController` (`@Roles([ATHLETE])`). Même entité, deux
   * surfaces — s'y tromper donne un 403, pas une liste vide.
   */
  it("lit les débriefs reçus hors de la surface /me", async () => {
    const { api, calls } = spyClient();
    const feedbacks = createCoachFeedbackApi(api);

    await feedbacks.list();
    await feedbacks.getBySession("ss_1");

    expect(calls).toEqual([
      { method: "GET", path: "/feedbacks", body: undefined },
      { method: "GET", path: "/scheduled-sessions/ss_1/feedback", body: undefined },
    ]);
  });

  /**
   * La boîte est filtrée par l'API (#201) : le segment part TOUJOURS — l'API, sans lui, servirait
   * « Tous » —, la recherche seulement si elle dit quelque chose, encodée, et le curseur à la suite.
   */
  it("demande une page de la boîte avec son segment, sa recherche et son curseur", async () => {
    const { api, calls } = spyClient();
    const feedbacks = createCoachFeedbackApi(api);

    await feedbacks.page({ segment: "todo", q: "  " }, null);
    await feedbacks.page({ segment: "unread", q: " Léa M " }, "abc_-1");
    await feedbacks.get("fb_1");
    await feedbacks.counts();

    expect(calls.map((call) => call.path)).toEqual([
      "/feedbacks?segment=todo",
      "/feedbacks?segment=unread&q=L%C3%A9a%20M&before=abc_-1",
      "/feedbacks/fb_1",
      "/feedbacks/counts",
    ]);
  });

  /**
   * Le marquage est une ROUTE, pas un effet de bord de la lecture : `coachReadAt` repasse à `null`
   * quand l'athlète complète son débrief, donc « lu » doit vouloir dire lu — un rendu ne suffit pas
   * à le décider.
   */
  it("marque lu par POST sur l'id du débrief", async () => {
    const { api, calls } = spyClient();
    await createCoachFeedbackApi(api).markRead("fb_1");

    expect(calls).toEqual([{ method: "POST", path: "/feedbacks/fb_1/read", body: undefined }]);
  });
});

describe("coachFeedbackKeys", () => {
  // Une boîte par segment et par terme, coupé comme l'API le coupe ; toutes sous la racine, que
  // le marquage et la réponse invalident d'un geste.
  it("range la boîte par segment et par recherche coupée, sous la racine", () => {
    expect(coachFeedbackKeys.inbox({ segment: "todo", q: " léa " })).toEqual([
      "feedbacks",
      "inbox",
      "todo",
      "léa",
    ]);
    expect(coachFeedbackKeys.inbox({ segment: "todo", q: "" })).not.toEqual(
      coachFeedbackKeys.inbox({ segment: "all", q: "" }),
    );
    for (const key of [
      coachFeedbackKeys.inbox({ segment: "all", q: "" }),
      coachFeedbackKeys.detail("fb_1"),
      coachFeedbackKeys.counts(),
    ]) {
      expect(key[0]).toBe(coachFeedbackKeys.all[0]);
    }
  });

  // Les deux surfaces de la même entité ne doivent pas partager de racine : un singulier contre un
  // pluriel casserait en silence dès qu'un compte porte les deux capacités (#7).
  it("n'emprunte pas la racine de la surface athlète", () => {
    expect(coachFeedbackKeys.all[0]).not.toBe(myFeedbackKeys.all[0]);
  });

  it("préfixe ses entrées par sa propre racine", () => {
    expect(coachFeedbackKeys.list()[0]).toBe(coachFeedbackKeys.all[0]);
    expect(coachFeedbackKeys.bySession("ss_1")[0]).toBe(coachFeedbackKeys.all[0]);
    expect(coachFeedbackKeys.bySession("ss_1")).not.toEqual(coachFeedbackKeys.bySession("ss_2"));
  });
});
