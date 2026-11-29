import React, { useRef, useState } from 'react';
import {
  Download,
  FileSpreadsheet,
  FileText,
  History,
  RotateCcw,
  Save,
  Upload,
  X,
} from 'lucide-react';
import { AutoBackupSnapshot, ScheduleBackupPayload } from '../types/schedule';
import { parseImportedBackup } from '../services/storageBackup';

interface BackupModalProps {
  isOpen: boolean;
  onClose: () => void;
  autoBackups: AutoBackupSnapshot[];
  lastAutoBackupTime: string | null;
  onExportJson: () => void;
  onExportCsv: () => void;
  onOpenImportPdf: () => void;
  onCreateManualSnapshot: () => void;
  onRestoreBackup: (payload: ScheduleBackupPayload) => void;
  onResetToDefault: () => void;
}

export const BackupModal: React.FC<BackupModalProps> = ({
  isOpen,
  onClose,
  autoBackups,
  lastAutoBackupTime,
  onExportJson,
  onExportCsv,
  onOpenImportPdf,
  onCreateManualSnapshot,
  onRestoreBackup,
  onResetToDefault,
}) => {
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [importPreview, setImportPreview] = useState<ScheduleBackupPayload | null>(null);
  const [importError, setImportError] = useState<string | null>(null);
  const [confirmReset, setConfirmReset] = useState(false);

  if (!isOpen) return null;

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setImportError(null);
    try {
      const text = await file.text();
      const parsed = parseImportedBackup(text);
      setImportPreview(parsed);
    } catch (err) {
      setImportError(
        err instanceof Error ? err.message : 'Erro ao ler o arquivo de backup.'
      );
      setImportPreview(null);
    }
    e.target.value = '';
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="backup-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <h2
            id="backup-modal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            Exportação, Importação e Backup Automático
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar janela de backup"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {/* Export / Import Actions */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              onClick={onExportJson}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Download className="h-4 w-4 text-blue-600 dark:text-blue-400" />
              <span>Exportar Backup (.json)</span>
            </button>

            <button
              type="button"
              onClick={onExportCsv}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <FileSpreadsheet className="h-4 w-4 text-emerald-600 dark:text-emerald-400" />
              <span>Exportar Planilha (.csv)</span>
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex items-center justify-center gap-2 rounded-lg border border-slate-200 bg-white px-3 py-2.5 text-xs font-medium text-slate-800 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
            >
              <Upload className="h-4 w-4 text-slate-600 dark:text-slate-300" />
              <span>Importar Backup (.json)</span>
            </button>

            <button
              type="button"
              onClick={() => {
                onClose();
                onOpenImportPdf();
              }}
              className="flex items-center justify-center gap-2 rounded-lg bg-blue-600 px-3 py-2.5 text-xs font-medium text-white hover:bg-blue-700 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
            >
              <FileText className="h-4 w-4" />
              <span>Importar Cronograma (PDF)</span>
            </button>

            <input
              ref={fileInputRef}
              type="file"
              accept="application/json,.json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {importError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {importError}
            </div>
          )}

          {importPreview && (
            <div className="rounded-xl border border-blue-200 bg-blue-50/70 p-4 dark:border-blue-900 dark:bg-blue-950/30">
              <h3 className="text-xs font-semibold text-blue-900 dark:text-blue-200">
                Confirmar importação de backup
              </h3>
              <p className="mt-1 text-xs text-blue-800 dark:text-blue-300">
                Arquivo com <strong className="font-semibold">{importPreview.cards.length}</strong>{' '}
                tarefas ({importPreview.cards.filter((c) => c.completed).length} concluídas) e{' '}
                {importPreview.simulados.length} simulado(s). Isso substituirá os dados atuais.
              </p>
              <div className="mt-3 flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => setImportPreview(null)}
                  className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                >
                  Cancelar
                </button>
                <button
                  type="button"
                  onClick={() => {
                    onRestoreBackup(importPreview);
                    setImportPreview(null);
                    onClose();
                  }}
                  className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
                >
                  Restaurar agora
                </button>
              </div>
            </div>
          )}

          {/* Automatic Backups Section */}
          <div className="space-y-3 border-t border-slate-200 pt-4 dark:border-slate-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="flex items-center gap-1.5 text-sm font-semibold text-slate-900 dark:text-white">
                  <History className="h-4 w-4 text-slate-500" />
                  <span>Backups Automáticos Locais</span>
                </h3>
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  {lastAutoBackupTime
                    ? `Último salvamento automático: ${new Date(
                        lastAutoBackupTime
                      ).toLocaleString('pt-BR')}`
                    : 'Pontos de restauração salvos automaticamente durante suas alterações.'}
                </p>
              </div>

              <button
                type="button"
                onClick={onCreateManualSnapshot}
                className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <Save className="h-3.5 w-3.5" />
                <span>Criar ponto agora</span>
              </button>
            </div>

            {autoBackups.length === 0 ? (
              <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                Os backups automáticos aparecerão aqui conforme você atualizar tarefas.
              </p>
            ) : (
              <div className="max-h-52 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                {autoBackups.map((snap) => (
                  <div
                    key={snap.id}
                    className="flex items-center justify-between gap-3 px-3.5 py-2.5 text-xs"
                  >
                    <div className="min-w-0">
                      <p className="font-medium text-slate-800 dark:text-slate-100">
                        {snap.reason}
                      </p>
                      <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                        {new Date(snap.createdAt).toLocaleString('pt-BR')} ·{' '}
                        {snap.completedCards}/{snap.totalCards} concluídas
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        onRestoreBackup(snap.data);
                        onClose();
                      }}
                      className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2.5 py-1 text-[11px] font-medium text-slate-700 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 shrink-0 cursor-pointer"
                    >
                      <RotateCcw className="h-3 w-3" />
                      <span>Restaurar</span>
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Reset Schedule Option */}
          <div className="border-t border-slate-200 pt-4 dark:border-slate-800">
            {!confirmReset ? (
              <div className="flex items-center justify-between">
                <span className="text-xs text-slate-500 dark:text-slate-400">
                  Deseja restaurar o cronograma original do PDF?
                </span>
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="text-xs font-medium text-rose-600 hover:text-rose-700 dark:text-rose-400 cursor-pointer"
                >
                  Restaurar padrão SEDUC-MA
                </button>
              </div>
            ) : (
              <div className="flex items-center justify-between gap-3 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2.5 dark:border-rose-900 dark:bg-rose-950/40">
                <span className="text-xs text-rose-800 dark:text-rose-200">
                  Isso restaurará todas as datas e cartões originais do PDF.
                </span>
                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="rounded px-2.5 py-1 text-xs font-medium text-slate-600 hover:bg-white dark:text-slate-300 cursor-pointer"
                  >
                    Cancelar
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onResetToDefault();
                      setConfirmReset(false);
                      onClose();
                    }}
                    className="rounded bg-rose-600 px-2.5 py-1 text-xs font-medium text-white hover:bg-rose-700 cursor-pointer"
                  >
                    Confirmar
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};
