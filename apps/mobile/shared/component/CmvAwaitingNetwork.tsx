import { cmvColors } from "@cmv/tokens";
import { Ionicons } from "@expo/vector-icons";
import { useTranslation } from "react-i18next";
import { View } from "react-native";
import { useAwaitingNetwork } from "@/shared/hook/useAwaitingNetwork";
import { CmvText } from "./CmvText";

type CmvAwaitingNetworkProps = {
  /** `isPaused` de la mutation — ou de plusieurs, réunies par l'appelant. */
  paused: boolean;
  /** L'espacement de l'écran qui l'accueille : la ligne se pose parmi les autres lignes d'état. */
  className?: string;
  /** Ce qui attend, déjà traduit, quand ce n'est pas un envoi — un retrait, par exemple. */
  label?: string;
};

/**
 * La ligne commune d'un envoi en attente du réseau (#948) — rien quand il n'attend pas.
 *
 * Elle dit la CONDITION autant que la promesse : une mutation en pause n'est pas persistée, et
 * l'app tuée avant le retour du réseau perd l'envoi. Annoncer « partira au retour du réseau » sans
 * elle promettrait plus que ce que l'app tient.
 */
export function CmvAwaitingNetwork({
  paused,
  className,
  label,
}: Readonly<CmvAwaitingNetworkProps>) {
  const { t } = useTranslation();
  if (!useAwaitingNetwork(paused)) return null;

  return (
    // Annoncée à son apparition : la seule autre trace est un bouton qui tourne, que TalkBack et
    // VoiceOver ne disent pas.
    <View
      accessibilityLiveRegion="polite"
      accessibilityRole="alert"
      className={`flex-row items-center gap-2 ${className ?? ""}`}
    >
      <Ionicons name="cloud-offline-outline" size={16} color={cmvColors.warning.on} />
      <CmvText className="flex-1 text-cmv-warning-on text-sm">
        {label ?? t("common.awaitingNetwork")}
      </CmvText>
    </View>
  );
}
