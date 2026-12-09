import React from 'react';
import { AlertTriangle, Play, Timer, X } from 'lucide-react';
import { StudyCard, SUBJECT_META } from '../types/schedule';
import { formatDateShort, formatDuration } from '../utils/dateUtils';

interface TimerSwitchConfirmModalProps {
  isOpen: boolean;
  currentCard: StudyCard | null;
  nextCard: StudyCard | null;
  elapsedSeconds: number;
  timerRunning: boolean;
  onCancel: () => void;
  onResumeCurrent: () => void;
  onConfirmSwitch: () => void;
}

function describeCard(card: StudyCard) {
  const baseMeta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
  const subject = card.subjectLabel?.trim() || baseMeta.label;
  const title = card.title?.trim() || card.kindLabel;
  return {
    subject,
    kind: card.kindLabel,
    title,
    dateLabel: formatDateShort(card.date),
    textClass: baseMeta.textClass,
  };
}

export const TimerSwitchConfirmModal: React.FC<TimerSwitchConfirmModalProps> = ({
  isOpen,
  currentCard,
  nextCard,
  elapsedSeconds,
  timerRunning,
  onCancel,
  onResumeCurrent,
  onConfirmSwitch,
}) => {
  if (!isOpen || !nextCard) return null;

  const currentInfo = currentCard ? describeCard(currentCard) : null;
  const nextInfo = describeCard(nextCard);

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="timer-switch-title"
      className="fixed inset-0 z-[70] flex items-center justify-center bg-slate-950/60 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <AlertTriangle className="h-4 w-4 text-amber-500" aria-hidden="true" />
            <h2
              id="timer-switch-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Cronômetro em andamento
            </h2>
          </div>
          <button
            type="button"
            onClick={onCancel}
            aria-label="Fechar janela"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 p-4 sm:p-5">
          <p className="text-xs leading-relaxed text-slate-600 dark:text-slate-300">
            Já existe um cronômetro em andamento. Deseja encerrar o cronômetro atual para iniciar
            este outro card?
          </p>

          {/* Current ongoing card */}
          <div className="rounded-xl border border-amber-200 bg-amber-50/75 p-3.5 dark:border-amber-800/70 dark:bg-amber-950/30">
            <div className="flex items-center justify-between gap-2 text-[11px]">
              <span className="font-semibold text-amber-800 dark:text-amber-300">
                Em andamento ({timerRunning ? 'rodando' : 'pausado'})
              </span>
              <span className="inline-flex items-center gap-1 font-mono-tabular font-semibold text-amber-800 dark:text-amber-200">
                <Timer className="h-3 w-3" aria-hidden="true" />
                {formatDuration(elapsedSeconds)}
              </span>
            </div>

            {currentInfo ? (
              <div className="mt-1.5">
                <div className="text-[11px] text-slate-600 dark:text-slate-300">
                  <span className={`font-semibold ${currentInfo.textClass}`}>
                    {currentInfo.subject}
                  </span>
                  <span className="mx-1.5">·</span>
                  <span>{currentInfo.kind}</span>
                  <span className="mx-1.5">·</span>
                  <span className="font-mono-tabular">{currentInfo.dateLabel}</span>
                </div>
                <p className="mt-0.5 text-sm font-semibold text-slate-900 dark:text-white break-normal">
                  {currentInfo.title}
                </p>
              </div>
            ) : (
              <p className="mt-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                Sessão avulsa (sem cartão vinculado)
              </p>
            )}
          </div>

          {/* Next card */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-800/50">
            <div className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              Novo card a iniciar (Tempo livre)
            </div>
            <div className="mt-1 text-[11px] text-slate-600 dark:text-slate-300">
              <span className={`font-semibold ${nextInfo.textClass}`}>{nextInfo.subject}</span>
              <span className="mx-1.5">·</span>
              <span>{nextInfo.kind}</span>
              <span className="mx-1.5">·</span>
              <span className="font-mono-tabular">{nextInfo.dateLabel}</span>
            </div>
            <p className="mt-0.5 text-sm font-medium text-slate-900 dark:text-slate-100 break-normal">
              {nextInfo.title}
            </p>
          </div>
        </div>

        <div className="flex shrink-0 items-center justify-end gap-2 border-t border-slate-200 bg-slate-50/70 px-4 py-3 sm:px-5 dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onResumeCurrent}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap cursor-pointer"
          >
            <Play className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Continuar atual</span>
          </button>
          <button
            type="button"
            onClick={onConfirmSwitch}
            className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 whitespace-nowrap cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" aria-hidden="true" />
            <span>{elapsedSeconds > 0 ? 'Salvar atual e iniciar novo' : 'Encerrar e iniciar novo'}</span>
          </button>
        </div>
      </div>
    </div>
  );
};
