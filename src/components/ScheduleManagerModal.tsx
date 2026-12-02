import React, { useEffect, useState } from 'react';
import {
  BookOpen,
  Check,
  Copy,
  FilePlus2,
  FolderOpen,
  Layers,
  Pencil,
  Trash2,
  X,
} from 'lucide-react';
import { StudySchedule } from '../types/schedule';
import { getTodayIso } from '../utils/dateUtils';

export type ScheduleModalMode = 'manage' | 'create';

interface ScheduleManagerModalProps {
  isOpen: boolean;
  mode?: ScheduleModalMode;
  schedules: StudySchedule[];
  activeScheduleId: string;
  onClose: () => void;
  onSelectSchedule: (id: string) => void;
  onCreateBlankSchedule: (title: string, anchorDate: string) => void;
  onCreateFromExample: (title: string) => void;
  onDuplicateSchedule: (id: string) => void;
  onRenameSchedule: (id: string, title: string) => void;
  onDeleteSchedule: (id: string) => void;
}

export const ScheduleManagerModal: React.FC<ScheduleManagerModalProps> = ({
  isOpen,
  mode = 'manage',
  schedules,
  activeScheduleId,
  onClose,
  onSelectSchedule,
  onCreateBlankSchedule,
  onCreateFromExample,
  onDuplicateSchedule,
  onRenameSchedule,
  onDeleteSchedule,
}) => {
  const [newTitle, setNewTitle] = useState('');
  const [newStartDate, setNewStartDate] = useState(() => getTodayIso());
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingDraft, setEditingDraft] = useState('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setNewTitle('');
    setNewStartDate(getTodayIso());
    setEditingId(null);
    setConfirmDeleteId(null);
  }, [isOpen, mode]);

  if (!isOpen) return null;

  const handleCreateBlank = (e: React.FormEvent) => {
    e.preventDefault();
    onCreateBlankSchedule(
      newTitle.trim() || `Cronograma ${schedules.length + 1}`,
      newStartDate || getTodayIso()
    );
    setNewTitle('');
    onClose();
  };

  const commitRename = (id: string) => {
    const trimmed = editingDraft.trim();
    if (trimmed) {
      onRenameSchedule(id, trimmed);
    }
    setEditingId(null);
  };

  const isCreateMode = mode === 'create';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="schedule-manager-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Layers className="h-5 w-5 text-blue-600 dark:text-blue-400" />
            <div>
              <h2
                id="schedule-manager-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-white"
              >
                {isCreateMode ? 'Novo Cronograma' : 'Meus Cronogramas'}
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                {isCreateMode
                  ? 'Escolha como deseja iniciar seu novo cronograma (sem apagar os atuais).'
                  : 'Cada cronograma fica salvo separadamente com suas tarefas, metas e desempenho.'}
              </p>
            </div>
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

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {isCreateMode ? (
            <div className="space-y-4">
              {/* Blank schedule creation form */}
              <form
                onSubmit={handleCreateBlank}
                className="rounded-xl border border-blue-200 bg-blue-50/55 p-4 space-y-3.5 dark:border-blue-900/70 dark:bg-blue-950/25"
              >
                <div className="flex items-center gap-2">
                  <FilePlus2 className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Criar em branco
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Começar do zero definindo o nome e a semana inicial
                    </div>
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                  <div className="sm:col-span-2">
                    <label
                      htmlFor="new-sched-name"
                      className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      Nome do cronograma
                    </label>
                    <input
                      id="new-sched-name"
                      type="text"
                      value={newTitle}
                      onChange={(e) => setNewTitle(e.target.value)}
                      placeholder="Ex.: Concurso Banco do Brasil, OAB, ENEM..."
                      maxLength={60}
                      autoFocus
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="new-sched-date"
                      className="mb-1 block text-[11px] font-medium text-slate-700 dark:text-slate-300"
                    >
                      Semana inicial
                    </label>
                    <input
                      id="new-sched-date"
                      type="date"
                      value={newStartDate}
                      onChange={(e) => setNewStartDate(e.target.value)}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                    />
                  </div>
                </div>

                <div className="flex justify-end gap-2">
                  <button
                    type="button"
                    onClick={onClose}
                    className="rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="submit"
                    className="rounded-lg bg-blue-600 px-3.5 py-1.5 text-xs font-semibold text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
                  >
                    Criar em branco
                  </button>
                </div>
              </form>

              {/* Example template option */}
              <button
                type="button"
                onClick={() => {
                  onCreateFromExample(`Modelo de Exemplo (${schedules.length + 1})`);
                  onClose();
                }}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white p-3.5 text-left hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/60 dark:hover:bg-slate-800 transition-colors cursor-pointer"
              >
                <div className="flex items-center gap-3">
                  <BookOpen className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                  <div>
                    <div className="text-xs font-semibold text-slate-900 dark:text-white">
                      Criar com modelo de exemplos
                    </div>
                    <div className="text-[11px] text-slate-500 dark:text-slate-400">
                      Semana já preenchida com cartões de demonstração
                    </div>
                  </div>
                </div>
                <span className="shrink-0 rounded-md bg-amber-50 px-2.5 py-1 text-[11px] font-semibold text-amber-700 dark:bg-amber-950/50 dark:text-amber-300">
                  Usar modelo
                </span>
              </button>
            </div>
          ) : (
            /* Saved Schedules List */
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Cronogramas salvos ({schedules.length})
                </span>
              </div>

              <div className="space-y-2">
                {schedules.map((sched) => {
                  const isActive = sched.id === activeScheduleId;
                  const actionable = sched.cards.filter((c) => c.kind !== 'folga');
                  const done = actionable.filter((c) => c.completed).length;
                  const isEditing = editingId === sched.id;
                  const isConfirmingDelete = confirmDeleteId === sched.id;

                  return (
                    <div
                      key={sched.id}
                      className={`rounded-xl border p-3.5 transition-colors ${
                        isActive
                          ? 'border-blue-500 bg-blue-50/60 dark:border-blue-500/70 dark:bg-blue-950/25'
                          : 'border-slate-200 bg-white hover:border-slate-300 dark:border-slate-800 dark:bg-slate-900 dark:hover:border-slate-700'
                      }`}
                    >
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <div className="min-w-0 flex-1">
                          {isEditing ? (
                            <div className="flex items-center gap-1.5">
                              <input
                                type="text"
                                value={editingDraft}
                                onChange={(e) => setEditingDraft(e.target.value)}
                                onKeyDown={(e) => {
                                  if (e.key === 'Enter') {
                                    e.preventDefault();
                                    commitRename(sched.id);
                                  } else if (e.key === 'Escape') {
                                    setEditingId(null);
                                  }
                                }}
                                maxLength={60}
                                autoFocus
                                className="h-8 flex-1 rounded-lg border border-blue-500 bg-white px-2.5 text-xs font-semibold text-slate-900 focus:outline-none dark:bg-slate-800 dark:text-white"
                              />
                              <button
                                type="button"
                                onClick={() => commitRename(sched.id)}
                                className="flex h-7 w-7 items-center justify-center rounded-md bg-emerald-600 text-white cursor-pointer"
                              >
                                <Check className="h-3.5 w-3.5" />
                              </button>
                            </div>
                          ) : (
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span className="font-display text-sm font-semibold text-slate-900 dark:text-white leading-snug break-words">
                                {sched.title}
                              </span>
                              {isActive && (
                                <span className="shrink-0 rounded-md bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white dark:bg-blue-500">
                                  Ativo
                                </span>
                              )}
                            </div>
                          )}

                          <p className="mt-0.5 font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                            {done}/{actionable.length} tarefas concluídas · Atualizado em{' '}
                            {new Date(sched.updatedAt).toLocaleDateString('pt-BR')}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5 shrink-0">
                          {!isActive && (
                            <button
                              type="button"
                              onClick={() => {
                                onSelectSchedule(sched.id);
                                onClose();
                              }}
                              className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
                            >
                              <FolderOpen className="h-3.5 w-3.5" />
                              <span>Abrir</span>
                            </button>
                          )}

                          <button
                            type="button"
                            onClick={() => {
                              setEditingId(sched.id);
                              setEditingDraft(sched.title);
                            }}
                            title="Renomear cronograma"
                            aria-label="Renomear cronograma"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>

                          <button
                            type="button"
                            onClick={() => onDuplicateSchedule(sched.id)}
                            title="Duplicar cronograma"
                            aria-label="Duplicar cronograma"
                            className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
                          >
                            <Copy className="h-3.5 w-3.5" />
                          </button>

                          {schedules.length > 1 && (
                            <button
                              type="button"
                              onClick={() =>
                                setConfirmDeleteId(isConfirmingDelete ? null : sched.id)
                              }
                              title="Excluir cronograma"
                              aria-label="Excluir cronograma"
                              className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-rose-50 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>

                      {isConfirmingDelete && (
                        <div className="mt-2.5 flex items-center justify-between gap-2 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs dark:border-rose-900 dark:bg-rose-950/40">
                          <span className="text-rose-800 dark:text-rose-200">
                            Excluir “{sched.title}” permanentemente?
                          </span>
                          <div className="flex items-center gap-1.5 shrink-0">
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="rounded px-2 py-1 text-slate-600 hover:bg-white dark:text-slate-300 cursor-pointer"
                            >
                              Cancelar
                            </button>
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteSchedule(sched.id);
                                setConfirmDeleteId(null);
                              }}
                              className="rounded bg-rose-600 px-2.5 py-1 font-medium text-white hover:bg-rose-700 cursor-pointer"
                            >
                              Excluir
                            </button>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
