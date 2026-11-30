import React, { useMemo, useRef, useState } from 'react';
import {
  AlertCircle,
  Calendar,
  Check,
  FileText,
  FolderPlus,
  Loader2,
  PlusCircle,
  Sparkles,
  Upload,
  X,
} from 'lucide-react';
import { StudyCard, SUBJECT_META } from '../types/schedule';
import { formatDateFull, getMondayOfWeek, getTodayIso } from '../utils/dateUtils';
import { parseMaterialReferences } from '../utils/materialFormat';
import { parsePdfScheduleFile, PdfImportResult } from '../services/pdfScheduleParser';

export type PdfImportDestination = 'new' | 'append';

interface ImportPdfModalProps {
  isOpen: boolean;
  defaultDestination?: PdfImportDestination;
  currentScheduleTitle: string;
  onClose: () => void;
  onConfirmImport: (payload: {
    destination: PdfImportDestination;
    scheduleTitle: string;
    cards: StudyCard[];
  }) => void;
}

export const ImportPdfModal: React.FC<ImportPdfModalProps> = ({
  isOpen,
  defaultDestination = 'new',
  currentScheduleTitle,
  onClose,
  onConfirmImport,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [startDate, setStartDate] = useState<string>(() => getMondayOfWeek(getTodayIso()));
  const [destination, setDestination] = useState<PdfImportDestination>(defaultDestination);
  const [isDraggingFile, setIsDraggingFile] = useState(false);

  const [isParsing, setIsParsing] = useState(false);
  const [parseError, setParseError] = useState<string | null>(null);
  const [result, setResult] = useState<PdfImportResult | null>(null);
  const [scheduleTitle, setScheduleTitle] = useState('');
  const [selectedCardIds, setSelectedCardIds] = useState<Set<string>>(new Set());

  React.useEffect(() => {
    if (isOpen) {
      setDestination(defaultDestination);
      setParseError(null);
    } else {
      setSelectedFile(null);
      setResult(null);
      setParseError(null);
      setIsParsing(false);
      setSelectedCardIds(new Set());
    }
  }, [isOpen, defaultDestination]);

  const groupedPreview = useMemo(() => {
    if (!result) return [];
    const map = new Map<string, StudyCard[]>();
    for (const card of result.cards) {
      const list = map.get(card.date) || [];
      list.push(card);
      map.set(card.date, list);
    }
    return Array.from(map.entries()).sort(([a], [b]) => a.localeCompare(b));
  }, [result]);

  const selectedCards = useMemo(() => {
    if (!result) return [];
    return result.cards.filter((c) => selectedCardIds.has(c.id));
  }, [result, selectedCardIds]);

  const uniqueDatesCount = useMemo(
    () => new Set(selectedCards.map((c) => c.date)).size,
    [selectedCards]
  );

  const uniqueSubjectsCount = useMemo(
    () => new Set(selectedCards.map((c) => c.subjectLabel)).size,
    [selectedCards]
  );

  if (!isOpen) return null;

  const handleFileSelected = (file: File | null | undefined) => {
    if (!file) return;
    if (file.type !== 'application/pdf' && !file.name.toLowerCase().endsWith('.pdf')) {
      setParseError('Selecione um arquivo no formato .pdf.');
      return;
    }
    setSelectedFile(file);
    setParseError(null);
    setResult(null);
  };

  const runExtraction = async (options?: { forceLocal?: boolean; preferAi?: boolean }) => {
    if (!selectedFile) return;
    setIsParsing(true);
    setParseError(null);
    try {
      const parsed = await parsePdfScheduleFile(selectedFile, startDate, options);
      setResult(parsed);
      setScheduleTitle(parsed.suggestedTitle);
      setSelectedCardIds(new Set(parsed.cards.map((c) => c.id)));
    } catch (err) {
      setParseError(
        err instanceof Error ? err.message : 'Não foi possível ler este arquivo PDF.'
      );
    } finally {
      setIsParsing(false);
    }
  };

  const toggleCardSelection = (id: string) => {
    setSelectedCardIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) {
        next.delete(id);
      } else {
        next.add(id);
      }
      return next;
    });
  };

  const handleConfirm = () => {
    if (selectedCards.length === 0) return;
    onConfirmImport({
      destination,
      scheduleTitle: scheduleTitle.trim() || 'Cronograma Importado',
      cards: selectedCards,
    });
    onClose();
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="import-pdf-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/55 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-2xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        {/* Header */}
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2 min-w-0">
            <FileText className="h-5 w-5 shrink-0 text-blue-600 dark:text-blue-400" />
            <h2
              id="import-pdf-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white truncate"
            >
              Importar Cronograma de PDF
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar importação de PDF"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-4">
          {!result ? (
            <>
              {/* Destination Choice */}
              <div className="space-y-2">
                <span className="block text-xs font-medium text-slate-700 dark:text-slate-300">
                  Como deseja importar?
                </span>
                <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                  <button
                    type="button"
                    onClick={() => setDestination('new')}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      destination === 'new'
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <FolderPlus
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        destination === 'new'
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Criar novo cronograma separado
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400">
                        Mantém seus cronogramas atuais intactos e cria uma nova aba isolada.
                      </div>
                    </div>
                  </button>

                  <button
                    type="button"
                    onClick={() => setDestination('append')}
                    className={`flex items-start gap-2.5 rounded-xl border p-3 text-left transition-colors cursor-pointer ${
                      destination === 'append'
                        ? 'border-blue-600 bg-blue-50/70 dark:border-blue-500 dark:bg-blue-950/35'
                        : 'border-slate-200 bg-white hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/50 dark:hover:bg-slate-800'
                    }`}
                  >
                    <PlusCircle
                      className={`mt-0.5 h-4 w-4 shrink-0 ${
                        destination === 'append'
                          ? 'text-blue-600 dark:text-blue-400'
                          : 'text-slate-400'
                      }`}
                    />
                    <div>
                      <div className="text-xs font-semibold text-slate-900 dark:text-white">
                        Adicionar ao cronograma atual
                      </div>
                      <div className="mt-0.5 text-[11px] text-slate-500 dark:text-slate-400 truncate max-w-[230px]">
                        Adiciona as tarefas em “{currentScheduleTitle}”.
                      </div>
                    </div>
                  </button>
                </div>
              </div>

              {/* Dropzone */}
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(true);
                }}
                onDragLeave={() => setIsDraggingFile(false)}
                onDrop={(e) => {
                  e.preventDefault();
                  setIsDraggingFile(false);
                  handleFileSelected(e.dataTransfer.files?.[0]);
                }}
                onClick={() => fileInputRef.current?.click()}
                className={`flex flex-col items-center justify-center rounded-xl border-2 border-dashed px-4 py-8 text-center transition-colors cursor-pointer ${
                  isDraggingFile
                    ? 'border-blue-500 bg-blue-50/80 dark:border-blue-400 dark:bg-blue-950/35'
                    : selectedFile
                      ? 'border-emerald-400 bg-emerald-50/50 dark:border-emerald-700 dark:bg-emerald-950/20'
                      : 'border-slate-300 bg-slate-50/70 hover:border-blue-400 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800/40 dark:hover:border-blue-500'
                }`}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept="application/pdf,.pdf"
                  onChange={(e) => {
                    handleFileSelected(e.target.files?.[0]);
                    e.target.value = '';
                  }}
                  className="hidden"
                />
                <Upload
                  className={`h-8 w-8 ${
                    selectedFile
                      ? 'text-emerald-600 dark:text-emerald-400'
                      : 'text-slate-400 dark:text-slate-500'
                  }`}
                />
                {selectedFile ? (
                  <div className="mt-2">
                    <p className="text-sm font-semibold text-slate-900 dark:text-white">
                      {selectedFile.name}
                    </p>
                    <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                      {(selectedFile.size / 1024).toFixed(0)} KB · Clique para trocar o arquivo
                    </p>
                  </div>
                ) : (
                  <div className="mt-2">
                    <p className="text-sm font-medium text-slate-800 dark:text-slate-200">
                      Toque para escolher um arquivo PDF ou arraste aqui
                    </p>
                    <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                      O app lê datas, dias da semana, matérias e conteúdos automaticamente — funciona inclusive offline.
                    </p>
                  </div>
                )}
              </div>

              {/* Reference Start Date */}
              <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-800 dark:bg-slate-800/40">
                <label
                  htmlFor="pdf-start-date"
                  className="flex items-center gap-1.5 text-xs font-medium text-slate-800 dark:text-slate-200"
                >
                  <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                  <span>Data inicial de referência (caso o PDF não tenha datas exatas)</span>
                </label>
                <div className="mt-2 flex flex-wrap items-center gap-3">
                  <input
                    id="pdf-start-date"
                    type="date"
                    value={startDate}
                    onChange={(e) => setStartDate(e.target.value)}
                    className="h-9 rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                  />
                  <span className="text-[11px] text-slate-500 dark:text-slate-400">
                    Se o PDF já tiver datas (ex.: 15/03/2026), elas serão respeitadas automaticamente.
                  </span>
                </div>
              </div>

              {parseError && (
                <div className="rounded-xl border border-rose-200 bg-rose-50 p-3.5 text-xs text-rose-800 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-200 space-y-2">
                  <div className="flex items-start gap-2">
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" />
                    <span>{parseError}</span>
                  </div>
                  {selectedFile && (
                    <button
                      type="button"
                      onClick={() => runExtraction({ forceLocal: true })}
                      disabled={isParsing}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-[11px] font-medium text-rose-700 hover:bg-rose-50 dark:border-rose-800 dark:bg-slate-900 dark:text-rose-300 cursor-pointer"
                    >
                      <span>Tentar leitura estruturada do texto</span>
                    </button>
                  )}
                </div>
              )}
            </>
          ) : (
            <>
              {/* Step 2: Structured Preview */}
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-blue-200 bg-blue-50/70 px-3.5 py-2.5 dark:border-blue-900/70 dark:bg-blue-950/30">
                <div className="flex items-center gap-2 text-xs text-blue-900 dark:text-blue-200">
                  <Sparkles className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
                  <span>
                    <strong className="font-semibold">{selectedCards.length}</strong> de{' '}
                    {result.cards.length} atividade(s) selecionada(s) · {uniqueDatesCount} dia(s) ·{' '}
                    {uniqueSubjectsCount} disciplina(s)
                  </span>
                </div>
                <div className="flex items-center gap-2">
                  <span className="rounded bg-white px-2 py-0.5 text-[10px] font-medium text-slate-600 dark:bg-slate-800 dark:text-slate-300">
                    {result.extractionMethod === 'ai'
                      ? 'Leitura inteligente (IA)'
                      : 'Leitura local (funciona offline)'}
                  </span>
                  {result.extractionMethod === 'local' &&
                    selectedFile &&
                    (typeof navigator === 'undefined' || navigator.onLine) && (
                    <button
                      type="button"
                      disabled={isParsing}
                      onClick={() => runExtraction({ preferAi: true })}
                      className="inline-flex items-center gap-1 rounded border border-blue-200 bg-white px-2 py-0.5 text-[10px] font-medium text-blue-700 hover:bg-blue-50 disabled:opacity-50 dark:border-blue-800 dark:bg-slate-800 dark:text-blue-300 cursor-pointer"
                    >
                      {isParsing ? (
                        <Loader2 className="h-3 w-3 animate-spin" />
                      ) : (
                        <Sparkles className="h-3 w-3" />
                      )}
                      <span>Refinar com IA</span>
                    </button>
                  )}
                </div>
              </div>
              {parseError && (
                <div className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] text-amber-800 dark:border-amber-900 dark:bg-amber-950/30 dark:text-amber-200">
                  {parseError} Mantendo a leitura estruturada abaixo.
                </div>
              )}

              {destination === 'new' && (
                <div>
                  <label
                    htmlFor="pdf-schedule-name"
                    className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
                  >
                    Nome do novo cronograma
                  </label>
                  <input
                    id="pdf-schedule-name"
                    type="text"
                    value={scheduleTitle}
                    onChange={(e) => setScheduleTitle(e.target.value)}
                    maxLength={60}
                    placeholder="Ex.: Edital Polícia Civil, ENEM 2026..."
                    className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              )}

              <div className="flex items-center justify-between text-xs text-slate-500 dark:text-slate-400">
                <span>Revise e desmarque itens se precisar antes de confirmar:</span>
                <button
                  type="button"
                  onClick={() => {
                    if (selectedCardIds.size === result.cards.length) {
                      setSelectedCardIds(new Set());
                    } else {
                      setSelectedCardIds(new Set(result.cards.map((c) => c.id)));
                    }
                  }}
                  className="font-medium text-blue-600 hover:underline dark:text-blue-400 cursor-pointer"
                >
                  {selectedCardIds.size === result.cards.length
                    ? 'Desmarcar tudo'
                    : 'Selecionar tudo'}
                </button>
              </div>

              <div className="max-h-[42dvh] overflow-y-auto space-y-3 rounded-xl border border-slate-200 p-3 dark:border-slate-800">
                {groupedPreview.map(([date, dayCards]) => (
                  <div key={date} className="space-y-1.5">
                    <div className="sticky top-0 z-10 rounded bg-slate-100 px-2.5 py-1 text-[11px] font-semibold text-slate-700 dark:bg-slate-800 dark:text-slate-200">
                      {formatDateFull(date)} ({dayCards.length}{' '}
                      {dayCards.length === 1 ? 'tarefa' : 'tarefas'})
                    </div>
                    <div className="space-y-1.5 pl-1">
                      {dayCards.map((card) => {
                        const checked = selectedCardIds.has(card.id);
                        const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
                        const label = card.subjectLabel?.trim() || meta.label;
                        const mats = parseMaterialReferences(card.materialPdf, card.materialVideo);
                        return (
                          <label
                            key={card.id}
                            className={`flex items-start gap-2.5 rounded-lg border p-2.5 text-xs transition-colors cursor-pointer ${
                              checked
                                ? 'border-slate-200 bg-white dark:border-slate-700 dark:bg-slate-900'
                                : 'border-slate-100 bg-slate-50/50 opacity-50 dark:border-slate-800 dark:bg-slate-950/30'
                            }`}
                          >
                            <input
                              type="checkbox"
                              checked={checked}
                              onChange={() => toggleCardSelection(card.id)}
                              className="mt-0.5 h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500 cursor-pointer"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                <span className={`font-semibold ${meta.textClass}`}>{label}</span>
                                <span className="text-slate-400">·</span>
                                <span className="text-slate-500 dark:text-slate-400">
                                  {card.kindLabel}
                                </span>
                              </div>
                              <p className="mt-0.5 font-medium text-slate-800 dark:text-slate-100 break-normal whitespace-pre-line">
                                {card.title}
                              </p>
                              {(mats.pdfLines.length > 0 || mats.videoLines.length > 0) && (
                                <div className="mt-1 space-y-0.5 text-[11px] leading-snug text-slate-500 dark:text-slate-400 break-normal">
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
                            </div>
                          </label>
                        );
                      })}
                    </div>
                  </div>
                ))}
              </div>
            </>
          )}
        </div>

        {/* Footer */}
        <div className="flex shrink-0 items-center justify-between gap-2 border-t border-slate-200 px-4 py-3 sm:px-5 dark:border-slate-800">
          {result ? (
            <button
              type="button"
              onClick={() => setResult(null)}
              className="rounded-lg border border-slate-200 bg-white px-3.5 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              Escolher outro PDF
            </button>
          ) : (
            <div />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs sm:text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
            >
              Cancelar
            </button>

            {!result ? (
              <button
                type="button"
                disabled={!selectedFile || isParsing}
                onClick={() => runExtraction()}
                className="inline-flex items-center gap-2 rounded-lg bg-blue-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer disabled:cursor-not-allowed"
              >
                {isParsing ? (
                  <>
                    <Loader2 className="h-4 w-4 animate-spin" />
                    <span>Organizando PDF...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="h-4 w-4" />
                    <span>Ler e organizar PDF</span>
                  </>
                )}
              </button>
            ) : (
              <button
                type="button"
                disabled={selectedCards.length === 0}
                onClick={handleConfirm}
                className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-4 py-2 text-xs sm:text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-50 dark:bg-emerald-500 dark:hover:bg-emerald-600 cursor-pointer disabled:cursor-not-allowed"
              >
                <Check className="h-4 w-4" />
                <span>
                  {destination === 'new'
                    ? 'Criar cronograma'
                    : `Adicionar ${selectedCards.length} tarefa(s)`}
                </span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
