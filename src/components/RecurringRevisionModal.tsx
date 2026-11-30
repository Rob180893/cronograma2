import React, { useEffect, useState } from 'react';
import { Calendar, Check, RefreshCw, X } from 'lucide-react';
import { RecurrenceDays, StudyCard, SUBJECT_META } from '../types/schedule';
import { addDaysIso, formatDateFull } from '../utils/dateUtils';

interface RecurringRevisionModalProps {
  card: StudyCard | null;
  todayIso: string;
  onClose: () => void;
  onConfirmRecurrence: (card: StudyCard, days: RecurrenceDays, nextDate: string) => void;
}

const RECURRENCE_OPTIONS: { days: RecurrenceDays; label: string; helper: string }[] = [
  { days: 30, label: 'A cada 30 dias', helper: 'Manutenção mensal' },
  { days: 45, label: 'A cada 45 dias', helper: 'Ciclo intermediário' },
  { days: 60, label: 'A cada 60 dias', helper: 'Manutenção bimestral' },
];

export const RecurringRevisionModal: React.FC<RecurringRevisionModalProps> = ({
  card,
  todayIso,
  onClose,
  onConfirmRecurrence,
}) => {
  const [selectedDays, setSelectedDays] = useState<RecurrenceDays>(30);
  const [nextDate, setNextDate] = useState('');

  useEffect(() => {
    if (!card) return;
    const initialDays: RecurrenceDays = card.recurrenceDays || 30;
    const baseDate = card.date >= todayIso ? card.date : todayIso;
    setSelectedDays(initialDays);
    setNextDate(addDaysIso(baseDate, initialDays));
  }, [card, todayIso]);

  if (!card) return null;

  const baseDate = card.date >= todayIso ? card.date : todayIso;
  const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
  const displaySubjectLabel = card.subjectLabel?.trim() || meta.label;

  const handleSelectInterval = (days: RecurrenceDays) => {
    setSelectedDays(days);
    setNextDate(addDaysIso(baseDate, days));
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const resolvedDate = nextDate || addDaysIso(baseDate, selectedDays);
    onConfirmRecurrence(card, selectedDays, resolvedDate);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recurring-revision-title"
      className="fixed inset-0 z-[65] flex items-center justify-center bg-slate-950/60 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <RefreshCw className="h-4 w-4 text-sky-600 dark:text-sky-400" />
            <h2
              id="recurring-revision-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Revisão Recorrente
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex min-h-0 flex-1 flex-col">
          <div className="flex-1 overflow-y-auto space-y-4 p-4 sm:p-5">
            <div className="rounded-lg border border-emerald-200/80 bg-emerald-50/70 px-3.5 py-2.5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
              <div className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                <span className={`font-semibold ${meta.textClass}`}>{displaySubjectLabel}</span>
                <span className="mx-1.5">·</span>
                <span>{card.kindLabel} concluída</span>
              </div>
              {card.title && (
                <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100 break-normal">
                  {card.title}
                </p>
              )}
            </div>

            <div className="space-y-1">
              <p className="text-sm font-semibold text-slate-900 dark:text-white">
                Deseja deixar este conteúdo em revisão recorrente?
              </p>
              <p className="text-xs leading-relaxed text-slate-500 dark:text-slate-400">
                Escolha o intervalo abaixo para criarmos automaticamente a próxima revisão deste
                assunto no seu cronograma.
              </p>
            </div>

            <div className="space-y-2">
              {RECURRENCE_OPTIONS.map((opt) => {
                const isSelected = selectedDays === opt.days;
                const previewDate = addDaysIso(baseDate, opt.days);
                return (
                  <button
                    key={opt.days}
                    type="button"
                    onClick={() => handleSelectInterval(opt.days)}
                    className={`flex w-full items-center justify-between gap-3 rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                      isSelected
                        ? 'border-sky-500 bg-sky-50/80 ring-1 ring-sky-500/30 dark:border-sky-500 dark:bg-sky-950/40'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800'
                    }`}
                  >
                    <div className="flex items-center gap-2.5">
                      <span
                        className={`flex h-4 w-4 shrink-0 items-center justify-center rounded-full border ${
                          isSelected
                            ? 'border-sky-600 bg-sky-600 text-white dark:border-sky-500 dark:bg-sky-500'
                            : 'border-slate-300 bg-white dark:border-slate-600 dark:bg-slate-800'
                        }`}
                      >
                        {isSelected && <Check className="h-2.5 w-2.5" strokeWidth={3} />}
                      </span>
                      <div>
                        <div className="text-xs font-semibold text-slate-900 dark:text-white">
                          {opt.label}
                        </div>
                        <div className="text-[11px] text-slate-500 dark:text-slate-400">
                          {opt.helper}
                        </div>
                      </div>
                    </div>
                    <span className="font-mono-tabular text-xs font-semibold text-sky-700 dark:text-sky-300">
                      {formatDateFull(previewDate)}
                    </span>
                  </button>
                );
              })}
            </div>

            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <label
                htmlFor="recurring-next-date"
                className="mb-1.5 flex items-center gap-1.5 text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                <Calendar className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" />
                <span>Data da próxima revisão</span>
              </label>
              <input
                id="recurring-next-date"
                type="date"
                value={nextDate}
                onChange={(e) => setNextDate(e.target.value)}
                required
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Não, encerrar ciclo
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 dark:bg-sky-500 dark:hover:bg-sky-600 cursor-pointer"
            >
              <RefreshCw className="h-3.5 w-3.5" />
              <span>Deixar recorrente ({selectedDays}d)</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
