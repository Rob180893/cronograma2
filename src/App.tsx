import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { User } from 'firebase/auth';
import { Bell, X } from 'lucide-react';
import { createInitialScheduleCards } from './data/seducMaSchedule';
import {
  AutoBackupSnapshot,
  CalendarEventItem,
  NotificationSettings,
  ScheduleBackupPayload,
  SimuladoScore,
  StudyCard,
  StudySessionLog,
  SubjectKey,
} from './types/schedule';
import {
  addDaysIso,
  formatDateFull,
  getMondayOfWeek,
  getTodayIso,
  getWeeksRange,
} from './utils/dateUtils';
import {
  buildBackupPayload,
  createAutoBackupSnapshot,
  DEFAULT_SCHEDULE_TITLE,
  downloadCsvFile,
  downloadJsonFile,
  loadAutoBackups,
  loadCards,
  loadNotificationSettings,
  loadScheduleTitle,
  loadSessionLogs,
  loadSimulados,
  loadTheme,
  saveCards,
  saveNotificationSettings,
  saveScheduleTitle,
  saveSessionLogs,
  saveSimulados,
  saveTheme,
} from './services/storageBackup';
import {
  getAccessToken,
  googleLogout,
  googleSignIn,
  initGoogleAuth,
} from './services/googleAuth';
import {
  deleteCalendarEvent,
  fetchWeekCalendarEvents,
  upsertStudyCardToCalendar,
} from './services/googleCalendar';
import { ActiveView, TopBar } from './components/TopBar';
import { KindFilter, WorkspaceToolbar } from './components/WorkspaceToolbar';
import { WeeklyTable } from './components/WeeklyTable';
import { TaskModal } from './components/TaskModal';
import { CompleteTaskModal } from './components/CompleteTaskModal';
import { AnalyticsDashboard } from './components/AnalyticsDashboard';
import { StudyTimer, TimerMode } from './components/StudyTimer';
import { NotificationsPanel } from './components/NotificationsPanel';
import { GoogleCalendarPanel } from './components/GoogleCalendarPanel';
import { BackupModal } from './components/BackupModal';
import { OfflineIndicator } from './components/OfflineIndicator';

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

export default function App() {
  const todayIso = getTodayIso();

  // Core Persistent State
  const [scheduleTitle, setScheduleTitle] = useState<string>(() => loadScheduleTitle());
  const [cards, setCards] = useState<StudyCard[]>(() => loadCards());
  const [simulados, setSimulados] = useState<SimuladoScore[]>(() => loadSimulados());
  const [sessionLogs, setSessionLogs] = useState<StudySessionLog[]>(() => loadSessionLogs());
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
  const [subjectFilter, setSubjectFilter] = useState<SubjectKey | 'all'>('all');
  const [kindFilter, setKindFilter] = useState<KindFilter>('all');

  const weeks = useMemo(() => {
    const extraDates = cards.map((c) => c.date);
    return getWeeksRange(extraDates);
  }, [cards]);

  const [selectedWeekIndex, setSelectedWeekIndex] = useState<number>(() => {
    const initialWeeks = getWeeksRange();
    const todayMonday = getMondayOfWeek(getTodayIso());
    const idx = initialWeeks.findIndex((w) => w.monday === todayMonday);
    return idx >= 0 ? idx : 0;
  });

  const currentWeek = weeks[Math.min(selectedWeekIndex, Math.max(0, weeks.length - 1))];

  // Modals / Drawers
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [taskModalDate, setTaskModalDate] = useState(todayIso);
  const [editingCard, setEditingCard] = useState<StudyCard | null>(null);
  const [completingCardId, setCompletingCardId] = useState<string | null>(null);
  const [timerOpen, setTimerOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [calendarOpen, setCalendarOpen] = useState(false);
  const [backupOpen, setBackupOpen] = useState(false);

  // Toast feedback
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const showToast = useCallback((msg: string) => {
    setToastMessage(msg);
  }, []);

  useEffect(() => {
    if (!toastMessage) return;
    const t = window.setTimeout(() => setToastMessage(null), 4000);
    return () => window.clearTimeout(t);
  }, [toastMessage]);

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

  // Persist schedule title & sync browser tab title
  useEffect(() => {
    saveScheduleTitle(scheduleTitle);
    document.title = scheduleTitle;
  }, [scheduleTitle]);

  // Persist primary state
  useEffect(() => {
    saveCards(cards);
  }, [cards]);

  useEffect(() => {
    saveSimulados(simulados);
  }, [simulados]);

  useEffect(() => {
    saveSessionLogs(sessionLogs);
  }, [sessionLogs]);

  useEffect(() => {
    saveNotificationSettings(notifSettings);
  }, [notifSettings]);

  // Automatic Backup Engine: debounced snapshot on meaningful changes + periodic backup
  const isFirstRenderRef = useRef(true);
  const autoBackupTimerRef = useRef<number | null>(null);

  const runAutoBackup = useCallback(
    (reason: string) => {
      const payload = buildBackupPayload(cards, simulados, sessionLogs, theme, scheduleTitle);
      const next = createAutoBackupSnapshot(payload, reason);
      setAutoBackups(next);
      if (next[0]) {
        setLastAutoBackupTime(next[0].createdAt);
      }
    },
    [cards, simulados, sessionLogs, theme, scheduleTitle]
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
  }, [cards, simulados, sessionLogs, runAutoBackup]);

  // Study Timer State
  const [timerMode, setTimerMode] = useState<TimerMode>('pomodoro');
  const [pomodoroMinutes, setPomodoroMinutes] = useState(25);
  const [countdownSeconds, setCountdownSeconds] = useState(30 * 60);
  const [timerRunning, setTimerRunning] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const [linkedTimerCardId, setLinkedTimerCardId] = useState<string | null>(null);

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

  useEffect(() => {
    if (!timerRunning) return;
    const interval = window.setInterval(() => {
      setElapsedSeconds((prev) => {
        const next = prev + 1;
        if (timerMode !== 'stopwatch' && targetSeconds > 0 && next >= targetSeconds) {
          setTimerRunning(false);
          playTimerChime();
          showToast('Tempo do cronômetro concluído! Salve sua sessão.');
          return targetSeconds;
        }
        return next;
      });
    }, 1000);
    return () => window.clearInterval(interval);
  }, [timerRunning, timerMode, targetSeconds, showToast]);

  const handleSaveTimerSession = () => {
    if (elapsedSeconds < 5) return;
    const log: StudySessionLog = {
      id: `log-${Date.now()}`,
      date: todayIso,
      cardId: linkedTimerCard?.id,
      subject: linkedTimerCard?.subject || 'personalizada',
      title: linkedTimerCard ? (linkedTimerCard.title || linkedTimerCard.kindLabel) : 'Sessão livre de estudos',
      durationSeconds: elapsedSeconds,
      mode: timerMode,
      timestamp: new Date().toISOString(),
    };
    setSessionLogs((prev) => [log, ...prev]);

    if (linkedTimerCard) {
      setCards((prev) =>
        prev.map((c) =>
          c.id === linkedTimerCard.id
            ? { ...c, trackedSeconds: (c.trackedSeconds || 0) + elapsedSeconds }
            : c
        )
      );
    }

    setTimerRunning(false);
    setElapsedSeconds(0);
    showToast('Tempo registrado no seu painel de desempenho.');
  };

  // Automatic Deadline Notifications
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
    if (activeReminderCount === 0) return;

    if (
      notifSettings.browserNotifications &&
      typeof window !== 'undefined' &&
      'Notification' in window &&
      Notification.permission === 'granted'
    ) {
      new Notification('SEDUC-MA Cronograma de Estudos', {
        body: `Você tem ${todayPendingCards.length} tarefa(s) para hoje e ${overdueCards.length} pendência(s) atrasada(s).`,
      });
    }
  }, [
    notifSettings.enabled,
    notifSettings.browserNotifications,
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

  // Google Calendar Integration State
  const [gcalUser, setGcalUser] = useState<User | null>(null);
  const [hasGcalToken, setHasGcalToken] = useState(false);
  const [isGcalLoggingIn, setIsGcalLoggingIn] = useState(false);
  const [isGcalSyncing, setIsGcalSyncing] = useState(false);
  const [gcalError, setGcalError] = useState<string | null>(null);
  const [calendarEvents, setCalendarEvents] = useState<CalendarEventItem[]>([]);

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
      if (subjectFilter !== 'all' && card.subject !== subjectFilter) return false;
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
      setCompletingCardId(id);
    }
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

    if (existing && updates.trackedSeconds > prevSecs) {
      const delta = updates.trackedSeconds - prevSecs;
      setSessionLogs((prev) => [
        {
          id: `log-manual-${Date.now()}`,
          date: existing.date,
          cardId: existing.id,
          subject: existing.subject,
          title: existing.title || existing.kindLabel,
          durationSeconds: delta,
          mode: 'manual',
          timestamp: new Date().toISOString(),
        },
        ...prev,
      ]);
    }

    setCompletingCardId(null);
    showToast('Atividade concluída.');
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

  const handleMoveToDate = (id: string, targetDate: string) => {
    setCards((prev) => {
      const targetMaxOrder = prev
        .filter((c) => c.date === targetDate)
        .reduce((max, c) => Math.max(max, c.order), -1);
      return prev.map((c) =>
        c.id === id ? { ...c, date: targetDate, order: targetMaxOrder + 1 } : c
      );
    });
    showToast(`Cartão movido para ${formatDateFull(targetDate)}.`);
  };

  const handleSaveTaskModal = (
    cardData: Omit<StudyCard, 'id' | 'order'> & { id?: string }
  ) => {
    if (cardData.id) {
      const existing = cards.find((c) => c.id === cardData.id);
      const prevSecs = existing?.trackedSeconds || 0;
      const nextSecs = cardData.trackedSeconds || 0;

      setCards((prev) =>
        prev.map((c) => (c.id === cardData.id ? { ...c, ...cardData } : c))
      );

      if (nextSecs > prevSecs) {
        const delta = nextSecs - prevSecs;
        setSessionLogs((prev) => [
          {
            id: `log-manual-${Date.now()}`,
            date: cardData.date,
            cardId: cardData.id,
            subject: cardData.subject,
            title: cardData.title || cardData.kindLabel,
            durationSeconds: delta,
            mode: 'manual',
            timestamp: new Date().toISOString(),
          },
          ...prev,
        ]);
      }

      showToast('Atividade atualizada.');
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
      setCards((prev) => [...prev, newCard]);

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
      const allWeeks = getWeeksRange([...cards.map((c) => c.date), cardData.date]);
      const idx = allWeeks.findIndex((w) => w.monday === monday);
      if (idx >= 0) setSelectedWeekIndex(idx);

      showToast('Nova tarefa adicionada ao cronograma.');
    }
  };

  const handleDeleteCard = (id: string) => {
    setCards((prev) => prev.filter((c) => c.id !== id));
    if (linkedTimerCardId === id) setLinkedTimerCardId(null);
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

  const handleRestoreBackup = (payload: ScheduleBackupPayload) => {
    setCards(payload.cards);
    setSimulados(payload.simulados);
    setSessionLogs(payload.sessionLogs);
    if (payload.theme) setTheme(payload.theme);
    if (payload.scheduleTitle) setScheduleTitle(payload.scheduleTitle);
    showToast('Backup restaurado com sucesso.');
  };

  const handleResetToDefault = () => {
    const fresh = createInitialScheduleCards();
    setScheduleTitle(DEFAULT_SCHEDULE_TITLE);
    setCards(fresh);
    setSimulados([]);
    setSessionLogs([]);
    setSelectedWeekIndex(0);
    showToast('Cronograma restaurado para o padrão original SEDUC-MA.');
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
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      <TopBar
        scheduleTitle={scheduleTitle}
        onUpdateScheduleTitle={(nextTitle) => {
          setScheduleTitle(nextTitle);
          showToast('Nome do cronograma atualizado.');
        }}
        activeView={activeView}
        onSelectView={setActiveView}
        onOpenCalendar={() => setCalendarOpen(true)}
        onOpenBackup={() => setBackupOpen(true)}
        onOpenNewTask={() => {
          setEditingCard(null);
          setTaskModalDate(currentWeek?.dates[0] || todayIso);
          setTaskModalOpen(true);
        }}
      />

      <WorkspaceToolbar
        weeks={weeks}
        selectedWeekIndex={selectedWeekIndex}
        onSelectWeekIndex={setSelectedWeekIndex}
        onJumpToToday={() => handleJumpToDate(todayIso)}
        searchQuery={searchQuery}
        onSearchChange={setSearchQuery}
        subjectFilter={subjectFilter}
        onSubjectFilterChange={setSubjectFilter}
        kindFilter={kindFilter}
        onKindFilterChange={setKindFilter}
        theme={theme}
        onToggleTheme={() => setTheme((t) => (t === 'dark' ? 'light' : 'dark'))}
        pendingNotificationsCount={activeReminderCount}
        onOpenNotifications={() => setNotificationsOpen(true)}
        timerRunning={timerRunning}
        timerDisplaySeconds={currentTimerDisplaySeconds}
        onOpenTimer={() => setTimerOpen(true)}
        showWeekControls={activeView === 'schedule'}
      />

      {/* Automatic Deadline Alert Strip (only shown when enabled and there are pending/overdue tasks) */}
      {notifSettings.enabled &&
        activeReminderCount > 0 &&
        !bannerReminderDismissed && (
          <div className="border-b border-amber-200 bg-amber-50/90 dark:border-amber-900/60 dark:bg-amber-950/30">
            <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-3 px-4 py-2 text-xs sm:px-6">
              <div className="flex items-center gap-2 text-amber-900 dark:text-amber-200">
                <Bell className="h-3.5 w-3.5 shrink-0 text-amber-600 dark:text-amber-400" />
                <span>
                  Lembrete automático:{' '}
                  {overdueCards.length > 0 && (
                    <strong className="font-semibold">
                      {overdueCards.length} atrasada(s)
                    </strong>
                  )}
                  {overdueCards.length > 0 && todayPendingCards.length > 0 && ' e '}
                  {todayPendingCards.length > 0 && (
                    <strong className="font-semibold">
                      {todayPendingCards.length} pendente(s) para hoje
                    </strong>
                  )}
                  .
                </span>
                <button
                  type="button"
                  onClick={() => setNotificationsOpen(true)}
                  className="font-semibold underline underline-offset-2 hover:text-amber-700 dark:hover:text-amber-100 cursor-pointer"
                >
                  Ver lembretes
                </button>
              </div>
              <button
                type="button"
                onClick={() => setBannerReminderDismissed(true)}
                aria-label="Ocultar aviso"
                className="text-amber-700 hover:text-amber-900 dark:text-amber-300 dark:hover:text-amber-100 cursor-pointer"
              >
                <X className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>
        )}

      {/* Main Content */}
      <main className="pb-12">
        {activeView === 'schedule' && currentWeek ? (
          <WeeklyTable
            weekDates={currentWeek.dates}
            todayIso={todayIso}
            cards={filteredCards}
            calendarEvents={calendarEvents}
            activeTimerCardId={timerRunning ? linkedTimerCardId : null}
            onToggleComplete={handleToggleComplete}
            onToggleVideo={handleToggleVideo}
            onTogglePdf={handleTogglePdf}
            onToggleQuestions={handleToggleQuestions}
            onMoveToDate={handleMoveToDate}
            onAddTaskForDate={(date) => {
              setEditingCard(null);
              setTaskModalDate(date);
              setTaskModalOpen(true);
            }}
            onEditCard={(card) => {
              setEditingCard(card);
              setTaskModalDate(card.date);
              setTaskModalOpen(true);
            }}
            onDeleteCard={handleDeleteCard}
            onStartTimer={(card) => {
              setLinkedTimerCardId(card.id);
              if (card.kind === 'prova') {
                setTimerMode('countdown');
                setCountdownSeconds(240 * 60);
              } else {
                setTimerMode('pomodoro');
              }
              setElapsedSeconds(0);
              setTimerRunning(true);
              setTimerOpen(true);
            }}
          />
        ) : (
          <AnalyticsDashboard
            cards={cards}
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
          />
        )}
      </main>

      {/* Modals & Drawers */}
      <TaskModal
        isOpen={taskModalOpen}
        initialDate={taskModalDate}
        editingCard={editingCard}
        onClose={() => {
          setTaskModalOpen(false);
          setEditingCard(null);
        }}
        onSave={handleSaveTaskModal}
      />

      <CompleteTaskModal
        card={completingCard}
        onClose={() => setCompletingCardId(null)}
        onConfirmComplete={handleConfirmComplete}
      />

      <StudyTimer
        isOpen={timerOpen}
        onClose={() => setTimerOpen(false)}
        mode={timerMode}
        onChangeMode={(m) => {
          setTimerRunning(false);
          setElapsedSeconds(0);
          setTimerMode(m);
        }}
        isRunning={timerRunning}
        elapsedSeconds={elapsedSeconds}
        targetSeconds={targetSeconds}
        pomodoroMinutes={pomodoroMinutes}
        onChangePomodoroMinutes={(mins) => {
          setPomodoroMinutes(mins);
          setElapsedSeconds(0);
        }}
        countdownSeconds={countdownSeconds}
        onChangeCountdownSeconds={(secs) => {
          setCountdownSeconds(secs);
          setElapsedSeconds(0);
        }}
        linkedCard={linkedTimerCard}
        availableCards={currentWeekCards.filter((c) => c.kind !== 'folga')}
        onSelectCard={setLinkedTimerCardId}
        onToggleRun={() => setTimerRunning((r) => !r)}
        onReset={() => {
          setTimerRunning(false);
          setElapsedSeconds(0);
        }}
        onSaveSession={handleSaveTimerSession}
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
        calendarEvents={calendarEvents}
        onSignIn={handleGoogleSignIn}
        onSignOut={handleGoogleSignOut}
        onRefreshEvents={() => {
          if (currentWeek) loadWeekCalendar(currentWeek.monday, currentWeek.sunday);
        }}
        onConfirmSyncWeek={handleConfirmSyncWeek}
        onConfirmDeleteSyncedEvents={handleConfirmDeleteSyncedEvents}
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
            scheduleTitle
          );
          downloadJsonFile(payload);
          showToast('Backup JSON exportado.');
        }}
        onExportCsv={() => {
          downloadCsvFile(cards);
          showToast('Planilha CSV exportada.');
        }}
        onCreateManualSnapshot={() => {
          runAutoBackup('Ponto de restauração manual');
          showToast('Novo ponto de backup salvo.');
        }}
        onRestoreBackup={handleRestoreBackup}
        onResetToDefault={handleResetToDefault}
      />

      <OfflineIndicator />

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 flex items-center gap-3 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-xs font-medium text-white shadow-lg dark:border-slate-700 dark:bg-slate-800"
        >
          <span>{toastMessage}</span>
          <button
            type="button"
            onClick={() => setToastMessage(null)}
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
