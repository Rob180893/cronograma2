import { StudyCard, SubjectKey, SUBJECT_META, TaskKind } from '../types/schedule';
import {
  addDaysIso,
  DAY_NAMES_PT,
  formatDateFull,
  getDayIndexMonFirst,
  parseIsoDate,
  toIsoDate,
} from '../utils/dateUtils';

export const DEFAULT_EXAM_DATE = '2027-04-04';
export const MAX_REVISIONS_PER_DISCIPLINE_PER_DAY = 3;
export const MAX_REVISION_DELAY_DAYS = 7;

const REVISION_OFFSET_DAYS: Partial<Record<TaskKind, number>> = {
  rev_24h: 1,
  rev_7d: 7,
  rev_15d: 15,
  rev_30d: 30,
  rev_60d: 60,
};

// Lower number = higher priority to KEEP; higher number = discarded FIRST when overdue/full.
// Matches rule: "cortei primeiro a de 60 dias, depois a de 30".
const REVISION_KEEP_PRIORITY: Record<string, number> = {
  rev_24h: 1,
  rev_7d: 2,
  rev_15d: 3,
  rev_30d: 4,
  rev_60d: 5,
};

const CARD_ORDER_WEIGHT: Record<TaskKind, number> = {
  folga: 0,
  prova: 1,
  novo: 2,
  rev_24h: 3,
  rev_7d: 4,
  rev_15d: 5,
  rev_30d: 6,
  rev_60d: 7,
  pratica: 8,
  custom: 9,
};

export interface RecalculateOptions {
  startDate: string; // YYYY-MM-DD (typically today)
  examDate: string; // YYYY-MM-DD (default 2027-04-04)
  mergeOverflowTopics?: boolean;
}

export interface MovedCardChange {
  cardId: string;
  title: string;
  subjectLabel: string;
  kindLabel: string;
  fromDate: string;
  toDate: string;
  reason: string;
}

export interface DiscardedCardChange {
  cardId: string;
  title: string;
  subjectLabel: string;
  kind: TaskKind;
  kindLabel: string;
  originalDate: string;
  idealDate: string;
  daysLate: number;
  reason: string;
}

export interface MergedTopicChange {
  keptCardId: string;
  disciplineLabel: string;
  date: string;
  mergedFromTitle: string;
  resultingTitle: string;
}

export interface WeekdayPairSummary {
  dayIndex: number;
  dayName: string;
  disciplines: string[];
}

export interface RecalculateResult {
  nextCards: StudyCard[];
  movedCards: MovedCardChange[];
  discardedCards: DiscardedCardChange[];
  mergedTopics: MergedTopicChange[];
  capacityWarnings: string[];
  weekdayPairsSummary: WeekdayPairSummary[];
  stats: {
    overdueFound: number;
    movedCount: number;
    discardedCount: number;
    mergedCount: number;
  };
}

function stripAccents(value: string): string {
  return value
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .trim();
}

export function diffDaysIso(fromIso: string, toIso: string): number {
  const from = parseIsoDate(fromIso);
  const to = parseIsoDate(toIso);
  return Math.round((to.getTime() - from.getTime()) / (24 * 60 * 60 * 1000));
}

/**
 * Gregorian Easter Sunday via Meeus/Jones/Butcher algorithm, minus 2 days = Good Friday.
 */
export function getGoodFridayIso(year: number): string {
  const a = year % 19;
  const b = Math.floor(year / 100);
  const c = year % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31); // 3=March, 4=April
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  const easter = new Date(year, month - 1, day, 12, 0, 0, 0);
  easter.setDate(easter.getDate() - 2);
  return toIsoDate(easter);
}

export function getFixedHolidayName(dateStr: string): string | null {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) return null;
  const mmdd = dateStr.slice(5);
  if (mmdd === '12-25') return 'Natal';
  if (mmdd === '01-01') return 'Ano Novo';
  const year = Number(dateStr.slice(0, 4));
  if (dateStr === getGoodFridayIso(year)) return 'Sexta-feira Santa';
  return null;
}

export function isRevisionKind(kind: TaskKind): boolean {
  return (
    kind === 'rev_24h' ||
    kind === 'rev_7d' ||
    kind === 'rev_15d' ||
    kind === 'rev_30d' ||
    kind === 'rev_60d'
  );
}

export function getDisciplineKey(card: Pick<StudyCard, 'subject' | 'subjectLabel'>): string {
  if (card.subject !== 'personalizada') {
    return card.subject;
  }
  const normalizedLabel = stripAccents(card.subjectLabel || 'personalizada');
  return `personalizada::${normalizedLabel || 'personalizada'}`;
}

export function getDisciplineDisplayLabel(
  card: Pick<StudyCard, 'subject' | 'subjectLabel'>
): string {
  return card.subjectLabel?.trim() || SUBJECT_META[card.subject]?.label || 'Disciplina';
}

export function isFinalExamCard(card: StudyCard, examDate: string): boolean {
  if (card.kind !== 'prova') return false;
  const norm = stripAccents(card.title || '');
  if (norm.includes('simulado')) return false;
  if (card.date === examDate) return true;
  if (norm.includes('dia da prova') || norm.includes('prova seduc') || norm === 'seduc-ma') {
    return true;
  }
  return false;
}

export function detectExamDate(
  cards: StudyCard[],
  options?: { isDefaultTemplate?: boolean }
): string {
  const explicitExam = cards.find((c) => {
    if (c.kind !== 'prova') return false;
    const norm = stripAccents(c.title || '');
    if (norm.includes('simulado')) return false;
    return (
      norm.includes('dia da prova') ||
      norm.includes('prova oficial') ||
      norm.includes('seduc')
    );
  });
  if (explicitExam) return explicitExam.date;

  if (options?.isDefaultTemplate) {
    return DEFAULT_EXAM_DATE;
  }

  const provaCards = cards
    .filter((c) => c.kind === 'prova')
    .sort((a, b) => a.date.localeCompare(b.date));
  if (provaCards.length > 0) {
    const lastProva = provaCards[provaCards.length - 1];
    // If last scheduled event is a Sunday simulado right before 2027-04-04, prefer 2027-04-04
    if (lastProva.date >= '2026-11-01' && lastProva.date <= DEFAULT_EXAM_DATE) {
      return DEFAULT_EXAM_DATE;
    }
    return addDaysIso(lastProva.date, 7);
  }

  const maxCardDate = cards.reduce((max, c) => (c.date > max ? c.date : max), '');
  if (maxCardDate && maxCardDate <= DEFAULT_EXAM_DATE) {
    return DEFAULT_EXAM_DATE;
  }
  return maxCardDate ? addDaysIso(maxCardDate, 7) : DEFAULT_EXAM_DATE;
}

interface DisciplineProfile {
  key: string;
  label: string;
  weight: number;
  topicCount: number;
}

function isPairEligibleDiscipline(card: StudyCard): boolean {
  return (
    card.subject !== 'redacao' &&
    card.subject !== 'simulado' &&
    card.subject !== 'folga' &&
    card.kind !== 'folga' &&
    card.kind !== 'prova'
  );
}

/**
 * Infers the fixed 2-discipline pair per study weekday (Mon..Sat) from existing schedule cards,
 * falling back to weighted rotation (peso 2 for específicas or topic-proportional frequency)
 * when any day has fewer than 2 disciplines.
 */
export function inferWeekdayPairs(
  cards: StudyCard[]
): {
  pairsByWeekday: Record<number, string[]>;
  labelByKey: Record<string, string>;
} {
  const labelByKey: Record<string, string> = {};
  const countsByWeekday: Record<number, Record<string, number>> = {
    0: {},
    1: {},
    2: {},
    3: {},
    4: {},
    5: {},
  };
  const totalTopicsByKey: Record<string, number> = {};

  const pairCards = cards.filter((c) => isPairEligibleDiscipline(c) && !isRevisionKind(c.kind));
  const novoCards = pairCards.filter((c) => c.kind === 'novo');
  const sourceCards = novoCards.length > 0 ? novoCards : pairCards;

  sourceCards.forEach((c) => {
    const key = getDisciplineKey(c);
    labelByKey[key] = labelByKey[key] || getDisciplineDisplayLabel(c);
    totalTopicsByKey[key] = (totalTopicsByKey[key] || 0) + 1;

    const wd = getDayIndexMonFirst(c.date);
    if (wd >= 0 && wd <= 5 && !getFixedHolidayName(c.date)) {
      countsByWeekday[wd][key] = (countsByWeekday[wd][key] || 0) + 1;
    }
  });

  // Also register labels from revision/custom cards in case a discipline only had revisions left
  cards.forEach((c) => {
    if (isPairEligibleDiscipline(c)) {
      const key = getDisciplineKey(c);
      if (!labelByKey[key]) {
        labelByKey[key] = getDisciplineDisplayLabel(c);
      }
      if (!totalTopicsByKey[key]) {
        totalTopicsByKey[key] = 0;
      }
    }
  });

  const pairsByWeekday: Record<number, string[]> = {
    0: [],
    1: [],
    2: [],
    3: [],
    4: [],
    5: [],
  };

  for (let wd = 0; wd < 6; wd += 1) {
    const ranked = Object.entries(countsByWeekday[wd])
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .map(([k]) => k);
    pairsByWeekday[wd] = ranked.slice(0, 2);
  }

  // Weighted rotation fallback for any incomplete weekday slots (or unplaced disciplines)
  const allKeys = Object.keys(labelByKey);
  if (allKeys.length > 0) {
    const profiles: DisciplineProfile[] = allKeys.map((key) => {
      const label = labelByKey[key];
      const norm = stripAccents(label);
      const baseWeight =
        key === 'especificos' || norm.includes('especific') ? 2 : 1;
      const topics = totalTopicsByKey[key] || 1;
      return {
        key,
        label,
        weight: Math.max(baseWeight, Math.round(topics / 10)),
        topicCount: topics,
      };
    });

    // Ensure every discipline with topics appears at least once if slots are missing
    const assignedCounts: Record<string, number> = {};
    allKeys.forEach((k) => {
      assignedCounts[k] = 0;
    });
    for (let wd = 0; wd < 6; wd += 1) {
      pairsByWeekday[wd].forEach((k) => {
        assignedCounts[k] = (assignedCounts[k] || 0) + 1;
      });
    }

    for (let wd = 0; wd < 6; wd += 1) {
      while (pairsByWeekday[wd].length < Math.min(2, profiles.length)) {
        const candidates = profiles
          .filter((p) => !pairsByWeekday[wd].includes(p.key))
          .sort((a, b) => {
            const ratioA = (assignedCounts[a.key] || 0) / Math.max(1, a.weight);
            const ratioB = (assignedCounts[b.key] || 0) / Math.max(1, b.weight);
            if (ratioA !== ratioB) return ratioA - ratioB;
            return b.topicCount - a.topicCount;
          });
        if (candidates.length === 0) break;
        const chosen = candidates[0];
        pairsByWeekday[wd].push(chosen.key);
        assignedCounts[chosen.key] = (assignedCounts[chosen.key] || 0) + 1;
      }
    }
  }

  return { pairsByWeekday, labelByKey };
}

function sortDayCards(list: StudyCard[]): StudyCard[] {
  return [...list].sort((a, b) => {
    const wa = CARD_ORDER_WEIGHT[a.kind] ?? 99;
    const wb = CARD_ORDER_WEIGHT[b.kind] ?? 99;
    if (wa !== wb) return wa - wb;
    return a.order - b.order;
  });
}

function normalizeAllDatesOrder(cards: StudyCard[]): StudyCard[] {
  const byDate = new Map<string, StudyCard[]>();
  cards.forEach((c) => {
    const bucket = byDate.get(c.date);
    if (bucket) {
      bucket.push(c);
    } else {
      byDate.set(c.date, [c]);
    }
  });

  const normalized: StudyCard[] = [];
  byDate.forEach((dayCards) => {
    const sorted = sortDayCards(dayCards);
    sorted.forEach((c, idx) => {
      normalized.push({ ...c, order: idx });
    });
  });

  return normalized.sort((a, b) => a.date.localeCompare(b.date) || a.order - b.order);
}

export function recalculateSchedule(
  cards: StudyCard[],
  options: RecalculateOptions
): RecalculateResult {
  const startDate = options.startDate;
  const examDate = options.examDate;
  const mergeOverflowTopics = Boolean(options.mergeOverflowTopics);

  const overdueFound = cards.filter(
    (c) => !c.completed && c.kind !== 'folga' && c.date < startDate
  ).length;

  const { pairsByWeekday, labelByKey } = inferWeekdayPairs(cards);
  const weekdayPairsSummary: WeekdayPairSummary[] = [0, 1, 2, 3, 4, 5].map((wd) => ({
    dayIndex: wd,
    dayName: DAY_NAMES_PT[wd],
    disciplines: (pairsByWeekday[wd] || []).map((k) => labelByKey[k] || k),
  }));

  // Collect explicit folga dates
  const folgaDates = new Set<string>();
  cards.forEach((c) => {
    if (c.kind === 'folga' || c.subject === 'folga') {
      folgaDates.add(c.date);
    }
  });

  // Build valid study days (Mon..Sat, not holiday/folga, startDate <= d < examDate)
  // and valid Sundays (for simulados, startDate <= d < examDate)
  const studyDays: string[] = [];
  const saturdayStudyDays: string[] = [];
  const sundaySimuladoDays: string[] = [];

  if (startDate < examDate) {
    let cursor = startDate;
    let guard = 0;
    while (cursor < examDate && guard < 1100) {
      const wd = getDayIndexMonFirst(cursor);
      const isHoliday = Boolean(getFixedHolidayName(cursor)) || folgaDates.has(cursor);
      if (wd === 6) {
        if (!isHoliday) {
          sundaySimuladoDays.push(cursor);
        }
      } else if (!isHoliday) {
        studyDays.push(cursor);
        if (wd === 5) {
          saturdayStudyDays.push(cursor);
        }
      }
      cursor = addDaysIso(cursor, 1);
      guard += 1;
    }
  }

  const studyDaySet = new Set(studyDays);
  const movedCards: MovedCardChange[] = [];
  const discardedCards: DiscardedCardChange[] = [];
  const mergedTopics: MergedTopicChange[] = [];
  const capacityWarnings: string[] = [];

  // Map original card date for change tracking
  const originalDateById = new Map<string, string>();
  cards.forEach((c) => originalDateById.set(c.id, c.date));

  // Separate cards: completed cards & folga & final exam stay frozen
  const frozenCards: StudyCard[] = [];
  const uncompletedNovoByDisc = new Map<string, StudyCard[]>();
  const completedNovoDatesByDisc = new Map<string, Set<string>>();
  const uncompletedRedacao: StudyCard[] = [];
  const completedRedacaoDates = new Set<string>();
  const uncompletedSimulados: StudyCard[] = [];
  const completedSimuladoDates = new Set<string>();
  const uncompletedRevisions: StudyCard[] = [];
  const completedRevisions: StudyCard[] = [];
  const uncompletedOtherTasks: StudyCard[] = [];

  // Also index completed/all novo cards to resolve parent topics of revisions
  const allNovoCards: StudyCard[] = [];

  const sortedInput = [...cards].sort(
    (a, b) => a.date.localeCompare(b.date) || a.order - b.order
  );

  for (const card of sortedInput) {
    if (card.kind === 'novo') {
      allNovoCards.push(card);
    }

    if (card.completed || card.kind === 'folga' || card.subject === 'folga' || isFinalExamCard(card, examDate)) {
      frozenCards.push(card);
      if (card.completed && card.kind === 'novo') {
        const dKey = getDisciplineKey(card);
        const set = completedNovoDatesByDisc.get(dKey) || new Set<string>();
        set.add(card.date);
        completedNovoDatesByDisc.set(dKey, set);
      }
      if (card.completed && card.subject === 'redacao') {
        completedRedacaoDates.add(card.date);
      }
      if ((card.completed && card.kind === 'prova') || isFinalExamCard(card, examDate)) {
        completedSimuladoDates.add(card.date);
      }
      if (card.completed && isRevisionKind(card.kind)) {
        completedRevisions.push(card);
      }
      continue;
    }

    if (card.kind === 'novo' && isPairEligibleDiscipline(card)) {
      const dKey = getDisciplineKey(card);
      const list = uncompletedNovoByDisc.get(dKey) || [];
      list.push(card);
      uncompletedNovoByDisc.set(dKey, list);
    } else if (card.subject === 'redacao') {
      uncompletedRedacao.push(card);
    } else if (card.kind === 'prova' || card.subject === 'simulado') {
      uncompletedSimulados.push(card);
    } else if (isRevisionKind(card.kind)) {
      uncompletedRevisions.push(card);
    } else {
      uncompletedOtherTasks.push(card);
    }
  }

  // Track novo cards placed per date so capacity overflow can find spare <2-topic days
  const novoCountByDate = new Map<string, number>();
  frozenCards.forEach((c) => {
    if (c.kind === 'novo' && isPairEligibleDiscipline(c)) {
      novoCountByDate.set(c.date, (novoCountByDate.get(c.date) || 0) + 1);
    }
  });

  // Track moved novo topic dates to update linked revisions' idealDate
  const topicNewDateByCardId = new Map<string, string>();
  const placedNovoCards: StudyCard[] = [];

  // Process disciplines that either have delayed/invalid novo cards or collisions
  // First keep untouched disciplines' novo counts registered if they don't need reflow
  const disciplinesNeedingReflow = new Set<string>();
  uncompletedNovoByDisc.forEach((discCards, dKey) => {
    const seenDates = new Set<string>();
    const needsReflow = discCards.some((c) => {
      if (c.date < startDate || c.date >= examDate || !studyDaySet.has(c.date)) return true;
      if (seenDates.has(c.date)) return true;
      if (completedNovoDatesByDisc.get(dKey)?.has(c.date)) return true;
      seenDates.add(c.date);
      return false;
    });
    if (needsReflow) {
      disciplinesNeedingReflow.add(dKey);
    } else {
      discCards.forEach((c) => {
        placedNovoCards.push(c);
        topicNewDateByCardId.set(c.id, c.date);
        novoCountByDate.set(c.date, (novoCountByDate.get(c.date) || 0) + 1);
      });
    }
  });

  // Reflow disciplines needing recalculation (ordered by earliest delayed card / topic count desc)
  const reflowQueue = Array.from(disciplinesNeedingReflow).sort((a, b) => {
    const listA = uncompletedNovoByDisc.get(a) || [];
    const listB = uncompletedNovoByDisc.get(b) || [];
    const delayA = listA[0]?.date || '9999-12-31';
    const delayB = listB[0]?.date || '9999-12-31';
    if (delayA !== delayB) return delayA.localeCompare(delayB);
    return listB.length - listA.length;
  });

  for (const dKey of reflowQueue) {
    const topics = uncompletedNovoByDisc.get(dKey) || [];
    if (topics.length === 0) continue;
    const discLabel = labelByKey[dKey] || getDisciplineDisplayLabel(topics[0]);
    const completedSet = completedNovoDatesByDisc.get(dKey) || new Set<string>();

    // Primary slots: days where dKey is in the weekday pair
    let candidateDays = studyDays.filter((d) => {
      if (completedSet.has(d)) return false;
      const wd = getDayIndexMonFirst(d);
      return (pairsByWeekday[wd] || []).includes(dKey);
    });

    // Fallback if discipline wasn't in any weekday pair (e.g. brand-new custom discipline)
    if (candidateDays.length === 0) {
      candidateDays = studyDays.filter((d) => !completedSet.has(d) && (novoCountByDate.get(d) || 0) < 2);
    }

    // Conferência de capacidade: if topics > pair days, claim spare study days (< 2 novo topics on that day)
    if (topics.length > candidateDays.length) {
      const candidateSet = new Set(candidateDays);
      const spareDays = studyDays.filter(
        (d) => !candidateSet.has(d) && !completedSet.has(d) && (novoCountByDate.get(d) || 0) < 2
      );
      const neededExtra = topics.length - candidateDays.length;
      const addedSpare = spareDays.slice(0, neededExtra);
      candidateDays = [...candidateDays, ...addedSpare].sort();

      if (addedSpare.length > 0 && topics.length <= candidateDays.length) {
        capacityWarnings.push(
          `Capacidade ajustada para ${discLabel}: ${addedSpare.length} tópico(s) realocado(s) para dias livres antes da prova (${formatDateFull(examDate)}).`
        );
      }
    }

    if (candidateDays.length === 0) {
      // No study days remain before examDate: keep cards on startDate or last day and warn
      const fallbackDate = studyDays[studyDays.length - 1] || startDate;
      topics.forEach((topic) => {
        const updated = { ...topic, date: fallbackDate };
        placedNovoCards.push(updated);
        topicNewDateByCardId.set(updated.id, fallbackDate);
        if (topic.date !== fallbackDate) {
          movedCards.push({
            cardId: topic.id,
            title: topic.title || topic.kindLabel,
            subjectLabel: discLabel,
            kindLabel: topic.kindLabel,
            fromDate: topic.date,
            toDate: fallbackDate,
            reason: 'Sem dias úteis antes da prova',
          });
        }
      });
      capacityWarnings.push(
        `Atenção: não há dias de estudo suficientes antes de ${formatDateFull(examDate)} para ${discLabel} (${topics.length} tópico(s)).`
      );
      continue;
    }

    if (topics.length <= candidateDays.length) {
      topics.forEach((topic, idx) => {
        const targetDate = candidateDays[idx];
        const updated = { ...topic, date: targetDate };
        placedNovoCards.push(updated);
        topicNewDateByCardId.set(updated.id, targetDate);
        novoCountByDate.set(targetDate, (novoCountByDate.get(targetDate) || 0) + 1);
        if (topic.date !== targetDate) {
          movedCards.push({
            cardId: topic.id,
            title: topic.title || topic.kindLabel,
            subjectLabel: discLabel,
            kindLabel: topic.kindLabel,
            fromDate: topic.date,
            toDate: targetDate,
            reason:
              topic.date < startDate
                ? 'Tópico atrasado movido para o próximo dia da disciplina'
                : 'Fila de tópicos novos reordenada',
          });
        }
      });
    } else {
      // Overflow: even using spare days, topics exceed candidateDays before examDate!
      const overflowCount = topics.length - candidateDays.length;
      if (mergeOverflowTopics) {
        // Merge adjacent excess topics starting from the earliest uncompleted topics (like Informática)
        const working = [...topics];
        let mergeLoops = overflowCount;
        let idx = 0;
        while (mergeLoops > 0 && working.length > 1) {
          if (idx >= working.length - 1) idx = 0;
          const first = working[idx];
          const second = working[idx + 1];
          const combinedTitle = `${first.title} + ${second.title}`;
          const combinedPdf = [first.materialPdf, second.materialPdf].filter(Boolean).join('; ');
          const combinedVideo = [first.materialVideo, second.materialVideo].filter(Boolean).join('; ');
          working.splice(idx, 2, {
            ...first,
            title: combinedTitle,
            materialPdf: combinedPdf || undefined,
            materialVideo: combinedVideo || undefined,
            hasPdf: Boolean(first.hasPdf || second.hasPdf || combinedPdf),
            hasVideo: Boolean(first.hasVideo || second.hasVideo || combinedVideo),
            hasQuestions: Boolean(first.hasQuestions || second.hasQuestions),
            trackedSeconds: (first.trackedSeconds || 0) + (second.trackedSeconds || 0),
          });
          mergedTopics.push({
            keptCardId: first.id,
            disciplineLabel: discLabel,
            date: candidateDays[Math.min(idx, candidateDays.length - 1)],
            mergedFromTitle: second.title,
            resultingTitle: combinedTitle,
          });
          mergeLoops -= 1;
          idx += 1;
        }

        working.forEach((topic, i) => {
          const targetDate = candidateDays[Math.min(i, candidateDays.length - 1)];
          const updated = { ...topic, date: targetDate };
          placedNovoCards.push(updated);
          topicNewDateByCardId.set(updated.id, targetDate);
          novoCountByDate.set(targetDate, (novoCountByDate.get(targetDate) || 0) + 1);
          if (topic.date !== targetDate) {
            movedCards.push({
              cardId: topic.id,
              title: topic.title || topic.kindLabel,
              subjectLabel: discLabel,
              kindLabel: topic.kindLabel,
              fromDate: topic.date,
              toDate: targetDate,
              reason: 'Reagendado após compactação de capacidade',
            });
          }
        });

        capacityWarnings.push(
          `Conferência de capacidade (${discLabel}): ${overflowCount} tópico(s) excedente(s) mesclado(s) em duplas para caber antes de ${formatDateFull(examDate)}.`
        );
      } else {
        // Keep individual cards intact and distribute evenly across candidateDays
        topics.forEach((topic, i) => {
          const slotIndex = Math.floor((i * candidateDays.length) / topics.length);
          const targetDate = candidateDays[Math.min(Math.max(0, slotIndex), candidateDays.length - 1)];
          const updated = { ...topic, date: targetDate };
          placedNovoCards.push(updated);
          topicNewDateByCardId.set(updated.id, targetDate);
          novoCountByDate.set(targetDate, (novoCountByDate.get(targetDate) || 0) + 1);
          if (topic.date !== targetDate) {
            movedCards.push({
              cardId: topic.id,
              title: topic.title || topic.kindLabel,
              subjectLabel: discLabel,
              kindLabel: topic.kindLabel,
              fromDate: topic.date,
              toDate: targetDate,
              reason: 'Agrupado por capacidade para caber antes da prova',
            });
          }
        });

        capacityWarnings.push(
          `Conferência de capacidade (${discLabel}): faltam ${overflowCount} dia(s) antes da prova — ${overflowCount} par(es) de tópicos foram agrupados no mesmo dia.`
        );
      }
    }
  }

  // Redação: Saturdays only (outside pairs)
  const placedRedacaoCards: StudyCard[] = [];
  if (uncompletedRedacao.length > 0) {
    const redacaoHasInvalidOrOverdue = uncompletedRedacao.some((c, idx, arr) => {
      if (c.date < startDate || c.date >= examDate) return true;
      if (getDayIndexMonFirst(c.date) !== 5 || getFixedHolidayName(c.date) || folgaDates.has(c.date)) {
        return true;
      }
      if (completedRedacaoDates.has(c.date)) return true;
      return idx > 0 && arr[idx - 1].date === c.date;
    });

    if (!redacaoHasInvalidOrOverdue) {
      placedRedacaoCards.push(...uncompletedRedacao);
    } else {
      const freeSaturdays = saturdayStudyDays.filter((d) => !completedRedacaoDates.has(d));
      const targetSaturdays =
        freeSaturdays.length > 0
          ? freeSaturdays
          : studyDays.length > 0
            ? [studyDays[studyDays.length - 1]]
            : [startDate];

      if (uncompletedRedacao.length > freeSaturdays.length) {
        capacityWarnings.push(
          `Capacidade de Redação: há ${uncompletedRedacao.length} prática(s) para ${freeSaturdays.length} sábado(s) antes da prova — excedente agrupado aos sábados.`
        );
      }

      uncompletedRedacao.forEach((card, idx) => {
        const slotIdx =
          uncompletedRedacao.length <= targetSaturdays.length
            ? idx
            : Math.floor((idx * targetSaturdays.length) / uncompletedRedacao.length);
        const targetDate = targetSaturdays[Math.min(slotIdx, targetSaturdays.length - 1)];
        const updated = { ...card, date: targetDate };
        placedRedacaoCards.push(updated);
        if (card.date !== targetDate) {
          movedCards.push({
            cardId: card.id,
            title: card.title || card.kindLabel,
            subjectLabel: getDisciplineDisplayLabel(card),
            kindLabel: card.kindLabel,
            fromDate: card.date,
            toDate: targetDate,
            reason: 'Redação alocada no sábado disponível',
          });
        }
      });
    }
  }

  // Simulados: Sundays only before examDate
  const placedSimuladoCards: StudyCard[] = [];
  if (uncompletedSimulados.length > 0) {
    const simNeedsReflow = uncompletedSimulados.some((c, idx, arr) => {
      if (c.date < startDate || c.date >= examDate) return true;
      if (getDayIndexMonFirst(c.date) !== 6 || folgaDates.has(c.date)) return true;
      if (completedSimuladoDates.has(c.date)) return true;
      return idx > 0 && arr[idx - 1].date === c.date;
    });

    if (!simNeedsReflow) {
      placedSimuladoCards.push(...uncompletedSimulados);
    } else {
      const freeSundays = sundaySimuladoDays.filter((d) => !completedSimuladoDates.has(d));
      uncompletedSimulados.forEach((card, idx) => {
        if (idx < freeSundays.length) {
          const targetDate = freeSundays[idx];
          placedSimuladoCards.push({ ...card, date: targetDate });
          if (card.date !== targetDate) {
            movedCards.push({
              cardId: card.id,
              title: card.title || card.kindLabel,
              subjectLabel: getDisciplineDisplayLabel(card),
              kindLabel: card.kindLabel,
              fromDate: card.date,
              toDate: targetDate,
              reason: 'Simulado movido para o próximo domingo disponível',
            });
          }
        } else {
          // Excess missed simulado doesn't fit on Sundays before examDate
          const lastSunday = freeSundays[freeSundays.length - 1] || examDate;
          const daysLate = Math.max(1, diffDaysIso(card.date, startDate));
          discardedCards.push({
            cardId: card.id,
            title: card.title || card.kindLabel,
            subjectLabel: getDisciplineDisplayLabel(card),
            kind: card.kind,
            kindLabel: card.kindLabel,
            originalDate: card.date,
            idealDate: card.date,
            daysLate,
            reason: `Sem domingo livre antes da prova (${formatDateFull(lastSunday)})`,
          });
        }
      });
    }
  }

  // Other custom/pratica tasks that are overdue or on holidays
  const placedOtherCards: StudyCard[] = uncompletedOtherTasks.map((card) => {
    if (card.date >= startDate && card.date < examDate && studyDaySet.has(card.date)) {
      return card;
    }
    const dKey = getDisciplineKey(card);
    const matchingDay =
      studyDays.find((d) => (pairsByWeekday[getDayIndexMonFirst(d)] || []).includes(dKey)) ||
      studyDays[0] ||
      startDate;
    if (card.date !== matchingDay) {
      movedCards.push({
        cardId: card.id,
        title: card.title || card.kindLabel,
        subjectLabel: getDisciplineDisplayLabel(card),
        kindLabel: card.kindLabel,
        fromDate: card.date,
        toDate: matchingDay,
        reason: 'Tarefa atrasada movida para dia útil de estudo',
      });
    }
    return { ...card, date: matchingDay };
  });

  // Build parent novo lookup (by ID first, then by discipline + normalized title)
  const novoById = new Map<string, StudyCard>();
  const novoByDiscTitle = new Map<string, StudyCard>();
  allNovoCards.forEach((topic) => {
    novoById.set(topic.id, topic);
    const k = `${getDisciplineKey(topic)}::${stripAccents(topic.title)}`;
    if (!novoByDiscTitle.has(k)) {
      novoByDiscTitle.set(k, topic);
    }
  });

  // Pre-seed revision counts per (date, discipline) using completed revisions
  const revCountByDateDisc = new Map<string, number>();
  const incrementRevCount = (date: string, dKey: string) => {
    const key = `${date}::${dKey}`;
    revCountByDateDisc.set(key, (revCountByDateDisc.get(key) || 0) + 1);
  };
  const getRevCount = (date: string, dKey: string) =>
    revCountByDateDisc.get(`${date}::${dKey}`) || 0;

  completedRevisions.forEach((rev) => {
    incrementRevCount(rev.date, getDisciplineKey(rev));
  });

  interface PendingRevisionItem {
    card: StudyCard;
    dKey: string;
    idealDate: string;
    topicMoved: boolean;
    priority: number;
  }

  const pendingItems: PendingRevisionItem[] = uncompletedRevisions.map((rev) => {
    const dKey = getDisciplineKey(rev);
    let parentTopic: StudyCard | undefined;
    if (rev.sourceTopicCardId) {
      parentTopic = novoById.get(rev.sourceTopicCardId);
    }
    if (!parentTopic && rev.title) {
      parentTopic = novoByDiscTitle.get(`${dKey}::${stripAccents(rev.title)}`);
    }

    let idealDate = rev.date;
    let topicMoved = false;

    if (parentTopic && topicNewDateByCardId.has(parentTopic.id)) {
      const movedDate = topicNewDateByCardId.get(parentTopic.id)!;
      if (movedDate !== parentTopic.date) {
        const offset = REVISION_OFFSET_DAYS[rev.kind] ?? 1;
        idealDate = addDaysIso(movedDate, offset);
        topicMoved = true;
      }
    }

    return {
      card: rev,
      dKey,
      idealDate,
      topicMoved,
      priority: REVISION_KEEP_PRIORITY[rev.kind] ?? 9,
    };
  });

  // Check if any revision in the schedule is overdue, displaced by a moved topic, invalid-day, or >3/day
  const revNeedsHandling = (item: PendingRevisionItem): boolean => {
    if (item.topicMoved) return true;
    if (item.card.date < startDate || item.card.date >= examDate) return true;
    if (!studyDaySet.has(item.card.date)) return true;
    return false;
  };

  // Partition into revisions that must be recalculated vs unaffected future revisions
  // Still validate unaffected future revisions don't share >3 slots once recalculated ones are placed:
  // Sort recalculated ones first by priority ASC (24h -> 7d -> 15d -> 30d -> 60d), then idealDate ASC.
  // Unaffected ones are locked in ONLY if they don't exceed 3/day; if a higher-priority recalculated
  // revision claims the day, lower-priority ones yield and get placed via the same rule!
  const allRevsSortedByPriority = [...pendingItems].sort((a, b) => {
    if (a.priority !== b.priority) return a.priority - b.priority;
    if (a.idealDate !== b.idealDate) return a.idealDate.localeCompare(b.idealDate);
    if (a.card.date !== b.card.date) return a.card.date.localeCompare(b.card.date);
    return a.card.order - b.card.order;
  });

  const placedRevisionCards: StudyCard[] = [];

  for (const item of allRevsSortedByPriority) {
    const { card, dKey, idealDate, topicMoved } = item;
    const isUnaffectedValid = !revNeedsHandling(item);

    // If unaffected and its current date has < 3 revisions of this discipline, keep it on its exact date
    if (isUnaffectedValid && getRevCount(card.date, dKey) < MAX_REVISIONS_PER_DISCIPLINE_PER_DAY) {
      incrementRevCount(card.date, dKey);
      placedRevisionCards.push(card);
      continue;
    }

    // Otherwise apply the exact revision rule:
    // "Cada revisão cai no primeiro dia de estudo, de qualquer disciplina, em que a disciplina
    // ainda tenha menos de três revisões. Se a revisão atrasar mais de sete dias, ela é descartada."
    const earliestCandidate = idealDate > startDate ? idealDate : startDate;
    const maxAllowedDate = addDaysIso(idealDate, MAX_REVISION_DELAY_DAYS);

    let chosenDate: string | null = null;
    for (const d of studyDays) {
      if (d < earliestCandidate) continue;
      if (d > maxAllowedDate) break;
      if (getRevCount(d, dKey) < MAX_REVISIONS_PER_DISCIPLINE_PER_DAY) {
        chosenDate = d;
        break;
      }
    }

    if (chosenDate) {
      incrementRevCount(chosenDate, dKey);
      placedRevisionCards.push({ ...card, date: chosenDate });
      if (card.date !== chosenDate) {
        movedCards.push({
          cardId: card.id,
          title: card.title || card.kindLabel,
          subjectLabel: getDisciplineDisplayLabel(card),
          kindLabel: card.kindLabel,
          fromDate: card.date,
          toDate: chosenDate,
          reason: topicMoved
            ? 'Revisão recalculada após mudança no tópico novo'
            : card.date < startDate
              ? 'Revisão atrasada alocada no 1º dia com < 3 revisões'
              : 'Revisão realocada para respeitar limite de 3/dia',
        });
      }
    } else {
      const referenceTarget = earliestCandidate < examDate ? earliestCandidate : examDate;
      const daysLate = Math.max(0, diffDaysIso(idealDate, referenceTarget));
      const reason =
        idealDate >= examDate || earliestCandidate >= examDate
          ? `Revisão cairia após a data da prova (${formatDateFull(examDate)})`
          : daysLate > MAX_REVISION_DELAY_DAYS
            ? `Atraso de ${daysLate} dias (acima do limite de 7 dias)`
            : 'Sem vaga (< 3 revisões/dia) dentro da janela de 7 dias';

      discardedCards.push({
        cardId: card.id,
        title: card.title || card.kindLabel,
        subjectLabel: getDisciplineDisplayLabel(card),
        kind: card.kind,
        kindLabel: card.kindLabel,
        originalDate: card.date,
        idealDate,
        daysLate,
        reason,
      });
    }
  }

  const combined = [
    ...frozenCards,
    ...placedNovoCards,
    ...placedRedacaoCards,
    ...placedSimuladoCards,
    ...placedOtherCards,
    ...placedRevisionCards,
  ];

  const nextCards = normalizeAllDatesOrder(combined);

  return {
    nextCards,
    movedCards,
    discardedCards,
    mergedTopics,
    capacityWarnings,
    weekdayPairsSummary,
    stats: {
      overdueFound,
      movedCount: movedCards.length,
      discardedCount: discardedCards.length,
      mergedCount: mergedTopics.length,
    },
  };
}
