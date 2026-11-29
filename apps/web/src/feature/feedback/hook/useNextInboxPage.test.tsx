import type { CoachFeedbackSummaryDto } from "@cmv/shared";
import { act, render, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { CmvPageLoad } from "@/shared/component";
import { useNextInboxPage } from "./useNextInboxPage";

/**
 * jsdom n'a pas d'`IntersectionObserver` : celui-ci retient le rappel du DERNIER observateur — un
 * repère observé à neuf se signale d'emblée, comme le vrai (`useWhenInView`).
 */
let intersect: (visible: boolean) => void = () => undefined;
let observers = 0;

class FakeIntersectionObserver {
  constructor(private readonly callback: (entries: { isIntersecting: boolean }[]) => void) {}
  observe() {
    observers += 1;
    intersect = (visible) => act(() => this.callback([{ isIntersecting: visible }]));
  }
  disconnect() {
    intersect = () => undefined;
  }
}

type Query = Parameters<typeof useNextInboxPage>[0];

const feedback = (id: string) => ({ id }) as CoachFeedbackSummaryDto;

function query(overrides: Partial<Query> = {}): Query {
  return {
    data: [feedback("f1")],
    fetchNextPage: vi.fn().mockResolvedValue({ isFetchNextPageError: false }),
    hasNextPage: true,
    isFetching: false,
    isFetchingNextPage: false,
    ...overrides,
  } as Query;
}

let pages: CmvPageLoad;

function Harness({ inbox, box }: Readonly<{ inbox: Query; box: string }>) {
  pages = useNextInboxPage(inbox, box);
  return <div ref={pages.sentinelRef} />;
}

function setup(inbox: Query, box = "todo|") {
  const view = render(<Harness inbox={inbox} box={box} />);
  return (next: Query, nextBox = box) => view.rerender(<Harness inbox={next} box={nextBox} />);
}

beforeEach(() => {
  observers = 0;
  vi.stubGlobal("IntersectionObserver", FakeIntersectionObserver);
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("useNextInboxPage (#201)", () => {
  it("ne charge rien tant que le coach n'est pas arrivé au pied de la liste", () => {
    const inbox = query();
    setup(inbox);
    expect(inbox.fetchNextPage).not.toHaveBeenCalled();
  });

  it("charge la page suivante quand le repère entre à l'écran", () => {
    const inbox = query();
    setup(inbox);

    intersect(true);

    expect(inbox.fetchNextPage).toHaveBeenCalledOnce();
  });

  it("ne demande rien au bout de la boîte, ni pendant qu'une page est en route", () => {
    for (const inbox of [query({ hasNextPage: false }), query({ isFetchingNextPage: true })]) {
      setup(inbox);
      intersect(true);
      expect(inbox.fetchNextPage).not.toHaveBeenCalled();
    }
  });

  // Une page trop courte ne repousse pas le repère : le nouveau dernier débrief le fait réobserver.
  it("redemande quand la page arrivée laisse le repère à l'écran", () => {
    const rerender = setup(query());
    intersect(true);

    const next = query({ data: [feedback("f1"), feedback("f2")] });
    rerender(next);

    expect(observers).toBe(2);
    intersect(true);
    expect(next.fetchNextPage).toHaveBeenCalledOnce();
  });

  // Un sondage lancé pendant que la page était en route l'annule sans erreur : sa fin réobserve.
  it("réobserve le repère à la fin d'une relecture", () => {
    const rerender = setup(query());
    rerender(query({ isFetching: true }));
    const settled = query();
    rerender(settled);

    expect(observers).toBe(3);
    intersect(true);
    expect(settled.fetchNextPage).toHaveBeenCalledOnce();
  });

  it("retient l'échec : plus rien ne part seul, « Réessayer » relance", async () => {
    const inbox = query({
      fetchNextPage: vi.fn().mockResolvedValue({ isFetchNextPageError: true }),
    });
    setup(inbox);
    intersect(true);
    await waitFor(() => expect(pages.failed).toBe(true));

    intersect(true);
    expect(inbox.fetchNextPage).toHaveBeenCalledOnce();

    act(() => pages.retry());
    expect(inbox.fetchNextPage).toHaveBeenCalledTimes(2);
  });

  // Une autre boîte repart de sa tête : l'échec pris dans « Tous » n'y vaut rien.
  it("oublie l'échec en changeant de boîte", async () => {
    const failing = query({
      fetchNextPage: vi.fn().mockResolvedValue({ isFetchNextPageError: true }),
    });
    const rerender = setup(failing, "all|");
    intersect(true);
    await waitFor(() => expect(pages.failed).toBe(true));

    rerender(query(), "todo|");

    expect(pages.failed).toBe(false);
  });
});
