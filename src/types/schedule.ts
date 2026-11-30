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

export type RecurrenceDays = 30 | 45 | 60;

export type DisciplineColorKey =
  | 'indigo'
  | 'teal'
  | 'amber'
  | 'sky'
  | 'violet'
  | 'rose'
  | 'emerald'
  | 'orange';

export interface CustomDiscipline {
  id: string;
  name: string;
  color: DisciplineColorKey;
}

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
  disciplineColor?: DisciplineColorKey;
  recurrenceDays?: RecurrenceDays;
  sourceTopicCardId?: string;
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

export interface StudySchedule {
  id: string;
  title: string;
  anchorDate?: string; // YYYY-MM-DD used when schedule has 0 cards yet
  isDefaultTemplate?: boolean;
  isExampleTemplate?: boolean;
  createdAt: string;
  updatedAt: string;
  cards: StudyCard[];
  simulados: SimuladoScore[];
  sessionLogs: StudySessionLog[];
  customDisciplines?: CustomDiscipline[];
}

export interface ScheduleBackupPayload {
  version: number;
  exportedAt: string;
  scheduleTitle?: string;
  cards: StudyCard[];
  simulados: SimuladoScore[];
  sessionLogs: StudySessionLog[];
  theme?: 'light' | 'dark';
  schedules?: StudySchedule[];
  activeScheduleId?: string;
  customDisciplines?: CustomDiscipline[];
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
    cardClass: string;
    watermarkClass: string;
  }
> = {
  geo_hist_ma: {
    label: 'Geografia e História do Maranhão',
    shortLabel: 'Geo/Hist MA',
    textClass: 'text-teal-700 dark:text-teal-300',
    dotClass: 'bg-teal-500 dark:bg-teal-400',
    bgSubtleClass: 'bg-teal-50/80 dark:bg-teal-950/35',
    cardClass:
      'bg-teal-50/75 border-teal-200/90 hover:border-teal-300 dark:bg-teal-950/30 dark:border-teal-800/70 dark:hover:border-teal-700',
    watermarkClass:
      'bg-white border-teal-200/80 hover:border-teal-300 dark:bg-slate-900/90 dark:border-teal-900/60 dark:hover:border-teal-700',
  },
  informatica: {
    label: 'Noções de Informática',
    shortLabel: 'Informática',
    textClass: 'text-amber-700 dark:text-amber-300',
    dotClass: 'bg-amber-500 dark:bg-amber-400',
    bgSubtleClass: 'bg-amber-50/85 dark:bg-amber-950/35',
    cardClass:
      'bg-amber-50/75 border-amber-200/90 hover:border-amber-300 dark:bg-amber-950/25 dark:border-amber-800/70 dark:hover:border-amber-700',
    watermarkClass:
      'bg-white border-amber-200/80 hover:border-amber-300 dark:bg-slate-900/90 dark:border-amber-900/60 dark:hover:border-amber-700',
  },
  portugues: {
    label: 'Língua Portuguesa',
    shortLabel: 'Português',
    textClass: 'text-sky-700 dark:text-sky-300',
    dotClass: 'bg-sky-500 dark:bg-sky-400',
    bgSubtleClass: 'bg-sky-50/85 dark:bg-sky-950/35',
    cardClass:
      'bg-sky-50/80 border-sky-200/90 hover:border-sky-300 dark:bg-sky-950/30 dark:border-sky-800/70 dark:hover:border-sky-700',
    watermarkClass:
      'bg-white border-sky-200/80 hover:border-sky-300 dark:bg-slate-900/90 dark:border-sky-900/60 dark:hover:border-sky-700',
  },
  especificos: {
    label: 'Conhecimentos Específicos',
    shortLabel: 'Matemática',
    textClass: 'text-violet-700 dark:text-violet-300',
    dotClass: 'bg-violet-500 dark:bg-violet-400',
    bgSubtleClass: 'bg-violet-50/85 dark:bg-violet-950/35',
    cardClass:
      'bg-violet-50/75 border-violet-200/90 hover:border-violet-300 dark:bg-violet-950/30 dark:border-violet-800/70 dark:hover:border-violet-700',
    watermarkClass:
      'bg-white border-violet-200/80 hover:border-violet-300 dark:bg-slate-900/90 dark:border-violet-900/60 dark:hover:border-violet-700',
  },
  redacao: {
    label: 'Redação',
    shortLabel: 'Redação',
    textClass: 'text-rose-700 dark:text-rose-300',
    dotClass: 'bg-rose-500 dark:bg-rose-400',
    bgSubtleClass: 'bg-rose-50/85 dark:bg-rose-950/35',
    cardClass:
      'bg-rose-50/75 border-rose-200/90 hover:border-rose-300 dark:bg-rose-950/25 dark:border-rose-800/70 dark:hover:border-rose-700',
    watermarkClass:
      'bg-white border-rose-200/80 hover:border-rose-300 dark:bg-slate-900/90 dark:border-rose-900/60 dark:hover:border-rose-700',
  },
  simulado: {
    label: 'Simulado / Prova',
    shortLabel: 'Simulado',
    textClass: 'text-emerald-700 dark:text-emerald-300',
    dotClass: 'bg-emerald-500 dark:bg-emerald-400',
    bgSubtleClass: 'bg-emerald-50/85 dark:bg-emerald-950/35',
    cardClass:
      'bg-emerald-50/80 border-emerald-200/90 hover:border-emerald-300 dark:bg-emerald-950/25 dark:border-emerald-800/70 dark:hover:border-emerald-700',
    watermarkClass:
      'bg-white border-emerald-200/80 hover:border-emerald-300 dark:bg-slate-900/90 dark:border-emerald-900/60 dark:hover:border-emerald-700',
  },
  folga: {
    label: 'Folga / Descanso',
    shortLabel: 'Folga',
    textClass: 'text-lime-700 dark:text-lime-300',
    dotClass: 'bg-lime-500 dark:bg-lime-400',
    bgSubtleClass: 'bg-lime-50/80 dark:bg-lime-950/30',
    cardClass:
      'bg-lime-50/75 border-lime-200/90 hover:border-lime-300 dark:bg-lime-950/25 dark:border-lime-800/60 dark:hover:border-lime-700',
    watermarkClass:
      'bg-lime-50/50 border-lime-200/75 dark:bg-lime-950/20 dark:border-lime-900/50',
  },
  personalizada: {
    label: 'Tarefa Personalizada',
    shortLabel: 'Personalizada',
    textClass: 'text-indigo-700 dark:text-indigo-300',
    dotClass: 'bg-indigo-500 dark:bg-indigo-400',
    bgSubtleClass: 'bg-indigo-50/85 dark:bg-indigo-950/35',
    cardClass:
      'bg-indigo-50/75 border-indigo-200/90 hover:border-indigo-300 dark:bg-indigo-950/30 dark:border-indigo-800/70 dark:hover:border-indigo-700',
    watermarkClass:
      'bg-white border-indigo-200/80 hover:border-indigo-300 dark:bg-slate-900/90 dark:border-indigo-900/60 dark:hover:border-indigo-700',
  },
};

export const DISCIPLINE_COLOR_META: Record<
  DisciplineColorKey,
  {
    label: string;
    swatchClass: string;
    textClass: string;
    dotClass: string;
    cardClass: string;
    watermarkClass: string;
  }
> = {
  indigo: {
    label: 'Índigo',
    swatchClass: 'bg-indigo-500',
    textClass: SUBJECT_META.personalizada.textClass,
    dotClass: SUBJECT_META.personalizada.dotClass,
    cardClass: SUBJECT_META.personalizada.cardClass,
    watermarkClass: SUBJECT_META.personalizada.watermarkClass,
  },
  teal: {
    label: 'Verde-água',
    swatchClass: 'bg-teal-500',
    textClass: SUBJECT_META.geo_hist_ma.textClass,
    dotClass: SUBJECT_META.geo_hist_ma.dotClass,
    cardClass: SUBJECT_META.geo_hist_ma.cardClass,
    watermarkClass: SUBJECT_META.geo_hist_ma.watermarkClass,
  },
  amber: {
    label: 'Âmbar',
    swatchClass: 'bg-amber-500',
    textClass: SUBJECT_META.informatica.textClass,
    dotClass: SUBJECT_META.informatica.dotClass,
    cardClass: SUBJECT_META.informatica.cardClass,
    watermarkClass: SUBJECT_META.informatica.watermarkClass,
  },
  sky: {
    label: 'Azul',
    swatchClass: 'bg-sky-500',
    textClass: SUBJECT_META.portugues.textClass,
    dotClass: SUBJECT_META.portugues.dotClass,
    cardClass: SUBJECT_META.portugues.cardClass,
    watermarkClass: SUBJECT_META.portugues.watermarkClass,
  },
  violet: {
    label: 'Violeta',
    swatchClass: 'bg-violet-500',
    textClass: SUBJECT_META.especificos.textClass,
    dotClass: SUBJECT_META.especificos.dotClass,
    cardClass: SUBJECT_META.especificos.cardClass,
    watermarkClass: SUBJECT_META.especificos.watermarkClass,
  },
  rose: {
    label: 'Rosa',
    swatchClass: 'bg-rose-500',
    textClass: SUBJECT_META.redacao.textClass,
    dotClass: SUBJECT_META.redacao.dotClass,
    cardClass: SUBJECT_META.redacao.cardClass,
    watermarkClass: SUBJECT_META.redacao.watermarkClass,
  },
  emerald: {
    label: 'Esmeralda',
    swatchClass: 'bg-emerald-500',
    textClass: SUBJECT_META.simulado.textClass,
    dotClass: SUBJECT_META.simulado.dotClass,
    cardClass: SUBJECT_META.simulado.cardClass,
    watermarkClass: SUBJECT_META.simulado.watermarkClass,
  },
  orange: {
    label: 'Laranja',
    swatchClass: 'bg-orange-500',
    textClass: 'text-orange-700 dark:text-orange-300',
    dotClass: 'bg-orange-500 dark:bg-orange-400',
    cardClass:
      'bg-orange-50/75 border-orange-200/90 hover:border-orange-300 dark:bg-orange-950/30 dark:border-orange-800/70 dark:hover:border-orange-700',
    watermarkClass:
      'bg-white border-orange-200/80 hover:border-orange-300 dark:bg-slate-900/90 dark:border-orange-900/60 dark:hover:border-orange-700',
  },
};
