import type { ReminderDto, ReminderHistoryPageDto } from "@cmv/shared";
import { expect } from "vitest";
import type { Agent } from "./actors";

/**
 * Tous les rappels d'un coach, comme les deux segments de « Mes rappels » les servent depuis #106 :
 * ceux à traiter, puis l'historique descendu page par page. Pour les blocs qui cherchent UN rappel
 * sans se soucier de son segment — un rappel traité ou rouvert en change.
 */
export async function remindersOf(agent: Agent): Promise<ReminderDto[]> {
  const pending = await agent.get("/reminders/pending");
  expect(pending.status).toBe(200);

  const handled: ReminderDto[] = [];
  let before: string | null = null;
  do {
    const cursor: string = before == null ? "" : `&before=${before}`;
    const page = await agent.get(`/reminders/handled?limit=100${cursor}`);
    expect(page.status).toBe(200);
    const body = page.body as ReminderHistoryPageDto;
    // Un curseur qui ne recule pas bouclerait jusqu'au délai du test : l'échec se dit ici.
    if (body.nextCursor != null) expect(body.nextCursor).not.toBe(before);
    handled.push(...body.items);
    before = body.nextCursor;
  } while (before != null);

  return [...(pending.body as ReminderDto[]), ...handled];
}
