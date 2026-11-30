import React, { useEffect, useState } from 'react';
import { Check, Clock, X } from 'lucide-react';
import { StudyCard, SUBJECT_META } from '../types/schedule';
import { formatHoursMinutes } from '../utils/dateUtils';

interface CompleteTaskModalProps {
  card: StudyCard | null;
  onClose: () => void;
  onConfirmComplete: (
    cardId: string,
    updates: {
      videoDone: boolean;
      pdfDone: boolean;
      questionsDone: boolean;
      questionsTotal: number;
      questionsCorrect: number;
      trackedSeconds: number;
    }
  ) => void;
}

const QUICK_MINUTE_OPTIONS = [15, 30, 45, 60];

export const CompleteTaskModal: React.FC<CompleteTaskModalProps> = ({
  card,
  onClose,
  onConfirmComplete,
}) => {
  const [videoDone, setVideoDone] = useState(false);
  const [pdfDone, setPdfDone] = useState(false);
  const [questionsDone, setQuestionsDone] = useState(false);
  const [questionsTotal, setQuestionsTotal] = useState(0);
  const [questionsCorrect, setQuestionsCorrect] = useState(0);
  const [hoursInput, setHoursInput] = useState('');
  const [minutesInput, setMinutesInput] = useState('');

  useEffect(() => {
    if (!card) return;
    setVideoDone(Boolean(card.videoDone));
    setPdfDone(Boolean(card.pdfDone));
    setQuestionsDone(Boolean(card.questionsDone));
    setQuestionsTotal(card.questionsTotal ?? 0);
    setQuestionsCorrect(card.questionsCorrect ?? 0);

    const totalMins = Math.round((card.trackedSeconds || 0) / 60);
    if (totalMins > 0) {
      const hrs = Math.floor(totalMins / 60);
      const mins = totalMins % 60;
      setHoursInput(hrs > 0 ? String(hrs) : '');
      setMinutesInput(mins > 0 ? String(mins) : '');
    } else {
      setHoursInput('');
      setMinutesInput('');
    }
  }, [card]);

  if (!card) return null;

  const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
  const displaySubjectLabel = card.subjectLabel?.trim() || meta.label;

  const safeQTotal = Math.max(
    0,
    Math.floor(Number.isFinite(questionsTotal) ? questionsTotal : 0)
  );
  const safeQCorrect = Math.min(
    safeQTotal,
    Math.max(0, Math.floor(Number.isFinite(questionsCorrect) ? questionsCorrect : 0))
  );
  const qAccuracyPct =
    safeQTotal > 0 ? Math.round((safeQCorrect / safeQTotal) * 100) : null;

  const getEnteredTotalMinutes = () => {
    const h = Math.max(0, Math.min(24, parseInt(hoursInput || '0', 10) || 0));
    const m = Math.max(0, Math.min(960, parseInt(minutesInput || '0', 10) || 0));
    return Math.min(1440, h * 60 + m);
  };

  const enteredTotalMinutes = getEnteredTotalMinutes();

  const handleAddQuickMinutes = (minsToAdd: number) => {
    const nextTotal = Math.min(1440, enteredTotalMinutes + minsToAdd);
    const hrs = Math.floor(nextTotal / 60);
    const mins = nextTotal % 60;
    setHoursInput(hrs > 0 ? String(hrs) : '');
    setMinutesInput(mins > 0 ? String(mins) : '');
  };

  const handleClearTime = () => {
    setHoursInput('');
    setMinutesInput('');
  };

  const handleSanitizeNumeric = (raw: string, maxVal: number) => {
    const digitsOnly = raw.replace(/\D/g, '');
    if (!digitsOnly) return '';
    const num = Math.min(maxVal, parseInt(digitsOnly, 10) || 0);
    return String(num);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const safeMins = getEnteredTotalMinutes();
    const prevRoundedMins = Math.round((card.trackedSeconds || 0) / 60);
    const nextTrackedSeconds =
      safeMins === prevRoundedMins ? card.trackedSeconds : safeMins * 60;

    onConfirmComplete(card.id, {
      videoDone,
      pdfDone,
      questionsDone,
      questionsTotal: safeQTotal,
      questionsCorrect: safeQCorrect,
      trackedSeconds: nextTrackedSeconds,
    });
  };

  const hasAnyMaterial = Boolean(card.hasVideo || card.hasPdf || card.hasQuestions);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="complete-task-modal-title"
      className="fixed inset-0 z-[60] flex items-center justify-center bg-slate-950/50 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <h2
            id="complete-task-modal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            Concluir atividade
          </h2>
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
          <div className="flex-1 overflow-y-auto space-y-3.5 p-4 sm:p-5">
            {/* Task summary */}
            <div className="rounded-lg border border-slate-100 bg-slate-50/80 px-3.5 py-2.5 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <span className={`font-semibold ${meta.textClass}`}>{displaySubjectLabel}</span>
                <span className="mx-1.5">·</span>
                <span>{card.kindLabel}</span>
              </div>
              {card.title && (
                <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100 break-normal">
                  {card.title}
                </p>
              )}
            </div>

            {/* Optional Study Time for Analytics */}
            <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="mb-2 flex items-center justify-between gap-2">
                <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-slate-800 dark:text-slate-200">
                  <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                  <span>Tempo gasto na tarefa (opcional)</span>
                </span>
                {enteredTotalMinutes > 0 && (
                  <span className="font-mono-tabular text-xs font-semibold text-amber-700 dark:text-amber-400">
                    {formatHoursMinutes(enteredTotalMinutes * 60)}
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="complete-studied-hours"
                    className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Horas
                  </label>
                  <input
                    id="complete-studied-hours"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={hoursInput}
                    onChange={(e) => setHoursInput(handleSanitizeNumeric(e.target.value, 24))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
                  />
                </div>

                <div>
                  <label
                    htmlFor="complete-studied-minutes"
                    className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Minutos
                  </label>
                  <input
                    id="complete-studied-minutes"
                    type="text"
                    inputMode="numeric"
                    placeholder="0"
                    value={minutesInput}
                    onChange={(e) => setMinutesInput(handleSanitizeNumeric(e.target.value, 59))}
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
                  />
                </div>
              </div>

              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {QUICK_MINUTE_OPTIONS.map((mins) => (
                  <button
                    key={mins}
                    type="button"
                    onClick={() => handleAddQuickMinutes(mins)}
                    className="rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer tabular-nums"
                  >
                    {mins === 60 ? '+1h' : `+${mins}m`}
                  </button>
                ))}
                {enteredTotalMinutes > 0 && (
                  <button
                    type="button"
                    onClick={handleClearTime}
                    className="ml-auto rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
                  >
                    Zerar
                  </button>
                )}
              </div>

              <p className="mt-2 text-[11px] text-slate-500 dark:text-slate-400">
                Se preenchido, o tempo é somado automaticamente na aba <strong>Desempenho</strong>.
              </p>
            </div>

            {/* Optional Materials Checkboxes */}
            {hasAnyMaterial && (
              <div>
                <span className="mb-2 block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Marcar materiais concluídos (opcional)
                </span>
                <div className="flex flex-wrap items-center gap-4">
                  {card.hasVideo && (
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={videoDone}
                        onChange={(e) => setVideoDone(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 cursor-pointer"
                      />
                      <span>Vídeo</span>
                    </label>
                  )}
                  {card.hasPdf && (
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={pdfDone}
                        onChange={(e) => setPdfDone(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 cursor-pointer"
                      />
                      <span>PDF</span>
                    </label>
                  )}
                  {card.hasQuestions && (
                    <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={questionsDone}
                        onChange={(e) => setQuestionsDone(e.target.checked)}
                        className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 cursor-pointer"
                      />
                      <span>Questões</span>
                    </label>
                  )}
                </div>
              </div>
            )}

            {/* Optional Questions Count */}
            {card.hasQuestions && (
              <div className="rounded-lg border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
                <div className="mb-2 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    Desempenho de questões (opcional)
                  </span>
                  {qAccuracyPct !== null && (
                    <span
                      className={`font-mono-tabular text-xs font-semibold ${
                        qAccuracyPct >= 75
                          ? 'text-emerald-700 dark:text-emerald-400'
                          : qAccuracyPct >= 50
                            ? 'text-amber-700 dark:text-amber-400'
                            : 'text-rose-700 dark:text-rose-400'
                      }`}
                    >
                      {qAccuracyPct}%
                    </span>
                  )}
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label
                      htmlFor="complete-q-total"
                      className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                      Questões resolvidas
                    </label>
                    <input
                      id="complete-q-total"
                      type="number"
                      min={0}
                      max={500}
                      value={questionsTotal}
                      onChange={(e) => {
                        const nextTotal = Math.max(0, Number(e.target.value) || 0);
                        setQuestionsTotal(nextTotal);
                        if (questionsCorrect > nextTotal) {
                          setQuestionsCorrect(nextTotal);
                        }
                      }}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="complete-q-correct"
                      className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                    >
                      Acertos
                    </label>
                    <input
                      id="complete-q-correct"
                      type="number"
                      min={0}
                      max={safeQTotal}
                      value={questionsCorrect}
                      onChange={(e) => {
                        const val = Math.max(0, Number(e.target.value) || 0);
                        setQuestionsCorrect(safeQTotal > 0 ? Math.min(safeQTotal, val) : val);
                      }}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
                    />
                  </div>
                </div>
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-medium text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 cursor-pointer"
            >
              <Check className="h-4 w-4" />
              <span>Concluir tarefa</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
