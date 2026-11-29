import type { RefCallback } from "react";
import { useTranslation } from "react-i18next";
import { CmvButton } from "./CmvButton";

/** Ce que la ligne lit d'une liste par pages : le repère, et où en est la page demandée. */
export type CmvPageLoad = {
  /** Le repère : quand il entre à l'écran, la page suivante se charge. */
  sentinelRef: RefCallback<Element>;
  loading: boolean;
  /** La dernière page demandée n'est pas arrivée. Plus rien ne part seul : c'est `retry`. */
  failed: boolean;
  retry: () => void;
};

type CmvPageLoadRowProps = {
  pages: CmvPageLoad;
  loadingLabel: string;
  errorLabel: string;
};

/**
 * Le bord d'une liste par pages — la tête du fil (#77), le pied de la boîte des débriefs (#201) :
 * le repère qui fait charger la page suivante quand le lecteur y arrive, et ce qu'il en est. Rien
 * tant que tout va bien, une ligne pendant le chargement, une ligne et un bouton quand il a échoué.
 *
 * La région `<output>` (rôle `status`) est TOUJOURS montée, comme celle de la pastille : une
 * région qui naît avec son contenu n'est pas annoncée.
 */
export function CmvPageLoadRow({ pages, loadingLabel, errorLabel }: Readonly<CmvPageLoadRowProps>) {
  const { t } = useTranslation();
  const failed = pages.failed && !pages.loading;
  return (
    <div className="flex flex-col items-center gap-cmv-xs">
      <div ref={pages.sentinelRef} aria-hidden className="h-px w-full" />
      <output className="block text-cmv-caption text-cmv-text-mid">
        {pages.loading ? loadingLabel : null}
        {failed ? errorLabel : null}
      </output>
      {failed ? (
        <CmvButton variant="secondary" onClick={pages.retry}>
          {t("common.retry")}
        </CmvButton>
      ) : null}
    </div>
  );
}
