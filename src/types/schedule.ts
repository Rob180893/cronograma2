export type SubjectKey =
  | 'geo_hist_ma'
  | 'informatica'
  | 'portugues'
  | 'especificos'
  | 'redacao'
  | 'simulado'
  | 'folga'
  | 'personalizada';

export type TaskKind =
  | 'novo'
  | 'rev_24h'
  | 'rev_7d'
  | 'rev_15d'
  | 'rev_30d'
  | 'rev_60d'
  | 'pratica'
  | 'prova'
  | 'folga'
  | 'custom';

export interface StudyCard {
  id: string;
  date: string; // YYYY-MM-DD
  subject: SubjectKey;
  subjectLabel: string;
  kind: TaskKind;
  kindLabel: string;
  title: string;
  materialPdf?: string;
  materialVideo?: string;
  hasVideo: boolean;
  hasPdf: boolean;
  hasQuestions?: boolean;
  videoDone: boolean;
  pdfDone: boolean;
  questionsDone?: boolean;
  questionsTotal?: number;
  questionsCorrect?: number;
  completed: boolean;
  order: number;
  notes?: string;
  trackedSeconds: number;
  estimatedMinutes?: number;
  googleEventId?: string;
  isCustom?: boolean;
}

export interface SimuladoScore {
  id: string;
  number: number;
  title: string;
  date: string;
  totalQuestions: number;
  correctAnswers: number;
  notes?: string;
}

export interface StudySessionLog {
  id: string;
  date: string;
  cardId?: string;
  subject: SubjectKey;
  title: string;
  durationSeconds: number;
  mode: 'pomodoro' | 'stopwatch' | 'countdown' | 'simulado' | 'manual';
  timestamp: string;
}

export interface ScheduleBackupPayload {
  version: number;
  exportedAt: string;
  scheduleTitle?: string;
  cards: StudyCard[];
  simulados: SimuladoScore[];
  sessionLogs: StudySessionLog[];
  theme?: 'light' | 'dark';
}

export interface AutoBackupSnapshot {
  id: string;
  createdAt: string;
  reason: string;
  totalCards: number;
  completedCards: number;
  data: ScheduleBackupPayload;
}

export interface NotificationSettings {
  enabled: boolean;
  browserNotifications: boolean;
  autoCheckIntervalMinutes: number;
  snoozedDates: Record<string, string>; // cardId -> YYYY-MM-DD snoozed until
}

export interface CalendarEventItem {
  id: string;
  summary: string;
  description?: string;
  start: { dateTime?: string; date?: string };
  end: { dateTime?: string; date?: string };
  htmlLink?: string;
  extendedProperties?: {
    private?: Record<string, string>;
  };
}

export const SUBJECT_META: Record<
  SubjectKey,
  {
    label: string;
    shortLabel: string;
    textClass: string;
    dotClass: string;
    bgSubtleClass: string;
    watermarkClass: string;
  }
> = {
  geo_hist_ma: {
    label: 'Geografia e História do Maranhão',
    shortLabel: 'Geo/Hist MA',
    textClass: 'text-teal-700 dark:text-teal-400',
    dotClass: 'bg-teal-600 dark:bg-teal-400',
    bgSubtleClass: 'bg-teal-50/70 dark:bg-teal-950/30',
    watermarkClass:
      'bg-teal-50/55 border-teal-200/75 hover:border-teal-300/90 dark:bg-teal-950/25 dark:border-teal-900/50 dark:hover:border-teal-800/70',
  },
  informatica: {
    label: 'Noções de Informática',
    shortLabel: 'Informática',
    textClass: 'text-amber-700 dark:text-amber-400',
    dotClass: 'bg-amber-600 dark:bg-amber-400',
    bgSubtleClass: 'bg-amber-50/70 dark:bg-amber-950/30',
    watermarkClass:
      'bg-amber-50/55 border-amber-200/75 hover:border-amber-300/90 dark:bg-amber-950/20 dark:border-amber-900/50 dark:hover:border-amber-800/70',
  },
  portugues: {
    label: 'Língua Portuguesa',
    shortLabel: 'Português',
    textClass: 'text-blue-700 dark:text-blue-400',
    dotClass: 'bg-blue-600 dark:bg-blue-400',
    bgSubtleClass: 'bg-blue-50/70 dark:bg-blue-950/30',
    watermarkClass:
      'bg-blue-50/55 border-blue-200/75 hover:border-blue-300/90 dark:bg-blue-950/25 dark:border-blue-900/50 dark:hover:border-blue-800/70',
  },
  especificos: {
    label: 'Conhecimentos Específicos',
    shortLabel: 'Matemática',
    textClass: 'text-violet-700 dark:text-violet-400',
    dotClass: 'bg-violet-600 dark:bg-violet-400',
    bgSubtleClass: 'bg-violet-50/70 dark:bg-violet-950/30',
    watermarkClass:
      'bg-violet-50/55 border-violet-200/75 hover:border-violet-300/90 dark:bg-violet-950/25 dark:border-violet-900/50 dark:hover:border-violet-800/70',
  },
  redacao: {
    label: 'Redação',
    shortLabel: 'Redação',
    textClass: 'text-rose-700 dark:text-rose-400',
    dotClass: 'bg-rose-600 dark:bg-rose-400',
    bgSubtleClass: 'bg-rose-50/70 dark:bg-rose-950/30',
    watermarkClass:
      'bg-rose-50/55 border-rose-200/75 hover:border-rose-300/90 dark:bg-rose-950/20 dark:border-rose-900/50 dark:hover:border-rose-800/70',
  },
  simulado: {
    label: 'Simulado / Prova',
    shortLabel: 'Simulado',
    textClass: 'text-emerald-700 dark:text-emerald-400',
    dotClass: 'bg-emerald-600 dark:bg-emerald-400',
    bgSubtleClass: 'bg-emerald-50/70 dark:bg-emerald-950/30',
    watermarkClass:
      'bg-emerald-50/55 border-emerald-200/75 hover:border-emerald-300/90 dark:bg-emerald-950/20 dark:border-emerald-900/50 dark:hover:border-emerald-800/70',
  },
  folga: {
    label: 'Folga / Descanso',
    shortLabel: 'Folga',
    textClass: 'text-slate-600 dark:text-slate-400',
    dotClass: 'bg-slate-500 dark:bg-slate-400',
    bgSubtleClass: 'bg-slate-100/80 dark:bg-slate-800/40',
    watermarkClass:
      'bg-slate-100/60 border-slate-200/80 dark:bg-slate-800/40 dark:border-slate-700/60',
  },
  personalizada: {
    label: 'Tarefa Personalizada',
    shortLabel: 'Personalizada',
    textClass: 'text-indigo-700 dark:text-indigo-400',
    dotClass: 'bg-indigo-600 dark:bg-indigo-400',
    bgSubtleClass: 'bg-indigo-50/70 dark:bg-indigo-950/30',
    watermarkClass:
      'bg-indigo-50/55 border-indigo-200/75 hover:border-indigo-300/90 dark:bg-indigo-950/25 dark:border-indigo-900/50 dark:hover:border-indigo-800/70',
  },
};
