import { describe, expect, it } from "vitest";
import { ReminderEntityType, ReminderStatus } from "../dto/reminder.schema";
import type { ApiClient } from "./client";
import {
  createReminderApi,
  REMINDER_MUTATION_KEY,
  reminderKeys,
  reminderMutationFilters,
  reminderQueries,
} from "./reminder.api";

// Client factice : on n'exerce pas le réseau ici (c'est le rôle des e2e), mais le CONTRAT —
// quel verbe sur quel chemin, avec quel corps. C'est ce qui casse en silence quand une route bouge.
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

describe("createReminderApi", () => {
  // Deux routes depuis #106 : seul l'historique est paginé.
  it("lit les rappels à traiter sur leur propre route", async () => {
    const { api, calls } = spyClient();
    await createReminderApi(api).pending();

    expect(calls).toEqual([{ method: "GET", path: "/reminders/pending", body: undefined }]);
  });

  it("lit la première page de l'historique sans curseur, la suivante avec", async () => {
    const { api, calls } = spyClient();
    const reminders = createReminderApi(api);
    await reminders.history(null);
    await reminders.history("abc_-1");

    expect(calls.map((call) => call.path)).toEqual([
      "/reminders/handled",
      "/reminders/handled?before=abc_-1",
    ]);
  });

  // Route SÉPARÉE des segments, pour la même raison que `unread-count` côté notifications : une
  // tuile veut un chiffre, pas 200 lignes.
  it("lit le résumé sur sa propre route", async () => {
    const { api, calls } = spyClient();
    await createReminderApi(api).summary();

    expect(calls).toEqual([{ method: "GET", path: "/reminders/summary", body: undefined }]);
  });

  it("crée un rappel en transmettant la cible, l'échéance et la note", async () => {
    const { api, calls } = spyClient();
    const input = {
      entityType: ReminderEntityType.PLAN,
      entityId: "pln_1",
      dueAt: "2026-08-15T07:00:00.000Z",
      note: "Relancer le renouvellement",
    };
    await createReminderApi(api).create(input);

    expect(calls).toEqual([{ method: "POST", path: "/reminders", body: input }]);
  });

  // Route dédiée au statut (`/status`), et non un PATCH sur la ressource : un rappel ne s'édite pas
  // en première passe, seul son statut bouge.
  it("marque un rappel par PATCH sur sa route de statut", async () => {
    const { api, calls } = spyClient();
    await createReminderApi(api).updateStatus("rmd_1", { status: ReminderStatus.DONE });

    expect(calls).toEqual([
      { method: "PATCH", path: "/reminders/rmd_1/status", body: { status: "DONE" } },
    ]);
  });

  // Le toggle est réversible : la même route sert à rouvrir. Sans ça, l'UI aurait besoin d'un
  // endpoint de plus pour corriger un clic.
  it("rouvre un rappel par la même route", async () => {
    const { api, calls } = spyClient();
    await createReminderApi(api).updateStatus("rmd_1", { status: ReminderStatus.PENDING });

    expect(calls[0]?.body).toEqual({ status: "PENDING" });
  });

  /**
   * Le report vise la RESSOURCE (`/reminders/:id`), là où le statut a sa sous-route
   * (`/reminders/:id/status`). Ce test existe pour figer cette frontière : c'est exactement le genre
   * de chemin qu'on « simplifie » un jour en fondant les deux, ce qui obligerait un simple report à
   * transmettre un statut qu'il ne change pas.
   */
  it("repousse un rappel par PATCH sur la ressource, pas sur sa route de statut", async () => {
    const { api, calls } = spyClient();
    await createReminderApi(api).update("rmd_1", { dueAt: "2026-09-01T07:00:00.000Z" });

    expect(calls).toEqual([
      {
        method: "PATCH",
        path: "/reminders/rmd_1",
        body: { dueAt: "2026-09-01T07:00:00.000Z" },
      },
    ]);
  });

  // Le corps est transmis TEL QUEL : l'API distingue « champ absent » (inchangé) de « champ
  // fourni ». Ajouter ici une note vide ou un `undefined` explicite effacerait cette distinction.
  it("transmet la note seule sans inventer d'échéance", async () => {
    const { api, calls } = spyClient();
    await createReminderApi(api).update("rmd_1", { note: "Relancer plutôt en septembre" });

    expect(calls[0]?.body).toEqual({ note: "Relancer plutôt en septembre" });
  });
});

describe("reminderKeys", () => {
  // Les deux segments sous la racine (#106) : marquer un rappel fait le sort de l'un et le pose en
  // tête de l'autre, et les mutations n'invalident que `all` — elle doit périmer les deux.
  it("range les deux segments sous la racine, chacun sous sa clé", () => {
    expect(reminderKeys.pending()[0]).toBe(reminderKeys.all[0]);
    expect(reminderKeys.history()[0]).toBe(reminderKeys.all[0]);
    expect(reminderKeys.pending()).not.toEqual(reminderKeys.history());
  });

  /**
   * Le résumé partage la racine des segments, DÉLIBÉRÉMENT : marquer un rappel fait doit périmer le
   * compteur de la tuile en même temps que les listes. `useReminderMutation` invalidant déjà `all`,
   * c'est cette racine commune qui évite une invalidation supplémentaire à ne pas oublier.
   */
  it("range le résumé sous la même racine que les segments", () => {
    expect(reminderKeys.summary()[0]).toBe(reminderKeys.all[0]);
    expect(reminderKeys.summary()).not.toEqual(reminderKeys.pending());
    expect(reminderKeys.summary()).not.toEqual(reminderKeys.history());
  });

  // Racine distincte de celle des notifications : invalider les rappels ne doit pas vider le centre
  // de notifications, et réciproquement.
  it("ne partage pas sa racine avec une autre feature", () => {
    expect(reminderKeys.all[0]).toBe("reminders");
  });
});

describe("reminderQueries", () => {
  // Les lectures portent les clés des segments : c'est sous elles que les mutations les périment.
  it("range chaque lecture sous sa clé", () => {
    const queries = reminderQueries(createReminderApi(spyClient().api));

    expect(queries.pending.queryKey).toEqual(reminderKeys.pending());
    expect(queries.history.queryKey).toEqual(reminderKeys.history());
    expect(queries.summary.queryKey).toEqual(reminderKeys.summary());
  });

  it("lit chaque segment et le résumé sur leur route, l'historique depuis sa première page", async () => {
    const { api, calls } = spyClient();
    const queries = reminderQueries(createReminderApi(api));

    await queries.pending.queryFn();
    await queries.history.queryFn({ pageParam: queries.history.initialPageParam });
    await queries.summary.queryFn();

    expect(calls.map((call) => call.path)).toEqual([
      "/reminders/pending",
      "/reminders/handled",
      "/reminders/summary",
    ]);
  });
});

describe("reminderMutationFilters", () => {
  const matches = (variables: unknown) =>
    reminderMutationFilters("r_1").predicate({ state: { variables } });

  // Le statut et le report portent l'id du rappel : l'un ferme l'autre (#136).
  it("compte une mutation de statut ou de report sur ce rappel", () => {
    expect(matches({ id: "r_1", status: ReminderStatus.DONE })).toBe(true);
    expect(matches({ id: "r_1", input: { dueAt: "2026-12-02T08:00:00.000Z" } })).toBe(true);
  });

  it("ignore celles d'un autre rappel, et une création, qui n'a pas d'id", () => {
    expect(matches({ id: "r_2", status: ReminderStatus.DONE })).toBe(false);
    expect(matches({ entityType: ReminderEntityType.INVOICE, entityId: "inv_1" })).toBe(false);
    expect(matches(undefined)).toBe(false);
    expect(matches(null)).toBe(false);
  });

  it("ne cherche que sous la clé des mutations de rappel", () => {
    expect(reminderMutationFilters("r_1").mutationKey).toBe(REMINDER_MUTATION_KEY);
  });
});
