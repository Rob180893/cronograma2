import React, { useEffect, useState } from 'react';
import { Check, Coffee, Minimize2, Pause, Play, RotateCcw, Sparkles, X } from 'lucide-react';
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
  unsavedSeconds: number;
  targetSeconds: number;
  pomodoroMinutes: number;
  onChangePomodoroMinutes: (mins: number) => void;
  countdownSeconds: number;
  onChangeCountdownSeconds: (secs: number) => void;
  linkedCard: StudyCard | null;
  availableCards: StudyCard[];
  onSelectCard: (cardId: string | null) => void;
  onToggleRun: () => void;
  onSaveSession: () => void;
  onReset: () => void;
  activeBreakEnabled: boolean;
  onToggleActiveBreakEnabled: (enabled: boolean) => void;
  continuousStudySeconds: number;
  activeBreakThresholdSeconds: number;
  activeBreakSuggested: boolean;
  isBreakActive: boolean;
  breakRunning: boolean;
  breakSecondsRemaining: number;
  onStartBreak: () => void;
  onToggleBreakRun: () => void;
  onFinishBreak: (resumeStudy: boolean) => void;
  onDismissBreakSuggestion: () => void;
}

function getActiveStretchPrompt(remainingSeconds: number): {
  step: string;
  instruction: string;
} {
  if (remainingSeconds > 200) {
    return {
      step: 'Passo 1 de 3 · Pescoço e ombros',
      instruction:
        'Levante-se da cadeira, gire os ombros devagar para trás e incline o pescoço suavemente para cada lado.',
    };
  }
  if (remainingSeconds > 100) {
    return {
      step: 'Passo 2 de 3 · Costas e punhos',
      instruction:
        'Estique os braços acima da cabeça, alongue a coluna e faça movimentos leves com os punhos e dedos.',
    };
  }
  return {
    step: 'Passo 3 de 3 · Respiração e visão',
    instruction:
      'Beba um gole de água, respire fundo e olhe para um ponto distante para descansar os olhos da tela.',
  };
}

export const StudyTimer: React.FC<StudyTimerProps> = ({
  isOpen,
  onClose,
  mode,
  onChangeMode,
  isRunning,
  elapsedSeconds,
  unsavedSeconds,
  targetSeconds,
  pomodoroMinutes,
  onChangePomodoroMinutes,
  countdownSeconds,
  onChangeCountdownSeconds,
  linkedCard,
  availableCards,
  onSelectCard,
  onToggleRun,
  onSaveSession,
  onReset,
  activeBreakEnabled,
  onToggleActiveBreakEnabled,
  continuousStudySeconds,
  activeBreakThresholdSeconds,
  activeBreakSuggested,
  isBreakActive,
  breakRunning,
  breakSecondsRemaining,
  onStartBreak,
  onToggleBreakRun,
  onFinishBreak,
  onDismissBreakSuggestion,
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

  const secondsUntilBreak = Math.max(0, activeBreakThresholdSeconds - continuousStudySeconds);

  // Guided 5-minute Active Break Screen
  if (isBreakActive) {
    const stretch = getActiveStretchPrompt(breakSecondsRemaining);
    const breakProgressPct = Math.min(
      100,
      Math.round(((300 - breakSecondsRemaining) / 300) * 100)
    );
    return (
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Pausa ativa de alongamento"
        className="fixed inset-0 z-[100] flex items-center justify-center bg-slate-950/75 p-4 backdrop-blur-sm"
      >
        <div className="w-full max-w-md rounded-2xl border border-emerald-200/80 bg-white p-6 text-center shadow-2xl dark:border-emerald-800/70 dark:bg-slate-900">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-100 text-emerald-700 dark:bg-emerald-950/70 dark:text-emerald-300">
            <Coffee className="h-6 w-6" />
          </div>
          <h2 className="mt-3 font-display text-lg font-bold text-slate-900 dark:text-white">
            Pausa Ativa · Alongamento
          </h2>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Seu tempo de estudo ({formatDuration(elapsedSeconds)}) está pausado com segurança.
          </p>

          <div className="mt-5 rounded-xl border border-emerald-200/70 bg-emerald-50/70 py-5 dark:border-emerald-900/60 dark:bg-emerald-950/25">
            <div className="font-mono-tabular text-5xl font-bold tracking-tight text-emerald-800 dark:text-emerald-300">
              {formatDuration(breakSecondsRemaining)}
            </div>
            <div className="mx-auto mt-3 h-1.5 w-44 overflow-hidden rounded-full bg-emerald-200/80 dark:bg-emerald-950">
              <div
                className="h-full bg-emerald-600 dark:bg-emerald-400 transition-all"
                style={{ width: `${breakProgressPct}%` }}
              />
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-left dark:border-slate-800 dark:bg-slate-800/60">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold text-emerald-700 dark:text-emerald-400">
              <Sparkles className="h-3.5 w-3.5" />
              <span>{stretch.step}</span>
            </div>
            <p className="mt-1 text-xs leading-relaxed text-slate-700 dark:text-slate-200">
              {stretch.instruction}
            </p>
          </div>

          <div className="mt-5 flex flex-col gap-2">
            <button
              type="button"
              onClick={() => onFinishBreak(true)}
              className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 text-sm font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 cursor-pointer"
            >
              <Play className="h-4 w-4" />
              <span>Concluir pausa e retomar estudo</span>
            </button>

            <div className="grid grid-cols-2 gap-2">
              <button
                type="button"
                onClick={onToggleBreakRun}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                {breakRunning ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{breakRunning ? 'Pausar' : 'Retomar'}</span>
              </button>
              <button
                type="button"
                onClick={() => onFinishBreak(false)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
              >
                <span>Voltar ao cronômetro</span>
              </button>
            </div>
          </div>
        </div>
      </div>
    );
  }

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

        {/* Visual Active Break Reminder after 50 minutes of continuous study */}
        {activeBreakSuggested && (
          <div
            role="alert"
            onClick={(e) => e.stopPropagation()}
            className="mt-7 w-full max-w-md rounded-2xl border border-emerald-400/40 bg-emerald-950/85 p-4 text-left shadow-2xl backdrop-blur-md"
          >
            <div className="flex items-start gap-3">
              <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-300">
                <Coffee className="h-4.5 w-4.5" />
              </div>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-white">
                  50 minutos de estudo contínuo!
                </p>
                <p className="mt-0.5 text-xs leading-relaxed text-emerald-100/85">
                  Sugestão: faça uma pausa ativa com alongamento de 5 minutos para manter o foco.
                </p>
                <div className="mt-3 flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={onStartBreak}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3 py-1.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 cursor-pointer"
                  >
                    <Coffee className="h-3.5 w-3.5" />
                    <span>Iniciar alongamento (5 min)</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDismissBreakSuggestion}
                    className="rounded-lg border border-white/20 px-3 py-1.5 text-xs font-medium text-white/80 hover:bg-white/10 cursor-pointer"
                  >
                    Continuar estudando
                  </button>
                </div>
              </div>
            </div>
          </div>
        )}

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

          {/* Active Break Reminder Banner when paused/stopped after 50 min */}
          {activeBreakSuggested && (
            <div
              role="alert"
              className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3.5 dark:border-emerald-800 dark:bg-emerald-950/40"
            >
              <div className="flex items-start gap-2.5">
                <Coffee className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600 dark:text-emerald-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-100">
                    50 minutos de estudo contínuo concluídos!
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-800 dark:text-emerald-200/90">
                    Faça um alongamento de 5 minutos antes de continuar.
                  </p>
                  <div className="mt-2.5 flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={onStartBreak}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-emerald-600 px-3 py-1.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 cursor-pointer"
                    >
                      <Coffee className="h-3.5 w-3.5" />
                      <span>Iniciar alongamento (5 min)</span>
                    </button>
                    <button
                      type="button"
                      onClick={onDismissBreakSuggestion}
                      className="rounded-lg border border-emerald-300 bg-white px-2.5 py-1.5 text-[11px] font-medium text-emerald-800 hover:bg-emerald-100 dark:border-emerald-800 dark:bg-slate-900 dark:text-emerald-300 cursor-pointer"
                    >
                      Dispensar
                    </button>
                  </div>
                </div>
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
            {activeBreakEnabled && !activeBreakSuggested && (
              <div className="mt-1.5 flex items-center justify-center gap-1 text-[11px] text-emerald-700 dark:text-emerald-400">
                <Coffee className="h-3 w-3" />
                <span>
                  {continuousStudySeconds > 0
                    ? `Pausa ativa sugerida em ${formatDuration(secondsUntilBreak)}`
                    : 'Pausa ativa de 5 min sugerida após 50 min contínuos'}
                </span>
              </div>
            )}
            {isCountdown && (
              <div className="mx-auto mt-4 h-1.5 w-48 overflow-hidden rounded-full bg-slate-200 dark:bg-slate-800">
                <div
                  className="h-full bg-blue-600 dark:bg-blue-500 transition-all"
                  style={{ width: `${progressPct}%` }}
                />
              </div>
            )}
          </div>

          {/* Prompt to save paused time */}
          {elapsedSeconds > 0 && unsavedSeconds > 0 && (
            <div className="rounded-xl border border-emerald-300 bg-emerald-50/90 p-3.5 dark:border-emerald-800/80 dark:bg-emerald-950/40">
              <div className="flex flex-col gap-2.5 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0">
                  <p className="text-xs font-semibold text-emerald-950 dark:text-emerald-100">
                    Deseja salvar {formatDuration(unsavedSeconds)}?
                  </p>
                  <p className="mt-0.5 text-[11px] text-emerald-800/90 dark:text-emerald-200/85">
                    {linkedCard
                      ? `Será somado em “${linkedCard.title || linkedCard.kindLabel}” e em Desempenho.`
                      : 'Será registrado em Desempenho (Sessão avulsa).'}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={onSaveSession}
                  className="inline-flex h-9 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-semibold text-white hover:bg-emerald-700 dark:bg-emerald-500 dark:hover:bg-emerald-600 cursor-pointer"
                >
                  <Check className="h-3.5 w-3.5" />
                  <span>Salvar tempo</span>
                </button>
              </div>
            </div>
          )}

          {elapsedSeconds > 0 && unsavedSeconds === 0 && (
            <div className="flex items-center gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs font-medium text-emerald-800 dark:border-emerald-800/70 dark:bg-emerald-950/30 dark:text-emerald-300">
              <Check className="h-4 w-4 shrink-0" />
              <span>Tempo deste ciclo já salvo automaticamente.</span>
            </div>
          )}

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

          {/* Active Break Toggle */}
          <label className="flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50/70 px-3 py-2 text-xs text-slate-700 dark:border-slate-800 dark:bg-slate-800/40 dark:text-slate-300 cursor-pointer">
            <input
              type="checkbox"
              checked={activeBreakEnabled}
              onChange={(e) => onToggleActiveBreakEnabled(e.target.checked)}
              className="h-4 w-4 rounded border-slate-300 text-emerald-600 focus:ring-emerald-500 dark:border-slate-600 dark:bg-slate-800"
            />
            <span>Sugerir alongamento (5 min) após 50 min de estudo contínuo</span>
          </label>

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
              onClick={onReset}
              aria-label="Zerar cronômetro"
              className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3.5 text-sm font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
            >
              <RotateCcw className="h-4 w-4" />
              <span>Zerar</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
