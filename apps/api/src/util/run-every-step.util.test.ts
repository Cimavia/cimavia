import { describe, expect, it, vi } from "vitest";
import { runEveryStep } from "./run-every-step.util";

describe("runEveryStep", () => {
  it("rend le résultat de chaque étape sous sa clé, dans l'ordre", async () => {
    const order: string[] = [];
    const result = await runEveryStep(
      {
        first: async () => {
          order.push("first");
          return 1;
        },
        second: async () => {
          order.push("second");
          return "deux";
        },
      },
      "échec",
    );
    expect(result).toEqual({ first: 1, second: "deux" });
    expect(order).toEqual(["first", "second"]);
  });

  it("tente les étapes suivantes quand une échoue, puis lève toutes les erreurs ensemble", async () => {
    const first = new Error("premier");
    const third = new Error("troisième");
    const second = vi.fn().mockResolvedValue(2);

    const run = runEveryStep(
      {
        first: () => Promise.reject(first),
        second,
        third: () => Promise.reject(third),
      },
      "tick : échec",
    );

    await expect(run).rejects.toMatchObject({ message: "tick : échec", errors: [first, third] });
    expect(second).toHaveBeenCalledOnce();
  });
});
