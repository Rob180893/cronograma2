import React, { useEffect, useState } from 'react';
import { Minimize2, Pause, Play, RotateCcw, Save, X } from 'lucide-react';
import { StudyCard } from '../types/schedule';
import { formatDuration } from '../utils/dateUtils';

export type TimerMode = 'pomodoro' | 'stopwatch' | 'countdown';

interface StudyTimerProps {
  isOpen: boolean;
  onClose: () => void;
  mode: TimerMode;
  onChangeMode: (m: TimerMode) => void;
  isRunning: boolean;
  elapsedSeconds: number;
  targetSeconds: number;
  pomodoroMinutes: number;
  onChangePomodoroMinutes: (mins: number) => void;
  countdownSeconds: number;
  onChangeCountdownSeconds: (secs: number) => void;
  linkedCard: StudyCard | null;
  availableCards: StudyCard[];
  onSelectCard: (cardId: string | null) => void;
  onToggleRun: () => void;
  onReset: () => void;
  onSaveSession: () => void;
}

export const StudyTimer: React.FC<StudyTimerProps> = ({
  isOpen,
  onClose,
  mode,
  onChangeMode,
  isRunning,
  elapsedSeconds,
  targetSeconds,
  pomodoroMinutes,
  onChangePomodoroMinutes,
  countdownSeconds,
  onChangeCountdownSeconds,
  linkedCard,
  availableCards,
  onSelectCard,
  onToggleRun,
  onReset,
  onSaveSession,
}) => {
  const [controlsAwake, setControlsAwake] = useState(false);

  useEffect(() => {
    if (!isOpen || !isRunning) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [isOpen, isRunning, onClose]);

  useEffect(() => {
    if (!controlsAwake) return;
    const id = window.setTimeout(() => setControlsAwake(false), 3000);
    return () => window.clearTimeout(id);
  }, [controlsAwake]);

  if (!isOpen) return null;

  const isCountdown = mode !== 'stopwatch';
  const remaining = Math.max(0, targetSeconds - elapsedSeconds);
  const displaySeconds = isCountdown ? remaining : elapsedSeconds;
  const progressPct = isCountdown
    ? Math.min(100, Math.round((elapsedSeconds / Math.max(1, targetSeconds)) * 100))
    : 0;

  const cdHours = Math.floor(countdownSeconds / 3600);
  const cdMinutes = Math.floor((countdownSeconds % 3600) / 60);
  const cdSeconds = countdownSeconds % 60;

  const updateCountdownPart = (h: number, m: number, s: number) => {
    const safeH = Math.min(23, Math.max(0, Math.floor(Number.isFinite(h) ? h : 0)));
    const safeM = Math.min(59, Math.max(0, Math.floor(Number.isFinite(m) ? m : 0)));
    const safeS = Math.min(59, Math.max(0, Math.floor(Number.isFinite(s) ? s : 0)));
    onChangeCountdownSeconds(safeH * 3600 + safeM * 60 + safeS);
  };

  // Distraction-free Pure Black Watermark Focus Screen when running
  if (isRunning) {
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Cronômetro em modo foco tela cheia"
        onMouseMove={() => setControlsAwake(true)}
        onTouchStart={() => setControlsAwake(true)}
        onClick={() => setControlsAwake(true)}
        className="fixed inset-0 z-[100] flex h-dvh w-screen flex-col items-center justify-center bg-black p-6 select-none"
      >
        <div className="flex flex-col items-center text-center">
          <div
            className="font-mono-tabular text-[clamp(4.25rem,17vw,11.5rem)] font-bold leading-none tracking-tight text-white/[0.16]"
            aria-live="off"
          >
            {formatDuration(displaySeconds)}
          </div>

          {linkedCard && (
            <p className="mt-4 max-w-md truncate text-xs font-medium text-white/[0.18]">
              {linkedCard.subjectLabel} · {linkedCard.title || linkedCard.kindLabel}
            </p>
          )}
        </div>

        {/* Whisper-quiet controls near the bottom; softly brighten on hover/tap */}
        <div
          className={`fixed bottom-8 pb-[env(safe-area-inset-bottom,0px)] flex flex-wrap items-center justify-center gap-4 px-4 transition-opacity duration-300 ${
            controlsAwake ? 'opacity-85' : 'opacity-20 hover:opacity-85 focus-within:opacity-85'
          }`}
        >
          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onToggleRun();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white/80 hover:border-white/30 hover:text-white cursor-pointer"
          >
            <Pause className="h-3.5 w-3.5" />
            <span>Pausar</span>
          </button>

          {elapsedSeconds >= 5 && (
            <button
              type="button"
              onClick={(e) => {
                e.stopPropagation();
                onSaveSession();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white/80 hover:border-white/30 hover:text-white cursor-pointer"
            >
              <Save className="h-3.5 w-3.5" />
              <span>Salvar tempo</span>
            </button>
          )}

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onReset();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white/80 hover:border-white/30 hover:text-white cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Zerar</span>
          </button>

          <button
            type="button"
            onClick={(e) => {
              e.stopPropagation();
              onClose();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg border border-white/15 px-3.5 py-2 text-xs font-medium text-white/80 hover:border-white/30 hover:text-white cursor-pointer"
          >
            <Minimize2 className="h-3.5 w-3.5" />
            <span>Minimizar</span>
          </button>
        </div>
      </div>
    );
  }

  const canStart = mode === 'stopwatch' || targetSeconds > 0;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="timer-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-2 sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[92dvh] w-full max-w-md flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <h2
            id="timer-modal-title"
            className="font-display text-base font-semibold text-slate-900 dark:text-white"
          >
            Cronômetro de Estudos
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar cronômetro"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-4 p-4 sm:space-y-5 sm:p-5">
          {/* Mode Tabs */}
          <div className="grid grid-cols-3 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {(
              [
                ['pomodoro', 'Pomodoro'],
                ['stopwatch', 'Livre'],
                ['countdown', 'Regressivo'],
              ] as [TimerMode, string][]
            ).map(([m, label]) => (
              <button
                key={m}
                type="button"
                onClick={() => onChangeMode(m)}
                className={`rounded-md py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                  mode === m
                    ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                    : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-slate-100'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          {/* Pomodoro Preset Selector */}
          {mode === 'pomodoro' && (
            <div className="flex items-center justify-center gap-2">
              {[25, 45, 50, 60].map((mins) => (
                <button
                  key={mins}
                  type="button"
                  onClick={() => onChangePomodoroMinutes(mins)}
                  className={`rounded-md border px-2.5 py-1 font-mono-tabular text-xs font-medium transition-colors cursor-pointer ${
                    pomodoroMinutes === mins
                      ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-300'
                      : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                  }`}
                >
                  {mins}m
                </button>
              ))}
            </div>
          )}

          {/* Editable Countdown Controls */}
          {mode === 'countdown' && (
            <div className="space-y-3">
              <div className="grid grid-cols-3 gap-2">
                <div>
                  <label
                    htmlFor="cd-hours"
                    className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Horas
                  </label>
                  <input
                    id="cd-hours"
                    type="number"
                    min={0}
                    max={23}
                    value={cdHours}
                    onChange={(e) =>
                      updateCountdownPart(Number(e.target.value), cdMinutes, cdSeconds)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-center font-mono-tabular text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cd-minutes"
                    className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Minutos
                  </label>
                  <input
                    id="cd-minutes"
                    type="number"
                    min={0}
                    max={59}
                    value={cdMinutes}
                    onChange={(e) =>
                      updateCountdownPart(cdHours, Number(e.target.value), cdSeconds)
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-center font-mono-tabular text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
                <div>
                  <label
                    htmlFor="cd-seconds"
                    className="mb-1 block text-[11px] font-medium text-slate-600 dark:text-slate-400"
                  >
                    Segundos
                  </label>
                  <input
                    id="cd-seconds"
                    type="number"
                    min={0}
                    max={59}
                    value={cdSeconds}
                    onChange={(e) =>
                      updateCountdownPart(cdHours, cdMinutes, Number(e.target.value))
                    }
                    className="h-9 w-full rounded-lg border border-slate-200 bg-white px-2.5 text-center font-mono-tabular text-sm text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  />
                </div>
              </div>

              <div className="flex items-center justify-center gap-2">
                {[
                  { label: '15m', secs: 15 * 60 },
                  { label: '30m', secs: 30 * 60 },
                  { label: '1h', secs: 60 * 60 },
                  { label: '2h', secs: 120 * 60 },
                  { label: '4h', secs: 240 * 60 },
                ].map((preset) => (
                  <button
                    key={preset.label}
                    type="button"
                    onClick={() => onChangeCountdownSeconds(preset.secs)}
                    className={`rounded-md border px-2.5 py-1 font-mono-tabular text-xs font-medium transition-colors cursor-pointer ${
                      countdownSeconds === preset.secs
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-blue-950/60 dark:text-blue-300'
                        : 'border-slate-200 text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:text-slate-300 dark:hover:bg-slate-800'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            </div>
          )}

          {/* Main Digital Readout */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 py-7 text-center dark:border-slate-800 dark:bg-slate-950/60">
            <div className="font-mono-tabular text-5xl font-bold tracking-tight text-slate-900 dark:text-white">
              {formatDuration(displaySeconds)}
            </div>
            <div className="mt-2 text-xs text-slate-500 dark:text-slate-400">
              {isCountdown
                ? `Decorrido: ${formatDuration(elapsedSeconds)}`
                : 'Contagem progressiva contínua'}
            </div>
            {isCountdown && (
              <div className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-blue-600 dark:bg-blue-500 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Linked Card Selector */}
          <div>
            <label
              htmlFor="timer-card-select"
              className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300"
            >
              Vincular tempo à atividade (opcional)
            </label>
            <select
              id="timer-card-select"
              value={linkedCard?.id || ''}
              onChange={(e) => onSelectCard(e.target.value || null)}
              className="h-10 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 focus:border-blue-500 focus:outline-none dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
            >
              <option value="">Sessão avulsa (sem cartão vinculado)</option>
              {availableCards.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.date.slice(5).split('-').reverse().join('/')} · {c.subjectLabel} —{' '}
                  {c.title || c.kindLabel}
                </option>
              ))}
            </select>
          </div>

          {/* Controls */}
          <div className="flex items-center justify-center gap-2.5">
            <button
              type="button"
              disabled={!canStart}
              onClick={onToggleRun}
              className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 text-sm font-medium text-white hover:bg-emerald-700 disabled:opacity-40 dark:bg-emerald-500 dark:hover:bg-emerald-600 cursor-pointer disabled:cursor-not-allowed"
            >
              <Play className="h-4 w-4" />
              <span>{elapsedSeconds > 0 ? 'Continuar' : 'Iniciar'}</span>
            </button>

            <button
              type="button"
              onClick={onSaveSession}
              disabled={elapsedSeconds < 5}
              title="Registrar tempo estudado no histórico e no cartão"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer disabled:cursor-not-allowed"
            >
              <Save className="h-4 w-4" />
              <span>Salvar</span>
            </button>

            <button
              type="button"
              onClick={onReset}
              aria-label="Zerar cronômetro"
              className="inline-flex h-10 w-10 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
