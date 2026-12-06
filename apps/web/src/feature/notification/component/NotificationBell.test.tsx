import {
  type NotificationDto,
  NotificationEntityType,
  NotificationType,
  ReminderStatus,
  toReminderFeedId,
} from "@cmv/shared";
import { fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, onTestFinished, vi } from "vitest";
import { notificationApi } from "@/feature/notification/api";
import { reminderApi } from "@/feature/reminder/api";
import { renderInRoute } from "../../../../test/render";
import { NotificationBell } from "./NotificationBell";

/**
 * Les VRAIS hooks de la cloche, seul `api.ts` est bouchonné (« Tranché en #507 »). Les capacités
 * se pilotent par la session : c'est elles qui décident où mène une même notification.
 */
const session = vi.hoisted(() => ({
  user: { id: "u_1", name: "Camille", isCoach: true, isAthlete: false },
}));
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => ({ data: { user: session.user }, isPending: false }) },
}));
vi.mock("@/feature/notification/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/notification/api")>();
  return {
    ...actual,
    notificationApi: {
      ...actual.notificationApi,
      unreadCount: vi.fn(),
      list: vi.fn(),
      markRead: vi.fn(async () => undefined),
      markAllRead: vi.fn(async () => undefined),
    },
  };
});

// Le geste « fait » d'un rappel dû (#136) part par l'API des rappels, ses hooks restent les VRAIS.
vi.mock("@/feature/reminder/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/reminder/api")>();
  return { ...actual, reminderApi: { ...actual.reminderApi, updateStatus: vi.fn() } };
});

const BELL = "notification.open";

const notification = (
  over: Partial<NotificationDto> & Pick<NotificationDto, "id">,
): NotificationDto => ({
  type: NotificationType.PLAN_PUBLISHED,
  entityType: NotificationEntityType.PLAN,
  entityId: "pln_1",
  actorName: "Camille",
  subjectLabel: "Cycle bloc",
  subjectKey: null,
  readAt: null,
  createdAt: new Date().toISOString(),
  ...over,
});

const UNREAD_PLAN = notification({ id: "n_plan" });
const READ_MESSAGE = notification({
  id: "n_message",
  type: NotificationType.MESSAGE_RECEIVED,
  entityType: NotificationEntityType.CONVERSATION,
  entityId: "conv_1",
  readAt: "2026-09-01T08:00:00.000Z",
});

const DEFAULT_LIST = [UNREAD_PLAN, READ_MESSAGE];

function unread(count: number) {
  vi.mocked(notificationApi.unreadCount).mockResolvedValue({ count, coach: count, athlete: 0 });
}

// Une panne ne vaut que pour le premier appel : le réessai reçoit la liste par défaut.
async function mount(list: NotificationDto[] | Error = DEFAULT_LIST) {
  vi.mocked(notificationApi.list).mockResolvedValue(list instanceof Error ? DEFAULT_LIST : list);
  if (list instanceof Error) vi.mocked(notificationApi.list).mockRejectedValueOnce(list);
  return renderInRoute(<NotificationBell />, {
    path: "/",
    links: ["/plans/$planId", "/planning", "/messages"],
  });
}

async function openBell(view: Awaited<ReturnType<typeof mount>>) {
  await view.user.click(view.getByRole("button", { name: BELL }));
}

beforeEach(() => {
  vi.clearAllMocks();
  window.localStorage.clear();
  session.user = { id: "u_1", name: "Camille", isCoach: true, isAthlete: false };
  unread(2);
});

describe("NotificationBell — le badge", () => {
  it("compte les non-lus sans charger la liste", async () => {
    const { findByText, getByRole } = await mount();

    expect(await findByText("2")).toBeInTheDocument();
    expect(getByRole("button", { name: BELL })).toHaveAttribute("aria-expanded", "false");
    expect(notificationApi.list).not.toHaveBeenCalled();
  });

  // Au-delà, le chiffre exact n'apporte plus rien et déforme la pastille.
  it("plafonne l'affichage à 99+", async () => {
    unread(150);
    const { findByText } = await mount();

    expect(await findByText("99+")).toBeInTheDocument();
  });

  it("ne montre ni pastille ni « tout marquer lu » sans non-lu", async () => {
    unread(0);
    const view = await mount();
    await waitFor(() => expect(notificationApi.unreadCount).toHaveBeenCalled());

    await openBell(view);
    await view.findByText("notification.type.planPublished");

    expect(view.queryByText("0")).toBeNull();
    expect(view.queryByRole("button", { name: "notification.markAllRead" })).toBeNull();
  });
});

describe("NotificationBell — le panneau", () => {
  it("dit qu'il charge à l'ouverture", async () => {
    vi.mocked(notificationApi.list).mockReturnValue(new Promise(() => {}));
    const view = await renderInRoute(<NotificationBell />, { path: "/" });

    await openBell(view);

    expect(view.getByText("common.loading")).toBeInTheDocument();
  });

  it("dit la panne, puis relit la liste au réessai", async () => {
    const view = await mount(new Error("réseau"));
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: "common.retry" }));

    expect(await view.findByText("notification.type.planPublished")).toBeInTheDocument();
    expect(notificationApi.list).toHaveBeenCalledTimes(2);
  });

  it("dit qu'il n'y a rien", async () => {
    const view = await mount([]);
    await openBell(view);

    expect(await view.findByText("notification.empty")).toBeInTheDocument();
  });

  it("distingue le non-lu d'une pastille", async () => {
    const view = await mount();
    await openBell(view);

    const [planRow, messageRow] = await view.findAllByRole("listitem");
    expect(planRow?.querySelector(".bg-cmv-accent")).not.toBeNull();
    expect(messageRow?.querySelector(".bg-cmv-accent")).toBeNull();
  });

  // Acteur introuvable, sujet absent : la ligne se rend quand même, sans trou.
  it("rend une ligne dont l'acteur et le sujet manquent", async () => {
    const view = await mount([notification({ id: "n_1", actorName: null, subjectLabel: null })]);
    await openBell(view);

    expect(await view.findByText("notification.type.planPublished")).toBeInTheDocument();
  });

  it.each([
    ["Échap", async (view: Awaited<ReturnType<typeof mount>>) => view.user.keyboard("{Escape}")],
    [
      "le fond",
      async (view: Awaited<ReturnType<typeof mount>>) =>
        view.user.click(view.getByRole("button", { name: "common.close" })),
    ],
    [
      "la cloche",
      async (view: Awaited<ReturnType<typeof mount>>) =>
        view.user.click(view.getByRole("button", { name: BELL })),
    ],
  ])("se referme par %s", async (_how, close) => {
    const view = await mount();
    await openBell(view);
    await view.findByText("notification.title");

    await close(view);

    expect(view.queryByText("notification.title")).toBeNull();
  });

  it("reste ouvert sur une autre touche", async () => {
    const view = await mount();
    await openBell(view);

    await view.user.keyboard("a");

    expect(view.getByText("notification.title")).toBeInTheDocument();
  });
});

describe("NotificationBell — le clic", () => {
  // Marquée lue au CLIC, et tout le cache périmé : ce qui est affiché ne l'est plus.
  it("marque lue, périme tout, et mène à sa cible", async () => {
    session.user = { id: "u_2", name: "Léa", isCoach: false, isAthlete: true };
    const view = await mount();
    await openBell(view);
    const invalidate = vi.spyOn(view.queryClient, "invalidateQueries");

    await view.user.click(await view.findByRole("button", { name: /planPublished/ }));

    expect(notificationApi.markRead).toHaveBeenCalledWith("n_plan", expect.anything());
    expect(invalidate).toHaveBeenCalledWith();
    await waitFor(() => expect(view.router.state.location.pathname).toBe("/planning"));
    expect(view.queryByText("notification.title")).toBeNull();
  });

  it("ne remarque pas une notification déjà lue", async () => {
    const view = await mount();
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: /messageReceived/ }));

    await waitFor(() => expect(view.router.state.location.pathname).toBe("/messages"));
    expect(notificationApi.markRead).not.toHaveBeenCalled();
  });

  /**
   * Un cycle diffusé se lit en athlète (#344) : un compte qui cumule, cliquant depuis l'accueil du
   * coach, va à son planning — pas au builder, où la capacité coach l'envoyait.
   */
  it("mène au planning un compte qui cumule, même depuis l'espace coach", async () => {
    session.user = { id: "u_3", name: "Sam", isCoach: true, isAthlete: true };
    const view = await mount();
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: /planPublished/ }));

    await waitFor(() => expect(view.router.state.location.pathname).toBe("/planning"));
  });

  it("reste sur place pour une notification sans destination", async () => {
    const view = await mount([
      notification({
        id: "n_declined",
        type: NotificationType.INVITATION_DECLINED,
        entityType: NotificationEntityType.INVITATION,
      }),
    ]);
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: /invitationDeclined/ }));

    expect(notificationApi.markRead).toHaveBeenCalled();
    expect(view.router.state.location.pathname).toBe("/");
  });

  it("dit l'échec du marquage", async () => {
    vi.mocked(notificationApi.markRead).mockRejectedValueOnce(new Error("réseau"));
    const view = await mount();
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: /planPublished/ }));

    expect(await view.findByRole("status")).toHaveTextContent("common.error");
  });

  it("solde tout d'un geste, puis relit le badge", async () => {
    const view = await mount();
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: "notification.markAllRead" }));

    expect(notificationApi.markAllRead).toHaveBeenCalled();
    await waitFor(() => expect(notificationApi.unreadCount).toHaveBeenCalledTimes(2));
  });

  it("dit l'échec du marquage global", async () => {
    vi.mocked(notificationApi.markAllRead).mockRejectedValueOnce(new Error("réseau"));
    const view = await mount();
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: "notification.markAllRead" }));

    expect(await view.findByRole("status")).toHaveTextContent("common.error");
  });
});

describe("NotificationBell — les rappels dus", () => {
  const DUE_REMINDER = notification({
    id: toReminderFeedId("r_1"),
    type: NotificationType.REMINDER_DUE,
    subjectLabel: "Relancer Léa",
  });
  const MARK_DONE = "reminder.markDone";

  // Seul un rappel dû se solde ou se repousse : une notification ordinaire n'a pas d'échéance.
  it("offre de marquer fait et de repousser un rappel dû, et lui seul", async () => {
    const view = await mount([DUE_REMINDER, READ_MESSAGE]);
    await openBell(view);

    const [reminderRow, messageRow] = await view.findAllByRole("listitem");
    expect(reminderRow?.textContent).toContain(MARK_DONE);
    expect(reminderRow?.textContent).toContain("reminder.snooze.label");
    expect(messageRow?.textContent).not.toContain(MARK_DONE);
    expect(messageRow?.textContent).not.toContain("reminder.snooze.label");
  });

  /**
   * Le geste solde le RAPPEL, par son id de table extrait de l'entrée (#136) : il n'ouvre pas sa
   * cible, ne marque pas l'entrée lue, et laisse le panneau ouvert — c'est la relecture du centre,
   * invalidé par la mutation, qui retire l'entrée.
   */
  it("marque fait le rappel dû sans l'ouvrir, et l'entrée quitte le centre", async () => {
    vi.mocked(reminderApi.updateStatus).mockResolvedValue({
      id: "r_1",
      status: ReminderStatus.DONE,
    } as never);
    const view = await mount([DUE_REMINDER, READ_MESSAGE]);
    await openBell(view);
    vi.mocked(notificationApi.list).mockResolvedValue([READ_MESSAGE]);

    await view.user.click(await view.findByRole("button", { name: MARK_DONE }));

    expect(reminderApi.updateStatus).toHaveBeenCalledWith("r_1", { status: ReminderStatus.DONE });
    await waitFor(() => expect(view.queryByRole("button", { name: MARK_DONE })).toBeNull());
    expect(await view.findAllByRole("listitem")).toHaveLength(1);
    expect(notificationApi.markRead).not.toHaveBeenCalled();
    expect(view.router.state.location.pathname).toBe("/");
  });

  /**
   * Chaque geste a sa mutation : sans verrou commun, un report parti après « fait » redatait un
   * rappel déjà soldé, et un second « fait » partait avant que l'entrée ne quitte le centre.
   */
  it("ferme les deux gestes du rappel tant que « fait » est en route", async () => {
    vi.mocked(reminderApi.updateStatus).mockReturnValue(new Promise(() => undefined));
    const view = await mount([DUE_REMINDER]);
    await openBell(view);
    await view.user.click(await view.findByRole("button", { name: "reminder.snooze.label" }));

    await view.user.click(view.getByRole("button", { name: MARK_DONE }));

    await waitFor(() => expect(view.getByRole("button", { name: MARK_DONE })).toBeDisabled());
    expect(view.getByRole("button", { name: "reminder.snooze.TOMORROW" })).toBeDisabled();
  });

  it("dit l'échec du marquage, et garde le rappel dans le centre", async () => {
    vi.mocked(reminderApi.updateStatus).mockRejectedValueOnce(new Error("réseau"));
    const view = await mount([DUE_REMINDER, READ_MESSAGE]);
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: MARK_DONE }));

    expect(await view.findByRole("status")).toHaveTextContent("common.error");
    expect(view.getByRole("button", { name: MARK_DONE })).toBeEnabled();
  });
});

describe("NotificationBell — le filtre par catégorie (#694)", () => {
  const chip = (view: Awaited<ReturnType<typeof mount>>, name: string) =>
    view.findByRole("button", { name });

  // Un Coach seul : ni « Facturation » ni « Planification », qu'il ne reçoit pas.
  it("n'offre que les catégories que le compte reçoit", async () => {
    const view = await mount();
    await openBell(view);

    expect(await chip(view, "notification.category.all")).toHaveAttribute("aria-pressed", "true");
    expect(view.getByRole("button", { name: "notification.category.reminder" })).toBeVisible();
    expect(view.queryByRole("button", { name: "notification.category.billing" })).toBeNull();
    expect(view.queryByRole("button", { name: "notification.category.planning" })).toBeNull();
  });

  it("demande la catégorie à l'API, et solde seulement elle", async () => {
    const view = await mount();
    await openBell(view);

    await view.user.click(await chip(view, "notification.category.feedback"));
    await waitFor(() => expect(notificationApi.list).toHaveBeenLastCalledWith("FEEDBACK"));
    await view.user.click(await view.findByRole("button", { name: "notification.markAllRead" }));

    expect(notificationApi.markAllRead).toHaveBeenCalledWith("FEEDBACK", expect.anything());
  });

  it("dit le vide d'une catégorie, sans offrir de solder ce qui est déjà lu", async () => {
    const view = await mount();
    await openBell(view);
    vi.mocked(notificationApi.list).mockResolvedValue([READ_MESSAGE]);

    await view.user.click(await chip(view, "notification.category.message"));
    await view.findByText("notification.type.messageReceived");
    expect(view.queryByRole("button", { name: "notification.markAllRead" })).toBeNull();

    vi.mocked(notificationApi.list).mockResolvedValue([]);
    await view.user.click(await chip(view, "notification.category.reminder"));
    expect(await view.findByText("notification.emptyCategory")).toBeInTheDocument();
  });

  // Le badge compte tout : un filtre retenu afficherait « 2 » sur la cloche et une liste vide.
  it("revient à « Toutes » à la réouverture", async () => {
    const view = await mount();
    await openBell(view);
    await view.user.click(await chip(view, "notification.category.feedback"));

    await openBell(view);
    await openBell(view);

    expect(await chip(view, "notification.category.all")).toHaveAttribute("aria-pressed", "true");
    expect(notificationApi.list).toHaveBeenLastCalledWith(null);
  });

  // Un compte Entreprise ne reçoit rien : pas de rangée de filtres du tout.
  it("ne montre aucun filtre à qui n'a rien à filtrer", async () => {
    session.user = { id: "u_1", name: "Camille", isCoach: false, isAthlete: false };
    const view = await mount([]);
    await openBell(view);

    await view.findByText("notification.empty");
    expect(view.queryByRole("button", { name: "notification.category.all" })).toBeNull();
  });
});

describe("NotificationBell — le panneau réglable (#695)", () => {
  const STORAGE_KEY = "cimavia-notification-panel";
  const TO_SIDE = "notification.layout.side";
  const TO_POPOVER = "notification.layout.popover";
  // Les deux conteneurs sont des dialogues du même nom : seul le latéral est MODAL (#931).
  const sidePanel = (view: Awaited<ReturnType<typeof mount>>) =>
    view
      .queryAllByRole("dialog", { name: "notification.title" })
      .find((dialog) => dialog.getAttribute("aria-modal") === "true") ?? null;
  const stored = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY) ?? "null");

  // jsdom ne place rien : la cloche est posée en haut à droite d'une fenêtre de 1024 × 768.
  function placeBell() {
    const spy = vi
      .spyOn(HTMLElement.prototype, "getBoundingClientRect")
      .mockReturnValue({ right: 1000, bottom: 60 } as DOMRect);
    onTestFinished(() => spy.mockRestore());
  }

  it("s'ouvre en panneau latéral, et s'en souvient", async () => {
    const view = await mount();
    await openBell(view);
    await view.user.click(await view.findByRole("button", { name: TO_SIDE }));

    expect(sidePanel(view)).toBeInTheDocument();
    expect(await view.findByText("notification.type.planPublished")).toBeInTheDocument();
    // Le clavier reprend où il était : sur la bascule, passée dans l'autre conteneur.
    expect(view.getByRole("button", { name: TO_POPOVER })).toHaveFocus();
    expect(stored()).toMatchObject({ mode: "side" });

    view.unmount();
    const again = await mount();
    await openBell(again);
    expect(sidePanel(again)).toBeInTheDocument();
  });

  it("revient au panneau compact", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: "side" }));
    const view = await mount();
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: TO_POPOVER }));

    expect(sidePanel(view)).toBeNull();
    expect(view.getByText("notification.title")).toBeInTheDocument();
  });

  // Échap passe alors par la pile de CmvPanel : un seul des deux écouteurs répond.
  it("se referme par Échap en panneau latéral", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: "side" }));
    const view = await mount();
    await openBell(view);
    await view.findByText("notification.type.planPublished");

    await view.user.keyboard("{Escape}");

    expect(sidePanel(view)).toBeNull();
  });

  it("se referme au clic sur une notification en panneau latéral", async () => {
    session.user = { id: "u_2", name: "Léa", isCoach: false, isAthlete: true };
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: "side" }));
    const view = await mount();
    await openBell(view);

    await view.user.click(await view.findByRole("button", { name: /planPublished/ }));

    await waitFor(() => expect(view.router.state.location.pathname).toBe("/planning"));
    expect(sidePanel(view)).toBeNull();
  });

  // Changer de conteneur n'est pas rouvrir : le filtre choisi reste.
  it("garde le filtre en changeant de conteneur", async () => {
    const view = await mount();
    await openBell(view);
    await view.user.click(
      await view.findByRole("button", { name: "notification.category.feedback" }),
    );

    await view.user.click(view.getByRole("button", { name: TO_SIDE }));

    expect(
      await view.findByRole("button", { name: "notification.category.feedback" }),
    ).toHaveAttribute("aria-pressed", "true");
  });

  it("s'agrandit par son coin, et s'en souvient", async () => {
    placeBell();
    const view = await mount();
    await openBell(view);
    const corner = await view.findByRole("separator");

    corner.focus();
    await view.user.keyboard("{ArrowLeft}{ArrowDown}");

    expect(corner).toHaveAttribute("aria-valuenow", "336");
    expect(stored()).toMatchObject({ popover: { width: 336, height: 400 } });
  });

  // Sorti par un portail en fin de page : le focus y entre, puis revient à la cloche.
  it("prend le focus à l'ouverture, et le rend à la cloche", async () => {
    const view = await mount();
    await openBell(view);

    expect(await view.findByRole("dialog", { name: "notification.title" })).toHaveFocus();
    await view.user.keyboard("{Escape}");
    expect(view.getByRole("button", { name: BELL })).toHaveFocus();
  });

  // Dans le bandeau `sticky z-20`, un en-tête de tableau collant passait par-dessus.
  it("s'ouvre hors du bandeau qui porte la cloche", async () => {
    const view = await mount();
    await openBell(view);
    const corner = await view.findByRole("separator");

    expect(view.getByRole("button", { name: BELL }).parentElement?.contains(corner)).toBe(false);
  });

  // Glisser re-rendrait la liste et réécrirait le stockage à chaque mouvement : seul le
  // relâchement retient la taille.
  it("ne retient la taille qu'au relâchement", async () => {
    placeBell();
    const view = await mount();
    await openBell(view);
    const corner = await view.findByRole("separator");

    fireEvent.pointerDown(corner, {
      button: 0,
      buttons: 1,
      pointerId: 1,
      clientX: 600,
      clientY: 0,
    });
    fireEvent.pointerMove(corner, { buttons: 1, pointerId: 1, clientX: 500, clientY: 50 });
    expect(corner).toHaveAttribute("aria-valuenow", "420");
    expect(stored()).toMatchObject({ popover: null });

    fireEvent.pointerUp(corner, { pointerId: 1 });
    expect(stored()).toMatchObject({ popover: { width: 420, height: 434 } });
  });

  // Enregistrée sur un grand écran : la cloche finit à 1000 px, la fenêtre à 768 px de haut.
  it("ramène une taille trop grande à la fenêtre", async () => {
    placeBell();
    window.localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({ mode: "popover", popover: { width: 2400, height: 1400 } }),
    );
    const view = await mount();
    await openBell(view);

    expect(await view.findByRole("separator")).toHaveAttribute("aria-valuenow", "984");
    expect(stored()).toMatchObject({ popover: { width: 2400, height: 1400 } });
  });

  it("règle la largeur du panneau latéral par son bord", async () => {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ mode: "side" }));
    const view = await mount();
    await openBell(view);
    const edge = await view.findByRole("separator");

    expect(edge).toHaveAttribute("aria-valuenow", "576");
    edge.focus();
    await view.user.keyboard("{ArrowLeft}");

    expect(stored()).toMatchObject({ mode: "side", sideWidth: 592 });
  });

  // Navigation privée, politique du navigateur : la cloche marche, à sa taille d'origine.
  it("s'ouvre sans stockage, et bascule quand même", async () => {
    const getItem = vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    const setItem = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("SecurityError");
    });
    onTestFinished(() => {
      getItem.mockRestore();
      setItem.mockRestore();
    });
    const view = await mount();
    await openBell(view);

    expect(await view.findByText("notification.title")).toBeInTheDocument();
    await view.user.click(view.getByRole("button", { name: TO_SIDE }));
    expect(sidePanel(view)).toBeInTheDocument();
  });
});
