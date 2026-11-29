import type { CoachFeedbackSummaryDto, SessionFeedbackDto } from "@cmv/shared";
import { CoachAthleteStatus, coachFeedbackKeys } from "@cmv/shared";
import { fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  useFeedback,
  useFeedbackCounts,
  useFeedbackInbox,
  useMarkFeedbackRead,
  useSessionFeedback,
} from "@/feature/feedback/hook/useFeedbacks";
import { FeedbacksScreen } from "@/feature/feedback/screen/FeedbacksScreen";
import { ApiError } from "@/shared/lib/api";
import { playToTheEnd, stubPlayback } from "../../../../test/media";
import { renderInRoute } from "../../../../test/render";

/**
 * Les hooks de données sont remplacés : leur transport a ses propres tests. Ce qui s'éprouve ICI
 * est ce que la boîte de réception DÉCIDE — quel état elle montre, ce qu'elle ouvre, et quand elle
 * marque lu.
 */
vi.mock("@/feature/feedback/hook/useFeedbacks", () => ({
  useFeedback: vi.fn(),
  useFeedbackCounts: vi.fn(),
  useFeedbackInbox: vi.fn(),
  useMarkFeedbackRead: vi.fn(),
  useSessionFeedback: vi.fn(),
}));
const { athleteLinks, conversationWith, freshMediaUrl, reply } = vi.hoisted(() => ({
  // Les liens du Coach (#910) : un suivi terminé ferme la réponse. Aucun par défaut.
  athleteLinks: { current: [] as unknown[] | undefined, isError: false },
  reply: { onSent: (): unknown => undefined },
  conversationWith: vi.fn((_athleteId: string | null) => ({ data: { id: "c-1" }, isError: false })),
  freshMediaUrl: vi.fn(async (_mediaId: string) => null),
}));
vi.mock("@/feature/message/hook/useMessages", () => ({ useConversationWith: conversationWith }));
// La re-signature a ses propres tests : ici, on vérifie QUEL média le volet fait re-signer.
vi.mock("@/shared/hook/useFreshMediaUrl", () => ({ useFreshMediaUrl: () => freshMediaUrl }));
// `onSent` est retenu : c'est par lui que le volet dit à la boîte qu'une réponse est partie.
vi.mock("@/feature/feedback/hook/useFeedbackReply", () => ({
  useFeedbackReply: (options: { onSent: () => unknown }) => {
    reply.onSent = options.onSent;
    return {
      ready: true,
      hasThreadError: false,
      sendText: vi.fn().mockResolvedValue(undefined),
      sending: false,
      sendFiles: vi.fn(),
      sendAudio: vi.fn(),
      mediaBusy: false,
      progress: 0,
      step: null,
    };
  },
}));
vi.mock("@/shared/lib/auth", () => ({
  authClient: {
    useSession: () => ({ data: { user: { id: "coach-1", name: "Cédric" } } }),
    signOut: vi.fn(),
  },
}));
vi.mock("@/feature/athlete/hook/useAthletes", () => ({
  useAthletes: () => ({ data: athleteLinks.current, isError: athleteLinks.isError }),
  useAthleteSheet: () => ({ data: null, isPending: false }),
  useSaveAthleteSheet: () => ({ mutate: vi.fn(), isPending: false }),
}));
vi.mock("@/feature/shell", async () => ({
  AppShell: (await import("../../../../test/app-shell")).StubAppShell,
}));

const markRead = vi.fn();

function summary(overrides: Partial<CoachFeedbackSummaryDto>): CoachFeedbackSummaryDto {
  return {
    id: "f-1",
    scheduledSessionId: "s-1",
    planId: "p-1",
    athleteId: "a-1",
    athleteName: "Léa Moreau",
    sessionTitle: "Voie & projet 7b",
    scheduledDate: "2026-10-16",
    content: "Bien tenu sur les deux premières voies",
    mediaCount: 0,
    coachReadAt: null,
    firstReply: null,
    createdAt: "2026-10-16T19:42:00.000Z",
    updatedAt: "2026-10-16T19:42:00.000Z",
    ...overrides,
  } as CoachFeedbackSummaryDto;
}

const UNREAD = summary({});
const READ = summary({
  id: "f-2",
  scheduledSessionId: "s-2",
  athleteId: "a-2",
  athleteName: "Thomas Rey",
  coachReadAt: "2026-10-16T20:00:00.000Z",
});

/** La page servie par l'API (#201) : ce que la boîte affiche, sans rien refiltrer. */
function mockList(state: Record<string, unknown>): void {
  vi.mocked(useFeedbackInbox).mockReturnValue({
    data: [UNREAD, READ],
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    hasNextPage: false,
    isFetching: false,
    isFetchingNextPage: false,
    fetchNextPage: vi.fn(),
    ...state,
  } as unknown as ReturnType<typeof useFeedbackInbox>);
}

/**
 * Le débrief lu par son id (#201) : celui que l'API rendrait. `byId` simule sa réponse — absente,
 * l'écran se contente de la ligne de la boîte. `detailFails` la met en panne.
 */
const byId: Record<string, CoachFeedbackSummaryDto> = {};
const detailRefetch = vi.fn();
const detailState: { fails: boolean; error?: unknown } = { fails: false };

// Le détail d'une séance : rien ne part pour `null`, comme le vrai hook.
const SESSION_DETAIL = {
  data: { id: "f-1", media: [], trackedBlocks: [], messages: [] } as unknown as SessionFeedbackDto,
  isPending: false,
};

function open(feedbackId?: string) {
  return renderInRoute(<FeedbacksScreen />, {
    path: "/feedbacks",
    links: ["/", "/messages", "/library", "/plans", "/invoices", "/reminders", "/account"],
    ...(feedbackId == null ? {} : { search: { feedback: feedbackId } }),
  });
}

beforeEach(() => {
  vi.clearAllMocks();
  athleteLinks.current = [];
  athleteLinks.isError = false;
  mockList({});
  vi.mocked(useMarkFeedbackRead).mockReturnValue({ mutate: markRead } as unknown as ReturnType<
    typeof useMarkFeedbackRead
  >);
  for (const id of Object.keys(byId)) delete byId[id];
  detailState.fails = false;
  detailState.error = undefined;
  vi.mocked(useFeedback).mockImplementation(
    (id) =>
      ({
        data: id == null || detailState.fails ? undefined : byId[id],
        isError: id != null && detailState.fails,
        error: id != null && detailState.fails ? (detailState.error ?? new Error("boom")) : null,
        refetch: detailRefetch,
      }) as unknown as ReturnType<typeof useFeedback>,
  );
  vi.mocked(useFeedbackCounts).mockReturnValue({
    data: { toProcess: 4, unread: 1, byAthlete: [] },
  } as unknown as ReturnType<typeof useFeedbackCounts>);
  vi.mocked(useSessionFeedback).mockImplementation(
    (sessionId) =>
      (sessionId == null ? { data: undefined } : SESSION_DETAIL) as unknown as ReturnType<
        typeof useSessionFeedback
      >,
  );
});

describe("FeedbacksScreen", () => {
  it("liste les débriefs reçus", async () => {
    const { queryByText } = await open();

    expect(queryByText("Léa Moreau")).not.toBeNull();
    expect(queryByText("Thomas Rey")).not.toBeNull();
  });

  // « Aucun débrief » sur une panne réseau serait un mensonge.
  it("dit la panne plutôt que le vide", async () => {
    mockList({ data: undefined, isError: true });
    const { queryByText } = await open();

    expect(queryByText("common.errorTitle")).not.toBeNull();
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
  });

  /**
   * « À traiter » d'abord (#202) : c'est la file que le coach vient vider. Vide, elle dit qu'il a
   * tout traité — pas qu'il n'a rien reçu.
   */
  it("ouvre sur « À traiter », et dit « tout est traité » quand la file est vide", async () => {
    mockList({ data: [] });
    const { queryByText } = await open();

    expect(useFeedbackInbox).toHaveBeenLastCalledWith({ segment: "todo", q: "" });
    expect(queryByText("feedback.inbox.allDone.title")).not.toBeNull();
    expect(queryByText("feedback.inbox.empty.title")).toBeNull();
  });

  it("demande à l'API le segment choisi", async () => {
    const { user, getByRole } = await open();

    await user.click(getByRole("button", { name: "feedback.inbox.filter.all" }));

    expect(useFeedbackInbox).toHaveBeenLastCalledWith({ segment: "all", q: "" });
  });

  // Une requête par mot tapé, pas par touche : la recherche part une fois la frappe arrêtée.
  it("envoie la recherche à l'API une fois la frappe arrêtée", async () => {
    const { user, getByRole } = await open();

    await user.type(getByRole("searchbox", { name: "feedback.inbox.searchLabel" }), "léa");

    expect(useFeedbackInbox).not.toHaveBeenCalledWith({ segment: "todo", q: "lé" });
    await waitFor(() =>
      expect(useFeedbackInbox).toHaveBeenLastCalledWith({ segment: "todo", q: "léa" }),
    );
  });

  // Le compteur suit « À traiter » (#202), compté par l'API sur toute la boîte.
  it("dit ce qui reste à traiter, compté par l'API", async () => {
    const { queryByText } = await open();

    expect(queryByText("feedback.inbox.toProcessCount")).not.toBeNull();
  });

  // Tant qu'aucun débrief n'est ouvert, le volet invite à en choisir un — il ne montre pas un
  // débrief au hasard.
  it("n'ouvre aucun débrief sans instruction", async () => {
    const { queryByText } = await open();

    expect(queryByText("feedback.inbox.pick")).not.toBeNull();
    expect(markRead).not.toHaveBeenCalled();
  });

  /**
   * L'ouverture peut venir d'un clic OU de l'url (tableau de suivi, puce « à propos de… ») : le
   * marquage vit donc dans un effet, seul chemin commun aux deux.
   */
  it("ouvre le débrief porté par l'url et le marque lu", async () => {
    const { queryByText } = await open("f-1");

    expect(queryByText("feedback.inbox.pick")).toBeNull();
    expect(markRead).toHaveBeenCalledWith("f-1");
  });

  /**
   * La boîte est paginée, et triée par segment : le débrief qu'un lien désigne n'y est pas
   * forcément. Il s'ouvre quand même, lu par son id (#201).
   */
  it("ouvre par son id un débrief absent de la page chargée", async () => {
    byId["f-9"] = summary({ id: "f-9", athleteName: "Inès Laval" });
    const { getByRole } = await open("f-9");

    expect(useFeedback).toHaveBeenLastCalledWith("f-9");
    expect(getByRole("heading", { name: "Inès Laval" })).toBeInTheDocument();
    expect(markRead).toHaveBeenCalledWith("f-9");
  });

  /**
   * La boîte est sondée, la lecture par l'id non : l'athlète qui complète le débrief ouvert le
   * remet non lu dans la boîte, et le volet doit le montrer — puis le remarquer lu.
   */
  it("montre la ligne de la boîte quand l'athlète a écrit depuis la lecture par l'id", async () => {
    byId["f-1"] = { ...UNREAD, content: "Ancien texte", coachReadAt: "2026-10-16T20:00:00.000Z" };
    mockList({
      data: [{ ...UNREAD, content: "Complété", updatedAt: "2026-10-17T08:00:00.000Z" }, READ],
    });
    const { getAllByText, queryByText } = await open("f-1");

    expect(getAllByText("Complété").length).toBeGreaterThan(0);
    expect(queryByText("Ancien texte")).toBeNull();
    expect(markRead).toHaveBeenCalledWith("f-1");
  });

  // La lecture par l'id en panne ne vide pas le volet d'un débrief que la liste montre.
  it("garde ouvert le débrief de la boîte quand sa lecture par l'id échoue", async () => {
    detailState.fails = true;
    const { queryByText } = await open("f-1");

    expect(queryByText("feedback.inbox.pick")).toBeNull();
    expect(queryByText("common.errorTitle")).toBeNull();
  });

  // Rien pour le remplacer : la panne se dit, et se rejoue, plutôt que « choisis un débrief ».
  it("dit la panne d'un lien vers un débrief absent de la boîte, et relit au réessai", async () => {
    detailState.fails = true;
    const { getByRole, queryByText } = await open("f-9");

    expect(queryByText("feedback.inbox.pick")).toBeNull();
    fireEvent.click(getByRole("button", { name: "common.retry" }));
    expect(detailRefetch).toHaveBeenCalled();
  });

  // Supprimé, ou plus lisible (lien rompu) : réessayer redonnerait le même 404.
  it("dit qu'un débrief introuvable n'est plus disponible, sans offrir de réessayer", async () => {
    detailState.fails = true;
    detailState.error = new ApiError(404, "absent", null);
    const { getByText, queryByRole, queryByText } = await open("f-9");

    expect(getByText("feedback.inbox.gone.title")).toBeTruthy();
    expect(queryByText("feedback.inbox.pick")).toBeNull();
    expect(queryByRole("button", { name: "common.retry" })).toBeNull();
  });

  /**
   * Par la séance, l'id du débrief vient de son détail : si CETTE lecture tombe, le lien ne mène
   * pas à « choisis un débrief » — la panne se dit, et relit la séance.
   */
  it("dit la panne d'un lien de séance, et relit la séance au réessai", async () => {
    const sessionRefetch = vi.fn();
    vi.mocked(useSessionFeedback).mockImplementation(
      (sessionId) =>
        (sessionId == null
          ? { data: undefined }
          : {
              data: undefined,
              isError: true,
              error: new ApiError(500, "boom", null),
              refetch: sessionRefetch,
            }) as unknown as ReturnType<typeof useSessionFeedback>,
    );
    const { getByRole, queryByText } = await renderInRoute(<FeedbacksScreen />, {
      path: "/feedbacks",
      links: ["/", "/messages", "/library", "/plans", "/invoices", "/reminders", "/account"],
      search: { session: "s-1" },
    });

    expect(queryByText("feedback.inbox.pick")).toBeNull();
    fireEvent.click(getByRole("button", { name: "common.retry" }));
    expect(sessionRefetch).toHaveBeenCalled();
  });

  // La puce « à propos de… » désigne la séance : son détail donne l'id du débrief.
  it("ouvre le débrief d'une séance par l'id que son détail donne", async () => {
    await renderInRoute(<FeedbacksScreen />, {
      path: "/feedbacks",
      links: ["/", "/messages", "/library", "/plans", "/invoices", "/reminders", "/account"],
      search: { session: "s-1" },
    });

    expect(useSessionFeedback).toHaveBeenCalledWith("s-1");
    expect(useFeedback).toHaveBeenLastCalledWith("f-1");
  });

  // Sans lien, aucune séance n'est demandée : un `null` qui partirait ouvrirait un débrief au hasard.
  it("ne résout aucune séance sans lien", async () => {
    await open();

    expect(useSessionFeedback).not.toHaveBeenCalledWith(expect.any(String));
    expect(useFeedback).toHaveBeenLastCalledWith(null);
  });

  it("ne remarque pas lu un débrief déjà lu", async () => {
    const { queryByText } = await open("f-2");

    expect(queryByText("feedback.inbox.pick")).toBeNull();
    expect(markRead).not.toHaveBeenCalled();
  });

  // La fiche s'ouvre PAR-DESSUS la boîte : envoyer le coach au tableau de bord lui ferait perdre
  // son tri en cours — sa recherche, son segment, le débrief ouvert.
  it("ouvre la fiche de l'athlète sans quitter la boîte", async () => {
    const { getByText, queryByText } = await open("f-1");

    fireEvent.click(getByText("feedback.detail.openSheet"));

    // La fiche s'affirme sur SA description, et non sur le nom : celui-ci est déjà dans la ligne
    // de la liste, qui reste visible derrière — c'est précisément ce qu'on vérifie.
    expect(queryByText("athlete.sheet.description")).not.toBeNull();
    expect(queryByText("feedback.inbox.pick")).toBeNull();
  });

  /**
   * Le branchement média du volet est EXHAUSTIF, et pas « audio d'un côté, tout le reste en
   * image » : c'est ce genre de raccourci qui rendait une vidéo par une balise image (#151).
   */
  it("rend chaque type de média du débrief avec son lecteur", async () => {
    vi.mocked(useSessionFeedback).mockReturnValue({
      data: {
        media: [
          { id: "md-1", type: "IMAGE", url: "https://x/1", fileName: "voie.jpg" },
          { id: "md-2", type: "AUDIO", url: "https://x/2", fileName: "note.m4a" },
          { id: "md-3", type: "VIDEO", url: "https://x/3", fileName: "essai.mp4" },
        ],
        trackedBlocks: [],
        messages: [],
      } as unknown as SessionFeedbackDto,
      isPending: false,
    } as unknown as ReturnType<typeof useSessionFeedback>);

    const { container } = await open("f-1");

    expect(container.querySelector("img")).not.toBeNull();
    expect(container.querySelector("audio")).not.toBeNull();
    expect(container.querySelector("video")).not.toBeNull();
  });

  it("fait re-signer le média dont la lecture échoue, et lui seul", async () => {
    vi.mocked(useSessionFeedback).mockReturnValue({
      data: {
        media: [
          { id: "md-2", type: "AUDIO", url: "https://x/2", fileName: "note.m4a" },
          { id: "md-3", type: "VIDEO", url: "https://x/3", fileName: "essai.mp4" },
        ],
        trackedBlocks: [],
        messages: [],
      } as unknown as SessionFeedbackDto,
      isPending: false,
    } as unknown as ReturnType<typeof useSessionFeedback>);
    const { container } = await open("f-1");

    fireEvent.error(container.querySelector("audio") as HTMLAudioElement);
    fireEvent.error(container.querySelector("video") as HTMLVideoElement);

    await waitFor(() => expect(freshMediaUrl.mock.calls).toEqual([["md-2"], ["md-3"]]));
  });

  // Les notes du débrief s'enchaînent entre elles, la vidéo sautée, et jamais vers ses réponses.
  it("enchaîne les notes du débrief sans passer à ses réponses", async () => {
    vi.mocked(useSessionFeedback).mockReturnValue({
      data: {
        media: [
          { id: "md-1", type: "AUDIO", url: "https://x/1", fileName: "note.m4a" },
          { id: "md-2", type: "VIDEO", url: "https://x/2", fileName: "essai.mp4" },
          { id: "md-3", type: "AUDIO", url: "https://x/3", fileName: "suite.m4a" },
        ],
        trackedBlocks: [],
        messages: [
          {
            id: "m-1",
            senderId: "coach-1",
            type: "AUDIO",
            content: null,
            media: { url: "https://x/4", fileName: "reponse.m4a", durationSeconds: 5 },
            attachment: null,
          },
        ],
      } as unknown as SessionFeedbackDto,
      isPending: false,
    } as unknown as ReturnType<typeof useSessionFeedback>);
    const { container } = await open("f-1");
    const [first, video, last, reply] = stubPlayback(container);

    playToTheEnd(first as HTMLMediaElement);
    expect(video?.play).not.toHaveBeenCalled();
    expect(last?.play).toHaveBeenCalledOnce();

    playToTheEnd(last as HTMLMediaElement);
    expect(reply?.play).not.toHaveBeenCalled();
  });

  it("dit qu'il charge le détail du débrief", async () => {
    vi.mocked(useSessionFeedback).mockReturnValue({
      data: undefined,
      isPending: true,
    } as unknown as ReturnType<typeof useSessionFeedback>);

    const { getByText } = await open("f-1");

    expect(getByText("common.loading")).toBeInTheDocument();
  });

  // Un débrief peut n'être que des médias : pas de texte inventé.
  it("rend « — » pour un débrief sans texte", async () => {
    mockList({ data: [summary({ content: null }), READ] });

    const { getAllByText } = await open("f-1");

    // La ligne de la liste ET le volet ouvert.
    expect(getAllByText("—")).toHaveLength(2);
  });

  /**
   * Son PROPRE débrief (auto-coaching) n'a pas de fil : le demander prendrait un 409 (#198),
   * affiché comme une panne passagère qui n'en est pas une.
   */
  it("ne résout aucun fil sur son propre débrief", async () => {
    mockList({ data: [summary({ athleteId: "coach-1", athleteName: "Cédric" })] });

    await open("f-1");

    expect(conversationWith).toHaveBeenCalledWith(null);
    expect(conversationWith).not.toHaveBeenCalledWith("coach-1");
  });

  it("ferme la réponse d'un suivi terminé (#910), sans ouvrir de fil", async () => {
    athleteLinks.current = [
      { athleteId: "a-1", status: CoachAthleteStatus.ENDED, endedAt: "2026-11-20T09:00:00.000Z" },
    ];
    const { findByText, queryByRole } = await open("f-1");

    expect(await findByText("feedback.reply.followEnded")).toBeInTheDocument();
    expect(queryByRole("textbox")).toBeNull();
    expect(conversationWith).toHaveBeenCalledWith(null);
    expect(conversationWith).not.toHaveBeenCalledWith("a-1");
  });

  it("ne demande aucun fil tant que ses liens ne disent pas si le suivi court", async () => {
    athleteLinks.current = undefined;
    await open("f-1");

    expect(conversationWith).toHaveBeenCalledWith(null);
    expect(conversationWith).not.toHaveBeenCalledWith("a-1");
  });

  // Sans ses liens, rien ne dit le suivi terminé : le fil se demande, l'API tranchera à l'envoi.
  it("demande le fil quand ses liens sont illisibles, plutôt que d'éteindre le composeur", async () => {
    athleteLinks.current = undefined;
    athleteLinks.isError = true;
    await open("f-1");

    expect(conversationWith).toHaveBeenCalledWith("a-1");
  });

  it("demande le fil d'un suivi qui court", async () => {
    athleteLinks.current = [{ athleteId: "a-1", status: CoachAthleteStatus.ACTIVE, endedAt: null }];
    await open("f-1");

    expect(conversationWith).toHaveBeenCalledWith("a-1");
  });

  it("dit qu'il charge la liste", async () => {
    mockList({ data: undefined, isPending: true });

    const { getByText, queryByText } = await open();

    expect(getByText("common.loading")).toBeInTheDocument();
    expect(queryByText("feedback.inbox.allDone.title")).toBeNull();
  });

  it("relit la liste au réessai", async () => {
    const refetch = vi.fn();
    mockList({ data: undefined, isError: true, refetch });
    const { user, getByRole } = await open();

    await user.click(getByRole("button", { name: "common.retry" }));

    expect(refetch).toHaveBeenCalled();
  });

  // Le clic passe par l'url, comme les liens venus d'ailleurs : un seul chemin d'ouverture.
  it("ouvre au clic le débrief choisi, par l'url", async () => {
    const { user, getByRole, router } = await open("f-1");

    await user.click(getByRole("button", { name: /Thomas Rey/ }));

    await waitFor(() => expect(router.state.location.search).toEqual({ feedback: "f-2" }));
  });

  it("referme la fiche de l'athlète", async () => {
    const { user, getByText, queryByText } = await open("f-1");
    fireEvent.click(getByText("feedback.detail.openSheet"));

    await user.keyboard("{Escape}");

    await waitFor(() => expect(queryByText("athlete.sheet.description")).toBeNull());
  });

  // `firstReply` vit dans la boîte : c'est lui qui pose le badge « répondu » sur la ligne traitée.
  it("périme toute la boîte quand une réponse est partie", async () => {
    const { queryClient } = await open("f-1");
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    reply.onSent();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: coachFeedbackKeys.all });
  });
});
