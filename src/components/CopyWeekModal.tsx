import React, { useEffect, useMemo, useState } from 'react';
import { AlertCircle, CalendarRange, Check, Copy, Plus, RotateCcw, X } from 'lucide-react';
import { StudyCard } from '../types/schedule';
import {
  addDaysIso,
  formatDateFull,
  formatDateShort,
  getWeekDates,
  WeekInfo,
} from '../utils/dateUtils';

interface CopyWeekModalProps {
  isOpen: boolean;
  sourceWeek?: WeekInfo;
  sourceCards: StudyCard[];
  weeks: WeekInfo[];
  allCards: StudyCard[];
  onClose: () => void;
  onConfirmCopy: (payload: {
    targetMondays: string[];
    replaceExisting: boolean;
    resetProgress: boolean;
  }) => void;
}

export const CopyWeekModal: React.FC<CopyWeekModalProps> = ({
  isOpen,
  sourceWeek,
  sourceCards,
  weeks,
  allCards,
  onClose,
  onConfirmCopy,
}) => {
  const [selectedMondays, setSelectedMondays] = useState<Set<string>>(new Set());
  const [replaceExisting, setReplaceExisting] = useState(false);
  const [resetProgress, setResetProgress] = useState(true);
  const [extraWeeksCount, setExtraWeeksCount] = useState(0);

  useEffect(() => {
    if (isOpen) {
      setSelectedMondays(new Set());
      setReplaceExisting(false);
      setResetProgress(true);
      setExtraWeeksCount(0);
    }
  }, [isOpen, sourceWeek?.monday]);

  const extendedWeeks = useMemo(() => {
    if (weeks.length === 0) return [];
    const list = [...weeks];
    let last = list[list.length - 1];
    for (let i = 0; i < extraWeeksCount; i++) {
      const nextMonday = addDaysIso(last.monday, 7);
      const dates = getWeekDates(nextMonday);
      const sunday = dates[6];
      const nextNum = last.weekNumber + 1;
      const added: WeekInfo = {
        weekNumber: nextNum,
        monday: nextMonday,
        sunday,
        dates,
        label: `Semana ${String(nextNum).padStart(2, '0')} · ${formatDateShort(nextMonday)} a ${formatDateFull(sunday)}`,
      };
      list.push(added);
      last = added;
    }
    return list;
  }, [weeks, extraWeeksCount]);

  const targetWeeks = useMemo(() => {
    if (!sourceWeek) return extendedWeeks;
    return extendedWeeks.filter((w) => w.monday !== sourceWeek.monday);
  }, [extendedWeeks, sourceWeek]);

  const countByWeekMonday = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const w of extendedWeeks) {
      const dateSet = new Set(w.dates);
      counts[w.monday] = allCards.filter((c) => dateSet.has(c.date)).length;
    }
    return counts;
  }, [extendedWeeks, allCards]);

  if (!isOpen || !sourceWeek) return null;

  const followingWeeks = targetWeeks.filter((w) => w.monday > sourceWeek.monday);

  const toggleWeek = (monday: string) => {
    setSelectedMondays((prev) => {
      const next = new Set(prev);
      if (next.has(monday)) {
        next.delete(monday);
      } else {
        next.add(monday);
      }
      return next;
    });
  };

  const selectNextWeeks = (count: number) => {
    if (followingWeeks.length < count) {
      setExtraWeeksCount((prev) => prev + (count - followingWeeks.length));
    }
    const next = new Set<string>();
    let cursor = addDaysIso(sourceWeek.monday, 7);
    for (let i = 0; i < count; i++) {
      next.add(cursor);
      cursor = addDaysIso(cursor, 7);
    }
    setSelectedMondays(next);
  };

  const selectAllFollowing = () => {
    setSelectedMondays(new Set(followingWeeks.map((w) => w.monday)));
  };

  const handleConfirm = () => {
    if (selectedMondays.size === 0 || sourceCards.length === 0) return;
    onConfirmCopy({
      targetMondays: Array.from(selectedMondays).sort(),
      replaceExisting,
      resetProgress,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="copy-week-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 p-2 sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <Copy className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
            <h2
              id="copy-week-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white truncate"
            >
              Copiar semana para outras semanas
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de cópia de semana"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Source Week Summary */}
          <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-3.5 dark:border-blue-900/70 dark:bg-blue-950/30">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="flex items-center gap-2 text-xs font-medium text-blue-900 dark:text-blue-200">
                <CalendarRange className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                <span>Semana de origem:</span>
              </div>
              <span className="rounded bg-white px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:bg-slate-800 dark:text-blue-300">
                {sourceCards.length}{' '}
                {sourceCards.length === 1 ? 'atividade' : 'atividades'}
              </span>
            </div>
            <p className="mt-1 text-sm font-semibold text-slate-900 dark:text-white">
              {sourceWeek.label}
            </p>
            <p className="mt-0.5 text-[11px] text-slate-600 dark:text-slate-400">
              Cada cartão será copiado mantendo o mesmo dia da semana (segunda a domingo) e a ordem do dia.
            </p>
          </div>

          {sourceCards.length === 0 ? (
            <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50 p-3.5 text-xs text-amber-800 dark:border-amber-900 dark:bg-amber-950/40 dark:text-amber-200">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
              <span>
                Esta semana ainda não possui atividades para copiar. Adicione ou importe tarefas nela primeiro.
              </span>
            </div>
          ) : (
            <>
              {/* Quick Shortcuts */}
              <div className="space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Selecione as semanas de destino ({selectedMondays.size} selecionada
                    {selectedMondays.size === 1 ? '' : 's'}):
                  </span>
                  <button
                    type="button"
                    onClick={() => setExtraWeeksCount((n) => n + 4)}
                    className="inline-flex items-center gap-1 text-[11px] font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                  >
                    <Plus className="h-3 w-3" />
                    <span>Gerar +4 semanas futuras</span>
                  </button>
                </div>

                <div className="flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => selectNextWeeks(1)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Próxima semana
                  </button>
                  <button
                    type="button"
                    onClick={() => selectNextWeeks(3)}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Próximas 3 semanas
                  </button>
                  <button
                    type="button"
                    onClick={selectAllFollowing}
                    disabled={followingWeeks.length === 0}
                    className="rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-45 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    Todas as seguintes
                  </button>
                  {selectedMondays.size > 0 && (
                    <button
                      type="button"
                      onClick={() => setSelectedMondays(new Set())}
                      className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-400 cursor-pointer"
                    >
                      Limpar seleção
                    </button>
                  )}
                </div>

                {/* Target Weeks List */}
                <div className="max-h-56 overflow-y-auto divide-y divide-slate-100 rounded-xl border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                  {targetWeeks.map((w) => {
                    const checked = selectedMondays.has(w.monday);
                    const existingCount = countByWeekMonday[w.monday] || 0;
                    const isPast = w.monday < sourceWeek.monday;
                    return (
                      <label
                        key={w.monday}
                        className={`flex items-center justify-between gap-3 px-3 py-2.5 text-xs transition-colors cursor-pointer ${
                          checked
                            ? 'bg-blue-50/70 dark:bg-blue-950/30'
                            : 'bg-white hover:bg-slate-50 dark:bg-slate-900 dark:hover:bg-slate-800/70'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <input
                            type="checkbox"
                            checked={checked}
                            onChange={() => toggleWeek(w.monday)}
                            className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                          />
                          <span className="font-medium text-slate-800 dark:text-slate-100 truncate">
                            {w.label}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 shrink-0">
                          {isPast && (
                            <span className="rounded bg-slate-100 px-1.5 py-0.5 text-[10px] text-slate-500 dark:bg-slate-800 dark:text-slate-400">
                              Anterior
                            </span>
                          )}
                          <span
                            className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                              existingCount === 0
                                ? 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/40 dark:text-emerald-400'
                                : 'bg-slate-100 text-slate-600 dark:bg-slate-800 dark:text-slate-300'
                            }`}
                          >
                            {existingCount === 0
                              ? 'Vazia'
                              : `${existingCount} tarefa${existingCount === 1 ? '' : 's'}`}
                          </span>
                        </div>
                      </label>
                    );
                  })}
                </div>
              </div>

              {/* Copy Behavior Options */}
              <div className="space-y-3 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <div className="space-y-1.5">
                  <span className="block text-xs font-medium text-slate-800 dark:text-slate-200">
                    Ao copiar para uma semana que já tem tarefas:
                  </span>
                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    <label
                      className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                        !replaceExisting
                          ? 'border-blue-500 bg-white dark:border-blue-500 dark:bg-slate-900'
                          : 'border-slate-200 bg-white/60 dark:border-slate-700 dark:bg-slate-900/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="copy-mode"
                        checked={!replaceExisting}
                        onChange={() => setReplaceExisting(false)}
                        className="mt-0.5 text-blue-600 cursor-pointer"
                      />
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          Adicionar às existentes
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Mantém o que já está na semana.
                        </div>
                      </div>
                    </label>

                    <label
                      className={`flex items-start gap-2 rounded-lg border p-2.5 text-xs cursor-pointer transition-colors ${
                        replaceExisting
                          ? 'border-rose-500 bg-white dark:border-rose-500 dark:bg-slate-900'
                          : 'border-slate-200 bg-white/60 dark:border-slate-700 dark:bg-slate-900/50'
                      }`}
                    >
                      <input
                        type="radio"
                        name="copy-mode"
                        checked={replaceExisting}
                        onChange={() => setReplaceExisting(true)}
                        className="mt-0.5 text-rose-600 cursor-pointer"
                      />
                      <div>
                        <div className="font-semibold text-slate-800 dark:text-slate-100">
                          Substituir semana
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          Apaga tarefas antigas das semanas escolhidas.
                        </div>
                      </div>
                    </label>
                  </div>
                </div>

                <label className="flex items-start gap-2.5 border-t border-slate-200 pt-2.5 text-xs text-slate-700 dark:border-slate-700 dark:text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={resetProgress}
                    onChange={(e) => setResetProgress(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                  />
                  <span className="flex items-center gap-1.5">
                    <RotateCcw className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                    <span>
                      Iniciar semanas copiadas zeradas (desmarcar concluídas, vídeo, PDF, questões e tempo)
                    </span>
                  </span>
                </label>
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
          >
            Cancelar
          </button>
          <button
            type="button"
            disabled={selectedMondays.size === 0 || sourceCards.length === 0}
            onClick={handleConfirm}
            className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer disabled:cursor-not-allowed"
          >
            <Check className="h-4 w-4" />
            <span>
              Copiar para {selectedMondays.size || 0}{' '}
              {selectedMondays.size === 1 ? 'semana' : 'semanas'}
            </span>
          </button>
        </div>
      </div>
    </div>
  );
};
