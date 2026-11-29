import { act, renderHook } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useDebouncedValue } from "./useDebouncedValue";

beforeEach(() => vi.useFakeTimers());
afterEach(() => vi.useRealTimers());

describe("useDebouncedValue", () => {
  it("rend d'emblée la première valeur", () => {
    const { result } = renderHook(() => useDebouncedValue("léa", 300));
    expect(result.current).toBe("léa");
  });

  // Une requête par mot tapé : les valeurs intermédiaires ne sortent jamais.
  it("ne rend la nouvelle valeur qu'une fois la frappe arrêtée", () => {
    const { result, rerender } = renderHook(({ value }) => useDebouncedValue(value, 300), {
      initialProps: { value: "" },
    });

    rerender({ value: "l" });
    act(() => vi.advanceTimersByTime(200));
    rerender({ value: "le" });
    act(() => vi.advanceTimersByTime(200));
    expect(result.current).toBe("");

    act(() => vi.advanceTimersByTime(100));
    expect(result.current).toBe("le");
  });
});
