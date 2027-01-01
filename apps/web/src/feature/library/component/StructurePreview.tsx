import {
  everyPhrase,
  formatTrainingDuration,
  type StructureSettings,
  settingsPhrase,
  structureDuration,
  structureTimeline,
  type TimelineLegend,
} from "@cmv/shared";
import type { TFunction } from "i18next";
import { useTranslation } from "react-i18next";
import { usePhraseText } from "@/shared/hook/usePhraseText";
import { cn } from "@/shared/util/cn.util";

/**
 * Le panneau à côté du formulaire d'une structure (#717) : ce que l'athlète lira, la durée du bloc
 * quand elle se calcule, et le déroulé. Il suit chaque réponse : c'est là que le Coach vérifie
 * qu'il a dit ce qu'il voulait.
 */
export function StructurePreview({ settings }: Readonly<{ settings: StructureSettings }>) {
  const { t, i18n } = useTranslation();
  const locale = i18n.language;
  const text = usePhraseText();
  const duration = structureDuration(settings);
  const timeline = structureTimeline(settings);
  // Sans exercice, aucune phrase ne manque : « un seul par bip » n'a personne à faire alterner.
  const phrase = text(settingsPhrase(settings, null) ?? []);

  return (
    <div className="flex flex-col gap-cmv-lg rounded-cmv-md border border-cmv-border bg-cmv-surface p-cmv-lg">
      <section className="flex flex-col gap-cmv-xs">
        <h2 className="text-cmv-caption text-cmv-text-mid">
          {t("library.structure.preview.reads")}
        </h2>
        <p className="text-cmv-body text-cmv-text-hi">
          {t("library.structure.preview.phrase", { phrase })}
        </p>
      </section>

      <section className="flex flex-col gap-cmv-xs">
        <h2 className="text-cmv-caption text-cmv-text-mid">
          {t("library.structure.preview.duration")}
        </h2>
        {/* Rien d'inventé quand l'athlète va à son rythme : personne ne connaît la durée. */}
        <p className="text-cmv-body text-cmv-text-hi tabular-nums">
          {duration == null ? "—" : formatTrainingDuration(duration.totalSeconds, locale)}
        </p>
        {duration == null ? null : (
          <p className="text-cmv-caption text-cmv-text-lo">
            {t("library.structure.preview.durationWhy", {
              count: duration.rounds,
              unit: formatTrainingDuration(duration.unitSeconds, locale),
            })}
          </p>
        )}
      </section>

      <section className="flex flex-col gap-cmv-sm">
        <h2 className="text-cmv-caption text-cmv-text-mid">
          {t("library.structure.preview.timeline")}
        </h2>
        {/* La frise est un dessin : la phrase au-dessus la dit déjà, en mots. */}
        <div aria-hidden className="flex h-6 gap-px overflow-hidden rounded-cmv-sm">
          {timeline.segments.map((segment) =>
            segment.kind === "work" ? (
              <span
                key={`work-${segment.position}`}
                className="flex flex-[3] items-center justify-center bg-cmv-accent-fill text-cmv-text-on-fill text-cmv-caption tabular-nums"
              >
                {segment.round}
              </span>
            ) : (
              <span key={`rest-${segment.position}`} className="flex-1 bg-cmv-surface-hi" />
            ),
          )}
        </div>
        {timeline.axisSeconds == null ? null : <Axis seconds={timeline.axisSeconds} />}
        <ul className="flex flex-wrap gap-cmv-md text-cmv-caption text-cmv-text-mid">
          {legendItems(timeline.legend, t, locale, (seconds) => text([everyPhrase(seconds)])).map(
            (item) => (
              <li key={item.label} className="flex items-center gap-cmv-xs">
                <span
                  aria-hidden
                  className={cn(
                    "h-2 w-3 rounded-cmv-sm",
                    item.rest ? "bg-cmv-surface-hi" : "bg-cmv-accent-fill",
                  )}
                />
                {item.label}
              </li>
            ),
          )}
        </ul>
      </section>
    </div>
  );
}

/**
 * Le début, le milieu et la fin de la frise. Repérés par leur place, pas par leur valeur : sur une
 * seconde, le milieu arrondi vaut la fin.
 */
function Axis({ seconds }: Readonly<{ seconds: readonly [number, number, number] }>) {
  const { i18n } = useTranslation();
  const locale = i18n.language;
  const [, middle, end] = seconds;
  return (
    <div aria-hidden className="flex justify-between text-cmv-caption text-cmv-text-lo">
      <span className="tabular-nums">0</span>
      <span className="tabular-nums">{formatTrainingDuration(middle, locale)}</span>
      <span className="tabular-nums">{formatTrainingDuration(end, locale)}</span>
    </div>
  );
}

/** La légende : un effort, et son repos s'il y en a un. */
function legendItems(
  legend: TimelineLegend,
  t: TFunction,
  locale: string,
  every: (seconds: number) => string,
): { label: string; rest: boolean }[] {
  if (legend.kind === "beep") {
    return [
      {
        label: t("library.structure.preview.beep", { every: every(legend.everySeconds) }),
        rest: false,
      },
    ];
  }
  if (legend.kind === "cycle") {
    return [
      {
        label: t("library.structure.preview.work", {
          duration: formatTrainingDuration(legend.workSeconds, locale),
        }),
        rest: false,
      },
      {
        label: t("library.structure.preview.rest", {
          duration: formatTrainingDuration(legend.restSeconds, locale),
        }),
        rest: true,
      },
    ];
  }
  const work =
    legend.capSeconds == null
      ? t("library.structure.preview.ownPace")
      : t("library.structure.preview.roundsDuring", {
          duration: formatTrainingDuration(legend.capSeconds, locale),
        });
  const items = [{ label: work, rest: false }];
  if (legend.restSeconds != null) {
    items.push({
      label: t("library.structure.preview.rest", {
        duration: formatTrainingDuration(legend.restSeconds, locale),
      }),
      rest: true,
    });
  }
  return items;
}
