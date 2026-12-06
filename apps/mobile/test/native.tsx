import type { EffectCallback, ReactNode } from "react";
import { useEffect } from "react";
import { vi } from "vitest";

/**
 * Les modules NATIFS, remplacés pour tous les tests du mobile.
 *
 * Même raisonnement que l'`AsyncStorage` de `setup.ts`, étendu au reste : ces paquets appellent un
 * pont React Native qui n'existe pas dans un worker Node. Un test qui les atteindrait échouerait
 * sur l'absence du pont — un rouge qui ne dit rien du code testé. Ils sont donc coupés ICI, au
 * niveau du harnais, pour qu'aucun test ne PUISSE en dépendre par accident.
 *
 * Le point de passage est `expo-modules-core` : tout module Expo en dérive, et c'est lui qui lit
 * `globalThis.expo`, la poignée JSI que seul le runtime natif pose. Le mocker suffit à faire
 * tomber la chaîne entière — c'est le seul mock du fichier qui soit structurel, les autres ne font
 * que rendre leur module utilisable.
 *
 * Ce qui n'est PAS mocké, et volontairement : `react-native` lui-même. Il est aliasé vers
 * `react-native-web` (cf. `vitest.config.ts`), donc `View`, `Text` et `Pressable` sont les VRAIS
 * composants, avec leur vraie mécanique d'événements. Un mock les aurait remplacés par des coques
 * qui rendent tous les tests verts sans rien éprouver. Seul `RefreshControl` y est remplacé, et
 * pour la raison inverse — voir son double, plus bas (#509).
 */

/**
 * Ce fichier n'exporte RIEN : un `export` d'une valeur `vi.hoisted` est refusé dans un fichier de
 * `setupFiles`. Un test qui veut interroger un mock importe le module — `import { router } from
 * "expo-router"` lui rend l'objet mocké, `vi.mocked(useLocalSearchParams).mockReturnValue({ … })`
 * lui pose des paramètres d'URL. Le `vi.clearAllMocks()` de `setup.ts` les remet à zéro entre deux
 * tests.
 */

vi.mock("expo-modules-core", () => ({
  EventEmitter: class {},
  NativeModule: class {},
  SharedObject: class {},
  SharedRef: class {},
  NativeModulesProxy: {},
  requireNativeModule: () => ({}),
  requireOptionalNativeModule: () => null,
  CodedError: class extends Error {},
  UnavailabilityError: class extends Error {},
  Platform: { OS: "ios" },
}));

/**
 * Le tirer-pour-rafraîchir. `react-native-web` rend `RefreshControl` en simple `View` et JETTE
 * `onRefresh` : le seul contrôle direct de l'utilisateur sur la fraîcheur était inatteignable, sur
 * les huit écrans qui l'offrent (#509). Le reste du module reste le VRAI.
 *
 * Le double pose un marqueur À CÔTÉ du contenu, pas autour : enveloppé, tout tap dans la liste
 * remonterait jusqu'à lui et rafraîchirait. Un test le tape avec
 * `press(container.querySelector("[data-refresh]"))` et lit l'état dans sa valeur.
 */
vi.mock("react-native", async (importOriginal) => {
  const original = await importOriginal<typeof import("react-native")>();
  const RefreshControl = ({
    refreshing,
    onRefresh,
    children,
  }: Readonly<{ refreshing: boolean; onRefresh?: () => void; children?: ReactNode }>) => (
    <>
      <button type="button" data-refresh={refreshing ? "running" : "idle"} onClick={onRefresh} />
      {children}
    </>
  );
  return { ...original, RefreshControl };
});

/**
 * L'icône rend un marqueur inerte plutôt qu'un glyphe. Elle reste ATTEIGNABLE par son nom —
 * `container.querySelector('[data-icon="mic-outline"]')` — parce que plusieurs boutons du mobile
 * n'ont que leur icône pour se distinguer. Sa couleur est une valeur et non une classe : elle se
 * lit donc ici, sur `data-color` (#949).
 */
vi.mock("@expo/vector-icons", () => {
  const Icon = ({ name, color }: Readonly<{ name: string; color?: string }>) => (
    <span data-icon={name} data-color={color} />
  );
  return { Ionicons: Icon, MaterialIcons: Icon, Feather: Icon };
});

vi.mock("expo-router", () => {
  // Défini DANS la fabrique et non au module : un `export` d'une valeur `vi.hoisted` est refusé
  // dans un fichier de `setupFiles`. Un test le récupère en important `router` d'"expo-router",
  // qui lui rend cet objet-ci.
  const router = {
    push: vi.fn(),
    replace: vi.fn(),
    back: vi.fn(),
    navigate: vi.fn(),
    dismissAll: vi.fn(),
    setParams: vi.fn(),
  };
  const navigation = { reset: vi.fn(), setOptions: vi.fn() };
  return {
    router,
    useRouter: () => router,
    useNavigation: () => navigation,
    useLocalSearchParams: vi.fn(() => ({}) as Record<string, string>),
    usePathname: () => "/",
    // Le vrai déclenche à la prise de focus ; dans un test l'écran monté EST l'écran au premier
    // plan, donc l'exécuter une fois est le comportement fidèle, pas un raccourci.
    useFocusEffect: (callback: EffectCallback) => {
      // biome-ignore lint/correctness/useExhaustiveDependencies: fidèle au vrai hook, qui ne rejoue qu'au changement de focus
      useEffect(callback, []);
    },
    Redirect: ({ href }: Readonly<{ href: string }>) => <span data-redirect={String(href)} />,
    Link: ({ children }: Readonly<{ children: ReactNode }>) => <>{children}</>,
    Stack: Object.assign(({ children }: Readonly<{ children?: ReactNode }>) => <>{children}</>, {
      Screen: () => null,
    }),
    Tabs: Object.assign(({ children }: Readonly<{ children?: ReactNode }>) => <>{children}</>, {
      Screen: () => null,
    }),
    // Un `vi.fn` pour qu'un test lise le thème qu'il a reçu : c'est CE contexte-ci que lisent les
    // navigateurs d'expo-router, pas celui de `@react-navigation/native` (#945).
    ThemeProvider: vi.fn(({ children }: Readonly<{ children?: ReactNode }>) => <>{children}</>),
    // `navigationTheme` en reprend les polices : seule leur présence compte ici.
    DefaultTheme: { fonts: {} },
  };
});

/**
 * `setAudioModeAsync` est aussi strict que le natif iOS, le plus strict des deux : un mode non
 * fourni y vaut son défaut SWIFT (`playsInSilentMode: false`), et `allowsRecording` sans
 * `playsInSilentMode` y lève. Un faux qui résolvait toujours a laissé passer #393 jusqu'à l'iPhone
 * de la bêta.
 *
 * Les hooks de lecture et d'enregistrement sont des `vi.fn` pour qu'un test puisse fixer le lecteur,
 * l'enregistreur et leur état ; leur comportement par défaut reste celui d'un appareil au repos.
 */
vi.mock("expo-audio", () => ({
  useAudioPlayer: vi.fn(() => ({
    play: vi.fn(),
    pause: vi.fn(),
    seekTo: vi.fn(async () => undefined),
    replace: vi.fn(),
    remove: vi.fn(),
    playing: false,
    currentTime: 0,
  })),
  useAudioPlayerStatus: vi.fn(() => ({
    playing: false,
    currentTime: 0,
    duration: 0,
    isLoaded: true,
    error: null,
  })),
  useAudioRecorder: vi.fn(() => ({
    record: vi.fn(),
    stop: vi.fn(),
    prepareToRecordAsync: vi.fn(async () => undefined),
    uri: null,
  })),
  useAudioRecorderState: vi.fn(() => ({ isRecording: false, durationMillis: 0 })),
  setAudioModeAsync: vi.fn(
    async (mode: Readonly<{ allowsRecording?: boolean; playsInSilentMode?: boolean }>) => {
      if (mode.allowsRecording === true && mode.playsInSilentMode !== true) {
        throw new Error(
          "playsInSilentMode == false and allowsRecording == true cannot be set on iOS",
        );
      }
    },
  ),
  requestRecordingPermissionsAsync: vi.fn(async () => ({ granted: true })),
  RecordingPresets: { HIGH_QUALITY: {} },
}));

/**
 * `useKeepAwake` a la forme du vrai : il active au montage et libère au démontage (#619). Les deux
 * moitiés sont des `vi.fn`, pour qu'un test compte les maintiens encore posés.
 */
vi.mock("expo-keep-awake", () => {
  const activateKeepAwakeAsync = vi.fn((_tag?: string) => Promise.resolve());
  const deactivateKeepAwake = vi.fn((_tag?: string) => Promise.resolve());
  return {
    activateKeepAwakeAsync,
    deactivateKeepAwake,
    useKeepAwake: (tag?: string) => {
      useEffect(() => {
        void activateKeepAwakeAsync(tag);
        return () => {
          void deactivateKeepAwake(tag);
        };
      }, [tag]);
    },
  };
});

/**
 * Le lecteur naît UNE fois par montage, comme le vrai : `useVideoPlayer` ne le recrée que si sa
 * source change, et ne rejoue son `setup` qu'à cette naissance. Un faux qui en rendait un neuf à
 * chaque rendu aurait réabonné les écouteurs et relancé `play` à chaque état — un comportement que
 * le natif n'a pas.
 *
 * Le hook est un `vi.fn` : un test retrouve le lecteur dans `mock.results`, sa source dans
 * `mock.calls`, et joue un événement en appelant l'écouteur passé à `addListener`.
 */
vi.mock("expo-video", async () => {
  const { useState } = await import("react");
  const createPlayer = () => ({
    play: vi.fn(),
    pause: vi.fn(),
    replaceAsync: vi.fn(async () => undefined),
    addListener: vi.fn(() => ({ remove: vi.fn() })),
    currentTime: 0,
    playing: false,
  });
  return {
    useVideoPlayer: vi.fn((_source: string | null, setup?: (player: unknown) => void) => {
      const [player] = useState(() => {
        const created = createPlayer();
        setup?.(created);
        return created;
      });
      return player;
    }),
    // Un `vi.fn` : un test joue la première image en appelant le `onFirstFrameRender` reçu.
    VideoView: vi.fn((_props: { onFirstFrameRender?: () => void }) => <span data-video-view="" />),
    // Le lecteur SANS vue qui sert aux vignettes (#92) : par défaut il n'en tire aucune, et
    // l'appelant retombe sur sa pastille — l'état d'un appareil sans réseau.
    createVideoPlayer: vi.fn(() => ({
      generateThumbnailsAsync: vi.fn(async () => []),
      release: vi.fn(),
    })),
  };
});

vi.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: vi.fn(async () => ({ canceled: true, assets: null })),
  launchCameraAsync: vi.fn(async () => ({ canceled: true, assets: null })),
  requestMediaLibraryPermissionsAsync: vi.fn(async () => ({ granted: true })),
  MediaType: { Images: "images", Videos: "videos" },
}));

vi.mock("expo-file-system", () => ({
  File: class {
    exists = true;
    size = 0;
    constructor(public uri: string) {}
    bytes() {
      return new Uint8Array();
    }
  },
  FileMode: { READ: "read", WRITE: "write" },
  Paths: { cache: { uri: "file:///cache/" }, document: { uri: "file:///documents/" } },
  UploadType: { BINARY_CONTENT: 0, MULTIPART: 1 },
}));

vi.mock("expo-intent-launcher", () => ({
  startActivityAsync: vi.fn(async () => ({ resultCode: -1 })),
}));

vi.mock("expo-sharing", () => ({
  isAvailableAsync: vi.fn(async () => true),
  shareAsync: vi.fn(async () => undefined),
}));

vi.mock("expo-image-manipulator", () => ({
  ImageManipulator: { manipulate: vi.fn() },
  SaveFormat: { JPEG: "jpeg", PNG: "png" },
}));

/**
 * L'encodeur vidéo (#80) est un module Nitro : sans pont natif, son import seul échouerait. Par
 * défaut il rend une COPIE — une autre URI que la source, comme le vrai.
 */
vi.mock("react-native-compressor", () => ({
  Video: { compress: vi.fn(async (uri: string) => `${uri}.compressed.mp4`) },
}));

// Connecté par défaut : le hors-ligne est un état qu'un test doit demander, pas subir.
vi.mock("expo-network", () => ({
  useNetworkState: () => ({ isConnected: true, isInternetReachable: true }),
  getNetworkStateAsync: vi.fn(async () => ({ isConnected: true, isInternetReachable: true })),
  addNetworkStateListener: vi.fn(() => ({ remove: vi.fn() })),
  // Les valeurs du vrai enum : un test qui demande la 5G l'écrit comme le code qui la lit.
  NetworkStateType: { NONE: "NONE", UNKNOWN: "UNKNOWN", CELLULAR: "CELLULAR", WIFI: "WIFI" },
}));

// Désactivé par défaut, comme dans le dev client : la relance retombe sur `retry`. Un test qui
// veut le binaire de production le demande.
vi.mock("expo-updates", () => ({
  isEnabled: false,
  reloadAsync: vi.fn(async () => undefined),
}));

vi.mock("expo-constants", () => ({
  default: { expoConfig: { scheme: "cimavia", extra: {} } },
}));

vi.mock("expo-secure-store", () => ({
  getItem: vi.fn(() => null),
  setItem: vi.fn(),
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));

/**
 * Aucun code du mobile ne l'importe : c'est `@better-auth/expo/client` qui en dépend, et il est
 * chargé par `shared/lib/auth.ts` que tout écran finit par atteindre. Sans ce mock, la chaîne
 * redescend jusqu'à `expo-modules-core` et son pont JSI absent.
 */
vi.mock("expo-linking", () => ({
  createURL: (path: string) => `cimavia://${path}`,
  openURL: vi.fn(async () => true),
  parse: (url: string) => ({ path: url, queryParams: {} }),
  useURL: () => null,
}));

vi.mock("expo-device", () => ({ isDevice: true, deviceName: "test" }));

/**
 * Les deux appels de permission rendent `granted` EN PLUS de `status` — c'est ce que le vrai
 * `NotificationPermissionsStatus` expose, et c'est le booléen que lisent `usePushToken` et
 * `timer-alert`. Le mock ne rendait que `status` : `granted` y valait `undefined`, tout appelant
 * concluait au refus, et un test écrit dessus passait au vert en n'éprouvant rien.
 *
 * Même piège, une marche plus loin (#509) : les deux énumérations que lit `timer-alert` manquaient.
 * `SchedulableTriggerInputTypes.TIME_INTERVAL` levait un `TypeError`, que le `catch` du minuteur
 * avale par conception — `scheduleTimerEnd` rendait donc TOUJOURS `null`, et le rapport comptait
 * couvert un chemin qui n'avait jamais rien programmé. Valeurs reprises du module réel.
 */
vi.mock("expo-notifications", () => ({
  getExpoPushTokenAsync: vi.fn(async () => ({ data: "ExponentPushToken[test]" })),
  getPermissionsAsync: vi.fn(async () => ({ status: "granted", granted: true, canAskAgain: true })),
  requestPermissionsAsync: vi.fn(async () => ({
    status: "granted",
    granted: true,
    canAskAgain: true,
  })),
  setNotificationHandler: vi.fn(),
  scheduleNotificationAsync: vi.fn(async () => "notif-1"),
  cancelScheduledNotificationAsync: vi.fn(async () => undefined),
  addNotificationResponseReceivedListener: vi.fn(() => ({ remove: vi.fn() })),
  setNotificationChannelAsync: vi.fn(async () => undefined),
  deleteNotificationChannelAsync: vi.fn(async () => undefined),
  getNotificationChannelAsync: vi.fn(async () => null),
  getPresentedNotificationsAsync: vi.fn(async () => []),
  AndroidImportance: { NONE: 2, HIGH: 6, MAX: 7 },
  AndroidNotificationVisibility: { UNKNOWN: 0, PUBLIC: 1, PRIVATE: 2, SECRET: 3 },
  SchedulableTriggerInputTypes: { TIME_INTERVAL: "timeInterval" },
}));

/**
 * Les deux fournisseurs de mise en page rendent leurs enfants et rien d'autre. Ils portent des
 * marges (encoche, clavier) qui n'existent pas en jsdom : les simuler produirait des nombres
 * inventés, et aucun test n'affirme sur une marge.
 */
vi.mock("react-native-safe-area-context", () => ({
  SafeAreaProvider: ({ children }: Readonly<{ children: ReactNode }>) => <>{children}</>,
  SafeAreaView: ({ children }: Readonly<{ children: ReactNode }>) => <>{children}</>,
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

vi.mock("react-native-keyboard-controller", () => ({
  KeyboardProvider: ({ children }: Readonly<{ children: ReactNode }>) => <>{children}</>,
  KeyboardAvoidingView: ({ children }: Readonly<{ children: ReactNode }>) => <>{children}</>,
}));
