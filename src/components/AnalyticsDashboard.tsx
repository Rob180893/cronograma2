import React, { useMemo, useState } from 'react';
import { Award, CheckCircle2, ChevronRight, Clock, Plus, Target, Trash2 } from 'lucide-react';
import {
  CustomDiscipline,
  DISCIPLINE_COLOR_META,
  SimuladoScore,
  StudyCard,
  StudySessionLog,
  SubjectKey,
  SUBJECT_META,
  TaskKind,
} from '../types/schedule';
import { formatDateFull, formatHoursMinutes } from '../utils/dateUtils';
import { DisciplineSelection } from './DisciplineDetailModal';
import { StudyEvolutionChart } from './StudyEvolutionChart';

interface AnalyticsDashboardProps {
  cards: StudyCard[];
  customDisciplines?: CustomDiscipline[];
  simulados: SimuladoScore[];
  sessionLogs: StudySessionLog[];
  todayIso: string;
  onAddSimulado: (score: Omit<SimuladoScore, 'id'>) => void;
  onDeleteSimulado: (id: string) => void;
  onSelectDiscipline: (selection: DisciplineSelection) => void;
}

const REVISION_ORDER: { kind: TaskKind; label: string }[] = [
  { kind: 'novo', label: 'Tópico novo' },
  { kind: 'rev_24h', label: 'Revisão 24h' },
  { kind: 'rev_7d', label: 'Revisão 7 dias' },
  { kind: 'rev_15d', label: 'Revisão 15 dias' },
  { kind: 'rev_30d', label: 'Revisão 30 dias' },
  { kind: 'rev_60d', label: 'Revisão 60 dias' },
  { kind: 'pratica', label: 'Redação / Prática' },
  { kind: 'prova', label: 'Simulado / Prova' },
];

export const AnalyticsDashboard: React.FC<AnalyticsDashboardProps> = ({
  cards,
  customDisciplines = [],
  simulados,
  sessionLogs,
  todayIso,
  onAddSimulado,
  onDeleteSimulado,
  onSelectDiscipline,
}) => {
  const [simNumber, setSimNumber] = useState(1);
  const [simDate, setSimDate] = useState(todayIso);
  const [simTotal, setSimTotal] = useState(60);
  const [simCorrect, setSimCorrect] = useState(42);
  const [simNotes, setSimNotes] = useState('');

  const metrics = useMemo(() => {
    const actionableCards = cards.filter((c) => c.kind !== 'folga');
    const total = actionableCards.length;
    const completed = actionableCards.filter((c) => c.completed).length;
    const overdue = actionableCards.filter((c) => !c.completed && c.date < todayIso).length;
    const completionPct = total > 0 ? Math.round((completed / total) * 100) : 0;

    const totalTrackedSeconds = cards.reduce((sum, c) => sum + (c.trackedSeconds || 0), 0);

    const questionsAnsweredTotal = actionableCards.reduce(
      (sum, c) => sum + (c.questionsTotal || 0),
      0
    );
    const questionsCorrectTotal = actionableCards.reduce(
      (sum, c) => sum + Math.min(c.questionsTotal || 0, c.questionsCorrect || 0),
      0
    );
    const questionsWrongTotal = Math.max(
      0,
      questionsAnsweredTotal - questionsCorrectTotal
    );
    const questionsAccuracyPct =
      questionsAnsweredTotal > 0
        ? Math.round((questionsCorrectTotal / questionsAnsweredTotal) * 100)
        : null;

    const fixedSubjectRows = (Object.keys(SUBJECT_META) as SubjectKey[])
      .filter((k) => k !== 'folga' && k !== 'personalizada')
      .map((key) => {
        const list = actionableCards.filter((c) => c.subject === key);
        const done = list.filter((c) => c.completed).length;
        const secs = list.reduce((s, c) => s + (c.trackedSeconds || 0), 0);
        const qTotal = list.reduce((s, c) => s + (c.questionsTotal || 0), 0);
        const qCorrect = list.reduce(
          (s, c) => s + Math.min(c.questionsTotal || 0, c.questionsCorrect || 0),
          0
        );
        const qWrong = Math.max(0, qTotal - qCorrect);
        const qPct = qTotal > 0 ? Math.round((qCorrect / qTotal) * 100) : null;
        const customLabels = Array.from(
          new Set(
            list
              .map((c) => c.subjectLabel?.trim())
              .filter((lbl): lbl is string => Boolean(lbl) && lbl !== SUBJECT_META[key].label)
          )
        );
        const rowLabel =
          key === 'especificos' && customLabels.length > 0
            ? customLabels.length === 1
              ? customLabels[0]
              : `${SUBJECT_META[key].label} (${customLabels.join(' / ')})`
            : SUBJECT_META[key].label;
        return {
          key: key as string,
          label: rowLabel,
          textClass: SUBJECT_META[key].textClass,
          dotClass: SUBJECT_META[key].dotClass,
          matcherType: 'fixed' as const,
          subject: key,
          total: list.length,
          done,
          pct: list.length > 0 ? Math.round((done / list.length) * 100) : 0,
          seconds: secs,
          qTotal,
          qCorrect,
          qWrong,
          qPct,
        };
      })
      .filter((row) => row.total > 0);

    const customGroups = new Map<string, { displayLabel: string; cards: StudyCard[] }>();
    customDisciplines.forEach((d) => {
      const clean = d.name.trim();
      const key = clean.toLowerCase();
      if (clean && !customGroups.has(key)) {
        customGroups.set(key, { displayLabel: clean, cards: [] });
      }
    });
    actionableCards
      .filter((c) => c.subject === 'personalizada')
      .forEach((c) => {
        const clean = (c.subjectLabel || SUBJECT_META.personalizada.label).trim();
        const key = clean.toLowerCase();
        const existing = customGroups.get(key);
        if (existing) {
          existing.cards.push(c);
        } else {
          customGroups.set(key, { displayLabel: clean, cards: [c] });
        }
      });

    const customRows = Array.from(customGroups.entries()).map(([keyLower, group]) => {
      const label = group.displayLabel;
      const list = group.cards;
      const done = list.filter((c) => c.completed).length;
      const secs = list.reduce((s, c) => s + (c.trackedSeconds || 0), 0);
      const qTotal = list.reduce((s, c) => s + (c.questionsTotal || 0), 0);
      const qCorrect = list.reduce(
        (s, c) => s + Math.min(c.questionsTotal || 0, c.questionsCorrect || 0),
        0
      );
      const qWrong = Math.max(0, qTotal - qCorrect);
      const qPct = qTotal > 0 ? Math.round((qCorrect / qTotal) * 100) : null;
      const matchedDisc = customDisciplines.find(
        (d) => d.name.trim().toLowerCase() === keyLower
      );
      const colorKey = list.find((c) => c.disciplineColor)?.disciplineColor || matchedDisc?.color;
      const colorMeta = colorKey ? DISCIPLINE_COLOR_META[colorKey] : null;
      return {
        key: `custom-${keyLower}`,
        label,
        textClass: colorMeta?.textClass || SUBJECT_META.personalizada.textClass,
        dotClass: colorMeta?.dotClass || SUBJECT_META.personalizada.dotClass,
        matcherType: 'custom' as const,
        subject: 'personalizada' as SubjectKey,
        customLabel: label,
        total: list.length,
        done,
        pct: list.length > 0 ? Math.round((done / list.length) * 100) : 0,
        seconds: secs,
        qTotal,
        qCorrect,
        qWrong,
        qPct,
      };
    });

    const bySubject = [...fixedSubjectRows, ...customRows];

    const byKind = REVISION_ORDER.map(({ kind, label }) => {
      const list = actionableCards.filter((c) => c.kind === kind);
      const done = list.filter((c) => c.completed).length;
      return {
        kind,
        label,
        total: list.length,
        done,
        pct: list.length > 0 ? Math.round((done / list.length) * 100) : 0,
      };
    }).filter((r) => r.total > 0);

    const sortedSimulados = [...simulados].sort(
      (a, b) => a.number - b.number || a.date.localeCompare(b.date)
    );
    const avgSimuladoPct =
      sortedSimulados.length > 0
        ? Math.round(
            sortedSimulados.reduce(
              (acc, s) => acc + (s.totalQuestions > 0 ? (s.correctAnswers / s.totalQuestions) * 100 : 0),
              0
            ) / sortedSimulados.length
          )
        : null;

    // Study time grouped by date (last 10 active dates)
    const timeByDateMap: Record<string, number> = {};
    sessionLogs.forEach((log) => {
      timeByDateMap[log.date] = (timeByDateMap[log.date] || 0) + log.durationSeconds;
    });
    const recentStudyDays = Object.entries(timeByDateMap)
      .sort(([a], [b]) => a.localeCompare(b))
      .slice(-10);

    return {
      total,
      completed,
      overdue,
      completionPct,
      totalTrackedSeconds,
      questionsAnsweredTotal,
      questionsCorrectTotal,
      questionsWrongTotal,
      questionsAccuracyPct,
      bySubject,
      byKind,
      sortedSimulados,
      avgSimuladoPct,
      recentStudyDays,
    };
  }, [cards, customDisciplines, simulados, sessionLogs, todayIso]);

  const handleSimuladoSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const totalQ = Math.max(1, Number(simTotal) || 60);
    const correctQ = Math.min(totalQ, Math.max(0, Number(simCorrect) || 0));
    onAddSimulado({
      number: Math.max(1, Number(simNumber) || 1),
      title: `${simNumber} - Simulado`,
      date: simDate || todayIso,
      totalQuestions: totalQ,
      correctAnswers: correctQ,
      notes: simNotes.trim() || undefined,
    });
    setSimNumber((n) => n + 1);
    setSimNotes('');
  };

  return (
    <div className="mx-auto max-w-[1440px] space-y-6 px-4 py-6 sm:px-6">
      {/* 4-column KPI strip */}
      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Conclusão Geral
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-sky-50 text-sky-600 dark:bg-sky-950/60 dark:text-sky-400">
              <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
              {metrics.completionPct}%
            </span>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {metrics.completed}/{metrics.total} atividades
            </span>
          </div>
          <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
            <div
              className="h-full rounded-full bg-gradient-to-r from-sky-500 to-indigo-500 transition-all"
              style={{ width: `${metrics.completionPct}%` }}
            />
          </div>
          {metrics.overdue > 0 && (
            <p className="mt-2.5 text-xs font-medium text-amber-600 dark:text-amber-400">
              {metrics.overdue} pendência(s) atrasada(s)
            </p>
          )}
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Tempo Focado Registrado
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-amber-50 text-amber-600 dark:bg-amber-950/60 dark:text-amber-400">
              <Clock className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
              {formatHoursMinutes(metrics.totalTrackedSeconds)}
            </span>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {sessionLogs.length} sessões
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Registrado via cronômetro ou inserção manual
          </p>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Questões (Todas as Matérias)
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-emerald-50 text-emerald-600 dark:bg-emerald-950/60 dark:text-emerald-400">
              <Target className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
              {metrics.questionsAccuracyPct !== null ? `${metrics.questionsAccuracyPct}%` : '—'}
            </span>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {metrics.questionsAnsweredTotal} resolvida(s)
            </span>
          </div>
          <div
            className={`mt-3 h-2 w-full overflow-hidden rounded-full ${
              metrics.questionsAnsweredTotal > 0
                ? 'bg-rose-200 dark:bg-rose-950/70'
                : 'bg-slate-100 dark:bg-slate-800'
            }`}
          >
            <div
              className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-teal-500 transition-all"
              style={{ width: `${metrics.questionsAccuracyPct ?? 0}%` }}
            />
          </div>
          <div className="mt-2.5 flex items-center gap-3 font-mono-tabular text-xs">
            <span className="font-semibold text-emerald-700 dark:text-emerald-400">
              Acertos: {metrics.questionsCorrectTotal}
            </span>
            <span className="text-slate-300 dark:text-slate-700">·</span>
            <span className="font-semibold text-rose-600 dark:text-rose-400">
              Erros: {metrics.questionsWrongTotal}
            </span>
          </div>
        </div>

        <div className="rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Média nos Simulados
            </span>
            <span className="flex h-8 w-8 items-center justify-center rounded-xl bg-violet-50 text-violet-600 dark:bg-violet-950/60 dark:text-violet-400">
              <Award className="h-4 w-4" aria-hidden="true" />
            </span>
          </div>
          <div className="mt-2 flex items-baseline justify-between">
            <span className="font-mono-tabular text-2xl font-bold text-slate-900 dark:text-white">
              {metrics.avgSimuladoPct !== null ? `${metrics.avgSimuladoPct}%` : '—'}
            </span>
            <span className="font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
              {metrics.sortedSimulados.length} registrado(s)
            </span>
          </div>
          <p className="mt-3 text-xs text-slate-500 dark:text-slate-400">
            Registre suas notas abaixo para acompanhar a evolução
          </p>
        </div>
      </div>

      {/* Middle Section: Subject Performance Table & Revision Cadence */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <section className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Desempenho por Disciplina
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Clique no nome de qualquer disciplina para entender os números e editar os cartões.
          </p>

          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-slate-200 text-xs font-medium text-slate-500 dark:border-slate-800 dark:text-slate-400">
                  <th className="pb-2.5 pr-4">Disciplina</th>
                  <th className="pb-2.5 px-3 text-right">Concluídas</th>
                  <th className="pb-2.5 px-3 text-right">Questões (Acertos · Erros)</th>
                  <th className="pb-2.5 px-3 text-right">Tempo</th>
                  <th className="pb-2.5 pl-3 w-36 text-right">Progresso</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-800">
                {metrics.bySubject.map((row) => (
                  <tr
                    key={row.key}
                    className="h-11 hover:bg-slate-50/80 dark:hover:bg-slate-800/35 transition-colors"
                  >
                    <td className="py-2.5 pr-4 font-medium text-slate-900 dark:text-slate-100">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectDiscipline({
                            key: row.key,
                            label: row.label,
                            textClass: row.textClass,
                            dotClass: row.dotClass,
                            matcherType: row.matcherType,
                            subject: row.subject,
                            customLabel: 'customLabel' in row ? row.customLabel : undefined,
                          })
                        }
                        title={`Ver detalhes e editar cartões de ${row.label}`}
                        className="group/disc inline-flex items-center gap-1.5 text-left hover:underline underline-offset-2 cursor-pointer"
                      >
                        <span className={row.textClass}>{row.label}</span>
                        <ChevronRight className="h-3.5 w-3.5 text-slate-400 opacity-70 group-hover/disc:translate-x-0.5 group-hover/disc:opacity-100 transition-all" />
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-600 dark:text-slate-300">
                      <button
                        type="button"
                        onClick={() =>
                          onSelectDiscipline({
                            key: row.key,
                            label: row.label,
                            textClass: row.textClass,
                            dotClass: row.dotClass,
                            matcherType: row.matcherType,
                            subject: row.subject,
                            customLabel: 'customLabel' in row ? row.customLabel : undefined,
                          })
                        }
                        title="Clique para entender o que significa este número e editar cartões"
                        className="hover:underline underline-offset-2 cursor-pointer"
                      >
                        {row.done}/{row.total}
                      </button>
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-xs whitespace-nowrap">
                      {row.qTotal > 0 ? (
                        <span>
                          <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                            {row.qCorrect}✓
                          </span>{' '}
                          <span className="text-slate-300 dark:text-slate-700">·</span>{' '}
                          <span className="font-semibold text-rose-600 dark:text-rose-400">
                            {row.qWrong}✗
                          </span>{' '}
                          <span className="text-slate-500 dark:text-slate-400">
                            ({row.qPct}%)
                          </span>
                        </span>
                      ) : (
                        <span className="text-slate-400">—</span>
                      )}
                    </td>
                    <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-500 dark:text-slate-400">
                      {row.seconds > 0 ? formatHoursMinutes(row.seconds) : '—'}
                    </td>
                    <td className="py-2.5 pl-3">
                      <div className="flex items-center justify-end gap-2">
                        <div className="h-1.5 w-20 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                          <div
                            className={`h-full ${row.dotClass}`}
                            style={{ width: `${row.pct}%` }}
                          />
                        </div>
                        <span className="w-9 text-right font-mono-tabular text-xs font-semibold text-slate-700 dark:text-slate-200">
                          {row.pct}%
                        </span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="border-t border-slate-200 bg-slate-50/70 font-semibold dark:border-slate-700 dark:bg-slate-800/40">
                  <td className="py-2.5 pr-4 text-xs text-slate-900 dark:text-slate-100">
                    Total Geral
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-200">
                    {metrics.completed}/{metrics.total}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-xs whitespace-nowrap">
                    {metrics.questionsAnsweredTotal > 0 ? (
                      <span>
                        <span className="text-emerald-700 dark:text-emerald-400">
                          {metrics.questionsCorrectTotal}✓
                        </span>{' '}
                        <span className="text-slate-400">·</span>{' '}
                        <span className="text-rose-600 dark:text-rose-400">
                          {metrics.questionsWrongTotal}✗
                        </span>{' '}
                        <span className="text-slate-600 dark:text-slate-300">
                          ({metrics.questionsAccuracyPct}%)
                        </span>
                      </span>
                    ) : (
                      <span className="text-slate-400">—</span>
                    )}
                  </td>
                  <td className="py-2.5 px-3 text-right font-mono-tabular text-xs text-slate-700 dark:text-slate-200">
                    {metrics.totalTrackedSeconds > 0
                      ? formatHoursMinutes(metrics.totalTrackedSeconds)
                      : '—'}
                  </td>
                  <td className="py-2.5 pl-3 text-right font-mono-tabular text-xs text-slate-900 dark:text-white">
                    {metrics.completionPct}%
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </section>

        <section className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Ciclo de Revisões Espaçadas
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Cumprimento das metas de revisão em 24h, 7, 15, 30 e 60 dias.
          </p>

          <div className="mt-4 space-y-3">
            {metrics.byKind.map((item) => (
              <div key={item.kind}>
                <div className="flex items-center justify-between text-xs">
                  <span className="font-medium text-slate-700 dark:text-slate-200">
                    {item.label}
                  </span>
                  <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                    {item.done}/{item.total} ({item.pct}%)
                  </span>
                </div>
                <div className="mt-1.5 h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                  <div
                    className="h-full rounded-full bg-gradient-to-r from-sky-400 to-indigo-500 transition-all"
                    style={{ width: `${item.pct}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
        </section>
      </div>

      {/* Weekly Study Evolution Bar Chart (Recharts) */}
      <StudyEvolutionChart
        cards={cards}
        customDisciplines={customDisciplines}
        sessionLogs={sessionLogs}
      />

      {/* Bottom Section: Simulados Evolution + Study Sessions History */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Simulado Score Tracker */}
        <section className="lg:col-span-7 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <div>
              <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
                Evolução nos Simulados
              </h2>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Acompanhe sua taxa de acerto nos 18 simulados dominicais.
              </p>
            </div>
          </div>

          {/* SVG Line Chart */}
          {metrics.sortedSimulados.length > 0 ? (
            <div className="mt-4 rounded-xl border border-sky-100 bg-sky-50/40 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <svg
                viewBox="0 0 600 170"
                className="h-40 w-full overflow-visible"
                role="img"
                aria-label="Gráfico de evolução da porcentagem de acertos nos simulados"
              >
                <defs>
                  <linearGradient id="simAreaGrad" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0ea5e9" stopOpacity="0.25" />
                    <stop offset="100%" stopColor="#0ea5e9" stopOpacity="0" />
                  </linearGradient>
                </defs>
                {[0, 25, 50, 75, 100].map((tick) => {
                  const y = 140 - (tick / 100) * 120;
                  return (
                    <g key={tick}>
                      <line
                        x1={38}
                        y1={y}
                        x2={585}
                        y2={y}
                        stroke="currentColor"
                        className="text-slate-200 dark:text-slate-800"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={30}
                        y={y + 4}
                        textAnchor="end"
                        className="fill-slate-400 text-[10px] font-mono"
                      >
                        {tick}%
                      </text>
                    </g>
                  );
                })}

                {metrics.sortedSimulados.length > 1 && (
                  <>
                    <polygon
                      fill="url(#simAreaGrad)"
                      points={`50,140 ${metrics.sortedSimulados
                        .map((s, idx) => {
                          const x =
                            50 +
                            (idx / Math.max(1, metrics.sortedSimulados.length - 1)) * 520;
                          const pct =
                            s.totalQuestions > 0
                              ? (s.correctAnswers / s.totalQuestions) * 100
                              : 0;
                          const y = 140 - (pct / 100) * 120;
                          return `${x},${y}`;
                        })
                        .join(' ')} 570,140`}
                    />
                    <polyline
                      fill="none"
                      stroke="#0284c7"
                      strokeWidth={2.5}
                      strokeLinejoin="round"
                      strokeLinecap="round"
                      points={metrics.sortedSimulados
                        .map((s, idx) => {
                          const x =
                            50 +
                            (idx / Math.max(1, metrics.sortedSimulados.length - 1)) * 520;
                          const pct =
                            s.totalQuestions > 0
                              ? (s.correctAnswers / s.totalQuestions) * 100
                              : 0;
                          const y = 140 - (pct / 100) * 120;
                          return `${x},${y}`;
                        })
                        .join(' ')}
                    />
                  </>
                )}

                {metrics.sortedSimulados.map((s, idx) => {
                  const x =
                    metrics.sortedSimulados.length === 1
                      ? 300
                      : 50 + (idx / (metrics.sortedSimulados.length - 1)) * 520;
                  const pct =
                    s.totalQuestions > 0
                      ? Math.round((s.correctAnswers / s.totalQuestions) * 100)
                      : 0;
                  const y = 140 - (pct / 100) * 120;
                  return (
                    <g key={s.id}>
                      <circle
                        cx={x}
                        cy={y}
                        r={5}
                        className="fill-sky-500 stroke-white dark:fill-sky-400 dark:stroke-slate-900"
                        strokeWidth={2}
                      />
                      <text
                        x={x}
                        y={y - 10}
                        textAnchor="middle"
                        className="fill-slate-700 dark:fill-slate-200 text-[10px] font-mono font-semibold"
                      >
                        {pct}%
                      </text>
                      <text
                        x={x}
                        y={160}
                        textAnchor="middle"
                        className="fill-slate-500 dark:fill-slate-400 text-[10px] font-mono"
                      >
                        S{s.number}
                      </text>
                    </g>
                  );
                })}
              </svg>
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum resultado de simulado registrado ainda. Lance sua primeira pontuação ao lado.
            </div>
          )}

          {/* Register Simulado Form */}
          <form
            onSubmit={handleSimuladoSubmit}
            className="mt-4 grid grid-cols-2 gap-3 border-t border-slate-100 pt-4 sm:grid-cols-5 dark:border-slate-800"
          >
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Simulado nº
              </label>
              <input
                type="number"
                min={1}
                max={30}
                value={simNumber}
                onChange={(e) => setSimNumber(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Data
              </label>
              <input
                type="date"
                value={simDate}
                onChange={(e) => setSimDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Acertos
              </label>
              <input
                type="number"
                min={0}
                value={simCorrect}
                onChange={(e) => setSimCorrect(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
              />
            </div>
            <div>
              <label className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Total questões
              </label>
              <input
                type="number"
                min={1}
                value={simTotal}
                onChange={(e) => setSimTotal(Number(e.target.value))}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
              />
            </div>
            <div className="col-span-2 flex items-end sm:col-span-1">
              <button
                type="submit"
                className="flex h-9 w-full items-center justify-center gap-1 rounded-lg bg-blue-600 px-3 text-xs font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Registrar</span>
              </button>
            </div>
          </form>

          {metrics.sortedSimulados.length > 0 && (
            <div className="mt-4 divide-y divide-slate-100 border-t border-slate-100 dark:divide-slate-800 dark:border-slate-800">
              {metrics.sortedSimulados.map((s) => {
                const pct =
                  s.totalQuestions > 0
                    ? Math.round((s.correctAnswers / s.totalQuestions) * 100)
                    : 0;
                return (
                  <div
                    key={s.id}
                    className="flex items-center justify-between py-2 text-xs"
                  >
                    <div>
                      <span className="font-medium text-slate-800 dark:text-slate-200">
                        {s.title}
                      </span>
                      <span className="mx-1.5 text-slate-400">·</span>
                      <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                        {formatDateFull(s.date)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-tabular font-semibold text-slate-900 dark:text-white">
                        {s.correctAnswers}/{s.totalQuestions} ({pct}%)
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteSimulado(s.id)}
                        aria-label={`Remover ${s.title}`}
                        className="text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Recent Study Sessions */}
        <section className="lg:col-span-5 rounded-2xl border border-slate-200/90 bg-white p-5 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
          <h2 className="font-display text-base font-semibold text-slate-900 dark:text-white">
            Histórico de Tempo de Estudo
          </h2>
          <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
            Horas estudadas por dia (cronômetro e conclusão de tarefas).
          </p>

          {metrics.recentStudyDays.length > 0 ? (
            <div className="mt-4 space-y-3">
              {(() => {
                const maxSec = Math.max(
                  ...metrics.recentStudyDays.map(([, sec]) => sec),
                  60
                );
                return metrics.recentStudyDays.map(([dateStr, sec]) => (
                  <div key={dateStr} className="space-y-1">
                    <div className="flex items-center justify-between text-xs">
                      <span className="font-mono-tabular text-slate-600 dark:text-slate-300">
                        {formatDateFull(dateStr)}
                      </span>
                      <span className="font-mono-tabular font-medium text-slate-900 dark:text-white">
                        {formatHoursMinutes(sec)}
                      </span>
                    </div>
                    <div className="h-2 w-full overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
                      <div
                        className="h-full bg-emerald-600 dark:bg-emerald-500"
                        style={{ width: `${Math.round((sec / maxSec) * 100)}%` }}
                      />
                    </div>
                  </div>
                ));
              })()}
            </div>
          ) : (
            <div className="mt-4 rounded-lg border border-dashed border-slate-200 py-10 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Inicie o cronômetro ou informe o tempo gasto ao concluir uma tarefa para registrar suas horas líquidas.
            </div>
          )}
        </section>
      </div>
    </div>
  );
};
