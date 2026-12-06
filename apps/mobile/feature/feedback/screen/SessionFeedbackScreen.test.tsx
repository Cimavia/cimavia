import type { MessageDto, ScheduledSessionDto, SessionFeedbackDto } from "@cmv/shared";
import { ApiError, myFeedbackKeys, myPlanKeys } from "@cmv/shared";
import { blockSession } from "@cmv/shared/test/block-session";
import { onlineManager } from "@tanstack/react-query";
import { act, fireEvent, renderHook, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { FeedbackBlocksSection } from "@/feature/feedback/component/FeedbackBlocksSection";
import { FeedbackTextSection } from "@/feature/feedback/component/FeedbackTextSection";
import { useFeedbackReply } from "@/feature/feedback/hook/useFeedbackReply";
import { useSessionFeedback } from "@/feature/feedback/hook/useSessionFeedback";
import { SessionFeedbackScreen } from "@/feature/feedback/screen/SessionFeedbackScreen";
import { useConversationWithCoach } from "@/feature/message/hook/useConversation";
import { useLocalBlockTracking } from "@/feature/plan/hook/useLocalBlockTracking";
import { useScheduledSession } from "@/feature/plan/hook/useMyPlan";
import { pressButton, renderRn } from "@/test/render";
import { storedItems } from "../../../test/setup";

/**
 * Les sections d'écriture sont remplacées par des ESPIONS : elles ont leurs propres tests, et ce
 * qui s'éprouve ici est ce que l'écran leur DONNE — le décompte qui accompagne le texte, le
 * nettoyage du suivi local une fois le débrief parti, et ce qu'il passe à la barre de réponse.
 *
 * Le suivi local, lui, est le VRAI (`useLocalBlockTracking`, sur l'AsyncStorage du harnais) : c'est son
 * câblage à l'enregistrement que ce fichier doit pouvoir casser (#378).
 */
vi.mock("expo-router", () => ({ useLocalSearchParams: () => ({ id: "s-1" }) }));
vi.mock("@/feature/feedback/component/FeedbackTextSection", () => ({
  FeedbackTextSection: vi.fn(() => null),
}));
vi.mock("@/feature/feedback/component/FeedbackMediaSection", () => ({
  FeedbackMediaSection: () => null,
}));
vi.mock("@/feature/feedback/component/FeedbackBlocksSection", () => ({
  FeedbackBlocksSection: vi.fn(() => null),
}));
// L'écriture reste la VRAIE : le seul test qui monte la vraie section de texte en a besoin.
vi.mock("@/feature/feedback/hook/useSessionFeedback", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/feature/feedback/hook/useSessionFeedback")>()),
  useSessionFeedback: vi.fn(),
}));
vi.mock("@/feature/feedback/hook/useFeedbackReply", () => ({ useFeedbackReply: vi.fn() }));
vi.mock("@/feature/plan/hook/useMyPlan", () => ({ useScheduledSession: vi.fn() }));
vi.mock("@/feature/message/hook/useConversation", () => ({
  useConversationWithCoach: vi.fn(() => ({ data: { id: "c-1" }, isError: false })),
}));
const { currentUser } = vi.hoisted(() => ({
  currentUser: { value: { user: { id: "athlete-1" } } as { user: { id: string } } | null },
}));
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => ({ data: currentUser.value }) },
}));

function detail(overrides: Partial<SessionFeedbackDto> = {}): SessionFeedbackDto {
  return {
    id: "f-1",
    scheduledSessionId: "s-1",
    content: "Bien tenu",
    media: [],
    trackedBlocks: [],
    messages: [],
    ...overrides,
  } as SessionFeedbackDto;
}

const COACH_REPLY = {
  id: "m-1",
  senderId: "coach-1",
  type: "TEXT",
  content: "Bien joué, on garde cette voie",
  media: null,
  attachment: null,
  createdAt: "2026-10-16T19:42:00.000Z",
} as MessageDto;

const BLOCK_KEY = "cimavia-block-tracking:s-1";

// Trois blocs, aucun suivi côté serveur.
const SESSION = blockSession();

/** Une case du premier bloc : son exercice `a1`, au rang voulu. */
const check = (row: number) => ({ key: "a1", row });

function mockSession(
  data: ScheduledSessionDto | null | undefined,
  state: { isPending?: boolean; isError?: boolean; fetchStatus?: "fetching" | "paused" } = {},
): void {
  vi.mocked(useScheduledSession).mockReturnValue({ data, ...state } as unknown as ReturnType<
    typeof useScheduledSession
  >);
}

/** La séance d'un suivi terminé (#911) : son débrief se relit, ne s'écrit plus. */
const ENDED_SESSION = { ...SESSION, followEndedAt: "2026-11-20T10:00:00.000Z" };

// Ce que l'écran a donné, au dernier rendu, à la section qui enregistre le texte.
function textSectionProps() {
  const props = vi.mocked(FeedbackTextSection).mock.lastCall?.[0];
  if (props == null) throw new Error("FeedbackTextSection jamais rendue");
  return props;
}

function mockFeedback(state: Record<string, unknown>): void {
  vi.mocked(useSessionFeedback).mockReturnValue({
    data: detail(),
    isPending: false,
    isError: false,
    refetch: vi.fn(),
    ...state,
  } as unknown as ReturnType<typeof useSessionFeedback>);
}

beforeEach(() => {
  vi.clearAllMocks();
  // `clearAllMocks` garde les implémentations : la vraie section montée par un test resterait.
  vi.mocked(FeedbackTextSection).mockReset();
  currentUser.value = { user: { id: "athlete-1" } };
  mockFeedback({});
  mockSession(null);
  mockReply(null);
});

/** La barre de réponse ; `sendError` : le dernier texte refusé (#922), `null` s'il n'y en a pas. */
function mockReply(sendError: unknown, paused = false): void {
  vi.mocked(useFeedbackReply).mockReturnValue({
    ready: true,
    hasThreadError: false,
    sendText: vi.fn().mockResolvedValue(undefined),
    sending: false,
    pickAndSend: vi.fn().mockResolvedValue([]),
    recordAndSend: vi.fn(),
    mediaBusy: false,
    step: null,
    audioError: null,
    sendError,
    paused,
  } as unknown as ReturnType<typeof useFeedbackReply>);
}

describe("SessionFeedbackScreen — suivi terminé (#911)", () => {
  it("relit le débrief envoyé, ses réponses, sans champ ni barre de réponse", () => {
    mockSession(ENDED_SESSION);
    mockFeedback({ data: detail({ messages: [COACH_REPLY] }) });
    const { getByText, queryByPlaceholderText } = renderRn(<SessionFeedbackScreen />);

    expect(getByText("feedback.followEnded")).toBeTruthy();
    expect(getByText("Bien tenu")).toBeTruthy();
    expect(getByText("Bien joué, on garde cette voie")).toBeTruthy();
    expect(getByText("feedback.reply.followEnded")).toBeTruthy();
    expect(queryByPlaceholderText("messages.placeholder")).toBeNull();
    expect(FeedbackTextSection).not.toHaveBeenCalled();
    expect(FeedbackBlocksSection).not.toHaveBeenCalled();
  });

  // Un débrief peut n'être que des médias : pas de texte inventé.
  it("dit d'un débrief sans texte qu'il n'en a pas", () => {
    mockSession(ENDED_SESSION);
    mockFeedback({ data: detail({ content: null }) });

    expect(renderRn(<SessionFeedbackScreen />).getByText("feedback.coach.mediaOnly")).toBeTruthy();
  });

  it("dit qu'aucun débrief n'a été envoyé avant la fin du suivi", () => {
    mockSession(ENDED_SESSION);
    mockFeedback({ data: null });
    const { getByText, queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(getByText("feedback.followEndedEmpty")).toBeTruthy();
    expect(queryByText("feedback.reply.followEnded")).toBeNull();
    expect(FeedbackTextSection).not.toHaveBeenCalled();
  });

  /**
   * Le formulaire attend la séance : offert puis retiré à son arrivée, il emporterait la frappe.
   * Illisible, la séance ne ferme rien (#722) — l'API tranchera en 409.
   */
  it("attend la séance avant d'offrir le formulaire, et l'offre si elle est illisible", () => {
    mockSession(undefined, { isPending: true });
    const { container, rerender } = renderRn(<SessionFeedbackScreen />);

    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(FeedbackTextSection).not.toHaveBeenCalled();

    mockSession(undefined, { isError: true });
    rerender(<SessionFeedbackScreen />);

    expect(FeedbackTextSection).toHaveBeenCalled();
  });

  // Le refus qui a fermé le fil ne se redit pas sous la phrase de fin (#911, #922).
  it("ne redit pas le refus d'une réponse sous la phrase de fin", () => {
    mockSession(ENDED_SESSION);
    mockReply(new ApiError(409, "Ce suivi est terminé", null));
    const { getByText, queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(getByText("feedback.reply.followEnded")).toBeTruthy();
    expect(queryByText("Ce suivi est terminé")).toBeNull();
    expect(queryByText("messages.sendError")).toBeNull();
  });

  // Hors ligne et sans cache, la lecture est en pause pour de bon : l'attendre figerait l'écran.
  it("n'attend pas une séance dont la lecture est en pause hors ligne", () => {
    mockSession(undefined, { isPending: true, fetchStatus: "paused" });
    const { container } = renderRn(<SessionFeedbackScreen />);

    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(FeedbackTextSection).toHaveBeenCalled();
  });

  /**
   * TanStack remet une séance sans donnée en `pending` à chaque relance (retour au premier plan,
   * réseau revenu, invalidation après un média) : le formulaire déjà offert ne se retire pas.
   */
  it.each([
    ["après un échec", { isError: true }],
    ["après une pause hors ligne", { isPending: true, fetchStatus: "paused" as const }],
  ])("garde le formulaire quand la séance est relancée %s", (_, before) => {
    mockSession(undefined, before);
    const { container, rerender } = renderRn(<SessionFeedbackScreen />);
    expect(FeedbackTextSection).toHaveBeenCalled();
    vi.mocked(FeedbackTextSection).mockClear();

    mockSession(undefined, { isPending: true, fetchStatus: "fetching" });
    rerender(<SessionFeedbackScreen />);

    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(FeedbackTextSection).toHaveBeenCalled();
  });

  it("dit la panne du débrief sans spinner, la séance encore en vol", () => {
    mockFeedback({ data: undefined, isError: true });
    mockSession(undefined, { isPending: true, fetchStatus: "fetching" });
    const { container, getByText } = renderRn(<SessionFeedbackScreen />);

    expect(getByText("common.retry")).toBeTruthy();
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
  });

  it("ne demande pas le fil d'une séance close, où rien ne s'écrira", () => {
    mockSession(ENDED_SESSION);
    renderRn(<SessionFeedbackScreen />);

    expect(useConversationWithCoach).toHaveBeenLastCalledWith(null);
  });
});

describe("SessionFeedbackScreen", () => {
  it("montre la réponse du coach sous le formulaire", () => {
    mockFeedback({ data: detail({ messages: [COACH_REPLY] }) });
    const { queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(queryByText("Bien joué, on garde cette voie")).not.toBeNull();
  });

  /**
   * Rien tant que le débrief n'existe pas : on ne répond pas à ce qu'on n'a pas encore écrit, et
   * une barre d'envoi posée là n'aurait aucun débrief à citer.
   */
  it("ne propose pas de répondre avant que le débrief existe", () => {
    mockFeedback({ data: null });
    const { queryByPlaceholderText, queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(queryByText("feedback.reply.title")).toBeNull();
    expect(queryByPlaceholderText("messages.placeholder")).toBeNull();
  });

  it("propose de répondre dès que le débrief existe", () => {
    const { queryByPlaceholderText } = renderRn(<SessionFeedbackScreen />);
    expect(queryByPlaceholderText("messages.placeholder")).not.toBeNull();
  });

  it("n'affirme rien tant que le débrief charge", () => {
    mockFeedback({ data: undefined, isPending: true });
    const { container, queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(queryByText("feedback.title")).toBeNull();
  });

  /**
   * Hors ligne et sans cache (#921), la lecture est en pause pour de bon : l'attendre laissait un
   * spinner sans fin. Rien ne s'offre pour autant — sans savoir si un débrief existe, un formulaire
   * vierge écraserait celui déjà envoyé — et pas de relance, qui ne servirait à rien sans réseau.
   */
  it("dit qu'il attend le réseau, sans formulaire, quand sa lecture est en pause hors ligne", () => {
    mockFeedback({ data: undefined, isPending: true, fetchStatus: "paused" });
    const { container, queryByText, queryByPlaceholderText } = renderRn(<SessionFeedbackScreen />);

    expect(queryByText("feedback.offline")).not.toBeNull();
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(vi.mocked(FeedbackTextSection)).not.toHaveBeenCalled();
    expect(queryByPlaceholderText("messages.placeholder")).toBeNull();
    expect(queryByText("common.retry")).toBeNull();
  });

  it("au retour du réseau, recharge puis ouvre le débrief", () => {
    mockFeedback({ data: undefined, isPending: true, fetchStatus: "paused" });
    const { container, queryByText, rerender } = renderRn(<SessionFeedbackScreen />);

    mockFeedback({ data: undefined, isPending: true, fetchStatus: "fetching" });
    rerender(<SessionFeedbackScreen />);
    expect(container.querySelector('[role="progressbar"]')).not.toBeNull();
    expect(queryByText("feedback.offline")).toBeNull();

    mockFeedback({ data: null, fetchStatus: "idle" });
    rerender(<SessionFeedbackScreen />);
    expect(container.querySelector('[role="progressbar"]')).toBeNull();
    expect(textSectionProps().feedback).toBeNull();
  });

  /** Écran testé en panne 500, jamais en 401 : la session expirée a son propre chemin (#439). */
  it("offre de réessayer après une panne", () => {
    const refetch = vi.fn();
    mockFeedback({ data: undefined, isError: true, refetch });
    const { container } = renderRn(<SessionFeedbackScreen />);

    pressButton(container, "common.retry");

    expect(refetch).toHaveBeenCalledOnce();
  });

  // Sous la fenêtre de reconnexion (#439), le texte en cours doit rester monté.
  it("garde le débrief ouvert quand une relecture échoue", () => {
    mockFeedback({ data: detail({}), isError: true });
    const { queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(queryByText("feedback.title")).not.toBeNull();
    expect(queryByText("common.retry")).toBeNull();
  });

  it("garde le débrief vierge ouvert quand une relecture échoue", () => {
    mockFeedback({ data: null, isError: true });
    const { queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(queryByText("feedback.title")).not.toBeNull();
  });

  it.each([
    ["sans la séance", null],
    ["séance chargée", SESSION],
  ])("part d'un champ vide quand aucun débrief n'est servi, %s", (_, data) => {
    mockSession(data);
    mockFeedback({ data: undefined });
    renderRn(<SessionFeedbackScreen />);

    expect(textSectionProps().feedback).toBeNull();
  });

  /** Session pas encore résolue : la réponse du coach se lit quand même, rangée chez l'autre. */
  it("rend la réponse du coach tant que la session se résout", () => {
    currentUser.value = null;
    mockFeedback({ data: detail({ messages: [COACH_REPLY] }) });
    const { queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(queryByText("Bien joué, on garde cette voie")).not.toBeNull();
  });

  /** SON débrief, pas la boîte du coach : c'est là que la réponse doit réapparaître. */
  it("recharge son propre débrief après une réponse", () => {
    const { queryClient } = renderRn(<SessionFeedbackScreen />);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    void vi.mocked(useFeedbackReply).mock.lastCall?.[0].onSent?.();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: myFeedbackKeys.detail("s-1") });
  });

  // La séance porte la fin du suivi (#911) : relue après un refus, elle ferme la barre de réponse.
  it("relit sa séance quand une réponse est refusée pour suivi terminé", () => {
    const { queryClient } = renderRn(<SessionFeedbackScreen />);
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");

    void vi.mocked(useFeedbackReply).mock.lastCall?.[2]();

    expect(invalidate).toHaveBeenCalledWith({ queryKey: myPlanKeys.all });
  });

  /**
   * Le texte refusé reste dans le champ (#339) : sans cette ligne, l'athlète croit sa réponse
   * partie (#922). Le message de l'API se dit tel quel ; une panne, un 429 ou un 500 n'en ont pas
   * de lisible, et retombent sur la phrase du fil.
   */
  it.each([
    ["le message de l'api", new ApiError(400, "Message trop long", null), "Message trop long"],
    ["une panne serveur", new ApiError(500, "Internal server error", null), "messages.sendError"],
    ["une panne réseau", new TypeError("Network request failed"), "messages.sendError"],
  ])("dit le refus d'une réponse : %s", (_, error, shown) => {
    mockSession(SESSION);
    mockReply(error);

    expect(renderRn(<SessionFeedbackScreen />).getByText(shown)).toBeTruthy();
  });

  // La frappe n'efface pas l'erreur : seul le prochain envoi le fait, en relançant la mutation.
  it("garde le refus affiché pendant qu'on reprend la réponse", () => {
    mockSession(SESSION);
    mockReply(new ApiError(400, "Message trop long", null));
    const { getByPlaceholderText, getByText } = renderRn(<SessionFeedbackScreen />);

    fireEvent.change(getByPlaceholderText("messages.placeholder"), {
      target: { value: "Plus court" },
    });

    expect(getByText("Message trop long")).toBeTruthy();
  });

  /** Hors ligne, la réponse attend le réseau sans échouer : la barre le dit (#948). */
  it("dit qu'une réponse envoyée hors ligne partira au retour du réseau", () => {
    mockSession(SESSION);
    mockReply(null, true);
    act(() => onlineManager.setOnline(false));
    try {
      expect(renderRn(<SessionFeedbackScreen />).getByText("common.awaitingNetwork")).toBeTruthy();
    } finally {
      act(() => onlineManager.setOnline(true));
    }
  });

  it("ne dit rien tant qu'aucune réponse n'a été refusée", () => {
    mockSession(SESSION);

    expect(renderRn(<SessionFeedbackScreen />).queryByText("messages.sendError")).toBeNull();
  });

  // SON débrief se répond en athlète, même sélecteur laissé sur « coach » (#343).
  it("répond en athlète", () => {
    renderRn(<SessionFeedbackScreen />);

    expect(vi.mocked(useFeedbackReply).mock.lastCall?.[1]).toBe("athlete");
  });

  /**
   * Le fil du coach DE CETTE SÉANCE (#599) : suivi par plusieurs coachs, l'athlète répond à celui
   * qui l'a programmée — et à personne tant que la séance ne l'a pas dit.
   */
  it("répond dans le fil du coach qui a programmé la séance", () => {
    renderRn(<SessionFeedbackScreen />);
    expect(useConversationWithCoach).toHaveBeenLastCalledWith(null);

    mockSession({ ...SESSION, coachId: "coach-1" } as ScheduledSessionDto);
    renderRn(<SessionFeedbackScreen />);
    expect(useConversationWithCoach).toHaveBeenLastCalledWith("coach-1");
  });

  // Une séance qu'il s'est programmée lui-même : le fil `(soi, soi)` n'existe pas, rien ne part.
  it("dit qu'il n'y a personne à qui répondre sur une séance auto-coachée", () => {
    mockSession({ ...SESSION, coachId: "athlete-1" } as ScheduledSessionDto);
    const { queryByPlaceholderText, queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(useConversationWithCoach).toHaveBeenLastCalledWith(null);
    expect(queryByText("feedback.reply.self")).not.toBeNull();
    expect(queryByPlaceholderText("messages.placeholder")).toBeNull();
  });

  it("montre l'erreur de chargement plutôt que le formulaire", () => {
    mockFeedback({ data: undefined, isError: true });
    const { queryByText } = renderRn(<SessionFeedbackScreen />);

    expect(queryByText("feedback.title")).toBeNull();
  });
});

/**
 * Le décompte se rappelle et part bloc par bloc (#722) : il accompagne le texte, dans le même
 * enregistrement.
 */
describe("SessionFeedbackScreen — le décompte accompagne le texte", () => {
  const checked = { "blk-1": { checked: [check(0)] } };

  it("sans séance chargée, le texte part SEUL : aucun décompte, plutôt qu'un objet vide", () => {
    renderRn(<SessionFeedbackScreen />);

    expect(FeedbackBlocksSection).not.toHaveBeenCalled();
    expect(textSectionProps()).not.toHaveProperty("blockTracking");
  });

  /**
   * Séance en retard ou en panne (réseau coupé), l'athlète écrit quand même : quand elle arrive
   * enfin, le champ ne doit pas être remonté ailleurs — ce qui effaçait sa frappe.
   */
  it("garde la frappe quand la séance arrive après coup", async () => {
    const actual = await vi.importActual<
      typeof import("@/feature/feedback/component/FeedbackTextSection")
    >("@/feature/feedback/component/FeedbackTextSection");
    vi.mocked(FeedbackTextSection).mockImplementation(actual.FeedbackTextSection);
    mockFeedback({ data: null });
    const { container, rerender } = renderRn(<SessionFeedbackScreen />);
    const field = container.querySelector("textarea");
    if (field == null) throw new Error("champ introuvable");
    fireEvent.change(field, { target: { value: "Doigts cuits" } });

    mockSession(SESSION);
    rerender(<SessionFeedbackScreen />);

    expect(FeedbackBlocksSection).toHaveBeenCalled();
    expect(container.querySelector("textarea")?.value).toBe("Doigts cuits");
  });

  it("rappelle les blocs, et envoie leur suivi avec le texte", () => {
    mockSession(SESSION);
    renderRn(<SessionFeedbackScreen />);

    expect(FeedbackBlocksSection).toHaveBeenCalled();
    // Rien en local : le suivi envoyé EST celui du serveur, aucun bloc suivi.
    expect(textSectionProps()).toMatchObject({
      blockTracking: { "blk-1": null, "blk-2": null, "blk-3": null },
      trackingDirty: false,
    });
  });

  /**
   * Une coche prise pendant la séance sur un bloc que le coach a retiré depuis : le serveur
   * refuserait TOUT le débrief (#311). Elle reste sur l'appareil, mais ne part pas (#490).
   */
  it("n'envoie pas le suivi d'un bloc que le coach a retiré depuis", async () => {
    storedItems.set(
      BLOCK_KEY,
      JSON.stringify({ ...checked, "blk-retire": { checked: [{ key: "z1", row: 0 }] } }),
    );
    mockSession(SESSION);
    renderRn(<SessionFeedbackScreen />);

    await waitFor(() => expect(textSectionProps().trackingDirty).toBe(true));
    expect(textSectionProps().blockTracking).toEqual(checked);
  });

  it("une coche posée dans le débrief part au prochain envoi", async () => {
    mockSession(SESSION);
    renderRn(<SessionFeedbackScreen />);

    const props = vi.mocked(FeedbackBlocksSection).mock.lastCall?.[0];
    act(() => props?.onToggle("blk-1", check(0)));

    await waitFor(() => expect(textSectionProps().blockTracking).toMatchObject(checked));
    expect(textSectionProps().trackingDirty).toBe(true);
  });

  it("une fois le débrief enregistré, le suivi local est effacé du disque", async () => {
    storedItems.set(BLOCK_KEY, JSON.stringify(checked));
    mockSession(SESSION);
    renderRn(<SessionFeedbackScreen />);
    await waitFor(() => expect(textSectionProps().trackingDirty).toBe(true));

    act(() => textSectionProps().onSaved?.(textSectionProps().blockTracking));

    // Le local a fait son travail : le garder ferait diverger les deux copies au prochain
    // chargement. L'écran redevient le miroir du serveur.
    expect(storedItems.has(BLOCK_KEY)).toBe(false);
    await waitFor(() => expect(textSectionProps().trackingDirty).toBe(false));
  });

  // Les cases restent actives pendant l'envoi : ce qui est coché entre-temps n'est pas parti (#499).
  it("une coche posée pendant l'envoi reste en local, à envoyer", async () => {
    storedItems.set(BLOCK_KEY, JSON.stringify(checked));
    mockSession(SESSION);
    renderRn(<SessionFeedbackScreen />);
    await waitFor(() => expect(textSectionProps().trackingDirty).toBe(true));
    const sent = textSectionProps().blockTracking;

    const props = vi.mocked(FeedbackBlocksSection).mock.lastCall?.[0];
    act(() => props?.onToggle("blk-1", check(1)));
    act(() => textSectionProps().onSaved?.(sent));

    expect(JSON.parse(storedItems.get(BLOCK_KEY) ?? "null")["blk-1"]).toEqual({
      checked: [check(0), check(1)],
    });
    expect(textSectionProps().trackingDirty).toBe(true);
  });
});

/**
 * L'écran de séance reste monté SOUS le débrief, sur la même pile (#346). Il est figuré ici par
 * sa lecture du suivi : le même hook, sur la même séance, avec le même distant.
 */
describe("SessionFeedbackScreen — l'écran de séance resté dessous", () => {
  async function sessionUnderneath() {
    const { result } = renderHook(() => useLocalBlockTracking("s-1", SESSION.blocks));
    // Deux séries cochées sur la séance, avant d'ouvrir le débrief.
    act(() => {
      result.current.toggle("blk-1", check(0));
      result.current.toggle("blk-1", check(1));
    });
    mockSession(SESSION);
    renderRn(<SessionFeedbackScreen />);
    await waitFor(() => expect(textSectionProps().trackingDirty).toBe(true));
    return result;
  }

  // Le débrief corrige : sa section de décompte coche la série suivante.
  function correctInFeedback() {
    const props = vi.mocked(FeedbackBlocksSection).mock.lastCall?.[0];
    act(() => props?.onToggle("blk-1", check(2)));
  }

  it("de retour sur la séance, la correction du débrief s'y voit", async () => {
    const session = await sessionUnderneath();

    correctInFeedback();

    expect(session.current.tracking["blk-1"]).toEqual({ checked: [check(0), check(1), check(2)] });
  });

  it("une coche sur la séance part de la correction, pas de l'ancien décompte", async () => {
    const session = await sessionUnderneath();
    correctInFeedback();

    act(() => session.current.toggle("blk-1", check(3)));

    expect(JSON.parse(storedItems.get(BLOCK_KEY) ?? "null")["blk-1"]).toEqual({
      checked: [check(0), check(1), check(2), check(3)],
    });
  });

  it("une fois le débrief enregistré, la séance redevient le miroir du serveur", async () => {
    const session = await sessionUnderneath();
    correctInFeedback();

    act(() => textSectionProps().onSaved?.(textSectionProps().blockTracking));
    expect(session.current.dirty).toBe(false);

    // La coche suivante part du serveur : l'ancien décompte local ne ressuscite pas.
    act(() => session.current.toggle("blk-1", check(1)));
    expect(JSON.parse(storedItems.get(BLOCK_KEY) ?? "null")["blk-1"]).toEqual({
      checked: [check(1)],
    });
  });
});
