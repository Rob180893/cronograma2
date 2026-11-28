import React, { useState } from 'react';
import {
  ArrowRightLeft,
  CalendarCheck,
  Check,
  GripVertical,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import { StudyCard, SUBJECT_META } from '../types/schedule';
import { DAY_NAMES_SHORT_PT, formatDateShort, formatHoursMinutes } from '../utils/dateUtils';

interface StudyCardItemProps {
  card: StudyCard;
  weekDates: string[];
  isActiveTimerCard: boolean;
  onToggleComplete: (id: string) => void;
  onToggleVideo: (id: string) => void;
  onTogglePdf: (id: string) => void;
  onToggleQuestions: (id: string) => void;
  onMoveToDate: (id: string, targetDate: string) => void;
  onEdit: (card: StudyCard) => void;
  onDelete: (id: string) => void;
  onStartTimer: (card: StudyCard) => void;
  onDragStartCard: (e: React.DragEvent, cardId: string) => void;
  onDragEndCard: () => void;
}

export const StudyCardItem: React.FC<StudyCardItemProps> = ({
  card,
  weekDates,
  isActiveTimerCard,
  onToggleComplete,
  onToggleVideo,
  onTogglePdf,
  onToggleQuestions,
  onMoveToDate,
  onEdit,
  onDelete,
  onStartTimer,
  onDragStartCard,
  onDragEndCard,
}) => {
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
  const isRevision =
    card.kind === 'rev_24h' ||
    card.kind === 'rev_7d' ||
    card.kind === 'rev_15d' ||
    card.kind === 'rev_30d' ||
    card.kind === 'rev_60d';

  const cardSurfaceClass = card.completed
    ? isRevision
      ? `${meta.watermarkClass} opacity-75`
      : 'border-slate-200/80 bg-slate-50/80 dark:border-slate-800/80 dark:bg-slate-900/50'
    : isActiveTimerCard
      ? 'border-blue-400 bg-blue-50/40 dark:border-blue-500/70 dark:bg-blue-950/30'
      : isRevision
        ? meta.watermarkClass
        : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700';

  if (card.completed) {
    return (
      <article
        draggable
        onDragStart={(e) => onDragStartCard(e, card.id)}
        onDragEnd={onDragEndCard}
        onDoubleClick={() => onEdit(card)}
        title={`${meta.shortLabel} · ${card.kindLabel}${card.title ? ` — ${card.title}` : ''}`}
        className={`group flex items-center justify-between gap-2 rounded-lg border px-2.5 py-2 opacity-60 hover:opacity-95 transition-opacity select-none ${
          isRevision
            ? meta.watermarkClass
            : 'border-slate-200/80 bg-slate-50/80 dark:border-slate-800/80 dark:bg-slate-900/50'
        }`}
      >
        <div className="flex items-center gap-1.5 min-w-0">
          <span
            className="cursor-grab text-slate-300 dark:text-slate-600 active:cursor-grabbing shrink-0"
            aria-hidden="true"
          >
            <GripVertical className="h-3 w-3" />
          </span>
          <span className={`text-[11px] font-semibold shrink-0 ${meta.textClass}`}>
            {meta.shortLabel}
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-600 shrink-0" aria-hidden="true">
            ·
          </span>
          <span className="truncate text-xs text-slate-500 line-through dark:text-slate-400">
            {card.title || card.kindLabel}
          </span>
        </div>

        <div className="flex items-center gap-1 shrink-0">
          <button
            type="button"
            onClick={() => onEdit(card)}
            title="Editar tarefa"
            aria-label="Editar tarefa"
            className="flex h-6 w-6 items-center justify-center rounded-md text-slate-400 opacity-0 group-hover:opacity-100 focus-visible:opacity-100 hover:bg-slate-200/70 hover:text-slate-700 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-opacity cursor-pointer"
          >
            <Pencil className="h-3 w-3" />
          </button>
          <button
            type="button"
            onClick={() => onToggleComplete(card.id)}
            aria-label="Marcar como pendente"
            title="Reabrir tarefa"
            className="flex h-5 w-5 items-center justify-center rounded border border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500 cursor-pointer"
          >
            <Check className="h-3 w-3" strokeWidth={2.5} />
          </button>
        </div>
      </article>
    );
  }

  return (
    <article
      draggable
      onDragStart={(e) => onDragStartCard(e, card.id)}
      onDragEnd={onDragEndCard}
      onDoubleClick={() => onEdit(card)}
      className={`group relative rounded-lg border p-3 transition-colors select-none ${cardSurfaceClass}`}
    >
      {/* Top quiet unboxed metadata row + drag handle + completion toggle */}
      <div className="flex items-start justify-between gap-2">
        <div className="flex items-start gap-1.5 min-w-0">
          <span
            className="mt-0.5 cursor-grab text-slate-300 hover:text-slate-500 dark:text-slate-600 dark:hover:text-slate-400 active:cursor-grabbing shrink-0"
            title="Arraste para mover para outro dia"
            aria-hidden="true"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>

          <div className="min-w-0 text-[11px] leading-snug">
            <span className={`font-semibold ${meta.textClass}`}>{meta.shortLabel}</span>
            <span className="mx-1 text-slate-400 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span
              className={
                isRevision
                  ? 'font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100'
                  : 'font-medium text-slate-600 dark:text-slate-400'
              }
            >
              {card.kindLabel}
            </span>
          </div>
        </div>

        <button
          type="button"
          onClick={() => onToggleComplete(card.id)}
          aria-label={card.completed ? 'Marcar como pendente' : 'Marcar como concluído'}
          className={`flex h-6 w-6 shrink-0 items-center justify-center rounded-md border transition-colors cursor-pointer ${
            card.completed
              ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
              : 'border-slate-300 bg-white text-transparent hover:border-slate-400 dark:border-slate-600 dark:bg-slate-800 dark:hover:border-slate-500'
          }`}
        >
          <Check className="h-3.5 w-3.5" strokeWidth={2.5} />
        </button>
      </div>

      {/* Main Topic Title */}
      {card.title && (
        <h4
          className={`mt-1.5 text-[13px] font-medium leading-snug break-words ${
            card.completed
              ? 'text-slate-400 line-through dark:text-slate-500'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {card.title}
        </h4>
      )}

      {/* PDF / Video study reference text */}
      {(card.materialPdf || card.materialVideo) && (
        <div className="mt-1.5 space-y-0.5 text-[11px] leading-relaxed text-slate-500 dark:text-slate-400">
          {card.materialPdf && <p>PDF: {card.materialPdf}</p>}
          {card.materialVideo && <p>Vídeo: {card.materialVideo}</p>}
        </div>
      )}

      {card.notes && (
        <p className="mt-1.5 text-[11px] italic text-slate-500 dark:text-slate-400">
          {card.notes}
        </p>
      )}

      {/* Material & Questions Checkboxes (Vídeo / PDF / Questões) */}
      {(card.hasVideo || card.hasPdf || card.hasQuestions) && (
        <div className="mt-2.5 flex flex-wrap items-center gap-3 border-t border-slate-100 pt-2 dark:border-slate-800">
          {card.hasVideo && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={card.videoDone}
                onChange={() => onToggleVideo(card.id)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 cursor-pointer"
              />
              <span>Vídeo</span>
            </label>
          )}
          {card.hasPdf && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={card.pdfDone}
                onChange={() => onTogglePdf(card.id)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 cursor-pointer"
              />
              <span>PDF</span>
            </label>
          )}
          {card.hasQuestions && (
            <label className="inline-flex items-center gap-1.5 text-[11px] font-medium text-slate-600 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={Boolean(card.questionsDone)}
                onChange={() => onToggleQuestions(card.id)}
                className="h-3.5 w-3.5 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800 cursor-pointer"
              />
              <span>
                Questões
                {(card.questionsTotal || 0) > 0 && (
                  <span className="ml-1 font-mono-tabular text-slate-500 dark:text-slate-400">
                    ({card.questionsCorrect || 0}/{card.questionsTotal} ·{' '}
                    {Math.round(
                      ((card.questionsCorrect || 0) / (card.questionsTotal || 1)) * 100
                    )}
                    %)
                  </span>
                )}
              </span>
            </label>
          )}
        </div>
      )}

      {/* Footer Actions & Metadata */}
      <div className="mt-2 flex items-center justify-between gap-2 pt-1">
        <div className="flex items-center gap-2 text-[11px] text-slate-500 dark:text-slate-400 font-mono-tabular">
          {card.trackedSeconds > 0 && (
            <span>{formatHoursMinutes(card.trackedSeconds)}</span>
          )}
          {card.googleEventId && (
            <span
              className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400"
              title="Sincronizado com Google Calendar"
            >
              <CalendarCheck className="h-3 w-3" />
            </span>
          )}
        </div>

        <div className="flex items-center gap-0.5 opacity-85 sm:opacity-65 sm:group-hover:opacity-100 sm:group-focus-within:opacity-100 transition-opacity">
          <button
            type="button"
            onClick={() => onStartTimer(card)}
            title="Iniciar cronômetro neste cartão"
            aria-label="Iniciar cronômetro neste cartão"
            className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-950/70 dark:hover:text-emerald-300 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={() => setShowMoveMenu((prev) => !prev)}
            title="Mover para outro dia"
            aria-label="Mover para outro dia"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <ArrowRightLeft className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onEdit(card)}
            title="Editar tarefa"
            aria-label="Editar tarefa"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <Pencil className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={() => onDelete(card.id)}
            title="Excluir tarefa"
            aria-label="Excluir tarefa"
            className="flex h-7 w-7 items-center justify-center rounded-md text-slate-500 hover:bg-rose-50 hover:text-rose-600 dark:text-slate-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
          >
            <Trash2 className="h-3.5 w-3.5" />
          </button>
        </div>
      </div>

      {/* Quick Move Day Menu (ideal for mobile touch & instant day shifting) */}
      {showMoveMenu && (
        <div className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800">
          <div className="mb-1.5 flex items-center justify-between text-[11px] font-medium text-slate-600 dark:text-slate-300">
            <span>Mover para dia da semana:</span>
            <button
              type="button"
              onClick={() => setShowMoveMenu(false)}
              className="text-slate-400 hover:text-slate-600 dark:hover:text-slate-200 cursor-pointer"
            >
              Fechar
            </button>
          </div>
          <div className="grid grid-cols-4 gap-1">
            {weekDates.map((d, idx) => {
              const isCurrent = d === card.date;
              return (
                <button
                  key={d}
                  type="button"
                  disabled={isCurrent}
                  onClick={() => {
                    onMoveToDate(card.id, d);
                    setShowMoveMenu(false);
                  }}
                  className={`rounded px-1.5 py-1 text-[11px] font-medium transition-colors cursor-pointer ${
                    isCurrent
                      ? 'bg-blue-600 text-white cursor-default'
                      : 'bg-white text-slate-700 hover:bg-slate-200 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700'
                  }`}
                >
                  {DAY_NAMES_SHORT_PT[idx]} {formatDateShort(d)}
                </button>
              );
            })}
          </div>
        </div>
      )}
    </article>
  );
};
