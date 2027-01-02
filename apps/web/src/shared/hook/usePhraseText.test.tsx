import { renderHook } from "@testing-library/react";
import i18next from "i18next";
import type { ReactNode } from "react";
import { I18nextProvider } from "react-i18next";
import { describe, expect, it } from "vitest";
import { usePhraseText } from "./usePhraseText";

/** Une vraie instance : la liste, sa conjonction traduite, la durée et l'interpolation. */
async function wrapperIn(lng: "fr" | "en") {
  const instance = i18next.createInstance();
  await instance.init({
    lng,
    resources: {
      fr: {
        translation: {
          common: { and: "et" },
          phrase: { who: "{{names}} en alternance", every: "toutes les {{duration}}" },
        },
      },
      en: {
        translation: {
          common: { and: "and" },
          phrase: { who: "{{names}}, alternating", every: "every {{duration}} " },
        },
      },
    },
    interpolation: { escapeValue: false },
  });
  return ({ children }: { children: ReactNode }) => (
    <I18nextProvider i18n={instance}>{children}</I18nextProvider>
  );
}

describe("usePhraseText", () => {
  it.each([
    ["fr", "toutes les 2'30KB swing, Burpees et Gainage en alternance"],
    ["en", "every 2:30 KB swing, Burpees and Gainage, alternating"],
  ] as const)("écrit clés, durées et listes dans la langue du lecteur (%s)", async (lng, said) => {
    const wrapper = await wrapperIn(lng);
    const { result } = renderHook(() => usePhraseText(), { wrapper });

    expect(
      result.current([
        { key: "phrase.every", params: { duration: { seconds: 150 } } },
        { key: "phrase.who", params: { names: ["KB swing", "Burpees", "Gainage"] } },
      ]),
    ).toBe(said);
  });
});
