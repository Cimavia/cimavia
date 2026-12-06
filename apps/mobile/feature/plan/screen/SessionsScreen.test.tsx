import type { PlanDto, ScheduledSessionSummaryDto } from "@cmv/shared";
import {
  mondayOfIsoWeek,
  PlanStatus,
  PlanWeekType,
  ScheduledSessionStatus,
  shiftIsoDate,
  todayIsoDate,
} from "@cmv/shared";
import { router } from "expo-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useMyPlans } from "@/feature/plan/hook/useMyPlan";
import { SessionsScreen } from "@/feature/plan/screen/SessionsScreen";
import { press, pressButton, renderRn } from "@/test/render";

vi.mock("@/feature/plan/hook/useMyPlan", () => ({ useMyPlans: vi.fn() }));
// Le bandeau hors-ligne écoute l'état réseau : hors sujet ici, et il n'a rien à dire d'un test.
vi.mock("@/shared/component/OfflineBanner", () => ({ OfflineBanner: () => null }));

const TODAY = todayIsoDate();
const THIS_MONDAY = mondayOfIsoWeek(TODAY) ?? "2026-10-12";
const shift = (days: number) => shiftIsoDate(TODAY, days) ?? TODAY;

const session = (id: string, title: string, scheduledDate: string): ScheduledSessionSummaryDto => ({
  id,
  planId: "p_1",
  planWeekId: "pw_1",
  sourceSessionId: null,
  title,
  notes: null,
  scheduledDate,
  position: 0,
  status: ScheduledSessionStatus.PLANNED,
  exerciseCount: 2,
  blockCount: 0,
  updatedAt: "2026-08-10T00:00:00.000Z",
});

const plan = (id: string, title: string, sessions: ScheduledSessionSummaryDto[]): PlanDto => ({
  id,
  coachId: "coach_1",
  coachName: "Julie Renaud",
  myAccess: null,
  grants: null,
  coachGrants: null,
  athleteId: "ath_1",
  athleteName: "Léa Moreau",
  athleteAvatar: { imageUrl: null, color: "sage" },
  athleteEmail: "lea@example.test",
  title,
  description: null,
  startDate: THIS_MONDAY,
  status: PlanStatus.PUBLISHED,
  publishedAt: "2026-10-01T10:00:00Z",
  followEndedAt: null,
  weekCount: 1,
  sessionCount: sessions.length,
  createdAt: "2026-10-01T10:00:00Z",
  updatedAt: "2026-10-01T10:00:00Z",
  weeks: [
    {
      id: "pw_1",
      weekNumber: 1,
      type: PlanWeekType.TRAINING,
      note: null,
      startDate: THIS_MONDAY,
      endDate: shiftIsoDate(THIS_MONDAY, 6) ?? THIS_MONDAY,
      updatedAt: "2026-10-01T10:00:00Z",
      sessions,
    },
  ],
});

const BLOC = plan("p_bloc", "Cycle Bloc", [
  session("ss_demain", "Force max", shift(1)),
  session("ss_hier", "Mobilité", shift(-1)),
]);
const FALAISE = plan("p_falaise", "Prépa falaise", [session("ss_voie", "Voie longue", shift(2))]);

const refetch = vi.fn();
const mount = (
  data: PlanDto[] | undefined,
  over: { isPending?: boolean; isError?: boolean } = {},
) => {
  vi.mocked(useMyPlans).mockReturnValue({
    data,
    isPending: over.isPending ?? false,
    isError: over.isError ?? false,
    refetch,
  } as unknown as ReturnType<typeof useMyPlans>);

  return renderRn(<SessionsScreen />);
};

beforeEach(() => vi.clearAllMocks());

describe("SessionsScreen", () => {
  it("montre l'erreur quand la requête a échoué sans rien rendre", () => {
    expect(mount(undefined, { isError: true }).queryByText("common.errorTitle")).toBeTruthy();
  });

  // Hors-ligne, le cache sert encore les cycles : l'erreur n'a alors rien à dire.
  it("offre de réessayer après une panne", () => {
    const { container } = mount(undefined, { isError: true });

    pressButton(container, "common.retry");

    expect(refetch).toHaveBeenCalledOnce();
  });

  it("n'annonce aucune absence pendant le chargement", () => {
    const { container, queryByText } = mount(undefined, { isPending: true });

    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(queryByText("plan.sessions.empty")).toBeNull();
  });

  it("se tait sur une erreur dont le cache a quand même servi les cycles", () => {
    const { queryByText, getByText } = mount([BLOC], { isError: true });

    expect(queryByText("common.errorTitle")).toBeNull();
    expect(getByText("Force max")).toBeTruthy();
  });

  it("annonce l'absence de séance quand la période demandée est vide", () => {
    expect(mount([]).getByText("plan.sessions.empty")).toBeTruthy();
  });

  it("ouvre sur les séances à venir, et bascule sur les passées", () => {
    const { getByText, getByRole, queryByText } = mount([BLOC]);
    const selected = (tab: string) =>
      getByRole("tab", { name: `plan.sessions.${tab}` }).getAttribute("aria-selected");

    expect(getByText("Force max")).toBeTruthy();
    expect(queryByText("Mobilité")).toBeNull();
    expect([selected("upcoming"), selected("past")]).toEqual(["true", "false"]);

    press(getByRole("tab", { name: "plan.sessions.past" }));

    expect(getByText("Mobilité")).toBeTruthy();
    expect(queryByText("Force max")).toBeNull();
    // TalkBack annonce l'onglet ouvert, et lui seul (#896).
    expect([selected("upcoming"), selected("past")]).toEqual(["false", "true"]);
  });

  // Le cœur de #172 : la liste agrège les cycles, elle n'en lit plus un seul.
  it("agrège les séances de TOUS les cycles, chacune nommée de son cycle", () => {
    const { getByText } = mount([BLOC, FALAISE]);

    expect(getByText("Force max")).toBeTruthy();
    expect(getByText("Voie longue")).toBeTruthy();
    expect(getByText("Cycle Bloc")).toBeTruthy();
    expect(getByText("Prépa falaise")).toBeTruthy();
  });

  /** Passées : la plus récente d'abord — c'est celle que l'athlète vient débriefer. */
  it("range les séances passées de la plus récente à la plus ancienne", () => {
    const passe = plan("p_passe", "Cycle Bloc", [
      session("ss_avant", "Il y a trois jours", shift(-3)),
      session("ss_hier", "Hier", shift(-1)),
    ]);
    const { getByRole, container } = mount([passe]);

    press(getByRole("tab", { name: "plan.sessions.past" }));

    const text = container.textContent ?? "";
    expect(text.indexOf("Hier")).toBeLessThan(text.indexOf("Il y a trois jours"));
  });

  it("ouvre le détail de la séance tapée", () => {
    const { getByRole } = mount([BLOC]);

    // La carte se nomme de tout ce qu'elle porte : la regex n'en exige que le titre.
    press(getByRole("button", { name: /Force max/ }));

    expect(router.push).toHaveBeenCalledWith("/session/ss_demain");
  });

  it("tait le nom du cycle quand l'athlète n'en suit qu'un", () => {
    expect(mount([BLOC]).queryByText("Cycle Bloc")).toBeNull();
  });

  /**
   * La séance à venir d'un suivi terminé (#911) reste dans la liste — elle se relit —, mais
   * marquée : sans quoi l'athlète l'ouvrirait pour la débriefer.
   */
  it("marque « Suivi terminé » les séances d'un cycle d'archive, et elles seules", () => {
    const ended = { ...BLOC, followEndedAt: "2026-11-20T10:00:00.000Z" };
    const { getAllByText, getByText } = mount([ended, FALAISE]);

    expect(getByText("Force max")).toBeTruthy();
    expect(getAllByText("follow.ended")).toHaveLength(1);
  });
});
