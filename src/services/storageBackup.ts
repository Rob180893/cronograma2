import {
  AutoBackupSnapshot,
  CustomDiscipline,
  NotificationSettings,
  ScheduleBackupPayload,
  SimuladoScore,
  StudyCard,
  StudySchedule,
  StudySessionLog,
} from '../types/schedule';
import { createInitialScheduleCards } from '../data/seducMaSchedule';
import { createOnboardingExampleSchedule } from '../data/onboardingTemplate';

const STORAGE_KEYS = {
  CARDS: 'seduc_ma_planner_cards_v1',
  SIMULADOS: 'seduc_ma_planner_simulados_v1',
  SESSION_LOGS: 'seduc_ma_planner_logs_v1',
  THEME: 'seduc_ma_planner_theme_v1',
  AUTO_BACKUPS: 'seduc_ma_planner_autobackups_v1',
  NOTIF_SETTINGS: 'seduc_ma_planner_notif_v1',
  QUESTIONS_MIGRATED: 'seduc_ma_planner_questions_migrated_v1',
  SCHEDULE_TITLE: 'seduc_ma_planner_title_v1',
  SCHEDULES_LIST: 'seduc_ma_planner_schedules_v2',
  ACTIVE_SCHEDULE_ID: 'seduc_ma_planner_active_schedule_v2',
};

export const DEFAULT_SCHEDULE_TITLE = 'SEDUC-MA Planner';
const MAX_AUTO_BACKUPS = 8;

export function slugifyScheduleTitle(title: string): string {
  return (
    title
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '') || 'cronograma'
  );
}

export function loadScheduleTitle(): string {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.SCHEDULE_TITLE);
    if (saved && saved.trim()) return saved.trim();
  } catch {
    // ignore storage access issues
  }
  return DEFAULT_SCHEDULE_TITLE;
}

export function saveScheduleTitle(title: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SCHEDULE_TITLE, title.trim() || DEFAULT_SCHEDULE_TITLE);
  } catch {
    // ignore
  }
}

export function loadTheme(): 'light' | 'dark' {
  try {
    const saved = localStorage.getItem(STORAGE_KEYS.THEME);
    if (saved === 'dark' || saved === 'light') return saved;
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
  } catch {
    // ignore storage access issues
  }
  return 'light';
}

export function saveTheme(theme: 'light' | 'dark'): void {
  try {
    localStorage.setItem(STORAGE_KEYS.THEME, theme);
  } catch {
    // ignore
  }
}

export function loadCards(): StudyCard[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.CARDS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const migratedFlag = localStorage.getItem(STORAGE_KEYS.QUESTIONS_MIGRATED);
        if (migratedFlag !== '1') {
          const migrated: StudyCard[] = parsed.map((c: StudyCard) => {
            const isSimuladoOrFolga =
              c.subject === 'simulado' ||
              c.subject === 'folga' ||
              c.kind === 'prova' ||
              c.kind === 'folga';
            return {
              ...c,
              hasQuestions: isSimuladoOrFolga ? Boolean(c.hasQuestions) : true,
              questionsDone: Boolean(c.questionsDone),
            };
          });
          localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(migrated));
          localStorage.setItem(STORAGE_KEYS.QUESTIONS_MIGRATED, '1');
          return migrated;
        }
        return parsed;
      }
    }
    localStorage.setItem(STORAGE_KEYS.QUESTIONS_MIGRATED, '1');
  } catch {
    // fallback
  }
  return createInitialScheduleCards();
}

export function saveCards(cards: StudyCard[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.CARDS, JSON.stringify(cards));
  } catch {
    // ignore quota errors
  }
}

export function loadSimulados(): SimuladoScore[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SIMULADOS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

export function saveSimulados(simulados: SimuladoScore[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SIMULADOS, JSON.stringify(simulados));
  } catch {
    // ignore
  }
}

export function loadSessionLogs(): StudySessionLog[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.SESSION_LOGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // fallback
  }
  return [];
}

export function saveSessionLogs(logs: StudySessionLog[]): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SESSION_LOGS, JSON.stringify(logs));
  } catch {
    // ignore
  }
}

export function createDefaultSeducSchedule(customTitle?: string): StudySchedule {
  const now = new Date().toISOString();
  return {
    id: `sched-seduc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: customTitle?.trim() || DEFAULT_SCHEDULE_TITLE,
    isDefaultTemplate: true,
    createdAt: now,
    updatedAt: now,
    cards: createInitialScheduleCards(),
    simulados: [],
    sessionLogs: [],
  };
}

export function createExampleGuideSchedule(customTitle?: string): StudySchedule {
  return createOnboardingExampleSchedule(customTitle);
}

export function createBlankSchedule(title: string, anchorDate?: string): StudySchedule {
  const now = new Date().toISOString();
  return {
    id: `sched-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    title: title.trim() || 'Novo Cronograma',
    anchorDate: anchorDate || now.slice(0, 10),
    isDefaultTemplate: false,
    createdAt: now,
    updatedAt: now,
    cards: [],
    simulados: [],
    sessionLogs: [],
    customDisciplines: [],
  };
}

export function loadSchedulesState(): {
  schedules: StudySchedule[];
  activeScheduleId: string;
} {
  try {
    const rawList = localStorage.getItem(STORAGE_KEYS.SCHEDULES_LIST);
    const savedActiveId = localStorage.getItem(STORAGE_KEYS.ACTIVE_SCHEDULE_ID);
    if (rawList) {
      const parsed = JSON.parse(rawList);
      if (Array.isArray(parsed) && parsed.length > 0) {
        const valid: StudySchedule[] = parsed.filter(
          (s: unknown): s is StudySchedule =>
            Boolean(s && typeof s === 'object' && 'id' in s && 'title' in s && Array.isArray((s as StudySchedule).cards))
        );
        if (valid.length > 0) {
          const activeId = valid.some((s) => s.id === savedActiveId)
            ? (savedActiveId as string)
            : valid[0].id;
          return { schedules: valid, activeScheduleId: activeId };
        }
      }
    }
  } catch {
    // fallback to v1 migration
  }

  let hasLegacyV1Data = false;
  try {
    hasLegacyV1Data = Boolean(localStorage.getItem(STORAGE_KEYS.CARDS));
  } catch {
    hasLegacyV1Data = false;
  }

  if (hasLegacyV1Data) {
    // Seamless migration from v1 single-schedule storage
    const now = new Date().toISOString();
    const initialSchedule: StudySchedule = {
      id: 'sched-default-seduc-ma',
      title: loadScheduleTitle(),
      isDefaultTemplate: true,
      createdAt: now,
      updatedAt: now,
      cards: loadCards(),
      simulados: loadSimulados(),
      sessionLogs: loadSessionLogs(),
    };

    saveSchedulesState([initialSchedule], initialSchedule.id);
    return {
      schedules: [initialSchedule],
      activeScheduleId: initialSchedule.id,
    };
  }

  // First-time open: provide an illustrative filled-in model schedule for the current week
  const exampleSchedule = createOnboardingExampleSchedule();
  saveSchedulesState([exampleSchedule], exampleSchedule.id);
  return {
    schedules: [exampleSchedule],
    activeScheduleId: exampleSchedule.id,
  };
}

export function saveSchedulesState(schedules: StudySchedule[], activeScheduleId: string): void {
  try {
    localStorage.setItem(STORAGE_KEYS.SCHEDULES_LIST, JSON.stringify(schedules));
    localStorage.setItem(STORAGE_KEYS.ACTIVE_SCHEDULE_ID, activeScheduleId);
  } catch {
    // ignore quota errors
  }
}

export function loadNotificationSettings(): NotificationSettings {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.NOTIF_SETTINGS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (parsed && typeof parsed === 'object') {
        return {
          enabled: parsed.enabled ?? true,
          browserNotifications: parsed.browserNotifications ?? false,
          autoCheckIntervalMinutes: parsed.autoCheckIntervalMinutes ?? 15,
          snoozedDates: parsed.snoozedDates ?? {},
        };
      }
    }
  } catch {
    // fallback
  }
  return {
    enabled: true,
    browserNotifications: false,
    autoCheckIntervalMinutes: 15,
    snoozedDates: {},
  };
}

export function saveNotificationSettings(settings: NotificationSettings): void {
  try {
    localStorage.setItem(STORAGE_KEYS.NOTIF_SETTINGS, JSON.stringify(settings));
  } catch {
    // ignore
  }
}

export function loadAutoBackups(): AutoBackupSnapshot[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEYS.AUTO_BACKUPS);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) return parsed;
    }
  } catch {
    // ignore
  }
  return [];
}

export function createAutoBackupSnapshot(
  payload: ScheduleBackupPayload,
  reason: string
): AutoBackupSnapshot[] {
  const existing = loadAutoBackups();
  const completedCards = payload.cards.filter((c) => c.completed).length;

  const snapshot: AutoBackupSnapshot = {
    id: `bak-${Date.now()}`,
    createdAt: new Date().toISOString(),
    reason,
    totalCards: payload.cards.length,
    completedCards,
    data: payload,
  };

  const next = [snapshot, ...existing].slice(0, MAX_AUTO_BACKUPS);
  try {
    localStorage.setItem(STORAGE_KEYS.AUTO_BACKUPS, JSON.stringify(next));
  } catch {
    try {
      const trimmed = next.slice(0, 3);
      localStorage.setItem(STORAGE_KEYS.AUTO_BACKUPS, JSON.stringify(trimmed));
      return trimmed;
    } catch {
      return existing;
    }
  }
  return next;
}

export function buildBackupPayload(
  cards: StudyCard[],
  simulados: SimuladoScore[],
  sessionLogs: StudySessionLog[],
  theme: 'light' | 'dark',
  scheduleTitle?: string,
  schedules?: StudySchedule[],
  activeScheduleId?: string,
  customDisciplines?: CustomDiscipline[]
): ScheduleBackupPayload {
  return {
    version: schedules ? 2 : 1,
    exportedAt: new Date().toISOString(),
    scheduleTitle,
    cards,
    simulados,
    sessionLogs,
    theme,
    schedules,
    activeScheduleId,
    customDisciplines,
  };
}

export function downloadJsonFile(payload: ScheduleBackupPayload, filename?: string): void {
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const datePart = new Date().toISOString().slice(0, 10);
  const slug = payload.scheduleTitle ? slugifyScheduleTitle(payload.scheduleTitle) : 'cronograma';
  a.href = url;
  a.download = filename || `${slug}-backup-${datePart}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function downloadCsvFile(cards: StudyCard[], scheduleTitle?: string): void {
  const headers = [
    'Data',
    'Disciplina',
    'Tipo',
    'Titulo',
    'Material_PDF',
    'Material_Video',
    'Video_Concluido',
    'PDF_Concluido',
    'Questoes_Concluido',
    'Questoes_Resolvidas',
    'Questoes_Acertos',
    'Status',
    'Tempo_Estudado_Minutos',
    'Observacoes',
  ];

  const escapeCsv = (val: string) => `"${(val || '').replace(/"/g, '""')}"`;

  const rows = [...cards]
    .sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order)
    .map((c) =>
      [
        c.date,
        c.subjectLabel,
        c.kindLabel,
        c.title,
        c.materialPdf || '',
        c.materialVideo || '',
        c.hasVideo ? (c.videoDone ? 'Sim' : 'Não') : '-',
        c.hasPdf ? (c.pdfDone ? 'Sim' : 'Não') : '-',
        c.hasQuestions ? (c.questionsDone ? 'Sim' : 'Não') : '-',
        c.hasQuestions ? String(c.questionsTotal || 0) : '-',
        c.hasQuestions ? String(c.questionsCorrect || 0) : '-',
        c.completed ? 'Concluído' : 'Pendente',
        String(Math.round((c.trackedSeconds || 0) / 60)),
        c.notes || '',
      ]
        .map(escapeCsv)
        .join(',')
    );

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  const slug = scheduleTitle ? slugifyScheduleTitle(scheduleTitle) : 'cronograma';
  a.href = url;
  a.download = `${slug}-${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}

export function parseImportedBackup(rawText: string): ScheduleBackupPayload {
  const parsed = JSON.parse(rawText);
  if (!parsed || typeof parsed !== 'object') {
    throw new Error('Arquivo inválido.');
  }

  const hasSchedules = Array.isArray(parsed.schedules) && parsed.schedules.length > 0;
  const rawCards = Array.isArray(parsed.cards) ? parsed.cards : [];
  const validCards: StudyCard[] = rawCards.filter(
    (c: unknown): c is StudyCard =>
      Boolean(c && typeof c === 'object' && 'id' in c && 'date' in c && 'title' in c)
  );

  if (!hasSchedules && validCards.length === 0) {
    throw new Error('Nenhuma tarefa ou cronograma válido encontrado no arquivo importado.');
  }

  return {
    version: typeof parsed.version === 'number' ? parsed.version : 1,
    exportedAt: typeof parsed.exportedAt === 'string' ? parsed.exportedAt : new Date().toISOString(),
    scheduleTitle:
      typeof parsed.scheduleTitle === 'string' && parsed.scheduleTitle.trim()
        ? parsed.scheduleTitle.trim()
        : undefined,
    cards: validCards,
    simulados: Array.isArray(parsed.simulados) ? parsed.simulados : [],
    sessionLogs: Array.isArray(parsed.sessionLogs) ? parsed.sessionLogs : [],
    theme: parsed.theme === 'dark' || parsed.theme === 'light' ? parsed.theme : undefined,
    schedules: hasSchedules ? parsed.schedules : undefined,
    activeScheduleId:
      typeof parsed.activeScheduleId === 'string' ? parsed.activeScheduleId : undefined,
    customDisciplines: Array.isArray(parsed.customDisciplines)
      ? parsed.customDisciplines
      : undefined,
  };
}
