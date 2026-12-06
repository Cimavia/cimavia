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

type Channel = NonNullable<Awaited<ReturnType<typeof getChannel>>>;
type Presented = Awaited<ReturnType<typeof presented>>;

/** Le canal de repli qu'Expo a laissé, avec l'importance que l'utilisateur lui a donnée. */
function fallbackLeft(importance: Notifications.AndroidImportance): void {
  getChannel.mockResolvedValue({ id: FALLBACK, name: "Miscellaneous", importance } as Channel);
}

/** `Platform.OS` vaut `web` sous le harnais : on la pose, comme `timer-alert.test.ts`. */
function onPlatform(os: typeof Platform.OS): void {
  Object.assign(Platform, { OS: os });
}

beforeEach(() => {
  onPlatform("android");
  getChannel.mockResolvedValue(null);
  presented.mockResolvedValue([]);
});

afterEach(() => {
  onPlatform(ORIGINAL_OS);
});

describe("ensurePushChannel (#891)", () => {
  it("pose le canal des push sous le nom donné, en importance haute, sans son maison", async () => {
    await ensurePushChannel("Activité");

    expect(setChannel).toHaveBeenCalledExactlyOnceWith(PUSH_CHANNEL_ID, {
      name: "Activité",
      importance: Notifications.AndroidImportance.HIGH,
    });
    // Rien à retirer : sans repli, pas d'appel pour rien.
    expect(deleteChannel).not.toHaveBeenCalled();
  });

  // Le canal « Miscellaneous » qu'Expo a ouvert avant ce correctif resterait sinon dans les
  // réglages, vide, à côté du nôtre.
  it("retire ensuite le canal de repli d'expo", async () => {
    fallbackLeft(Notifications.AndroidImportance.HIGH);

    await ensurePushChannel("Activity");

    expect(deleteChannel).toHaveBeenCalledExactlyOnceWith(FALLBACK);
    expect(setChannel.mock.invocationCallOrder[0]).toBeLessThan(
      deleteChannel.mock.invocationCallOrder[0] ?? 0,
    );
  });

  // Un athlète qui avait coupé « Miscellaneous » ne doit pas se remettre à recevoir des bannières.
  it("reprend l'importance choisie sur le canal de repli", async () => {
    fallbackLeft(Notifications.AndroidImportance.NONE);

    await ensurePushChannel("Activité");

    expect(setChannel).toHaveBeenCalledExactlyOnceWith(PUSH_CHANNEL_ID, {
      name: "Activité",
      importance: Notifications.AndroidImportance.NONE,
    });
  });

  // Retirer un canal efface ce qu'il affiche : un push pas encore lu disparaîtrait.
  it("garde le canal de repli tant qu'une notification est affichée", async () => {
    fallbackLeft(Notifications.AndroidImportance.HIGH);
    presented.mockResolvedValue([{}] as Presented);

    await ensurePushChannel("Activité");

    expect(setChannel).toHaveBeenCalled();
    expect(deleteChannel).not.toHaveBeenCalled();
  });

  // Retirer le repli sans que le nôtre existe ne servirait à rien : le prochain push le recréerait.
  it("garde le canal de repli quand le sien n'a pas pu être posé", async () => {
    fallbackLeft(Notifications.AndroidImportance.HIGH);
    setChannel.mockRejectedValueOnce(new Error("indisponible"));

    await expect(ensurePushChannel("Activité")).resolves.toBeUndefined();

    expect(deleteChannel).not.toHaveBeenCalled();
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
