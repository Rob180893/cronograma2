import React from 'react';
import {
  Bell,
  ChevronLeft,
  ChevronRight,
  Moon,
  Search,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { SubjectKey, SUBJECT_META } from '../types/schedule';
import { formatDuration, WeekInfo } from '../utils/dateUtils';

export type KindFilter = 'all' | 'novo' | 'revisoes' | 'pratica_prova' | 'pending';

interface WorkspaceToolbarProps {
  weeks: WeekInfo[];
  selectedWeekIndex: number;
  onSelectWeekIndex: (idx: number) => void;
  onJumpToToday: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  subjectFilter: SubjectKey | 'all';
  onSubjectFilterChange: (s: SubjectKey | 'all') => void;
  kindFilter: KindFilter;
  onKindFilterChange: (k: KindFilter) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  pendingNotificationsCount: number;
  onOpenNotifications: () => void;
  timerRunning: boolean;
  timerDisplaySeconds: number;
  onOpenTimer: () => void;
  showWeekControls: boolean;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  weeks,
  selectedWeekIndex,
  onSelectWeekIndex,
  onJumpToToday,
  searchQuery,
  onSearchChange,
  subjectFilter,
  onSubjectFilterChange,
  kindFilter,
  onKindFilterChange,
  theme,
  onToggleTheme,
  pendingNotificationsCount,
  onOpenNotifications,
  timerRunning,
  timerDisplaySeconds,
  onOpenTimer,
  showWeekControls,
}) => {
  const currentWeek = weeks[selectedWeekIndex];

  return (
    <section
      aria-label="Controles do cronograma"
      className="border-b border-slate-200 bg-white/80 dark:border-slate-800 dark:bg-slate-900/70"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6">
        {/* Top row: Week Navigation & Utility Tools */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {showWeekControls ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-lg border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => onSelectWeekIndex(Math.max(0, selectedWeekIndex - 1))}
                  disabled={selectedWeekIndex <= 0}
                  aria-label="Semana anterior"
                  className="flex h-10 w-10 items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white rounded-l-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  aria-label="Selecionar semana"
                  value={selectedWeekIndex}
                  onChange={(e) => onSelectWeekIndex(Number(e.target.value))}
                  className="h-10 bg-transparent px-2.5 text-sm font-medium text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums cursor-pointer"
                >
                  {weeks.map((w, idx) => (
                    <option
                      key={w.monday}
                      value={idx}
                      className="bg-white text-slate-900 dark:bg-slate-900 dark:text-slate-100"
                    >
                      {w.label}
                    </option>
                  ))}
                </select>
                <button
                  type="button"
                  onClick={() =>
                    onSelectWeekIndex(Math.min(weeks.length - 1, selectedWeekIndex + 1))
                  }
                  disabled={selectedWeekIndex >= weeks.length - 1}
                  aria-label="Próxima semana"
                  className="flex h-10 w-10 items-center justify-center text-slate-600 hover:bg-slate-100 hover:text-slate-900 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white rounded-r-lg transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={onJumpToToday}
                className="h-10 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hoje
              </button>

              {currentWeek && (
                <span className="hidden xl:inline-block text-xs text-slate-500 dark:text-slate-400 pl-2">
                  2 Matérias/Dia · Revisões 24h, 7d, 15d, 30d e 60d
                </span>
              )}
            </div>
          ) : (
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Estatísticas de Desempenho Acadêmico · SEDUC-MA
            </div>
          )}

          {/* Utility Buttons: Timer, Notifications, Theme */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onOpenTimer}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                timerRunning
                  ? 'border-emerald-600 bg-emerald-600 text-white hover:bg-emerald-700 dark:border-emerald-500 dark:bg-emerald-500 dark:hover:bg-emerald-600'
                  : 'border-emerald-400 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-500/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80'
              }`}
            >
              <Timer
                className={`h-4 w-4 ${
                  timerRunning ? 'text-white' : 'text-emerald-600 dark:text-emerald-400'
                }`}
                aria-hidden="true"
              />
              <span className={timerRunning ? 'font-mono-tabular font-semibold' : ''}>
                {timerRunning ? formatDuration(timerDisplaySeconds) : 'Cronômetro'}
              </span>
            </button>

            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={`Lembretes (${pendingNotificationsCount} pendentes)`}
              className={`inline-flex h-10 items-center gap-2 rounded-lg border px-3.5 text-sm font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pendingNotificationsCount > 0
                  ? 'border-amber-400 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950/80'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Bell
                className={`h-4 w-4 ${
                  pendingNotificationsCount > 0
                    ? 'text-amber-600 dark:text-amber-400'
                    : ''
                }`}
                aria-hidden="true"
              />
              <span>Lembretes</span>
              {pendingNotificationsCount > 0 && (
                <span className="font-mono-tabular text-xs font-semibold text-amber-700 dark:text-amber-300">
                  ({pendingNotificationsCount})
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Second row: Filters & Search (only on Schedule view) */}
        {showWeekControls && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Buscar assunto, PDF ou revisão..."
                  className="h-9 w-full rounded-lg border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
                />
                {searchQuery && (
                  <button
                    type="button"
                    onClick={() => onSearchChange('')}
                    aria-label="Limpar busca"
                    className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              <select
                aria-label="Filtrar por disciplina"
                value={subjectFilter}
                onChange={(e) => onSubjectFilterChange(e.target.value as SubjectKey | 'all')}
                className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">Todas as disciplinas</option>
                {Object.entries(SUBJECT_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Segmented Filter Controls */}
            <div
              role="group"
              aria-label="Filtrar por tipo de atividade"
              className="flex items-center gap-1 overflow-x-auto rounded-lg bg-slate-100 p-1 dark:bg-slate-800"
            >
              {(
                [
                  ['all', 'Todos'],
                  ['novo', 'Tópicos novos'],
                  ['revisoes', 'Revisões'],
                  ['pratica_prova', 'Redação & Simulado'],
                  ['pending', 'Pendentes'],
                ] as [KindFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onKindFilterChange(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    kindFilter === key
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
        )}
      </div>
    </section>
  );
};
