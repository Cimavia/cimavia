import { useTranslation } from "react-i18next";
import { ActivityIndicator, View } from "react-native";
import { CmvButton } from "./CmvButton";
import { CmvText } from "./CmvText";

/** Le chargement d'une page de plus, tel que son pied l'affiche et le relance. */
export type CmvPageLoad = {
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
 * Le pied d'une liste qui se charge par pages : rien tant que tout va bien, un indicateur pendant
 * le chargement, une ligne et « Réessayer » quand il a échoué. Né en tête du fil (#77), repris au
 * pied de la boîte des débriefs (#201) : chacun ne fournit que ses deux phrases. Pas de maquette :
 * les tokens de légende du fil.
 *
 * La région annoncée est TOUJOURS montée : une région qui naît avec son contenu n'est pas lue
 * par TalkBack.
 */
export function CmvPageLoadRow({ pages, loadingLabel, errorLabel }: Readonly<CmvPageLoadRowProps>) {
  const { t } = useTranslation();
  const failed = pages.failed && !pages.loading;
  return (
    <View className="items-center gap-2 py-2">
      <View accessibilityLiveRegion="polite" className="items-center gap-1">
        {pages.loading ? (
          <>
            <ActivityIndicator />
            <CmvText className="text-cmv-text-mid text-xs">{loadingLabel}</CmvText>
          </>
        ) : null}
        {failed ? (
          <CmvText className="text-center text-cmv-text-mid text-xs">{errorLabel}</CmvText>
        ) : null}
      </View>
      {failed ? <CmvButton label={t("common.retry")} onPress={pages.retry} /> : null}
    </View>
  );
}
