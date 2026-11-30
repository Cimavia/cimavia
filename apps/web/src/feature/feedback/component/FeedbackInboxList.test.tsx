import { type CoachFeedbackSummaryDto, FeedbackInboxSegment } from "@cmv/shared";
import { fireEvent } from "@testing-library/react";
import { describe, expect, it, vi } from "vitest";
import { FeedbackInboxList } from "@/feature/feedback/component/FeedbackInboxList";
import { renderWithProviders } from "../../../../test/render";

const { useSession } = vi.hoisted(() => ({
  useSession: vi.fn(() => ({ data: { user: { id: "coach-1" } } })),
}));
vi.mock("@/shared/lib/auth", () => ({ authClient: { useSession } }));

function feedback(overrides: Partial<CoachFeedbackSummaryDto>): CoachFeedbackSummaryDto {
  return {
    id: "f-1",
    scheduledSessionId: "s-1",
    planId: "p-1",
    athleteId: "a-1",
    athleteName: "Léa Moreau",
    athleteAvatar: { imageUrl: null, color: "sage" },
    sessionTitle: "Voie & projet 7b",
    scheduledDate: "2026-10-16",
    content: "Bien tenu sur les deux premières voies",
    mediaCount: 0,
    coachReadAt: null,
    firstReply: null,
    createdAt: "2026-10-16T19:42:00.000Z",
    updatedAt: "2026-10-16T19:42:00.000Z",
    ...overrides,
  };
}

const UNREAD = feedback({ id: "f-unread", athleteName: "Léa Moreau", coachReadAt: null });
const READ = feedback({
  id: "f-read",
  athleteName: "Thomas Rey",
  athleteId: "a-2",
  coachReadAt: "2026-10-16T20:00:00.000Z",
});

type Inbox = Parameters<typeof FeedbackInboxList>[0]["inbox"];

type ListOptions = {
  segment?: FeedbackInboxSegment;
  search?: string;
  /** Le terme qui a produit la liste ; celui du champ par défaut. */
  searched?: string;
  inbox?: Partial<Inbox>;
  toProcess?: number | null;
  nextPage?: { loading?: boolean; failed?: boolean };
};

/** La colonne rend ce que l'API a servi (#201) : `feedbacks` est la page, pas une liste à filtrer. */
function renderList(feedbacks: CoachFeedbackSummaryDto[] | undefined, options: ListOptions = {}) {
  const onSegment = vi.fn();
  const onSearch = vi.fn();
  const onOpen = vi.fn();
  const refetch = vi.fn();
  const nextPage = {
    sentinelRef: vi.fn(),
    loading: false,
    failed: false,
    retry: vi.fn(),
    ...options.nextPage,
  };
  const result = renderWithProviders(
    <FeedbackInboxList
      inbox={{
        data: feedbacks,
        isPending: false,
        isPlaceholderData: false,
        isError: false,
        hasNextPage: false,
        refetch,
        ...options.inbox,
      }}
      nextPage={nextPage}
      toProcess={options.toProcess === undefined ? 1 : options.toProcess}
      openedId={null}
      segment={options.segment ?? FeedbackInboxSegment.TO_PROCESS}
      onSegment={onSegment}
      search={options.search ?? ""}
      searched={options.searched ?? options.search ?? ""}
      onSearch={onSearch}
      onOpen={onOpen}
    />,
  );
  return { ...result, onSegment, onSearch, onOpen, refetch, nextPage };
}

describe("FeedbackInboxList", () => {
  // Le tri est fait par l'API : un débrief lu mais sans réponse est bien « à traiter » (#202).
  it("rend la page servie telle quelle, sans refiltrer ce qui est lu", () => {
    const { queryByText } = renderList([UNREAD, READ]);

    expect(queryByText("Léa Moreau")).not.toBeNull();
    expect(queryByText("Thomas Rey")).not.toBeNull();
  });

  /**
   * Paginée, la colonne compte des centaines de lignes : la session se lit pour la liste, pas pour
   * chaque ligne — autant de lectures pour une ligne que pour trois.
   */
  it("lit la session une fois pour la liste, quel que soit son nombre de lignes", () => {
    renderList([UNREAD]);
    const forOne = useSession.mock.calls.length;
    useSession.mockClear();

    renderList([UNREAD, READ, feedback({ id: "f-3", athleteName: "Inès Roy" })]);

    expect(useSession.mock.calls).toHaveLength(forOne);
  });

  it("propose « À traiter » en premier, puis « Non lus » et « Tous »", () => {
    const { getByRole, onSegment } = renderList([UNREAD]);
    const segments = getByRole("group", { name: "feedback.inbox.filterLabel" });

    expect([...segments.querySelectorAll("button")].map((option) => option.textContent)).toEqual([
      "feedback.inbox.filter.todo",
      "feedback.inbox.filter.unread",
      "feedback.inbox.filter.all",
    ]);
    expect(getByRole("button", { name: "feedback.inbox.filter.todo" })).toHaveAttribute(
      "aria-pressed",
      "true",
    );
    fireEvent.click(getByRole("button", { name: "feedback.inbox.filter.all" }));
    expect(onSegment).toHaveBeenCalledWith(FeedbackInboxSegment.ALL);
  });

  /**
   * Chaque segment vide dit ce qu'il trie. « Aucun débrief » sur « À traiter » ferait croire au
   * coach qu'il n'a rien reçu, quand il a seulement tout traité.
   */
  it.each([
    [FeedbackInboxSegment.TO_PROCESS, "feedback.inbox.allDone.title"],
    [FeedbackInboxSegment.UNREAD, "feedback.inbox.allRead.title"],
    [FeedbackInboxSegment.ALL, "feedback.inbox.empty.title"],
  ])("dit le vide du segment %s par sa propre phrase", (segment, title) => {
    const { queryByText, queryAllByText } = renderList([], { segment });

    expect(queryByText(title)).not.toBeNull();
    // Une seule phrase de vide à la fois.
    expect(queryAllByText(/\.title$/)).toHaveLength(1);
  });

  // Dire « tout est traité » à quelqu'un qui vient de taper un nom introuvable répondrait à une
  // question qu'il n'a pas posée.
  it("dit le vide d'une recherche plutôt que celui du segment", () => {
    const { queryByText } = renderList([], { search: "zzz" });

    expect(queryByText("feedback.inbox.noMatch.title")).not.toBeNull();
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
  });

  /**
   * La recherche part retardée : pendant que le mot s'achève, la liste est celle du terme d'avant.
   * Effacer un nom introuvable ne dit pas « tout est traité » sur sa liste vide, et taper un nom ne
   * le déclare pas introuvable avant de l'avoir cherché.
   */
  it("dit le vide du terme qui a produit la liste, pas celui du champ", () => {
    const cleared = renderList([], { search: "", searched: "zzz" });
    expect(cleared.queryByText("feedback.inbox.noMatch.title")).not.toBeNull();
    cleared.unmount();

    const typing = renderList([], { search: "léa", searched: "" });
    expect(typing.queryByText("feedback.inbox.allDone.title")).not.toBeNull();
    expect(typing.queryByText("feedback.inbox.noMatch.title")).toBeNull();
  });

  // Une liste vide gardée à l'écran le temps que la suivante arrive ne dit encore rien d'elle.
  it("ne dit aucun vide sur la boîte précédente, gardée le temps que la suivante arrive", () => {
    const { queryByText } = renderList([], { inbox: { isPlaceholderData: true } });

    expect(queryByText("common.loading")).not.toBeNull();
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
  });

  it("dit qu'il charge, sans phrase de vide", () => {
    const { queryByText } = renderList(undefined, { inbox: { isPending: true } });

    expect(queryByText("common.loading")).not.toBeNull();
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
  });

  // « Aucun débrief » sur une panne serait un mensonge : la panne se dit, et se rejoue.
  it("dit la panne quand rien n'est chargé, et relit au réessai", () => {
    const { getByRole, queryByText, refetch } = renderList(undefined, {
      inbox: { isError: true },
    });

    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
    fireEvent.click(getByRole("button", { name: "common.retry" }));
    expect(refetch).toHaveBeenCalled();
  });

  // Un sondage raté ne jette pas la boîte chargée : le suivant rattrape.
  it("garde les débriefs chargés quand un sondage échoue", () => {
    const { queryByText } = renderList([UNREAD], { inbox: { isError: true } });

    expect(queryByText("Léa Moreau")).not.toBeNull();
    expect(queryByText("common.errorTitle")).toBeNull();
  });

  // Compté par l'API sur toute la boîte : la page chargée n'en est qu'une partie.
  it("dit ce qui reste à traiter", () => {
    expect(renderList([UNREAD]).queryByText("feedback.inbox.toProcessCount")).not.toBeNull();
  });

  // « 0 à traiter » sur une panne des comptes serait un mensonge.
  it("ne dit rien du reste à traiter tant que le compte est inconnu", () => {
    const { queryByText } = renderList([UNREAD], { toProcess: null });
    expect(queryByText("feedback.inbox.toProcessCount")).toBeNull();
  });

  // Le repère n'est posé que s'il y a une page à demander : au bout de la boîte, rien ne part.
  it("ne pose le repère de la page suivante que s'il en reste une", () => {
    expect(renderList([UNREAD]).nextPage.sentinelRef).not.toHaveBeenCalled();
  });

  it("dit la page suivante en route, puis son échec, et la relance", () => {
    const { getByRole, getByText, nextPage } = renderList([UNREAD], {
      inbox: { hasNextPage: true },
      nextPage: { failed: true },
    });

    expect(nextPage.sentinelRef).toHaveBeenCalled();
    expect(getByText("feedback.inbox.next.error")).toBeInTheDocument();
    fireEvent.click(getByRole("button", { name: "common.retry" }));
    expect(nextPage.retry).toHaveBeenCalled();
  });

  it("remonte le débrief choisi", () => {
    const { getByText, onOpen } = renderList([UNREAD, READ]);

    fireEvent.click(getByText("Thomas Rey"));
    expect(onOpen).toHaveBeenCalledWith(READ);
  });

  // « Répondu » reste un badge sur la ligne, à côté du segment « À traiter » (#202).
  it("marque d'un badge le débrief déjà répondu", () => {
    const mine = { at: "2026-10-17T08:00:00Z", coachId: "coach-1", coachName: "Moi" };
    const { getByRole } = renderList([
      READ,
      feedback({ id: "f-replied", athleteName: "Inès", firstReply: mine }),
    ]);

    expect(getByRole("button", { name: /Inès/ }).textContent).toContain("feedback.replied");
    expect(getByRole("button", { name: /Thomas Rey/ }).textContent).not.toContain(
      "feedback.replied",
    );
  });

  // C et M suivent le même athlète (#610) : la réponse de l'autre Coach se nomme.
  it("nomme l'autre Coach quand c'est lui qui a répondu", () => {
    const byM = { at: "2026-10-17T08:00:00Z", coachId: "coach-m", coachName: "Marc" };
    const { getByRole } = renderList([
      feedback({ id: "f-m", athleteName: "Inès", firstReply: byM }),
    ]);

    expect(getByRole("button", { name: /Inès/ }).textContent).toContain("feedback.repliedBy");
  });

  // Un débrief fait de médias seulement est un état, pas une ligne vide : « — » et son compte.
  it("aperçoit un débrief sans texte par « — » et son nombre de médias", () => {
    const { getByRole } = renderList([feedback({ content: null, mediaCount: 2 })]);

    const row = getByRole("button", { name: /Léa Moreau/ });
    expect(row.textContent).toContain("—");
    expect(row.textContent).toContain("feedback.mediaCount");
  });

  it("remonte chaque frappe de la recherche", () => {
    const { getByRole, onSearch } = renderList([UNREAD]);

    fireEvent.change(getByRole("searchbox", { name: "feedback.inbox.searchLabel" }), {
      target: { value: "léa" },
    });

    expect(onSearch).toHaveBeenCalledWith("léa");
  });
});
