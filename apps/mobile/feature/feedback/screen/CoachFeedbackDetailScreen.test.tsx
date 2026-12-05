import type {
  CoachAthleteDto,
  CoachFeedbackSummaryDto,
  MessageDto,
  SessionFeedbackDto,
  VoiceNoteCue,
} from "@cmv/shared";
import { ApiError, athleteKeys, coachFeedbackKeys, STRUCTURE_PRESETS } from "@cmv/shared";
import { act, fireEvent } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { useAthletes } from "@/feature/athlete/hook/useAthletes";
import {
  useCoachFeedback,
  useCoachFeedbackDetail,
  useMarkFeedbackRead,
} from "@/feature/feedback/hook/useCoachFeedbacks";
import { useFeedbackReply } from "@/feature/feedback/hook/useFeedbackReply";
import { CoachFeedbackDetailScreen } from "@/feature/feedback/screen/CoachFeedbackDetailScreen";
import { useConversationWith } from "@/feature/message/hook/useConversation";
import { CmvButton, type RecordedAudio } from "@/shared/component";
import { press, pressButton, renderRn } from "@/test/render";

/**
 * Les hooks de données sont remplacés : leur transport a ses propres tests. Ce qui s'éprouve ICI
 * est ce que l'écran DÉCIDE — quel état il montre, quand il marque lu, et ce qu'il donne à la
 * barre de réponse.
 */
vi.mock("expo-router", () => ({ useLocalSearchParams: () => ({ sessionId: "s-1" }) }));
vi.mock("@/feature/feedback/hook/useCoachFeedbacks", () => ({
  useCoachFeedback: vi.fn(),
  useCoachFeedbackDetail: vi.fn(),
  useMarkFeedbackRead: vi.fn(),
}));
vi.mock("@/feature/feedback/hook/useFeedbackReply", () => ({ useFeedbackReply: vi.fn() }));
const { freshUrl, session, cues } = vi.hoisted(() => ({
  freshUrl: vi.fn(() => Promise.resolve(null)),
  session: { current: { user: { id: "coach-1" } } as { user: { id: string } } | null },
  // Ce que chaque lecteur a reçu de sa liste pour s'enchaîner (#529), par URL.
  cues: new Map<string, VoiceNoteCue | undefined>(),
}));
vi.mock("@/shared/hook/useFreshMediaUrl", () => ({ useFreshMediaUrl: () => freshUrl }));
vi.mock("@/feature/message/hook/useConversation", () => ({ useConversationWith: vi.fn() }));
vi.mock("@/feature/athlete/hook/useAthletes", () => ({ useAthletes: vi.fn() }));
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => ({ data: session.current }) },
}));

/**
 * `CmvAudioRecorder` est remplacé : le vrai a besoin d'un micro, et `onRecorded` serait hors
 * d'atteinte sous un runtime sans pont natif. Même raison que dans `ConversationThread.test`.
 *
 * Les trois lecteurs aussi : ils ont leurs tests, et ce que l'écran décide est LEQUEL il monte pour
 * quel média (#151) — et à qui il demande une url fraîche. Chaque double dit son type, relaie la
 * demande d'url d'un tap, et garde ce que sa liste lui dit pour l'enchaîner (#529).
 */
vi.mock("@/shared/component", async (importOriginal) => {
  const player =
    (kind: string) =>
    ({
      url,
      resolveUrl,
      cue,
    }: Readonly<{ url?: string; resolveUrl?: () => void; cue?: VoiceNoteCue }>) => {
      if (url != null) cues.set(url, cue);
      return (
        <button type="button" data-player={kind} onClick={() => resolveUrl?.()}>
          {url}
        </button>
      );
    };
  return {
    ...(await importOriginal<Record<string, unknown>>()),
    CmvAudioPlayer: player("audio"),
    CmvVideoPlayer: player("video"),
    CmvImageViewer: player("photo"),
    // « démarrer » lance une capture à la main ; « enregistrer » seul est une note relayée (#858).
    CmvAudioRecorder: ({
      onRecorded,
      onRecordingChange,
    }: {
      onRecorded: (audio: RecordedAudio) => void;
      onRecordingChange?: (recording: boolean) => void;
    }) => (
      <>
        <CmvButton label="démarrer" onPress={() => onRecordingChange?.(true)} />
        <CmvButton
          label="enregistrer"
          onPress={() => onRecorded({ uri: "file:///note.m4a", durationSeconds: 3 })}
        />
      </>
    ),
  };
});

const markRead = vi.fn();
const summaryRefetch = vi.fn();
const clearAudioError = vi.fn();
const sendText = vi.fn().mockResolvedValue(undefined);

const SUMMARY = {
  id: "f-1",
  scheduledSessionId: "s-1",
  athleteId: "a-1",
  athleteName: "Léa Moreau",
  sessionTitle: "Voie & projet 7b",
  scheduledDate: "2026-10-16",
  coachReadAt: null,
  firstReply: null,
} as CoachFeedbackSummaryDto;

function message(overrides: Partial<MessageDto> = {}): MessageDto {
  return {
    id: "m-1",
    senderId: "coach-1",
    type: "TEXT",
    content: "Bien joué",
    media: null,
    attachment: null,
    createdAt: "2026-10-16T19:42:00.000Z",
    ...overrides,
  } as MessageDto;
}

function detail(overrides: Partial<SessionFeedbackDto> = {}): SessionFeedbackDto {
  return {
    id: "f-1",
    scheduledSessionId: "s-1",
    content: "Bien tenu sur les deux premières voies",
    media: [],
    trackedBlocks: [],
    messages: [],
    ...overrides,
  } as SessionFeedbackDto;
}

// Le lien du coach avec l'athlète du débrief : il dit si le suivi court encore (#911).
const LINK = { athleteId: "a-1", status: "ACTIVE", endedAt: null } as CoachAthleteDto;

function mockLinks(state: Record<string, unknown>): void {
  vi.mocked(useAthletes).mockReturnValue({
    data: [LINK],
    isError: false,
    ...state,
  } as unknown as ReturnType<typeof useAthletes>);
}

function mockDetail(state: Record<string, unknown>): void {
  vi.mocked(useCoachFeedbackDetail).mockReturnValue({
    data: detail(),
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    ...state,
  } as unknown as ReturnType<typeof useCoachFeedbackDetail>);
}

/** Le résumé lu par l'id du débrief (#201) ; `undefined` tant qu'il n'est pas arrivé. */
function mockSummary(data: CoachFeedbackSummaryDto | undefined, isError = false): void {
  vi.mocked(useCoachFeedback).mockReturnValue({
    data,
    isError,
    refetch: summaryRefetch,
  } as unknown as ReturnType<typeof useCoachFeedback>);
}

beforeEach(() => {
  vi.clearAllMocks();
  session.current = { user: { id: "coach-1" } };
  mockDetail({});
  mockLinks({});
  vi.mocked(useConversationWith).mockReturnValue({
    data: { id: "c-1" },
    isError: false,
  } as unknown as ReturnType<typeof useConversationWith>);
  mockSummary(SUMMARY);
  vi.mocked(useMarkFeedbackRead).mockReturnValue({ mutate: markRead } as unknown as ReturnType<
    typeof useMarkFeedbackRead
  >);
  mockReply(null);
});

/** La barre de réponse ; `sendError` : le dernier texte refusé (#922), `null` s'il n'y en a pas. */
function mockReply(sendError: unknown): void {
  vi.mocked(useFeedbackReply).mockReturnValue({
    ready: true,
    hasThreadError: false,
    sendText,
    sending: false,
    pickAndSend: vi.fn().mockResolvedValue([]),
    recordAndSend: vi.fn(),
    clearAudioError,
    mediaBusy: false,
    step: null,
    audioError: null,
    sendError,
  } as unknown as ReturnType<typeof useFeedbackReply>);
}

describe("CoachFeedbackDetailScreen", () => {
  it("nomme l'athlète et sa séance depuis le résumé", () => {
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("Léa Moreau")).not.toBeNull();
    expect(queryByText("Bien tenu sur les deux premières voies")).not.toBeNull();
  });

  // Marqué lu À L'OUVERTURE : c'est le geste qui vaut lecture, et c'est ce qui vide la tuile
  // « à relire » du tableau de bord.
  it("marque le débrief lu en l'ouvrant", () => {
    renderRn(<CoachFeedbackDetailScreen />);
    expect(markRead).toHaveBeenCalledWith("f-1");
  });

  it("ne le remarque pas lu s'il l'est déjà", () => {
    mockSummary({ ...SUMMARY, coachReadAt: "2026-10-16T20:00:00.000Z" });

    renderRn(<CoachFeedbackDetailScreen />);
    expect(markRead).not.toHaveBeenCalled();
  });

  it("rend les réponses déjà envoyées", () => {
    mockDetail({ data: detail({ messages: [message()] }) });
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("Bien joué")).not.toBeNull();
  });

  /**
   * `null` = débrief sans texte, ce qui est légitime : un débrief peut n'être que des médias. On
   * le DIT, plutôt que de laisser un blanc qui ressemblerait à un chargement.
   */
  it("dit qu'un débrief sans texte n'a que des médias", () => {
    mockDetail({ data: detail({ content: null }) });
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.coach.mediaOnly")).not.toBeNull();
  });

  it("envoie la réponse écrite dans la barre", () => {
    const { container } = renderRn(<CoachFeedbackDetailScreen />);

    const field = container.querySelector("textarea, input");
    if (field == null) throw new Error("champ de saisie introuvable");
    fireEvent.change(field, { target: { value: "Reçu" } });
    // Le bouton d'envoi n'a pas de libellé : c'est une icône, comme dans la messagerie.
    const send = container.querySelector('[data-icon="send"]')?.parentElement;
    if (send == null) throw new Error("bouton d'envoi introuvable");
    press(send);

    expect(sendText).toHaveBeenCalledWith("Reçu");
  });

  // Le texte refusé reste dans le champ (#339) : sans cette ligne, le coach croit sa réponse
  // partie (#922). Le message de l'API se dit tel quel, une panne retombe sur la phrase du fil.
  it.each([
    ["le message de l'api", new ApiError(400, "Message trop long", null), "Message trop long"],
    ["une panne serveur", new ApiError(500, "Internal server error", null), "messages.sendError"],
  ])("dit le refus d'une réponse : %s", (_, error, shown) => {
    mockReply(error);

    expect(renderRn(<CoachFeedbackDetailScreen />).queryByText(shown)).not.toBeNull();
  });

  // L'échec de RÉSOLUTION du fil ne vient pas de ce qu'on a écrit : le masquer laisserait croire
  // qu'on n'a pas le droit de répondre à cet athlète.
  it("dit qu'il n'a pas pu ouvrir la conversation", () => {
    vi.mocked(useFeedbackReply).mockReturnValue({
      ready: false,
      hasThreadError: true,
      sendText,
      sending: false,
      pickAndSend: vi.fn().mockResolvedValue([]),
      recordAndSend: vi.fn(),
      mediaBusy: false,
      step: null,
      audioError: null,
    } as unknown as ReturnType<typeof useFeedbackReply>);

    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);
    expect(queryByText("feedback.reply.threadError")).not.toBeNull();
  });

  it("montre l'erreur de chargement plutôt que le débrief", () => {
    mockDetail({ data: undefined, isError: true });
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("Bien tenu sur les deux premières voies")).toBeNull();
  });

  /**
   * Trois provenances d'échec média, trois traitements, et aucune ne se masque : un refus métier
   * porte sa clé i18n, une panne technique garde le message de l'API, un refus de permission
   * précède l'envoi et arrive à la main.
   */
  it("dit l'échec d'une note vocale", () => {
    vi.mocked(useFeedbackReply).mockReturnValue({
      ready: true,
      hasThreadError: false,
      sendText,
      sending: false,
      pickAndSend: vi.fn().mockResolvedValue([]),
      recordAndSend: vi.fn(),
      mediaBusy: false,
      step: null,
      audioError: new Error("boom"),
    } as unknown as ReturnType<typeof useFeedbackReply>);

    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);
    expect(queryByText("messages.media.uploadError")).not.toBeNull();
  });

  it("ouvre la galerie et rend compte de ce qui n'est pas parti", async () => {
    const pickAndSend = vi
      .fn()
      .mockResolvedValue([
        { id: 1, fileName: "voie.mp4", reason: { key: "messages.media.tooMany", params: {} } },
      ]);
    vi.mocked(useFeedbackReply).mockReturnValue({
      ready: true,
      hasThreadError: false,
      sendText,
      sending: false,
      pickAndSend,
      recordAndSend: vi.fn(),
      mediaBusy: false,
      step: null,
      audioError: null,
    } as unknown as ReturnType<typeof useFeedbackReply>);

    const { container, findByText } = renderRn(<CoachFeedbackDetailScreen />);
    pressAttach(container, "document-text-outline");

    // La source choisie traverse jusqu'au hook : c'est elle qui ouvre les PDF plutôt que la galerie.
    expect(pickAndSend).toHaveBeenCalledWith(expect.any(Function), "file");
    // Une ligne PAR fichier : « 2 sur 5 n'ont pas pu partir » ne dirait pas lesquels.
    expect(await findByText(/voie\.mp4/)).not.toBeNull();
  });

  it("nomme quand même, dans le compte rendu, un fichier qui n'a pas de nom", async () => {
    const pickAndSend = vi
      .fn()
      .mockResolvedValue([
        { id: 1, fileName: null, reason: { key: "messages.media.tooMany", params: {} } },
      ]);
    vi.mocked(useFeedbackReply).mockReturnValue({
      ready: true,
      hasThreadError: false,
      sendText,
      sending: false,
      pickAndSend,
      recordAndSend: vi.fn(),
      mediaBusy: false,
      step: null,
      audioError: null,
    } as unknown as ReturnType<typeof useFeedbackReply>);

    const { container, findByText } = renderRn(<CoachFeedbackDetailScreen />);
    pressAttach(container, "images-outline");

    expect(await findByText(/messages\.media\.unnamedFile/)).not.toBeNull();
  });

  // Le coach répond EN VOCAL depuis le débrief : c'est le geste naturel sur un téléphone, et il a
  // été demandé en bêta.
  it("envoie la note vocale enregistrée", () => {
    const recordAndSend = vi.fn();
    vi.mocked(useFeedbackReply).mockReturnValue({
      ready: true,
      hasThreadError: false,
      sendText,
      sending: false,
      pickAndSend: vi.fn().mockResolvedValue([]),
      recordAndSend,
      mediaBusy: false,
      step: null,
      audioError: null,
    } as unknown as ReturnType<typeof useFeedbackReply>);

    const { container } = renderRn(<CoachFeedbackDetailScreen />);
    pressButton(container, "enregistrer");

    expect(recordAndSend).toHaveBeenCalledWith({ uri: "file:///note.m4a", durationSeconds: 3 });
    // Une note relayée au plafond arrive par là : elle ne tait pas l'échec de la précédente (#858).
    expect(clearAudioError).not.toHaveBeenCalled();
  });

  it("efface l'échec d'une note dès qu'une capture démarre (#858)", () => {
    const { container } = renderRn(<CoachFeedbackDetailScreen />);

    pressButton(container, "démarrer");

    expect(clearAudioError).toHaveBeenCalledOnce();
  });
});

describe("CoachFeedbackDetailScreen — ce qui manque", () => {
  it("n'affirme rien tant que le débrief charge", () => {
    mockDetail({ data: undefined, isPending: true });
    const { container, queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(queryByText("feedback.coach.mediaOnly")).toBeNull();
  });

  /** Écran testé en panne 500, jamais en 401 : la session expirée a son propre chemin (#439). */
  it("offre de réessayer après une panne", () => {
    const refetch = vi.fn();
    mockDetail({ data: undefined, isError: true, refetch });
    const { container } = renderRn(<CoachFeedbackDetailScreen />);

    pressButton(container, "common.retry");

    expect(refetch).toHaveBeenCalledOnce();
  });

  // Sous la fenêtre de reconnexion (#439), la réponse en cours doit rester montée.
  it("garde le débrief ouvert quand une relecture échoue", () => {
    mockDetail({ isError: true });
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("common.retry")).toBeNull();
  });

  /** Le résumé n'est pas encore arrivé : « — », et rien à marquer lu. */
  it("marque l'absence de l'athlète et de la séance tant que le résumé manque", () => {
    mockSummary(undefined);
    const { getAllByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(getAllByText("—")).toHaveLength(2);
    expect(markRead).not.toHaveBeenCalled();
  });

  /**
   * Sans résumé, le débrief n'a ni nom ni marquage lu : il resterait « à relire » sous un « — ».
   * La panne se dit, et « Réessayer » relit les deux.
   */
  it("dit la panne quand le résumé n'a pas pu être lu, et relit les deux au réessai", () => {
    const detailRefetch = vi.fn();
    mockDetail({ refetch: detailRefetch });
    mockSummary(undefined, true);
    const { container, queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("Bien tenu sur les deux premières voies")).toBeNull();
    pressButton(container, "common.retry");
    expect(detailRefetch).toHaveBeenCalled();
    expect(summaryRefetch).toHaveBeenCalled();
  });

  // Une relecture ratée garde le résumé déjà là : rien à démonter sous la réponse en cours.
  it("garde le débrief quand seule une relecture du résumé échoue", () => {
    mockSummary(SUMMARY, true);
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("Léa Moreau")).not.toBeNull();
  });

  // La boîte est paginée : le résumé se lit par l'id que le détail donne, pas dans une liste.
  it("lit le résumé par l'id du débrief, et rien sans débrief", () => {
    renderRn(<CoachFeedbackDetailScreen />);
    expect(useCoachFeedback).toHaveBeenLastCalledWith("f-1");

    mockDetail({ data: null });
    renderRn(<CoachFeedbackDetailScreen />);
    expect(useCoachFeedback).toHaveBeenLastCalledWith(null);
  });

  it("dit qu'il n'y a que des médias quand le débrief n'est pas servi", () => {
    mockDetail({ data: null });
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.coach.mediaOnly")).not.toBeNull();
    expect(queryByText("feedback.detail.tracking")).toBeNull();
  });

  /** Session pas encore résolue : rien n'est rangé « à soi » — au pire un aller-retour de plus. */
  it("garde la barre de réponse tant que la session se résout", () => {
    session.current = null;
    const { container, queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.reply.self")).toBeNull();
    expect(container.querySelector('[data-icon="add-circle-outline"]')).not.toBeNull();
  });
});

/**
 * Le coach qui s'entraîne lui-même lit son propre débrief (#198) : répondre serait s'écrire, et la
 * requête du fil prendrait un 409 affiché en panne passagère.
 */
describe("CoachFeedbackDetailScreen — son propre débrief", () => {
  beforeEach(() => {
    mockSummary({ ...SUMMARY, athleteId: "coach-1" });
  });

  it("garde le titre de la réponse, dit pourquoi il n'y en a pas, et retire la barre", () => {
    const { container, queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.reply.title")).not.toBeNull();
    expect(queryByText("feedback.reply.self")).not.toBeNull();
    expect(container.querySelector('[data-icon="add-circle-outline"]')).toBeNull();
  });
});

/**
 * Le suivi a pris fin (#911) : le débrief et ses réponses se relisent, on n'y répond plus. Le fil
 * n'est même pas demandé — son get-or-create prendrait un 409.
 */
describe("CoachFeedbackDetailScreen — suivi terminé (#911)", () => {
  const ENDED = { ...LINK, status: "ENDED", endedAt: "2026-11-20T09:00:00.000Z" };
  const composer = (container: HTMLElement) =>
    container.querySelector('[data-icon="add-circle-outline"]');

  it("remplace la barre par la fin du suivi, sans demander le fil, réponses gardées", () => {
    mockLinks({ data: [ENDED] });
    mockDetail({ data: detail({ messages: [message()] }) });
    const { container, queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.reply.followEnded")).not.toBeNull();
    expect(queryByText("Bien joué")).not.toBeNull();
    expect(composer(container)).toBeNull();
    expect(vi.mocked(useConversationWith)).toHaveBeenLastCalledWith(null);
  });

  // Le refus qui a fermé le fil ne se redit pas sous la phrase de fin (#922).
  it("ne redit pas le refus d'une réponse sous la phrase de fin", () => {
    mockLinks({ data: [ENDED] });
    mockReply(new ApiError(409, "Ce suivi est terminé", null));
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.reply.followEnded")).not.toBeNull();
    expect(queryByText("Ce suivi est terminé")).toBeNull();
  });

  // Un champ posé puis retiré à l'arrivée d'un suivi terminé emporterait la frappe.
  it("ne pose ni barre ni fil tant que les liens se lisent", () => {
    mockLinks({ data: undefined });
    const { container, queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.reply.followEnded")).toBeNull();
    expect(composer(container)).toBeNull();
    expect(vi.mocked(useConversationWith)).toHaveBeenLastCalledWith(null);
  });

  // Illisibles, les liens ne tranchent plus rien : l'API dira le 409 si le suivi a pris fin.
  it("demande le fil comme avant quand les liens n'ont pas pu être lus", () => {
    mockLinks({ data: undefined, isError: true });
    const { container } = renderRn(<CoachFeedbackDetailScreen />);

    expect(composer(container)).not.toBeNull();
    expect(vi.mocked(useConversationWith)).toHaveBeenLastCalledWith("a-1");
  });

  // Hors ligne et sans cache, la liste est en pause pour de bon : un plancher vide ne dirait rien.
  it("pose la barre quand la liste est en pause hors ligne, comme si elle était illisible", () => {
    mockLinks({ data: undefined, fetchStatus: "paused" });
    const { container } = renderRn(<CoachFeedbackDetailScreen />);

    expect(composer(container)).not.toBeNull();
    expect(vi.mocked(useConversationWith)).toHaveBeenLastCalledWith("a-1");
  });

  // TanStack remet une liste sans donnée en `pending` à chaque relance : la barre posée reste.
  it("garde la barre posée quand la liste illisible est relancée", () => {
    mockLinks({ data: undefined, isError: true });
    const { container, rerender } = renderRn(<CoachFeedbackDetailScreen />);
    expect(composer(container)).not.toBeNull();

    mockLinks({ data: undefined, isError: false, fetchStatus: "fetching" });
    rerender(<CoachFeedbackDetailScreen />);

    expect(composer(container)).not.toBeNull();
  });

  // Sans résumé, on ignore QUEL athlète : la barre offerte puis retirée emporterait la frappe.
  it("ne pose pas la barre tant que le résumé ne dit pas l'athlète", () => {
    mockSummary(undefined);
    const { container } = renderRn(<CoachFeedbackDetailScreen />);

    expect(composer(container)).toBeNull();
  });

  it("demande le fil de l'athlète sur un suivi qui court", () => {
    renderRn(<CoachFeedbackDetailScreen />);

    expect(vi.mocked(useConversationWith)).toHaveBeenLastCalledWith("a-1");
  });
});

describe("CoachFeedbackDetailScreen — le décompte", () => {
  // Le décompte ACCOMPAGNE le ressenti : un bloc par ligne, juste après le texte.
  it("rend le décompte de chaque bloc suivi", () => {
    mockDetail({
      data: detail({
        trackedBlocks: [
          {
            blockId: "blk-1",
            label: null,
            name: "Séries",
            settings: STRUCTURE_PRESETS.SERIES,
            exerciseKeys: ["a1"],
            tracking: null,
          },
        ],
      }),
    });
    const { getByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(getByText("feedback.detail.tracking")).toBeTruthy();
    expect(getByText("feedback.tracking.untracked")).toBeTruthy();
  });
});

describe("CoachFeedbackDetailScreen — les médias", () => {
  const media = (id: string, type: "AUDIO" | "VIDEO" | "PHOTO") => ({
    id,
    type,
    url: `https://storage.test/${id}`,
    durationSeconds: type === "PHOTO" ? null : 12,
  });

  /** Un rendu PAR TYPE : une vidéo rendue en image donnait un bloc vide, sans erreur (#151). */
  it("monte le lecteur propre à chaque type", () => {
    mockDetail({
      data: detail({
        media: [media("m-audio", "AUDIO"), media("m-video", "VIDEO"), media("m-photo", "PHOTO")],
      } as never),
    });
    const { container, getByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(getByText("feedback.coach.media")).toBeTruthy();
    const players = Array.from(container.querySelectorAll("[data-player]")).map((node) =>
      node.getAttribute("data-player"),
    );
    expect(players).toEqual(["audio", "video", "photo"]);
  });

  it.each([
    ["audio", "m-audio", "AUDIO"],
    ["video", "m-video", "VIDEO"],
  ] as const)("redemande l'url du média %s par son identifiant", (kind, id, type) => {
    mockDetail({ data: detail({ media: [media(id, type)] } as never) });
    const { container } = renderRn(<CoachFeedbackDetailScreen />);

    press(container.querySelector(`[data-player="${kind}"]`) as HTMLElement);

    expect(freshUrl).toHaveBeenCalledWith(id);
  });

  it("ne pose aucune section sur un débrief sans média", () => {
    const { queryByText } = renderRn(<CoachFeedbackDetailScreen />);

    expect(queryByText("feedback.coach.media")).toBeNull();
  });
});

/**
 * La liste ENTIÈRE est invalidée après une réponse, pas seulement ce débrief : `repliedAt` y vit, et
 * c'est lui qui dira « répondu » sur la ligne qu'on vient de traiter.
 */
describe("CoachFeedbackDetailScreen — après une réponse", () => {
  it("rafraîchit toute la liste des débriefs", () => {
    const { queryClient } = renderRn(<CoachFeedbackDetailScreen />);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    const options = vi.mocked(useFeedbackReply).mock.calls.at(-1)?.[0];

    void options?.onSent?.();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: coachFeedbackKeys.all });
  });
});

// Les liens portent la fin du suivi (#911) : relus après un refus, ils ferment la barre de réponse.
describe("CoachFeedbackDetailScreen — réponse refusée pour suivi terminé", () => {
  it("relit la liste des athlètes", () => {
    const { queryClient } = renderRn(<CoachFeedbackDetailScreen />);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    void vi.mocked(useFeedbackReply).mock.lastCall?.[2]();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: athleteKeys.list() });
  });
});

// Le débrief d'un de ses athlètes se répond en coach, même sélecteur laissé sur « athlète » (#343).
describe("CoachFeedbackDetailScreen — le titre de la réponse", () => {
  it("répond en coach", () => {
    renderRn(<CoachFeedbackDetailScreen />);

    expect(vi.mocked(useFeedbackReply).mock.lastCall?.[1]).toBe("coach");
  });
});

/**
 * Le débrief et ses réponses sont deux listes (#529) : chacune enchaîne ses notes, et la dernière
 * note de l'athlète ne lance pas la réponse du coach.
 */
describe("CoachFeedbackDetailScreen — les notes vocales s'enchaînent (#529)", () => {
  const url = (id: string) => `https://storage.test/${id}`;
  const note = (id: string) => ({ id, type: "AUDIO", url: url(id), durationSeconds: 12 });
  const reply = (id: string) =>
    message({
      id,
      type: "AUDIO",
      content: null,
      media: { url: url(id), durationSeconds: 5 },
    } as never);
  // La fin d'une note, telle que son lecteur l'annonce à la liste.
  const finish = (id: string) => act(() => cues.get(url(id))?.onFinish());
  const isCued = (id: string) => cues.get(url(id))?.cued;

  beforeEach(() => {
    cues.clear();
    mockDetail({
      data: detail({
        media: [note("m-1"), { id: "m-photo", type: "PHOTO", url: url("m-photo") }, note("m-2")],
        messages: [reply("r-1"), reply("r-2")],
      } as never),
    });
  });

  it("passe d'une note du débrief à la suivante, photo sautée", () => {
    renderRn(<CoachFeedbackDetailScreen />);

    finish("m-1");

    expect(isCued("m-2")).toBe(true);
  });

  it("s'arrête à la dernière note du débrief, sans passer aux réponses", () => {
    renderRn(<CoachFeedbackDetailScreen />);

    finish("m-2");

    expect(isCued("r-1")).toBe(false);
  });

  it("enchaîne les réponses vocales entre elles", () => {
    renderRn(<CoachFeedbackDetailScreen />);

    finish("r-1");

    expect(isCued("r-2")).toBe(true);
  });
});

/** Le bouton « joindre » ouvre son choix (#771) ; `choice` est l'icône de la source à prendre. */
function pressAttach(container: HTMLElement, choice: string): void {
  for (const icon of ["add-circle-outline", choice]) {
    const button = container.querySelector(`[data-icon="${icon}"]`)?.parentElement;
    if (button == null) throw new Error(`bouton « ${icon} » introuvable`);
    press(button);
  }
}
