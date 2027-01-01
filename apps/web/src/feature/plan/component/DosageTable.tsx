import {
  blockNumbers,
  CompositionOrigin,
  type CustomMetric,
  type DosageCell,
  DosageCellKind,
  type DosageColumn,
  DosageColumnKind,
  type DosageExerciseLine,
  type DosageGroup,
  DosageOff,
  dosageAdjustedCount,
  dosageColumnKey,
  dosageGroups,
  dosageMetricCell,
  dosageRowReset,
  dosageSettingCell,
  exerciseCodes,
  formatMetricValue,
  formatTrainingDuration,
  type GridMetric,
  isRemovedBlock,
  type MetricValue,
  metricLabel,
  metricProgressionMeasure,
  metricUnitLabel,
  type Phrase,
  type ProgressionMeasure,
  ProgressionMeasureKind,
  type ProgressionSlot,
  progressionStart,
  type ScheduledSessionBlockDto,
  type ScheduledSessionCopyDto,
  SettingValue,
  sameJson,
  settingProgressionMeasure,
  settingsPhrase,
  shownSeries,
} from "@cmv/shared";
import type { TFunction } from "i18next";
import { type ReactNode, useCallback, useId, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { AdjustmentMarker } from "@/feature/library/component/AdjustmentMarker";
import { BlockMark } from "@/feature/library/component/BlockMark";
import { DOSAGE_SETTING_LABEL, DosageCellEditor } from "@/feature/plan/component/DosageCellEditor";
import { DosageProgressionRow } from "@/feature/plan/component/DosageProgressionRow";
import { CmvMenu } from "@/shared/component";
import { usePhraseText } from "@/shared/hook/usePhraseText";
import { cn } from "@/shared/util/cn.util";
import { formatDayLabel, formatLongDay } from "@/shared/util/date.util";

/** Le plancher d'une semaine : partagées à parts égales au-delà, elle s'élargit si une valeur l'exige. */
const COLUMN_MIN = "min-w-28";

/** Une seule façon de griser : les hachures — séance non posée, ou rien à régler cette semaine. */
const HATCHED =
  "bg-[repeating-linear-gradient(135deg,theme(colors.cmv.surface.DEFAULT)_0_6px,theme(colors.cmv.bg.0)_6px_12px)]";

const OFF_LABEL: Record<DosageOff, string> = {
  [DosageOff.REPLACED]: "plan.dosage.off.REPLACED",
  [DosageOff.REMOVED]: "plan.dosage.off.REMOVED",
  [DosageOff.NOT_THIS_WEEK]: "plan.dosage.off.NOT_THIS_WEEK",
  [DosageOff.NONE]: "plan.dosage.off.NONE",
  [DosageOff.BLOCK_REMOVED]: "plan.dosage.off.BLOCK_REMOVED",
};

/** Ce qu'une cellule règle : une valeur du bloc, ou une métrique d'un exercice. */
export type DosageTarget =
  | { kind: "setting"; blockIndex: number; field: SettingValue }
  | { kind: "metric"; blockIndex: number; key: string; metric: GridMetric };

type DosageTableProps = {
  columns: readonly DosageColumn[];
  /** Les copies telles que le brouillon les porte. */
  copies: readonly ScheduledSessionCopyDto[];
  readOnly: boolean;
  onChange: (copyId: string, target: DosageTarget, values: readonly MetricValue[]) => void;
  onRevertCopy: (copyId: string) => void;
  onCompose: (copyId: string) => void;
};

/**
 * Le tableau de Dosage (#721, maquette `dosage_tableau`) : une colonne par semaine, une ligne par
 * valeur de bloc puis par métrique d'exercice. Chaque cellule se compare à la séance-type que SA
 * semaine a reçue ; un carré marque ce qui en diffère.
 */
export function DosageTable(props: Readonly<DosageTableProps>) {
  const { t } = useTranslation();
  const { columns, copies } = props;
  const [open, setOpen] = useState<string | null>(null);
  // La ligne dont « Progression… » est ouverte : une seule à la fois, comme une cellule.
  const [progressing, setProgressing] = useState<string | null>(null);
  const groups = useMemo(() => dosageGroups(copies), [copies]);
  const rows = useMemo(() => rowIndex(copies), [copies]);
  const byId = useMemo(() => new Map(copies.map((copy) => [copy.id, copy])), [copies]);
  const copyOf = useCallback(
    (column: DosageColumn) =>
      column.kind === DosageColumnKind.COPY ? (byId.get(column.copyId) ?? null) : null,
    [byId],
  );
  // Ne referme que la cellule qui le demande : un clic sur une autre vient de l'ouvrir.
  const close = useCallback(
    (cellId: string) => setOpen((current) => (current === cellId ? null : current)),
    [],
  );
  // Numérotés comme la séance les montre : un bloc sans valeur, absent d'ici, garde son rang.
  const longest = copies.reduce<ScheduledSessionCopyDto | null>(
    (kept, copy) => (kept == null || copy.blocks.length > kept.blocks.length ? copy : kept),
    null,
  );
  const numbers = blockNumbers(longest?.blocks ?? []);

  const heads = columns.map((column) => ({ column, name: columnName(column, t) }));
  const names = heads.map(({ name }) => name);

  const rowProps = {
    ...props,
    rows,
    copyOf,
    open,
    setOpen,
    close,
    names,
    progressing,
    setProgressing,
  };
  return (
    // Le cadre prend toute la page, et le tableau y défile : la fenêtre d'une cellule y a la place
    // de s'ouvrir, et les semaines restent en vue.
    <div className="min-h-0 flex-1 overflow-auto rounded-cmv-md border border-cmv-border bg-cmv-bg-1">
      <table className="w-full border-collapse">
        <thead className="sticky top-0 z-20">
          <tr className="border-cmv-border border-b bg-cmv-surface">
            <th
              scope="col"
              className="w-64 min-w-64 px-cmv-md py-cmv-sm text-left text-cmv-caption text-cmv-text-lo uppercase"
            >
              {t("plan.dosage.value")}
            </th>
            {heads.map(({ column, name }) => (
              <ColumnHead
                key={dosageColumnKey(column)}
                column={column}
                name={name}
                copy={copyOf(column)}
                width={`${100 / columns.length}%`}
                {...props}
              />
            ))}
          </tr>
        </thead>
        {groups.map((group) => (
          <GroupRows
            key={group.block.id}
            group={group}
            number={numbers[group.blockIndex] ?? null}
            {...rowProps}
          />
        ))}
      </table>
    </div>
  );
}

type ColumnHeadProps = Pick<DosageTableProps, "readOnly" | "onRevertCopy" | "onCompose"> & {
  column: DosageColumn;
  /** « S2 », ou « S2 · lun. » quand la séance y est posée deux fois (`columnName`). */
  name: string;
  copy: ScheduledSessionCopyDto | null;
  /** La part de la semaine dans la largeur : toutes la même, plancher `COLUMN_MIN`. */
  width: string;
};

/** « S2 », son jour, ses valeurs ajustées ; et son menu : revenir à la séance-type, composer. */
function ColumnHead({
  column,
  name,
  copy,
  width,
  readOnly,
  onRevertCopy,
  onCompose,
}: Readonly<ColumnHeadProps>) {
  const { t } = useTranslation();
  if (column.kind === DosageColumnKind.ABSENT || copy === null) {
    return (
      <HeadShell column={column} width={width} className={HATCHED}>
        <span className="text-cmv-caption text-cmv-text-lo">{t("plan.dosage.notPlaced")}</span>
      </HeadShell>
    );
  }
  const count = dosageAdjustedCount(copy);
  return (
    <HeadShell
      column={column}
      width={width}
      className={cn(column.deload && "bg-cmv-bg-0")}
      end={
        <>
          {column.locked ? (
            <span className="rounded-cmv-sm border border-cmv-accent bg-cmv-accent-soft px-cmv-sm py-cmv-xs text-cmv-caption text-cmv-accent-on">
              {t("plan.dosage.debriefed")}
            </span>
          ) : null}
          <CmvMenu
            label={t("plan.dosage.columnActions", { week: name })}
            groups={[
              [
                {
                  label: t("plan.composition.backToSessionType"),
                  onSelect: () => onRevertCopy(copy.id),
                  disabled: readOnly || column.locked || count === 0,
                },
                { label: t("plan.dosage.compose"), onSelect: () => onCompose(copy.id) },
              ],
            ]}
          />
        </>
      }
    >
      <span
        className={cn(
          "flex items-center gap-cmv-xs text-cmv-caption",
          count > 0 ? "text-cmv-info-on" : "text-cmv-text-lo",
        )}
      >
        {count > 0 ? <AdjustmentMarker /> : null}
        {t("plan.dosage.adjusted", { count })}
      </span>
    </HeadShell>
  );
}

type HeadShellProps = {
  column: DosageColumn;
  width: string;
  className: string | false;
  /** Sous « S1 - lundi 26 octobre » : où en est la semaine. */
  children: ReactNode;
  /** À droite, centré : le badge « Débriefée », le menu. */
  end?: ReactNode;
};

/** La même tête pour toutes les semaines, la séance posée ou non : son titre, puis son état. */
function HeadShell({ column, width, className, children, end }: Readonly<HeadShellProps>) {
  const { t } = useTranslation();
  return (
    <th
      scope="col"
      style={{ width }}
      className={cn("px-cmv-md py-cmv-sm text-left align-middle", className)}
    >
      <div className={cn("flex items-center gap-cmv-xs", COLUMN_MIN)}>
        <div className="flex min-w-0 flex-1 flex-col">
          {/* « S1 - lundi 26 octobre » : le jour en entier suffit à distinguer deux séances de
            la même semaine, sans le répéter après son numéro. */}
          <span className="flex flex-wrap items-baseline gap-x-cmv-xs">
            <span className="text-cmv-body text-cmv-text-hi">
              {t("plan.composition.week", { number: column.weekNumber })}
            </span>
            <span className="text-cmv-caption text-cmv-text-lo">
              -{" "}
              {column.deload
                ? t("plan.dosage.deloadDay", { day: formatLongDay(column.date) })
                : formatLongDay(column.date)}
            </span>
          </span>
          {children}
        </div>
        {end}
      </div>
    </th>
  );
}

/** « S2 » ; posée deux fois la même semaine, la séance a deux colonnes : son jour les distingue. */
function columnName(column: DosageColumn, t: TFunction): string {
  const week = t("plan.composition.week", { number: column.weekNumber });
  return column.kind === DosageColumnKind.COPY && column.showDay
    ? t("plan.dosage.weekOnDay", { week, day: formatDayLabel(column.date) })
    : week;
}

type RowProps = DosageTableProps & {
  rows: RowIndex;
  copyOf: (column: DosageColumn) => ScheduledSessionCopyDto | null;
  open: string | null;
  setOpen: (cell: string | null) => void;
  close: (cell: string) => void;
  /** Le nom de chaque colonne, dans leur ordre. */
  names: readonly string[];
  progressing: string | null;
  setProgressing: (row: string | null) => void;
};

/** Un bloc : son en-tête, ses valeurs, puis chaque métrique de chacun de ses exercices. */
function GroupRows({
  group,
  number,
  ...props
}: RowProps & { group: DosageGroup<ScheduledSessionBlockDto>; number: string | null }) {
  const { t } = useTranslation();
  const text = usePhraseText();
  const { block, blockIndex, received } = group;
  const { columns, copyOf, rows } = props;
  // Un mot pour tout le bloc, dans ses lignes comme dans chaque phrase. Dosage ne change pas la
  // composition : il ne bouge pas sous la saisie.
  const sets = isSets(group, props.copies);
  // Relues à chaque frappe du brouillon sinon : une phrase par semaine et par bloc.
  const phrases = useMemo(
    () => blockPhrases(group, columns, copyOf, rows, text, sets),
    [group, columns, copyOf, rows, text, sets],
  );
  const codes = exerciseCodes(number, received.length);

  return (
    <tbody>
      <tr className="border-cmv-border border-t">
        <th
          colSpan={phrases.perWeek == null ? props.columns.length + 1 : 1}
          scope="colgroup"
          className="px-cmv-md pt-cmv-md pb-cmv-xs text-left"
        >
          <span className="flex flex-wrap items-center gap-cmv-sm">
            {number == null ? (
              <span className="text-cmv-subtitle text-cmv-text-hi">{block.label}</span>
            ) : (
              <BlockMark mark={number} kind="block" />
            )}
            <span className="rounded-cmv-pill border border-cmv-border border-dashed px-cmv-sm text-cmv-caption text-cmv-text-mid">
              {block.name}
            </span>
            {phrases.received == null ? null : (
              <span className="text-cmv-caption text-cmv-text-lo">{phrases.received}</span>
            )}
          </span>
        </th>
        {phrases.perWeek?.map(({ key, phrase, absent }) => (
          <td
            key={key}
            className={cn(
              "px-cmv-sm pt-cmv-md pb-cmv-xs align-bottom text-cmv-caption text-cmv-text-mid",
              absent && HATCHED,
            )}
          >
            {phrase}
          </td>
        ))}
      </tr>
      {group.settings.map((field) => (
        <ValueRow
          key={field}
          {...props}
          id={`${blockIndex}:${field}`}
          name={t(settingLabel(field, sets))}
          note={roundsNote(field, sets, t)}
          target={{ kind: "setting", blockIndex, field }}
          customMetrics={[]}
          measure={settingProgressionMeasure(field)}
          cellOf={(copy) => dosageSettingCell(copy, blockIndex, field)}
        />
      ))}
      {group.exercises.flatMap((line) => {
        const customMetrics = props.rows.metricsOf(line.key);
        return line.metrics.map((metric) => (
          <ValueRow
            key={`${line.key}:${metric.id}`}
            {...props}
            id={`${blockIndex}:${line.key}:${metric.id}`}
            code={received.includes(line.key) ? (codes[received.indexOf(line.key)] ?? null) : null}
            name={titleOf(rows, line.rowId)}
            metricName={metricLabel(metric, customMetrics, t)}
            tag={tagOf(line, received, codes, t)}
            target={{ kind: "metric", blockIndex, key: line.key, metric }}
            customMetrics={customMetrics}
            measure={metricProgressionMeasure(metric, customMetrics)}
            cellOf={(copy) => dosageMetricCell(copy, blockIndex, line.key, metric.id)}
          />
        ));
      })}
    </tbody>
  );
}

/** Le nom d'une valeur du bloc : ses tours, et le repos entre eux, sont des séries pour un exercice seul. */
function settingLabel(field: SettingValue, sets: boolean): string {
  if (sets && field === SettingValue.ROUNDS) return "plan.dosage.setting.SETS";
  if (sets && field === SettingValue.REST_BETWEEN_ROUNDS) {
    return "plan.dosage.setting.REST_BETWEEN_SETS";
  }
  return DOSAGE_SETTING_LABEL[field];
}

/** Sous les tours, combien de lignes ils donnent : des séries pour un exercice seul. */
function roundsNote(field: SettingValue, sets: boolean, t: TFunction): string | null {
  if (field !== SettingValue.ROUNDS) return null;
  return t(sets ? "plan.dosage.setsNote" : "plan.dosage.roundsNote");
}

type BlockPhrases = {
  /** Ce que dit la séance-type reçue — seule, tant qu'aucune semaine n'en change le sens. */
  received: string | null;
  /** Une phrase par colonne, dès qu'une semaine se lit autrement ; vide où le bloc n'est pas. */
  perWeek: { key: string; phrase: string | null; absent: boolean }[] | null;
};

/**
 * La phrase du bloc. Celle de la séance-type tant que chaque semaine la dit encore ; une par
 * semaine, sur SES valeurs, dès que l'une a bougé — « 5 séries » en S1, « 10 séries » en S2 —
 * plutôt qu'une phrase que plus aucune semaine ne fait.
 */
function blockPhrases(
  group: DosageGroup<ScheduledSessionBlockDto>,
  columns: readonly DosageColumn[],
  copyOf: (column: DosageColumn) => ScheduledSessionCopyDto | null,
  rows: RowIndex,
  text: (phrases: readonly Phrase[]) => string,
  sets: boolean,
): BlockPhrases {
  const { reference, blockIndex } = group;
  // Un exercice retiré de toutes les semaines n'a plus de ligne, donc plus de titre.
  const names = reference.exercises.map(({ key }) => {
    const line = group.exercises.find((each) => each.key === key);
    return line == null ? "—" : titleOf(rows, line.rowId);
  });
  const said = settingsPhrase(reference.settings, reference.exercises.length, names, sets);
  const weeks = columns.map((column) => ({
    key: dosageColumnKey(column),
    absent: column.kind === DosageColumnKind.ABSENT,
    said: weekPhrase(copyOf(column)?.blocks[blockIndex], rows, sets),
  }));
  // Comparées avant d'être mises en mots : « 5 séries » et « 4 séries » ne diffèrent que d'un nombre.
  const moved = weeks.some((week) => week.said !== null && !sameJson(week.said, said));
  if (!moved) return { received: said == null ? null : text(said), perWeek: null };
  return {
    received: null,
    perWeek: weeks.map((week) => ({
      key: week.key,
      absent: week.absent,
      phrase: week.said == null ? null : text(week.said),
    })),
  };
}

/**
 * Ce que dit le bloc d'une semaine, sur ses valeurs et ses exercices ; rien où il n'est pas, ni
 * là où il est retiré (#744).
 */
function weekPhrase(
  block: ScheduledSessionBlockDto | undefined,
  rows: RowIndex,
  sets: boolean,
): Phrase[] | null {
  if (block == null || isRemovedBlock(block)) return null;
  const names = block.exercises.map((exercise) => titleOf(rows, exercise.id));
  return settingsPhrase(block.settings, block.exercises.length, names, sets);
}

/**
 * « Séries » si le bloc n'a qu'un exercice partout, dans la séance-type comme dans chaque semaine ;
 * « tours » dès que l'une le fait à plusieurs — même là où il est resté seul.
 */
function isSets(
  group: DosageGroup<ScheduledSessionBlockDto>,
  copies: readonly ScheduledSessionCopyDto[],
): boolean {
  if (group.reference.exercises.length !== 1) return false;
  // Une semaine où le bloc est absent, ou retiré (#744), ne dit rien de ses exercices.
  return copies.every((copy) => (copy.blocks[group.blockIndex]?.exercises.length ?? 1) <= 1);
}

/** « ajouté », ou « remplace A1 » : ce que certaines semaines seulement portent. */
function tagOf(
  line: DosageExerciseLine,
  received: readonly string[],
  codes: readonly (string | null)[],
  t: TFunction,
): string | null {
  if (line.origin.kind === CompositionOrigin.ADDED) return t("plan.dosage.added");
  if (line.origin.kind !== CompositionOrigin.REPLACEMENT) return null;
  const code = codes[received.indexOf(line.origin.replacesKey)] ?? null;
  return code == null ? t("plan.dosage.replacement") : t("plan.dosage.replaces", { code });
}

function titleOf(rows: RowIndex, rowId: string): string {
  return rows.byId.get(rowId)?.title ?? "—";
}

type RowIndex = {
  byId: ReadonlyMap<string, ScheduledSessionCopyDto["exercises"][number]>;
  /** Les métriques maison figées des lignes d'un exercice : elles disent ce que valent ses colonnes. */
  metricsOf: (key: string) => readonly CustomMetric[];
};

/** Les lignes de toutes les copies, lues une fois par rendu et non à chaque cellule. */
function rowIndex(copies: readonly ScheduledSessionCopyDto[]): RowIndex {
  const byId = new Map(copies.flatMap((copy) => copy.exercises.map((row) => [row.id, row])));
  // Chaque copie fige les mêmes définitions : une par identifiant suffit.
  const byKey = new Map<string, Map<string, CustomMetric>>();
  for (const exercise of copies.flatMap((copy) =>
    copy.blocks.flatMap((block) => block.exercises),
  )) {
    const metrics = byKey.get(exercise.key) ?? new Map<string, CustomMetric>();
    for (const metric of byId.get(exercise.id)?.customMetrics ?? []) {
      if (!metrics.has(metric.id)) metrics.set(metric.id, metric);
    }
    byKey.set(exercise.key, metrics);
  }
  return { byId, metricsOf: (key) => [...(byKey.get(key)?.values() ?? [])] };
}

type ValueRowProps = RowProps & {
  id: string;
  name: string;
  code?: string | null;
  metricName?: string;
  tag?: string | null;
  note?: string | null;
  target: DosageTarget;
  /** Les métriques maison de la ligne, réunies sur ses semaines : elles disent ce que vaut une valeur. */
  customMetrics: readonly CustomMetric[];
  /** Ce qu'un pas fait à la ligne ; `null` : elle ne progresse pas (du texte). */
  measure: ProgressionMeasure | null;
  cellOf: (copy: ScheduledSessionCopyDto | null) => DosageCell;
};

function ValueRow(props: Readonly<ValueRowProps>) {
  const { t, i18n } = useTranslation();
  const { columns, copyOf, id, name, code, metricName, tag, note, target, measure } = props;
  const labelId = useId();
  const headRef = useRef<HTMLSpanElement>(null);
  const slots: ProgressionSlot[] = columns.map((column) => ({
    column,
    cell: props.cellOf(copyOf(column)),
  }));
  const start = progressionStart(slots);
  const reset = dosageRowReset(slots);
  const isProgressing = props.progressing === id && measure !== null;
  const show = (values: readonly MetricValue[]) =>
    shownText(values, target, props.customMetrics, t, i18n.language);

  /** Les valeurs de quelques semaines, chacune dans sa copie. */
  function write(changes: readonly { index: number; values: MetricValue[] }[]) {
    for (const { index, values } of changes) {
      const column = columns[index];
      if (column?.kind === DosageColumnKind.COPY) props.onChange(column.copyId, target, values);
    }
  }

  /** La fenêtre refermée, le clavier reprend au ⋯ qui l'a ouverte. */
  function closeProgression() {
    props.setProgressing(null);
    headRef.current?.querySelector<HTMLButtonElement>('button[aria-haspopup="menu"]')?.focus();
  }

  return (
    <>
      <tr className="border-cmv-surface border-t">
        {/* Nommée par son libellé seul : le menu n'en fait pas partie. */}
        <th
          scope="row"
          aria-labelledby={labelId}
          className="px-cmv-md py-cmv-xs text-left font-normal"
        >
          <span ref={headRef} className="flex items-center gap-cmv-xs">
            <span id={labelId} className="flex min-w-0 flex-1 flex-wrap items-center gap-x-cmv-sm">
              {code == null ? null : (
                <span className="font-cmv-mono text-cmv-caption text-cmv-text-lo">{code}</span>
              )}
              <span className="text-cmv-body text-cmv-text-hi">{name}</span>
              {metricName == null ? null : (
                <span className="text-cmv-caption text-cmv-text-lo">{metricName}</span>
              )}
              {tag == null ? null : (
                <span className="rounded-cmv-pill border border-cmv-accent px-cmv-sm text-cmv-caption text-cmv-accent-on">
                  {tag}
                </span>
              )}
            </span>
            {props.readOnly ? null : (
              <CmvMenu
                label={t("plan.dosage.rowActions", {
                  name: [code, name, metricName].filter(Boolean).join(" "),
                })}
                groups={[
                  [
                    {
                      label: t("plan.dosage.progression.open"),
                      onSelect: () => props.setProgressing(id),
                      disabled: measure === null || start === null,
                    },
                    {
                      label: t("plan.dosage.reset"),
                      onSelect: () => write(reset),
                      disabled: reset.length === 0,
                    },
                  ],
                ]}
              />
            )}
          </span>
        </th>
        {slots.map(({ column, cell }, index) => (
          <ValueCell
            key={dosageColumnKey(column)}
            {...props}
            // La fenêtre de la dernière semaine s'ouvre vers la gauche : le tableau s'arrête là.
            alignEnd={columns.length > 1 && index === columns.length - 1}
            column={column}
            cell={cell}
            copy={copyOf(column)}
            cellId={`${id}@${dosageColumnKey(column)}`}
          />
        ))}
      </tr>
      {isProgressing ? (
        <DosageProgressionRow
          slots={slots}
          start={start}
          measure={measure}
          names={props.names}
          unit={stepUnit(measure, target, props.customMetrics, t)}
          show={show}
          onApply={write}
          onClose={closeProgression}
        />
      ) : null}
      {note == null ? null : (
        <tr>
          <td
            colSpan={columns.length + 1}
            className="px-cmv-md pb-cmv-xs text-cmv-caption text-cmv-text-lo"
          >
            {note}
          </td>
        </tr>
      )}
    </>
  );
}

/** Ce qui suit le pas : l'unité de la colonne, des paliers, rien pour une durée ou des tours. */
function stepUnit(
  measure: ProgressionMeasure,
  target: DosageTarget,
  customMetrics: readonly CustomMetric[],
  t: TFunction,
): string | null {
  if (measure.kind === ProgressionMeasureKind.SCALE) return t("plan.dosage.progression.grades");
  if (measure.kind === ProgressionMeasureKind.DURATION || target.kind === "setting") return null;
  return metricUnitLabel(target.metric, customMetrics, t);
}

type ValueCellProps = ValueRowProps & {
  alignEnd: boolean;
  column: DosageColumn;
  cell: DosageCell;
  copy: ScheduledSessionCopyDto | null;
  cellId: string;
};

function ValueCell(props: Readonly<ValueCellProps>) {
  const { t } = useTranslation();
  const { column, copy, cell } = props;
  const deload = column.kind === DosageColumnKind.COPY && column.deload;
  const tdClass = cn("relative px-cmv-sm py-cmv-xs align-middle", deload && "bg-cmv-bg-0");

  if (cell.kind === DosageCellKind.ABSENT) return <td className={cn(tdClass, HATCHED)} />;
  if (cell.kind === DosageCellKind.OFF) {
    return (
      <td className={cn(tdClass, HATCHED)}>
        <span className="text-cmv-caption text-cmv-text-lo italic">
          {t(OFF_LABEL[cell.reason])}
        </span>
      </td>
    );
  }
  return (
    <td className={tdClass}>
      {/* Une colonne COPY porte toujours sa copie : `cell` ne vaut une valeur qu'avec elle. */}
      {copy === null ? null : <ValueButton {...props} copy={copy} cell={cell} />}
    </td>
  );
}

type ValueButtonProps = ValueCellProps & {
  copy: ScheduledSessionCopyDto;
  cell: Extract<DosageCell, { kind: typeof DosageCellKind.VALUE }>;
};

/** La valeur d'une semaine, et sa fenêtre de saisie — fermée sur une semaine débriefée. */
function ValueButton(props: Readonly<ValueButtonProps>) {
  const { t, i18n } = useTranslation();
  const { column, copy, cell, cellId, target, open, setOpen, readOnly } = props;
  const customMetrics = frozenOf(props.rows, copy, target);
  const show = (values: readonly MetricValue[]) =>
    shownText(values, target, customMetrics, t, i18n.language);
  const locked = readOnly || (column.kind === DosageColumnKind.COPY && column.locked);
  const isOpen = open === cellId;

  return (
    <>
      <button
        type="button"
        disabled={locked}
        aria-expanded={isOpen}
        onClick={() => setOpen(isOpen ? null : cellId)}
        className={cn(
          "flex min-h-8 items-center gap-cmv-xs rounded-cmv-sm border px-cmv-sm py-cmv-xs text-left font-cmv-mono text-cmv-caption",
          "w-full",
          COLUMN_MIN,
          cell.adjusted
            ? "border-cmv-info-line bg-cmv-info-soft text-cmv-info-on"
            : "border-cmv-border bg-cmv-bg-0 text-cmv-text-hi",
          isOpen && "border-cmv-accent",
          !locked && "hover:border-cmv-accent",
        )}
      >
        {cell.adjusted ? <AdjustmentMarker /> : null}
        <span className="min-w-0 break-words">{show(cell.values)}</span>
      </button>
      {isOpen ? (
        <DosageCellEditor
          target={target}
          label={props.name}
          values={cell.values}
          reference={cell.adjusted ? cell.reference : null}
          referenceText={cell.reference == null ? null : show(cell.reference)}
          customMetrics={customMetrics}
          onChange={(values) => props.onChange(copy.id, target, values)}
          alignEnd={props.alignEnd}
          onClose={() => props.close(cellId)}
        />
      ) : null}
    </>
  );
}

/** Les métriques maison que la ligne de CETTE semaine a figées : elles disent ce que vaut sa cellule. */
function frozenOf(
  rows: RowIndex,
  copy: ScheduledSessionCopyDto,
  target: DosageTarget,
): readonly CustomMetric[] {
  if (target.kind === "setting") return [];
  const exercise = copy.blocks[target.blockIndex]?.exercises.find(({ key }) => key === target.key);
  return (exercise && rows.byId.get(exercise.id)?.customMetrics) ?? [];
}

/** « 60 / 60 / 62,5 kg » : chaque série dans l'ordre, l'unité une fois à la fin. */
function shownText(
  values: readonly MetricValue[],
  target: DosageTarget,
  customMetrics: readonly CustomMetric[],
  t: (key: string) => string,
  locale: string,
): string {
  const series = shownSeries(values);
  if (target.kind === "setting") {
    return series.map((value) => settingText(value, target.field, locale)).join(" / ");
  }
  const shown = series
    .map((value) => formatMetricValue(value, target.metric, customMetrics, locale))
    .join(" / ");
  const unit = series.some((value) => value != null)
    ? metricUnitLabel(target.metric, customMetrics, t)
    : null;
  return unit == null ? shown : `${shown} ${unit}`;
}

/** Des tours se comptent ; tout le reste d'un bloc est une durée. */
function settingText(value: MetricValue, field: SettingValue, locale: string): string {
  if (typeof value !== "number") return "—";
  return field === SettingValue.ROUNDS ? String(value) : formatTrainingDuration(value, locale);
}
