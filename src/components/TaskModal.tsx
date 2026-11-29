import React, { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { StudyCard, SubjectKey, SUBJECT_META, TaskKind } from '../types/schedule';

interface TaskModalProps {
  isOpen: boolean;
  initialDate: string;
  editingCard: StudyCard | null;
  onClose: () => void;
  onSave: (cardData: Omit<StudyCard, 'id' | 'order'> & { id?: string }) => void;
}

const KIND_OPTIONS: { value: TaskKind; label: string }[] = [
  { value: 'custom', label: 'Tarefa' },
  { value: 'novo', label: 'Tópico novo' },
  { value: 'rev_24h', label: 'Revisão 24h' },
  { value: 'rev_7d', label: 'Revisão 7d' },
  { value: 'rev_15d', label: 'Revisão 15d' },
  { value: 'rev_30d', label: 'Revisão 30d' },
  { value: 'rev_60d', label: 'Revisão 60d' },
  { value: 'pratica', label: 'Prática' },
  { value: 'prova', label: 'Prova' },
  { value: 'folga', label: 'Folga' },
];

export const TaskModal: React.FC<TaskModalProps> = ({
  isOpen,
  initialDate,
  editingCard,
  onClose,
  onSave,
}) => {
  const [date, setDate] = useState(initialDate);
  const [subject, setSubject] = useState<SubjectKey>('especificos');
  const [customSubjectLabel, setCustomSubjectLabel] = useState('');
  const [kind, setKind] = useState<TaskKind>('custom');
  const [title, setTitle] = useState('');
  const [materialPdf, setMaterialPdf] = useState('');
  const [materialVideo, setMaterialVideo] = useState('');
  const [hasVideo, setHasVideo] = useState(false);
  const [hasPdf, setHasPdf] = useState(false);
  const [hasQuestions, setHasQuestions] = useState(false);
  const [questionsTotal, setQuestionsTotal] = useState(0);
  const [questionsCorrect, setQuestionsCorrect] = useState(0);
  const [estimatedMinutes, setEstimatedMinutes] = useState(0);
  const [manualStudiedMinutes, setManualStudiedMinutes] = useState(0);
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (!isOpen) return;
    if (editingCard) {
      setDate(editingCard.date);
      setSubject(editingCard.subject);
      setCustomSubjectLabel(
        (editingCard.subject === 'personalizada' || editingCard.subject === 'especificos') &&
          editingCard.subjectLabel !== SUBJECT_META[editingCard.subject].label
          ? editingCard.subjectLabel
          : ''
      );
      setKind(editingCard.kind);
      setTitle(editingCard.title);
      setMaterialPdf(editingCard.materialPdf || '');
      setMaterialVideo(editingCard.materialVideo || '');
      setHasVideo(editingCard.hasVideo);
      setHasPdf(editingCard.hasPdf);
      setHasQuestions(Boolean(editingCard.hasQuestions));
      setQuestionsTotal(editingCard.questionsTotal ?? 0);
      setQuestionsCorrect(editingCard.questionsCorrect ?? 0);
      setEstimatedMinutes(editingCard.estimatedMinutes ?? 0);
      setManualStudiedMinutes(Math.round((editingCard.trackedSeconds || 0) / 60));
      setNotes(editingCard.notes || '');
    } else {
      setDate(initialDate);
      setSubject('especificos');
      setCustomSubjectLabel('');
      setKind('custom');
      setTitle('');
      setMaterialPdf('');
      setMaterialVideo('');
      setHasVideo(true);
      setHasPdf(true);
      setHasQuestions(true);
      setQuestionsTotal(0);
      setQuestionsCorrect(0);
      setEstimatedMinutes(0);
      setManualStudiedMinutes(0);
      setNotes('');
    }
    setError('');
  }, [isOpen, editingCard, initialDate]);

  if (!isOpen) return null;

  const safeQTotal = Math.max(0, Math.floor(Number.isFinite(questionsTotal) ? questionsTotal : 0));
  const safeQCorrect = Math.min(
    safeQTotal,
    Math.max(0, Math.floor(Number.isFinite(questionsCorrect) ? questionsCorrect : 0))
  );
  const qAccuracyPct = safeQTotal > 0 ? Math.round((safeQCorrect / safeQTotal) * 100) : null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = title.trim();
    if (!date) {
      setError('Selecione uma data válida.');
      return;
    }

    const kindLabel = KIND_OPTIONS.find((k) => k.value === kind)?.label || 'Tarefa';
    const parsedEst = Number(estimatedMinutes);
    const safeEstimated = Number.isFinite(parsedEst) ? Math.max(0, Math.round(parsedEst)) : 0;

    const parsedManual = Number(manualStudiedMinutes);
    const safeManualMins = Number.isFinite(parsedManual) ? Math.max(0, Math.round(parsedManual)) : 0;
    const prevRoundedMins = editingCard ? Math.round((editingCard.trackedSeconds || 0) / 60) : 0;
    const nextTrackedSeconds =
      editingCard && safeManualMins === prevRoundedMins
        ? editingCard.trackedSeconds
        : safeManualMins * 60;

    onSave({
      id: editingCard?.id,
      date,
      subject,
      subjectLabel:
        (subject === 'personalizada' || subject === 'especificos') && customSubjectLabel.trim()
          ? customSubjectLabel.trim()
          : SUBJECT_META[subject].label,
      kind,
      kindLabel,
      title: trimmed,
      materialPdf: materialPdf.trim() || undefined,
      materialVideo: materialVideo.trim() || undefined,
      hasVideo,
      hasPdf,
      hasQuestions: hasQuestions || safeQTotal > 0,
      videoDone: editingCard?.videoDone ?? false,
      pdfDone: editingCard?.pdfDone ?? false,
      questionsDone: editingCard?.questionsDone ?? false,
      questionsTotal: safeQTotal,
      questionsCorrect: safeQCorrect,
      completed: editingCard?.completed ?? false,
      notes: notes.trim() || undefined,
      estimatedMinutes: safeEstimated,
      trackedSeconds: nextTrackedSeconds,
      googleEventId: editingCard?.googleEventId,
      isCustom: editingCard ? editingCard.isCustom : true,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="task-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <h2
            id="task-modal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            {editingCard ? 'Editar atividade' : 'Adicionar tarefa no dia'}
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
          <div className="flex-1 overflow-y-auto space-y-4 p-4 sm:p-5">
          {error && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <div>
              <label
                htmlFor="task-date"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Data
              </label>
              <input
                id="task-date"
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                required
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="task-duration"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Duração prevista (min)
              </label>
              <input
                id="task-duration"
                type="number"
                min={0}
                max={480}
                value={estimatedMinutes}
                onChange={(e) => setEstimatedMinutes(Math.max(0, Number(e.target.value) || 0))}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
              />
            </div>

            <div>
              <label
                htmlFor="task-studied-minutes"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Tempo estudado (min)
              </label>
              <input
                id="task-studied-minutes"
                type="number"
                min={0}
                max={960}
                value={manualStudiedMinutes}
                onChange={(e) =>
                  setManualStudiedMinutes(Math.max(0, Number(e.target.value) || 0))
                }
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 tabular-nums"
              />
            </div>
          </div>
          <p className="-mt-2 text-[11px] text-slate-500 dark:text-slate-400">
            A duração prevista pode ser 0. A contagem de tempo estudado só soma se você informar acima ou usar o cronômetro.
          </p>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label
                htmlFor="task-subject"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Disciplina / Categoria
              </label>
              <select
                id="task-subject"
                value={subject}
                onChange={(e) => setSubject(e.target.value as SubjectKey)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {Object.entries(SUBJECT_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label
                htmlFor="task-kind"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Tipo
              </label>
              <select
                id="task-kind"
                value={kind}
                onChange={(e) => setKind(e.target.value as TaskKind)}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              >
                {KIND_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {(subject === 'personalizada' || subject === 'especificos') && (
            <div>
              <label
                htmlFor="task-custom-subject"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                {subject === 'especificos'
                  ? 'Nome específico da disciplina (opcional)'
                  : 'Nome da disciplina personalizada (opcional)'}
              </label>
              <input
                id="task-custom-subject"
                type="text"
                value={customSubjectLabel}
                onChange={(e) => setCustomSubjectLabel(e.target.value)}
                placeholder={
                  subject === 'especificos'
                    ? 'Ex.: História, Matemática, Conhecimentos Específicos...'
                    : 'Ex.: Direito Constitucional, Física, Biologia...'
                }
                maxLength={120}
                className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="task-title"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Conteúdo / Título da tarefa (opcional)
            </label>
            <textarea
              id="task-title"
              rows={2}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Ex.: Resolução de 20 questões de Geometria Analítica"
              className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm leading-snug text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:placeholder:text-slate-500"
            />
          </div>

          <div className="space-y-3">
            <div>
              <label
                htmlFor="task-pdf"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Referência de PDF (opcional)
              </label>
              <textarea
                id="task-pdf"
                rows={2}
                value={materialPdf}
                onChange={(e) => setMaterialPdf(e.target.value)}
                placeholder="Ex.: Apostila Cap. 4"
                className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="task-video"
                className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
              >
                Referência de Vídeo (opcional)
              </label>
              <textarea
                id="task-video"
                rows={2}
                value={materialVideo}
                onChange={(e) => setMaterialVideo(e.target.value)}
                placeholder="Ex.: Aula 12"
                className="w-full resize-y rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-5 pt-1">
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={hasVideo}
                onChange={(e) => setHasVideo(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800"
              />
              <span>Incluir marcação de Vídeo</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={hasPdf}
                onChange={(e) => setHasPdf(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800"
              />
              <span>Incluir marcação de PDF</span>
            </label>
            <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 dark:text-slate-300 cursor-pointer">
              <input
                type="checkbox"
                checked={hasQuestions}
                onChange={(e) => setHasQuestions(e.target.checked)}
                className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 dark:border-slate-600 dark:bg-slate-800"
              />
              <span>Incluir marcação de Questões</span>
            </label>
          </div>

          {/* Question Performance Inputs */}
          {hasQuestions && (
            <div className="rounded-lg border border-slate-200 bg-slate-50/80 p-3.5 dark:border-slate-800 dark:bg-slate-950/40">
              <div className="mb-2.5 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-800 dark:text-slate-200">
                  Desempenho de Questões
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
                    Aproveitamento: {qAccuracyPct}%
                  </span>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label
                    htmlFor="task-q-total"
                    className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Questões resolvidas
                  </label>
                  <input
                    id="task-q-total"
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
                    htmlFor="task-q-correct"
                    className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Questões certas (acertos)
                  </label>
                  <input
                    id="task-q-correct"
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

          <div>
            <label
              htmlFor="task-notes"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Observações (opcional)
            </label>
            <textarea
              id="task-notes"
              rows={2}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Anotações de revisão, dúvidas ou links..."
              className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            />
          </div>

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
              className="rounded-lg bg-blue-600 px-4 py-2 text-sm font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
            >
              {editingCard ? 'Salvar alterações' : 'Adicionar tarefa'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
