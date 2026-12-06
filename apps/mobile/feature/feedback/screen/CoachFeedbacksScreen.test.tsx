import { type CoachFeedbackSummaryDto, coachFeedbackKeys, FeedbackInboxSegment } from "@cmv/shared";
import { waitFor } from "@testing-library/react";
import { router } from "expo-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { coachFeedbackApi } from "@/feature/feedback/api";
import { CoachFeedbacksScreen } from "@/feature/feedback/screen/CoachFeedbacksScreen";
import { ApiError } from "@/shared/lib/api";
import { press, pressButton, renderRn } from "@/test/render";

// Seuls les appels sont remplacés : les hooks de la boîte et leurs clés de cache restent les VRAIS.
vi.mock("@/feature/feedback/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/feature/feedback/api")>();
  return {
    ...original,
    coachFeedbackApi: { ...original.coachFeedbackApi, page: vi.fn(), counts: vi.fn() },
  };
});
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => ({ data: { user: { id: "coach-1" } } }) },
}));
// Le bandeau hors-ligne écoute l'état réseau : hors sujet ici.
vi.mock("@/shared/component/OfflineBanner", () => ({ OfflineBanner: () => null }));

const page = vi.mocked(coachFeedbackApi.page);
const counts = vi.mocked(coachFeedbackApi.counts);

/** Une boîte d'une seule page : `nextCursor` nul, rien à descendre. */
const served = (...items: CoachFeedbackSummaryDto[]) => ({ items, nextCursor: null });

const summary = (over: Partial<CoachFeedbackSummaryDto>): CoachFeedbackSummaryDto =>
  ({
    id: "f-1",
    scheduledSessionId: "s-1",
    planId: "p-1",
    athleteId: "a-1",
    athleteName: "Léa Moreau",
    sessionTitle: "Voie & projet 7b",
    scheduledDate: "2026-10-16",
    content: "Bien tenu",
    mediaCount: 0,
    coachReadAt: null,
    firstReply: null,
    updatedAt: "2026-10-16T20:00:00.000Z",
    ...over,
  }) as CoachFeedbackSummaryDto;

/** La pastille d'un segment, par sa clé — `CmvToggleChip` est un bouton radio. */
function chip(container: HTMLElement, labelKey: string): HTMLElement {
  const found = [...container.querySelectorAll('[role="radio"]')].find(
    (element) => element.textContent === labelKey,
  );
  if (found == null) throw new Error(`pastille absente : ${labelKey}`);
  return found as HTMLElement;
}

beforeEach(() => {
  page.mockReset();
  counts.mockReset();
  counts.mockResolvedValue({ toProcess: 1, unread: 1, byAthlete: [] });
});

describe("CoachFeedbacksScreen — les états", () => {
  it("n'annonce aucune absence pendant le chargement", () => {
    page.mockReturnValue(new Promise(() => undefined));
    const { container, queryByText } = renderRn(<CoachFeedbacksScreen />);

    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
  });

  /** Écran testé en panne 500, jamais en 401 : la session expirée a son propre chemin (#439). */
  it("offre de réessayer après une panne, sans se dire vide", async () => {
    page.mockRejectedValueOnce(new ApiError(500, "boom", null));
    const { container, findByText, queryByText } = renderRn(<CoachFeedbacksScreen />);

    await findByText("common.retry");
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();

    page.mockResolvedValue(served(summary({})));
    pressButton(container, "common.retry");
    expect(await findByText("Léa Moreau")).toBeTruthy();
  });

  /**
   * Chaque segment vide dit ce qu'il trie. « Aucun débrief » sur « À traiter » ferait croire au
   * coach qu'il n'a rien reçu, quand il a seulement tout traité (#202).
   */
  it.each([
    ["feedback.inbox.filter.todo", "feedback.inbox.allDone.title"],
    ["feedback.inbox.filter.unread", "feedback.inbox.allRead.title"],
    ["feedback.inbox.filter.all", "feedback.inbox.empty.title"],
  ])("sous %s, dit son vide par sa propre phrase", async (labelKey, title) => {
    page.mockResolvedValue(served());
    const { container, findByText, queryAllByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("feedback.inbox.allDone.title");

    press(chip(container, labelKey));

    expect(await findByText(title)).toBeTruthy();
    expect(queryAllByText(/\.(allDone|allRead|empty)\.title$/)).toHaveLength(1);
  });

  /**
   * `keepPreviousData` garde la liste du segment quitté le temps que l'autre réponde. Vide, elle ne
   * doit pas dire le vide du segment choisi : « Aucun débrief » sous « Tous », pendant la requête,
   * alors qu'il y en a des dizaines.
   */
  it("au changement de segment, attend la réponse plutôt que d'annoncer son vide", async () => {
    page.mockResolvedValue(served());
    const { container, findByText, queryByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("feedback.inbox.allDone.title");
    page.mockReturnValue(new Promise(() => undefined));

    press(chip(container, "feedback.inbox.filter.all"));

    await waitFor(() => expect(container.querySelector('[role="progressbar"]')).not.toBeNull());
    expect(queryByText("feedback.inbox.empty.title")).toBeNull();
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
  });

  it("se rafraîchit quand on tire la liste, comptes compris", async () => {
    page.mockResolvedValue(served());
    const { container, findByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("feedback.inbox.allDone.title");

    press(container.querySelector("[data-refresh]") as HTMLElement);

    await waitFor(() => expect(page).toHaveBeenCalledTimes(2));
    expect(counts).toHaveBeenCalledTimes(2);
  });
});

describe("CoachFeedbacksScreen — les segments (#202)", () => {
  // La file que le coach vient vider : non lu, ou sans réponse d'aucun Coach.
  it("ouvre sur « À traiter », demandé à l'API sans recherche", async () => {
    page.mockResolvedValue(served(summary({})));
    const { container, findByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("Léa Moreau");

    expect(page).toHaveBeenCalledWith({ segment: FeedbackInboxSegment.TO_PROCESS, q: "" }, null);
    expect(chip(container, "feedback.inbox.filter.todo").getAttribute("aria-checked")).toBe("true");
  });

  // Le tri est fait par l'API : la ligne lue, mais sans réponse, reste dans la page servie.
  it("demande la boîte du segment choisi, et la rend telle quelle", async () => {
    page.mockResolvedValue(served(summary({})));
    const { container, findByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("Léa Moreau");
    page.mockResolvedValue(
      served(summary({ id: "f-lu", athleteName: "Déjà lu", coachReadAt: "2026-10-16T21:00:00Z" })),
    );

    press(chip(container, "feedback.inbox.filter.all"));

    expect(await findByText("Déjà lu")).toBeTruthy();
    expect(page).toHaveBeenLastCalledWith({ segment: FeedbackInboxSegment.ALL, q: "" }, null);
    expect(chip(container, "feedback.inbox.filter.all").getAttribute("aria-checked")).toBe("true");
  });

  // Compté par l'API sur toute la boîte : la page chargée n'en est qu'une partie.
  it("dit ce qui reste à traiter", async () => {
    page.mockResolvedValue(served(summary({})));
    const { findByText } = renderRn(<CoachFeedbacksScreen />);

    expect(await findByText("feedback.coach.toProcessCount")).toBeTruthy();
  });

  // « 0 à traiter » sur une panne des comptes serait un mensonge.
  it("ne dit rien du reste à traiter tant que le compte est inconnu", async () => {
    counts.mockRejectedValue(new ApiError(500, "boom", null));
    page.mockResolvedValue(served(summary({})));
    const { findByText, queryByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("Léa Moreau");

    await waitFor(() => expect(counts).toHaveBeenCalled());
    expect(queryByText("feedback.coach.toProcessCount")).toBeNull();
  });
});

describe("CoachFeedbacksScreen — une ligne", () => {
  /**
   * Le détail lit son résumé par l'id (#201) : la ligne le lui pose d'avance, il s'ouvre nommé.
   * Posé PÉRIMÉ : la ligne peut dater, et un résumé frais ne serait pas relu — le détail croirait
   * lu un débrief que l'athlète a complété depuis, et ne le marquerait pas.
   */
  it("mène au détail de la séance débriefée, son résumé d'avance mais à relire", async () => {
    const row = summary({});
    page.mockResolvedValue(served(row));
    const { findByRole, queryClient } = renderRn(<CoachFeedbacksScreen />);
    // `gcTime: 0` jetterait aussitôt une donnée que personne n'observe : on lit l'écriture.
    const write = vi.spyOn(queryClient, "setQueryData");

    // La ligne se nomme de tout ce qu'elle porte : la regex n'en exige que l'athlète.
    press(await findByRole("button", { name: /Léa Moreau/ }));

    expect(write).toHaveBeenCalledWith(coachFeedbackKeys.detail("f-1"), row, { updatedAt: 0 });
    expect(router.push).toHaveBeenCalledWith("/feedbacks/s-1");
  });

  /** Un débrief peut n'être que des médias : on le dit, plutôt qu'une ligne vide. */
  it("dit qu'un débrief sans texte n'a que des médias, et combien", async () => {
    page.mockResolvedValue(served(summary({ content: null, mediaCount: 2 })));
    const { findByText, getByText } = renderRn(<CoachFeedbacksScreen />);

    expect(await findByText("feedback.coach.mediaOnly")).toBeTruthy();
    expect(getByText("feedback.coach.mediaCount")).toBeTruthy();
  });

  it("tait le compte des médias quand il n'y en a pas", async () => {
    page.mockResolvedValue(served(summary({})));
    const { findByText, queryByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("Bien tenu");

    expect(queryByText("feedback.coach.mediaCount")).toBeNull();
  });

  it("ne pose aucun badge « répondu » tant que personne n'a répondu", async () => {
    page.mockResolvedValue(served(summary({})));
    const { findByText, queryByText } = renderRn(<CoachFeedbacksScreen />);
    await findByText("Léa Moreau");

    expect(queryByText("feedback.coach.replied")).toBeNull();
    expect(queryByText("feedback.coach.repliedBy")).toBeNull();
  });

  // Sa propre réponse dit « Répondu », sans nom : on ne nomme que ce qui n'est pas à soi.
  it("marque « répondu » le débrief auquel il a répondu", async () => {
    const mine = { at: "2026-10-17T08:00:00Z", coachId: "coach-1", coachName: "Moi" };
    page.mockResolvedValue(served(summary({ firstReply: mine })));
    const { findByText } = renderRn(<CoachFeedbacksScreen />);

    expect(await findByText("feedback.coach.replied")).toBeTruthy();
  });

  // C et M suivent le même athlète (#610) : la réponse de l'autre Coach se nomme.
  it("nomme l'autre Coach quand c'est lui qui a répondu", async () => {
    const byM = { at: "2026-10-17T08:00:00Z", coachId: "coach-m", coachName: "Marc" };
    page.mockResolvedValue(served(summary({ firstReply: byM })));
    const { findByText } = renderRn(<CoachFeedbacksScreen />);

    expect(await findByText("feedback.coach.repliedBy")).toBeTruthy();
  });

  /** Le coach qui s'entraîne lui-même se reconnaît dans la liste (#14). */
  it("signale son propre débrief", async () => {
    page.mockResolvedValue(served(summary({ athleteId: "coach-1" })));
    const { findByText } = renderRn(<CoachFeedbacksScreen />);

    expect(await findByText("athlete.self")).toBeTruthy();
  });
});
