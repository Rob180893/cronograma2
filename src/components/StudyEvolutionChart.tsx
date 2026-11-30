import React, { useMemo, useState } from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { BarChart3 } from 'lucide-react';
import {
  CustomDiscipline,
  DisciplineColorKey,
  StudyCard,
  StudySessionLog,
  SubjectKey,
  SUBJECT_META,
} from '../types/schedule';
import {
  addDaysIso,
  formatDateFull,
  formatDateShort,
  formatHoursMinutes,
  getMondayOfWeek,
} from '../utils/dateUtils';

interface StudyEvolutionChartProps {
  cards: StudyCard[];
  customDisciplines?: CustomDiscipline[];
  sessionLogs: StudySessionLog[];
}

type ChartLayoutMode = 'grouped' | 'stacked';
type WeekWindowOption = 6 | 12 | 0; // 0 = all

interface DisciplineSeriesMeta {
  key: string;
  label: string;
  colorHex: string;
  totalSeconds: number;
}

const SUBJECT_HEX_COLOR: Record<SubjectKey, string> = {
  geo_hist_ma: '#14b8a6', // teal-500
  informatica: '#f59e0b', // amber-500
  portugues: '#0ea5e9', // sky-500
  especificos: '#8b5cf6', // violet-500
  redacao: '#f43f5e', // rose-500
  simulado: '#10b981', // emerald-500
  folga: '#84cc16', // lime-500
  personalizada: '#6366f1', // indigo-500
};

const CUSTOM_HEX_COLOR: Record<DisciplineColorKey, string> = {
  indigo: '#6366f1',
  teal: '#14b8a6',
  amber: '#f59e0b',
  sky: '#0ea5e9',
  violet: '#8b5cf6',
  rose: '#f43f5e',
  emerald: '#10b981',
  orange: '#f97316',
};

function formatAxisMinutes(mins: number): string {
  if (mins <= 0) return '0';
  if (mins < 60) return `${Math.round(mins)}m`;
  const hrs = mins / 60;
  return Number.isInteger(hrs) ? `${hrs}h` : `${hrs.toFixed(1)}h`;
}

interface CustomTooltipPayloadItem {
  dataKey?: string | number;
  name?: string;
  value?: number;
  color?: string;
}

interface CustomTooltipProps {
  active?: boolean;
  payload?: readonly CustomTooltipPayloadItem[];
  label?: string;
  weekRangeByLabel: Record<string, string>;
}

const CustomChartTooltip: React.FC<CustomTooltipProps> = ({
  active,
  payload,
  label,
  weekRangeByLabel,
}) => {
  if (!active || !payload || payload.length === 0 || !label) return null;

  const nonZero = payload
    .filter((entry) => typeof entry.value === 'number' && entry.value > 0)
    .sort((a, b) => (b.value || 0) - (a.value || 0));

  const totalMinutes = nonZero.reduce((sum, entry) => sum + (entry.value || 0), 0);

  return (
    <div className="min-w-[210px] rounded-xl border border-slate-200 bg-white/95 p-3 text-xs shadow-lg backdrop-blur-xs dark:border-slate-700 dark:bg-slate-900/95">
      <div className="border-b border-slate-100 pb-1.5 font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
        {weekRangeByLabel[label] || label}
      </div>
      {nonZero.length > 0 ? (
        <div className="mt-2 space-y-1.5">
          {nonZero.map((entry) => (
            <div
              key={String(entry.dataKey)}
              className="flex items-center justify-between gap-4"
            >
              <span className="flex items-center gap-1.5 text-slate-700 dark:text-slate-200 min-w-0">
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: entry.color || '#6366f1' }}
                />
                <span className="truncate max-w-[165px]">{entry.name}</span>
              </span>
              <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white shrink-0">
                {formatHoursMinutes((entry.value || 0) * 60)}
              </span>
            </div>
          ))}
          <div className="mt-1.5 flex items-center justify-between border-t border-slate-100 pt-1.5 font-semibold text-slate-900 dark:border-slate-800 dark:text-white">
            <span>Total da semana</span>
            <span className="font-mono-tabular text-sky-700 dark:text-sky-400">
              {formatHoursMinutes(totalMinutes * 60)}
            </span>
          </div>
        </div>
      ) : (
        <p className="mt-1.5 text-slate-500 dark:text-slate-400">
          Nenhum tempo registrado nesta semana.
        </p>
      )}
    </div>
  );
};

export const StudyEvolutionChart: React.FC<StudyEvolutionChartProps> = ({
  cards,
  customDisciplines = [],
  sessionLogs,
}) => {
  const [layoutMode, setLayoutMode] = useState<ChartLayoutMode>('grouped');
  const [weekWindow, setWeekWindow] = useState<WeekWindowOption>(6);
  const [hiddenSeries, setHiddenSeries] = useState<Set<string>>(new Set());

  const { allWeeksData, seriesList, totalTrackedSeconds } = useMemo(() => {
    const cardIdsInSchedule = new Set(cards.map((c) => c.id));
    const weekMap = new Map<string, Map<string, number>>();
    const metaMap = new Map<string, DisciplineSeriesMeta>();

    // Determine label for Conhecimentos Específicos if customized across cards
    const especificosLabels = Array.from(
      new Set(
        cards
          .filter((c) => c.subject === 'especificos')
          .map((c) => c.subjectLabel?.trim())
          .filter((lbl): lbl is string => Boolean(lbl) && lbl !== SUBJECT_META.especificos.label)
      )
    );
    const especificosDisplayLabel =
      especificosLabels.length === 1
        ? especificosLabels[0]
        : especificosLabels.length > 1
          ? `${SUBJECT_META.especificos.label} (${especificosLabels.join(' / ')})`
          : SUBJECT_META.especificos.label;

    const addEntry = (
      dateStr: string,
      key: string,
      label: string,
      colorHex: string,
      seconds: number
    ) => {
      if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr) || seconds <= 0) return;
      const monday = getMondayOfWeek(dateStr);
      let discMap = weekMap.get(monday);
      if (!discMap) {
        discMap = new Map<string, number>();
        weekMap.set(monday, discMap);
      }
      discMap.set(key, (discMap.get(key) || 0) + seconds);

      const existingMeta = metaMap.get(key);
      if (existingMeta) {
        existingMeta.totalSeconds += seconds;
      } else {
        metaMap.set(key, {
          key,
          label,
          colorHex,
          totalSeconds: seconds,
        });
      }
    };

    // 1. Aggregate card trackedSeconds by week and discipline
    cards.forEach((card) => {
      if (card.kind === 'folga' || !card.trackedSeconds || card.trackedSeconds <= 0) return;

      if (card.subject === 'personalizada') {
        const label = (card.subjectLabel || SUBJECT_META.personalizada.label).trim();
        const key = `custom:${label.toLowerCase()}`;
        const matchedDisc = customDisciplines.find(
          (d) => d.name.trim().toLowerCase() === label.toLowerCase()
        );
        const colorKey = card.disciplineColor || matchedDisc?.color || 'indigo';
        addEntry(card.date, key, label, CUSTOM_HEX_COLOR[colorKey], card.trackedSeconds);
      } else if (card.subject === 'especificos') {
        addEntry(
          card.date,
          'especificos',
          especificosDisplayLabel,
          SUBJECT_HEX_COLOR.especificos,
          card.trackedSeconds
        );
      } else {
        const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
        addEntry(
          card.date,
          card.subject,
          meta.label,
          SUBJECT_HEX_COLOR[card.subject] || SUBJECT_HEX_COLOR.personalizada,
          card.trackedSeconds
        );
      }
    });

    // 2. Include unlinked timer sessions (sessions without a matching card in the schedule)
    sessionLogs.forEach((log) => {
      if (!log.durationSeconds || log.durationSeconds <= 0) return;
      if (log.cardId && cardIdsInSchedule.has(log.cardId)) return;

      if (log.subject === 'personalizada') {
        addEntry(
          log.date,
          'free-study',
          'Sessões livres',
          SUBJECT_HEX_COLOR.personalizada,
          log.durationSeconds
        );
      } else if (log.subject === 'especificos') {
        addEntry(
          log.date,
          'especificos',
          especificosDisplayLabel,
          SUBJECT_HEX_COLOR.especificos,
          log.durationSeconds
        );
      } else {
        const meta = SUBJECT_META[log.subject] || SUBJECT_META.personalizada;
        addEntry(
          log.date,
          log.subject,
          meta.label,
          SUBJECT_HEX_COLOR[log.subject] || SUBJECT_HEX_COLOR.personalizada,
          log.durationSeconds
        );
      }
    });

    const sortedMondays = Array.from(weekMap.keys()).sort((a, b) => a.localeCompare(b));
    const sortedSeries = Array.from(metaMap.values()).sort(
      (a, b) => b.totalSeconds - a.totalSeconds
    );

    const rows = sortedMondays.map((monday, idx) => {
      const sunday = addDaysIso(monday, 6);
      const shortLabel = `Sem ${String(idx + 1).padStart(2, '0')} · ${formatDateShort(monday)}`;
      const fullRange = `Semana ${String(idx + 1).padStart(2, '0')} (${formatDateShort(monday)} a ${formatDateFull(sunday)})`;
      const discMap = weekMap.get(monday)!;

      const row: Record<string, string | number> = {
        weekMonday: monday,
        weekLabel: shortLabel,
        weekFullRange: fullRange,
      };

      sortedSeries.forEach((series) => {
        const secs = discMap.get(series.key) || 0;
        row[series.key] = Math.round(secs / 60);
      });

      return row;
    });

    const grandTotalSeconds = sortedSeries.reduce((sum, s) => sum + s.totalSeconds, 0);

    return {
      allWeeksData: rows,
      seriesList: sortedSeries,
      totalTrackedSeconds: grandTotalSeconds,
    };
  }, [cards, customDisciplines, sessionLogs]);

  const visibleWeeksData = useMemo(() => {
    if (weekWindow === 0 || allWeeksData.length <= weekWindow) {
      return allWeeksData;
    }
    return allWeeksData.slice(-weekWindow);
  }, [allWeeksData, weekWindow]);

  const weekRangeByLabel = useMemo(() => {
    const map: Record<string, string> = {};
    visibleWeeksData.forEach((row) => {
      map[String(row.weekLabel)] = String(row.weekFullRange);
    });
    return map;
  }, [visibleWeeksData]);

  const activeSeries = useMemo(
    () => seriesList.filter((s) => !hiddenSeries.has(s.key)),
    [seriesList, hiddenSeries]
  );

  const toggleSeries = (key: string) => {
    setHiddenSeries((prev) => {
      const next = new Set(prev);
      if (next.has(key)) {
        next.delete(key);
      } else if (seriesList.length - next.size > 1) {
        next.add(key);
      }
      return next;
    });
  };

  return (
    <section className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-2.5">
          <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600 dark:bg-indigo-950/60 dark:text-indigo-400">
            <BarChart3 className="h-4 w-4" aria-hidden="true" />
          </span>
          <div>
            <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
              Evolução de Estudos
            </h2>
            <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
              Comparativo semanal do tempo total de estudo por disciplina ({allWeeksData.length}{' '}
              {allWeeksData.length === 1 ? 'semana ativa' : 'semanas ativas'} · total{' '}
              <span className="font-mono-tabular font-medium text-slate-700 dark:text-slate-200">
                {formatHoursMinutes(totalTrackedSeconds)}
              </span>
              ).
            </p>
          </div>
        </div>

        {allWeeksData.length > 0 && (
          <div className="flex flex-wrap items-center gap-2">
            {allWeeksData.length > 6 && (
              <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800">
                {(
                  [
                    [6, '6 sem'],
                    [12, '12 sem'],
                    [0, 'Tudo'],
                  ] as [WeekWindowOption, string][]
                ).map(([val, lbl]) => (
                  <button
                    key={lbl}
                    type="button"
                    onClick={() => setWeekWindow(val)}
                    className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                      weekWindow === val
                        ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                        : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                    }`}
                  >
                    {lbl}
                  </button>
                ))}
              </div>
            )}

            <div className="inline-flex items-center rounded-lg border border-slate-200 bg-slate-50 p-0.5 text-[11px] font-medium dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => setLayoutMode('grouped')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  layoutMode === 'grouped'
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Lado a lado
              </button>
              <button
                type="button"
                onClick={() => setLayoutMode('stacked')}
                className={`rounded-md px-2.5 py-1 transition-colors cursor-pointer ${
                  layoutMode === 'stacked'
                    ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                Empilhado
              </button>
            </div>
          </div>
        )}
      </div>

      {visibleWeeksData.length > 0 && seriesList.length > 0 ? (
        <>
          <div className="mt-5 h-[290px] w-full min-w-0">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart
                data={visibleWeeksData}
                margin={{ top: 8, right: 12, left: -8, bottom: 4 }}
                barGap={4}
                barCategoryGap="22%"
              >
                <CartesianGrid
                  strokeDasharray="3 3"
                  vertical={false}
                  stroke="currentColor"
                  className="text-slate-200 dark:text-slate-800"
                />
                <XAxis
                  dataKey="weekLabel"
                  tickLine={false}
                  axisLine={false}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  dy={6}
                />
                <YAxis
                  tickLine={false}
                  axisLine={false}
                  tickFormatter={formatAxisMinutes}
                  tick={{ fill: '#64748b', fontSize: 11 }}
                  width={48}
                />
                <Tooltip
                  cursor={{ fill: 'rgba(148, 163, 184, 0.12)' }}
                  content={({ active, payload, label }) => (
                    <CustomChartTooltip
                      active={active}
                      payload={payload as readonly CustomTooltipPayloadItem[] | undefined}
                      label={label ? String(label) : undefined}
                      weekRangeByLabel={weekRangeByLabel}
                    />
                  )}
                />
                {activeSeries.map((series) => (
                  <Bar
                    key={series.key}
                    dataKey={series.key}
                    name={series.label}
                    fill={series.colorHex}
                    stackId={layoutMode === 'stacked' ? 'total' : undefined}
                    radius={layoutMode === 'stacked' ? [0, 0, 0, 0] : [5, 5, 0, 0]}
                    maxBarSize={layoutMode === 'stacked' ? 48 : 28}
                  />
                ))}
              </BarChart>
            </ResponsiveContainer>
          </div>

          {/* Interactive Discipline Legend */}
          <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-slate-100 pt-3 dark:border-slate-800">
            {seriesList.map((series) => {
              const isHidden = hiddenSeries.has(series.key);
              return (
                <button
                  key={series.key}
                  type="button"
                  onClick={() => toggleSeries(series.key)}
                  title={
                    isHidden
                      ? `Mostrar ${series.label} no gráfico`
                      : `Ocultar ${series.label} no gráfico`
                  }
                  className={`inline-flex items-center gap-1.5 text-xs transition-opacity cursor-pointer ${
                    isHidden
                      ? 'opacity-40 line-through'
                      : 'opacity-100 hover:opacity-80'
                  }`}
                >
                  <span
                    className="h-2.5 w-2.5 shrink-0 rounded-xs"
                    style={{ backgroundColor: series.colorHex }}
                  />
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {series.label}
                  </span>
                  <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                    ({formatHoursMinutes(series.totalSeconds)})
                  </span>
                </button>
              );
            })}
          </div>
        </>
      ) : (
        <div className="mt-4 rounded-xl border border-dashed border-slate-200 py-10 px-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
          Ainda não há tempo de estudo contabilizado por semana. Inicie o cronômetro ou informe o tempo gasto ao concluir uma tarefa para comparar as disciplinas semana a semana.
        </div>
      )}
    </section>
  );
};
