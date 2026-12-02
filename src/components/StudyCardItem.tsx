import React, { useState } from 'react';
import {
  ArrowDown,
  ArrowRightLeft,
  ArrowUp,
  CalendarCheck,
  Check,
  GripVertical,
  Pencil,
  Play,
  Trash2,
} from 'lucide-react';
import {
  CustomDiscipline,
  DISCIPLINE_COLOR_META,
  StudyCard,
  SUBJECT_META,
} from '../types/schedule';
import { DAY_NAMES_SHORT_PT, formatDateShort, formatHoursMinutes } from '../utils/dateUtils';
import { parseMaterialReferences } from '../utils/materialFormat';

interface StudyCardItemProps {
  card: StudyCard;
  customDisciplines?: CustomDiscipline[];
  weekDates: string[];
  isActiveTimerCard: boolean;
  isBeingDragged?: boolean;
  canMoveUp?: boolean;
  canMoveDown?: boolean;
  onToggleComplete: (id: string) => void;
  onToggleVideo: (id: string) => void;
  onTogglePdf: (id: string) => void;
  onToggleQuestions: (id: string) => void;
  onMoveToDate: (id: string, targetDate: string, targetIndex?: number) => void;
  onMoveStep?: (id: string, direction: 'up' | 'down') => void;
  onEdit: (card: StudyCard) => void;
  onDelete: (id: string) => void;
  onStartTimer: (card: StudyCard) => void;
  onPointerDragStart: (
    e: React.PointerEvent<HTMLElement>,
    card: StudyCard,
    cardElement: HTMLElement,
    viaGrip: boolean
  ) => void;
}

const INTERACTIVE_SELECTOR =
  'button, input, label, a, select, textarea, [data-no-drag="true"]';

export const StudyCardItem: React.FC<StudyCardItemProps> = ({
  card,
  customDisciplines = [],
  weekDates,
  isActiveTimerCard,
  isBeingDragged = false,
  canMoveUp = false,
  canMoveDown = false,
  onToggleComplete,
  onToggleVideo,
  onTogglePdf,
  onToggleQuestions,
  onMoveToDate,
  onMoveStep,
  onEdit,
  onDelete,
  onStartTimer,
  onPointerDragStart,
}) => {
  const [showMoveMenu, setShowMoveMenu] = useState(false);
  const baseMeta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
  const matchedCustom =
    card.subject === 'personalizada'
      ? customDisciplines.find(
          (d) =>
            d.name.trim().toLowerCase() === (card.subjectLabel || '').trim().toLowerCase()
        )
      : undefined;
  const customColorKey = card.disciplineColor || matchedCustom?.color;
  const colorMeta =
    card.subject === 'personalizada' && customColorKey && DISCIPLINE_COLOR_META[customColorKey]
      ? DISCIPLINE_COLOR_META[customColorKey]
      : null;
  const meta = colorMeta ? { ...baseMeta, ...colorMeta } : baseMeta;
  const displaySubjectLabel = card.subjectLabel?.trim() || baseMeta.label;
  const formattedMaterials = parseMaterialReferences(card.materialPdf, card.materialVideo);
  const isRevision =
    card.kind === 'rev_24h' ||
    card.kind === 'rev_7d' ||
    card.kind === 'rev_15d' ||
    card.kind === 'rev_30d' ||
    card.kind === 'rev_60d';

  const handleCardPointerDown = (e: React.PointerEvent<HTMLElement>) => {
    const target = e.target as HTMLElement | null;
    if (!target) return;

    const gripEl = target.closest('[data-drag-handle="true"]');
    if (gripEl) {
      onPointerDragStart(e, card, e.currentTarget, true);
      return;
    }

    if (target.closest(INTERACTIVE_SELECTOR)) {
      return;
    }

    onPointerDragStart(e, card, e.currentTarget, false);
  };

  const cardSurfaceClass = card.completed
    ? 'border-emerald-200/80 bg-emerald-50/55 dark:border-emerald-900/50 dark:bg-emerald-950/20'
    : isActiveTimerCard
      ? 'border-sky-400 bg-sky-50/90 ring-2 ring-sky-400/25 dark:border-sky-500/70 dark:bg-sky-950/35'
      : isRevision
        ? meta.watermarkClass
        : meta.cardClass;

  if (card.completed) {
    return (
      <article
        data-card-id={card.id}
        data-card-date={card.date}
        data-dragging={isBeingDragged ? 'true' : undefined}
        onPointerDown={handleCardPointerDown}
        onDoubleClick={() => onEdit(card)}
        title={`${displaySubjectLabel} · ${card.kindLabel}${card.title ? ` — ${card.title}` : ''}`}
        className={`group flex items-center justify-between gap-2 rounded-xl border px-2.5 py-2 transition-all duration-150 select-none ${cardSurfaceClass} ${
          isBeingDragged
            ? 'opacity-25 scale-[0.98] ring-1 ring-dashed ring-sky-400 pointer-events-none'
            : 'opacity-80 hover:opacity-100 hover:shadow-xs'
        }`}
      >
        <div className="flex items-center gap-1 min-w-0">
          <span
            data-drag-handle="true"
            role="button"
            tabIndex={-1}
            aria-label="Arrastar cartão"
            title="Segure e arraste para mover"
            className="flex h-6 w-6 shrink-0 items-center justify-center rounded text-slate-400 hover:bg-slate-200/70 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing touch-none"
          >
            <GripVertical className="h-3.5 w-3.5" />
          </span>
          <span className={`text-[11px] font-semibold truncate max-w-[55%] ${meta.textClass}`}>
            {displaySubjectLabel}
          </span>
          <span className="text-[11px] text-slate-400 dark:text-slate-600 shrink-0" aria-hidden="true">
            ·
          </span>
          <span className="truncate text-xs text-slate-500 line-through dark:text-slate-400">
            {card.title || card.kindLabel}
          </span>
        </div>

        <div className="flex items-center gap-1.5 shrink-0">
          {card.trackedSeconds > 0 && (
            <span
              title="Tempo estudado registrado"
              className="font-mono-tabular text-[11px] font-medium text-emerald-700 dark:text-emerald-400"
            >
              {formatHoursMinutes(card.trackedSeconds)}
            </span>
          )}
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
      data-card-id={card.id}
      data-card-date={card.date}
      data-dragging={isBeingDragged ? 'true' : undefined}
      onPointerDown={handleCardPointerDown}
      onDoubleClick={() => onEdit(card)}
      className={`group relative rounded-xl border p-2.5 sm:p-3 shadow-2xs transition-all duration-150 select-none ${cardSurfaceClass} ${
        isBeingDragged
          ? 'opacity-25 scale-[0.98] ring-1 ring-dashed ring-sky-400 pointer-events-none'
          : 'hover:-translate-y-0.5 hover:shadow-sm'
      }`}
    >
      {/* Top quiet unboxed metadata row + enlarged touch drag handle + completion toggle */}
      <div className="flex items-start justify-between gap-1.5">
        <div className="flex flex-1 items-start gap-1 min-w-0">
          <span
            data-drag-handle="true"
            role="button"
            tabIndex={-1}
            aria-label="Arrastar cartão"
            title="Arraste para reordenar ou mover para outro dia"
            className="-ml-1 -mt-0.5 flex h-7 w-6 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-300 cursor-grab active:cursor-grabbing touch-none"
          >
            <GripVertical className="h-4 w-4" />
          </span>

          <div className="flex flex-1 flex-wrap items-baseline gap-x-1 min-w-0 pt-0.5 text-[11px] leading-snug break-normal">
            <span className={`font-semibold ${meta.textClass}`}>{displaySubjectLabel}</span>
            <span className="text-slate-400 dark:text-slate-600" aria-hidden="true">
              ·
            </span>
            <span
              className={`break-normal ${
                isRevision
                  ? 'font-bold uppercase tracking-wide text-slate-800 dark:text-slate-100'
                  : 'font-medium text-slate-600 dark:text-slate-400'
              }`}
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
          className={`mt-1.5 text-[13px] font-medium leading-snug break-normal whitespace-pre-line ${
            card.completed
              ? 'text-slate-400 line-through dark:text-slate-500'
              : 'text-slate-900 dark:text-slate-100'
          }`}
        >
          {card.title}
        </h4>
      )}

      {/* PDF / Video study reference text */}
      {(formattedMaterials.pdfLines.length > 0 || formattedMaterials.videoLines.length > 0) && (
        <div className="mt-1.5 space-y-1 text-[11px] leading-snug text-slate-500 dark:text-slate-400 break-normal">
          {formattedMaterials.pdfLines.map((line, idx) => (
            <p key={`pdf-${idx}`} className="flex items-start gap-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                PDF:
              </span>
              <span>{line}</span>
            </p>
          ))}
          {formattedMaterials.videoLines.map((line, idx) => (
            <p key={`vid-${idx}`} className="flex items-start gap-1">
              <span className="font-semibold text-slate-600 dark:text-slate-300 shrink-0">
                Vídeo:
              </span>
              <span>{line}</span>
            </p>
          ))}
        </div>
      )}

      {card.notes && (
        <p className="mt-1.5 text-[11px] italic break-normal whitespace-pre-line text-slate-500 dark:text-slate-400">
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
            title={
              isActiveTimerCard
                ? 'Continuar cronômetro deste cartão'
                : 'Iniciar cronômetro neste cartão'
            }
            aria-label={
              isActiveTimerCard
                ? 'Continuar cronômetro deste cartão'
                : 'Iniciar cronômetro neste cartão'
            }
            className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-50 text-emerald-700 hover:bg-emerald-100 hover:text-emerald-800 dark:bg-emerald-950/40 dark:text-emerald-400 dark:hover:bg-emerald-950/70 dark:hover:text-emerald-300 cursor-pointer"
          >
            <Play className="h-3.5 w-3.5 fill-current" />
          </button>

          <button
            type="button"
            onClick={() => setShowMoveMenu((prev) => !prev)}
            title="Mover ou reordenar cartão"
            aria-label="Mover ou reordenar cartão"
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

      {/* Quick Move Day & Order Menu */}
      {showMoveMenu && (
        <div
          data-no-drag="true"
          className="mt-2 rounded-md border border-slate-200 bg-slate-50 p-2 dark:border-slate-700 dark:bg-slate-800"
        >
          {onMoveStep && (canMoveUp || canMoveDown) && (
            <div className="mb-2 flex items-center justify-between gap-1.5 border-b border-slate-200 pb-2 dark:border-slate-700">
              <span className="text-[11px] font-medium text-slate-600 dark:text-slate-300">
                Ordem no dia:
              </span>
              <div className="flex items-center gap-1">
                <button
                  type="button"
                  disabled={!canMoveUp}
                  onClick={() => onMoveStep(card.id, 'up')}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer disabled:cursor-default"
                >
                  <ArrowUp className="h-3 w-3" />
                  <span>Subir</span>
                </button>
                <button
                  type="button"
                  disabled={!canMoveDown}
                  onClick={() => onMoveStep(card.id, 'down')}
                  className="inline-flex items-center gap-1 rounded border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-40 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer disabled:cursor-default"
                >
                  <ArrowDown className="h-3 w-3" />
                  <span>Descer</span>
                </button>
              </div>
            </div>
          )}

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
