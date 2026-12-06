import { onlineManager, useMutation } from "@tanstack/react-query";
import { act, waitFor } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { press, renderRn } from "@/test/render";
import { CmvAwaitingNetwork } from "./CmvAwaitingNetwork";

const LINE = "common.awaitingNetwork";

/**
 * Un envoi branché sur une VRAIE mutation : c'est TanStack Query qui décide de la pause, et le test
 * vérifie que la ligne suit ce qu'il décide — pas un `isPaused` posé à la main.
 */
function Sender({ send, scope }: Readonly<{ send: () => Promise<unknown>; scope?: string }>) {
  const mutation = useMutation({
    mutationFn: send,
    ...(scope == null ? {} : { scope: { id: scope } }),
  });
  return (
    <>
      <button type="button" onClick={() => mutation.mutate()}>
        envoyer
      </button>
      <CmvAwaitingNetwork paused={mutation.isPaused} />
    </>
  );
}

function pressSend(container: HTMLElement) {
  const button = container.querySelector("button");
  if (button == null) throw new Error("bouton introuvable");
  press(button);
}

afterEach(() => {
  act(() => onlineManager.setOnline(true));
});

describe("CmvAwaitingNetwork", () => {
  it("ne dit rien tant que rien n'attend", () => {
    const { queryByText } = renderRn(<Sender send={() => Promise.resolve()} />);

    expect(queryByText(LINE)).toBeNull();
  });

  /** Le cas de #948 : en salle, sans réseau, l'envoi ne part pas et rien ne le disait. */
  it("dit qu'un envoi lancé hors ligne partira au retour du réseau", async () => {
    act(() => onlineManager.setOnline(false));
    const { container, queryByText } = renderRn(<Sender send={() => Promise.resolve()} />);

    pressSend(container);

    await waitFor(() => expect(queryByText(LINE)).not.toBeNull());
  });

  it("se retire quand le réseau revient et que l'envoi repart", async () => {
    act(() => onlineManager.setOnline(false));
    const { container, queryByText } = renderRn(<Sender send={() => Promise.resolve()} />);
    pressSend(container);
    await waitFor(() => expect(queryByText(LINE)).not.toBeNull());

    act(() => onlineManager.setOnline(true));

    await waitFor(() => expect(queryByText(LINE)).toBeNull());
  });

  /** Un retrait n'est pas un envoi : l'appelant nomme ce qui attend. */
  it("dit le libellé de l'appelant quand il en donne un", () => {
    act(() => onlineManager.setOnline(false));

    const { queryByText } = renderRn(<CmvAwaitingNetwork paused label="le retrait attend" />);

    expect(queryByText("le retrait attend")).not.toBeNull();
    expect(queryByText(LINE)).toBeNull();
  });

  /**
   * Une mutation à `scope` qui attend la précédente de sa file est AUSSI en pause, réseau ou pas
   * (les notes vocales, #858) : lire `isPaused` seul l'aurait annoncée hors ligne.
   */
  it("reste muette pour un envoi qui attend sa file en ligne", async () => {
    let finish: () => void = () => undefined;
    const slow = () =>
      new Promise<void>((resolve) => {
        finish = resolve;
      });
    const { container, queryByText } = renderRn(<Sender send={slow} scope="note" />);

    pressSend(container);
    pressSend(container);

    await act(() => new Promise((resolve) => setTimeout(resolve, 0)));
    expect(queryByText(LINE)).toBeNull();
    act(() => finish());
  });
});
