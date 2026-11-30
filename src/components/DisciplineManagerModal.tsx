import React, { useState } from 'react';
import { BookPlus, Check, Plus, Trash2, X } from 'lucide-react';
import {
  CustomDiscipline,
  DISCIPLINE_COLOR_META,
  DisciplineColorKey,
  SUBJECT_META,
} from '../types/schedule';

interface DisciplineManagerModalProps {
  isOpen: boolean;
  customDisciplines: CustomDiscipline[];
  onClose: () => void;
  onAddDiscipline: (name: string, color: DisciplineColorKey) => void;
  onDeleteDiscipline: (id: string) => void;
}

const COLOR_KEYS = Object.keys(DISCIPLINE_COLOR_META) as DisciplineColorKey[];

export const DisciplineManagerModal: React.FC<DisciplineManagerModalProps> = ({
  isOpen,
  customDisciplines,
  onClose,
  onAddDiscipline,
  onDeleteDiscipline,
}) => {
  const [name, setName] = useState('');
  const [color, setColor] = useState<DisciplineColorKey>('indigo');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = name.trim();
    if (!trimmed) {
      setError('Informe o nome da nova disciplina.');
      return;
    }

    const existsCustom = customDisciplines.some(
      (d) => d.name.trim().toLowerCase() === trimmed.toLowerCase()
    );
    const existsDefault = Object.values(SUBJECT_META).some(
      (m) => m.label.toLowerCase() === trimmed.toLowerCase()
    );

    if (existsCustom || existsDefault) {
      setError('Já existe uma disciplina com esse nome.');
      return;
    }

    onAddDiscipline(trimmed, color);
    setName('');
    setColor('indigo');
    setError('');
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="discipline-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-lg flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <BookPlus className="h-5 w-5 text-indigo-600 dark:text-indigo-400" />
            <div>
              <h2
                id="discipline-modal-title"
                className="font-display text-base font-semibold text-slate-900 dark:text-white"
              >
                Disciplinas do Cronograma
              </h2>
              <p className="text-[11px] text-slate-500 dark:text-slate-400">
                Adicione novas matérias para usar ao criar tarefas e filtrar o cronograma.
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
          {/* Add New Discipline Form */}
          <form
            onSubmit={handleSubmit}
            className="rounded-xl border border-indigo-200/80 bg-indigo-50/40 p-3.5 space-y-3 dark:border-indigo-900/60 dark:bg-indigo-950/20"
          >
            <span className="block text-xs font-semibold text-slate-800 dark:text-slate-200">
              Adicionar nova disciplina
            </span>

            {error && (
              <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
                {error}
              </div>
            )}

            <div>
              <label
                htmlFor="new-discipline-name"
                className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
              >
                Nome da disciplina
              </label>
              <input
                id="new-discipline-name"
                type="text"
                value={name}
                onChange={(e) => {
                  setName(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Ex.: Direito Administrativo, Biologia, Química..."
                maxLength={120}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-indigo-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <span className="mb-1.5 block text-[11px] font-medium text-slate-600 dark:text-slate-400">
                Cor de identificação nos cartões
              </span>
              <div className="flex flex-wrap items-center gap-2">
                {COLOR_KEYS.map((key) => {
                  const meta = DISCIPLINE_COLOR_META[key];
                  const selected = color === key;
                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setColor(key)}
                      title={meta.label}
                      aria-label={`Cor ${meta.label}`}
                      className={`flex h-7 w-7 items-center justify-center rounded-lg border transition-transform cursor-pointer ${
                        meta.swatchClass
                      } ${
                        selected
                          ? 'ring-2 ring-offset-2 ring-slate-900 dark:ring-white dark:ring-offset-slate-900 scale-105 border-white'
                          : 'border-transparent opacity-80 hover:opacity-100'
                      }`}
                    >
                      {selected && <Check className="h-3.5 w-3.5 text-white" strokeWidth={2.5} />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="flex justify-end pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700 dark:bg-indigo-500 dark:hover:bg-indigo-600 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar disciplina</span>
              </button>
            </div>
          </form>

          {/* Saved Custom Disciplines */}
          <div className="space-y-2">
            <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
              Suas disciplinas adicionadas ({customDisciplines.length})
            </h3>

            {customDisciplines.length > 0 ? (
              <div className="divide-y divide-slate-100 rounded-xl border border-slate-200 bg-white dark:divide-slate-800 dark:border-slate-800 dark:bg-slate-950/30">
                {customDisciplines.map((disc) => {
                  const colorMeta =
                    DISCIPLINE_COLOR_META[disc.color] || DISCIPLINE_COLOR_META.indigo;
                  return (
                    <div
                      key={disc.id}
                      className="flex items-center justify-between gap-3 px-3.5 py-2.5"
                    >
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`h-3 w-3 shrink-0 rounded-full ${colorMeta.dotClass}`}
                          aria-hidden="true"
                        />
                        <span className={`truncate text-sm font-medium ${colorMeta.textClass}`}>
                          {disc.name}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => onDeleteDiscipline(disc.id)}
                        title={`Remover ${disc.name}`}
                        aria-label={`Remover ${disc.name}`}
                        className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/40 dark:hover:text-rose-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })}
              </div>
            ) : (
              <div className="rounded-xl border border-dashed border-slate-200 px-4 py-5 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Nenhuma disciplina personalizada adicionada ainda. Use o formulário acima para criar a primeira.
              </div>
            )}
          </div>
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
