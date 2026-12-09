import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Bell, RotateCcw, X } from 'lucide-react';
import {
  AutoBackupSnapshot,
  CalendarEventItem,
  CustomDiscipline,
  DisciplineColorKey,
  NotificationSettings,
  RecurrenceDays,
  ScheduleBackupPayload,
  SimuladoScore,
  StudyCard,
  StudySchedule,
  StudySessionLog,
  SUBJECT_META,
  SubjectKey,
} from './types/schedule';
import {
  addDaysIso,
  formatDateFull,
  formatHoursMinutes,
  getDayIndexMonFirst,
  getMondayOfWeek,
  getTodayIso,
  getWeekDates,
  getWeeksRange,
} from './utils/dateUtils';
import {
  buildBackupPayload,
  createAutoBackupSnapshot,
  createBlankSchedule,
  createExampleGuideSchedule,
  DEFAULT_SCHEDULE_TITLE,
  downloadCsvFile,
  downloadJsonFile,
  loadAutoBackups,
  loadNotificationSettings,
  loadSchedulesState,
  loadTheme,
  saveNotificationSettings,
  saveSchedulesState,
  saveTheme,
} from './services/storageBackup';
import {
  accountSignIn,
  emailSignIn,
  emailSignUp,
  getAccessToken,
  googleLogout,
  googleSignIn,
  initGoogleAuth,
  linkPasswordToCurrentAccount,
  refreshCurrentUser,
  resendAccountVerification,
  sendAccountPasswordReset,
} from './services/googleAuth';
import {
  CloudSyncStatus,
  deleteScheduleFromCloud,
  formatCloudErrorMessage,
  hydrateAndMergeCloudData,
  scheduleContentSignature,
  subscribeToCloudSync,
  syncScheduleToCloud,
  syncUserPreferencesToCloud,
} from './services/cloudSync';
import {
  deleteCalendarEvent,
  fetchWeekCalendarEvents,
  upsertStudyCardToCalendar,
} from './services/googleCalendar';
import { ActiveView, TopBar } from './components/TopBar';
import { ToolsBar } from './components/ToolsBar';
import { KindFilter, WorkspaceSidebar } from './components/WorkspaceSidebar';
import { WeeklyTable } from './components/WeeklyTable';
import { TaskModal, AutoRevisionSpec } from './components/TaskModal';
import { CompleteTaskModal } from './components/CompleteTaskModal';
import { RecurringRevisionModal } from './components/RecurringRevisionModal';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { StudyTimer, TimerMode } from './components/StudyTimer';
import { TimerSwitchConfirmModal } from './components/TimerSwitchConfirmModal';
import { NotificationsPanel } from './components/NotificationsPanel';
import { GoogleCalendarPanel } from './components/GoogleCalendarPanel';
import { CloudAccountModal } from './components/CloudAccountModal';
import { BackupModal } from './components/BackupModal';
import { ScheduleManagerModal, ScheduleModalMode } from './components/ScheduleManagerModal';
import { ImportPdfModal, PdfImportDestination } from './components/ImportPdfModal';
import { CopyWeekModal } from './components/CopyWeekModal';
import { DisciplineManagerModal } from './components/DisciplineManagerModal';
import { DisciplineDetailModal, DisciplineSelection } from './components/DisciplineDetailModal';
import { RecalculateScheduleModal } from './components/RecalculateScheduleModal';
import { RecalculateResult } from './services/scheduleRecalculator';
import { OfflineIndicator } from './components/OfflineIndicator';
import { enterImmersiveMode, exitImmersiveMode } from './utils/nativeFullscreen';

function playTimerChime() {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    osc.type = 'sine';
    osc.frequency.setValueAtTime(660, ctx.currentTime);
    osc.frequency.exponentialRampToValueAtTime(880, ctx.currentTime + 0.18);
    gain.gain.setValueAtTime(0.08, ctx.currentTime);
    gain.gain.exponentialRampToValueAtTime(0.001, ctx.currentTime + 0.6);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.6);
  } catch {
    // ignore audio restrictions
  }
}

const ACTIVE_BREAK_THRESHOLD_SECONDS = 50 * 60; // 50 minutes of continuous study
const ACTIVE_BREAK_DURATION_SECONDS = 5 * 60; // 5-minute stretch break
const RECALC_UNDO_STORAGE_KEY = 'agendaativa_recalc_undo_v1';

interface RecalcUndoSnapshot {
  scheduleId: string;
  cards: StudyCard[];
  selectedWeekIndex: number;
  createdAt: string;
}

function loadRecalcUndoSnapshot(): RecalcUndoSnapshot | null {
  try {
    const raw = localStorage.getItem(RECALC_UNDO_STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as RecalcUndoSnapshot;
    if (
      parsed &&
      typeof parsed.scheduleId === 'string' &&
      Array.isArray(parsed.cards)
    ) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export default function App() {
  const todayIso = getTodayIso();

  // Core Multi-Schedule Persistent State
  const [schedulesState, setSchedulesState] = useState<{
    schedules: StudySchedule[];
    activeScheduleId: string;
  }>(() => loadSchedulesState());

  const activeSchedule = useMemo(
    () =>
      schedulesState.schedules.find((s) => s.id === schedulesState.activeScheduleId) ||
      schedulesState.schedules[0],
    [schedulesState]
  );

  const scheduleTitle = activeSchedule.title;
  const cards = activeSchedule.cards;
  const simulados = activeSchedule.simulados;
  const sessionLogs = activeSchedule.sessionLogs;
  const customDisciplines = useMemo(
    () => activeSchedule.customDisciplines || [],
    [activeSchedule.customDisciplines]
  );

  const availableDisciplineLabels = useMemo(() => {
    const seen = new Set<string>();
    const defaultLabels = new Set(
      Object.values(SUBJECT_META).map((m) => m.label.toLowerCase())
    );
    const list: string[] = [];

    customDisciplines.forEach((d) => {
      const trimmed = d.name.trim();
      const key = trimmed.toLowerCase();
      if (trimmed && !seen.has(key) && !defaultLabels.has(key)) {
        seen.add(key);
        list.push(trimmed);
      }
    });

    cards.forEach((c) => {
      if (c.subject === 'personalizada') {
        const trimmed = (c.subjectLabel || '').trim();
        const key = trimmed.toLowerCase();
        if (trimmed && !seen.has(key) && !defaultLabels.has(key)) {
          seen.add(key);
          list.push(trimmed);
        }
      }
    });

    return list;
  }, [customDisciplines, cards]);

  const updateActiveSchedule = useCallback(
    (updater: (sched: StudySchedule) => StudySchedule) => {
      setSchedulesState((prev) => ({
        ...prev,
        schedules: prev.schedules.map((s) =>
          s.id === prev.activeScheduleId
            ? { ...updater(s), updatedAt: new Date().toISOString() }
            : s
        ),
      }));
    },
    []
  );

  const setScheduleTitle = useCallback(
    (nextTitle: string) => {
      updateActiveSchedule((s) => ({
        ...s,
        title: nextTitle.trim() || DEFAULT_SCHEDULE_TITLE,
      }));
    },
    [updateActiveSchedule]
  );

  const setCards = useCallback(
    (action: React.SetStateAction<StudyCard[]>) => {
      updateActiveSchedule((s) => ({
        ...s,
        cards: typeof action === 'function' ? action(s.cards) : action,
      }));
    },
    [updateActiveSchedule]
  );

  const setSimulados = useCallback(
    (action: React.SetStateAction<SimuladoScore[]>) => {
      updateActiveSchedule((s) => ({
        ...s,
        simulados: typeof action === 'function' ? action(s.simulados) : action,
      }));
    },
    [updateActiveSchedule]
  );

  const setSessionLogs = useCallback(
    (action: React.SetStateAction<StudySessionLog[]>) => {
      updateActiveSchedule((s) => ({
        ...s,
        sessionLogs: typeof action === 'function' ? action(s.sessionLogs) : action,
      }));
    },
    [updateActiveSchedule]
  );

  const [theme, setTheme] = useState<'light' | 'dark'>(() => loadTheme());
  const [notifSettings, setNotifSettings] = useState<NotificationSettings>(() =>
    loadNotificationSettings()
  );
  const [autoBackups, setAutoBackups] = useState<AutoBackupSnapshot[]>(() => loadAutoBackups());
  const [lastAutoBackupTime, setLastAutoBackupTime] = useState<string | null>(
    () => loadAutoBackups()[0]?.createdAt ?? null
  );

  // Navigation & Filters
  const [activeView, setActiveView] = useState<ActiveView>('schedule');
  const [searchQuery, setSearchQuery] = useState('');
  const [subjectFilter, setSubjectFilter] = useState<string>('all');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');

  const weeks = useMemo(() => {
    return getWeeksRange(
      cards.map((c) => c.date),
      {
        isDefaultTemplate: activeSchedule.isDefaultTemplate,
        anchorDate: activeSchedule.anchorDate,
      }
    );
  }, [cards, activeSchedule.isDefaultTemplate, activeSchedule.anchorDate]);

  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(() => {
    const initialWeeks = getWeeksRange(
      activeSchedule.cards.map((c) => c.date),
      {
        isDefaultTemplate: activeSchedule.isDefaultTemplate,
        anchorDate: activeSchedule.anchorDate,
      }
    );
    const todayMonday = getMondayOfWeek(getTodayIso());
    const idx = initialWeeks.findIndex((w) => w.monday === todayMonday);
    return idx >= 0 ? idx : 0;
  });

  const currentWeek = weeks[Math.min(selectedWeekIndex, Math.max(0, weeks.length - 1))];

  // Modals / Drawers
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalDate, setTaskModalDate] = useState(todayIso);
  const [editingCard, setEditingCard] = useState<StudyCard | null>(null);
  const [presetTaskDiscipline, setPresetTaskDiscipline] = useState<{
    subject: SubjectKey;
    customLabel?: string;
  } | null>(null);
  const [completingCardId, setCompletingCardId] = useState<string | null>(null);
  const [recurringPromptCard, setRecurringPromptCard] = useState<StudyCard | null>(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [accountModalOpen, setAccountModalOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);
  const [scheduleManagerOpen, setScheduleManagerOpen] = useState(false);
  const [scheduleModalMode, setScheduleModalMode] = useState<ScheduleModalMode>('manage');
  const [importPdfOpen, setImportPdfOpen] = useState(false);
  const [importPdfDestination, setImportPdfDestination] =
    useState<PdfImportDestination>('new');
  const [copyWeekOpen, setCopyWeekOpen] = useState(false);
  const [disciplineModalOpen, setDisciplineModalOpen] = useState(false);
  const [recalculateOpen, setRecalculateOpen] = useState(false);
  const [sidebarOpen, setSidebarOpen] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem('agendaativa_sidebar_open');
      if (saved === 'true') return true;
      if (saved === 'false') return false;
      return typeof window !== 'undefined' ? window.innerWidth >= 1024 : true;
    } catch {
      return true;
    }
  });
  const [recalcUndoSnapshot, setRecalcUndoSnapshot] = useState<RecalcUndoSnapshot | null>(() =>
    loadRecalcUndoSnapshot()
  );
  const [selectedAnalyticsDiscipline, setSelectedAnalyticsDiscipline] =
    useState<DisciplineSelection | null>(null);
  const [exampleBannerDismissed, setExampleBannerDismissed] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [toastWithUndo, setToastWithUndo] = useState(false);
  const showToast = useCallback((msg: string, withUndo = false) => {
    setToastMessage(msg);
    setToastWithUndo(withUndo);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const durationMs = toastWithUndo ? 10000 : 4000;
    const t = window.setTimeout(() => {
      setToastMessage(null);
      setToastWithUndo(false);
    }, durationMs);
    return () => window.clearTimeout(t);
  }, [toastMessage, toastWithUndo]);

  useEffect(() => {
    try {
      localStorage.setItem('agendaativa_sidebar_open', String(sidebarOpen));
    } catch {
      // ignore storage errors
    }
  }, [sidebarOpen]);

  useEffect(() => {
    try {
      if (recalcUndoSnapshot) {
        localStorage.setItem(RECALC_UNDO_STORAGE_KEY, JSON.stringify(recalcUndoSnapshot));
      } else {
        localStorage.removeItem(RECALC_UNDO_STORAGE_KEY);
      }
    } catch {
      // ignore storage quota errors
    }
  }, [recalcUndoSnapshot]);

  // Apply Dark Mode class on <html>
  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    saveTheme(theme);
  }, [theme]);

  // Persist schedule list, active selection, & browser tab title
  useEffect(() => {
    saveSchedulesState(schedulesState.schedules, schedulesState.activeScheduleId);
    document.title = scheduleTitle;
  }, [schedulesState, scheduleTitle]);

  useEffect(() => {
    saveNotificationSettings(notifSettings);
  }, [notifSettings]);

  // Automatic Backup Engine: debounced snapshot on meaningful changes + periodic backup
  const isFirstRenderRef = useRef(true);
  const autoBackupTimerRef = useRef<number | null>(null);

  const runAutoBackup = useCallback(
    (reason: string) => {
      const payload = buildBackupPayload(
        cards,
        simulados,
        sessionLogs,
        theme,
        scheduleTitle,
        schedulesState.schedules,
        schedulesState.activeScheduleId,
        customDisciplines
      );
      const next = createAutoBackupSnapshot(payload, reason);
      setAutoBackups(next);
      if (next[0]) {
        setLastAutoBackupTime(next[0].createdAt);
      }
    },
    [
      cards,
      simulados,
      sessionLogs,
      theme,
      scheduleTitle,
      schedulesState.schedules,
      schedulesState.activeScheduleId,
      customDisciplines,
    ]
  );

  useEffect(() => {
    if (isFirstRenderRef.current) {
      isFirstRenderRef.current = false;
      if (loadAutoBackups().length === 0) {
        runAutoBackup('Backup inicial automático');
      }
      return;
    }

    if (autoBackupTimerRef.current) {
      window.clearTimeout(autoBackupTimerRef.current);
    }
    autoBackupTimerRef.current = window.setTimeout(() => {
      runAutoBackup('Salvamento automático após alterações');
    }, 6000);

    return () => {
      if (autoBackupTimerRef.current) {
        window.clearTimeout(autoBackupTimerRef.current);
      }
    };
  }, [cards, simulados, sessionLogs, customDisciplines, runAutoBackup]);

  // Study Timer State
  const [timerMode, setTimerMode] = useState<TimerMode>('stopwatch');
  const [pomodoroMinutes, setPomodoroMinutes] = useState(25);
  const [countdownSeconds, setCountdownSeconds] = useState(30 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [linkedTimerCardId, setLinkedTimerCardId] = useState<string | null>(null);
  const [pendingTimerSwitchCard, setPendingTimerSwitchCard] = useState<StudyCard | null>(null);
  const [activeBreakEnabled, setActiveBreakEnabled] = useState(true);
  const [continuousStudySeconds, setContinuousStudySeconds] = useState(0);
  const [activeBreakSuggested, setActiveBreakSuggested] = useState(false);
  const [isBreakActive, setIsBreakActive] = useState(false);
  const [breakRunning, setBreakRunning] = useState(false);
  const [breakSecondsRemaining, setBreakSecondsRemaining] = useState(
    ACTIVE_BREAK_DURATION_SECONDS
  );

  const targetSeconds =
    timerMode === 'pomodoro'
      ? pomodoroMinutes * 60
      : timerMode === 'countdown'
        ? countdownSeconds
        : 0;

  const linkedTimerCard = useMemo(
    () => cards.find((c) => c.id === linkedTimerCardId) || null,
    [cards, linkedTimerCardId]
  );

  const [committedElapsed, setCommittedElapsed] = useState(0);
  const committedElapsedRef = useRef(0);
  const activeTimerLogIdRef = useRef<string | null>(null);

  const commitTimerElapsed = useCallback(
    (overrideElapsed?: number): number => {
      const currentElapsed = overrideElapsed ?? elapsedSeconds;
      const delta = currentElapsed - committedElapsedRef.current;
      if (delta <= 0) return 0;

      committedElapsedRef.current = currentElapsed;
      setCommittedElapsed(currentElapsed);
      const targetCard = linkedTimerCardId
        ? cards.find((c) => c.id === linkedTimerCardId) || null
        : null;
      const modeToLog = timerMode;
      const nowIso = new Date().toISOString();

      if (targetCard) {
        setCards((prev) =>
          prev.map((c) =>
            c.id === targetCard.id
              ? { ...c, trackedSeconds: (c.trackedSeconds || 0) + delta }
              : c
          )
        );
      }

      setSessionLogs((prev) => {
        const existingLogId = activeTimerLogIdRef.current;
        const expectedCardId = targetCard?.id;
        if (existingLogId) {
          const idx = prev.findIndex((l) => l.id === existingLogId);
          if (
            idx !== -1 &&
            prev[idx].cardId === expectedCardId &&
            prev[idx].mode === modeToLog
          ) {
            const updated = [...prev];
            updated[idx] = {
              ...updated[idx],
              durationSeconds: updated[idx].durationSeconds + delta,
              timestamp: nowIso,
            };
            return updated;
          }
        }

        const newId = `log-timer-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`;
        activeTimerLogIdRef.current = newId;
        const entry: StudySessionLog = {
          id: newId,
          date: targetCard ? targetCard.date : todayIso,
          cardId: expectedCardId,
          subject: targetCard ? targetCard.subject : 'personalizada',
          title: targetCard
            ? targetCard.title || targetCard.kindLabel
            : 'Sessão avulsa',
          durationSeconds: delta,
          mode: modeToLog,
          timestamp: nowIso,
        };
        return [entry, ...prev];
      });

      return delta;
    },
    [elapsedSeconds, linkedTimerCardId, cards, timerMode, todayIso, setCards, setSessionLogs]
  );

  const [timerSessionEpoch, setTimerSessionEpoch] = useState(0);
  const elapsedSecondsRef = useRef(0);
  elapsedSecondsRef.current = elapsedSeconds;
  const continuousStudySecondsRef = useRef(0);
  continuousStudySecondsRef.current = continuousStudySeconds;
  const breakSecondsRemainingRef = useRef(ACTIVE_BREAK_DURATION_SECONDS);
  breakSecondsRemainingRef.current = breakSecondsRemaining;

  const resetTimerSessionState = useCallback(() => {
    setTimerRunning(false);
    setElapsedSeconds(0);
    elapsedSecondsRef.current = 0;
    committedElapsedRef.current = 0;
    setCommittedElapsed(0);
    activeTimerLogIdRef.current = null;
    setContinuousStudySeconds(0);
    continuousStudySecondsRef.current = 0;
    setActiveBreakSuggested(false);
    setIsBreakActive(false);
    setBreakRunning(false);
    setBreakSecondsRemaining(ACTIVE_BREAK_DURATION_SECONDS);
    breakSecondsRemainingRef.current = ACTIVE_BREAK_DURATION_SECONDS;
    setTimerSessionEpoch((e) => e + 1);
    exitImmersiveMode();
  }, []);

  useEffect(() => {
    if (!timerRunning) return;
    const startedAt = Date.now();
    const baseElapsed = elapsedSecondsRef.current;
    const baseContinuous = continuousStudySecondsRef.current;
    const countContinuous = activeBreakEnabled && !activeBreakSuggested && !isBreakActive;

    const syncNow = () => {
      const wallDelta = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      const nextElapsed =
        timerMode !== 'stopwatch' && targetSeconds > 0
          ? Math.min(targetSeconds, baseElapsed + wallDelta)
          : baseElapsed + wallDelta;
      setElapsedSeconds(nextElapsed);
      if (countContinuous) {
        setContinuousStudySeconds(baseContinuous + wallDelta);
      }
    };

    const interval = window.setInterval(syncNow, 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncNow();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [
    timerRunning,
    timerMode,
    targetSeconds,
    activeBreakEnabled,
    activeBreakSuggested,
    isBreakActive,
    linkedTimerCardId,
    timerSessionEpoch,
  ]);

  useEffect(() => {
    if (
      timerRunning &&
      timerMode !== 'stopwatch' &&
      targetSeconds > 0 &&
      elapsedSeconds >= targetSeconds
    ) {
      const delta = commitTimerElapsed(elapsedSeconds);
      setTimerRunning(false);
      playTimerChime();
      showToast(
        delta > 0
          ? `Tempo do cronômetro concluído! (+${formatHoursMinutes(delta)} salvos)`
          : 'Tempo do cronômetro concluído!'
      );
    }
  }, [timerRunning, timerMode, targetSeconds, elapsedSeconds, commitTimerElapsed, showToast]);

  // Suggest 5-minute active break after 50 minutes of continuous study
  useEffect(() => {
    if (
      activeBreakEnabled &&
      !activeBreakSuggested &&
      !isBreakActive &&
      continuousStudySeconds >= ACTIVE_BREAK_THRESHOLD_SECONDS
    ) {
      setActiveBreakSuggested(true);
      playTimerChime();
      if (!timerOpen) {
        showToast('50 min de estudo contínuo! Faça um alongamento de 5 minutos.');
      }
    }
  }, [
    continuousStudySeconds,
    activeBreakEnabled,
    activeBreakSuggested,
    isBreakActive,
    timerOpen,
    showToast,
  ]);

  // 5-minute Active Break countdown
  useEffect(() => {
    if (!isBreakActive || !breakRunning) return;
    const startedAt = Date.now();
    const baseRemaining = breakSecondsRemainingRef.current;

    const syncBreak = () => {
      const wallDelta = Math.max(0, Math.floor((Date.now() - startedAt) / 1000));
      setBreakSecondsRemaining(Math.max(0, baseRemaining - wallDelta));
    };

    const interval = window.setInterval(syncBreak, 1000);
    const handleVisibility = () => {
      if (document.visibilityState === 'visible') {
        syncBreak();
      }
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', handleVisibility);
    };
  }, [isBreakActive, breakRunning, timerSessionEpoch]);

  useEffect(() => {
    if (isBreakActive && breakRunning && breakSecondsRemaining <= 0) {
      setBreakRunning(false);
      setIsBreakActive(false);
      setBreakSecondsRemaining(ACTIVE_BREAK_DURATION_SECONDS);
      setContinuousStudySeconds(0);
      setActiveBreakSuggested(false);
      playTimerChime();
      showToast('Pausa ativa de 5 minutos concluída! Você já pode retomar o estudo.');
    }
  }, [isBreakActive, breakRunning, breakSecondsRemaining, showToast]);

  const handleStartActiveBreak = () => {
    commitTimerElapsed();
    setTimerRunning(false);
    setActiveBreakSuggested(false);
    setContinuousStudySeconds(0);
    continuousStudySecondsRef.current = 0;
    setBreakSecondsRemaining(ACTIVE_BREAK_DURATION_SECONDS);
    breakSecondsRemainingRef.current = ACTIVE_BREAK_DURATION_SECONDS;
    setIsBreakActive(true);
    setBreakRunning(true);
    setTimerOpen(true);
  };

  const handleDismissBreakSuggestion = () => {
    setActiveBreakSuggested(false);
    setContinuousStudySeconds(0);
    continuousStudySecondsRef.current = 0;
  };

  const handleFinishActiveBreak = (resumeStudy: boolean) => {
    setBreakRunning(false);
    setIsBreakActive(false);
    setBreakSecondsRemaining(ACTIVE_BREAK_DURATION_SECONDS);
    breakSecondsRemainingRef.current = ACTIVE_BREAK_DURATION_SECONDS;
    setContinuousStudySeconds(0);
    continuousStudySecondsRef.current = 0;
    setActiveBreakSuggested(false);
    if (resumeStudy) {
      if (timerMode !== 'stopwatch' && targetSeconds > 0 && elapsedSeconds >= targetSeconds) {
        showToast('Ciclo atual já concluído. Zere para iniciar outro.');
      } else {
        setTimerRunning(true);
      }
    }
  };

  const isTimerFullscreen = (timerRunning || isBreakActive) && timerOpen;

  useEffect(() => {
    if (isTimerFullscreen) {
      enterImmersiveMode();
    } else {
      exitImmersiveMode();
    }
  }, [isTimerFullscreen]);

  useEffect(() => {
    return () => {
      exitImmersiveMode();
    };
  }, []);

  const isCycleCompleted =
    !timerRunning &&
    timerMode !== 'stopwatch' &&
    targetSeconds > 0 &&
    elapsedSeconds >= targetSeconds &&
    committedElapsed >= elapsedSeconds;

  const hasTimerInProgress =
    (timerRunning || elapsedSeconds > 0 || isBreakActive) && !isCycleCompleted;

  const startFreshCardTimer = (card: StudyCard) => {
    commitTimerElapsed();
    committedElapsedRef.current = 0;
    setCommittedElapsed(0);
    activeTimerLogIdRef.current = null;
    setLinkedTimerCardId(card.id);
    setTimerMode('stopwatch');
    setElapsedSeconds(0);
    elapsedSecondsRef.current = 0;
    setContinuousStudySeconds(0);
    continuousStudySecondsRef.current = 0;
    setActiveBreakSuggested(false);
    setIsBreakActive(false);
    setBreakRunning(false);
    setBreakSecondsRemaining(ACTIVE_BREAK_DURATION_SECONDS);
    breakSecondsRemainingRef.current = ACTIVE_BREAK_DURATION_SECONDS;
    setTimerSessionEpoch((e) => e + 1);
    setTimerRunning(true);
    setTimerOpen(true);
    enterImmersiveMode();
  };

  const handleStartCardTimer = (card: StudyCard) => {
    if (hasTimerInProgress && linkedTimerCardId === card.id) {
      if (!isBreakActive) {
        setTimerRunning(true);
      }
      setTimerOpen(true);
      enterImmersiveMode();
      return;
    }

    if (hasTimerInProgress && linkedTimerCardId !== card.id) {
      setPendingTimerSwitchCard(card);
      return;
    }

    startFreshCardTimer(card);
  };

  // Automatic Deadline Notifications
  const rawOverdueCount = useMemo(
    () => cards.filter((c) => c.kind !== 'folga' && !c.completed && c.date < todayIso).length,
    [cards, todayIso]
  );

  const { overdueCards, todayPendingCards, upcomingCards, activeReminderCount } = useMemo(() => {
    const threeDaysAhead = addDaysIso(todayIso, 3);
    const notSnoozed = (c: StudyCard) => notifSettings.snoozedDates[c.id] !== todayIso;

    const overdue = cards
      .filter((c) => c.kind !== 'folga' && !c.completed && c.date < todayIso && notSnoozed(c))
      .sort((a, b) => a.date.localeCompare(b.date));

    const todayList = cards
      .filter((c) => c.kind !== 'folga' && !c.completed && c.date === todayIso && notSnoozed(c))
      .sort((a, b) => a.order - b.order);

    const upcoming = cards
      .filter(
        (c) =>
          c.kind !== 'folga' &&
          !c.completed &&
          c.date > todayIso &&
          c.date <= threeDaysAhead &&
          notSnoozed(c)
      )
      .sort((a, b) => a.date.localeCompare(b.date));

    return {
      overdueCards: overdue,
      todayPendingCards: todayList,
      upcomingCards: upcoming,
      activeReminderCount: overdue.length + todayList.length,
    };
  }, [cards, todayIso, notifSettings.snoozedDates]);

  const [bannerReminderDismissed, setBannerReminderDismissed] = useState(false);

  const fireAutomaticNotification = useCallback(() => {
    if (!notifSettings.enabled) return;
    if (timerRunning) return;
    if (activeReminderCount === 0) return;

    if (
      notifSettings.browserNotifications &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification('AgendaAtiva', {
        body: `Você tem ${todayPendingCards.length} tarefa(s) para hoje e ${overdueCards.length} pendência(s) atrasada(s).`,
      });
    }
  }, [
    notifSettings.enabled,
    notifSettings.browserNotifications,
    timerRunning,
    activeReminderCount,
    todayPendingCards.length,
    overdueCards.length,
  ]);

  useEffect(() => {
    if (!notifSettings.enabled) return;
    const ms = Math.max(1, notifSettings.autoCheckIntervalMinutes) * 60 * 1000;
    const id = window.setInterval(fireAutomaticNotification, ms);
    return () => window.clearInterval(id);
  }, [notifSettings.enabled, notifSettings.autoCheckIntervalMinutes, fireAutomaticNotification]);

  const handleRequestBrowserNotifications = async () => {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    if (perm === 'granted') {
      setNotifSettings((prev) => ({ ...prev, browserNotifications: true }));
      showToast('Notificações automáticas no navegador ativadas.');
    } else {
      showToast('Permissão de notificação negada pelo navegador.');
    }
  };

  // Google Account & Firestore Cloud Sync State
  const [gcalUser, setGcalUser] = useState<User | null>(null);
  const [hasGcalToken, setHasGcalToken] = useState(false);
  const [isGcalLoggingIn, setIsGcalLoggingIn] = useState(false);
  const [isGcalSyncing, setIsGcalSyncing] = useState(false);
  const [gcalError, setGcalError] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);

  const [isAccountSigningIn, setIsAccountSigningIn] = useState(false);
  const [authRevision, setAuthRevision] = useState(0);
  const [cloudSyncStatus, setCloudSyncStatus] = useState<CloudSyncStatus>('offline');
  const [cloudLastSyncTime, setCloudLastSyncTime] = useState<string | null>(null);
  const [cloudSyncError, setCloudSyncError] = useState<string | null>(null);

  const cloudHydratedUidRef = useRef<string | null>(null);
  const knownRemoteIdsRef = useRef<Set<string>>(new Set());
  const syncedSignaturesRef = useRef<Map<string, string>>(new Map());
  const lastSyncedPrefsRef = useRef<string>('');
  const suppressNextPushRef = useRef(false);
  const cloudSyncTimerRef = useRef<number | null>(null);
  const latestCloudContextRef = useRef({
    schedulesState,
    theme,
    notifSettings,
  });
  latestCloudContextRef.current = {
    schedulesState,
    theme,
    notifSettings,
  };

  const loadWeekCalendar = useCallback(async (monday: string, sunday: string) => {
    const token = getAccessToken();
    if (!token) return;
    setIsGcalSyncing(true);
    setGcalError(null);
    try {
      const items = await fetchWeekCalendarEvents(token, monday, sunday);
      setCalendarEvents(items);
    } catch (err) {
      setGcalError(err instanceof Error ? err.message : 'Erro ao consultar Google Calendar.');
    } finally {
      setIsGcalSyncing(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = initGoogleAuth(
      (user) => {
        setGcalUser(user);
        setHasGcalToken(true);
      },
      (user) => {
        setGcalUser(user);
        setHasGcalToken(false);
        setCalendarEvents([]);
      }
    );
    return () => unsubscribe();
  }, []);

  const unsubscribeRemoteRef = useRef<(() => void) | null>(null);

  const hydrateAndSubscribeUser = useCallback(
    async (user: User, isCancelled?: () => boolean) => {
      unsubscribeRemoteRef.current?.();
      unsubscribeRemoteRef.current = null;

      setCloudSyncStatus('syncing');
      setCloudSyncError(null);
      try {
        const snapshot = latestCloudContextRef.current;
        const result = await hydrateAndMergeCloudData(
          user,
          snapshot.schedulesState.schedules,
          snapshot.schedulesState.activeScheduleId,
          snapshot.theme,
          snapshot.notifSettings
        );
        if (isCancelled?.()) return;

        knownRemoteIdsRef.current = result.knownRemoteIds;
        syncedSignaturesRef.current = result.syncedSignatures;
        lastSyncedPrefsRef.current = JSON.stringify({
          activeScheduleId: result.activeScheduleId,
          theme: result.theme,
          notifSettings: result.notifSettings,
        });

        suppressNextPushRef.current = true;
        setSchedulesState({
          schedules: result.schedules,
          activeScheduleId: result.activeScheduleId,
        });
        setTheme(result.theme);
        setNotifSettings(result.notifSettings);

        cloudHydratedUidRef.current = user.uid;
        setCloudSyncStatus('synced');
        setCloudLastSyncTime(new Date().toISOString());

        if (result.uploadedLocalCount > 0) {
          showToast('Cronogramas sincronizados na nuvem com segurança.');
        }

        unsubscribeRemoteRef.current = subscribeToCloudSync(
          user,
          (remoteSchedules) => {
            if (isCancelled?.() || remoteSchedules.length === 0) return;

            const currentSchedules = latestCloudContextRef.current.schedulesState.schedules;
            const changed =
              remoteSchedules.length !== currentSchedules.length ||
              remoteSchedules.some((rs) => {
                const sig = scheduleContentSignature(rs);
                return syncedSignaturesRef.current.get(rs.id) !== sig;
              });

            if (!changed) return;

            const nextKnown = new Set<string>();
            const nextSigs = new Map<string, string>();
            remoteSchedules.forEach((rs) => {
              nextKnown.add(rs.id);
              nextSigs.set(rs.id, scheduleContentSignature(rs));
            });
            knownRemoteIdsRef.current = nextKnown;
            syncedSignaturesRef.current = nextSigs;

            suppressNextPushRef.current = true;
            setSchedulesState((prev) => ({
              schedules: remoteSchedules,
              activeScheduleId: remoteSchedules.some((s) => s.id === prev.activeScheduleId)
                ? prev.activeScheduleId
                : remoteSchedules[0].id,
            }));
            setCloudSyncStatus('synced');
            setCloudLastSyncTime(new Date().toISOString());
          },
          (profile) => {
            if (isCancelled?.()) return;
            suppressNextPushRef.current = true;
            if (profile.theme) {
              setTheme(profile.theme);
            }
            if (profile.notifSettings) {
              setNotifSettings(profile.notifSettings);
            }
            if (profile.activeScheduleId) {
              const targetId = profile.activeScheduleId;
              setSchedulesState((prev) =>
                prev.schedules.some((s) => s.id === targetId) &&
                prev.activeScheduleId !== targetId
                  ? { ...prev, activeScheduleId: targetId }
                  : prev
              );
            }
            setCloudLastSyncTime(new Date().toISOString());
          },
          (err) => {
            if (isCancelled?.()) return;
            setCloudSyncStatus('error');
            setCloudSyncError(formatCloudErrorMessage(err));
          }
        );
      } catch (err) {
        if (isCancelled?.()) return;
        setCloudSyncStatus('error');
        setCloudSyncError(formatCloudErrorMessage(err));
      }
    },
    [showToast]
  );

  // Hydrate & subscribe to Firestore cloud sync when signed in and verified
  useEffect(() => {
    if (!gcalUser || !gcalUser.emailVerified) {
      unsubscribeRemoteRef.current?.();
      unsubscribeRemoteRef.current = null;
      cloudHydratedUidRef.current = null;
      knownRemoteIdsRef.current.clear();
      syncedSignaturesRef.current.clear();
      lastSyncedPrefsRef.current = '';
      setCloudSyncStatus('offline');
      if (!gcalUser) {
        setCloudSyncError(null);
      }
      return;
    }

    let cancelled = false;
    void hydrateAndSubscribeUser(gcalUser, () => cancelled);

    return () => {
      cancelled = true;
      unsubscribeRemoteRef.current?.();
      unsubscribeRemoteRef.current = null;
    };
  }, [gcalUser?.uid, gcalUser?.emailVerified, authRevision, hydrateAndSubscribeUser]);

  const pushDirtyCloudChanges = useCallback(async () => {
    if (!gcalUser || !gcalUser.emailVerified) return;
    if (cloudHydratedUidRef.current !== gcalUser.uid) {
      await hydrateAndSubscribeUser(gcalUser);
      return;
    }

    const { schedulesState: curSchedState, theme: curTheme, notifSettings: curNotif } =
      latestCloudContextRef.current;

    setCloudSyncStatus('syncing');
    setCloudSyncError(null);
    try {
      const currentIds = new Set<string>();
      for (const sched of curSchedState.schedules) {
        currentIds.add(sched.id);
        const sig = scheduleContentSignature(sched);
        if (syncedSignaturesRef.current.get(sched.id) !== sig) {
          const savedSig = await syncScheduleToCloud(gcalUser, sched, knownRemoteIdsRef.current);
          syncedSignaturesRef.current.set(sched.id, savedSig);
        }
      }

      for (const remoteId of Array.from(knownRemoteIdsRef.current)) {
        if (!currentIds.has(remoteId)) {
          await deleteScheduleFromCloud(gcalUser, remoteId, knownRemoteIdsRef.current);
          syncedSignaturesRef.current.delete(remoteId);
        }
      }

      const nextPrefsKey = JSON.stringify({
        activeScheduleId: curSchedState.activeScheduleId,
        theme: curTheme,
        notifSettings: curNotif,
      });
      if (nextPrefsKey !== lastSyncedPrefsRef.current) {
        await syncUserPreferencesToCloud(
          gcalUser,
          curSchedState.activeScheduleId,
          curTheme,
          curNotif
        );
        lastSyncedPrefsRef.current = nextPrefsKey;
      }

      setCloudSyncStatus('synced');
      setCloudLastSyncTime(new Date().toISOString());
    } catch (err) {
      setCloudSyncStatus('error');
      setCloudSyncError(formatCloudErrorMessage(err));
    }
  }, [gcalUser, hydrateAndSubscribeUser]);

  // Debounced auto-sync to Firestore after local edits
  useEffect(() => {
    if (!gcalUser || !gcalUser.emailVerified || cloudHydratedUidRef.current !== gcalUser.uid) return;

    if (suppressNextPushRef.current) {
      suppressNextPushRef.current = false;
      return;
    }

    if (cloudSyncTimerRef.current) {
      window.clearTimeout(cloudSyncTimerRef.current);
    }
    cloudSyncTimerRef.current = window.setTimeout(() => {
      void pushDirtyCloudChanges();
    }, 1200);

    return () => {
      if (cloudSyncTimerRef.current) {
        window.clearTimeout(cloudSyncTimerRef.current);
      }
    };
  }, [gcalUser, authRevision, schedulesState, theme, notifSettings, pushDirtyCloudChanges]);

  const handleAccountSignIn = async () => {
    setIsAccountSigningIn(true);
    setCloudSyncError(null);
    try {
      const user = await accountSignIn();
      setGcalUser(user);
      setAuthRevision((v) => v + 1);
      showToast(`Bem-vindo(a), ${user.displayName?.split(' ')[0] || 'estudante'}!`);
    } catch (err) {
      setCloudSyncError(
        err instanceof Error ? err.message : 'Não foi possível entrar com sua conta Google.'
      );
    } finally {
      setIsAccountSigningIn(false);
    }
  };

  const handleEmailSignIn = async (email: string, password: string) => {
    setIsAccountSigningIn(true);
    setCloudSyncError(null);
    try {
      const user = await emailSignIn(email, password);
      setGcalUser(user);
      setAuthRevision((v) => v + 1);
      if (user.emailVerified) {
        showToast(`Bem-vindo(a), ${user.displayName?.split(' ')[0] || 'estudante'}!`);
      } else {
        showToast('Confirme seu e-mail para liberar a sincronização na nuvem.');
      }
    } catch (err) {
      setCloudSyncError(
        err instanceof Error ? err.message : 'Não foi possível entrar com e-mail e senha.'
      );
    } finally {
      setIsAccountSigningIn(false);
    }
  };

  const handleEmailSignUp = async (email: string, password: string, displayName: string) => {
    setIsAccountSigningIn(true);
    setCloudSyncError(null);
    try {
      const user = await emailSignUp(email, password, displayName);
      setGcalUser(user);
      setAuthRevision((v) => v + 1);
      showToast('Conta criada! Confirme o link enviado ao seu e-mail.');
    } catch (err) {
      setCloudSyncError(
        err instanceof Error ? err.message : 'Não foi possível criar a conta.'
      );
    } finally {
      setIsAccountSigningIn(false);
    }
  };

  const handlePasswordReset = async (email: string) => {
    setCloudSyncError(null);
    try {
      await sendAccountPasswordReset(email);
    } catch (err) {
      setCloudSyncError(
        err instanceof Error ? err.message : 'Não foi possível enviar o e-mail de senha.'
      );
      throw err;
    }
  };

  const handleResendVerification = async () => {
    setCloudSyncError(null);
    try {
      await resendAccountVerification();
    } catch (err) {
      setCloudSyncError(
        err instanceof Error ? err.message : 'Não foi possível reenviar a confirmação.'
      );
      throw err;
    }
  };

  const handleRefreshVerification = async () => {
    setCloudSyncError(null);
    try {
      const refreshed = await refreshCurrentUser();
      setGcalUser(refreshed);
      setAuthRevision((v) => v + 1);
      if (refreshed?.emailVerified) {
        showToast('E-mail confirmado! Sincronizando seus cronogramas...');
      } else {
        setCloudSyncError(
          'Ainda não identificamos a confirmação. Clique no link enviado para o seu e-mail e tente novamente.'
        );
      }
    } catch (err) {
      setCloudSyncError(
        err instanceof Error ? err.message : 'Não foi possível verificar o e-mail agora.'
      );
    }
  };

  const handleLinkPassword = async (password: string) => {
    setCloudSyncError(null);
    try {
      const updated = await linkPasswordToCurrentAccount(password);
      setGcalUser(updated);
      setAuthRevision((v) => v + 1);
      showToast('Senha salva na conta! Agora você pode entrar pelo APK ou HTML.');
    } catch (err) {
      setCloudSyncError(
        err instanceof Error ? err.message : 'Não foi possível vincular a senha.'
      );
      throw err;
    }
  };

  const handleAccountSignOut = async () => {
    await googleLogout();
    setGcalUser(null);
    setHasGcalToken(false);
    setCalendarEvents([]);
    setCloudSyncStatus('offline');
    setCloudLastSyncTime(null);
    setCloudSyncError(null);
    setAuthRevision((v) => v + 1);
    showToast('Você saiu da conta. Seus dados continuam salvos neste aparelho.');
  };

  useEffect(() => {
    if (hasGcalToken && currentWeek) {
      loadWeekCalendar(currentWeek.monday, currentWeek.sunday);
    }
  }, [hasGcalToken, currentWeek, loadWeekCalendar]);

  const handleGoogleSignIn = async () => {
    setIsGcalLoggingIn(true);
    setGcalError(null);
    try {
      const res = await googleSignIn();
      if (res) {
        setGcalUser(res.user);
        setHasGcalToken(true);
        if (currentWeek) {
          await loadWeekCalendar(currentWeek.monday, currentWeek.sunday);
        }
        showToast('Conectado ao Google Calendar.');
      }
    } catch (err) {
      setGcalError(
        err instanceof Error ? err.message : 'Não foi possível conectar ao Google Calendar.'
      );
    } finally {
      setIsGcalLoggingIn(false);
    }
  };

  const handleGoogleSignOut = async () => {
    await googleLogout();
    setGcalUser(null);
    setHasGcalToken(false);
    setCalendarEvents([]);
    showToast('Desconectado do Google Calendar.');
  };

  const handleConfirmSyncWeek = async (startHour: number, durationMinutes: number) => {
    const token = getAccessToken();
    if (!token || !currentWeek) {
      setGcalError('Sessão expirada. Faça login novamente no Google Calendar.');
      setHasGcalToken(false);
      return;
    }

    setIsGcalSyncing(true);
    setGcalError(null);
    try {
      const weekCards = cards
        .filter((c) => currentWeek.dates.includes(c.date) && c.kind !== 'folga')
        .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);

      const perDayCount: Record<string, number> = {};
      const updatedMap: Record<string, string> = {};

      for (const card of weekCards) {
        const slotIdx = perDayCount[card.date] || 0;
        perDayCount[card.date] = slotIdx + 1;
        const startMins = startHour * 60 + slotIdx * (durationMinutes + 10);
        const ev = await upsertStudyCardToCalendar(token, card, startMins, durationMinutes);
        updatedMap[card.id] = ev.id;
      }

      setCards((prev) =>
        prev.map((c) =>
          updatedMap[c.id] ? { ...c, googleEventId: updatedMap[c.id] } : c
        )
      );

      await loadWeekCalendar(currentWeek.monday, currentWeek.sunday);
      showToast(`${weekCards.length} atividade(s) sincronizada(s) com o Google Calendar.`);
    } catch (err) {
      setGcalError(
        err instanceof Error ? err.message : 'Falha ao sincronizar com o Google Calendar.'
      );
    } finally {
      setIsGcalSyncing(false);
    }
  };

  const handleConfirmDeleteSyncedEvents = async (eventIds: string[]) => {
    const token = getAccessToken();
    if (!token || !currentWeek) {
      setGcalError('Sessão expirada. Faça login novamente no Google Calendar.');
      setHasGcalToken(false);
      return;
    }
    setIsGcalSyncing(true);
    setGcalError(null);
    try {
      for (const id of eventIds) {
        await deleteCalendarEvent(token, id);
      }
      setCards((prev) =>
        prev.map((c) =>
          c.googleEventId && eventIds.includes(c.googleEventId)
            ? { ...c, googleEventId: undefined }
            : c
        )
      );
      await loadWeekCalendar(currentWeek.monday, currentWeek.sunday);
      showToast(`${eventIds.length} evento(s) removido(s) do Google Calendar.`);
    } catch (err) {
      setGcalError(err instanceof Error ? err.message : 'Erro ao remover eventos.');
    } finally {
      setIsGcalSyncing(false);
    }
  };

  // Filtered Cards for Current Week
  const filteredCards = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return cards.filter((card) => {
      if (subjectFilter !== 'all') {
        if (subjectFilter.startsWith('label:')) {
          const targetLabel = subjectFilter.slice(6).trim().toLowerCase();
          if (
            card.subject !== 'personalizada' ||
            (card.subjectLabel || '').trim().toLowerCase() !== targetLabel
          ) {
            return false;
          }
        } else if (card.subject !== subjectFilter) {
          return false;
        }
      }
      if (kindFilter === 'novo' && card.kind !== 'novo') return false;
      if (
        kindFilter === 'revisoes' &&
        !['rev_24h', 'rev_7d', 'rev_15d', 'rev_30d', 'rev_60d'].includes(card.kind)
      ) {
        return false;
      }
      if (kindFilter === 'pratica_prova' && !['pratica', 'prova'].includes(card.kind)) {
        return false;
      }
      if (kindFilter === 'pending' && card.completed) return false;

      if (q) {
        const hay = `${card.subjectLabel} ${card.kindLabel} ${card.title} ${
          card.materialPdf || ''
        } ${card.materialVideo || ''} ${card.notes || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [cards, searchQuery, subjectFilter, kindFilter]);

  const completingCard = useMemo(
    () => cards.find((c) => c.id === completingCardId) || null,
    [cards, completingCardId]
  );

  // Card Mutation Handlers
  const handleToggleComplete = (id: string) => {
    const target = cards.find((c) => c.id === id);
    if (!target) return;
    if (target.completed) {
      setCards((prev) =>
        prev.map((c) => (c.id === id ? { ...c, completed: false } : c))
      );
    } else {
      if (linkedTimerCardId === id && hasTimerInProgress) {
        commitTimerElapsed();
        resetTimerSessionState();
        setLinkedTimerCardId(null);
      }
      setCompletingCardId(id);
    }
  };

  const syncManualSessionDelta = (
    prevLogs: StudySessionLog[],
    card: Pick<StudyCard, 'id' | 'date' | 'subject' | 'title' | 'kindLabel'>,
    prevSecs: number,
    nextSecs: number
  ): StudySessionLog[] => {
    const delta = nextSecs - prevSecs;
    if (delta === 0) return prevLogs;
    if (delta > 0) {
      return [
        {
          id: `log-manual-${Date.now()}`,
          date: card.date,
          cardId: card.id,
          subject: card.subject,
          title: card.title || card.kindLabel,
          durationSeconds: delta,
          mode: 'manual',
          timestamp: new Date().toISOString(),
        },
        ...prevLogs,
      ];
    }

    let toRemove = Math.abs(delta);
    // Deduct from manual logs first, then any remaining logs tied to this card
    const afterManual = prevLogs
      .map((log) => {
        if (toRemove <= 0 || log.cardId !== card.id || log.mode !== 'manual') {
          return log;
        }
        if (log.durationSeconds <= toRemove) {
          toRemove -= log.durationSeconds;
          return null;
        }
        const remaining = log.durationSeconds - toRemove;
        toRemove = 0;
        return { ...log, durationSeconds: remaining };
      })
      .filter((log): log is StudySessionLog => log !== null);

    if (toRemove <= 0) return afterManual;

    return afterManual
      .map((log) => {
        if (toRemove <= 0 || log.cardId !== card.id) {
          return log;
        }
        if (log.durationSeconds <= toRemove) {
          toRemove -= log.durationSeconds;
          return null;
        }
        const remaining = log.durationSeconds - toRemove;
        toRemove = 0;
        return { ...log, durationSeconds: remaining };
      })
      .filter((log): log is StudySessionLog => log !== null);
  };

  const handleConfirmComplete = (
    cardId: string,
    updates: {
      videoDone: boolean;
      pdfDone: boolean;
      questionsDone: boolean;
      questionsTotal: number;
      questionsCorrect: number;
      trackedSeconds: number;
    }
  ) => {
    const existing = cards.find((c) => c.id === cardId);
    const prevSecs = existing?.trackedSeconds || 0;

    setCards((prev) =>
      prev.map((c) =>
        c.id === cardId
          ? {
              ...c,
              completed: true,
              videoDone: updates.videoDone,
              pdfDone: updates.pdfDone,
              questionsDone: updates.questionsDone,
              questionsTotal: updates.questionsTotal,
              questionsCorrect: updates.questionsCorrect,
              trackedSeconds: updates.trackedSeconds,
            }
          : c
      )
    );

    if (existing && updates.trackedSeconds !== prevSecs) {
      setSessionLogs((prev) =>
        syncManualSessionDelta(prev, existing, prevSecs, updates.trackedSeconds)
      );
    }

    setCompletingCardId(null);
    if (existing && existing.kind === 'rev_60d') {
      setRecurringPromptCard({
        ...existing,
        completed: true,
        videoDone: updates.videoDone,
        pdfDone: updates.pdfDone,
        questionsDone: updates.questionsDone,
        questionsTotal: updates.questionsTotal,
        questionsCorrect: updates.questionsCorrect,
        trackedSeconds: updates.trackedSeconds,
      });
    }
    showToast(
      updates.trackedSeconds > 0
        ? `Atividade concluída (${formatHoursMinutes(updates.trackedSeconds)} contabilizados).`
        : 'Atividade concluída.'
    );
  };

  const handleConfirmRecurringRevision = (
    sourceCard: StudyCard,
    days: RecurrenceDays,
    nextDate: string
  ) => {
    const maxOrder = cards
      .filter((c) => c.date === nextDate)
      .reduce((m, c) => Math.max(m, c.order), -1);

    const nextCard: StudyCard = {
      id: `rev-rec-${days}d-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      date: nextDate,
      subject: sourceCard.subject,
      subjectLabel: sourceCard.subjectLabel,
      kind: 'rev_60d',
      kindLabel: `Revisão recorrente (${days}d)`,
      title: sourceCard.title,
      materialPdf: sourceCard.materialPdf,
      materialVideo: sourceCard.materialVideo,
      hasVideo: false,
      hasPdf: Boolean(sourceCard.hasPdf || sourceCard.materialPdf),
      hasQuestions: Boolean(sourceCard.hasQuestions ?? true),
      videoDone: false,
      pdfDone: false,
      questionsDone: false,
      questionsTotal: 0,
      questionsCorrect: 0,
      completed: false,
      order: maxOrder + 1,
      notes:
        sourceCard.notes ||
        `Revisão recorrente a cada ${days} dias (anterior em ${formatDateFull(sourceCard.date)}).`,
      trackedSeconds: 0,
      estimatedMinutes: sourceCard.estimatedMinutes || 0,
      isCustom: true,
      disciplineColor: sourceCard.disciplineColor,
      recurrenceDays: days,
      sourceTopicCardId: sourceCard.sourceTopicCardId || sourceCard.id,
    };

    setCards((prev) => [...prev, nextCard]);
    setRecurringPromptCard(null);
    showToast(
      `Revisão recorrente (${days} dias) agendada para ${formatDateFull(nextDate)}.`
    );
  };

  const handleToggleVideo = (id: string) => {
    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, videoDone: !c.videoDone } : c))
    );
  };

  const handleTogglePdf = (id: string) => {
    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, pdfDone: !c.pdfDone } : c))
    );
  };

  const handleToggleQuestions = (id: string) => {
    setCards((prev) =>
      prev.map((c) => (c.id === id ? { ...c, questionsDone: !c.questionsDone } : c))
    );
  };

  const handleMoveToDate = (id: string, targetDate: string, targetIndex?: number) => {
    const movingCard = cards.find((c) => c.id === id);
    if (!movingCard) return;
    const sourceDate = movingCard.date;

    setCards((prev) => {
      const targetCard = prev.find((c) => c.id === id);
      if (!targetCard) return prev;

      const targetList = prev
        .filter((c) => c.date === targetDate && c.id !== id)
        .sort((a, b) => a.order - b.order);

      const insertAt =
        typeof targetIndex === 'number'
          ? Math.max(0, Math.min(targetIndex, targetList.length))
          : targetList.length;

      const updatedTargetList = [...targetList];
      updatedTargetList.splice(insertAt, 0, { ...targetCard, date: targetDate });

      const orderMap = new Map<string, { date: string; order: number }>();
      updatedTargetList.forEach((c, idx) => {
        orderMap.set(c.id, { date: targetDate, order: idx });
      });

      if (sourceDate !== targetDate) {
        const sourceList = prev
          .filter((c) => c.date === sourceDate && c.id !== id)
          .sort((a, b) => a.order - b.order);
        sourceList.forEach((c, idx) => {
          orderMap.set(c.id, { date: sourceDate, order: idx });
        });
      }

      return prev.map((c) => {
        const nextPos = orderMap.get(c.id);
        return nextPos ? { ...c, date: nextPos.date, order: nextPos.order } : c;
      });
    });

    if (sourceDate !== targetDate) {
      showToast(`Cartão movido para ${formatDateFull(targetDate)}.`);
    }
  };

  const handleSaveTaskModal = (
    cardData: Omit<StudyCard, 'id' | 'order'> & { id?: string },
    autoRevisions?: AutoRevisionSpec[]
  ) => {
    const buildAutoRevisionCards = (
      baseCards: StudyCard[],
      sourceId: string,
      revs: AutoRevisionSpec[]
    ): StudyCard[] => {
      const maxOrderByDate: Record<string, number> = {};
      baseCards.forEach((c) => {
        maxOrderByDate[c.date] = Math.max(maxOrderByDate[c.date] ?? -1, c.order);
      });
      const stamp = Date.now();
      return revs.map((rev, idx) => {
        const nextOrder = (maxOrderByDate[rev.date] ?? -1) + 1;
        maxOrderByDate[rev.date] = nextOrder;
        return {
          id: `rev-${rev.kind}-${stamp}-${idx}-${Math.random().toString(36).slice(2, 6)}`,
          date: rev.date,
          subject: cardData.subject,
          subjectLabel: cardData.subjectLabel,
          kind: rev.kind,
          kindLabel: rev.kindLabel,
          title: cardData.title,
          materialPdf: cardData.materialPdf,
          materialVideo: cardData.materialVideo,
          hasVideo: false,
          hasPdf: Boolean(cardData.hasPdf || cardData.materialPdf),
          hasQuestions: Boolean(cardData.hasQuestions ?? true),
          videoDone: false,
          pdfDone: false,
          questionsDone: false,
          questionsTotal: 0,
          questionsCorrect: 0,
          completed: false,
          order: nextOrder,
          notes:
            cardData.notes ||
            `Revisão automática do tópico de ${formatDateFull(cardData.date)}.`,
          trackedSeconds: 0,
          estimatedMinutes: 0,
          isCustom: true,
          disciplineColor: cardData.disciplineColor,
          sourceTopicCardId: sourceId,
        };
      });
    };

    if (cardData.id) {
      const existing = cards.find((c) => c.id === cardData.id);
      const prevSecs = existing?.trackedSeconds || 0;
      const nextSecs = cardData.trackedSeconds || 0;

      const updatedBase = cards.map((c) =>
        c.id === cardData.id ? { ...c, ...cardData } : c
      );
      const revCards =
        autoRevisions && autoRevisions.length > 0
          ? buildAutoRevisionCards(updatedBase, cardData.id, autoRevisions)
          : [];

      setCards([...updatedBase, ...revCards]);

      if (nextSecs !== prevSecs) {
        setSessionLogs((prev) =>
          syncManualSessionDelta(
            prev,
            {
              id: cardData.id!,
              date: cardData.date,
              subject: cardData.subject,
              title: cardData.title,
              kindLabel: cardData.kindLabel,
            },
            prevSecs,
            nextSecs
          )
        );
      }

      showToast(
        revCards.length > 0
          ? `Atividade atualizada com ${revCards.length} revisão(ões) automática(s).`
          : 'Atividade atualizada.'
      );
    } else {
      const maxOrder = cards
        .filter((c) => c.date === cardData.date)
        .reduce((m, c) => Math.max(m, c.order), -1);
      const newId = `custom-${Date.now()}`;
      const newCard: StudyCard = {
        ...cardData,
        id: newId,
        order: maxOrder + 1,
      };
      const baseWithTopic = [...cards, newCard];
      const revCards =
        autoRevisions && autoRevisions.length > 0
          ? buildAutoRevisionCards(baseWithTopic, newId, autoRevisions)
          : [];

      setCards([...baseWithTopic, ...revCards]);

      if ((cardData.trackedSeconds || 0) > 0) {
        setSessionLogs((prev) => [
          {
            id: `log-manual-${Date.now()}`,
            date: cardData.date,
            cardId: newId,
            subject: cardData.subject,
            title: cardData.title || cardData.kindLabel,
            durationSeconds: cardData.trackedSeconds,
            mode: 'manual',
            timestamp: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      // Jump to the week of the newly created card if needed
      const monday = getMondayOfWeek(cardData.date);
      const allWeeks = getWeeksRange(
        [...cards.map((c) => c.date), cardData.date, ...revCards.map((r) => r.date)],
        {
          isDefaultTemplate: activeSchedule.isDefaultTemplate,
          anchorDate: activeSchedule.anchorDate,
        }
      );
      const idx = allWeeks.findIndex((w) => w.monday === monday);
      if (idx >= 0) setSelectedWeekIndex(idx);

      showToast(
        revCards.length > 0
          ? `Tópico novo salvo com ${revCards.length} revisão(ões) automática(s) programada(s).`
          : 'Nova tarefa adicionada ao cronograma.'
      );
    }
  };

  const handleDeleteCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    setSessionLogs((prev) => prev.filter((l) => l.cardId !== id));
    if (linkedTimerCardId === id) {
      resetTimerSessionState();
      setLinkedTimerCardId(null);
    }
    showToast('Tarefa removida.');
  };

  const handleJumpToDate = (date: string) => {
    const monday = getMondayOfWeek(date);
    const idx = weeks.findIndex((w) => w.monday === monday);
    if (idx >= 0) {
      setSelectedWeekIndex(idx);
      setActiveView('schedule');
    }
  };

  const handleAddDiscipline = useCallback(
    (name: string, color: DisciplineColorKey): CustomDiscipline | null => {
      const trimmed = name.trim();
      if (!trimmed) return null;

      const existing = customDisciplines.find(
        (d) => d.name.trim().toLowerCase() === trimmed.toLowerCase()
      );
      if (existing) {
        showToast(`A disciplina “${existing.name}” já está cadastrada.`);
        return existing;
      }

      const matchesDefault = Object.values(SUBJECT_META).some(
        (m) => m.label.toLowerCase() === trimmed.toLowerCase()
      );
      if (matchesDefault) {
        showToast('Essa disciplina já existe nas opções padrão.');
        return null;
      }

      const created: CustomDiscipline = {
        id: `disc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        name: trimmed,
        color,
      };

      updateActiveSchedule((s) => ({
        ...s,
        customDisciplines: [...(s.customDisciplines || []), created],
      }));
      showToast(`Disciplina “${trimmed}” adicionada.`);
      return created;
    },
    [customDisciplines, updateActiveSchedule, showToast]
  );

  const handleDeleteDiscipline = useCallback(
    (id: string) => {
      const target = customDisciplines.find((d) => d.id === id);
      updateActiveSchedule((s) => ({
        ...s,
        customDisciplines: (s.customDisciplines || []).filter((d) => d.id !== id),
      }));
      if (target && subjectFilter === `label:${target.name}`) {
        setSubjectFilter('all');
      }
      if (target) {
        showToast(`Disciplina “${target.name}” removida.`);
      }
    },
    [customDisciplines, updateActiveSchedule, subjectFilter, showToast]
  );

  const selectBestWeekForSchedule = useCallback(
    (sched: StudySchedule) => {
      const schedWeeks = getWeeksRange(
        sched.cards.map((c) => c.date),
        { isDefaultTemplate: sched.isDefaultTemplate, anchorDate: sched.anchorDate }
      );
      const todayMon = getMondayOfWeek(todayIso);
      const todayIdx = schedWeeks.findIndex((w) => w.monday === todayMon);
      setSelectedWeekIndex(todayIdx >= 0 ? todayIdx : 0);
      setActiveView('schedule');
      setSearchQuery('');
      setSubjectFilter('all');
      setKindFilter('all');
      setSelectedAnalyticsDiscipline(null);
      setExampleBannerDismissed(false);
      setLinkedTimerCardId(null);
      resetTimerSessionState();
    },
    [todayIso, resetTimerSessionState]
  );

  const handleSelectSchedule = (id: string) => {
    const target = schedulesState.schedules.find((s) => s.id === id);
    if (!target) return;
    commitTimerElapsed();
    setSchedulesState((prev) => ({ ...prev, activeScheduleId: id }));
    selectBestWeekForSchedule(target);
    showToast(`Cronograma “${target.title}” aberto.`);
  };

  const handleCreateBlankSchedule = (title: string, anchorDate: string) => {
    commitTimerElapsed();
    const nextSched = createBlankSchedule(title, anchorDate);
    setSchedulesState((prev) => ({
      schedules: [...prev.schedules, nextSched],
      activeScheduleId: nextSched.id,
    }));
    selectBestWeekForSchedule(nextSched);
    showToast(`Novo cronograma “${nextSched.title}” criado.`);
  };

  const handleCreateFromExample = (title: string) => {
    commitTimerElapsed();
    const nextSched = createExampleGuideSchedule(title);
    setSchedulesState((prev) => ({
      schedules: [...prev.schedules, nextSched],
      activeScheduleId: nextSched.id,
    }));
    selectBestWeekForSchedule(nextSched);
    showToast(`Modelo com exemplos “${nextSched.title}” criado.`);
  };

  const handleDuplicateSchedule = (id: string) => {
    const source = schedulesState.schedules.find((s) => s.id === id);
    if (!source) return;
    commitTimerElapsed();
    const now = new Date().toISOString();
    const copy: StudySchedule = {
      ...source,
      id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      title: `${source.title} (Cópia)`,
      createdAt: now,
      updatedAt: now,
      cards: source.cards.map((c) => ({ ...c, googleEventId: undefined })),
      simulados: source.simulados.map((sim) => ({ ...sim })),
      sessionLogs: source.sessionLogs.map((l) => ({ ...l })),
      customDisciplines: (source.customDisciplines || []).map((d) => ({ ...d })),
    };
    setSchedulesState((prev) => ({
      schedules: [...prev.schedules, copy],
      activeScheduleId: copy.id,
    }));
    selectBestWeekForSchedule(copy);
    showToast(`Cópia “${copy.title}” criada.`);
  };

  const handleRenameSchedule = (id: string, title: string) => {
    const trimmed = title.trim();
    if (!trimmed) return;
    setSchedulesState((prev) => ({
      ...prev,
      schedules: prev.schedules.map((s) =>
        s.id === id ? { ...s, title: trimmed, updatedAt: new Date().toISOString() } : s
      ),
    }));
    showToast('Nome do cronograma atualizado.');
  };

  const handleDeleteSchedule = (id: string) => {
    if (schedulesState.schedules.length <= 1) return;
    const target = schedulesState.schedules.find((s) => s.id === id);
    const remaining = schedulesState.schedules.filter((s) => s.id !== id);
    const nextActive =
      schedulesState.activeScheduleId === id ? remaining[0] : activeSchedule;
    setSchedulesState({
      schedules: remaining,
      activeScheduleId: nextActive.id,
    });
    if (schedulesState.activeScheduleId === id) {
      selectBestWeekForSchedule(nextActive);
    }
    if (target) {
      showToast(`Cronograma “${target.title}” excluído.`);
    }
  };

  const handleConfirmPdfImport = (payload: {
    destination: PdfImportDestination;
    scheduleTitle: string;
    cards: StudyCard[];
  }) => {
    if (payload.destination === 'new') {
      commitTimerElapsed();
      const now = new Date().toISOString();
      const sortedDates = [...payload.cards].map((c) => c.date).sort();
      const newSchedule: StudySchedule = {
        id: `sched-pdf-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        title: payload.scheduleTitle,
        anchorDate: sortedDates[0] || todayIso,
        isDefaultTemplate: false,
        createdAt: now,
        updatedAt: now,
        cards: payload.cards,
        simulados: [],
        sessionLogs: [],
        customDisciplines: [],
      };
      setSchedulesState((prev) => ({
        schedules: [...prev.schedules, newSchedule],
        activeScheduleId: newSchedule.id,
      }));
      selectBestWeekForSchedule(newSchedule);
      showToast(
        `Cronograma “${newSchedule.title}” criado com ${payload.cards.length} tarefa(s).`
      );
    } else {
      const maxOrderByDate: Record<string, number> = {};
      cards.forEach((c) => {
        maxOrderByDate[c.date] = Math.max(maxOrderByDate[c.date] ?? -1, c.order);
      });
      const mergedIncoming = payload.cards.map((c) => {
        const nextOrd = (maxOrderByDate[c.date] ?? -1) + 1;
        maxOrderByDate[c.date] = nextOrd;
        return { ...c, order: nextOrd };
      });
      setCards((prev) => [...prev, ...mergedIncoming]);
      const firstDate = [...payload.cards].map((c) => c.date).sort()[0];
      if (firstDate) {
        const schedWeeks = getWeeksRange(
          [...cards.map((c) => c.date), ...payload.cards.map((c) => c.date)],
          { isDefaultTemplate: activeSchedule.isDefaultTemplate, anchorDate: activeSchedule.anchorDate }
        );
        const idx = schedWeeks.findIndex((w) => w.monday === getMondayOfWeek(firstDate));
        if (idx >= 0) setSelectedWeekIndex(idx);
      }
      showToast(`${payload.cards.length} tarefa(s) adicionada(s) ao cronograma.`);
    }
  };

  const handleConfirmCopyWeek = (payload: {
    targetMondays: string[];
    replaceExisting: boolean;
    resetProgress: boolean;
  }) => {
    if (!currentWeek || currentWeekCards.length === 0 || payload.targetMondays.length === 0) {
      return;
    }

    const sortedSource = [...currentWeekCards].sort(
      (a, b) => a.date.localeCompare(b.date) || a.order - b.order
    );

    const targetDatesSet = new Set<string>();
    payload.targetMondays.forEach((m) => {
      getWeekDates(m).forEach((d) => targetDatesSet.add(d));
    });

    const baseCards = payload.replaceExisting
      ? cards.filter((c) => !targetDatesSet.has(c.date))
      : [...cards];

    const maxOrderByDate: Record<string, number> = {};
    baseCards.forEach((c) => {
      maxOrderByDate[c.date] = Math.max(maxOrderByDate[c.date] ?? -1, c.order);
    });

    const stamp = Date.now();
    const clonedCards: StudyCard[] = [];

    payload.targetMondays.forEach((targetMonday, weekIdx) => {
      sortedSource.forEach((src, cardIdx) => {
        const dayOffset = getDayIndexMonFirst(src.date);
        const destDate = addDaysIso(targetMonday, dayOffset);
        const nextOrder = (maxOrderByDate[destDate] ?? -1) + 1;
        maxOrderByDate[destDate] = nextOrder;

        clonedCards.push({
          ...src,
          id: `copy-${stamp}-${weekIdx}-${cardIdx}-${Math.random().toString(36).slice(2, 6)}`,
          date: destDate,
          order: nextOrder,
          googleEventId: undefined,
          ...(payload.resetProgress
            ? {
                completed: false,
                videoDone: false,
                pdfDone: false,
                questionsDone: false,
                questionsTotal: undefined,
                questionsCorrect: undefined,
                trackedSeconds: 0,
              }
            : {}),
        });
      });
    });

    setCards([...baseCards, ...clonedCards]);
    showToast(
      `${clonedCards.length} atividade(s) copiada(s) para ${payload.targetMondays.length} ${
        payload.targetMondays.length === 1 ? 'semana' : 'semanas'
      }.`
    );
  };

  const handleRestoreBackup = (payload: ScheduleBackupPayload) => {
    if (Array.isArray(payload.schedules) && payload.schedules.length > 0) {
      const nextActiveId = payload.schedules.some((s) => s.id === payload.activeScheduleId)
        ? (payload.activeScheduleId as string)
        : payload.schedules[0].id;
      const restoredActive =
        payload.schedules.find((s) => s.id === nextActiveId) || payload.schedules[0];
      setSchedulesState({
        schedules: payload.schedules,
        activeScheduleId: nextActiveId,
      });
      selectBestWeekForSchedule(restoredActive);
    } else {
      const updatedActive: StudySchedule = {
        ...activeSchedule,
        title: payload.scheduleTitle || activeSchedule.title,
        cards: payload.cards,
        simulados: payload.simulados,
        sessionLogs: payload.sessionLogs,
        customDisciplines: payload.customDisciplines ?? activeSchedule.customDisciplines ?? [],
      };
      updateActiveSchedule((s) => ({
        ...s,
        title: payload.scheduleTitle || s.title,
        cards: payload.cards,
        simulados: payload.simulados,
        sessionLogs: payload.sessionLogs,
        customDisciplines: payload.customDisciplines ?? s.customDisciplines ?? [],
      }));
      selectBestWeekForSchedule(updatedActive);
    }
    if (payload.theme) setTheme(payload.theme);
    showToast('Backup restaurado com sucesso.');
  };

  const canUndoRecalculation =
    Boolean(recalcUndoSnapshot && recalcUndoSnapshot.scheduleId === activeSchedule.id);

  const handleApplyRecalculation = (result: RecalculateResult, startDate: string) => {
    runAutoBackup('Antes de recalcular atrasos');
    setRecalcUndoSnapshot({
      scheduleId: activeSchedule.id,
      cards: cards.map((c) => ({ ...c })),
      selectedWeekIndex,
      createdAt: new Date().toISOString(),
    });
    const keptIds = new Set(result.nextCards.map((c) => c.id));
    setCards(result.nextCards);
    if (linkedTimerCardId && !keptIds.has(linkedTimerCardId)) {
      setLinkedTimerCardId(null);
    }
    setRecalculateOpen(false);

    const schedWeeks = getWeeksRange(
      result.nextCards.map((c) => c.date),
      {
        isDefaultTemplate: activeSchedule.isDefaultTemplate,
        anchorDate: activeSchedule.anchorDate,
      }
    );
    const targetMon = getMondayOfWeek(startDate);
    const idx = schedWeeks.findIndex((w) => w.monday === targetMon);
    if (idx >= 0) {
      setSelectedWeekIndex(idx);
      setActiveView('schedule');
    }

    const parts: string[] = [];
    if (result.stats.movedCount > 0) parts.push(`${result.stats.movedCount} reagendado(s)`);
    if (result.stats.discardedCount > 0) parts.push(`${result.stats.discardedCount} revisão(ões) descartada(s)`);
    if (result.stats.mergedCount > 0) parts.push(`${result.stats.mergedCount} mesclado(s)`);
    showToast(
      parts.length > 0
        ? `Cronograma recalculado: ${parts.join(', ')}.`
        : 'Cronograma recalculado.',
      true
    );
  };

  const handleUndoRecalculation = () => {
    if (!recalcUndoSnapshot || recalcUndoSnapshot.scheduleId !== activeSchedule.id) return;
    setCards(recalcUndoSnapshot.cards);
    const restoredWeeks = getWeeksRange(
      recalcUndoSnapshot.cards.map((c) => c.date),
      {
        isDefaultTemplate: activeSchedule.isDefaultTemplate,
        anchorDate: activeSchedule.anchorDate,
      }
    );
    if (
      recalcUndoSnapshot.selectedWeekIndex >= 0 &&
      recalcUndoSnapshot.selectedWeekIndex < restoredWeeks.length
    ) {
      setSelectedWeekIndex(recalcUndoSnapshot.selectedWeekIndex);
    }
    setRecalcUndoSnapshot(null);
    showToast('Modificações do recálculo desfeitas.');
  };

  const currentTimerDisplaySeconds =
    timerMode === 'stopwatch'
      ? elapsedSeconds
      : Math.max(0, targetSeconds - elapsedSeconds);

  const currentWeekCards = useMemo(
    () =>
      currentWeek
        ? cards.filter((c) => currentWeek.dates.includes(c.date))
        : [],
    [cards, currentWeek]
  );

  return (
    <div className="min-h-screen bg-[#F4F8FD] bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.09),_transparent_55%)] text-slate-900 dark:bg-[#0B1120] dark:bg-[radial-gradient(ellipse_at_top,_rgba(56,189,248,0.08),_transparent_55%)] dark:text-slate-100">
      <TopBar
        scheduleTitle={scheduleTitle}
        schedulesCount={schedulesState.schedules.length}
        onUpdateScheduleTitle={(nextTitle) => {
          setScheduleTitle(nextTitle);
          showToast('Nome do cronograma atualizado.');
        }}
        onOpenSchedules={() => {
          setScheduleModalMode('manage');
          setScheduleManagerOpen(true);
        }}
        onOpenNewSchedule={() => {
          setScheduleModalMode('create');
          setScheduleManagerOpen(true);
        }}
        onOpenImportPdfNew={() => {
          setImportPdfDestination('new');
          setImportPdfOpen(true);
        }}
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenCalendar={() => setCalendarOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenNewTask={() => {
          setEditingCard(null);
          setPresetTaskDiscipline(null);
          setTaskModalDate(currentWeek?.dates[0] || todayIso);
          setTaskModalOpen(true);
        }}
        isSidebarOpen={sidebarOpen}
        onToggleSidebar={() => setSidebarOpen((open) => !open)}
        cloudUser={gcalUser}
        cloudSyncStatus={cloudSyncStatus}
        onOpenAccount={() => setAccountModalOpen(true)}
      />

      <ToolsBar
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        pendingNotificationsCount={activeReminderCount}
        overdueCount={rawOverdueCount}
        canUndoRecalculation={canUndoRecalculation}
        onOpenNotifications={() => setNotificationsOpen(true)}
        onOpenRecalculate={() => setRecalculateOpen(true)}
        onUndoRecalculation={handleUndoRecalculation}
        timerRunning={timerRunning}
        timerDisplaySeconds={currentTimerDisplaySeconds}
        activeBreakSuggested={activeBreakSuggested}
        onOpenTimer={() => setTimerOpen(true)}
      />

      <div className="mx-auto flex max-w-[1680px] min-h-[calc(100vh-112px)]">
        <WorkspaceSidebar
          isOpen={sidebarOpen}
          onClose={() => setSidebarOpen(false)}
          scheduleTitle={scheduleTitle}
          weeks={weeks}
          selectedWeekIndex={selectedWeekIndex}
          onSelectWeekIndex={setSelectedWeekIndex}
          onJumpToToday={() => handleJumpToDate(todayIso)}
          onOpenCopyWeek={() => setCopyWeekOpen(true)}
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          subjectFilter={subjectFilter}
          onSubjectFilterChange={setSubjectFilter}
          availableDisciplineLabels={availableDisciplineLabels}
          onOpenDisciplineModal={() => setDisciplineModalOpen(true)}
          kindFilter={kindFilter}
          onKindFilterChange={setKindFilter}
          overdueCount={rawOverdueCount}
          todayPendingCount={todayPendingCards.length}
          onOpenNotifications={() => setNotificationsOpen(true)}
          onOpenRecalculate={() => setRecalculateOpen(true)}
          activeBreakSuggested={activeBreakSuggested}
          isBreakActive={isBreakActive}
          onStartActiveBreak={handleStartActiveBreak}
          onDismissBreakSuggestion={handleDismissBreakSuggestion}
          showWeekControls={activeView === 'schedule'}
          showReminderNotice={
            notifSettings.enabled && activeReminderCount > 0 && !bannerReminderDismissed
          }
          onDismissReminderNotice={() => setBannerReminderDismissed(true)}
          showExampleNotice={
            Boolean(activeSchedule.isExampleTemplate) &&
            !exampleBannerDismissed &&
            activeView === 'schedule'
          }
          onDismissExampleNotice={() => setExampleBannerDismissed(true)}
        />

        {/* Main Content */}
        <main className="flex-1 min-w-0 pb-12">
          {activeView === 'schedule' && currentWeek ? (
            <WeeklyTable
              weekDates={currentWeek.dates}
              todayIso={todayIso}
              cards={filteredCards}
              customDisciplines={customDisciplines}
              calendarEvents={calendarEvents}
              activeTimerCardId={hasTimerInProgress ? linkedTimerCardId : null}
              weekLabel={currentWeek.label}
              canPrevWeek={selectedWeekIndex > 0}
              canNextWeek={selectedWeekIndex < weeks.length - 1}
              onPrevWeek={() => setSelectedWeekIndex((i) => Math.max(0, i - 1))}
              onNextWeek={() =>
                setSelectedWeekIndex((i) => Math.min(weeks.length - 1, i + 1))
              }
              onToggleComplete={handleToggleComplete}
              onToggleVideo={handleToggleVideo}
              onTogglePdf={handleTogglePdf}
              onToggleQuestions={handleToggleQuestions}
              onMoveToDate={handleMoveToDate}
              onAddTaskForDate={(date) => {
                setEditingCard(null);
                setPresetTaskDiscipline(null);
                setTaskModalDate(date);
                setTaskModalOpen(true);
              }}
              onEditCard={(card) => {
                setEditingCard(card);
                setPresetTaskDiscipline(null);
                setTaskModalDate(card.date);
                setTaskModalOpen(true);
              }}
              onDeleteCard={handleDeleteCard}
              onStartTimer={handleStartCardTimer}
            />
          ) : (
            <AnalyticsDashboard
              cards={cards}
              customDisciplines={customDisciplines}
              simulados={simulados}
              sessionLogs={sessionLogs}
              todayIso={todayIso}
              onAddSimulado={(score) => {
                setSimulados((prev) => [...prev, { ...score, id: `sim-${Date.now()}` }]);
                showToast('Resultado do simulado registrado.');
              }}
              onDeleteSimulado={(id) => {
                setSimulados((prev) => prev.filter((s) => s.id !== id));
              }}
              onSelectDiscipline={(selection) => setSelectedAnalyticsDiscipline(selection)}
            />
          )}
        </main>
      </div>

      {/* Modals & Drawers */}
      <TaskModal
        isOpen={taskModalOpen}
        initialDate={taskModalDate}
        editingCard={editingCard}
        customDisciplines={customDisciplines}
        initialPresetDiscipline={presetTaskDiscipline}
        onAddDiscipline={handleAddDiscipline}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingCard(null);
          setPresetTaskDiscipline(null);
        }}
        onSave={handleSaveTaskModal}
      />

      <CompleteTaskModal
        card={completingCard}
        onClose={() => setCompletingCardId(null)}
        onConfirmComplete={handleConfirmComplete}
      />

      <RecurringRevisionModal
        card={recurringPromptCard}
        todayIso={todayIso}
        onClose={() => setRecurringPromptCard(null)}
        onConfirmRecurrence={handleConfirmRecurringRevision}
      />

      <StudyTimer
        isOpen={timerOpen}
        onClose={() => setTimerOpen(false)}
        mode={timerMode}
        onChangeMode={(m) => {
          commitTimerElapsed();
          setTimerRunning(false);
          setElapsedSeconds(0);
          committedElapsedRef.current = 0;
          setCommittedElapsed(0);
          activeTimerLogIdRef.current = null;
          setTimerMode(m);
        }}
        isRunning={timerRunning}
        elapsedSeconds={elapsedSeconds}
        unsavedSeconds={Math.max(0, elapsedSeconds - committedElapsed)}
        targetSeconds={targetSeconds}
        pomodoroMinutes={pomodoroMinutes}
        onChangePomodoroMinutes={(mins) => {
          commitTimerElapsed();
          setPomodoroMinutes(mins);
          setElapsedSeconds(0);
          committedElapsedRef.current = 0;
          setCommittedElapsed(0);
          activeTimerLogIdRef.current = null;
        }}
        countdownSeconds={countdownSeconds}
        onChangeCountdownSeconds={(secs) => {
          commitTimerElapsed();
          setCountdownSeconds(secs);
          setElapsedSeconds(0);
          committedElapsedRef.current = 0;
          setCommittedElapsed(0);
          activeTimerLogIdRef.current = null;
        }}
        linkedCard={linkedTimerCard}
        availableCards={currentWeekCards.filter((c) => c.kind !== 'folga')}
        onSelectCard={(nextId) => {
          if (nextId !== linkedTimerCardId) {
            if (committedElapsedRef.current > 0) {
              activeTimerLogIdRef.current = null;
            }
            setLinkedTimerCardId(nextId);
          }
        }}
        onToggleRun={() => {
          if (timerRunning) {
            setTimerRunning(false);
            exitImmersiveMode();
          } else {
            if (isCycleCompleted) {
              setElapsedSeconds(0);
              elapsedSecondsRef.current = 0;
              committedElapsedRef.current = 0;
              setCommittedElapsed(0);
              activeTimerLogIdRef.current = null;
              setTimerSessionEpoch((e) => e + 1);
            }
            setTimerRunning(true);
            enterImmersiveMode();
          }
        }}
        onSaveSession={() => {
          const delta = commitTimerElapsed();
          resetTimerSessionState();
          setTimerOpen(false);
          if (delta > 0) {
            const savedLabel = formatHoursMinutes(delta);
            showToast(
              linkedTimerCard
                ? `Tempo salvo no card (+${savedLabel})!`
                : `Tempo salvo em Desempenho (+${savedLabel})!`
            );
          }
        }}
        onReset={() => {
          resetTimerSessionState();
        }}
        activeBreakEnabled={activeBreakEnabled}
        onToggleActiveBreakEnabled={(enabled) => {
          setActiveBreakEnabled(enabled);
          if (!enabled) {
            setActiveBreakSuggested(false);
          }
        }}
        continuousStudySeconds={continuousStudySeconds}
        activeBreakThresholdSeconds={ACTIVE_BREAK_THRESHOLD_SECONDS}
        activeBreakSuggested={activeBreakSuggested}
        isBreakActive={isBreakActive}
        breakRunning={breakRunning}
        breakSecondsRemaining={breakSecondsRemaining}
        onStartBreak={handleStartActiveBreak}
        onToggleBreakRun={() => setBreakRunning((r) => !r)}
        onFinishBreak={handleFinishActiveBreak}
        onDismissBreakSuggestion={handleDismissBreakSuggestion}
      />

      <TimerSwitchConfirmModal
        isOpen={pendingTimerSwitchCard !== null}
        currentCard={linkedTimerCard}
        nextCard={pendingTimerSwitchCard}
        elapsedSeconds={elapsedSeconds}
        timerRunning={timerRunning}
        onCancel={() => setPendingTimerSwitchCard(null)}
        onResumeCurrent={() => {
          setPendingTimerSwitchCard(null);
          if (!isBreakActive) {
            setTimerRunning(true);
          }
          setTimerOpen(true);
          enterImmersiveMode();
        }}
        onConfirmSwitch={() => {
          if (pendingTimerSwitchCard) {
            startFreshCardTimer(pendingTimerSwitchCard);
          }
          setPendingTimerSwitchCard(null);
        }}
      />

      <NotificationsPanel
        isOpen={notificationsOpen}
        onClose={() => setNotificationsOpen(false)}
        overdueCards={overdueCards}
        todayCards={todayPendingCards}
        upcomingCards={upcomingCards}
        settings={notifSettings}
        onUpdateSettings={setNotifSettings}
        onToggleComplete={handleToggleComplete}
        onJumpToDate={handleJumpToDate}
        onSnoozeToday={(id) =>
          setNotifSettings((prev) => ({
            ...prev,
            snoozedDates: { ...prev.snoozedDates, [id]: todayIso },
          }))
        }
        onRequestBrowserPermission={handleRequestBrowserNotifications}
        onOpenRecalculate={() => setRecalculateOpen(true)}
      />

      <GoogleCalendarPanel
        isOpen={calendarOpen}
        onClose={() => setCalendarOpen(false)}
        user={gcalUser}
        hasToken={hasGcalToken}
        isLoggingIn={isGcalLoggingIn}
        isSyncing={isGcalSyncing}
        syncError={gcalError}
        weekLabel={currentWeek?.label || ''}
        weekCards={currentWeekCards}
        allCards={cards}
        calendarEvents={calendarEvents}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onRefreshEvents={() => {
          if (currentWeek) loadWeekCalendar(currentWeek.monday, currentWeek.sunday);
        }}
        onConfirmSyncWeek={handleConfirmSyncWeek}
        onConfirmDeleteSyncedEvents={handleConfirmDeleteSyncedEvents}
        onNotify={(msg) => showToast(msg)}
      />

      <BackupModal
        isOpen={backupOpen}
        onClose={() => setBackupOpen(false)}
        autoBackups={autoBackups}
        lastAutoBackupTime={lastAutoBackupTime}
        onExportJson={() => {
          const payload = buildBackupPayload(
            cards,
            simulados,
            sessionLogs,
            theme,
            scheduleTitle,
            schedulesState.schedules,
            schedulesState.activeScheduleId,
            customDisciplines
          );
          downloadJsonFile(payload);
          showToast('Backup JSON exportado.');
        }}
        onExportCsv={() => {
          downloadCsvFile(cards, scheduleTitle);
          showToast('Planilha CSV exportada.');
        }}
        onCreateManualSnapshot={() => {
          runAutoBackup('Ponto de restauração manual');
          showToast('Novo ponto de backup salvo.');
        }}
        onRestoreBackup={handleRestoreBackup}
      />

      <ScheduleManagerModal
        isOpen={scheduleManagerOpen}
        mode={scheduleModalMode}
        schedules={schedulesState.schedules}
        activeScheduleId={schedulesState.activeScheduleId}
        onClose={() => setScheduleManagerOpen(false)}
        onSelectSchedule={handleSelectSchedule}
        onCreateBlankSchedule={handleCreateBlankSchedule}
        onCreateFromExample={handleCreateFromExample}
        onDuplicateSchedule={handleDuplicateSchedule}
        onRenameSchedule={handleRenameSchedule}
        onDeleteSchedule={handleDeleteSchedule}
      />

      <ImportPdfModal
        isOpen={importPdfOpen}
        defaultDestination={importPdfDestination}
        currentScheduleTitle={scheduleTitle}
        onClose={() => setImportPdfOpen(false)}
        onConfirmImport={handleConfirmPdfImport}
      />

      <CopyWeekModal
        isOpen={copyWeekOpen}
        sourceWeek={currentWeek}
        sourceCards={currentWeekCards}
        weeks={weeks}
        allCards={cards}
        onClose={() => setCopyWeekOpen(false)}
        onConfirmCopy={handleConfirmCopyWeek}
      />

      <DisciplineManagerModal
        isOpen={disciplineModalOpen}
        customDisciplines={customDisciplines}
        onClose={() => setDisciplineModalOpen(false)}
        onAddDiscipline={(name, color) => {
          handleAddDiscipline(name, color);
        }}
        onDeleteDiscipline={handleDeleteDiscipline}
      />

      <DisciplineDetailModal
        selection={selectedAnalyticsDiscipline}
        cards={cards}
        simulados={simulados}
        todayIso={todayIso}
        onClose={() => setSelectedAnalyticsDiscipline(null)}
        onToggleComplete={handleToggleComplete}
        onEditCard={(card) => {
          setEditingCard(card);
          setPresetTaskDiscipline(null);
          setTaskModalDate(card.date);
          setTaskModalOpen(true);
        }}
        onJumpToDate={handleJumpToDate}
        onAddTaskForDiscipline={(sel) => {
          setEditingCard(null);
          setPresetTaskDiscipline({ subject: sel.subject, customLabel: sel.customLabel });
          setTaskModalDate(currentWeek?.dates[0] || todayIso);
          setTaskModalOpen(true);
        }}
      />

      <RecalculateScheduleModal
        isOpen={recalculateOpen}
        cards={cards}
        todayIso={todayIso}
        isDefaultTemplate={activeSchedule.isDefaultTemplate}
        canUndoRecalculation={canUndoRecalculation}
        onClose={() => setRecalculateOpen(false)}
        onApplyRecalculation={handleApplyRecalculation}
        onUndoRecalculation={handleUndoRecalculation}
      />

      <CloudAccountModal
        key={authRevision}
        isOpen={accountModalOpen}
        onClose={() => setAccountModalOpen(false)}
        user={gcalUser}
        syncStatus={cloudSyncStatus}
        lastSyncTime={cloudLastSyncTime}
        syncError={cloudSyncError}
        isSigningIn={isAccountSigningIn}
        schedulesCount={schedulesState.schedules.length}
        onSignIn={handleAccountSignIn}
        onEmailSignIn={handleEmailSignIn}
        onEmailSignUp={handleEmailSignUp}
        onPasswordReset={handlePasswordReset}
        onResendVerification={handleResendVerification}
        onRefreshVerification={handleRefreshVerification}
        onLinkPassword={handleLinkPassword}
        onSignOut={handleAccountSignOut}
        onSyncNow={() => void pushDirtyCloudChanges()}
      />

      {!isTimerFullscreen && <OfflineIndicator />}

      {/* Toast Notification */}
      {toastMessage && !isTimerFullscreen && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-[110] flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          <span>{toastMessage}</span>
          {toastWithUndo && canUndoRecalculation && (
            <button
              type="button"
              onClick={handleUndoRecalculation}
              className="inline-flex items-center gap-1 rounded-md bg-amber-500 px-2.5 py-1 text-[11px] font-semibold text-slate-950 hover:bg-amber-400 transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" aria-hidden="true" />
              <span>Desfazer</span>
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setToastMessage(null);
              setToastWithUndo(false);
            }}
            aria-label="Fechar aviso"
            className="text-slate-400 hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
          </button>
        </div>
      )}
    </div>
  );
}
