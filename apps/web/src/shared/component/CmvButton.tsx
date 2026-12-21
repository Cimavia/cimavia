import type { ButtonHTMLAttributes, ReactElement, ReactNode } from "react";
import { cn } from "@/shared/util/cn.util";

type CmvButtonVariant = "primary" | "secondary" | "change" | "ghost" | "danger";

/**
 * Toutes les variantes portent une bordure (`border` dans la base) : sans elle, `ghost` et `danger`
 * se lisaient comme un libellé, et le Coach ne savait pas ce qui se clique (#579). `primary` la
 * garde transparente, sinon il perdrait 2 px sur un voisin bordé d'un même pied de page. La
 * bordure de `danger` reste neutre : le texte porte déjà le danger.
 */
const VARIANT_CLASSES: Record<CmvButtonVariant, string> = {
  primary:
    "border-transparent bg-cmv-accent-fill text-cmv-text-on-fill hover:bg-cmv-accent-fill-hover",
  secondary: "border-cmv-border bg-cmv-surface-hi text-cmv-text-hi hover:border-cmv-border-hi",
  // Un secondaire qui dit un changement : le texte prend l'orange des informations de changement.
  change: "border-cmv-border bg-cmv-surface-hi text-cmv-accent-on hover:border-cmv-border-hi",
  ghost:
    "border-cmv-border text-cmv-text-mid hover:border-cmv-border-hi hover:bg-cmv-surface-hi hover:text-cmv-text-hi",
  danger: "border-cmv-border text-cmv-error-on hover:border-cmv-border-hi hover:bg-cmv-surface-hi",
};

/**
 * Un libellé, OU une icône seule. L'icône exige un `title` : c'est le seul nom du bouton pour un
 * lecteur d'écran. Elle n'a pas de pleine largeur, qui n'aurait pas de sens pour un carré. Un
 * élément et pas un `ReactNode` : un `cond && <Icon />` à `false` dessinerait un carré vide.
 */
type CmvButtonContent =
  | { children: ReactNode; icon?: never; fullWidth?: boolean }
  | { icon: ReactElement; title: string; children?: never; fullWidth?: never };

type CmvButtonProps = Pick<
  ButtonHTMLAttributes<HTMLButtonElement>,
  "type" | "disabled" | "onClick" | "title"
> &
  CmvButtonContent & { variant?: CmvButtonVariant };

/**
 * `max-w-full break-words` : un libellé qui cite un texte du Coach — « Ajouter un exercice à
 * <libellé> », un nom de fichier — ne dépasse jamais son conteneur (#584). `break-words` et non
 * `wrap-anywhere` : un libellé ordinaire garde ses mots entiers quand sa rangée se resserre, seul
 * un mot plus large que le conteneur se coupe.
 *
 * L'icône seule tient dans un carré de 24 px, bordure comprise : le minimum d'une cible au
 * pointeur (WCAG 2.2 AA, 2.5.8), centrée, à marge égale sur les quatre côtés. La marge d'un
 * libellé (`px-cmv-lg`) la logeait dans 47 px de large, ce qui écrasait le titre d'une carte de
 * la grille de semaine (#979). `p-cmv-xs` seul n'y suffit pas : 23 px, un de moins que le minimum.
 */
export function CmvButton({
  children,
  icon,
  type = "button",
  disabled,
  onClick,
  title,
  variant = "primary",
  fullWidth = false,
}: Readonly<CmvButtonProps>) {
  return (
    <button
      type={type}
      disabled={disabled}
      onClick={onClick}
      title={title}
      className={cn(
        "rounded-cmv-md border text-cmv-caption transition-colors disabled:opacity-50",
        icon == null
          ? "max-w-full break-words px-cmv-lg py-cmv-sm"
          : "inline-flex size-6 shrink-0 items-center justify-center",
        VARIANT_CLASSES[variant],
        fullWidth && "w-full",
      )}
    >
      {icon ?? children}
    </button>
  );
}
