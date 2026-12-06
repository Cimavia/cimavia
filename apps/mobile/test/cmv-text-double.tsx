import type { ReactNode } from "react";

/**
 * `CmvText` dont la classe se LIT : NativeWind ne pose pas `className` dans le DOM de test. Un test
 * qui affirme une couleur de texte le double par celui-ci —
 * `vi.mock("…/CmvText", async () => ({ CmvText: (await import("@/test/cmv-text-double")).CmvTextWithClass }))`
 * — et lit `data-class`.
 */
export function CmvTextWithClass({
  className,
  children,
}: Readonly<{ className?: string; children?: ReactNode }>) {
  return <span data-class={className}>{children}</span>;
}
