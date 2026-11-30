import type { CoachAthleteDto, ConversationDto, PendingInvitationDto } from "@cmv/shared";
import { ApiError } from "@cmv/shared";
import { screen, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { MyCoachesScreen } from "@/feature/coach/screen/MyCoachesScreen";
import { renderInRoute } from "../../../../test/render";

vi.mock("@/feature/coach/api", async () => {
  const shared = await import("@cmv/shared");
  return {
    accountApi: {
      myCoaches: vi.fn(),
      myInvitations: vi.fn(),
      acceptInvitation: vi.fn(),
      declineInvitation: vi.fn(),
      leaveCoach: vi.fn(),
      endWithAthlete: vi.fn(),
    },
    coachKeys: shared.coachKeys,
    invitationKeys: shared.invitationKeys,
  };
});

/**
 * L'écran importe `authClient`, et `@/shared/lib/auth` CRÉE ce client au chargement du module. Le
 * client réel arme alors un temporisateur de session (nanostores) qui survit à la destruction du
 * jsdom : quand il se déclenche, `window` n'existe plus et Vitest compte une erreur NON GÉRÉE — la
 * suite entière échoue avec 519 tests verts.
 *
 * C'est ce qui a rendu la CI rouge sans qu'aucun test ne tombe. Tous les autres écrans posent déjà
 * ce mock ; ces deux fichiers étaient les seuls à l'omettre.
 */
const session = vi.hoisted(() => ({
  current: { user: { id: "ath_1", email: "lea@exemple.fr" } } as unknown,
}));

vi.mock("@/shared/lib/auth", () => ({
  authClient: {
    useSession: () => ({ data: session.current }),
    signOut: () => Promise.resolve(),
  },
}));

vi.mock("@/feature/message/api", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/feature/message/api")>();
  return { ...actual, messageApi: { ...actual.messageApi, listConversations: vi.fn() } };
});

vi.mock("@/feature/shell", async () => ({
  AppShell: (await import("../../../../test/app-shell")).StubAppShell,
}));

const { accountApi } = await import("@/feature/coach/api");
const myCoaches = vi.mocked(accountApi.myCoaches);
const myInvitations = vi.mocked(accountApi.myInvitations);
const acceptInvitation = vi.mocked(accountApi.acceptInvitation);
const declineInvitation = vi.mocked(accountApi.declineInvitation);
const leaveCoach = vi.mocked(accountApi.leaveCoach);
const { messageApi } = await import("@/feature/message/api");
const listConversations = vi.mocked(messageApi.listConversations);

const INVITATION = {
  id: "inv_1",
  issuer: {
    kind: "coach" as const,
    name: "Marc Keller",
    avatar: { imageUrl: null, color: "sage" as const },
  },
  expiresAt: "2026-09-12T09:00:00.000Z",
  createdAt: "2026-09-05T09:00:00.000Z",
};

const RELATION = {
  id: "rel_1",
  coachId: "u_coach",
  coachName: "Julie Renaud",
  coachAvatar: { imageUrl: null, color: "sage" as const },
  athleteId: "u_athlete",
  athleteName: "Léa",
  athleteAvatar: { imageUrl: null, color: "rose" as const },
  status: "ACTIVE",
  invitedAt: "2026-03-12T09:00:00.000Z",
  joinedAt: "2026-03-12T09:00:00.000Z",
  endedAt: null,
  organizationName: null,
  isSelf: false,
} satisfies CoachAthleteDto;

const MARC = { ...RELATION, id: "rel_2", coachId: "u_marc", coachName: "Marc Keller" };

/** L'invitation d'une entreprise (#602) : ses Coachs, ceux qui suivront l'athlète s'il accepte. */
const FROM_ORGANIZATION = {
  ...INVITATION,
  id: "inv_f",
  issuer: {
    kind: "organization" as const,
    name: "Fontainebleau Escalade",
    avatar: { imageUrl: null, color: "sage" as const },
    coaches: [
      { name: "Claire Dumas", avatar: { imageUrl: null, color: "sage" as const } },
      { name: "Marc Keller", avatar: { imageUrl: null, color: "sage" as const } },
    ],
    coachNames: ["Claire Dumas", "Marc Keller"],
  },
};

const render = () =>
  renderInRoute(<MyCoachesScreen />, { path: "/my-coach", links: ["/messages"] });

/**
 * Attend que les DEUX requêtes de l'écran soient posées avant de cliquer quoi que ce soit.
 *
 * `findByRole` sur le bouton résout dès que `myInvitations` a répondu — mais `myCoaches` répond
 * ensuite et **re-rend l'écran**, détachant le nœud qu'on vient d'obtenir. Le clic atterrit alors
 * sur un élément qui n'est plus dans le document, la mutation ne part pas, et le `waitFor` qui
 * suit expire. Le test tombait ainsi environ une fois sur trois, d'autant plus souvent que la
 * machine était chargée — un rouge sans régression, le pire des rouges.
 *
 * `coach.missing.title` vient de la branche « aucun coach », le bouton de `myInvitations` : les
 * exiger tous les deux, puis REQUÊTER le bouton à l'instant du clic, ferme la fenêtre de course.
 */
async function clickAfterSettled(user: Awaited<ReturnType<typeof render>>["user"], name: string) {
  await screen.findByText("coach.missing.title");
  await screen.findByRole("button", { name });
  await user.click(screen.getByRole("button", { name }));
}

beforeEach(() => {
  vi.clearAllMocks();
  session.current = { user: { id: "ath_1", email: "lea@exemple.fr" } };
  myCoaches.mockResolvedValue([]);
  myInvitations.mockResolvedValue([]);
  acceptInvitation.mockResolvedValue([RELATION]);
  declineInvitation.mockResolvedValue(undefined);
  listConversations.mockResolvedValue([]);
});

describe("MyCoachesScreen — l'invitation qui m'attend (#146)", () => {
  // Plus de code à saisir (#390) : la carte est le seul chemin pour rejoindre.
  it("annonce l'invitation, sans plus rien proposer à saisir", async () => {
    myInvitations.mockResolvedValue([INVITATION]);
    await render();

    expect(await screen.findByText("coach.invitation.title")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  it("rejoint depuis la carte, sans rien faire recopier", async () => {
    myInvitations.mockResolvedValue([INVITATION]);
    const { user } = await render();

    await clickAfterSettled(user, "coach.invitation.join");

    await waitFor(() => expect(acceptInvitation).toHaveBeenCalledWith("inv_1"));
  });

  /**
   * Le refus est armé en deux temps, comme une suppression : il est SANS RETOUR, le coach devra
   * réémettre. Ce test vérifie qu'un seul clic ne suffit pas — c'est toute la valeur du geste.
   */
  it("n'envoie le refus qu'après confirmation", async () => {
    myInvitations.mockResolvedValue([INVITATION]);
    const { user } = await render();

    await clickAfterSettled(user, "coach.invitation.decline");
    expect(declineInvitation).not.toHaveBeenCalled();

    await user.click(screen.getByRole("button", { name: "coach.invitation.declineConfirm" }));
    await waitFor(() => expect(declineInvitation).toHaveBeenCalledWith("inv_1"));
  });

  // Pendant la connexion, ni second envoi ni refus croisé : les deux gestes s'éteignent.
  it("dit la connexion en cours depuis la carte, gestes éteints", async () => {
    myInvitations.mockResolvedValue([INVITATION]);
    acceptInvitation.mockReturnValue(new Promise(() => {}));
    const { user } = await render();

    await clickAfterSettled(user, "coach.invitation.join");

    expect(await screen.findByRole("button", { name: "coach.invitation.joining" })).toBeDisabled();
    expect(screen.getByRole("button", { name: "coach.invitation.decline" })).toBeDisabled();
  });

  /**
   * « Rejoindre » échouait en silence (#365) : le bouton repassait à son libellé, et l'athlète
   * recliquait en boucle sur une invitation expirée ou déjà utilisée. Le message de l'API d'abord,
   * le libellé générique quand il n'y en a pas (panne réseau).
   */
  it.each([
    ["le message de l'api", new ApiError(400, "Invitation expirée", null), "Invitation expirée"],
    ["un libellé", new Error("réseau"), "common.error"],
  ])("dit l'échec de « Rejoindre » par %s", async (_how, failure, text) => {
    myInvitations.mockResolvedValue([INVITATION]);
    acceptInvitation.mockRejectedValue(failure);
    const { user } = await render();

    await clickAfterSettled(user, "coach.invitation.join");

    expect(await screen.findByText(text)).toBeInTheDocument();
  });

  /**
   * Le cœur de #599 : un athlète déjà suivi accepte une seconde invitation. Jusque-là la carte
   * restait affichée mais « Rejoindre » était éteint — au plus un coach.
   */
  it("laisse un athlète déjà suivi rejoindre un second coach", async () => {
    myCoaches.mockResolvedValue([RELATION]);
    myInvitations.mockResolvedValue([INVITATION]);
    const { user } = await render();

    await screen.findByText("Julie Renaud");
    await user.click(await screen.findByRole("button", { name: "coach.invitation.join" }));

    await waitFor(() => expect(acceptInvitation).toHaveBeenCalledWith("inv_1"));
  });

  /**
   * `null` n'est pas la liste vide, et aucun des deux ne s'annonce. Ce qu'on ne fait JAMAIS, c'est
   * écrire « aucune invitation » sur une API injoignable — mais on ne bloque pas l'écran pour
   * autant : l'absence d'invitation est le cas ordinaire.
   */
  it.each<[string, () => Promise<PendingInvitationDto[]>]>([
    ["une liste vide", () => Promise.resolve([])],
    ["une requête en échec", () => Promise.reject(new Error("réseau"))],
  ])("n'annonce rien sur %s, et dit seulement l'absence de coach", async (_case, response) => {
    myInvitations.mockImplementation(response);
    await render();

    expect(await screen.findByText("coach.missing.title")).toBeInTheDocument();
    expect(
      screen.queryByRole("button", { name: "coach.invitation.decline" }),
    ).not.toBeInTheDocument();
  });
});

describe("MyCoachesScreen — l'invitation d'une entreprise (#602)", () => {
  // Frame 8 : l'entreprise invite, et la carte nomme ceux qui suivront — sans choix à faire.
  it("nomme l'entreprise et chacun des coachs qui suivront l'athlète", async () => {
    myInvitations.mockResolvedValue([FROM_ORGANIZATION]);
    await render();

    expect(await screen.findByText("coach.invitation.fromOrganization.title")).toBeInTheDocument();
    expect(screen.getByText("coach.invitation.fromOrganization.coaches")).toBeInTheDocument();
    expect(screen.getByText("Claire Dumas")).toBeInTheDocument();
    expect(screen.getByText("Marc Keller")).toBeInTheDocument();
    expect(screen.getByText("coach.invitation.fromOrganization.declineHint")).toBeInTheDocument();
    // La carte d'un Coach dit « Rejoindre M » ; une entreprise n'est pas un coach à rejoindre.
    expect(screen.queryByText("coach.invitation.title")).toBeNull();
    expect(screen.queryByRole("button", { name: "coach.invitation.join" })).toBeNull();
  });

  // Liste vide = l'entreprise n'a pas encore de coach : un état à dire, pas un trou à laisser.
  it("dit que les coachs suivront dès leur arrivée quand l'entreprise n'en a pas", async () => {
    myInvitations.mockResolvedValue([
      {
        ...FROM_ORGANIZATION,
        issuer: { ...FROM_ORGANIZATION.issuer, coaches: [], coachNames: [] },
      },
    ]);
    await render();

    expect(
      await screen.findByText("coach.invitation.fromOrganization.noCoach"),
    ).toBeInTheDocument();
    expect(screen.queryByText("coach.invitation.fromOrganization.coaches")).toBeNull();
  });

  it("accepte l'invitation de l'entreprise depuis sa carte", async () => {
    myInvitations.mockResolvedValue([FROM_ORGANIZATION]);
    const { user } = await render();

    await clickAfterSettled(user, "coach.invitation.fromOrganization.accept");

    await waitFor(() => expect(acceptInvitation).toHaveBeenCalledWith("inv_f"));
  });
});

describe("MyCoachesScreen — les états", () => {
  it("dit qu'il charge", async () => {
    myCoaches.mockReturnValue(new Promise(() => {}));
    await render();

    expect(screen.getByText("common.loading")).toBeInTheDocument();
    expect(screen.queryByText("coach.missing.title")).toBeNull();
  });

  // Panne et « pas de coach » ne se confondent pas : dire « aucun coach » sur une API injoignable
  // inquiéterait un athlète qui en a déjà.
  it("dit la panne sans dire « aucun coach », puis relit au réessai", async () => {
    myCoaches.mockRejectedValueOnce(new Error("réseau"));
    const { user } = await render();

    await user.click(await screen.findByRole("button", { name: "common.retry" }));

    expect(await screen.findByText("coach.missing.title")).toBeInTheDocument();
    expect(myCoaches).toHaveBeenCalledTimes(2);
  });
});

describe("MyCoachesScreen — ses coachs (#599)", () => {
  it("rend une ligne par coach, chacune ouvrant SON fil à titre d'athlète", async () => {
    myCoaches.mockResolvedValue([RELATION, MARC]);
    await render();

    expect(await screen.findByText("Julie Renaud")).toBeInTheDocument();
    expect(screen.getByText("Marc Keller")).toBeInTheDocument();
    const links = screen.getAllByRole("link", { name: "coach.linked.messageTo" });
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/messages?coach=u_coach&as=athlete",
      "/messages?coach=u_marc&as=athlete",
    ]);
    expect(screen.queryByText("coach.missing.title")).toBeNull();
  });

  // Frame 9 : chaque lien dit d'où il vient — « via F » pour une entreprise, rien en direct.
  it("dit la provenance d'un lien d'entreprise, et laisse vide celle d'un lien direct", async () => {
    myCoaches.mockResolvedValue([
      RELATION,
      { ...MARC, organizationName: "Fontainebleau Escalade" },
    ]);
    await render();

    expect(await screen.findByText("coach.table.columns.origin")).toBeInTheDocument();
    // Une seule mention : le lien direct de Julie n'en porte aucune, pas même un « — ».
    expect(screen.getAllByText("coach.table.via")).toHaveLength(1);
    expect(screen.queryByText("—")).toBeNull();
  });

  // Une relation posée sans acceptation n'a pas de date : on le dit, on n'en invente pas.
  it("rend « — » quand on ignore depuis quand", async () => {
    myCoaches.mockResolvedValue([{ ...RELATION, joinedAt: null }]);
    await render();

    expect(await screen.findByText("—")).toBeInTheDocument();
  });

  // Être suivi n'empêche plus d'en rejoindre un autre : l'adresse reste utile.
  it("dit à quelle adresse un autre coach peut l'inviter", async () => {
    myCoaches.mockResolvedValue([RELATION]);
    await render();

    expect(await screen.findByText("coach.more.description")).toBeInTheDocument();
    expect(screen.getByText("lea@exemple.fr")).toBeInTheDocument();
  });
});

describe("MyCoachesScreen — aucun coach (#390)", () => {
  /**
   * Sans code à saisir, une invitation partie vers une autre adresse ne s'afficherait jamais, et
   * rien ne dirait pourquoi. L'adresse du compte est le seul recours : c'est elle que l'athlète
   * donne à son coach.
   */
  it("dit l'adresse à laquelle le coach doit inviter, sans rien proposer à saisir", async () => {
    await render();

    expect(await screen.findByText("coach.missing.address")).toBeInTheDocument();
    expect(screen.getByText("lea@exemple.fr")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).toBeNull();
  });

  // Session pas encore lue : « — » plutôt qu'un blanc (règle dure n°5).
  it("rend « — » tant que l'adresse n'est pas connue", async () => {
    session.current = null;
    await render();

    expect(await screen.findByText("—")).toBeInTheDocument();
  });
});

// Un suivi terminé (#910) : `GET /me/coaches` le rend encore, pour relire son archive.
const ENDED_MARC = {
  ...MARC,
  status: "ENDED",
  endedAt: "2026-11-20T10:00:00.000Z",
} satisfies CoachAthleteDto;

const MARC_THREAD = {
  id: "conv_marc",
  kind: "DIRECT",
  participants: [{ userId: "u_marc", name: "Marc", capability: "coach", lastReadAt: null }],
  unreadCount: 0,
  followEndedAt: "2026-11-20T10:00:00.000Z",
} as ConversationDto;

describe("MyCoachesScreen — quitter un coach (#910)", () => {
  it("quitte un coach en deux temps, en disant ce qui reste et ce qui cesse", async () => {
    const left = { ...RELATION, status: "ENDED", endedAt: "2026-11-25T10:00:00.000Z" } as const;
    myCoaches.mockResolvedValue([RELATION]);
    leaveCoach.mockResolvedValue(left);
    const { user } = await render();

    await user.click(await screen.findByRole("button", { name: "follow.end.athlete.action" }));
    expect(leaveCoach).not.toHaveBeenCalled();
    expect(screen.getByText("follow.end.athlete.hint")).toBeInTheDocument();

    myCoaches.mockResolvedValue([left]);
    await user.click(screen.getByRole("button", { name: "follow.end.athlete.confirm" }));

    await waitFor(() => expect(leaveCoach).toHaveBeenCalledWith("u_coach"));
    // Il ne reste plus de coach en cours : l'adresse revient, l'ancien coach passe à l'archive.
    expect(await screen.findByText("coach.missing.title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "follow.archive.coaches" })).toBeInTheDocument();
  });

  it("range à part, repliés, les coachs dont le suivi a pris fin", async () => {
    myCoaches.mockResolvedValue([RELATION, ENDED_MARC]);
    const { user } = await render();

    await screen.findByText("Julie Renaud");
    expect(screen.queryByText("Marc Keller")).toBeNull();
    expect(screen.getAllByRole("button", { name: "follow.end.athlete.action" })).toHaveLength(1);

    await user.click(screen.getByRole("button", { name: "follow.archive.coaches" }));

    expect(await screen.findByText("Marc Keller")).toBeInTheDocument();
    expect(screen.getByText("follow.endedOn")).toBeInTheDocument();
  });

  // Sans coach en cours, on dit où se faire inviter — et l'archive reste dessous.
  it("revient à « aucun coach » quand il ne reste que des suivis terminés", async () => {
    myCoaches.mockResolvedValue([ENDED_MARC]);
    await render();

    expect(await screen.findByText("coach.missing.title")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "follow.archive.coaches" })).toBeInTheDocument();
  });

  // L'archive lit les fils pour s'y rouvrir : sans ancien coach, rien à relire, rien à demander.
  it("ne lit pas les fils quand aucun suivi n'a pris fin", async () => {
    myCoaches.mockResolvedValue([RELATION]);
    await render();

    await screen.findByText("Julie Renaud");
    expect(listConversations).not.toHaveBeenCalled();
  });

  // Par son id : la messagerie n'ouvre `?coach=` que vers un coach encore suivi.
  it("rouvre le fil d'un ancien coach par son id", async () => {
    myCoaches.mockResolvedValue([ENDED_MARC]);
    listConversations.mockResolvedValue([MARC_THREAD]);
    const { user } = await render();

    await user.click(await screen.findByRole("button", { name: "follow.archive.coaches" }));

    const link = await screen.findByRole("link", { name: "follow.archive.thread" });
    expect(link.getAttribute("href")).toBe("/messages?conversation=conv_marc&as=athlete");
  });
});
