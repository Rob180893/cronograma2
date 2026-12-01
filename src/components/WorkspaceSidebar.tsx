import React from 'react';
import {
  Bell,
  BookOpen,
  BookPlus,
  CalendarSync,
  ChevronLeft,
  ChevronRight,
  Coffee,
  Copy,
  Moon,
  PanelLeftClose,
  RotateCcw,
  Search,
  Sun,
  Timer,
  X,
} from 'lucide-react';
import { SUBJECT_META } from '../types/schedule';
import { formatDuration, WeekInfo } from '../utils/dateUtils';

export type KindFilter = 'all' | 'novo' | 'revisoes' | 'pratica_prova' | 'pending';

interface WorkspaceSidebarProps {
  isOpen: boolean;
  onClose: () => void;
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
  overdueCount: number;
  todayPendingCount: number;
  canUndoRecalculation?: boolean;
  onOpenNotifications: () => void;
  onOpenRecalculate: () => void;
  onUndoRecalculation?: () => void;
  timerRunning: boolean;
  timerDisplaySeconds: number;
  activeBreakSuggested?: boolean;
  isBreakActive?: boolean;
  onStartActiveBreak?: () => void;
  onDismissBreakSuggestion?: () => void;
  onOpenTimer: () => void;
  showWeekControls: boolean;
  showReminderNotice: boolean;
  onDismissReminderNotice: () => void;
  showExampleNotice: boolean;
  onDismissExampleNotice: () => void;
}

export const WorkspaceSidebar: React.FC<WorkspaceSidebarProps> = ({
  isOpen,
  onClose,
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
  overdueCount,
  todayPendingCount,
  canUndoRecalculation = false,
  onOpenNotifications,
  onOpenRecalculate,
  onUndoRecalculation,
  timerRunning,
  timerDisplaySeconds,
  activeBreakSuggested = false,
  isBreakActive = false,
  onStartActiveBreak,
  onDismissBreakSuggestion,
  onOpenTimer,
  showWeekControls,
  showReminderNotice,
  onDismissReminderNotice,
  showExampleNotice,
  onDismissExampleNotice,
}) => {
  const hasActiveFilters =
    searchQuery.trim().length > 0 || subjectFilter !== 'all' || kindFilter !== 'all';

  const sidebarContent = (
    <div className="flex h-full flex-col bg-white/95 dark:bg-slate-900/95">
      {/* Sidebar Header */}
      <div className="flex items-center justify-between gap-2 border-b border-slate-200/80 px-4 py-3 dark:border-slate-800">
        <div className="min-w-0">
          <h2 className="text-xs font-semibold text-slate-900 dark:text-slate-100 truncate">
            Controles e Filtros
          </h2>
          <p className="text-[11px] text-slate-500 dark:text-slate-400 truncate">
            {scheduleTitle}
          </p>
        </div>
        <button
          type="button"
          onClick={onClose}
          title="Recolher barra lateral"
          aria-label="Recolher barra lateral"
          className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100 transition-colors cursor-pointer"
        >
          <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
        </button>
      </div>

      {/* Scrollable Sections */}
      <div className="flex-1 overflow-y-auto px-4 py-4 space-y-5">
        {/* Active Break Alert (moved from main strip) */}
        {activeBreakSuggested && !isBreakActive && (
          <div
            role="alert"
            className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3 text-xs text-emerald-950 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-100 space-y-2"
          >
            <div className="flex items-start gap-2">
              <Coffee className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
              <p className="leading-snug">
                <strong className="font-semibold">50 min contínuos!</strong> Sugestão de pausa
                ativa: alongue por 5 minutos.
              </p>
            </div>
            <div className="flex items-center gap-2">
              {onStartActiveBreak && (
                <button
                  type="button"
                  onClick={onStartActiveBreak}
                  className="flex-1 rounded-lg bg-emerald-600 px-2.5 py-1.5 text-[11px] font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 whitespace-nowrap cursor-pointer"
                >
                  Iniciar pausa (5 min)
                </button>
              )}
              {onDismissBreakSuggestion && (
                <button
                  type="button"
                  onClick={onDismissBreakSuggestion}
                  className="rounded-lg border border-emerald-300 bg-white px-2 py-1.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300 cursor-pointer"
                >
                  Dispensar
                </button>
              )}
            </div>
          </div>
        )}

        {/* Section 1: Week Navigation */}
        {showWeekControls && (
          <div className="space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Semana
              </span>
              <button
                type="button"
                onClick={onJumpToToday}
                className="text-xs font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 dark:hover:text-sky-300 cursor-pointer"
              >
                Ir para hoje
              </button>
            </div>

            <div className="flex items-center rounded-xl border border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-800">
              <button
                type="button"
                onClick={() => onSelectWeekIndex(Math.max(0, selectedWeekIndex - 1))}
                disabled={selectedWeekIndex <= 0}
                aria-label="Semana anterior"
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-l-xl text-slate-600 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronLeft className="h-4 w-4" />
              </button>
              <select
                aria-label="Selecionar semana"
                value={selectedWeekIndex}
                onChange={(e) => onSelectWeekIndex(Number(e.target.value))}
                className="h-9 min-w-0 flex-1 bg-transparent px-1 text-xs font-semibold text-slate-900 dark:text-slate-100 focus:outline-none tabular-nums cursor-pointer"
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
                className="flex h-9 w-9 shrink-0 items-center justify-center rounded-r-xl text-slate-600 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-40 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer disabled:cursor-not-allowed"
              >
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <button
              type="button"
              onClick={onOpenCopyWeek}
              title="Copiar as atividades desta semana para outras semanas"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:border-sky-700 dark:hover:bg-sky-950/40 dark:hover:text-sky-300 transition-colors whitespace-nowrap cursor-pointer"
            >
              <Copy className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
              <span>Copiar semana</span>
            </button>
          </div>
        )}

        {/* Section 2: Utility Tools */}
        <div className="border-t border-slate-200/80 pt-4 space-y-2 dark:border-slate-800">
          <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
            Ferramentas
          </span>

          <button
            type="button"
            onClick={onOpenTimer}
            title={
              activeBreakSuggested
                ? '50 minutos contínuos: faça um alongamento de 5 minutos!'
                : 'Abrir cronômetro de estudos'
            }
            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              activeBreakSuggested
                ? 'border-amber-500 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600'
                : timerRunning
                  ? 'border-emerald-600 bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:from-emerald-600 hover:to-teal-600'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Timer
                className={`h-4 w-4 shrink-0 ${
                  timerRunning || activeBreakSuggested
                    ? 'text-white'
                    : 'text-emerald-600 dark:text-emerald-400'
                }`}
                aria-hidden="true"
              />
              <span className={timerRunning ? 'font-mono-tabular' : ''}>
                {timerRunning ? formatDuration(timerDisplaySeconds) : 'Cronômetro'}
              </span>
            </span>
            {activeBreakSuggested && (
              <span className="text-[11px] font-bold">Pausa 5m</span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Lembretes (${pendingNotificationsCount} pendentes)`}
            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
              pendingNotificationsCount > 0
                ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-600/60 dark:bg-amber-950/45 dark:text-amber-200 dark:hover:bg-amber-950/75'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Bell
                className={`h-4 w-4 shrink-0 ${
                  pendingNotificationsCount > 0
                    ? 'text-amber-500 dark:text-amber-400'
                    : ''
                }`}
                aria-hidden="true"
              />
              <span>Lembretes</span>
            </span>
            {pendingNotificationsCount > 0 && (
              <span className="font-mono-tabular text-xs font-semibold text-amber-700 dark:text-amber-300">
                {pendingNotificationsCount}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={onOpenRecalculate}
            title="Recalcular cards atrasados seguindo as regras do cronograma"
            className={`flex w-full items-center justify-between gap-2 rounded-xl border px-3 py-2 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
              overdueCount > 0
                ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-700/70 dark:bg-sky-950/45 dark:text-sky-300 dark:hover:bg-sky-950/75'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <CalendarSync
                className={`h-4 w-4 shrink-0 ${
                  overdueCount > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500'
                }`}
                aria-hidden="true"
              />
              <span>Recalcular atrasos</span>
            </span>
            {overdueCount > 0 && (
              <span className="font-mono-tabular text-xs font-semibold">{overdueCount}</span>
            )}
          </button>

          {canUndoRecalculation && onUndoRecalculation && (
            <button
              type="button"
              onClick={onUndoRecalculation}
              title="Voltar o cronograma para antes do último recálculo"
              className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-300 dark:hover:bg-amber-950/75 transition-colors whitespace-nowrap cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Desfazer recálculo</span>
            </button>
          )}

          <button
            type="button"
            onClick={onToggleTheme}
            className="flex w-full items-center justify-between gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap cursor-pointer"
          >
            <span className="inline-flex items-center gap-2">
              {theme === 'dark' ? (
                <Sun className="h-4 w-4 text-amber-400" aria-hidden="true" />
              ) : (
                <Moon className="h-4 w-4 text-slate-500" aria-hidden="true" />
              )}
              <span>{theme === 'dark' ? 'Modo claro' : 'Modo escuro'}</span>
            </span>
          </button>
        </div>

        {/* Section 3: Search & Filters */}
        {showWeekControls && (
          <div className="border-t border-slate-200/80 pt-4 space-y-3 dark:border-slate-800">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                Busca e Filtros
              </span>
              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={() => {
                    onSearchChange('');
                    onSubjectFilterChange('all');
                    onKindFilterChange('all');
                  }}
                  className="text-[11px] font-semibold text-sky-600 hover:text-sky-700 dark:text-sky-400 cursor-pointer"
                >
                  Limpar
                </button>
              )}
            </div>

            <div className="relative">
              <Search
                className="pointer-events-none absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => onSearchChange(e.target.value)}
                placeholder="Buscar assunto, PDF..."
                className="h-9 w-full rounded-xl border border-slate-200 bg-white pl-8 pr-8 text-xs text-slate-900 placeholder:text-slate-400 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
              {searchQuery && (
                <button
                  type="button"
                  onClick={() => onSearchChange('')}
                  aria-label="Limpar busca"
                  className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              )}
            </div>

            <div className="space-y-2">
              <select
                aria-label="Filtrar por disciplina"
                value={subjectFilter}
                onChange={(e) => onSubjectFilterChange(e.target.value)}
                className="h-9 w-full rounded-xl border border-slate-200 bg-white px-2.5 text-xs text-slate-700 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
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
                className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-indigo-200 bg-indigo-50/75 px-3 py-1.5 text-xs font-semibold text-indigo-700 hover:bg-indigo-100 dark:border-indigo-800/70 dark:bg-indigo-950/40 dark:text-indigo-300 dark:hover:bg-indigo-950/70 transition-colors whitespace-nowrap cursor-pointer"
              >
                <BookPlus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>+ Gerenciar disciplinas</span>
              </button>
            </div>

            {/* Kind Filter List */}
            <div
              role="group"
              aria-label="Filtrar por tipo de atividade"
              className="grid grid-cols-1 gap-1 pt-1"
            >
              {(
                [
                  ['all', 'Todos os tipos'],
                  ['novo', 'Tópicos novos'],
                  ['revisoes', 'Revisões'],
                  ['pratica_prova', 'Redação & Simulado'],
                  ['pending', 'Somente pendentes'],
                ] as [KindFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => onKindFilterChange(key)}
                  className={`flex w-full items-center justify-between rounded-lg px-2.5 py-1.5 text-left text-xs transition-colors whitespace-nowrap cursor-pointer ${
                    kindFilter === key
                      ? 'bg-sky-50 font-semibold text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-100'
                  }`}
                >
                  <span>{label}</span>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Section 4: Compact Notices (moved out of main horizontal banners) */}
        {(showReminderNotice || showExampleNotice) && (
          <div className="border-t border-slate-200/80 pt-4 space-y-2.5 dark:border-slate-800">
            {showReminderNotice && (
              <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-1.5">
                    <Bell className="mt-0.5 h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                    <span className="leading-snug">
                      {overdueCount > 0 && (
                        <strong className="font-semibold">{overdueCount} atrasada(s)</strong>
                      )}
                      {overdueCount > 0 && todayPendingCount > 0 && ' · '}
                      {todayPendingCount > 0 && (
                        <strong className="font-semibold">
                          {todayPendingCount} para hoje
                        </strong>
                      )}
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissReminderNotice}
                    aria-label="Ocultar aviso"
                    className="text-amber-700 hover:text-amber-900 dark:text-amber-300 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
                <div className="flex flex-wrap items-center gap-2 pt-0.5">
                  <button
                    type="button"
                    onClick={onOpenNotifications}
                    className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-100 cursor-pointer"
                  >
                    Ver lembretes
                  </button>
                  {overdueCount > 0 && (
                    <button
                      type="button"
                      onClick={onOpenRecalculate}
                      className="font-semibold text-sky-700 underline underline-offset-2 hover:text-sky-800 dark:text-sky-300 cursor-pointer"
                    >
                      Recalcular
                    </button>
                  )}
                </div>
              </div>
            )}

            {showExampleNotice && (
              <div className="rounded-xl border border-sky-200 bg-sky-50/80 p-3 text-[11px] text-sky-950 dark:border-sky-900/60 dark:bg-sky-950/30 dark:text-sky-100">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-start gap-1.5">
                    <BookOpen className="mt-0.5 h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
                    <span className="leading-snug">
                      <strong className="font-semibold">Modelo de exemplo:</strong> edite os
                      cartões ou crie outro cronograma no topo.
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={onDismissExampleNotice}
                    aria-label="Ocultar orientação"
                    className="text-sky-700 hover:text-sky-950 dark:text-sky-300 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>

      {/* Subtle Footer Note */}
      <div className="border-t border-slate-200/80 px-4 py-2.5 text-[11px] text-slate-500 dark:border-slate-800 dark:text-slate-400">
        2 Matérias/Dia · Revisões 24h, 7d, 15d, 30d e 60d
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Sticky Collapsible Rail */}
      {isOpen && (
        <aside
          aria-label="Barra lateral de controles"
          className="hidden lg:block w-[272px] shrink-0 border-r border-slate-200/80 dark:border-slate-800"
        >
          <div className="sticky top-0 max-h-screen overflow-hidden flex flex-col">
            {sidebarContent}
          </div>
        </aside>
      )}

      {/* Mobile & Tablet Slide-Over Drawer */}
      {isOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Menu lateral de controles"
          onClick={(e) => {
            if (e.target === e.currentTarget) onClose();
          }}
          className="fixed inset-0 z-40 flex bg-slate-950/50 backdrop-blur-[2px] lg:hidden"
        >
          <aside className="h-full w-[280px] max-w-[85vw] border-r border-slate-200 shadow-xl dark:border-slate-800 pt-[env(safe-area-inset-top)] pb-[env(safe-area-inset-bottom)]">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
