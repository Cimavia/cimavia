import { ReminderReason, ReminderStatus, shiftIsoDate } from "@cmv/shared";
import request from "supertest";
import { beforeAll, describe, expect, it } from "vitest";
import { startOfProductDay, toDbDate } from "../../src/util/date.util";
import { type Agent, billAndPublish, required } from "../support/actors";
import { baseURL } from "../support/app";
import { grantPlan, type SharedPlanWorld, sharedPlanWorld } from "../support/plan-sharing";
import { remindersOf } from "../support/reminders";
import { patchAtLatest } from "../support/version";

/**
 * Le rappel « le cycle se termine » d'un cycle diffusé qu'on décale (#946) : il suit la NOUVELLE
 * fin, recalé au tick qui suit le décalage — même quand c'est un Coach en Écriture qui décale, dont
 * la transaction ne voit pas les rappels du propriétaire (#607). Comptes `plan-ending-`.
 */
describe("Rappel de fin d'un cycle décalé (#946)", () => {
  let world: SharedPlanWorld;
  const day = (offset: number) =>
    required(shiftIsoDate(world.monday, offset) ?? undefined, `J${offset}`);
  // L'échéance d'un cycle qui finit le jour `end` : sept jours avant, à minuit à Paris.
  const dueFor = (end: number) => startOfProductDay(toDbDate(day(end - 7))).toISOString();

  // Le cron, sans session : le secret fixé par `vitest.config.e2e.ts`.
  const tick = async () => {
    const res = await request(baseURL)
      .post("/internal/reminders/tick")
      .set("x-cimavia-tick-secret", "e2e-tick-secret-not-for-production");
    expect(res.status).toBe(200);
  };
  const endingOf = async (agent: Agent, planId: string) =>
    (await remindersOf(agent)).filter(
      (reminder) => reminder.entityId === planId && reminder.reason === ReminderReason.PLAN_ENDING,
    );
  const centreIds = async (agent: Agent) =>
    ((await agent.get("/me/notifications")).body as { id: string }[]).map((entry) => entry.id);
  const reschedule = async (agent: Agent, planId: string, startDate: string) =>
    expect((await patchAtLatest(agent, `/plans/${planId}`, { startDate })).status).toBe(200);

  beforeAll(async () => {
    world = await sharedPlanWorld("plan-ending");
    /**
     * Les deux cycles de C, reculés tant qu'ils sont brouillons pour que leur rappel soit déjà dû :
     * celui de TI (deux semaines) part à J-14 et finit à J-1 ; celui de TE (une semaine) part à J-7
     * et finit à J-1 aussi. Diffusés aujourd'hui, ils restent dans la fenêtre de génération (#107).
     */
    await reschedule(world.c, world.planTi.id, day(-14));
    await reschedule(world.c, world.planTe.id, day(-7));
    for (const planId of [world.planTi.id, world.planTe.id]) {
      expect((await billAndPublish(world.c, planId)).status).toBe(200);
    }
    await tick();
  });

  // L'identifiant du rappel de TI : il le garde à travers les décalages, recalé EN PLACE.
  let reminderId: string;

  it("le tick date le rappel de C de la fin calculée", async () => {
    const [ending, ...others] = await endingOf(world.c, world.planTi.id);
    expect(others).toEqual([]);
    expect(ending).toMatchObject({ status: ReminderStatus.PENDING, dueAt: dueFor(-1) });
    reminderId = required(ending?.id, "rappel de fin du cycle de TI");
  });

  it("M, en Écriture, reporte le cycle : au tick suivant, le rappel de C suit la nouvelle fin", async () => {
    await grantPlan(world, world.planTi.id, "WRITE");
    await reschedule(world.m, world.planTi.id, day(-7));

    // La transaction de M ne voit pas le rappel de C : il garde l'ancienne fin jusqu'au tick.
    expect(await endingOf(world.c, world.planTi.id)).toEqual([
      expect.objectContaining({ id: reminderId, dueAt: dueFor(-1) }),
    ]);

    await tick();

    // Nouvelle fin à J+6, échéance à J-1 : le même rappel, à sa nouvelle date.
    expect(await endingOf(world.c, world.planTi.id)).toEqual([
      expect.objectContaining({ id: reminderId, status: ReminderStatus.PENDING, dueAt: dueFor(6) }),
    ]);
    expect(await endingOf(world.m, world.planTi.id)).toEqual([]);
    expect(await centreIds(world.c)).toContain(`reminder:${reminderId}`);
  });

  it("reporté plus loin, le rappel attend la nouvelle échéance : il sort du centre", async () => {
    // Fin à J+20, échéance à J+13 : à venir, quel que soit le jour de la semaine.
    await reschedule(world.c, world.planTi.id, day(7));

    await tick();

    expect(await endingOf(world.c, world.planTi.id)).toEqual([
      expect.objectContaining({ id: reminderId, dueAt: dueFor(20), readAt: null }),
    ]);
    expect(await centreIds(world.c)).not.toContain(`reminder:${reminderId}`);
  });

  it("un rappel déjà fait le reste : le report ne repose pas la question", async () => {
    const [ending] = await endingOf(world.c, world.planTe.id);
    const doneId = required(ending?.id, "rappel de fin du cycle de TE");
    const done = await world.c
      .patch(`/reminders/${doneId}/status`)
      .send({ status: ReminderStatus.DONE });
    expect(done.status).toBe(200);

    await reschedule(world.c, world.planTe.id, day(7));
    await tick();

    expect(await endingOf(world.c, world.planTe.id)).toEqual([
      expect.objectContaining({ id: doneId, status: ReminderStatus.DONE, dueAt: dueFor(-1) }),
    ]);
  });
});
