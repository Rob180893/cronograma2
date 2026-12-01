import React, { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, CalendarSync, CheckCircle2, RotateCcw, Trash2, X } from 'lucide-react';
import { StudyCard } from '../types/schedule';
import { formatDateFull } from '../utils/dateUtils';
import {
  detectExamDate,
  recalculateSchedule,
  RecalculateResult,
} from '../services/scheduleRecalculator';

interface RecalculateScheduleModalProps {
  isOpen: boolean;
  cards: StudyCard[];
  todayIso: string;
  isDefaultTemplate?: boolean;
  canUndoRecalculation?: boolean;
  onClose: () => void;
  onApplyRecalculation: (result: RecalculateResult, startDate: string) => void;
  onUndoRecalculation?: () => void;
}

type PreviewTab = 'moved' | 'discarded';

export const RecalculateScheduleModal: React.FC<RecalculateScheduleModalProps> = ({
  isOpen,
  cards,
  todayIso,
  isDefaultTemplate,
  canUndoRecalculation = false,
  onClose,
  onApplyRecalculation,
  onUndoRecalculation,
}) => {
  const defaultExamDate = useMemo(
    () => detectExamDate(cards, { isDefaultTemplate }),
    [cards, isDefaultTemplate]
  );

  const [startDate, setStartDate] = useState(todayIso);
  const [examDate, setExamDate] = useState(defaultExamDate);
  const [mergeOverflowTopics, setMergeOverflowTopics] = useState(false);
  const [activeTab, setActiveTab] = useState<PreviewTab>('moved');

  useEffect(() => {
    if (!isOpen) return;
    setStartDate(todayIso);
    setExamDate(defaultExamDate);
    setMergeOverflowTopics(false);
    setActiveTab('moved');
  }, [isOpen, todayIso, defaultExamDate]);

  const preview = useMemo<RecalculateResult | null>(() => {
    if (!isOpen) return null;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate) || !/^\d{4}-\d{2}-\d{2}$/.test(examDate)) {
      return null;
    }
    return recalculateSchedule(cards, {
      startDate,
      examDate,
      mergeOverflowTopics,
    });
  }, [isOpen, cards, startDate, examDate, mergeOverflowTopics]);

  useEffect(() => {
    if (!preview) return;
    if (preview.movedCards.length === 0 && preview.discardedCards.length > 0) {
      setActiveTab('discarded');
    }
  }, [preview]);

  if (!isOpen) return null;

  const hasChanges = Boolean(
    preview &&
      (preview.stats.movedCount > 0 ||
        preview.stats.discardedCount > 0 ||
        preview.stats.mergedCount > 0)
  );

  const invalidDates = !startDate || !examDate || startDate >= examDate;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="recalc-modal-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/60 p-3 sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-4 border-b border-slate-200 px-5 py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <CalendarSync className="h-5 w-5 shrink-0 text-sky-600 dark:text-sky-400" />
            <div className="min-w-0">
              <h2
                id="recalc-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-white truncate"
              >
                Recalcular cards atrasados
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-400">
                Reorganiza tópicos, revisões e simulados preservando suas regras até a prova.
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de recálculo"
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-slate-50 text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-4 space-y-5">
          {/* Parameters */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="recalc-start-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Reorganizar a partir de
              </label>
              <input
                id="recalc-start-date"
                type="date"
                value={startDate}
                onChange={(e) => setStartDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-tabular text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
            <div>
              <label
                htmlFor="recalc-exam-date"
                className="block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1"
              >
                Data limite da prova
              </label>
              <input
                id="recalc-exam-date"
                type="date"
                value={examDate}
                onChange={(e) => setExamDate(e.target.value)}
                className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 font-mono-tabular text-xs text-slate-900 focus:border-sky-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <label className="flex items-start gap-2.5 text-xs text-slate-700 dark:text-slate-300 cursor-pointer select-none">
            <input
              type="checkbox"
              checked={mergeOverflowTopics}
              onChange={(e) => setMergeOverflowTopics(e.target.checked)}
              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-sky-600 focus:ring-sky-500"
            />
            <span>
              <span className="font-medium text-slate-900 dark:text-slate-100">
                Mesclar tópicos básicos excedentes se faltar dia antes da prova
              </span>
              <span className="block text-[11px] text-slate-500 dark:text-slate-400">
                Quando desmarcado, mantém os cards separados agrupando em dupla no mesmo dia.
              </span>
            </span>
          </label>

          {invalidDates && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/60 dark:bg-rose-950/40 dark:text-rose-200">
              A data de início deve ser anterior à data da prova.
            </div>
          )}

          {/* Rules Summary */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            <h3 className="text-xs font-semibold text-slate-800 dark:text-slate-200 mb-2">
              Regras aplicadas ao recálculo
            </h3>
            <div className="grid grid-cols-1 gap-1.5 text-xs text-slate-600 dark:text-slate-400 sm:grid-cols-2">
              <p>Segunda a sábado: 2 disciplinas por dia (com peso)</p>
              <p>Domingo: simulados · Sábado: acréscimo de Redação</p>
              <p>Feriados (25/12, 01/01, Sexta-feira Santa) e folgas preservados</p>
              <p>Revisões fora do par: máx. 3 por disciplina/dia</p>
              <p>Atraso acima de 7 dias na revisão é descartado</p>
              <p>Ordem de descarte: primeiro 60d, depois 30d</p>
            </div>

            {preview && preview.weekdayPairsSummary.some((d) => d.disciplines.length > 0) && (
              <div className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 border-t border-slate-100 pt-3 text-[11px] dark:border-slate-800/80 sm:grid-cols-3">
                {preview.weekdayPairsSummary.map((day) => (
                  <div key={day.dayIndex} className="truncate text-slate-600 dark:text-slate-400">
                    <span className="font-semibold text-slate-800 dark:text-slate-200">
                      {day.dayName.slice(0, 3)}:
                    </span>{' '}
                    <span>
                      {day.disciplines.length > 0 ? day.disciplines.join(' + ') : 'Livre / rodízio'}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Live Stats Strip */}
          {preview && !invalidDates && (
            <div className="grid grid-cols-2 gap-3 border-y border-slate-200 py-3.5 dark:border-slate-800 sm:grid-cols-4">
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Atrasados encontrados
                </div>
                <div className="mt-0.5 font-mono-tabular text-lg font-semibold text-slate-900 dark:text-white">
                  {preview.stats.overdueFound}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Cards reagendados
                </div>
                <div className="mt-0.5 font-mono-tabular text-lg font-semibold text-sky-700 dark:text-sky-400">
                  {preview.stats.movedCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Revisões descartadas
                </div>
                <div className="mt-0.5 font-mono-tabular text-lg font-semibold text-amber-700 dark:text-amber-400">
                  {preview.stats.discardedCount}
                </div>
              </div>
              <div>
                <div className="text-[11px] text-slate-500 dark:text-slate-400">
                  Tópicos mesclados
                </div>
                <div className="mt-0.5 font-mono-tabular text-lg font-semibold text-slate-900 dark:text-white">
                  {preview.stats.mergedCount}
                </div>
              </div>
            </div>
          )}

          {/* Capacity Warnings */}
          {preview && preview.capacityWarnings.length > 0 && (
            <div className="rounded-lg border border-amber-200 bg-amber-50/80 p-3.5 text-xs text-amber-900 dark:border-amber-800/70 dark:bg-amber-950/35 dark:text-amber-200 space-y-1">
              <div className="flex items-center gap-1.5 font-semibold">
                <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>Conferência de capacidade</span>
              </div>
              {preview.capacityWarnings.map((warn, i) => (
                <p key={i} className="leading-relaxed">
                  {warn}
                </p>
              ))}
            </div>
          )}

          {/* Preview Changes List */}
          {preview && !invalidDates && (
            <div>
              {!hasChanges ? (
                <div className="rounded-xl border border-dashed border-slate-200 p-6 text-center dark:border-slate-800">
                  <CheckCircle2 className="mx-auto h-6 w-6 text-emerald-600 dark:text-emerald-400" />
                  <p className="mt-2 text-sm font-medium text-slate-900 dark:text-white">
                    Cronograma já está alinhado
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Nenhum card pendente antes de {formatDateFull(startDate)} precisa de realocação.
                  </p>
                </div>
              ) : (
                <div className="space-y-3">
                  <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-100 p-1 w-fit dark:border-slate-800 dark:bg-slate-800/70">
                    <button
                      type="button"
                      onClick={() => setActiveTab('moved')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeTab === 'moved'
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      Reagendados ({preview.movedCards.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => setActiveTab('discarded')}
                      className={`rounded-md px-3 py-1.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        activeTab === 'discarded'
                          ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-900 dark:text-white'
                          : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                      }`}
                    >
                      Descartados ({preview.discardedCards.length})
                    </button>
                  </div>

                  {activeTab === 'moved' ? (
                    preview.movedCards.length === 0 ? (
                      <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                        Nenhum card precisa ser movido de data.
                      </p>
                    ) : (
                      <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                        {preview.movedCards.map((item) => (
                          <div
                            key={item.cardId}
                            className="flex flex-col gap-1 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                          >
                            <div className="min-w-0">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                                <span className="font-semibold text-slate-800 dark:text-slate-200">
                                  {item.subjectLabel}
                                </span>
                                <span aria-hidden="true">·</span>
                                <span>{item.kindLabel}</span>
                                <span aria-hidden="true">·</span>
                                <span>{item.reason}</span>
                              </div>
                              <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100 truncate">
                                {item.title}
                              </p>
                            </div>
                            <div className="shrink-0 font-mono-tabular text-[11px] font-medium text-sky-700 dark:text-sky-400 whitespace-nowrap">
                              {formatDateFull(item.fromDate)} → {formatDateFull(item.toDate)}
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  ) : preview.discardedCards.length === 0 ? (
                    <p className="text-xs text-slate-500 dark:text-slate-400 py-3">
                      Nenhuma revisão precisou ser descartada.
                    </p>
                  ) : (
                    <div className="max-h-64 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                      {preview.discardedCards.map((item) => (
                        <div
                          key={item.cardId}
                          className="flex flex-col gap-1 px-3.5 py-2.5 text-xs sm:flex-row sm:items-center sm:justify-between sm:gap-3"
                        >
                          <div className="min-w-0">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-500 dark:text-slate-400">
                              <span className="font-semibold text-rose-700 dark:text-rose-400 inline-flex items-center gap-1">
                                <Trash2 className="h-3 w-3" aria-hidden="true" />
                                Descartada
                              </span>
                              <span aria-hidden="true">·</span>
                              <span className="font-medium text-slate-700 dark:text-slate-300">
                                {item.subjectLabel}
                              </span>
                              <span aria-hidden="true">·</span>
                              <span>{item.kindLabel}</span>
                              <span aria-hidden="true">·</span>
                              <span>{item.reason}</span>
                            </div>
                            <p className="mt-0.5 font-medium text-slate-900 dark:text-slate-100 truncate">
                              {item.title}
                            </p>
                          </div>
                          <div className="shrink-0 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400 whitespace-nowrap">
                            Prevista: {formatDateFull(item.idealDate)}
                          </div>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              )}
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-slate-50/70 px-5 pt-3.5 pb-[max(0.9rem,env(safe-area-inset-bottom))] dark:border-slate-800 dark:bg-slate-950/40">
          {canUndoRecalculation && onUndoRecalculation ? (
            <button
              type="button"
              onClick={() => {
                onUndoRecalculation();
                onClose();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-amber-300 bg-amber-50 px-3 py-2 text-xs font-semibold text-amber-800 hover:bg-amber-100 dark:border-amber-700/70 dark:bg-amber-950/50 dark:text-amber-300 dark:hover:bg-amber-950/80 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Voltar último recálculo</span>
            </button>
          ) : (
            <span className="text-[11px] text-slate-500 dark:text-slate-400">
              Um backup automático será salvo antes de aplicar.
            </span>
          )}
          <div className="flex items-center gap-2 ml-auto">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 whitespace-nowrap shrink-0 cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="button"
              disabled={!preview || !hasChanges || invalidDates}
              onClick={() => {
                if (preview && hasChanges && !invalidDates) {
                  onApplyRecalculation(preview, startDate);
                }
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-xs font-semibold text-white hover:bg-sky-700 disabled:opacity-45 dark:bg-sky-500 dark:hover:bg-sky-600 whitespace-nowrap shrink-0 cursor-pointer disabled:cursor-not-allowed"
            >
              <CalendarSync className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Aplicar recálculo</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
