import React from 'react';
import { Bell, CalendarSync, Moon, RotateCcw, Sun, Timer } from 'lucide-react';
import { formatDuration } from '../utils/dateUtils';

interface ToolsBarProps {
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
  pendingNotificationsCount: number;
  overdueCount: number;
  canUndoRecalculation?: boolean;
  onOpenNotifications: () => void;
  onOpenRecalculate: () => void;
  onUndoRecalculation?: () => void;
  timerRunning: boolean;
  timerDisplaySeconds: number;
  activeBreakSuggested?: boolean;
  onOpenTimer: () => void;
}

export const ToolsBar: React.FC<ToolsBarProps> = ({
  theme,
  onToggleTheme,
  pendingNotificationsCount,
  overdueCount,
  canUndoRecalculation = false,
  onOpenNotifications,
  onOpenRecalculate,
  onUndoRecalculation,
  timerRunning,
  timerDisplaySeconds,
  activeBreakSuggested = false,
  onOpenTimer,
}) => {
  return (
    <section
      aria-label="Ferramentas do cronograma"
      className="border-b border-slate-200/80 bg-white/85 backdrop-blur-xs dark:border-slate-800 dark:bg-slate-900/85"
    >
      <div className="mx-auto flex max-w-[1680px] flex-wrap items-center justify-between gap-1.5 sm:gap-2 px-3 py-2 sm:px-6">
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          <span className="hidden sm:inline text-xs font-semibold text-slate-600 dark:text-slate-400 mr-0.5">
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
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              activeBreakSuggested
                ? 'border-amber-500 bg-gradient-to-r from-amber-500 to-orange-500 text-white hover:from-amber-600 hover:to-orange-600'
                : timerRunning
                  ? 'border-emerald-600 bg-gradient-to-r from-emerald-500 to-teal-500 text-white hover:from-emerald-600 hover:to-teal-600'
                  : 'border-emerald-300 bg-emerald-50 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-700/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70'
            }`}
          >
            <Timer
              className={`h-3.5 w-3.5 shrink-0 ${
                timerRunning || activeBreakSuggested
                  ? 'text-white'
                  : 'text-emerald-600 dark:text-emerald-400'
              }`}
              aria-hidden="true"
            />
            <span className={timerRunning ? 'font-mono-tabular' : ''}>
              {timerRunning ? formatDuration(timerDisplaySeconds) : 'Cronômetro'}
            </span>
            {activeBreakSuggested && <span className="text-[11px] font-bold">· Pausa 5m</span>}
          </button>

          <button
            type="button"
            onClick={onOpenNotifications}
            aria-label={`Lembretes (${pendingNotificationsCount} pendentes)`}
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              pendingNotificationsCount > 0
                ? 'border-amber-300 bg-amber-50 text-amber-800 hover:bg-amber-100 dark:border-amber-600/60 dark:bg-amber-950/45 dark:text-amber-200 dark:hover:bg-amber-950/75'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <Bell
              className={`h-3.5 w-3.5 shrink-0 ${
                pendingNotificationsCount > 0 ? 'text-amber-500 dark:text-amber-400' : ''
              }`}
              aria-hidden="true"
            />
            <span>Lembretes</span>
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
            className={`inline-flex items-center gap-2 rounded-xl border px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              overdueCount > 0
                ? 'border-sky-300 bg-sky-50 text-sky-800 hover:bg-sky-100 dark:border-sky-700/70 dark:bg-sky-950/45 dark:text-sky-300 dark:hover:bg-sky-950/75'
                : 'border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            <CalendarSync
              className={`h-3.5 w-3.5 shrink-0 ${
                overdueCount > 0 ? 'text-sky-600 dark:text-sky-400' : 'text-slate-500'
              }`}
              aria-hidden="true"
            />
            <span>Recalcular atrasos</span>
            {overdueCount > 0 && (
              <span className="font-mono-tabular text-xs font-semibold">{overdueCount}</span>
            )}
          </button>

          {canUndoRecalculation && onUndoRecalculation && (
            <button
              type="button"
              onClick={onUndoRecalculation}
              title="Voltar o cronograma para antes do último recálculo"
              className="inline-flex items-center gap-1.5 rounded-xl border border-amber-300 bg-amber-50 px-3 py-1.5 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/45 dark:text-amber-300 dark:hover:bg-amber-950/75 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span>Desfazer recálculo</span>
            </button>
          )}
        </div>

        <button
          type="button"
          onClick={onToggleTheme}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
        >
          {theme === 'dark' ? (
            <Sun className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
          ) : (
            <Moon className="h-3.5 w-3.5 text-slate-500" aria-hidden="true" />
          )}
          <span>{theme === 'dark' ? 'Modo claro' : 'Modo escuro'}</span>
        </button>
      </div>
    </section>
  );
};
