import React, { useEffect, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import {
  Check,
  ChevronDown,
  Cloud,
  CloudAlert,
  FileUp,
  Layers,
  LogIn,
  PanelLeftClose,
  PanelLeftOpen,
  Pencil,
  Plus,
  RefreshCw,
  X,
} from 'lucide-react';
import { CloudSyncStatus } from '../services/cloudSync';
import { PWAInstallButton } from './PWAInstallButton';

export type ActiveView = 'schedule' | 'dashboard';

interface TopBarProps {
  scheduleTitle: string;
  schedulesCount: number;
  onUpdateScheduleTitle: (title: string) => void;
  onOpenSchedules: () => void;
  onOpenNewSchedule: () => void;
  onOpenImportPdfNew: () => void;
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  onOpenCalendar: () => void;
  onOpenBackup: () => void;
  onOpenNewTask: () => void;
  isSidebarOpen: boolean;
  onToggleSidebar: () => void;
  cloudUser: User | null;
  cloudSyncStatus: CloudSyncStatus;
  onOpenAccount: () => void;
}

export const TopBar: React.FC<TopBarProps> = ({
  scheduleTitle,
  schedulesCount,
  onUpdateScheduleTitle,
  onOpenSchedules,
  onOpenNewSchedule,
  onOpenImportPdfNew,
  activeView,
  onSelectView,
  onOpenCalendar,
  onOpenBackup,
  onOpenNewTask,
  isSidebarOpen,
  onToggleSidebar,
  cloudUser,
  cloudSyncStatus,
  onOpenAccount,
}) => {
  const [isEditingTitle, setIsEditingTitle] = useState(false);
  const [draftTitle, setDraftTitle] = useState(scheduleTitle);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDraftTitle(scheduleTitle);
  }, [scheduleTitle]);

  useEffect(() => {
    if (isEditingTitle) {
      inputRef.current?.focus();
      inputRef.current?.select();
    }
  }, [isEditingTitle]);

  const commitTitle = () => {
    const trimmed = draftTitle.trim();
    if (trimmed && trimmed !== scheduleTitle) {
      onUpdateScheduleTitle(trimmed);
    } else {
      setDraftTitle(scheduleTitle);
    }
    setIsEditingTitle(false);
  };

  const cancelEdit = () => {
    setDraftTitle(scheduleTitle);
    setIsEditingTitle(false);
  };

  return (
    <header className="border-b border-slate-200/80 bg-white/95 backdrop-blur-sm dark:border-slate-800 dark:bg-slate-900/95">
      <div className="mx-auto flex max-w-[1680px] items-center justify-between gap-1.5 sm:gap-4 px-2.5 pt-[max(1.15rem,env(safe-area-inset-top))] pb-3 sm:px-6">
        {/* Zone 1: Sidebar Toggle + Schedule Switcher & Editable Title */}
        <div className="flex items-center gap-1.5 sm:gap-2 min-w-0">
          <button
            type="button"
            onClick={onToggleSidebar}
            title={isSidebarOpen ? 'Recolher barra lateral' : 'Abrir barra lateral de controles'}
            aria-label={isSidebarOpen ? 'Recolher barra lateral' : 'Abrir barra lateral'}
            aria-expanded={isSidebarOpen}
            className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white transition-colors cursor-pointer"
          >
            {isSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          {isEditingTitle ? (
            <div className="flex flex-1 items-center gap-1 min-w-0 max-w-xs sm:max-w-sm">
              <input
                ref={inputRef}
                type="text"
                value={draftTitle}
                onChange={(e) => setDraftTitle(e.target.value)}
                onBlur={commitTitle}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    commitTitle();
                  } else if (e.key === 'Escape') {
                    e.preventDefault();
                    cancelEdit();
                  }
                }}
                maxLength={60}
                aria-label="Nome do cronograma"
                className="h-8 min-w-0 flex-1 rounded-lg border border-blue-500 bg-white px-2.5 font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 focus:outline-none focus:ring-2 focus:ring-blue-500/25 dark:border-blue-400 dark:bg-slate-800 dark:text-white"
              />
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={commitTitle}
                aria-label="Salvar nome do cronograma"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-emerald-600 hover:bg-emerald-50 dark:text-emerald-400 dark:hover:bg-emerald-950/50 cursor-pointer"
              >
                <Check className="h-4 w-4" />
              </button>
              <button
                type="button"
                onMouseDown={(e) => e.preventDefault()}
                onClick={cancelEdit}
                aria-label="Cancelar edição do nome"
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-md text-slate-400 hover:bg-slate-100 hover:text-slate-600 dark:hover:bg-slate-800 dark:hover:text-slate-200 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <div className="group flex items-center gap-1 sm:gap-1.5 min-w-0">
            <span className="hidden xl:inline-flex items-center gap-1.5 pr-2.5 mr-0.5 border-r border-slate-200 dark:border-slate-700 shrink-0">
              <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-xs">
                <Layers className="h-3.5 w-3.5" />
              </span>
              <span className="font-display text-sm font-bold tracking-tight text-sky-700 dark:text-sky-300">
                AgendaAtiva
              </span>
            </span>
            <button
              type="button"
              onClick={onOpenSchedules}
              title="Trocar ou gerenciar cronogramas"
              className="inline-flex items-center gap-1.5 sm:gap-2 rounded-xl px-1.5 sm:px-2 py-1 -ml-1 xl:ml-0 hover:bg-sky-50/80 dark:hover:bg-slate-800 transition-colors min-w-0 cursor-pointer"
            >
              <span className="flex xl:hidden h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-lg bg-gradient-to-br from-sky-500 to-indigo-600 text-white shadow-xs">
                <Layers className="h-3.5 w-3.5" />
              </span>
              <span className="font-display text-sm sm:text-lg font-bold tracking-tight text-slate-900 dark:text-white truncate max-w-[74px] sm:max-w-[150px] xl:max-w-[210px]">
                {scheduleTitle}
              </span>
              {schedulesCount > 1 && (
                <span className="shrink-0 rounded-md bg-sky-100 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-sky-700 dark:bg-sky-950/60 dark:text-sky-300">
                  {schedulesCount}
                </span>
              )}
              <ChevronDown className="h-3.5 w-3.5 shrink-0 text-slate-400 dark:text-slate-500" />
            </button>
            <button
              type="button"
              onClick={() => setIsEditingTitle(true)}
              title="Renomear cronograma atual"
              aria-label="Renomear cronograma atual"
              className="inline-flex h-6 w-6 sm:h-7 sm:w-7 shrink-0 items-center justify-center rounded-md text-slate-400 opacity-75 sm:opacity-50 sm:group-hover:opacity-100 hover:bg-slate-100 hover:text-slate-700 dark:text-slate-500 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-opacity cursor-pointer"
            >
              <Pencil className="h-3.5 w-3.5" />
            </button>
            <button
              type="button"
              onClick={onOpenNewSchedule}
              title="Criar um novo cronograma"
              aria-label="Criar novo cronograma"
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-indigo-500 to-violet-600 px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white shadow-xs hover:from-indigo-600 hover:to-violet-700 active:scale-[0.98] dark:from-indigo-500 dark:to-violet-600 dark:hover:from-indigo-400 dark:hover:to-violet-500 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Novo cronograma</span>
              <span className="lg:hidden">Novo</span>
            </button>
            <button
              type="button"
              onClick={onOpenImportPdfNew}
              title="Criar novo cronograma importando de um PDF"
              aria-label="Criar novo cronograma de importação de PDF"
              className="inline-flex items-center gap-1 rounded-lg bg-gradient-to-r from-emerald-500 to-teal-600 px-2 sm:px-2.5 py-1 sm:py-1.5 text-[11px] sm:text-xs font-semibold text-white shadow-xs hover:from-emerald-600 hover:to-teal-700 active:scale-[0.98] dark:from-emerald-500 dark:to-teal-600 dark:hover:from-emerald-400 dark:hover:to-teal-500 transition-all whitespace-nowrap shrink-0 cursor-pointer"
            >
              <FileUp className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className="hidden lg:inline">Importar PDF</span>
              <span className="lg:hidden">PDF</span>
            </button>
            </div>
          )}
        </div>

        {/* Zone 2: 4 concise single-line text navigation links */}
        <nav
          aria-label="Navegação principal"
          className="hidden md:flex items-center gap-6 text-sm font-medium"
        >
          <button
            type="button"
            onClick={() => onSelectView('schedule')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeView === 'schedule'
                ? 'border-sky-500 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300'
            }`}
          >
            Cronograma
          </button>
          <button
            type="button"
            onClick={() => onSelectView('dashboard')}
            className={`py-1 transition-colors whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
              activeView === 'dashboard'
                ? 'border-sky-500 text-sky-700 dark:border-sky-400 dark:text-sky-300'
                : 'border-transparent text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300'
            }`}
          >
            Desempenho
          </button>
          <button
            type="button"
            onClick={onOpenCalendar}
            className="py-1 border-b-2 border-transparent text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Google Calendar
          </button>
          <button
            type="button"
            onClick={onOpenBackup}
            className="py-1 border-b-2 border-transparent text-slate-600 hover:text-sky-700 dark:text-slate-400 dark:hover:text-sky-300 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Backup
          </button>
        </nav>

        {/* Zone 3: Install, Account Login & Primary CTA */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            onClick={onOpenAccount}
            title={
              cloudUser
                ? `Conta conectada (${cloudUser.email || 'Google'})`
                : 'Entrar com Google para salvar na nuvem'
            }
            aria-label={cloudUser ? 'Gerenciar conta e nuvem' : 'Entrar com Google'}
            className={`inline-flex items-center gap-1.5 rounded-xl border px-2.5 py-1.5 sm:py-2 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
              cloudUser
                ? cloudSyncStatus === 'error'
                  ? 'border-rose-300 bg-rose-50 text-rose-700 hover:bg-rose-100 dark:border-rose-800 dark:bg-rose-950/40 dark:text-rose-300'
                  : 'border-emerald-300 bg-emerald-50/80 text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800/70 dark:bg-emerald-950/40 dark:text-emerald-300 dark:hover:bg-emerald-950/70'
                : 'border-slate-200 bg-white text-slate-700 hover:border-sky-300 hover:bg-sky-50/70 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700'
            }`}
          >
            {cloudUser ? (
              <>
                {cloudSyncStatus === 'syncing' ? (
                  <RefreshCw className="h-3.5 w-3.5 animate-spin text-sky-600 dark:text-sky-400 shrink-0" />
                ) : cloudSyncStatus === 'error' ? (
                  <CloudAlert className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400 shrink-0" />
                ) : cloudUser.photoURL ? (
                  <img
                    src={cloudUser.photoURL}
                    alt=""
                    referrerPolicy="no-referrer"
                    className="h-4 w-4 rounded-full object-cover shrink-0"
                  />
                ) : (
                  <Cloud className="h-3.5 w-3.5 text-emerald-600 dark:text-emerald-400 shrink-0" />
                )}
                <span className="hidden xl:inline max-w-[96px] truncate">
                  {cloudUser.displayName?.split(' ')[0] || 'Conta'}
                </span>
                <span className="xl:hidden hidden sm:inline">Nuvem</span>
              </>
            ) : (
              <>
                <LogIn className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Entrar</span>
              </>
            )}
          </button>
          <button
            type="button"
            onClick={onOpenNewTask}
            className="inline-flex items-center gap-1 sm:gap-1.5 rounded-xl bg-gradient-to-r from-sky-500 to-blue-600 px-2.5 sm:px-4 py-1.5 sm:py-2 text-xs sm:text-sm font-semibold text-white shadow-xs hover:from-sky-600 hover:to-blue-700 active:scale-[0.98] dark:from-sky-500 dark:to-indigo-600 dark:hover:from-sky-400 dark:hover:to-indigo-500 transition-all whitespace-nowrap shrink-0 cursor-pointer focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-sky-500"
          >
            <Plus className="h-3.5 w-3.5 sm:h-4 sm:w-4" aria-hidden="true" />
            <span>Nova Tarefa</span>
          </button>
        </div>
      </div>

      {/* Mobile compact navigation row */}
      <nav
        aria-label="Navegação mobile"
        className="flex md:hidden items-center justify-between gap-1 overflow-x-auto border-t border-slate-200 px-3 py-1.5 text-[11px] font-medium dark:border-slate-800"
      >
        <button
          type="button"
          onClick={() => onSelectView('schedule')}
          className={`px-1.5 py-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
            activeView === 'schedule'
              ? 'border-sky-500 text-sky-700 dark:border-sky-400 dark:text-sky-300'
              : 'border-transparent text-slate-600 dark:text-slate-400'
          }`}
        >
          Cronograma
        </button>
        <button
          type="button"
          onClick={() => onSelectView('dashboard')}
          className={`px-1.5 py-1.5 whitespace-nowrap shrink-0 cursor-pointer border-b-2 ${
            activeView === 'dashboard'
              ? 'border-sky-500 text-sky-700 dark:border-sky-400 dark:text-sky-300'
              : 'border-transparent text-slate-600 dark:text-slate-400'
          }`}
        >
          Desempenho
        </button>
        <button
          type="button"
          onClick={onOpenCalendar}
          className="px-1.5 py-1.5 text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Google Calendar
        </button>
        <button
          type="button"
          onClick={onOpenBackup}
          className="px-1.5 py-1.5 text-slate-600 dark:text-slate-400 whitespace-nowrap shrink-0 cursor-pointer"
        >
          Backup
        </button>
      </nav>
    </header>
  );
};
