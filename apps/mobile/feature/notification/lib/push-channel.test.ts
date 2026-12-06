import { PUSH_CHANNEL_ID } from "@cmv/shared";
import * as Notifications from "expo-notifications";
import { Platform } from "react-native";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ensurePushChannel } from "./push-channel";

const FALLBACK = "expo_notifications_fallback_notification_channel";
const ORIGINAL_OS = Platform.OS;
const getChannel = vi.mocked(Notifications.getNotificationChannelAsync);
const setChannel = vi.mocked(Notifications.setNotificationChannelAsync);
const deleteChannel = vi.mocked(Notifications.deleteNotificationChannelAsync);
const presented = vi.mocked(Notifications.getPresentedNotificationsAsync);

type Channel = Notifications.NotificationChannel;
type Presented = Awaited<ReturnType<typeof presented>>;

/** Les canaux déjà sur l'appareil, par identifiant. */
let channels: Record<string, Channel>;

/** Le canal de repli qu'Expo a laissé : ses réglages de création, retouchés par l'utilisateur. */
function fallbackLeft(overrides: Partial<Channel> = {}): void {
  channels[FALLBACK] = {
    id: FALLBACK,
    name: "Miscellaneous",
    importance: Notifications.AndroidImportance.HIGH,
    enableVibrate: true,
    vibrationPattern: null,
    lockscreenVisibility: Notifications.AndroidNotificationVisibility.UNKNOWN,
    ...overrides,
  } as Channel;
}

/** Notre canal, déjà posé par un lancement précédent. */
function ownChannelExists(): void {
  channels[PUSH_CHANNEL_ID] = { id: PUSH_CHANNEL_ID } as Channel;
}

/** Des notifications affichées, par canal DEMANDÉ — `undefined` : aucun canal lisible. */
function shown(...requested: (string | undefined)[]): void {
  presented.mockResolvedValue(
    requested.map((channelId) => ({
      request: { trigger: channelId == null ? { type: "push" } : { type: "push", channelId } },
    })) as Presented,
  );
}

/** `Platform.OS` vaut `web` sous le harnais : on la pose, comme `timer-alert.test.ts`. */
function onPlatform(os: typeof Platform.OS): void {
  Object.assign(Platform, { OS: os });
}

beforeEach(() => {
  onPlatform("android");
  channels = {};
  getChannel.mockImplementation(async (id) => channels[id] ?? null);
  presented.mockResolvedValue([]);
});

afterEach(() => {
  onPlatform(ORIGINAL_OS);
});

describe("ensurePushChannel (#891) — réglages du canal", () => {
  // Les réglages qu'Expo donne au canal de repli : un canal Android neuf, lui, ne vibre pas.
  it("pose le canal en importance haute et qui vibre, sans son maison", async () => {
    await ensurePushChannel("Activité");

    expect(setChannel).toHaveBeenCalledExactlyOnceWith(PUSH_CHANNEL_ID, {
      name: "Activité",
      importance: Notifications.AndroidImportance.HIGH,
      enableVibrate: true,
    });
  });

  // Un athlète qui avait coupé « Miscellaneous », ou sa vibration, retrouve son choix.
  it("reprend les réglages laissés sur le canal de repli", async () => {
    fallbackLeft({
      importance: Notifications.AndroidImportance.NONE,
      enableVibrate: false,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.SECRET,
      vibrationPattern: [0, 100],
    });

    await ensurePushChannel("Activité");

    expect(setChannel).toHaveBeenCalledExactlyOnceWith(PUSH_CHANNEL_ID, {
      name: "Activité",
      importance: Notifications.AndroidImportance.NONE,
      enableVibrate: false,
      lockscreenVisibility: Notifications.AndroidNotificationVisibility.SECRET,
      vibrationPattern: [0, 100],
    });
  });

  // `UNKNOWN` réécrit deviendrait PUBLIC : le message s'afficherait écran verrouillé.
  it("n'impose aucune visibilité quand l'utilisateur n'en a pas choisi", async () => {
    fallbackLeft();

    await ensurePushChannel("Activité");

    expect(setChannel.mock.calls[0]?.[1]).not.toHaveProperty("lockscreenVisibility");
    expect(setChannel.mock.calls[0]?.[1]).not.toHaveProperty("vibrationPattern");
  });

  // La langue du compte remplace celle de l'appareil juste après la connexion : le dernier nom
  // demandé doit être le dernier posé, même si la première pose traîne.
  it("pose les noms dans l'ordre demandé, une pose à la fois", async () => {
    let release = () => {};
    setChannel.mockImplementationOnce(
      () =>
        new Promise((resolve) => {
          release = () => resolve(null);
        }),
    );

    const first = ensurePushChannel("Activité");
    const second = ensurePushChannel("Activity");
    await vi.waitFor(() => expect(setChannel).toHaveBeenCalledTimes(1));
    await new Promise((resolve) => setTimeout(resolve, 0));
    // La seconde attend la première : en vol ensemble, l'ordre de retour ne serait pas garanti.
    expect(setChannel).toHaveBeenCalledTimes(1);
    release();
    await Promise.all([first, second]);

    expect(setChannel.mock.calls.map(([, channel]) => channel.name)).toEqual([
      "Activité",
      "Activity",
    ]);
  });

  it("ne fait rien sur ios, qui n'a pas de canaux", async () => {
    onPlatform("ios");

    await ensurePushChannel("Activité");

    expect(getChannel).not.toHaveBeenCalled();
    expect(setChannel).not.toHaveBeenCalled();
  });
});

describe("ensurePushChannel (#891) — retrait du canal de repli", () => {
  it("ne retire rien quand il n'y a pas de canal de repli", async () => {
    await ensurePushChannel("Activité");

    expect(deleteChannel).not.toHaveBeenCalled();
  });

  // Le canal « Miscellaneous » qu'Expo a ouvert avant ce correctif resterait sinon dans les
  // réglages, vide, à côté du nôtre.
  it("retire le canal de repli après avoir posé le sien", async () => {
    fallbackLeft();

    await ensurePushChannel("Activity");

    expect(deleteChannel).toHaveBeenCalledExactlyOnceWith(FALLBACK);
    expect(setChannel.mock.invocationCallOrder[0]).toBeLessThan(
      deleteChannel.mock.invocationCallOrder[0] ?? 0,
    );
  });

  // Retirer un canal efface ce qu'il affiche : un push pas encore lu disparaîtrait.
  it.each([
    { cas: "sans canal lisible", requested: undefined },
    { cas: "dans le canal de repli", requested: FALLBACK },
  ])("le garde tant qu'une notification affichée y vit — $cas", async ({ requested }) => {
    fallbackLeft();
    ownChannelExists();
    shown(requested);

    await ensurePushChannel("Activité");

    expect(deleteChannel).not.toHaveBeenCalled();
  });

  // Reçu entre la mise à jour et ce lancement : il demandait notre canal, qui manquait encore.
  it("le garde quand une notification demandait le sien avant qu'il existe", async () => {
    fallbackLeft();
    shown(PUSH_CHANNEL_ID);

    await ensurePushChannel("Activité");

    expect(deleteChannel).not.toHaveBeenCalled();
  });

  // Sans ce tri, un push non lu dans notre canal suffisait à garder « Miscellaneous » à vie.
  it("le retire malgré des notifications affichées dans le sien ou celui des minuteurs", async () => {
    fallbackLeft();
    ownChannelExists();
    shown(PUSH_CHANNEL_ID, "cimavia-timer");

    await ensurePushChannel("Activité");

    expect(deleteChannel).toHaveBeenCalledExactlyOnceWith(FALLBACK);
  });

  // Retirer le repli sans que le nôtre existe ne servirait à rien : le prochain push le recréerait.
  it("le garde quand le sien n'a pas pu être posé", async () => {
    fallbackLeft();
    setChannel.mockRejectedValueOnce(new Error("indisponible"));

    await expect(ensurePushChannel("Activité")).resolves.toBeUndefined();

    expect(deleteChannel).not.toHaveBeenCalled();
  });
});
