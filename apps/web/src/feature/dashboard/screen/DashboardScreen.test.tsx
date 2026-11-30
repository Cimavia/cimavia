import {
  type CoachAthleteDto,
  type CoachFeedbackCountsDto,
  type ConversationDto,
  type InvoiceDto,
  InvoiceStatus,
  MyAccessLevel,
  mondayOfIsoWeek,
  type PendingOrganizationInvitationDto,
  PlanStatus,
  type PlanSummaryDto,
  shiftIsoDate,
  todayIsoDate,
} from "@cmv/shared";
import { fireEvent, waitFor, within } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { accountApi } from "@/feature/athlete/api";
import { organizationApi } from "@/feature/company/api";
import { coachFeedbackApi } from "@/feature/feedback/api";
import { invoiceApi } from "@/feature/invoice/api";
import { messageApi } from "@/feature/message/api";
import { notificationApi } from "@/feature/notification/api";
import { listPlans } from "@/feature/plan/api";
import { reminderApi } from "@/feature/reminder/api";
import { renderInRoute } from "../../../../test/render";
import { DashboardScreen } from "./DashboardScreen";

/**
 * Les VRAIS hooks des sept sources, seuls leurs `api.ts` sont bouchonnés (« Tranché en #507 ») :
 * ce qui s'éprouve ici est ce que l'écran fait de réponses et de pannes RÉELLES — lesquelles il
 * rejoue, ce qu'il tait, ce qu'il n'invente pas.
 */
vi.mock("@/feature/athlete/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/athlete/api")>();
  return {
    ...actual,
    accountApi: {
      ...actual.accountApi,
      listAthletes: vi.fn(),
      getAthleteSheet: vi.fn(async () => null),
      listInvitations: vi.fn(async () => []),
    },
  };
});
vi.mock("@/feature/company/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/company/api")>();
  return {
    ...actual,
    organizationApi: {
      ...actual.organizationApi,
      myInvitations: vi.fn(),
      acceptInvitation: vi.fn(async () => undefined),
      declineInvitation: vi.fn(async () => undefined),
    },
  };
});
vi.mock("@/feature/plan/api", async (importOriginal) => ({
  ...(await importOriginal<typeof import("@/feature/plan/api")>()),
  listPlans: vi.fn(),
}));
vi.mock("@/feature/feedback/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/feedback/api")>();
  return { ...actual, coachFeedbackApi: { ...actual.coachFeedbackApi, counts: vi.fn() } };
});
vi.mock("@/feature/invoice/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/invoice/api")>();
  return { ...actual, invoiceApi: { ...actual.invoiceApi, list: vi.fn() } };
});
vi.mock("@/feature/message/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/message/api")>();
  return { ...actual, messageApi: { ...actual.messageApi, listConversations: vi.fn() } };
});
vi.mock("@/feature/reminder/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/reminder/api")>();
  return { ...actual, reminderApi: { ...actual.reminderApi, summary: vi.fn() } };
});
vi.mock("@/feature/notification/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/notification/api")>();
  return { ...actual, notificationApi: { ...actual.notificationApi, unreadCount: vi.fn() } };
});
const COACH_SESSION = {
  user: { id: "coach_1", name: "Camille", isCoach: true, isAthlete: false },
};
const sessionMock = vi.hoisted(() => vi.fn());
vi.mock("@/shared/lib/auth", () => ({
  authClient: { useSession: () => ({ data: sessionMock() }) },
}));
vi.mock("@/feature/shell", async () => ({
  AppShell: (await import("../../../../test/app-shell")).StubAppShell,
}));

const TODAY = todayIsoDate();
const THIS_MONDAY = mondayOfIsoWeek(TODAY) ?? TODAY;
const weeksFrom = (weeks: number) => shiftIsoDate(THIS_MONDAY, weeks * 7) ?? THIS_MONDAY;

const athlete = (athleteId: string, athleteName: string) =>
  ({ athleteId, athleteName, isSelf: false }) as CoachAthleteDto;

const LEA = athlete("ath_lea", "Léa Moreau");
const NOAH = athlete("ath_noah", "Noah Fontaine");

const plan = (athleteId: string, startDate: string, weekCount = 4) =>
  ({
    id: `pln_${athleteId}_${startDate}`,
    athleteId,
    title: `Cycle de ${athleteId}`,
    startDate,
    weekCount,
    status: PlanStatus.PUBLISHED,
  }) as PlanSummaryDto;

// Un débrief de Léa à lire, compté par l'API (#201) : la boîte paginée ne le dirait plus.
const FEEDBACK_COUNTS: CoachFeedbackCountsDto = {
  toProcess: 1,
  unread: 1,
  byAthlete: [{ athleteId: "ath_lea", unread: 1, oldestUnreadId: "fb_1" }],
};

// Échue depuis longtemps : la facture la plus récente de Léa est EN RETARD.
const OVERDUE = {
  id: "inv_1",
  athleteId: "ath_lea",
  status: InvoiceStatus.PENDING,
  issuedAt: "2026-01-01T10:00:00.000Z",
  dueDate: "2026-01-15",
} as InvoiceDto;

// Le fil DIRECT avec Léa (#611) : seul son participant et ses non-lus comptent ici.
const CONVERSATION = {
  kind: "DIRECT",
  participants: [{ userId: "ath_lea", name: "Léa", capability: "athlete", lastReadAt: null }],
  unreadCount: 2,
} as ConversationDto;

const LINKS = ["/feedbacks", "/reminders", "/invoices", "/messages", "/plans"];

type Sources = {
  athletes?: CoachAthleteDto[] | Error;
  plans?: PlanSummaryDto[] | Error;
  invoices?: InvoiceDto[] | Error;
  conversations?: ConversationDto[] | Error;
  organizationInvitations?: PendingOrganizationInvitationDto[] | Error;
};

function answer(fn: unknown, value: unknown) {
  const mock = vi.mocked(fn as () => Promise<unknown>);
  if (value instanceof Error) mock.mockRejectedValue(value);
  else mock.mockResolvedValue(value);
}

async function mount(sources: Sources = {}, search: Record<string, string> = {}) {
  answer(accountApi.listAthletes, sources.athletes ?? [LEA, NOAH]);
  answer(listPlans, sources.plans ?? [plan("ath_lea", THIS_MONDAY)]);
  answer(invoiceApi.list, sources.invoices ?? [OVERDUE]);
  answer(coachFeedbackApi.counts, FEEDBACK_COUNTS);
  answer(messageApi.listConversations, sources.conversations ?? [CONVERSATION]);
  answer(reminderApi.summary, { dueCount: 0 });
  answer(notificationApi.unreadCount, { count: 5, coach: 5, athlete: 0 });
  answer(organizationApi.myInvitations, sources.organizationInvitations ?? []);

  const view = await renderInRoute(<DashboardScreen />, { path: "/", search, links: LINKS });
  // Les tuiles répondent toutes : la dernière source à arriver est la liste d'athlètes.
  await view.findByText("dashboard.section.todo");
  return view;
}

/** La tuile dont le libellé est `label` — une carte, bouton si elle mène quelque part. */
async function tile(view: Awaited<ReturnType<typeof mount>>, label: string) {
  const labelNode = await view.findByText(label);
  const card = labelNode.parentElement;
  if (card == null) throw new Error(`tuile ${label} introuvable`);
  return within(card);
}

beforeEach(() => {
  vi.clearAllMocks();
  sessionMock.mockReturnValue(COACH_SESSION);
});

describe("DashboardScreen — les tuiles", () => {
  it("chiffre ce qui attend, et colore la tuile qui a vraiment quelque chose à signaler", async () => {
    const view = await mount();

    const feedback = await tile(view, "dashboard.tiles.feedback");
    await waitFor(() => expect(feedback.getByText("1")).toHaveClass("text-cmv-warning-on"));
    const overdue = await tile(view, "dashboard.tiles.overdueInvoices");
    expect(overdue.getByText("1")).toHaveClass("text-cmv-error-on");
  });

  // La couleur marque l'EXCEPTION (#37) : un « 0 » en ambre crierait au loup.
  it("laisse neutre une tuile à traiter qui n'a rien à traiter", async () => {
    const view = await mount();

    const reminders = await tile(view, "dashboard.tiles.remindersDue");
    await waitFor(() => expect(reminders.getByText("0")).toHaveClass("text-cmv-text-hi"));
  });

  it("mène de la tuile à ce qu'elle annonce", async () => {
    const view = await mount();

    await view.user.click(await view.findByText("dashboard.tiles.remindersDue"));

    expect(view.router.state.location.pathname).toBe("/reminders");
  });

  /**
   * Le retour du Coach bêta (#703) : rien ne distinguait à l'œil les tuiles qui ouvrent un écran
   * de celles qui ne font qu'informer. Le chevron est posé par la carte cliquable elle-même.
   */
  it.each([
    "dashboard.tiles.feedback",
    "dashboard.tiles.remindersDue",
    "dashboard.tiles.overdueInvoices",
  ])("marque comme ouvrante la tuile à traiter %s", async (label) => {
    const view = await mount();

    // `toBeInstanceOf` et non `not.toBeNull` : une tuile qui ne serait pas un bouton donnerait
    // `undefined`, que `not.toBeNull` laisserait passer.
    const card = (await view.findByText(label)).closest("button");
    expect(card?.querySelector("svg")).toBeInstanceOf(SVGElement);
  });

  // Sur la section entière, pas tuile par tuile : un sélecteur calé sur la profondeur du DOM
  // passerait à vide dès qu'un conteneur s'ajouterait.
  it("laisse inertes les tuiles de vue d'ensemble", async () => {
    const view = await mount();

    const section = (await view.findByText("dashboard.section.overview")).closest("section");
    if (section == null) throw new Error("section « vue d'ensemble » introuvable");
    expect(within(section).getByText("dashboard.tiles.athletes")).toBeInTheDocument();
    expect(within(section).queryByRole("button")).toBeNull();
    expect(section.querySelector("svg")).toBeNull();
  });

  it("montre la vue d'ensemble telle que les sources l'ont servie", async () => {
    const view = await mount();

    const athletes = await tile(view, "dashboard.tiles.athletes");
    await waitFor(() => expect(athletes.getByText("2")).toBeInTheDocument());
    const notifications = await tile(view, "dashboard.tiles.notifications");
    await waitFor(() => expect(notifications.getByText("5")).toBeInTheDocument());
  });
});

/**
 * Sept requêtes, donc sept pannes possibles — et le « — » d'une tuile ne distingue pas une panne
 * d'un chargement. Sans le bandeau, une API injoignable se lirait « rien à traiter ».
 */
describe("DashboardScreen — une source en panne", () => {
  it("dit la panne, tait la tuile concernée et garde lisibles celles qui ont répondu", async () => {
    const view = await mount({ invoices: new Error("réseau") });

    expect(await view.findByText("dashboard.error.title")).toBeInTheDocument();
    const overdue = await tile(view, "dashboard.tiles.overdueInvoices");
    expect(overdue.getByText("—")).toBeInTheDocument();
    const feedback = await tile(view, "dashboard.tiles.feedback");
    expect(feedback.getByText("1")).toBeInTheDocument();
  });

  it("ne rejoue que la source en échec", async () => {
    const view = await mount({ invoices: new Error("réseau") });
    await view.findByText("dashboard.error.title");
    vi.mocked(invoiceApi.list).mockClear();
    vi.mocked(accountApi.listAthletes).mockClear();

    await view.user.click(view.getByRole("button", { name: "common.retry" }));

    await waitFor(() => expect(invoiceApi.list).toHaveBeenCalledOnce());
    expect(accountApi.listAthletes).not.toHaveBeenCalled();
  });

  // Un tableau vide laisserait croire que le coach n'a aucun athlète.
  it("ne monte pas le tableau quand la liste des athlètes manque", async () => {
    const view = await mount({ athletes: new Error("réseau") });

    await view.findByText("dashboard.error.title");
    expect(view.queryByText("dashboard.section.athletes")).toBeNull();
    expect(view.queryByText("athlete.empty.title")).toBeNull();
  });
});

describe("DashboardScreen — le tableau de suivi", () => {
  it("donne à chaque colonne sa destination, et la dit en clair", async () => {
    const view = await mount();

    await view.findByText("Léa Moreau");
    expect(view.getByRole("link", { name: "1" })).toHaveAttribute(
      "href",
      "/feedbacks?feedback=fb_1",
    );
    expect(view.getByRole("link", { name: "2" })).toHaveAttribute(
      "href",
      "/messages?athlete=ath_lea&as=coach",
    );
    expect(view.getByText("invoice.status.overdue")).toBeInTheDocument();
    expect(view.getByText("dashboard.table.weekProgress")).toBeInTheDocument();
  });

  // Les bornes vivent dans `unreadCountTone` (@cmv/shared) ; ici, que chaque palier ait sa couleur.
  it.each([
    [12, "text-cmv-warning-on"],
    [25, "text-cmv-error-on"],
    [45, "text-cmv-violet-on"],
  ])("écrit %i messages non lus dans la couleur de leur palier (%s)", async (count, tone) => {
    const view = await mount({ conversations: [{ ...CONVERSATION, unreadCount: count }] });

    await view.findByText("Léa Moreau");
    expect(view.getByRole("link", { name: String(count) })).toHaveClass(tone);
  });

  // Le Coach bêta veut voir que tout est lu (#705) : `0` est vert — dérogation assumée à #37.
  it("écrit en vert le peu ou rien à lire, 0 compris", async () => {
    const view = await mount();

    await view.findByText("Léa Moreau");
    expect(view.getByRole("link", { name: "1" })).toHaveClass("text-cmv-success-on");
    const zeros = view.getAllByRole("link", { name: "0" });
    expect(zeros).toHaveLength(2);
    for (const zero of zeros) expect(zero).toHaveClass("text-cmv-success-on");
  });

  // Proposer d'ouvrir ce qu'on n'a pas pu lire serait mentir deux fois : « — », et aucun lien.
  it("tait sans lien la colonne dont la source est en panne", async () => {
    const view = await mount({ conversations: new Error("réseau") });

    await view.findByText("Léa Moreau");
    expect(view.queryByRole("link", { name: "2" })).toBeNull();
    expect(
      view.getAllByRole("link").some((link) => link.getAttribute("href")?.startsWith("/messages")),
    ).toBe(false);
  });

  it("propose un cycle à l'athlète qui n'en a pas", async () => {
    const view = await mount();

    await view.findByText("Noah Fontaine");
    expect(view.getByRole("link", { name: "dashboard.table.createPlan" })).toBeInTheDocument();
  });

  // « Fini » et « commence lundi » sont contraires : un seul appelle un geste du coach.
  it("date le cycle clos et le cycle à venir, sans leur prêter une progression", async () => {
    const view = await mount({
      plans: [plan("ath_lea", weeksFrom(-8)), plan("ath_noah", weeksFrom(2))],
    });

    expect(await view.findByText("dashboard.table.planEnded")).toBeInTheDocument();
    expect(view.getByText("dashboard.table.planUpcoming")).toBeInTheDocument();
    expect(view.queryByText("dashboard.table.weekProgress")).toBeNull();
  });

  it("nomme le propriétaire du cycle courant quand il est à un autre Coach (#607)", async () => {
    const shared = {
      ...plan("ath_lea", THIS_MONDAY),
      coachName: "M",
      myAccess: { level: MyAccessLevel.WRITE, via: { id: "org_f", name: "F" } },
    };
    const view = await mount({ plans: [shared] });

    expect(await view.findByText("library.access.sharedBy")).toBeInTheDocument();
  });

  /**
   * Cycles illisibles : `plan` vaut `null` pour TOUT LE MONDE. Proposer d'en créer, ou filtrer
   * « Sans plan », annoncerait l'écurie entière comme étant à planifier.
   */
  it("ne propose ni cycle ni filtre de cycle quand les cycles n'ont pas pu être lus", async () => {
    const view = await mount({ plans: new Error("réseau") }, { filter: "NO_PLAN" });

    await view.findByText("Noah Fontaine");
    expect(view.getByText("Léa Moreau")).toBeInTheDocument();
    expect(view.queryByRole("link", { name: "dashboard.table.createPlan" })).toBeNull();
    expect(view.queryByRole("button", { name: "dashboard.table.filter.NO_PLAN" })).toBeNull();
  });

  it("arrive filtré quand l'url le dit, et compte ce qui reste", async () => {
    const view = await mount({}, { filter: "NO_PLAN" });

    await view.findByText("Noah Fontaine");
    expect(view.queryByText("Léa Moreau")).toBeNull();
    expect(view.getByText("dashboard.table.matchCount")).toBeInTheDocument();
  });

  // Le compte redirait la tuile « Athlètes suivis », 300 px plus haut.
  it("ne compte pas les lignes d'une liste entière", async () => {
    const view = await mount();

    await view.findByText("Noah Fontaine");
    expect(view.queryByText("dashboard.table.matchCount")).toBeNull();
  });

  it("écrit la recherche et le filtre dans l'url, sans « Tous » qui est le défaut", async () => {
    const view = await mount();
    await view.findByText("Noah Fontaine");

    await view.user.type(view.getByLabelText("dashboard.table.searchLabel"), "no");
    await view.user.click(view.getByRole("button", { name: "dashboard.table.filter.NO_PLAN" }));
    expect(view.router.state.location.search).toMatchObject({ q: "no", filter: "NO_PLAN" });

    await view.user.click(view.getByRole("button", { name: "dashboard.table.filter.ALL" }));
    expect(view.router.state.location.search).not.toHaveProperty("filter");
  });

  // Le routeur navigue dans une transition : un filtre qui recopierait la recherche du dernier rendu
  // la ramènerait à une frappe d'avant (#734).
  it("garde toute la recherche tapée quand un filtre est choisi juste après", async () => {
    const view = await mount();
    await view.findByText("Noah Fontaine");

    // `fireEvent`, synchrone : le clic part avant que la frappe ne soit rendue.
    fireEvent.change(view.getByLabelText("dashboard.table.searchLabel"), {
      target: { value: "noa" },
    });
    fireEvent.click(view.getByRole("button", { name: "dashboard.table.filter.NO_PLAN" }));

    await waitFor(() => expect(view.router.state.status).toBe("idle"));
    expect(view.router.state.location.search).toMatchObject({ q: "noa", filter: "NO_PLAN" });
  });

  it("efface la recherche de l'url plutôt que d'y laisser une chaîne vide", async () => {
    const view = await mount({}, { q: "n" });
    await view.findByText("Noah Fontaine");

    await view.user.clear(view.getByLabelText("dashboard.table.searchLabel"));

    expect(view.router.state.location.search).not.toHaveProperty("q");
  });

  /**
   * « Aucun athlète » et « aucun ne correspond » ne disent pas la même chose : confondre les deux
   * enverrait le coach inviter quelqu'un parce qu'il a mal tapé un nom.
   */
  it("propose de réinitialiser une recherche vide, jamais d'inviter", async () => {
    const view = await mount({}, { q: "zzz", filter: "ENDED_PLAN" });

    await view.user.click(
      await view.findByRole("button", { name: "dashboard.table.noMatch.reset" }),
    );

    expect(view.router.state.location.search).toEqual({});
    expect(await view.findByText("Léa Moreau")).toBeInTheDocument();
  });

  // La frappe n'est pas encore rendue quand Réinitialiser part : l'url rendue garde le même `?q=`,
  // et le champ doit quand même se vider.
  it("vide aussi le champ quand on réinitialise juste après une frappe", async () => {
    const view = await mount({}, { q: "zzz", filter: "ENDED_PLAN" });
    const reset = await view.findByRole("button", { name: "dashboard.table.noMatch.reset" });

    // `fireEvent`, synchrone : Réinitialiser part avant que la frappe ne soit rendue.
    fireEvent.change(view.getByLabelText("dashboard.table.searchLabel"), {
      target: { value: "zzzz" },
    });
    fireEvent.click(reset);

    await waitFor(() => expect(view.router.state.status).toBe("idle"));
    expect(view.router.state.location.search).toEqual({});
    expect(view.getByLabelText("dashboard.table.searchLabel")).toHaveValue("");
  });

  it("invite depuis l'écurie vide, sans barre de recherche à y promener", async () => {
    const view = await mount({ athletes: [] });

    const empty = await view.findByText("athlete.empty.title");
    expect(view.queryByLabelText("dashboard.table.searchLabel")).toBeNull();

    const section = empty.closest("section") as HTMLElement;
    await view.user.click(within(section).getByRole("button", { name: "athlete.invite" }));

    expect(await view.findByText("athlete.invitation.title")).toBeInTheDocument();
  });
});

/** La fiche ouverte vit dans l'URL (#121) : on y arrive d'ailleurs, et elle passe F5. */
describe("DashboardScreen — la fiche athlète", () => {
  it("s'ouvre depuis la ligne sans réinitialiser la barre du tableau", async () => {
    const view = await mount({}, { q: "léa" });

    await view.user.click(await view.findByRole("button", { name: "dashboard.table.openSheet" }));

    expect(view.router.state.location.search).toEqual({ q: "léa", athlete: "ath_lea" });
    expect(await view.findByRole("complementary", { name: "Léa Moreau" })).toBeInTheDocument();
  });

  it("s'ouvre par l'url, et se referme en la quittant", async () => {
    const view = await mount({}, { athlete: "ath_noah" });
    await view.findByRole("complementary", { name: "Noah Fontaine" });

    await view.user.keyboard("{Escape}");

    await waitFor(() => expect(view.router.state.location.search).toEqual({}));
    expect(view.queryByRole("complementary", { name: "Noah Fontaine" })).toBeNull();
  });

  // Un lien vers un athlète qui n'est plus dans la liste n'ouvre pas un panneau vide.
  it("n'ouvre rien pour un athlète qui n'est pas dans la liste", async () => {
    const view = await mount({}, { athlete: "ath_parti" });

    await view.findByText("Noah Fontaine");
    expect(view.queryByRole("complementary")).toBeNull();
  });

  /**
   * La session peut tomber SOUS l'écran : `RoleGate` le garde alors monté, sous la fenêtre de
   * reconnexion, pour ne rien jeter (#336). Le nom du coach manque — l'écran tient quand même.
   */
  it("reste lisible quand la session tombe sous l'écran", async () => {
    sessionMock.mockReturnValue(null);
    const view = await mount();

    expect(view.getByRole("heading", { name: "dashboard.title" })).toBeInTheDocument();
  });

  it("invite depuis l'action de l'écran, et referme l'invitation", async () => {
    const view = await mount();

    await view.user.click(
      view.getAllByRole("button", { name: "athlete.invite" })[0] as HTMLElement,
    );

    expect(await view.findByText("athlete.invitation.title")).toBeInTheDocument();

    await view.user.keyboard("{Escape}");

    await waitFor(() => expect(view.queryByText("athlete.invitation.title")).toBeNull());
  });
});

// Un suivi terminé (#910) : le lien reste listé par l'API, pour relire son archive.
const TOM = {
  ...athlete("ath_tom", "Tom Girard"),
  id: "rel_tom",
  status: "ENDED",
  endedAt: "2026-11-20T10:00:00.000Z",
} as CoachAthleteDto;

const TOM_THREAD = {
  id: "conv_tom",
  kind: "DIRECT",
  participants: [{ userId: "ath_tom", name: "Tom", capability: "athlete", lastReadAt: null }],
  unreadCount: 0,
  followEndedAt: "2026-11-20T10:00:00.000Z",
} as ConversationDto;

describe("DashboardScreen — les suivis terminés (#910)", () => {
  it("ne compte ni ne suit l'athlète dont le suivi a pris fin", async () => {
    const view = await mount({ athletes: [LEA, NOAH, TOM] });

    const athletes = await tile(view, "dashboard.tiles.athletes");
    await waitFor(() => expect(athletes.getByText("2")).toBeInTheDocument());
    await view.findByText("Noah Fontaine");
    // Replié : l'archive s'annonce, son contenu attend qu'on l'ouvre.
    expect(view.queryByText("Tom Girard")).toBeNull();
  });

  it("ne compte pas non plus ses cycles parmi les planifications", async () => {
    const view = await mount({
      athletes: [LEA, TOM],
      plans: [
        plan("ath_lea", THIS_MONDAY),
        { ...plan("ath_tom", THIS_MONDAY), followEndedAt: "2026-11-20T10:00:00.000Z" },
      ],
    });

    const plans = await tile(view, "dashboard.tiles.plans");
    await waitFor(() => expect(plans.getByText("1")).toBeInTheDocument());
  });

  it("range l'archive à part, repliée, avec sa date de fin", async () => {
    const view = await mount({ athletes: [LEA, TOM] });

    await view.user.click(await view.findByRole("button", { name: "follow.archive.athletes" }));

    expect(await view.findByText("Tom Girard")).toBeInTheDocument();
    expect(view.getByText("follow.endedOn")).toBeInTheDocument();
  });

  it("n'annonce aucune archive sans suivi terminé", async () => {
    const view = await mount();

    await view.findByText("Noah Fontaine");
    expect(view.queryByRole("button", { name: "follow.archive.athletes" })).toBeNull();
  });

  // Par son id : la messagerie n'ouvre `?athlete=` que vers un athlète encore suivi.
  it("rouvre le fil terminé par son id", async () => {
    const view = await mount({ athletes: [LEA, TOM], conversations: [CONVERSATION, TOM_THREAD] });

    await view.user.click(await view.findByRole("button", { name: "follow.archive.athletes" }));
    await view.user.click(await view.findByRole("button", { name: "follow.archive.thread" }));

    expect(view.router.state.location.pathname).toBe("/messages");
    expect(view.router.state.location.search).toMatchObject({
      conversation: "conv_tom",
      as: "coach",
    });
  });

  it("n'offre pas de fil quand il n'y en a jamais eu", async () => {
    const view = await mount({ athletes: [LEA, TOM] });

    await view.user.click(await view.findByRole("button", { name: "follow.archive.athletes" }));

    await view.findByText("Tom Girard");
    expect(view.queryByRole("button", { name: "follow.archive.thread" })).toBeNull();
  });

  it("ouvre la fiche de l'ex-athlète, qui se relit", async () => {
    const view = await mount({ athletes: [LEA, TOM] });

    await view.user.click(await view.findByRole("button", { name: "follow.archive.athletes" }));
    const row = (await view.findByText("Tom Girard")).closest("li");
    if (row == null) throw new Error("ligne de Tom introuvable");
    await view.user.click(within(row).getByRole("button", { name: "dashboard.table.openSheet" }));

    expect(view.router.state.location.search).toEqual({ athlete: "ath_tom" });
    expect(await view.findByRole("complementary", { name: "Tom Girard" })).toBeInTheDocument();
  });
});

const ORGANIZATION_INVITATION: PendingOrganizationInvitationDto = {
  id: "oinv_1",
  organizationName: "Fontainebleau Escalade",
  organizationAvatar: { imageUrl: null, color: "olive" },
  expiresAt: "2026-10-16T09:00:00.000Z",
  createdAt: "2026-10-09T09:00:00.000Z",
};

describe("DashboardScreen — une entreprise m'invite (#601)", () => {
  it("pose la carte en tête, et fait passer « Inviter un athlète » en secondaire", async () => {
    const view = await mount({ organizationInvitations: [ORGANIZATION_INVITATION] });

    expect(await view.findByText("coach.organizationInvitation.title")).toBeInTheDocument();
    expect(view.getByRole("button", { name: "athlete.invite" })).toHaveClass("bg-cmv-surface-hi");
  });

  it("garde « Inviter un athlète » en primaire sans invitation", async () => {
    const view = await mount();

    expect(view.queryByText("coach.organizationInvitation.title")).toBeNull();
    expect(view.getByRole("button", { name: "athlete.invite" })).toHaveClass("bg-cmv-accent-fill");
  });

  // L'absence d'invitation est le cas ordinaire : une panne ici ne mérite pas le bandeau.
  it("ne dit rien quand la liste des invitations est en panne", async () => {
    const view = await mount({ organizationInvitations: new Error("boom") });

    expect(view.queryByText("dashboard.error.title")).toBeNull();
    expect(view.queryByText("coach.organizationInvitation.title")).toBeNull();
  });

  it("accepte depuis la carte", async () => {
    const view = await mount({ organizationInvitations: [ORGANIZATION_INVITATION] });

    await view.user.click(
      await view.findByRole("button", { name: "coach.organizationInvitation.accept" }),
    );

    await waitFor(() => expect(organizationApi.acceptInvitation).toHaveBeenCalledWith("oinv_1"));
  });

  it("n'envoie le refus qu'après confirmation", async () => {
    const view = await mount({ organizationInvitations: [ORGANIZATION_INVITATION] });

    await view.user.click(
      await view.findByRole("button", { name: "coach.organizationInvitation.decline" }),
    );
    expect(organizationApi.declineInvitation).not.toHaveBeenCalled();

    await view.user.click(
      view.getByRole("button", { name: "coach.organizationInvitation.declineConfirm" }),
    );

    await waitFor(() => expect(organizationApi.declineInvitation).toHaveBeenCalledWith("oinv_1"));
  });
});
