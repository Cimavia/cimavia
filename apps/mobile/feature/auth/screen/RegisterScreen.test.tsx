import { fireEvent, screen, within } from "@testing-library/react";
import { router } from "expo-router";
import { beforeEach, describe, expect, it, vi } from "vitest";
import { RegisterScreen } from "@/feature/auth/screen/RegisterScreen";
import { authClient } from "@/shared/lib/auth";
import { press, pressButton, renderRn } from "@/test/render";

vi.mock("@/shared/lib/auth", () => ({
  authClient: {
    useSession: vi.fn(),
    signUp: { email: vi.fn() },
    sendVerificationEmail: vi.fn(),
  },
}));

const useSession = vi.mocked(authClient.useSession);
const signUp = vi.mocked(authClient.signUp.email);

const SUBMIT = "auth.register.submit";
const ATHLETE = "auth.register.capabilityAthlete";
const COACH = "auth.register.capabilityCoach";
const TRAINING = "auth.register.type.training";
const COMPANY = "auth.register.type.company";

/** Choisit une carte de type : le reste du formulaire n'existe qu'après. */
function choose(name: string): void {
  press(screen.getByRole("radio", { name }));
}

/** Les trois champs, dans l'ordre du formulaire — `CmvTextField` n'associe pas de `<label>`. */
function fillIdentity(container: HTMLElement): void {
  const [name, email, password] = container.querySelectorAll("input");
  if (name == null || email == null || password == null) throw new Error("champs introuvables");
  fireEvent.change(name, { target: { value: "Léa" } });
  fireEvent.change(email, { target: { value: "lea@cmv.test" } });
  fireEvent.change(password, { target: { value: "motdepasse1" } });
}

beforeEach(() => {
  vi.clearAllMocks();
  useSession.mockReturnValue({ data: null, isPending: false } as never);
  signUp.mockResolvedValue({ error: null } as never);
});

describe("RegisterScreen (mobile) — le type de compte (#600)", () => {
  /**
   * Le type engage le compte pour de bon — une entreprise ne deviendra jamais coach —, il ne se
   * présélectionne donc pas, et rien ne se saisit avant lui : c'est lui qui nomme le champ « nom ».
   */
  it("ne montre que le choix du type tant qu'aucun n'est choisi", () => {
    const { container, queryByText } = renderRn(<RegisterScreen />);

    // Sur la marque VISIBLE de la carte, comme `BlockTrackingList` : `accessibilityState` ne se
    // traduit pas toujours en `aria-checked` sous react-native-web.
    expect(container.querySelectorAll('[data-icon="ellipse-outline"]')).toHaveLength(2);
    expect(container.querySelector('[data-icon="checkmark-circle"]')).toBeNull();
    expect(container.querySelectorAll("input")).toHaveLength(0);
    expect(queryByText(SUBMIT)).toBeNull();
  });

  it("inscrit une entreprise seule, sous le nom de l'entreprise", async () => {
    const { container, queryByText } = renderRn(<RegisterScreen />);
    choose(COMPANY);

    // Pas de cases sous « Entreprise » : elle ne coache ni ne s'entraîne.
    expect(queryByText(COACH)).toBeNull();
    expect(queryByText("auth.register.companyName")).not.toBeNull();
    fillIdentity(container);
    pressButton(container, SUBMIT);

    await vi.waitFor(() =>
      expect(signUp).toHaveBeenCalledWith({
        name: "Léa",
        email: "lea@cmv.test",
        password: "motdepasse1",
        isCoach: false,
        isAthlete: false,
        isCompany: true,
        // La langue de l'écran devient celle du compte (#88). `cimode`, celle des tests, n'en est
        // pas une que l'app parle : c'est le français qui part.
        locale: "fr",
      }),
    );
  });

  it("garde l'e-mail et le mot de passe d'une carte à l'autre", () => {
    const { container } = renderRn(<RegisterScreen />);
    choose(TRAINING);
    fillIdentity(container);

    choose(COMPANY);

    const values = [...container.querySelectorAll("input")].map((input) => input.value);
    expect(values).toEqual(["Léa", "lea@cmv.test", "motdepasse1"]);
  });
});

describe("RegisterScreen (mobile)", () => {
  it("envoie les capacités cochées, jamais un rôle", async () => {
    const { container } = renderRn(<RegisterScreen />);
    choose(TRAINING);
    fillIdentity(container);

    pressButton(container, SUBMIT);

    // `role` n'est plus envoyé depuis #12 : l'API le DÉDUIT des capacités. Le renvoyer d'ici
    // rouvrirait la porte fermée alors — un client capable de poser un persona incohérent.
    await vi.waitFor(() =>
      expect(signUp).toHaveBeenCalledWith({
        name: "Léa",
        email: "lea@cmv.test",
        password: "motdepasse1",
        isCoach: false,
        isAthlete: true,
        isCompany: false,
        locale: "fr",
      }),
    );
  });

  /**
   * L'inscription n'ouvre plus de session (#270) : l'écran dit qu'un e-mail est à ouvrir. Sans ce
   * changement d'état, l'inscription réussie resterait devant le formulaire qu'on vient
   * d'envoyer — indiscernable d'un échec silencieux.
   */
  it("annonce l'e-mail à ouvrir une fois l'inscription envoyée", async () => {
    const { container, queryByText } = renderRn(<RegisterScreen />);
    choose(TRAINING);
    fillIdentity(container);

    pressButton(container, SUBMIT);

    await vi.waitFor(() => expect(queryByText("auth.verificationSent.title")).not.toBeNull());
    expect(queryByText("auth.verificationSent.resend")).not.toBeNull();
    expect(queryByText(SUBMIT)).toBeNull();
  });

  it("refuse une inscription sans aucune capacité, sans appeler l'API", async () => {
    const { container, queryByText } = renderRn(<RegisterScreen />);
    choose(TRAINING);
    fillIdentity(container);

    // Athlète est cochée au départ (le cas le plus courant : un athlète invité par son coach
    // n'a rien à toucher). La décocher ne laisse aucune capacité.
    press(within(container).getByRole("checkbox", { name: ATHLETE }));
    pressButton(container, SUBMIT);

    await vi.waitFor(() => expect(queryByText("auth.errors.noCapability")).not.toBeNull());
    expect(signUp).not.toHaveBeenCalled();

    // Le message s'efface dès qu'une case est cochée, sans attendre un nouvel envoi.
    press(within(container).getByRole("checkbox", { name: COACH }));
    expect(queryByText("auth.errors.noCapability")).toBeNull();
  });

  describe("ce que dit l'échec", () => {
    /**
     * LE cas de #263 côté téléphone, et la raison de cette table. Le message générique ferait
     * recommencer une saisie juste, indéfiniment : l'APK porte l'URL de l'environnement en dur,
     * aucune tentative ne passera. Une adresse déjà prise ne se dit plus (#270) : l'API répond
     * comme à une adresse neuve, et c'est son propriétaire qu'elle prévient.
     */
    it.each([
      [{ status: 403 }, "auth.errors.signupClosed"],
      // #847 : une saisie hors bornes se corrige, le générique la ferait renvoyer telle quelle.
      [{ status: 400, code: "PASSWORD_TOO_SHORT" }, "auth.errors.passwordTooShort"],
      [{ status: 400, code: "PASSWORD_TOO_LONG" }, "auth.errors.passwordTooLong"],
      [{ status: 400, code: "INVALID_EMAIL" }, "auth.errors.invalidEmail"],
      [{ status: 429 }, "auth.errors.tooManyAttempts"],
      [{ status: 500 }, "auth.errors.generic"],
    ])("traduit le refus %o en %s", async (error, message) => {
      signUp.mockResolvedValue({ error } as never);
      const { container, queryByText } = renderRn(<RegisterScreen />);
      choose(TRAINING);
      fillIdentity(container);

      pressButton(container, SUBMIT);

      await vi.waitFor(() => expect(queryByText(message)).not.toBeNull());
    });

    /**
     * Le client Better Auth ne lève pas sur une réponse d'erreur, il la rend — mais le réseau,
     * lui, lève. Sur un téléphone c'est le cas ORDINAIRE (tunnel, ascenseur, salle de bloc au
     * sous-sol) : sans ce `catch`, l'écran resterait muet et on recliquerait.
     */
    it("dit quelque chose même quand l'appel casse", async () => {
      signUp.mockRejectedValue(new Error("réseau coupé"));
      const { container, queryByText } = renderRn(<RegisterScreen />);
      choose(TRAINING);
      fillIdentity(container);

      pressButton(container, SUBMIT);

      await vi.waitFor(() => expect(queryByText("auth.errors.generic")).not.toBeNull());
    });
  });

  /**
   * La redirection d'après inscription est le fait de cette garde, pas d'un `replace` d'ici (cf.
   * le commentaire de `onSubmit`) : elle part de la capacité, jamais d'une route en dur.
   */
  it("renvoie un compte déjà connecté vers son premier onglet", () => {
    useSession.mockReturnValue({
      data: { user: { id: "me", isCoach: true, isAthlete: false } },
      isPending: false,
    } as never);

    const { container, queryByText } = renderRn(<RegisterScreen />);

    expect(container.querySelector("[data-redirect]")?.getAttribute("data-redirect")).toBe(
      "/dashboard",
    );
    expect(queryByText(SUBMIT)).toBeNull();
  });

  // Pas de session au retour de l'inscription : rien à aiguiller, l'écran reste.
  it("n'aiguille pas lui-même après l'inscription", async () => {
    const { container, queryByText } = renderRn(<RegisterScreen />);
    choose(TRAINING);
    fillIdentity(container);

    pressButton(container, SUBMIT);

    await vi.waitFor(() => expect(queryByText("auth.verificationSent.title")).not.toBeNull());
    expect(router.replace).not.toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });

  it("mène à la connexion", () => {
    const { getByText } = renderRn(<RegisterScreen />);

    press(getByText("auth.register.toLogin"));

    expect(router.push).toHaveBeenCalledWith("/login");
  });
});

describe("RegisterScreen (mobile) — l'information à la collecte (#778)", () => {
  // `cimode` rend la phrase sous sa clé, sans ses liens : ceux-ci sont éprouvés avec le vrai
  // catalogue par `LegalLinks.test.tsx`. Ici, seule la place de la mention compte.
  it("pose la mention à côté du bouton, et pas avant", () => {
    const { queryByText } = renderRn(<RegisterScreen />);
    expect(queryByText("auth.register.consent")).toBeNull();

    choose(TRAINING);

    expect(queryByText("auth.register.consent")).not.toBeNull();
  });
});
