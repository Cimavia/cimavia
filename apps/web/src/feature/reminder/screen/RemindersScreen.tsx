import { type ReminderDto, ReminderStatus } from "@cmv/shared";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { reminderKeys } from "@/feature/reminder/api";
import { ReminderCard } from "@/feature/reminder/component/ReminderCard";
import {
  usePendingReminders,
  useReminderHistory,
  useReminderSummary,
  useUpdateReminderStatus,
} from "@/feature/reminder/hook/useReminders";
import { AppShell } from "@/feature/shell";
import {
  CmvEmptyState,
  CmvErrorState,
  CmvPageLoadRow,
  CmvSegmented,
  type CmvSegmentedOption,
} from "@/shared/component";
import { useNextBoxPage } from "@/shared/hook/useNextBoxPage";

// Valeurs attendues derrière les clés i18n assemblées de ce fichier — lues par
// `pnpm check:i18n`, qui vérifie qu'elles existent toutes au catalogue.
// i18n-values reminder.segment: SEGMENTS
// i18n-values reminder.segmentName: SEGMENTS
// i18n-values reminder.empty: SEGMENTS

// Deux vues, deux lectures (#106) : à traiter (l'ordre de travail, imposé par l'API, borné) et
// traités (l'historique, par pages). Un rappel abandonné n'est pas supprimé — il reste une
// information.
const SEGMENTS = ["PENDING", "HANDLED"] as const;
type Segment = (typeof SEGMENTS)[number];

/**
 * « Mes rappels » (#45) — outil PRIVÉ du coach : aucun athlète n'a de rappel, et l'API refuse la
 * route en 403. D'où la garde de rôle, comme sur les autres écrans coach.
 *
 * Chaque segment est sa propre lecture depuis #106, et l'historique ne part qu'à son ouverture.
 * Les totaux des segments viennent donc du résumé, compté par l'API : tirés des lignes chargées,
 * ils diraient « Traités (50) » quand il y en a 130.
 */
export function RemindersScreen() {
  const { t } = useTranslation();
  const [segment, setSegment] = useState<Segment>("PENDING");
  const pending = usePendingReminders();
  const history = useReminderHistory(segment === "HANDLED");
  const summary = useReminderSummary();
  const nextPage = useNextBoxPage(history);
  const updateStatus = useUpdateReminderStatus();
  const queryClient = useQueryClient();

  const shown = segment === "PENDING" ? pending : history;
  const totals = summary.data;
  const options: CmvSegmentedOption<Segment>[] = SEGMENTS.map((value) => ({
    value,
    // Inconnu, le total ne s'écrit pas : « Traités (0) » sur une panne serait un mensonge.
    label:
      totals == null
        ? t(`reminder.segmentName.${value}`)
        : t(`reminder.segment.${value}`, {
            count: value === "PENDING" ? totals.pendingCount : totals.handledCount,
          }),
  }));

  return (
    <AppShell title={t("reminder.title")} subtitle={t("reminder.subtitle")}>
      <div className="flex flex-col gap-cmv-lg">
        <CmvSegmented
          ariaLabel={t("reminder.segmentLabel")}
          options={options}
          value={segment}
          onChange={setSegment}
        />

        {shown.isPending ? <p className="text-cmv-text-mid">{t("common.loading")}</p> : null}

        {/* Erreur, vide et chargement sont trois états distincts : « aucun rappel » sur une panne
            réseau serait un mensonge. La panne d'un segment n'éteint pas l'autre : chacun a sa
            lecture. */}
        {shown.isError && shown.data == null ? (
          <CmvErrorState
            title={t("common.errorTitle")}
            description={t("common.errorDescription")}
            retryLabel={t("common.retry")}
            // La racine, comme au mobile, et non le seul segment : la panne qui a fait tomber la
            // liste a souvent fait tomber le résumé, et les segments resteraient sans total. Elle
            // ne relit que les lectures actives — l'historique fermé n'est pas demandé.
            onRetry={() => void queryClient.invalidateQueries({ queryKey: reminderKeys.all })}
          />
        ) : null}

        {shown.data?.length === 0 ? (
          <CmvEmptyState
            title={t(`reminder.empty.${segment}.title`)}
            description={t(`reminder.empty.${segment}.description`)}
          />
        ) : null}

        {shown.data != null && shown.data.length > 0 ? (
          <ReminderList
            reminders={shown.data}
            busy={updateStatus.isPending}
            onSetStatus={(id, status) => updateStatus.mutate({ id, status })}
          />
        ) : null}

        {/* La page suivante s'ajoute EN DESSOUS de ce que le coach lit : rien ne se décale. */}
        {segment === "HANDLED" && history.hasNextPage ? (
          <CmvPageLoadRow
            pages={nextPage}
            loadingLabel={t("reminder.history.next.loading")}
            errorLabel={t("reminder.history.next.error")}
          />
        ) : null}
      </div>
    </AppShell>
  );
}

type ReminderListProps = {
  reminders: ReminderDto[];
  busy: boolean;
  onSetStatus: (id: string, status: ReminderDto["status"]) => void;
};

function ReminderList({ reminders, busy, onSetStatus }: Readonly<ReminderListProps>) {
  return (
    <div className="flex flex-col gap-cmv-sm">
      {reminders.map((reminder) => (
        <ReminderCard
          key={reminder.id}
          reminder={reminder}
          busy={busy}
          onMarkDone={() => onSetStatus(reminder.id, ReminderStatus.DONE)}
          onDismiss={() => onSetStatus(reminder.id, ReminderStatus.DISMISSED)}
          onReopen={() => onSetStatus(reminder.id, ReminderStatus.PENDING)}
        />
      ))}
    </div>
  );
}
