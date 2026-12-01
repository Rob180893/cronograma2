import React from 'react';
import {
  Bell,
  BookPlus,
  CalendarSync,
  ChevronLeft,
  ChevronRight,
  Copy,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { SUBJECT_META } from '../types/schedule';
import { formatDuration, WeekInfo } from '../utils/dateUtils';

export type KindFilter = 'all' | 'novo' | 'revisoes' | 'pratica_prova' | 'pending';

interface WorkspaceToolbarProps {
  scheduleTitle: string;
  weeks: WeekInfo[];
  selectedWeekIndex: number;
  onSelectWeekIndex: (idx: number) => void;
  onJumpToToday: () => void;
  onOpenCopyWeek: () => void;
  searchQuery: string;
  onSearchChange: (q: string) => void;
  subjectFilter: string;
  onSubjectFilterChange: (s: string) => void;
  availableDisciplineLabels?: string[];
  onOpenDisciplineModal: () => void;
  kindFilter: KindFilter;
  onKindFilterChange: (k: KindFilter) => void;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  pendingNotificationsCount: number;
  overdueCount?: number;
  canUndoRecalculation?: boolean;
  onOpenNotifications: () => void;
  onOpenRecalculate?: () => void;
  onUndoRecalculation?: () => void;
  timerRunning: boolean;
  timerDisplaySeconds: number;
  activeBreakSuggested?: boolean;
  onOpenTimer: () => void;
  showWeekControls: boolean;
}

export const WorkspaceToolbar: React.FC<WorkspaceToolbarProps> = ({
  scheduleTitle,
  weeks,
  selectedWeekIndex,
  onSelectWeekIndex,
  onJumpToToday,
  onOpenCopyWeek,
  searchQuery,
  onSearchChange,
  subjectFilter,
  onSubjectFilterChange,
  availableDisciplineLabels = [],
  onOpenDisciplineModal,
  kindFilter,
  onKindFilterChange,
  theme,
  onToggleTheme,
  pendingNotificationsCount,
  overdueCount = 0,
  canUndoRecalculation = false,
  onOpenNotifications,
  onOpenRecalculate,
  onUndoRecalculation,
  timerRunning,
  timerDisplaySeconds,
  activeBreakSuggested = false,
  onOpenTimer,
  showWeekControls,
}) => {
  const currentWeek = weeks[selectedWeekIndex];

  return (
    <section
      aria-label="Controles do cronograma"
      className="border-b border-slate-200/80 bg-white/85 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/80"
    >
      <div className="mx-auto flex max-w-[1440px] flex-col gap-3 px-4 py-3 sm:px-6">
        {/* Top row: Week Navigation & Utility Tools */}
        <div className="flex flex-wrap items-center justify-between gap-3">
          {showWeekControls ? (
            <div className="flex flex-wrap items-center gap-2">
              <div className="flex items-center rounded-xl border border-slate-200 bg-white shadow-2xs dark:border-slate-700 dark:bg-slate-800">
                <button
                  type="button"
                  onClick={() => onSelectWeekIndex(Math.max(0, selectedWeekIndex - 1))}
                  disabled={selectedWeekIndex <= 0}
                  aria-label="Semana anterior"
                  className="flex h-10 w-10 items-center justify-center text-slate-600 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white rounded-l-xl transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-4 w-4" />
                </button>
                <select
                  aria-label="Selecionar semana"
                  value={selectedWeekIndex}
                  onChange={(e) => onSelectWeekIndex(Number(e.target.value))}
                  className="h-10 bg-transparent px-2.5 text-sm font-semibold text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums cursor-pointer"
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
                  className="flex h-10 w-10 items-center justify-center text-slate-600 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white rounded-r-xl transition-colors cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-4 w-4" />
                </button>
              </div>

              <button
                type="button"
                onClick={onJumpToToday}
                className="h-10 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-700 dark:hover:bg-sky-950/40 dark:hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Hoje
              </button>

              <button
                type="button"
                onClick={onOpenCopyWeek}
                title="Copiar as atividades desta semana para outras semanas"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 shadow-2xs hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-700 dark:hover:bg-sky-950/40 dark:hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Copy className="h-4 w-4 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                <span>Copiar semana</span>
              </button>

              {currentWeek && (
                <span className="hidden xl:inline-block text-xs text-slate-500 dark:text-slate-400 pl-2">
                  2 Matérias/Dia · Revisões 24h, 7d, 15d, 30d e 60d
                </span>
              )}
            </div>
          ) : (
            <div className="text-sm font-medium text-slate-700 dark:text-slate-300">
              Estatísticas de Desempenho · {scheduleTitle}
            </div>
          )}

          {/* Utility Buttons: Timer, Notifications, Theme */}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onOpenTimer}
              title={
                activeBreakSuggested
                  ? '50 minutos contínuos: faça um alongamento de 5 minutos!'
                  : 'Abrir cronômetro de estudos'
              }
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-semibold transition-all whitespace-nowrap shrink-0 cursor-pointer ${
                activeBreakSuggested
                  ? 'border-amber-500 bg-gradient-to-r from-amber-500 to-orange-500 text-white shadow-xs hover:from-amber-600 hover:to-orange-600'
                  : timerRunning
                    ? 'border-emerald-600 bg-gradient-to-r from-emerald-500 to-teal-500 text-white shadow-xs hover:from-emerald-600 hover:to-teal-600'
                    : 'border-emerald-300 bg-emerald-50 text-emerald-800 shadow-2xs hover:bg-emerald-100 dark:border-emerald-600/60 dark:bg-emerald-950/50 dark:text-emerald-300 dark:hover:bg-emerald-950/80'
              }`}
            >
              <Timer
                className={`h-4 w-4 ${
                  timerRunning || activeBreakSuggested
                    ? 'text-white'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
                aria-hidden="true"
              />
              <span className={timerRunning ? 'font-mono-tabular font-semibold' : ''}>
                {timerRunning ? formatDuration(timerDisplaySeconds) : 'Cronômetro'}
              </span>
              {activeBreakSuggested && (
                <span className="rounded bg-white/25 px-1.5 py-0.5 text-[10px] font-bold uppercase tracking-wide text-white">
                  Pausa
                </span>
              )}
            </button>

            <button
              type="button"
              onClick={onOpenNotifications}
              aria-label={`Lembretes (${pendingNotificationsCount} pendentes)`}
              className={`inline-flex h-10 items-center gap-2 rounded-xl border px-3.5 text-sm font-medium shadow-2xs transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                pendingNotificationsCount > 0
                  ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-500/70 dark:bg-amber-950/60 dark:text-amber-200 dark:hover:bg-amber-950/80'
                  : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
              }`}
            >
              <Bell
                className={`h-4 w-4 ${
                  pendingNotificationsCount > 0
                    ? 'text-amber-500 dark:text-amber-400'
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

            {overdueCount > 0 && onOpenRecalculate && (
              <button
                type="button"
                onClick={onOpenRecalculate}
                title={`Recalcular ${overdueCount} card(s) atrasado(s)`}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-sky-200 bg-sky-50 px-3 text-sm font-semibold text-sky-700 shadow-2xs hover:bg-sky-100 dark:border-sky-700/70 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-950/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <CalendarSync className="h-4 w-4" aria-hidden="true" />
                <span>Recalcular</span>
                <span className="font-mono-tabular text-xs">({overdueCount})</span>
              </button>
            )}

            {canUndoRecalculation && onUndoRecalculation && (
              <button
                type="button"
                onClick={onUndoRecalculation}
                title="Voltar o cronograma para antes do último recálculo"
                className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 text-sm font-semibold text-amber-800 shadow-2xs hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950/80 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                <span>Desfazer recálculo</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 shadow-2xs hover:border-amber-300 hover:bg-amber-50/70 hover:text-amber-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors shrink-0 cursor-pointer"
            >
              {theme === 'dark' ? <Sun className="h-4 w-4 text-amber-400" /> : <Moon className="h-4 w-4" />}
            </button>
          </div>
        </div>

        {/* Second row: Filters & Search (only on Schedule view) */}
        {showWeekControls && (
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-2 flex-1 min-w-[240px]">
              <div className="relative flex-1 min-w-[200px] max-w-xs">
                <Search
                  className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-sky-500/80 dark:text-slate-400"
                  aria-hidden="true"
                />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => onSearchChange(e.target.value)}
                  placeholder="Buscar assunto, PDF ou revisão..."
                  className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-9 pr-8 text-sm text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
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
                onChange={(e) => onSubjectFilterChange(e.target.value)}
                className="h-9 max-w-[230px] rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
              >
                <option value="all">Todas as disciplinas</option>
                {availableDisciplineLabels.length > 0 && (
                  <optgroup label="Minhas disciplinas">
                    {availableDisciplineLabels.map((lbl) => (
                      <option key={`label:${lbl}`} value={`label:${lbl}`}>
                        {lbl}
                      </option>
                    ))}
                  </optgroup>
                )}
                <optgroup label="Categorias padrão">
                  {Object.entries(SUBJECT_META).map(([key, meta]) => (
                    <option key={key} value={key}>
                      {meta.label}
                    </option>
                  ))}
                </optgroup>
              </select>

              <button
                type="button"
                onClick={onOpenDisciplineModal}
                title="Adicionar ou gerenciar disciplinas"
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/75 px-3 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-950/70 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                <BookPlus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>+ Disciplina</span>
              </button>
            </div>

            {/* Segmented Filter Controls */}
            <div
              role="group"
              aria-label="Filtrar por tipo de atividade"
              className="flex items-center gap-1 overflow-x-auto rounded-xl border border-sky-100 bg-sky-50/75 p-1 dark:border-slate-700/60 dark:bg-slate-800"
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
                  className={`rounded-lg px-2.5 py-1 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                    kindFilter === key
                      ? 'bg-white text-sky-700 font-semibold shadow-xs dark:bg-slate-700 dark:text-sky-300'
                      : 'text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-slate-100'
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
