import { type ReactElement, useState } from "react";
import { cn } from "@/shared/util/cn.util";
import { CmvButton } from "./CmvButton";

type CmvConfirmButtonProps = {
  label: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void;
  disabled?: boolean;
  /**
   * Contenu du bouton au repos, quand `label` ne doit pas s'écrire — une icône dans une rangée
   * d'actions serrée. `label` reste utilisé comme intitulé accessible, jamais perdu.
   */
  icon?: ReactElement | undefined;
  /**
   * Ce que la confirmation engage, écrit UNE FOIS le bouton armé. Au repos il n'y a rien à
   * avertir ; armé, c'est le dernier moment où le dire. Omis, le bouton se comporte comme avant.
   */
  confirmHint?: string | undefined;
  /**
   * Pourquoi le geste est fermé. Fourni, il désactive le bouton ET l'explique au survol. Un
   * `title` sur un bouton désactivé ne s'affiche pas de façon fiable (le navigateur ne lui passe
   * pas le survol) : la raison vit sur une enveloppe, et le bouton laisse passer le pointeur.
   */
  disabledReason?: string | undefined;
  /**
   * La place de l'état armé, quand il ne tient pas où était le bouton : sur une carte étroite, il
   * passe sous le titre, sur toute sa largeur (#690). Omis, il prend la place du bouton.
   */
  armedClassName?: string | undefined;
  /**
   * Ce que le geste fait : détruire (`danger`, par défaut) ou changer ce qui existe sans rien
   * retirer (`change`) — insérer une semaine fait glisser la suite, elle ne supprime rien (#231).
   * Le rouge d'une suppression y mentirait.
   */
  tone?: "danger" | "change";
};

/**
 * Action lourde de conséquences, en deux temps : un 1er clic « arme » le bouton, le 2e confirme.
 * Évite `window.confirm` (non stylable, non traduisible par i18next) tout en protégeant
 * d'un clic accidentel.
 */
export function CmvConfirmButton({
  label,
  confirmLabel,
  cancelLabel,
  onConfirm,
  disabled,
  icon,
  confirmHint,
  disabledReason,
  armedClassName,
  tone = "danger",
}: Readonly<CmvConfirmButtonProps>) {
  const [armed, setArmed] = useState(false);
  // Au repos comme fermé, le même visage : le libellé au ton du geste, ou l'icône seule, carrée.
  const face =
    icon == null ? { variant: tone, children: label } : { variant: "ghost" as const, icon };

  if (disabledReason != null) {
    return (
      <span title={disabledReason} className="inline-flex [&>button]:pointer-events-none">
        {/* `title` gardé : c'est l'intitulé accessible d'un bouton-icône, pas une info-bulle. */}
        <CmvButton {...face} title={label} disabled />
      </span>
    );
  }

  if (!armed) {
    return <CmvButton {...face} title={label} disabled={disabled} onClick={() => setArmed(true)} />;
  }

  return (
    <div className={cn("flex flex-wrap items-center gap-cmv-xs", armedClassName)}>
      {confirmHint == null ? null : (
        <span className="text-cmv-caption text-cmv-text-mid">{confirmHint}</span>
      )}
      <CmvButton
        variant={tone}
        disabled={disabled}
        onClick={() => {
          setArmed(false);
          onConfirm();
        }}
      >
        {confirmLabel}
      </CmvButton>
      <CmvButton variant="ghost" disabled={disabled} onClick={() => setArmed(false)}>
        {cancelLabel}
      </CmvButton>
    </div>
  );
}
