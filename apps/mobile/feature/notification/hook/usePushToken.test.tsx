import { NotificationType, PUSH_CHANNEL_ID, PushPlatform } from "@cmv/shared";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, renderHook, waitFor } from "@testing-library/react";
import Constants from "expo-constants";
import * as Notifications from "expo-notifications";
import { router } from "expo-router";
import type { ReactNode } from "react";
import { Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { revokeCurrentPushToken, usePushToken } from "@/feature/notification/hook/usePushToken";
import {
  ExercisedCapabilityProvider,
  useExercisedCapability,
} from "@/shared/hook/useExercisedCapability";
import i18n from "@/shared/lib/i18n";

const { registerMock, revokeMock, markReadMock } = vi.hoisted(() => ({
  registerMock: vi.fn(),
  revokeMock: vi.fn(),
  markReadMock: vi.fn(),
}));

vi.mock("@/feature/notification/api", async (importOriginal) => {
  const original = await importOriginal<typeof import("@/feature/notification/api")>();
  return {
    ...original,
    registerPushToken: registerMock,
    revokePushToken: revokeMock,
    notificationApi: { ...original.notificationApi, markRead: markReadMock },
  };
});

/**
 * `expo-device` est mocké par le harnais avec des VALEURS (`isDevice: true`), qu'aucun test ne peut
 * reprendre. Redéclaré ici derrière un accesseur, seule façon de jouer l'émulateur — le cas que
 * `registerDevice` traite en premier.
 */
const device = vi.hoisted(() => ({ isDevice: true }));
vi.mock("expo-device", () => ({
  get isDevice() {
    return device.isDevice;
  },
  deviceName: "test",
}));

vi.mock("@/shared/lib/auth", () => ({ authClient: { useSession: vi.fn() } }));

const { authClient } = await import("@/shared/lib/auth");

const getPermissions = vi.mocked(Notifications.getPermissionsAsync);
const requestPermissions = vi.mocked(Notifications.requestPermissionsAsync);
const addResponseListener = vi.mocked(Notifications.addNotificationResponseReceivedListener);
const setChannel = vi.mocked(Notifications.setNotificationChannelAsync);

const DENIED = { status: "denied", granted: false, canAskAgain: true };

let queryClient: QueryClient;

// Le fournisseur du titre exercé, que `app/_layout.tsx` pose à la racine : le listener bascule le
// sélecteur avant de naviguer (#344).
function wrapper({ children }: Readonly<{ children: ReactNode }>) {
  return (
    <QueryClientProvider client={queryClient}>
      <ExercisedCapabilityProvider>{children}</ExercisedCapabilityProvider>
    </QueryClientProvider>
  );
}

function signedInAs(capabilities: Readonly<{ isCoach: boolean; isAthlete: boolean }>) {
  vi.mocked(authClient.useSession).mockReturnValue({
    data: { user: { id: "u-1", ...capabilities } },
    isPending: false,
  } as ReturnType<typeof authClient.useSession>);
}

/** La session pas encore résolue : le démarrage à froid depuis un push. */
function sessionPending() {
  vi.mocked(authClient.useSession).mockReturnValue({
    data: null,
    isPending: true,
  } as ReturnType<typeof authClient.useSession>);
}

/** Rend le hook et attend que l'enregistrement d'appareil, lancé par l'effet, soit retombé. */
async function mountAndSettle() {
  renderHook(() => usePushToken(), { wrapper });
  await waitFor(() => expect(getPermissions).toHaveBeenCalled());
}

beforeEach(() => {
  device.isDevice = true;
  signedInAs({ isCoach: false, isAthlete: true });
  // Le harnais laisse `extra` vide ; sans `projectId`, Expo ne sait pas à quel projet rattacher
  // le token et `resolveExpoPushToken` s'arrête avant de le demander.
  Object.assign(Constants.expoConfig?.extra ?? {}, { eas: { projectId: "projet-de-test" } });
  registerMock.mockResolvedValue({
    id: "pt-1",
    token: "ExponentPushToken[test]",
    platform: PushPlatform.ANDROID,
    installationSecret: null,
  });
  revokeMock.mockResolvedValue(undefined);
  markReadMock.mockResolvedValue({});
  queryClient = new QueryClient({ defaultOptions: { queries: { retry: false, gcTime: 0 } } });
});

describe("permission de notification", () => {
  /**
   * Le cœur de #134, et le seul écart de cette issue qu'aucun test Android ne pouvait voir : sans
   * `allowAlert`, iOS accorde la permission SANS bannière, et le push part sans que rien ne
   * s'affiche. `timer-alert.ts` porte la même demande — les deux doivent rester jumelles.
   */
  it("demande la bannière, le son et pas de pastille sur ios", async () => {
    getPermissions.mockResolvedValueOnce(DENIED as Awaited<ReturnType<typeof getPermissions>>);

    await mountAndSettle();

    await waitFor(() =>
      expect(requestPermissions).toHaveBeenCalledWith({
        ios: { allowAlert: true, allowSound: true, allowBadge: false },
      }),
    );
  });

  // Redemander une permission déjà accordée est un no-op côté OS, mais l'appel dirait que le code
  // ne lit pas ce qu'il vient d'obtenir.
  it("ne redemande rien quand la permission est déjà accordée", async () => {
    await mountAndSettle();

    await waitFor(() => expect(registerMock).toHaveBeenCalled());
    expect(requestPermissions).not.toHaveBeenCalled();
  });

  it("n'enregistre aucun appareil quand la permission est refusée", async () => {
    getPermissions.mockResolvedValueOnce(DENIED as Awaited<ReturnType<typeof getPermissions>>);
    requestPermissions.mockResolvedValueOnce(
      DENIED as Awaited<ReturnType<typeof requestPermissions>>,
    );

    await mountAndSettle();

    await waitFor(() => expect(requestPermissions).toHaveBeenCalled());
    expect(registerMock).not.toHaveBeenCalled();
  });
});

describe("enregistrement de l'appareil", () => {
  // Un token ne vaut que rattaché à un compte : rien ne part tant que la session n'en dit aucun.
  it("attend un compte pour enregistrer l'appareil", () => {
    sessionPending();
    renderHook(() => usePushToken(), { wrapper });

    expect(getPermissions).not.toHaveBeenCalled();
    expect(registerMock).not.toHaveBeenCalled();
  });

  // Un émulateur n'a pas de service de notification : lui demander la permission afficherait un
  // refus à chaque démarrage de l'app en développement.
  it("ne demande rien sur un émulateur", async () => {
    device.isDevice = false;

    renderHook(() => usePushToken(), { wrapper });

    await waitFor(() => expect(addResponseListener).toHaveBeenCalled());
    expect(getPermissions).not.toHaveBeenCalled();
  });

  it("s'arrête quand la configuration ne porte pas de projet eas", async () => {
    Object.assign(Constants.expoConfig?.extra ?? {}, { eas: {} });

    await mountAndSettle();

    await waitFor(() => expect(getPermissions).toHaveBeenCalled());
    expect(registerMock).not.toHaveBeenCalled();
  });

  /**
   * `Platform.OS` est une propriété simple de `react-native-web`, qui vaut `web` sous le harnais :
   * la branche iOS ne s'atteint qu'en la posant. Restaurée après chaque test — l'objet est un
   * singleton partagé par tous les fichiers.
   */
  it("annonce la plateforme de l'appareil", async () => {
    Object.assign(Platform, { OS: "ios" });

    await mountAndSettle();

    await waitFor(() =>
      expect(registerMock).toHaveBeenCalledWith(
        expect.objectContaining({ platform: PushPlatform.IOS }),
      ),
    );
  });

  it("joint le secret d'installation déjà rangé", async () => {
    vi.mocked(await import("expo-secure-store")).getItemAsync.mockResolvedValueOnce("secret-connu");

    await mountAndSettle();

    await waitFor(() =>
      expect(registerMock).toHaveBeenCalledWith({
        token: "ExponentPushToken[test]",
        platform: PushPlatform.ANDROID,
        installationSecret: "secret-connu",
      }),
    );
  });

  // Premier lancement : la clé ne doit pas partir à `null`, l'API la refuserait comme une preuve
  // vide au lieu de reconnaître une installation neuve.
  it("omet la clé du secret quand l'appareil n'en a pas encore", async () => {
    await mountAndSettle();

    await waitFor(() =>
      expect(registerMock).toHaveBeenCalledWith({
        token: "ExponentPushToken[test]",
        platform: PushPlatform.ANDROID,
      }),
    );
  });

  it("range le secret que l'api vient d'émettre", async () => {
    const secureStore = vi.mocked(await import("expo-secure-store"));
    registerMock.mockResolvedValue({
      id: "pt-1",
      token: "ExponentPushToken[test]",
      platform: PushPlatform.ANDROID,
      installationSecret: "secret-neuf",
    });

    await mountAndSettle();

    await waitFor(() =>
      expect(secureStore.setItemAsync).toHaveBeenCalledWith(
        "cmv.push.installation-secret",
        "secret-neuf",
      ),
    );
  });

  /**
   * `null` veut dire « garde celui que tu as », jamais « efface-le » : réécrire ici viderait la
   * preuve de possession que l'appareil détient déjà (#90).
   */
  it("n'écrase rien quand l'api ne réémet pas de secret", async () => {
    const secureStore = vi.mocked(await import("expo-secure-store"));

    await mountAndSettle();

    await waitFor(() => expect(registerMock).toHaveBeenCalled());
    expect(secureStore.setItemAsync).not.toHaveBeenCalled();
  });

  // Une panne de push ne doit pas remonter dans un écran de planning : le hook avale, l'API trace.
  it("reste silencieux quand l'enregistrement échoue", async () => {
    registerMock.mockRejectedValue(new Error("503"));

    await expect(mountAndSettle()).resolves.toBeUndefined();
  });
});

/**
 * Le canal Android des push (#891). Le détail — importance, retrait du canal de repli — est
 * l'affaire de `push-channel.test.ts` ; ici, QUAND il est posé et sous QUEL nom.
 */
describe("canal des push", () => {
  afterEach(async () => {
    await i18n.changeLanguage("fr");
  });

  // Sans compte ni vrai téléphone : l'émulateur doit pouvoir montrer le canal dans ses réglages.
  it("pose le canal sous son nom traduit, même sur un émulateur sans compte", async () => {
    Object.assign(Platform, { OS: "android" });
    device.isDevice = false;
    sessionPending();

    renderHook(() => usePushToken(), { wrapper });

    await waitFor(() =>
      expect(setChannel).toHaveBeenCalledWith(
        PUSH_CHANNEL_ID,
        expect.objectContaining({ name: "Activité" }),
      ),
    );
  });

  // La langue du compte arrive après la connexion (#87) : le canal la suit, sans redémarrage.
  it("renomme le canal quand la langue change", async () => {
    Object.assign(Platform, { OS: "android" });
    renderHook(() => usePushToken(), { wrapper });
    await waitFor(() => expect(setChannel).toHaveBeenCalled());

    await act(async () => {
      await i18n.changeLanguage("en");
    });

    await waitFor(() =>
      expect(setChannel).toHaveBeenLastCalledWith(
        PUSH_CHANNEL_ID,
        expect.objectContaining({ name: "Activity" }),
      ),
    );
  });
});

describe("toucher une notification", () => {
  // Dans `act` : le listener note le toucher, un effet l'ouvre au rendu suivant.
  function touchPush(data: unknown) {
    const handler = addResponseListener.mock.calls[0]?.[0];
    if (handler == null) throw new Error("aucun écouteur de réponse installé");
    act(() => {
      handler({ notification: { request: { content: { data } } } } as Parameters<
        typeof handler
      >[0]);
    });
  }

  /**
   * `mutate` n'appelle l'api qu'après quelques microtâches : sans ce vidage, une assertion « rien
   * n'est marqué » passerait avant l'appel qu'elle doit exclure.
   */
  const flushMutations = () => act(() => new Promise((resolve) => setTimeout(resolve, 0)));

  /**
   * Le cache est PERSISTÉ et frais 5 min : arriver par un push sans invalider afficherait la
   * version d'avant l'événement qu'on vient d'annoncer.
   */
  it("mène à la destination annoncée et rafraîchit le cache", async () => {
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await mountAndSettle();

    touchPush({ type: NotificationType.PLAN_PUBLISHED, planId: "plan-1" });

    expect(invalidate).toHaveBeenCalled();
    expect(router.push).toHaveBeenCalledWith("/planning");
  });

  /**
   * Un cycle diffusé ne mène nulle part pour un coach seul : il se lit en athlète (#344), et le
   * builder est web-only (#20). Le cache se
   * rafraîchit quand même : il s'est bien passé quelque chose, on ne ment pas sur l'endroit.
   */
  /**
   * Même geste que la ligne du centre (#344) : un compte qui cumule, en titre coach, ouvre le push
   * d'un cycle diffusé — le planning s'ouvre, et le sélecteur passe en athlète avant.
   */
  it("bascule le titre exercé sur celui de la notification avant de l'ouvrir", async () => {
    signedInAs({ isCoach: true, isAthlete: true });
    const { result } = renderHook(
      () => {
        usePushToken();
        return useExercisedCapability();
      },
      { wrapper },
    );
    await waitFor(() => expect(getPermissions).toHaveBeenCalled());
    expect(result.current).toBe("coach");

    touchPush({ type: NotificationType.PLAN_PUBLISHED, planId: "plan-1" });

    expect(router.push).toHaveBeenCalledWith("/planning");
    expect(result.current).toBe("athlete");
  });

  /**
   * Démarrage à froid depuis un push : le toucher arrive avant la session, aucune capacité n'est
   * connue. Router là ne mènerait nulle part, et Expo ne rejoue pas la réponse — elle attend donc
   * la session, puis s'ouvre.
   */
  it("attend la session pour ouvrir un push touché au démarrage", async () => {
    sessionPending();
    const { rerender } = renderHook(() => usePushToken(), { wrapper });

    touchPush({ type: NotificationType.PLAN_PUBLISHED, planId: "plan-1" });
    expect(router.push).not.toHaveBeenCalled();

    signedInAs({ isCoach: false, isAthlete: true });
    rerender();

    await waitFor(() => expect(router.push).toHaveBeenCalledWith("/planning"));
  });

  /**
   * #98 : toucher le push vaut ouvrir sa ligne. Sans ça, le badge restait allumé, et la rafale
   * d'ajustements d'un cycle se taisait alors que l'athlète venait de le recharger.
   */
  it("marque lue la ligne qu'annonce le push touché", async () => {
    await mountAndSettle();

    touchPush({
      type: NotificationType.PLAN_SESSION_ADDED,
      planId: "plan-1",
      notificationId: "n-1",
    });

    await waitFor(() =>
      expect(markReadMock).toHaveBeenCalledExactlyOnceWith("n-1", expect.anything()),
    );
    expect(router.push).toHaveBeenCalledWith("/planning");
  });

  it("ne marque rien quand le push ne porte pas de ligne", async () => {
    await mountAndSettle();

    touchPush({ type: NotificationType.PLAN_PUBLISHED, planId: "plan-1" });
    await flushMutations();

    expect(router.push).toHaveBeenCalledWith("/planning");
    expect(markReadMock).not.toHaveBeenCalled();
  });

  // Au démarrage à froid, l'appel partirait sans session : il attend, comme la navigation.
  it("attend la session pour marquer lu un push touché au démarrage", async () => {
    sessionPending();
    const { rerender } = renderHook(() => usePushToken(), { wrapper });

    touchPush({ type: NotificationType.PLAN_UPDATED, planId: "plan-1", notificationId: "n-2" });
    await flushMutations();
    expect(markReadMock).not.toHaveBeenCalled();

    signedInAs({ isCoach: false, isAthlete: true });
    rerender();

    await waitFor(() =>
      expect(markReadMock).toHaveBeenCalledExactlyOnceWith("n-2", expect.anything()),
    );
  });

  // Ouvrir sans destination reste avoir vu : la ligne passe lue quand même.
  it("marque lu même quand la destination n'existe pas", async () => {
    signedInAs({ isCoach: true, isAthlete: false });
    await mountAndSettle();

    touchPush({ type: NotificationType.PLAN_PUBLISHED, planId: "plan-1", notificationId: "n-3" });

    await waitFor(() =>
      expect(markReadMock).toHaveBeenCalledExactlyOnceWith("n-3", expect.anything()),
    );
    expect(router.push).not.toHaveBeenCalled();
  });

  it("rafraîchit sans naviguer quand la destination n'existe pas", async () => {
    signedInAs({ isCoach: true, isAthlete: false });
    const invalidate = vi.spyOn(queryClient, "invalidateQueries");
    await mountAndSettle();

    touchPush({ type: NotificationType.PLAN_PUBLISHED, planId: "plan-1" });

    expect(invalidate).toHaveBeenCalled();
    expect(router.push).not.toHaveBeenCalled();
  });
});

describe("revokeCurrentPushToken", () => {
  // Appelé AVANT `signOut()` : sans ça, le téléphone continue de recevoir les notifications du
  // compte quitté, vers le prochain utilisateur de l'appareil.
  it("révoque le token de cet appareil", async () => {
    await revokeCurrentPushToken();

    expect(revokeMock).toHaveBeenCalledWith("ExponentPushToken[test]");
  });

  // Une déconnexion ne doit jamais échouer pour un push.
  it("n'échoue pas quand la révocation part en erreur", async () => {
    revokeMock.mockRejectedValue(new Error("500"));

    await expect(revokeCurrentPushToken()).resolves.toBeUndefined();
  });

  it("ne révoque rien quand la permission a été retirée", async () => {
    getPermissions.mockResolvedValueOnce(DENIED as Awaited<ReturnType<typeof getPermissions>>);
    requestPermissions.mockResolvedValueOnce(
      DENIED as Awaited<ReturnType<typeof requestPermissions>>,
    );

    await revokeCurrentPushToken();

    expect(revokeMock).not.toHaveBeenCalled();
  });
});

afterEach(() => {
  Object.assign(Platform, { OS: "web" });
});
