import { EMAIL_VERIFICATION_TOKEN_TTL_SECONDS, Role } from "@cmv/shared";
import type { PrismaClient } from "@prisma/client";
import { afterEach, describe, expect, it, vi } from "vitest";
import { type AuthConfig, createAuth, type SendAuthLink } from "./auth.config";

/**
 * La fabrique seule, sans base : Better Auth ne touche pas Prisma à la construction. Ce qui se
 * vérifie ici est ce que les e2e ne font pas varier — l'environnement, et la forme de l'utilisateur
 * que la bibliothèque passe au rappel de réinitialisation.
 */
function authWith(overrides: Partial<AuthConfig> = {}, prisma = {} as PrismaClient) {
  return createAuth(prisma, {
    secret: "s".repeat(32),
    baseURL: "http://localhost:3001",
    trustedOrigins: ["http://localhost:5173"],
    clientIpHeader: null,
    sendResetPassword: () => undefined,
    sendVerificationEmail: () => undefined,
    notifyExistingAccount: () => undefined,
    mayCreateAccount: () => Promise.resolve(true),
    logging: { log: () => undefined, onError: () => undefined },
    ...overrides,
  });
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("createAuth — origines de confiance", () => {
  // Les origines du tunnel ou du téléphone se tapent à la main dans un `.env` : espaces tolérés.
  it("ajoute les origines de BETTER_AUTH_TRUSTED_ORIGINS, espaces retirés", () => {
    vi.stubEnv("BETTER_AUTH_TRUSTED_ORIGINS", "http://localhost:8081 , http://192.168.1.15:8081");

    expect(authWith().options.trustedOrigins).toEqual([
      "http://localhost:5173",
      "http://localhost:8081",
      "http://192.168.1.15:8081",
    ]);
  });

  // Variable absente (image de production) : les origines configurées, rien d'inventé.
  it("s'en tient aux origines configurées sans la variable", () => {
    vi.stubEnv("BETTER_AUTH_TRUSTED_ORIGINS", undefined);

    expect(authWith().options.trustedOrigins).toEqual(["http://localhost:5173"]);
  });
});

describe("createAuth — journaux (#466)", () => {
  it("confie ses journaux et ses erreurs de route au branchement reçu, pas à la console", async () => {
    const logging = { log: vi.fn(), onError: vi.fn() };
    const { options } = authWith({ logging });
    const error = new Error("panne");

    options.logger?.log?.("error", "message", error);
    await options.onAPIError?.onError?.(error);

    expect(logging.log).toHaveBeenCalledWith("error", "message", error);
    expect(logging.onError).toHaveBeenCalledWith(error);
    expect(options.logger?.level).toBe("warn");
  });
});

/**
 * L'IP qui sépare les compteurs de la limite de débit (#781). Les e2e tournent en `test`, où
 * Better Auth n'active pas sa limite : seule la configuration dit ce qu'il lira en production.
 */
describe("createAuth — en-tête de l'IP du client (#781)", () => {
  it("lit l'IP dans le seul en-tête configuré", () => {
    expect(authWith({ clientIpHeader: "cf-connecting-ip" }).options.advanced?.ipAddress).toEqual({
      ipAddressHeaders: ["cf-connecting-ip"],
    });
  });

  // Local et e2e : pas de proxy, le défaut de la bibliothèque — rien d'inventé à sa place.
  it("laisse le défaut de Better Auth sans en-tête configuré", () => {
    expect(authWith().options.advanced?.ipAddress).toBeUndefined();
  });
});

describe("createAuth — langue de l'e-mail de réinitialisation", () => {
  async function localeSentFor(user: Record<string, unknown>) {
    const sendResetPassword = vi.fn<SendAuthLink>();
    const reset = authWith({ sendResetPassword }).options.emailAndPassword?.sendResetPassword;
    await reset?.({ user: { email: "a@cmv.test", ...user } as never, url: "u", token: "t" });
    return sendResetPassword.mock.calls[0]?.[0];
  }

  it("transmet la langue du compte, avec l'adresse et le lien", async () => {
    await expect(localeSentFor({ locale: "en" })).resolves.toEqual({
      to: "a@cmv.test",
      locale: "en",
      url: "u",
    });
  });

  /**
   * `locale` n'est pas dans le type `User` de Better Auth : si le champ disparaissait des
   * `additionalFields`, ou changeait de forme, l'e-mail doit partir quand même — en français,
   * par le repli du catalogue — plutôt que planter sur une propriété inventée.
   */
  it.each([
    ["absente", {}],
    ["qui n'est pas une chaîne", { locale: 42 }],
  ])("rend null sur une langue %s", async (_, user) => {
    await expect(localeSentFor(user)).resolves.toMatchObject({ locale: null });
  });
});

/**
 * La politique de #270, lue sur la configuration : chacune de ces valeurs a un défaut différent dans
 * Better Auth, et une mise à jour qui le changerait rouvrirait la porte sans qu'un écran le montre.
 */
describe("createAuth — vérification d'adresse (#270)", () => {
  it("refuse la session sans adresse vérifiée, et renvoie le lien à la connexion", () => {
    const { options } = authWith();
    expect(options.emailAndPassword?.requireEmailVerification).toBe(true);
    expect(options.emailVerification).toMatchObject({
      sendOnSignUp: true,
      sendOnSignIn: true,
      autoSignInAfterVerification: false,
      expiresIn: EMAIL_VERIFICATION_TOKEN_TTL_SECONDS,
    });
  });

  it("envoie le lien à l'adresse, dans la langue du compte", async () => {
    const sendVerificationEmail = vi.fn<SendAuthLink>();
    const send = authWith({ sendVerificationEmail }).options.emailVerification
      ?.sendVerificationEmail;
    await send?.({ user: { email: "a@cmv.test", locale: "en" } as never, url: "u", token: "t" });
    expect(sendVerificationEmail).toHaveBeenCalledExactlyOnceWith({
      to: "a@cmv.test",
      locale: "en",
      url: "u",
    });
  });

  describe("inscription sur une adresse déjà prise", () => {
    function setup() {
      const notifyExistingAccount = vi.fn<AuthConfig["notifyExistingAccount"]>();
      const deleteMany = vi.fn(() => Promise.resolve({ count: 1 }));
      const updateMany = vi.fn(() => Promise.resolve({ count: 1 }));
      const prisma = { account: { deleteMany }, user: { updateMany } } as unknown as PrismaClient;
      const notify = authWith({ notifyExistingAccount }, prisma).options.emailAndPassword
        ?.onExistingUserSignUp;
      return { notifyExistingAccount, deleteMany, updateMany, notify };
    }

    it("prévient le propriétaire d'un compte confirmé, sans y toucher", async () => {
      const { notifyExistingAccount, deleteMany, updateMany, notify } = setup();
      await notify?.({ user: { id: "u1", email: "a@cmv.test", emailVerified: true } as never });
      expect(deleteMany).not.toHaveBeenCalled();
      expect(updateMany).not.toHaveBeenCalled();
      expect(notifyExistingAccount).toHaveBeenCalledExactlyOnceWith({
        to: "a@cmv.test",
        locale: null,
        verified: true,
      });
    });

    /**
     * Le lien de confirmation ne porte que l'adresse : gardé, le mot de passe de celui qui a créé le
     * compte redeviendrait bon dès que le vrai propriétaire l'ouvrirait.
     */
    it("efface le mot de passe d'un compte jamais confirmé, puis prévient", async () => {
      const { notifyExistingAccount, deleteMany, notify } = setup();
      await notify?.({ user: { id: "u1", email: "a@cmv.test", emailVerified: false } as never });
      expect(deleteMany).toHaveBeenCalledExactlyOnceWith({
        where: { userId: "u1", providerId: "credential" },
      });
      expect(notifyExistingAccount).toHaveBeenCalledWith(
        expect.objectContaining({ verified: false }),
      );
    });

    /**
     * L'avis part sans être attendu (#924), l'effacement non : la réponse ne doit pas arriver avant
     * lui — une connexion relancée aussitôt avec l'ancien mot de passe passerait encore.
     */
    it("ne rend la main qu'une fois le mot de passe effacé", async () => {
      let erase: () => void = () => undefined;
      const deleteMany = vi.fn(() => new Promise<void>((resolve) => (erase = resolve)));
      const updateMany = vi.fn(() => Promise.resolve({ count: 1 }));
      const prisma = { account: { deleteMany }, user: { updateMany } } as unknown as PrismaClient;
      const notify = authWith({}, prisma).options.emailAndPassword?.onExistingUserSignUp;
      let answered = false;

      const answer = notify?.({
        user: { id: "u1", email: "a@cmv.test", emailVerified: false } as never,
      }).then(() => {
        answered = true;
      });
      await Promise.resolve();
      expect(answered).toBe(false);

      erase();
      await answer;
      expect(answered).toBe(true);
    });
  });

  describe("lien ouvert sur un compte sans mot de passe", () => {
    function hookWith(credential: { id: string } | null) {
      const findFirst = vi.fn(() => Promise.resolve(credential));
      const prisma = { account: { findFirst } } as unknown as PrismaClient;
      return authWith({}, prisma).options.emailVerification?.beforeEmailVerification;
    }
    const USER = { id: "u1", email: "a@cmv.test" } as never;

    it("laisse confirmer un compte qui a son mot de passe", async () => {
      await expect(hookWith({ id: "c1" })?.(USER, undefined)).resolves.toBeUndefined();
    });

    // Confirmer puis dire « connecte-toi » mènerait à une 401 sans issue.
    it("renvoie vers la page de retour, qui dira de choisir un mot de passe", async () => {
      const request = new Request(
        "http://localhost:3001/api/auth/verify-email?token=t&callbackURL=http%3A%2F%2Flocalhost%3A5173%2Fverify-email",
      );

      const refusal = await hookWith(null)?.(USER, request).catch((error: unknown) => error);

      expect(refusal).toMatchObject({ statusCode: 302 });
      expect((refusal as { headers: Headers }).headers.get("location")).toBe(
        "http://localhost:5173/verify-email?error=PASSWORD_REQUIRED",
      );
    });

    it("refuse en 403 nommé quand aucune page de retour n'est donnée", async () => {
      await expect(hookWith(null)?.(USER, undefined)).rejects.toMatchObject({
        statusCode: 403,
        body: { code: "PASSWORD_REQUIRED" },
      });
    });
  });

  describe("réinitialisation du mot de passe", () => {
    function setup() {
      const update = vi.fn(() => Promise.resolve({}));
      const prisma = { user: { update } } as unknown as PrismaClient;
      const onReset = authWith({}, prisma).options.emailAndPassword?.onPasswordReset;
      return { update, onReset };
    }

    // Le lien est arrivé dans la boîte : l'adresse est prouvée, comme par la confirmation.
    it("confirme l'adresse d'un compte qui ne l'était pas", async () => {
      const { update, onReset } = setup();
      await onReset?.({ user: { id: "u1", emailVerified: false } as never });
      expect(update).toHaveBeenCalledExactlyOnceWith({
        where: { id: "u1" },
        data: { emailVerified: true },
      });
    });

    it("n'écrit rien pour une adresse déjà confirmée", async () => {
      const { update, onReset } = setup();
      await onReset?.({ user: { id: "u1", emailVerified: true } as never });
      expect(update).not.toHaveBeenCalled();
    });
  });
});

describe("createAuth — type de compte à l'inscription (#600)", () => {
  // `async` comme pour `update` : le hook lève, et c'est le `await` de Better Auth qui en fait un
  // rejet — le wrapper rejoue exactement ça.
  const before = async (user: Record<string, unknown>) => {
    const hook = authWith().options.databaseHooks?.user?.create?.before;
    return hook?.({ email: "f@cmv.test", name: "F", ...user } as never);
  };

  it("accepte une entreprise seule, et la fait atterrir dans son espace", async () => {
    await expect(before({ isCompany: true })).resolves.toMatchObject({
      data: { isCompany: true, isCoach: false, isAthlete: false, role: Role.COMPANY },
    });
  });

  it("déduit le persona d'un compte qui coache et/ou s'entraîne", async () => {
    await expect(before({ isCoach: true, isAthlete: true })).resolves.toMatchObject({
      data: { isCompany: false, role: Role.COACH },
    });
    await expect(before({ isAthlete: true })).resolves.toMatchObject({
      data: { role: Role.ATHLETE },
    });
  });

  // Un refus ici deviendrait un succès générique (#270) : `image` est vidé, l'inscription passe.
  it("vide l'image envoyée à l'inscription (#118)", async () => {
    await expect(
      before({ isAthlete: true, image: "https://ailleurs.test/pixel.gif" }),
    ).resolves.toMatchObject({ data: { image: null } });
  });

  // Le CHECK le refuserait aussi, mais en 500 : ici, une erreur que le client sait lire.
  it.each([
    ["coach", { isCoach: true }],
    ["athlète", { isAthlete: true }],
  ])("refuse une entreprise qui serait aussi %s", async (_, capability) => {
    await expect(before({ isCompany: true, ...capability })).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  it("refuse un compte sans aucun type", async () => {
    await expect(before({})).rejects.toMatchObject({ statusCode: 400 });
  });

  /**
   * La porte de #263 tient aussi à la création, pour tout chemin qui ne passerait pas par
   * `/sign-up/email` : sans elle, un plugin qui crée des comptes contournerait l'invitation.
   */
  it("refuse la création sur un environnement fermé, avec le type demandé", async () => {
    const mayCreateAccount = vi.fn<AuthConfig["mayCreateAccount"]>(() => Promise.resolve(false));
    const hook = authWith({ mayCreateAccount }).options.databaseHooks?.user?.create?.before;

    await expect(
      hook?.({ email: "f@cmv.test", name: "F", isCompany: true } as never),
    ).rejects.toMatchObject({ statusCode: 403 });
    expect(mayCreateAccount).toHaveBeenCalledExactlyOnceWith("f@cmv.test", { isCompany: true });
  });
});

describe("createAuth — l'entreprise du compte Entreprise (#600)", () => {
  function setup(upsert: () => Promise<unknown>) {
    const remove = vi.fn(() => Promise.resolve({}));
    const prisma = {
      organization: { upsert: vi.fn(upsert) },
      user: { delete: remove },
    } as unknown as PrismaClient;
    const after = authWith({}, prisma).options.databaseHooks?.user?.create?.after;
    const run = (user: Record<string, unknown>) => after?.({ id: "usr_f", ...user } as never);
    return { prisma, remove, run };
  }

  it("crée l'entreprise sous l'id du compte, de façon rejouable", async () => {
    const { prisma, run } = setup(() => Promise.resolve({}));

    await run({ isCompany: true });

    expect(prisma.organization.upsert).toHaveBeenCalledWith({
      where: { id: "usr_f" },
      create: { id: "usr_f" },
      update: {},
    });
  });

  it("n'en crée aucune pour un compte qui coache ou s'entraîne", async () => {
    const { prisma, run } = setup(() => Promise.resolve({}));

    await run({ isCoach: true });

    expect(prisma.organization.upsert).not.toHaveBeenCalled();
  });

  /**
   * Sans transaction autour de l'inscription, un échec ici laissait un compte Entreprise sans
   * entreprise, et une adresse que la personne ne pouvait plus réutiliser.
   */
  it("supprime le compte tout juste créé si l'entreprise échoue, et rend l'échec", async () => {
    const failure = new Error("base indisponible");
    const { remove, run } = setup(() => Promise.reject(failure));

    await expect(run({ isCompany: true })).rejects.toBe(failure);
    expect(remove).toHaveBeenCalledWith({ where: { id: "usr_f" } });
  });

  it("rend l'échec d'origine même si la suppression échoue aussi", async () => {
    const failure = new Error("base indisponible");
    const { remove, run } = setup(() => Promise.reject(failure));
    remove.mockRejectedValueOnce(new Error("toujours indisponible"));

    await expect(run({ isCompany: true })).rejects.toBe(failure);
  });
});

describe("createAuth — capacités verrouillées hors de PATCH /me/capabilities", () => {
  // Le hook lève sans être `async` : on l'appelle comme Better Auth, derrière un `await`.
  const update = async (user: Record<string, unknown>) =>
    authWith().options.databaseHooks?.user?.update?.before?.(user as never);

  // Un compte ne devient pas entreprise par `/update-user`, et une entreprise n'en sort pas.
  it.each(["isCompany", "isCoach", "isAthlete", "role"])("refuse %s", async (field) => {
    await expect(update({ [field]: true })).rejects.toMatchObject({ statusCode: 400 });
  });

  it("laisse passer le reste du profil", async () => {
    await expect(update({ name: "F" })).resolves.toBeUndefined();
  });

  // La photo passe par `/me/avatar`, qui vérifie la clé et l'objet (#118).
  it("refuse image", async () => {
    await expect(update({ image: "https://ailleurs.test/pixel.gif" })).rejects.toMatchObject({
      statusCode: 400,
    });
  });

  // `/update-user` passe toujours la clé, à `undefined` quand le client ne l'envoie pas.
  it("laisse passer un renommage, image absente", async () => {
    await expect(update({ name: "Léa", image: undefined })).resolves.toBeUndefined();
  });
});

describe("createAuth — e-mails d'auth détachés de la route (#924)", () => {
  const USER = { id: "u1", email: "a@cmv.test", emailVerified: true } as never;

  /** Les trois rappels de Better Auth qui envoient un e-mail, chacun branché sur `send`. */
  function callbacksWith(send: () => void) {
    const logging = { log: vi.fn(), onError: vi.fn() };
    const prisma = { account: { deleteMany: vi.fn() } } as unknown as PrismaClient;
    const { options } = authWith(
      {
        sendResetPassword: send,
        sendVerificationEmail: send,
        notifyExistingAccount: send,
        logging,
      },
      prisma,
    );
    const callbacks = {
      reset: () =>
        options.emailAndPassword?.sendResetPassword?.({ user: USER, url: "u", token: "t" }),
      verify: () =>
        options.emailVerification?.sendVerificationEmail?.({ user: USER, url: "u", token: "t" }),
      notice: () => options.emailAndPassword?.onExistingUserSignUp?.({ user: USER }),
    };
    return { callbacks, logging };
  }

  /** Laisse passer la micro-tâche de l'envoi et celle de son éventuel échec. */
  const flush = () => new Promise((tick) => setImmediate(tick));

  /**
   * Levée en composant le message, l'exception remonterait sinon dans la route, hors du `try` de
   * Better Auth : un 500 pour une adresse inscrite seulement.
   */
  it.each(["reset", "verify", "notice"] as const)(
    "%s : une exception de l'envoi n'atteint pas la route, elle est journalisée",
    async (name) => {
      const failure = new Error("gabarit cassé");
      const { callbacks, logging } = callbacksWith(() => {
        throw failure;
      });

      await expect(callbacks[name]()).resolves.toBeUndefined();
      await flush();

      expect(logging.log).toHaveBeenCalledWith(
        "error",
        "Échec d'un e-mail d'auth parti après la réponse",
        failure,
      );
    },
  );

  // Le type `void` laisse passer une implémentation `async` : elle n'est pas attendue non plus.
  it.each(["reset", "verify", "notice"] as const)(
    "%s : une implémentation async n'est pas attendue, son rejet est journalisé",
    async (name) => {
      let fail: (error: Error) => void = () => undefined;
      const pending = new Promise<void>((_, reject) => (fail = reject));
      const { callbacks, logging } = callbacksWith(() => pending);

      await expect(callbacks[name]()).resolves.toBeUndefined();
      fail(new Error("smtp injoignable"));
      await flush();

      expect(logging.log).toHaveBeenCalledWith(
        "error",
        "Échec d'un e-mail d'auth parti après la réponse",
        expect.objectContaining({ message: "smtp injoignable" }),
      );
    },
  );
});

/**
 * La purge des comptes non confirmés (#944) compte ses 7 jours depuis `updatedAt` : chaque
 * inscription sur l'adresse et chaque lien qui y part les relancent. Sans quoi un lien demandé la
 * veille du seuil — ou l'avis suivi au sixième jour d'un compte pris — mènerait à un compte effacé.
 */
describe("createAuth — datation des comptes non confirmés (#944)", () => {
  const UNVERIFIED = { id: "u1", email: "a@cmv.test", emailVerified: false } as never;
  const VERIFIED = { id: "u1", email: "a@cmv.test", emailVerified: true } as never;

  function callbacksWith(updateMany: () => Promise<unknown>) {
    const send = vi.fn();
    const logging = { log: vi.fn(), onError: vi.fn() };
    const prisma = {
      account: { deleteMany: vi.fn(() => Promise.resolve({ count: 1 })) },
      user: { updateMany: vi.fn(updateMany) },
    } as unknown as PrismaClient;
    const { options } = authWith(
      {
        sendResetPassword: send,
        sendVerificationEmail: send,
        notifyExistingAccount: send,
        logging,
      },
      prisma,
    );
    const callbacks = {
      reset: (user: never) =>
        options.emailAndPassword?.sendResetPassword?.({ user, url: "u", token: "t" }),
      verify: (user: never) =>
        options.emailVerification?.sendVerificationEmail?.({ user, url: "u", token: "t" }),
      notice: (user: never) => options.emailAndPassword?.onExistingUserSignUp?.({ user }),
    };
    return { callbacks, send, logging, updateMany: prisma.user.updateMany };
  }

  const flush = () => new Promise((tick) => setImmediate(tick));

  it.each(["reset", "verify", "notice"] as const)(
    "%s : date le compte jamais confirmé",
    async (name) => {
      const { callbacks, updateMany } = callbacksWith(() => Promise.resolve({ count: 1 }));

      await callbacks[name](UNVERIFIED);
      await flush();

      expect(updateMany).toHaveBeenCalledExactlyOnceWith({
        where: { id: "u1", emailVerified: false },
        data: { updatedAt: expect.any(Date) },
      });
    },
  );

  it.each(["reset", "verify", "notice"] as const)(
    "%s : n'écrit rien d'un compte confirmé",
    async (name) => {
      const { callbacks, updateMany, send } = callbacksWith(() => Promise.resolve({ count: 1 }));

      await callbacks[name](VERIFIED);
      await flush();

      expect(updateMany).not.toHaveBeenCalled();
      expect(send).toHaveBeenCalledOnce();
    },
  );

  /** Détachée comme l'e-mail : la réponse n'attend pas la base, et son échec ne retient pas l'envoi. */
  it.each(["reset", "verify", "notice"] as const)(
    "%s : une datation en échec est journalisée, l'e-mail part quand même",
    async (name) => {
      const failure = new Error("base injoignable");
      const { callbacks, send, logging } = callbacksWith(() => Promise.reject(failure));

      await expect(callbacks[name](UNVERIFIED)).resolves.toBeUndefined();
      await flush();

      expect(send).toHaveBeenCalledOnce();
      expect(logging.log).toHaveBeenCalledWith(
        "error",
        "Échec de la datation d'un compte non confirmé",
        failure,
      );
    },
  );

  it.each(["reset", "verify", "notice"] as const)(
    "%s : la réponse n'attend pas la datation",
    async (name) => {
      const { callbacks } = callbacksWith(() => new Promise(() => undefined));
      await expect(callbacks[name](UNVERIFIED)).resolves.toBeUndefined();
    },
  );
});
