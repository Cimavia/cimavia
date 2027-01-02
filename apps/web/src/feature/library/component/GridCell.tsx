import {
  type CustomMetric,
  formatDecimal,
  formatTrainingDuration,
  type GridMetric,
  METRIC_TEXT_VALUE_MAX_LENGTH,
  type MetricValue,
  MetricValueType,
  metricValueTypeOf,
  parseDecimal,
  parseTrainingDuration,
  required,
  scaleFor,
} from "@cmv/shared";
import { type KeyboardEvent, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import { useReportRefused } from "@/shared/hook/useRefusedFields";
import { cn } from "@/shared/util/cn.util";

type GridCellProps = {
  /** Une colonne de la grille par blocs, ou de l'ancienne, qui s'y range. */
  metric: GridMetric;
  customMetrics: readonly CustomMetric[];
  value: MetricValue;
  onChange: (value: MetricValue) => void;
  /**
   * Entrée : valide, et crée la ligne suivante si on est sur la dernière.
   *
   * Reçoit la valeur VALIDÉE (#299) : la ligne créée doit la contenir, or l'état du parent ne l'a
   * pas encore — l'écriture de la cellule et l'ajout de la ligne partent dans le même rendu, et un
   * ajout calculé sur l'ancien état effaçait ce qu'on venait de taper.
   */
  onCommitLine: (value: MetricValue) => void;
  /**
   * Une valeur REPRISE d'une autre ligne, pas saisie sur celle-ci — une série fantôme (#520).
   * Estompée, mais modifiable : taper dedans donne sa ligne à la série.
   */
  ghost?: boolean | undefined;
  /** Ce qu'affiche une cellule vide : « — » sur une série fantôme qui n'a rien à reprendre. */
  placeholder?: string | undefined;
  /**
   * Un champ hors de la grille — la fenêtre d'une cellule de Dosage (#721) : bordé en permanence,
   * comme les autres champs, faute de lignes de grille qui le situent.
   */
  framed?: boolean | undefined;
};

/**
 * La bordure suit la saisie, la couleur la nature de la valeur. `cn` ne fusionne pas : une classe
 * ajoutée à côté d'une autre de la même propriété ne gagne que si le CSS la range après — c'est
 * ainsi que `border-transparent` effaçait le liseré d'une saisie refusée (#566). D'où une seule
 * classe de chaque.
 */
const cellClass = (
  ghost: boolean | undefined,
  refused = false,
  framed: boolean | undefined = false,
) =>
  cn(
    "w-full rounded-cmv-sm border px-cmv-sm py-cmv-xs text-cmv-body outline-none focus:bg-cmv-surface",
    framed ? "bg-cmv-bg-0" : "bg-transparent",
    refused && "border-cmv-error",
    !refused && framed && "border-cmv-border focus:border-cmv-accent",
    !refused && !framed && "border-transparent hover:border-cmv-border focus:border-cmv-accent",
    ghost ? "text-cmv-text-lo" : "text-cmv-text-hi",
  );

/**
 * Une cellule de la grille. Le type de valeur décide de la saisie — un nombre, une durée, du
 * texte, ou un palier d'échelle — parce qu'une même case ne peut pas accepter « 12 » et « 6b »
 * avec les mêmes règles.
 *
 * Une cellule VIDE est légitime et fréquente : la dernière série n'a pas de repos, un étirement
 * n'a pas de charge. Elle vaut `null`, jamais `0` (règle dure n°5).
 */
export function GridCell(props: Readonly<GridCellProps>) {
  const valueType = metricValueTypeOf(props.metric, props.customMetrics);
  if (valueType === MetricValueType.SCALE) return <ScaleCell {...props} />;
  if (valueType === MetricValueType.DURATION) return <DurationCell {...props} />;
  if (valueType === MetricValueType.NUMBER) return <NumberCell {...props} />;
  return <TextCell {...props} />;
}

function onEnter(event: KeyboardEvent, commit: () => void) {
  if (event.key !== "Enter") return;
  // `preventDefault` : sans lui, Entrée soumettrait le formulaire porteur au lieu d'ajouter
  // une ligne.
  event.preventDefault();
  commit();
}

/**
 * Nombre : « 12,5 » comme « 12.5 », remis en forme dans la langue du lecteur à la sortie du champ.
 *
 * Le texte reste LOCAL tant qu'on tape (#298). Contrôlé par la valeur numérique, le champ se
 * réécrivait à chaque frappe : « 12, » devenait 12, la virgule disparaissait avant le « 5 », et
 * « 12,5 » kg arrivait à 125 kg sans un signal.
 */
function NumberCell(props: Readonly<GridCellProps>) {
  const { i18n } = useTranslation();
  return (
    <DraftCell
      {...props}
      inputMode="decimal"
      parse={(text) => parseDecimal(text, i18n.language)}
      format={(value) => formatDecimal(value, i18n.language)}
      refusedKey="library.builder.grid.numberInvalid"
    />
  );
}

function TextCell({
  value,
  onChange,
  onCommitLine,
  ghost,
  placeholder,
  framed,
}: Readonly<GridCellProps>) {
  return (
    <input
      value={value == null ? "" : String(value)}
      placeholder={placeholder}
      maxLength={METRIC_TEXT_VALUE_MAX_LENGTH}
      onChange={(event) => onChange(event.target.value === "" ? null : event.target.value)}
      onKeyDown={(event) => onEnter(event, () => onCommitLine(value))}
      className={cellClass(ghost, false, framed)}
    />
  );
}

/**
 * Durée : saisie tolérante (`150`, `2:30`, `2m30`), remise en forme à la sortie du champ. Propager
 * à chaque frappe ferait remonter des durées intermédiaires que personne n'a voulues.
 */
function DurationCell(props: Readonly<GridCellProps>) {
  const { i18n } = useTranslation();
  return (
    <DraftCell
      {...props}
      parse={parseTrainingDuration}
      format={(seconds) => formatTrainingDuration(seconds, i18n.language)}
      refusedKey="library.builder.grid.durationInvalid"
    />
  );
}

type DraftCellProps = GridCellProps & {
  /** Le texte tapé → une valeur, ou `null` s'il n'en est pas une. */
  parse: (text: string) => number | null;
  format: (value: number) => string;
  /** Ce qui s'affiche sous une saisie refusée : ce qui n'a pas été compris, et un exemple. */
  refusedKey: string;
  inputMode?: "decimal";
};

/**
 * Une cellule dont le texte reste LOCAL tant qu'on tape, et n'est lu qu'à la validation — sortie
 * du champ ou Entrée. Une saisie illisible n'écrase rien : le champ la garde, se signale, et la
 * valeur enregistrée reste celle d'avant — et l'écran le sait, qui ferme l'enregistrement tant
 * qu'elle reste à l'écran (#566).
 *
 * Un champ VIDÉ vaut `null`, jamais `0` (règle dure n°5).
 */
function DraftCell({
  value,
  onChange,
  onCommitLine,
  parse,
  format,
  refusedKey,
  inputMode,
  ghost,
  placeholder,
  framed,
}: Readonly<DraftCellProps>) {
  const { t } = useTranslation();
  const hintId = useId();
  const [draft, setDraft] = useState<string | null>(null);
  const [invalid, setInvalid] = useState(false);
  useReportRefused(invalid);

  const shown = draft ?? (typeof value === "number" ? format(value) : "");

  /** La valeur retenue, ou `undefined` quand la saisie est refusée. */
  function commit(): MetricValue | undefined {
    if (draft == null) return value;
    const text = draft.trim();
    const parsed = text === "" ? null : parse(text);
    if (text !== "" && parsed == null) {
      setInvalid(true);
      return undefined;
    }
    setInvalid(false);
    setDraft(null);
    // Retaper la valeur déjà enregistrée n'est pas une modification : côté séance, elle poserait
    // un marqueur d'ajustement sur une cellule qui n'a pas bougé.
    if (parsed !== value) onChange(parsed);
    return parsed;
  }

  return (
    <>
      <input
        value={shown}
        placeholder={placeholder}
        inputMode={inputMode}
        aria-invalid={invalid}
        aria-describedby={invalid ? hintId : undefined}
        onChange={(event) => setDraft(event.target.value)}
        onBlur={commit}
        onKeyDown={(event) => {
          onEnter(event, () => {
            const committed = commit();
            // Une saisie refusée ne crée pas de ligne : l'erreur reste sous les yeux du coach.
            if (committed !== undefined) onCommitLine(committed);
          });
        }}
        className={cellClass(ghost, invalid, framed)}
      />
      {/* Un liseré seul ne dit ni ce qui est refusé ni ce qu'on attend — et un lecteur d'écran
          ne le voit pas. La phrase est courte : la colonne est étroite. */}
      {invalid ? (
        <span id={hintId} className="block text-cmv-caption text-cmv-error-on">
          {t(refusedKey)}
        </span>
      ) : null}
    </>
  );
}

function ScaleCell({
  metric,
  customMetrics,
  value,
  onChange,
  ghost,
  framed,
}: Readonly<GridCellProps>) {
  const { t } = useTranslation();
  // Rendue seulement pour une colonne à échelle : `scaleFor` en a toujours une à rendre ici.
  const scale = required(scaleFor(metric, customMetrics), "cellule d'échelle sans échelle");

  return (
    <select
      value={value == null ? "" : String(value)}
      onChange={(event) => onChange(event.target.value === "" ? null : event.target.value)}
      className={cellClass(ghost, false, framed)}
    >
      {/* L'option vide n'est pas un défaut : c'est le moyen de RETIRER une valeur posée. */}
      <option value="">{t("library.builder.grid.emptyValue")}</option>
      {scale.map((step) => (
        <option key={step} value={step}>
          {step}
        </option>
      ))}
    </select>
  );
}
