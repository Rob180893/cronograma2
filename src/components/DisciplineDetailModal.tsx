import React, { useMemo, useState } from 'react';
import {
  Calendar,
  Check,
  Clock,
  ExternalLink,
  Info,
  Pencil,
  Plus,
  Target,
  X,
} from 'lucide-react';
import { SimuladoScore, StudyCard, SubjectKey } from '../types/schedule';
import { formatDateFull, formatHoursMinutes } from '../utils/dateUtils';
import { parseMaterialReferences } from '../utils/materialFormat';

export interface DisciplineSelection {
  key: string;
  label: string;
  textClass: string;
  dotClass: string;
  matcherType: 'fixed' | 'custom';
  subject: SubjectKey;
  customLabel?: string;
}

interface DisciplineDetailModalProps {
  selection: DisciplineSelection | null;
  cards: StudyCard[];
  simulados: SimuladoScore[];
  todayIso: string;
  onClose: () => void;
  onToggleComplete: (cardId: string) => void;
  onEditCard: (card: StudyCard) => void;
  onJumpToDate: (date: string) => void;
  onAddTaskForDiscipline: (selection: DisciplineSelection) => void;
}

type StatusFilter = 'all' | 'pending' | 'completed';

export const DisciplineDetailModal: React.FC<DisciplineDetailModalProps> = ({
  selection,
  cards,
  simulados,
  todayIso,
  onClose,
  onToggleComplete,
  onEditCard,
  onJumpToDate,
  onAddTaskForDiscipline,
}) => {
  const [statusFilter, setStatusFilter] = useState<StatusFilter>('all');

  const disciplineCards = useMemo(() => {
    if (!selection) return [];
    return cards
      .filter((c) => {
        if (c.kind === 'folga') return false;
        if (selection.matcherType === 'fixed') {
          return c.subject === selection.subject;
        }
        return (
          c.subject === 'personalizada' &&
          (c.subjectLabel || '').trim().toLowerCase() ===
            (selection.customLabel || selection.label).trim().toLowerCase()
        );
      })
      .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
  }, [selection, cards]);

  const stats = useMemo(() => {
    const total = disciplineCards.length;
    const completed = disciplineCards.filter((c) => c.completed).length;
    const pending = total - completed;
    const overdue = disciplineCards.filter((c) => !c.completed && c.date < todayIso).length;
    const pct = total > 0 ? Math.round((completed / total) * 100) : 0;
    const totalSeconds = disciplineCards.reduce((sum, c) => sum + (c.trackedSeconds || 0), 0);
    const qTotal = disciplineCards.reduce((sum, c) => sum + (c.questionsTotal || 0), 0);
    const qCorrect = disciplineCards.reduce(
      (sum, c) => sum + Math.min(c.questionsTotal || 0, c.questionsCorrect || 0),
      0
    );
    const qWrong = Math.max(0, qTotal - qCorrect);
    const qPct = qTotal > 0 ? Math.round((qCorrect / qTotal) * 100) : null;
    return { total, completed, pending, overdue, pct, totalSeconds, qTotal, qCorrect, qWrong, qPct };
  }, [disciplineCards, todayIso]);

  const filteredList = useMemo(() => {
    if (statusFilter === 'pending') return disciplineCards.filter((c) => !c.completed);
    if (statusFilter === 'completed') return disciplineCards.filter((c) => c.completed);
    return disciplineCards;
  }, [disciplineCards, statusFilter]);

  if (!selection) return null;

  const isSimulado = selection.subject === 'simulado';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="discipline-detail-title"
      className="fixed inset-0 z-40 flex items-center justify-center bg-slate-950/55 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between gap-3 border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2.5 min-w-0">
            <span
              className={`h-3 w-3 shrink-0 rounded-full ${selection.dotClass}`}
              aria-hidden="true"
            />
            <div className="min-w-0">
              <h2
                id="discipline-detail-title"
                className={`truncate font-display text-base font-semibold ${selection.textClass}`}
              >
                {selection.label}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Resumo dos números e edição direta dos cartões desta disciplina
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar detalhes da disciplina"
            className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {/* Plain-language explanation of the numbers */}
          <div className="rounded-xl border border-sky-200/80 bg-sky-50/70 p-3.5 text-xs text-slate-700 dark:border-sky-900/60 dark:bg-sky-950/25 dark:text-slate-200">
            <div className="flex items-start gap-2.5">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-sky-600 dark:text-sky-400" />
              <div className="space-y-1">
                <p className="font-semibold text-slate-900 dark:text-white">
                  O que significa {stats.completed}/{stats.total} ({stats.pct}%)?
                </p>
                <p className="leading-relaxed">
                  Você concluiu <strong className="font-semibold">{stats.completed}</strong> de{' '}
                  <strong className="font-semibold">{stats.total}</strong> cartão(ões)/atividade(s)
                  planejado(s) para <strong>{selection.label}</strong> no cronograma{' '}
                  {stats.total > 0 && (
                    <>
                      ({stats.pending} pendente(s)
                      {stats.overdue > 0 ? `, sendo ${stats.overdue} atrasada(s)` : ''}).
                    </>
                  )}
                  {' '}Ao concluir ou editar qualquer cartão abaixo, esses valores e a tabela de
                  Desempenho são recalculados automaticamente.
                </p>
                {isSimulado && (
                  <p className="leading-relaxed text-slate-600 dark:text-slate-300">
                    Para <strong>Simulados</strong>, esse número ({stats.completed}/{stats.total})
                    conta os cartões de prova concluídos no cronograma. Já o gráfico{' '}
                    <em>Evolução nos Simulados</em> mostra as notas lançadas manualmente (
                    {simulados.length} registrada(s)).
                  </p>
                )}
              </div>
            </div>
          </div>

          {/* 3-card Metric Summary */}
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="text-[11px] font-medium text-slate-500 dark:text-slate-400">
                Concluídas / Planejadas
              </div>
              <div className="mt-1 flex items-baseline justify-between">
                <span className="font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                  {stats.completed}/{stats.total}
                </span>
                <span className="font-mono-tabular text-xs font-semibold text-sky-700 dark:text-sky-400">
                  {stats.pct}%
                </span>
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <Target className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400" />
                <span>Questões nos cartões</span>
              </div>
              <div className="mt-1 font-mono-tabular text-sm font-semibold text-slate-900 dark:text-white">
                {stats.qTotal > 0 ? (
                  <>
                    <span className="text-emerald-700 dark:text-emerald-400">
                      {stats.qCorrect}✓
                    </span>{' '}
                    ·{' '}
                    <span className="text-rose-600 dark:text-rose-400">{stats.qWrong}✗</span>{' '}
                    <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                      ({stats.qTotal} resolvidas · {stats.qPct}%)
                    </span>
                  </>
                ) : (
                  <span className="text-xs font-normal text-slate-500 dark:text-slate-400">
                    Nenhuma questão lançada
                  </span>
                )}
              </div>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50/60 p-3 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" />
                <span>Tempo estudado</span>
              </div>
              <div className="mt-1 font-mono-tabular text-lg font-bold text-slate-900 dark:text-white">
                {stats.totalSeconds > 0 ? formatHoursMinutes(stats.totalSeconds) : '0 min'}
              </div>
            </div>
          </div>

          {/* Cards Filter + Add Task Button */}
          <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
            <div className="flex items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 p-1 dark:border-slate-800 dark:bg-slate-950/50">
              {(
                [
                  ['all', `Todos (${stats.total})`],
                  ['pending', `Pendentes (${stats.pending})`],
                  ['completed', `Concluídos (${stats.completed})`],
                ] as [StatusFilter, string][]
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  onClick={() => setStatusFilter(key)}
                  className={`rounded-md px-2.5 py-1 text-xs font-medium transition-colors cursor-pointer ${
                    statusFilter === key
                      ? 'bg-white text-slate-900 shadow-2xs dark:bg-slate-800 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-200'
                  }`}
                >
                  {label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => onAddTaskForDiscipline(selection)}
              className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova tarefa</span>
            </button>
          </div>

          {/* Cards List */}
          {filteredList.length > 0 ? (
            <div className="space-y-2">
              {filteredList.map((card) => {
                const isOverdue = !card.completed && card.date < todayIso;
                const qTotal = card.questionsTotal || 0;
                const qCorrect = Math.min(qTotal, card.questionsCorrect || 0);
                const mats = parseMaterialReferences(card.materialPdf, card.materialVideo);
                return (
                  <div
                    key={card.id}
                    className={`rounded-xl border p-3 transition-colors ${
                      card.completed
                        ? 'border-emerald-200/80 bg-emerald-50/40 dark:border-emerald-900/50 dark:bg-emerald-950/15'
                        : 'border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-950/30'
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <div className="flex items-start gap-2.5 min-w-0 flex-1">
                        <button
                          type="button"
                          onClick={() => onToggleComplete(card.id)}
                          title={card.completed ? 'Reabrir atividade' : 'Concluir atividade'}
                          aria-label={
                            card.completed ? 'Reabrir atividade' : 'Concluir atividade'
                          }
                          className={`mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded border transition-colors cursor-pointer ${
                            card.completed
                              ? 'border-emerald-600 bg-emerald-600 text-white dark:border-emerald-500 dark:bg-emerald-500'
                              : 'border-slate-300 bg-white text-transparent hover:border-slate-400 dark:border-slate-600 dark:bg-slate-800'
                          }`}
                        >
                          <Check className="h-3 w-3" strokeWidth={2.5} />
                        </button>

                        <div className="min-w-0 flex-1 space-y-1">
                          <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px]">
                            <span className="inline-flex items-center gap-1 font-mono-tabular font-medium text-slate-600 dark:text-slate-300">
                              <Calendar className="h-3 w-3 text-slate-400" />
                              {formatDateFull(card.date)}
                            </span>
                            <span className="text-slate-300 dark:text-slate-700">·</span>
                            <span className="font-semibold text-slate-700 dark:text-slate-200">
                              {card.kindLabel}
                            </span>
                            {card.completed ? (
                              <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                                · Concluída
                              </span>
                            ) : isOverdue ? (
                              <span className="font-semibold text-amber-600 dark:text-amber-400">
                                · Atrasada
                              </span>
                            ) : (
                              <span className="text-slate-500 dark:text-slate-400">· Pendente</span>
                            )}
                          </div>

                          <p
                            className={`text-sm font-medium break-normal ${
                              card.completed
                                ? 'text-slate-500 line-through dark:text-slate-400'
                                : 'text-slate-900 dark:text-slate-100'
                            }`}
                          >
                            {card.title || card.kindLabel}
                          </p>

                          {(mats.pdfLines.length > 0 || mats.videoLines.length > 0) && (
                            <div className="space-y-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400 break-normal">
                              {mats.pdfLines.map((line, idx) => (
                                <p key={`pdf-${idx}`}>
                                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                                    PDF:
                                  </span>{' '}
                                  {line}
                                </p>
                              ))}
                              {mats.videoLines.map((line, idx) => (
                                <p key={`vid-${idx}`}>
                                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                                    Vídeo:
                                  </span>{' '}
                                  {line}
                                </p>
                              ))}
                            </div>
                          )}

                          {(card.trackedSeconds > 0 || qTotal > 0) && (
                            <div className="flex flex-wrap items-center gap-3 pt-0.5 font-mono-tabular text-[11px] text-slate-600 dark:text-slate-300">
                              {card.trackedSeconds > 0 && (
                                <span className="inline-flex items-center gap-1 text-amber-700 dark:text-amber-400">
                                  <Clock className="h-3 w-3" />
                                  {formatHoursMinutes(card.trackedSeconds)}
                                </span>
                              )}
                              {qTotal > 0 && (
                                <span className="inline-flex items-center gap-1 text-emerald-700 dark:text-emerald-400">
                                  <Target className="h-3 w-3" />
                                  {qCorrect}/{qTotal} ({Math.round((qCorrect / qTotal) * 100)}%)
                                </span>
                              )}
                            </div>
                          )}
                        </div>
                      </div>

                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => onEditCard(card)}
                          className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                        >
                          <Pencil className="h-3 w-3" />
                          <span>Editar</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onClose();
                            onJumpToDate(card.date);
                          }}
                          title="Ir para a semana no cronograma"
                          aria-label="Ir para a semana no cronograma"
                          className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-400 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
                        >
                          <ExternalLink className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                );
              })}
            </div>
          ) : (
            <div className="rounded-xl border border-dashed border-slate-200 px-4 py-8 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              Nenhum cartão encontrado neste filtro para {selection.label}.
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center justify-end border-t border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
          <button
            type="button"
            onClick={onClose}
            className="rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white hover:bg-slate-800 dark:bg-slate-700 dark:hover:bg-slate-600 cursor-pointer"
          >
            Fechar
          </button>
        </div>
      </div>
    </div>
  );
};
