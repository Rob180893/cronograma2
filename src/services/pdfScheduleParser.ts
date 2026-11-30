import * as pdfjsLib from 'pdfjs-dist';
import { StudyCard, SubjectKey, SUBJECT_META, TaskKind } from '../types/schedule';
import { addDaysIso, getDayIndexMonFirst, getMondayOfWeek } from '../utils/dateUtils';
import { parseMaterialReferences } from '../utils/materialFormat';

function resolvePdfWorkerSrc(): string {
  const inlineWorkerB64 =
    typeof window !== 'undefined'
      ? (window as Window & { __PDF_WORKER_B64__?: string }).__PDF_WORKER_B64__
      : undefined;

  if (inlineWorkerB64) {
    try {
      const binary = atob(inlineWorkerB64);
      const bytes = new Uint8Array(binary.length);
      for (let i = 0; i < binary.length; i++) {
        bytes[i] = binary.charCodeAt(i);
      }
      const blob = new Blob([bytes], { type: 'text/javascript' });
      return URL.createObjectURL(blob);
    } catch {
      // fallback to module URL below
    }
  }

  return new URL('pdfjs-dist/build/pdf.worker.min.mjs', import.meta.url).toString();
}

pdfjsLib.GlobalWorkerOptions.workerSrc = resolvePdfWorkerSrc();

export interface RawExtractedTask {
  date: string;
  subject: SubjectKey;
  subjectLabel: string;
  kind: TaskKind;
  kindLabel: string;
  title: string;
  materialPdf?: string;
  materialVideo?: string;
  notes?: string;
  hasVideo: boolean;
  hasPdf: boolean;
  hasQuestions: boolean;
  estimatedMinutes?: number;
}

export interface PdfImportResult {
  suggestedTitle: string;
  cards: StudyCard[];
  extractionMethod: 'ai' | 'local';
}

interface PositionedItem {
  str: string;
  x: number;
  y: number;
  width: number;
}

function arrayBufferToBase64(buffer: ArrayBuffer): string {
  const bytes = new Uint8Array(buffer);
  const chunkSize = 0x8000;
  let binary = '';
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const chunk = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...chunk);
  }
  return btoa(binary);
}

function stripAccents(str: string): string {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '');
}

const PT_MONTH_MAP: Record<string, number> = {
  janeiro: 1,
  fevereiro: 2,
  marco: 3,
  abril: 4,
  maio: 5,
  junho: 6,
  julho: 7,
  agosto: 8,
  setembro: 9,
  outubro: 10,
  novembro: 11,
  dezembro: 12,
};

function parseMonthYearBanner(text: string): { year: number; month: number } | null {
  const norm = stripAccents(text.trim());
  const m = norm.match(
    /^(janeiro|fevereiro|marco|abril|maio|junho|julho|agosto|setembro|outubro|novembro|dezembro)\s*[\/\-]\s*(20\d{2})$/
  );
  if (!m) return null;
  const month = PT_MONTH_MAP[m[1]];
  const year = Number(m[2]);
  if (!month || !year) return null;
  return { year, month };
}

function inferSpecificSubjectFromTitle(hintText: string): string | null {
  const norm = stripAccents(hintText);
  const candidates: [RegExp, string][] = [
    [/\bhistoria\b/, 'História'],
    [/\bmatematica\b/, 'Matemática'],
    [/\bfisica\b/, 'Física'],
    [/\bquimica\b/, 'Química'],
    [/\bbiologia\b/, 'Biologia'],
    [/\bgeografia\b/, 'Geografia'],
    [/\bingles\b/, 'Inglês'],
    [/\bespanhol\b/, 'Espanhol'],
    [/\bfilosofia\b/, 'Filosofia'],
    [/\bsociologia\b/, 'Sociologia'],
    [/\beducacao\s+fisica\b/, 'Educação Física'],
    [/\barte[s]?\b/, 'Artes'],
    [/\bpedagogia|pedagogo\b/, 'Conhecimentos Pedagógicos'],
    [/\bportugues\b/, 'Língua Portuguesa'],
  ];

  for (const [regex, label] of candidates) {
    if (regex.test(norm)) return label;
  }
  return null;
}

function normalizeSubject(rawSubject: string, rawLabel: string): {
  subject: SubjectKey;
  subjectLabel: string;
} {
  const validKeys: SubjectKey[] = [
    'geo_hist_ma',
    'informatica',
    'portugues',
    'especificos',
    'redacao',
    'simulado',
    'folga',
    'personalizada',
  ];

  const hay = stripAccents(`${rawSubject} ${rawLabel}`);

  if (validKeys.includes(rawSubject as SubjectKey) && rawSubject !== 'personalizada') {
    const k = rawSubject as SubjectKey;
    return {
      subject: k,
      subjectLabel: rawLabel.trim() || SUBJECT_META[k].label,
    };
  }

  if (hay.includes('folga') || hay.includes('descanso')) {
    return { subject: 'folga', subjectLabel: rawLabel.trim() || SUBJECT_META.folga.label };
  }
  if (hay.includes('simulado') || hay.includes('prova')) {
    return { subject: 'simulado', subjectLabel: rawLabel.trim() || SUBJECT_META.simulado.label };
  }
  if (hay.includes('redacao')) {
    return { subject: 'redacao', subjectLabel: rawLabel.trim() || SUBJECT_META.redacao.label };
  }
  if (hay.includes('maranhao') || hay.includes('geo/hist ma') || hay.includes('geo hist ma')) {
    return {
      subject: 'geo_hist_ma',
      subjectLabel: rawLabel.trim() || SUBJECT_META.geo_hist_ma.label,
    };
  }
  if (hay.includes('informatica')) {
    return {
      subject: 'informatica',
      subjectLabel: rawLabel.trim() || SUBJECT_META.informatica.label,
    };
  }
  if (hay.includes('portugues')) {
    return { subject: 'portugues', subjectLabel: rawLabel.trim() || SUBJECT_META.portugues.label };
  }
  if (hay.includes('conhecimentos especificos') || /\bespecific[oa]s?\b/.test(hay)) {
    return {
      subject: 'especificos',
      subjectLabel: rawLabel.trim() || SUBJECT_META.especificos.label,
    };
  }

  return {
    subject: 'personalizada',
    subjectLabel: rawLabel.trim() || 'Estudo',
  };
}

function normalizeKind(rawKind: string, rawKindLabel: string, textHint: string): {
  kind: TaskKind;
  kindLabel: string;
} {
  const validKinds: TaskKind[] = [
    'novo',
    'rev_24h',
    'rev_7d',
    'rev_15d',
    'rev_30d',
    'rev_60d',
    'pratica',
    'prova',
    'folga',
    'custom',
  ];

  if (validKinds.includes(rawKind as TaskKind)) {
    return {
      kind: rawKind as TaskKind,
      kindLabel: rawKindLabel.trim() || 'Tarefa',
    };
  }

  const hay = stripAccents(`${rawKind} ${rawKindLabel} ${textHint}`);

  if (hay.includes('folga') || hay.includes('descanso') || hay.includes('feriado')) {
    return { kind: 'folga', kindLabel: 'Folga' };
  }
  if (/\b(?:rev\.?|revisao)?\s*24\s*h\b/.test(hay)) {
    return { kind: 'rev_24h', kindLabel: 'Revisão 24h' };
  }
  if (/\b(?:rev\.?|revisao)?\s*7\s*(?:d|dias?)\b/.test(hay)) {
    return { kind: 'rev_7d', kindLabel: 'Revisão 7d' };
  }
  if (/\b(?:rev\.?|revisao)?\s*15\s*(?:d|dias?)\b/.test(hay)) {
    return { kind: 'rev_15d', kindLabel: 'Revisão 15d' };
  }
  if (/\b(?:rev\.?|revisao)?\s*30\s*(?:d|dias?)\b/.test(hay)) {
    return { kind: 'rev_30d', kindLabel: 'Revisão 30d' };
  }
  if (/\b(?:rev\.?|revisao)?\s*60\s*(?:d|dias?)\b/.test(hay)) {
    return { kind: 'rev_60d', kindLabel: 'Revisão 60d' };
  }
  if (hay.includes('simulado') || hay.includes('prova')) {
    return { kind: 'prova', kindLabel: 'Prova' };
  }
  if (hay.includes('pratica') || hay.includes('discursiva')) {
    return { kind: 'pratica', kindLabel: 'Prática' };
  }
  if (hay.includes('topico novo') || hay.includes('novo')) {
    return { kind: 'novo', kindLabel: 'Tópico novo' };
  }
  return { kind: 'custom', kindLabel: rawKindLabel.trim() || 'Tarefa' };
}

export function buildStudyCardsFromExtracted(
  tasks: RawExtractedTask[],
  prefix = 'pdf'
): StudyCard[] {
  const perDayOrder: Record<string, number> = {};
  const timestamp = Date.now();

  return tasks.map((t, index) => {
    const { subject, subjectLabel } = normalizeSubject(t.subject, t.subjectLabel);
    const { kind, kindLabel } = normalizeKind(t.kind, t.kindLabel, t.title);
    const order = perDayOrder[t.date] ?? 0;
    perDayOrder[t.date] = order + 1;

    const isFolga = subject === 'folga' || kind === 'folga';
    const isSimuladoOrFolga = isFolga || subject === 'simulado' || kind === 'prova';
    const mats = parseMaterialReferences(t.materialPdf, t.materialVideo);

    return {
      id: `${prefix}-${timestamp}-${index}`,
      date: t.date,
      subject,
      subjectLabel,
      kind,
      kindLabel,
      title: t.title || (isFolga ? 'Descanso programado' : subjectLabel),
      materialPdf: mats.materialPdf,
      materialVideo: mats.materialVideo,
      hasVideo: isSimuladoOrFolga ? false : Boolean(t.hasVideo || mats.materialVideo),
      hasPdf: isSimuladoOrFolga ? false : Boolean(t.hasPdf || mats.materialPdf),
      hasQuestions: isSimuladoOrFolga ? false : Boolean(t.hasQuestions),
      videoDone: false,
      pdfDone: false,
      questionsDone: false,
      questionsTotal: 0,
      questionsCorrect: 0,
      completed: false,
      order,
      notes: t.notes || undefined,
      trackedSeconds: 0,
      estimatedMinutes: t.estimatedMinutes && t.estimatedMinutes > 0 ? t.estimatedMinutes : 0,
      isCustom: true,
    };
  });
}

const WEEKDAY_PATTERNS: { regex: RegExp; shortRegex: RegExp; offset: number }[] = [
  { regex: /\bsegunda(?:-feira)?\b/i, shortRegex: /^seg\.?$/i, offset: 0 },
  { regex: /\bter[çc]a(?:-feira)?\b/i, shortRegex: /^ter\.?$/i, offset: 1 },
  { regex: /\bquarta(?:-feira)?\b/i, shortRegex: /^qua\.?$/i, offset: 2 },
  { regex: /\bquinta(?:-feira)?\b/i, shortRegex: /^qui\.?$/i, offset: 3 },
  { regex: /\bsexta(?:-feira)?\b/i, shortRegex: /^sex\.?$/i, offset: 4 },
  { regex: /\bs[áa]bado\b/i, shortRegex: /^s[áa]b\.?$/i, offset: 5 },
  { regex: /\bdomingo\b/i, shortRegex: /^dom\.?$/i, offset: 6 },
];

interface PageTextLine {
  y: number;
  x: number;
  text: string;
}

function groupItemsIntoLinesWithCoords(items: PositionedItem[]): PageTextLine[] {
  const sorted = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
  const rows: { y: number; cells: PositionedItem[] }[] = [];

  for (const item of sorted) {
    const existingRow = rows.find((r) => Math.abs(r.y - item.y) <= 4.5);
    if (existingRow) {
      existingRow.cells.push(item);
    } else {
      rows.push({ y: item.y, cells: [item] });
    }
  }

  const out: PageTextLine[] = [];
  for (const row of rows) {
    row.cells.sort((a, b) => a.x - b.x);
    const text = row.cells
      .map((c) => c.str.trim())
      .filter(Boolean)
      .join(' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (text) {
      out.push({ y: row.y, x: row.cells[0].x, text });
    }
  }
  return out;
}

function groupItemsIntoLines(items: PositionedItem[]): string[] {
  return groupItemsIntoLinesWithCoords(items).map((l) => l.text);
}

function resolveSubjectLabel(
  rawLeft: string,
  inferredSpecificSubject: string | null
): { subject: SubjectKey; subjectLabel: string } {
  const clean = rawLeft.replace(/\s+/g, ' ').trim();
  const norm = stripAccents(clean);

  if (norm.includes('maranhao') || norm.includes('geo/hist ma') || norm.includes('geo hist ma')) {
    return { subject: 'geo_hist_ma', subjectLabel: clean || 'Geografia e História do Maranhão' };
  }
  if (norm.includes('informatica')) {
    return { subject: 'informatica', subjectLabel: clean || 'Noções de Informática' };
  }
  if (norm.includes('portugues')) {
    return { subject: 'portugues', subjectLabel: clean || 'Língua Portuguesa' };
  }
  if (norm.includes('conhecimentos especificos') || /\bespecific[oa]s?\b/.test(norm)) {
    return {
      subject: 'especificos',
      subjectLabel: clean || inferredSpecificSubject || 'Conhecimentos Específicos',
    };
  }
  if (norm.includes('redacao')) {
    return { subject: 'redacao', subjectLabel: clean || 'Redação' };
  }
  if (norm.includes('simulado') || norm === 'prova') {
    return { subject: 'simulado', subjectLabel: clean || 'Simulado / Prova' };
  }
  if (norm.includes('folga') || norm.includes('descanso')) {
    return { subject: 'folga', subjectLabel: clean || 'Folga / Descanso' };
  }
  if (inferredSpecificSubject && norm === stripAccents(inferredSpecificSubject)) {
    return { subject: 'especificos', subjectLabel: clean || inferredSpecificSubject };
  }

  return { subject: 'personalizada', subjectLabel: clean };
}

interface SeducAulaRow {
  topY: number;
  bottomY: number;
  subject: SubjectKey;
  subjectLabel: string;
  lines: string[];
  materialColText: string;
}

interface SeducDayMarker {
  y: number;
  day: number;
  weekdayOffset: number | null;
  date: string;
}

/**
 * Parses the SEDUC-MA 3-column table PDF format:
 *   Column 1: Dia de estudo ("26 - Quinta-feira") — vertically centered across the day's rows
 *   Column 2: Aula ("<Disciplina> | <Tópico novo / Sem aula nova / Revisão ... / Material: ...>")
 *   Column 3: Material ("☐ Vídeo ☐ PDF", "—", "Prática", "Prova")
 * Plus red month banners ("Novembro/2026", "Dezembro/2026", ...) and "Período: DD/MM/YYYY a ...".
 */
function parseSeducTablePages(
  pagesItems: PositionedItem[][],
  defaultStartDate: string,
  fileName: string
): PdfImportResult | null {
  let colAulaMinX: number | null = null;
  let colMaterialMinX: number | null = null;

  for (const items of pagesItems) {
    const lines = groupItemsIntoLinesWithCoords(items);
    for (const line of lines) {
      const normLine = stripAccents(line.text);
      if (normLine.includes('dia de estudo') && normLine.includes('aula')) {
        const bandItems = items
          .filter((it) => Math.abs(it.y - line.y) <= 8)
          .sort((a, b) => a.x - b.x);
        const chunks: { x: number; text: string }[] = [];
        for (const it of bandItems) {
          const prev = chunks[chunks.length - 1];
          if (prev && it.x - prev.x < 48 && chunks.length > 0 && !stripAccents(prev.text).includes('material')) {
            // Only glue tightly adjacent glyphs/words belonging to same column header
            const prevEndEstimate = prev.x + prev.text.length * 4.5;
            if (it.x - prevEndEstimate <= 12) {
              prev.text = `${prev.text} ${it.str.trim()}`.replace(/\s+/g, ' ').trim();
              continue;
            }
          }
          chunks.push({ x: it.x, text: it.str.trim() });
        }
        const aulaItem =
          bandItems.find((it) => stripAccents(it.str).includes('aula')) ||
          chunks.find((c) => stripAccents(c.text).includes('aula'));
        const matItem =
          bandItems.find((it) => stripAccents(it.str).includes('material')) ||
          chunks.find((c) => stripAccents(c.text).includes('material'));
        if (aulaItem) {
          colAulaMinX = aulaItem.x - 10;
          colMaterialMinX = matItem ? matItem.x - 22 : aulaItem.x + 280;
          break;
        }
      }
    }
    if (colAulaMinX !== null) break;
  }

  if (colAulaMinX === null || colMaterialMinX === null) {
    return null;
  }

  // Extract document title and period start year/month from page 1 top items
  const page1Lines = groupItemsIntoLinesWithCoords(pagesItems[0] || []);
  let docTitle = '';
  let activeYear = Number(defaultStartDate.slice(0, 4)) || new Date().getFullYear();
  let activeMonth = Number(defaultStartDate.slice(5, 7)) || 1;
  let lastDayNum = 0;

  for (const line of page1Lines.slice(0, 12)) {
    const titleMatch = line.text.match(/^cronograma\s+de\s+estudos\s*[:\-]\s*(.+)$/i);
    if (titleMatch) {
      docTitle = titleMatch[1].trim();
    }
    const periodMatch = line.text.match(/per[íi]odo\s*[:\-]\s*(\d{1,2})\/(\d{1,2})\/(20\d{2})/i);
    if (periodMatch) {
      activeMonth = Number(periodMatch[2]);
      activeYear = Number(periodMatch[3]);
    }
    const banner = parseMonthYearBanner(line.text);
    if (banner) {
      activeYear = banner.year;
      activeMonth = banner.month;
    }
  }

  const baseFileTitle = fileName.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  const inferredSpecificSubject = inferSpecificSubjectFromTitle(`${docTitle} ${baseFileTitle}`);

  const dayHeaderRegex =
    /^(\d{1,2})\s*[-–—]\s*(segunda(?:-feira)?|ter[çc]a(?:-feira)?|quarta(?:-feira)?|quinta(?:-feira)?|sexta(?:-feira)?|s[áa]bado|domingo)\b/i;

  const isIgnoreBannerOrChrome = (text: string): boolean => {
    const norm = stripAccents(text.trim());
    if (!norm) return true;
    if (parseMonthYearBanner(text)) return true;
    if (/^cronograma\s+de\s+estudos\b/.test(norm)) return true;
    if (/^periodo\s*:/.test(norm)) return true;
    if (/^dia\s+de\s+estudo\b/.test(norm)) return true;
    if (/^(?:aula|material)$/.test(norm)) return true;
    if (/^(?:page|pagina)\s+\d+\s+(?:of|de)\s+\d+$/.test(norm)) return true;
    if (/^\d{1,2}\/\d{1,2}\/\d{4},?\s+\d{1,2}:\d{2}/.test(norm)) return true;
    return false;
  };

  const extracted: RawExtractedTask[] = [];
  let prevPageDate: string | null = null;
  let prevPageSubjectKeys = new Set<string>();

  const emitTasksForRow = (row: SeducAulaRow, date: string) => {
    const firstLinePipeIdx = row.lines[0]?.indexOf('|') ?? -1;
    const joined = row.lines.join('\n');
    const rawBodyText =
      firstLinePipeIdx >= 0 ? joined.slice(firstLinePipeIdx + 1).trim() : joined.trim();
    const bodyText = rawBodyText
      .replace(
        /\s+(?=(?:t[óo]pico\s+novo|rev\.?\s*\d+\s*[hd]|revis[ãa]o\s*(?:24\s*h|7\s*d(?:ias?)?|15\s*d(?:ias?)?|30\s*d(?:ias?)?|60\s*d(?:ias?)?))\s*[:\-])/gi,
        '\n'
      )
      .replace(/\s+(?=material\s*:)/gi, '\n')
      .replace(/\s+(?=(?:pdf|v[íi]deoaula|v[íi]deo)\s*[:\-])/gi, '\n');
    const bodyLines = bodyText
      .split('\n')
      .map((l) => l.trim())
      .filter(Boolean);

    interface RowTaskSegment {
      type: 'novo' | 'rev' | 'plain';
      kind?: TaskKind;
      kindLabel?: string;
      text: string;
      materialLines: string[];
    }

    const taskSegs: RowTaskSegment[] = [];
    const leadingMaterialLines: string[] = [];
    let inMaterialSection = false;

    const appendMaterialLine = (lineVal: string, isNewEntry: boolean) => {
      const target =
        taskSegs.length > 0 ? taskSegs[taskSegs.length - 1].materialLines : leadingMaterialLines;
      if (isNewEntry || target.length === 0) {
        target.push(lineVal);
      } else {
        target[target.length - 1] = `${target[target.length - 1]} ${lineVal}`.trim();
      }
    };

    for (const rawBLine of bodyLines) {
      const bLine = rawBLine.replace(/^sem\s+aula\s+nova\s*[-–|:]?\s*/i, '').trim();
      if (!bLine) {
        continue;
      }

      const novoMatch = bLine.match(/^t[óo]pico\s+novo\s*[:\-]\s*(.*)$/i);
      if (novoMatch) {
        taskSegs.push({
          type: 'novo',
          kind: 'novo',
          kindLabel: 'Tópico novo',
          text: novoMatch[1].trim(),
          materialLines: [],
        });
        inMaterialSection = false;
        continue;
      }

      const revMatch = bLine.match(
        /^(?:rev\.?|revis[ãa]o)\s*(24\s*h|7\s*d(?:ias?)?|15\s*d(?:ias?)?|30\s*d(?:ias?)?|60\s*d(?:ias?)?)\s*[:\-]\s*(.*)$/i
      );
      if (revMatch) {
        const spanRaw = stripAccents(revMatch[1]).replace(/\s+/g, '');
        let rKind: TaskKind = 'rev_24h';
        let rLabel = 'Revisão 24h';
        if (spanRaw.startsWith('7')) {
          rKind = 'rev_7d';
          rLabel = 'Revisão 7d';
        } else if (spanRaw.startsWith('15')) {
          rKind = 'rev_15d';
          rLabel = 'Revisão 15d';
        } else if (spanRaw.startsWith('30')) {
          rKind = 'rev_30d';
          rLabel = 'Revisão 30d';
        } else if (spanRaw.startsWith('60')) {
          rKind = 'rev_60d';
          rLabel = 'Revisão 60d';
        }
        taskSegs.push({
          type: 'rev',
          kind: rKind,
          kindLabel: rLabel,
          text: revMatch[2].trim(),
          materialLines: [],
        });
        inMaterialSection = false;
        continue;
      }

      const matMatch = bLine.match(/^material\s*:\s*(.*)$/i);
      if (matMatch) {
        inMaterialSection = true;
        if (matMatch[1].trim()) {
          appendMaterialLine(matMatch[1].trim(), true);
        }
        continue;
      }

      if (/^(?:pdf|v[íi]deoaula|v[íi]deo)\s*[:\-]/i.test(bLine)) {
        inMaterialSection = true;
        appendMaterialLine(bLine, true);
        continue;
      }

      if (inMaterialSection) {
        appendMaterialLine(bLine, false);
        continue;
      }

      const lastTask = taskSegs[taskSegs.length - 1];
      if (lastTask) {
        lastTask.text = `${lastTask.text} ${bLine}`.trim();
      } else {
        taskSegs.push({ type: 'plain', text: bLine, materialLines: [] });
      }
    }

    if (leadingMaterialLines.length > 0 && taskSegs.length > 0) {
      taskSegs[0].materialLines = [...leadingMaterialLines, ...taskSegs[0].materialLines];
    }

    const matColNorm = stripAccents(row.materialColText);
    const hasVideoCol = matColNorm.includes('video');
    const hasPdfCol = matColNorm.includes('pdf');
    const isMatProva = matColNorm.includes('prova');
    const isMatPratica = matColNorm.includes('pratica');

    if (taskSegs.length === 0) {
      const mats = parseMaterialReferences(leadingMaterialLines.join('\n'), undefined);
      const kind: TaskKind =
        row.subject === 'simulado' || isMatProva
          ? 'prova'
          : row.subject === 'folga'
            ? 'folga'
            : row.subject === 'redacao' || isMatPratica
              ? 'pratica'
              : 'novo';
      const kindLabel =
        kind === 'prova'
          ? 'Prova'
          : kind === 'folga'
            ? 'Folga'
            : kind === 'pratica'
              ? 'Prática'
              : 'Tópico novo';

      extracted.push({
        date,
        subject: row.subject,
        subjectLabel: row.subjectLabel,
        kind,
        kindLabel,
        title: bodyText || row.subjectLabel,
        materialPdf: mats.materialPdf,
        materialVideo: mats.materialVideo,
        hasVideo: kind === 'novo' && (hasVideoCol || Boolean(mats.materialVideo)),
        hasPdf: kind === 'novo' && (hasPdfCol || Boolean(mats.materialPdf)),
        hasQuestions: kind !== 'folga' && kind !== 'prova' && kind !== 'pratica',
        estimatedMinutes: 0,
      });
      return;
    }

    taskSegs.forEach((seg) => {
      const mats = parseMaterialReferences(seg.materialLines.join('\n'), undefined);

      if (seg.type === 'novo') {
        extracted.push({
          date,
          subject: row.subject,
          subjectLabel: row.subjectLabel,
          kind: 'novo',
          kindLabel: 'Tópico novo',
          title: seg.text || row.subjectLabel,
          materialPdf: mats.materialPdf,
          materialVideo: mats.materialVideo,
          hasVideo: hasVideoCol || Boolean(mats.materialVideo),
          hasPdf: hasPdfCol || Boolean(mats.materialPdf),
          hasQuestions: true,
          estimatedMinutes: 0,
        });
      } else if (seg.type === 'rev') {
        extracted.push({
          date,
          subject: row.subject,
          subjectLabel: row.subjectLabel,
          kind: seg.kind || 'rev_24h',
          kindLabel: seg.kindLabel || 'Revisão 24h',
          title: seg.text || row.subjectLabel,
          materialPdf: mats.materialPdf,
          materialVideo: mats.materialVideo,
          hasVideo: Boolean(mats.materialVideo),
          hasPdf: Boolean(mats.materialPdf),
          hasQuestions: true,
          estimatedMinutes: 0,
        });
      } else {
        const kind: TaskKind =
          row.subject === 'simulado' || isMatProva
            ? 'prova'
            : row.subject === 'folga'
              ? 'folga'
              : row.subject === 'redacao' || isMatPratica
                ? 'pratica'
                : 'novo';
        const kindLabel =
          kind === 'prova'
            ? 'Prova'
            : kind === 'folga'
              ? 'Folga'
              : kind === 'pratica'
                ? 'Prática'
                : 'Tópico novo';
        extracted.push({
          date,
          subject: row.subject,
          subjectLabel: row.subjectLabel,
          kind,
          kindLabel,
          title: seg.text || row.subjectLabel,
          materialPdf: mats.materialPdf,
          materialVideo: mats.materialVideo,
          hasVideo: kind === 'novo' && (hasVideoCol || Boolean(mats.materialVideo)),
          hasPdf: kind === 'novo' && (hasPdfCol || Boolean(mats.materialPdf)),
          hasQuestions: kind !== 'folga' && kind !== 'prova' && kind !== 'pratica',
          estimatedMinutes: 0,
        });
      }
    });
  };

  for (const items of pagesItems) {
    if (items.length === 0) continue;

    // 1. Collect month-year banners across the full page so we know activeYear/Month at any Y
    const fullPageLines = groupItemsIntoLinesWithCoords(items);
    const monthBanners: { y: number; year: number; month: number }[] = [];
    for (const fl of fullPageLines) {
      const b = parseMonthYearBanner(fl.text);
      if (b) {
        monthBanners.push({ y: fl.y, year: b.year, month: b.month });
      }
    }
    monthBanners.sort((a, b) => b.y - a.y);

    // 2. Partition items into Column 1 (Day), Column 2 (Aula), Column 3 (Material)
    const dayItems: PositionedItem[] = [];
    const aulaItems: PositionedItem[] = [];
    const materialItems: PositionedItem[] = [];

    for (const it of items) {
      if (it.x >= colMaterialMinX) {
        materialItems.push(it);
      } else if (it.x >= colAulaMinX) {
        // Guard against long weekday words touching colAulaMinX
        if (it.x < colAulaMinX + 20 && dayHeaderRegex.test(it.str.trim())) {
          dayItems.push(it);
        } else {
          aulaItems.push(it);
        }
      } else {
        dayItems.push(it);
      }
    }

    // 3. Parse Column 1 day markers ("26 - Quinta-feira")
    const dayLines = groupItemsIntoLinesWithCoords(dayItems);
    const dayMarkers: SeducDayMarker[] = [];

    for (const dl of dayLines) {
      if (isIgnoreBannerOrChrome(dl.text)) continue;
      const m = dl.text.match(dayHeaderRegex);
      if (!m) continue;

      const dayNum = Number(m[1]);
      if (dayNum < 1 || dayNum > 31) continue;

      // Apply most recent month banner above this day marker
      let markerYear = activeYear;
      let markerMonth = activeMonth;
      for (const mb of monthBanners) {
        if (mb.y > dl.y) {
          markerYear = mb.year;
          markerMonth = mb.month;
        }
      }

      // If banner wasn't above (e.g. rollover happened on same page or missing banner), detect day rollover
      if (
        markerYear === activeYear &&
        markerMonth === activeMonth &&
        lastDayNum > 15 &&
        dayNum < lastDayNum - 14
      ) {
        markerMonth += 1;
        if (markerMonth > 12) {
          markerMonth = 1;
          markerYear += 1;
        }
      }

      activeYear = markerYear;
      activeMonth = markerMonth;
      lastDayNum = dayNum;

      const dateStr = `${activeYear}-${String(activeMonth).padStart(2, '0')}-${String(dayNum).padStart(2, '0')}`;
      let weekdayOffset: number | null = null;
      for (const wp of WEEKDAY_PATTERNS) {
        if (wp.regex.test(m[2])) {
          weekdayOffset = wp.offset;
          break;
        }
      }

      dayMarkers.push({
        y: dl.y,
        day: dayNum,
        weekdayOffset,
        date: dateStr,
      });
    }

    // Also update activeYear/Month from any banner below the last dayMarker on this page
    if (monthBanners.length > 0) {
      const bottomBanner = monthBanners[monthBanners.length - 1];
      const lastMarkerY = dayMarkers.length > 0 ? dayMarkers[dayMarkers.length - 1].y : Infinity;
      if (bottomBanner.y < lastMarkerY) {
        activeYear = bottomBanner.year;
        activeMonth = bottomBanner.month;
        lastDayNum = 0;
      }
    }

    // 4. Parse Column 2 Aula lines into subject rows
    const aulaLines = groupItemsIntoLinesWithCoords(aulaItems);
    const aulaRows: (SeducAulaRow & { inMaterialSection?: boolean })[] = [];
    let currentRow: (SeducAulaRow & { inMaterialSection?: boolean }) | null = null;

    for (const al of aulaLines) {
      if (isIgnoreBannerOrChrome(al.text)) continue;

      const pipeIdx = al.text.indexOf('|');
      const potentialLeft = pipeIdx > 0 ? al.text.slice(0, pipeIdx).trim() : '';
      const potentialRight = pipeIdx > 0 ? al.text.slice(pipeIdx + 1).trim() : '';

      const startsWithUpper = /^[A-ZÁÉÍÓÚÂÊÔÃÕÇ]/.test(potentialLeft);
      const hasDisallowedLeftChars = /[\d().,;:]/.test(potentialLeft);
      const isMaterialRight = /^(?:v[íi]deo(?:aula)?|pdf|sem\s+v[íi]deo|sem\s+pdf)\b/i.test(
        potentialRight
      );
      const resolvedCandidate =
        pipeIdx > 1 ? resolveSubjectLabel(potentialLeft, inferredSpecificSubject) : null;
      const isKnownSubjectOrTopicStart =
        (resolvedCandidate !== null && resolvedCandidate.subject !== 'personalizada') ||
        /^(?:t[óo]pico\s+novo|sem\s+aula\s+nova|rev\.?|revis[ãa]o|\d+\s*-)/i.test(potentialRight);

      const startsNewSubjectRow =
        pipeIdx > 1 &&
        potentialLeft.length >= 4 &&
        potentialLeft.length <= 48 &&
        startsWithUpper &&
        !hasDisallowedLeftChars &&
        !isMaterialRight &&
        !/^(?:material|pdf|v[íi]deo|rev\.?|revis[ãa]o|t[óo]pico|\|)/i.test(potentialLeft) &&
        (!currentRow?.inMaterialSection || isKnownSubjectOrTopicStart);

      if (startsNewSubjectRow && resolvedCandidate) {
        if (currentRow) aulaRows.push(currentRow);
        currentRow = {
          topY: al.y,
          bottomY: al.y,
          subject: resolvedCandidate.subject,
          subjectLabel: resolvedCandidate.subjectLabel,
          lines: [al.text],
          materialColText: '',
          inMaterialSection: false,
        };
      } else if (currentRow) {
        currentRow.bottomY = al.y;
        currentRow.lines.push(al.text);
        if (/^material\s*:/i.test(al.text)) {
          currentRow.inMaterialSection = true;
        }
      }
    }
    if (currentRow) aulaRows.push(currentRow);

    if (aulaRows.length === 0) continue;

    // 5. Attach Column 3 (Material) text to each Aula row by vertical overlap
    const matLines = groupItemsIntoLinesWithCoords(materialItems);
    for (const ml of matLines) {
      if (isIgnoreBannerOrChrome(ml.text)) continue;
      let bestRow: SeducAulaRow | null = null;
      let bestDist = Infinity;
      for (const row of aulaRows) {
        if (ml.y <= row.topY + 8 && ml.y >= row.bottomY - 8) {
          bestRow = row;
          bestDist = 0;
          break;
        }
        const mid = (row.topY + row.bottomY) / 2;
        const d = Math.abs(ml.y - mid);
        if (d < bestDist) {
          bestDist = d;
          bestRow = row;
        }
      }
      if (bestRow && bestDist <= 36) {
        bestRow.materialColText = `${bestRow.materialColText} ${ml.text}`.trim();
      }
    }

    // 6. Assign contiguous slices of aulaRows[0..M-1] to dayMarkers[0..K-1]
    //    (using DP matching vertical-align: middle midpoints + subject-uniqueness + Sat/Sun affinity)
    const M = aulaRows.length;
    const K = dayMarkers.length;

    if (K === 0) {
      if (prevPageDate) {
        for (const r of aulaRows) {
          emitTasksForRow(r, prevPageDate);
        }
      }
      continue;
    }

    const rowIdent = (r: SeducAulaRow) => `${r.subject}:${stripAccents(r.subjectLabel)}`;

    const sliceCost = (k: number, start: number, end: number): number => {
      const marker = dayMarkers[k];
      const topY = aulaRows[start].topY;
      const bottomY = aulaRows[end].bottomY;
      const midY = (topY + bottomY) / 2;

      let cost = Math.abs(midY - marker.y);

      // Penalize marker sitting outside the slice vertical span
      if (marker.y > topY + 24) cost += (marker.y - topY) * 6;
      if (marker.y < bottomY - 24) cost += (bottomY - marker.y) * 6;

      // Penalize duplicate subjects within the same day slice
      const seen = new Set<string>();
      for (let idx = start; idx <= end; idx++) {
        const key = rowIdent(aulaRows[idx]);
        if (seen.has(key)) {
          cost += 260;
        }
        seen.add(key);

        // Weekend affinity (Redação on Saturday, Simulado on Sunday)
        if (marker.weekdayOffset === 5 && aulaRows[idx].subject === 'redacao') cost -= 35;
        if (marker.weekdayOffset !== null && marker.weekdayOffset !== 5 && aulaRows[idx].subject === 'redacao') {
          cost += 160;
        }
        if (marker.weekdayOffset === 6 && aulaRows[idx].subject === 'simulado') cost -= 35;
        if (marker.weekdayOffset !== null && marker.weekdayOffset !== 6 && aulaRows[idx].subject === 'simulado') {
          cost += 160;
        }
      }

      return cost;
    };

    const maxPrefix = prevPageDate ? Math.max(0, M - K) : 0;
    let bestTotalCost = Infinity;
    let bestPrefix = 0;
    let bestBreaks: number[] = [];

    for (let prefix = 0; prefix <= maxPrefix; prefix++) {
      // Prefix spillover cost: small bias toward 0 unless rows clearly sit above D_0 and don't conflict with prevPageDate
      let prefixPenalty = prefix * 14;
      const seenPrev = new Set(prevPageSubjectKeys);
      for (let p = 0; p < prefix; p++) {
        const key = rowIdent(aulaRows[p]);
        if (seenPrev.has(key)) prefixPenalty += 220;
        seenPrev.add(key);
        if (aulaRows[p].topY < dayMarkers[0].y + 12) {
          prefixPenalty += 120;
        }
      }

      const rem = M - prefix;
      if (rem < K) continue;

      // DP: dp[k][endExclusive] = min cost assigning aulaRows[prefix .. prefix+endExclusive-1] to dayMarkers[0..k]
      const dp: number[][] = Array.from({ length: K }, () => Array(rem + 1).fill(Infinity));
      const parent: number[][] = Array.from({ length: K }, () => Array(rem + 1).fill(-1));

      for (let endEx = 1; endEx <= rem - (K - 1); endEx++) {
        dp[0][endEx] = sliceCost(0, prefix, prefix + endEx - 1);
        parent[0][endEx] = 0;
      }

      for (let k = 1; k < K; k++) {
        for (let endEx = k + 1; endEx <= rem - (K - 1 - k); endEx++) {
          for (let prevEnd = k; prevEnd < endEx; prevEnd++) {
            const c = dp[k - 1][prevEnd] + sliceCost(k, prefix + prevEnd, prefix + endEx - 1);
            if (c < dp[k][endEx]) {
              dp[k][endEx] = c;
              parent[k][endEx] = prevEnd;
            }
          }
        }
      }

      const total = prefixPenalty + dp[K - 1][rem];
      if (total < bestTotalCost) {
        bestTotalCost = total;
        bestPrefix = prefix;
        const breaks = Array(K + 1).fill(0);
        breaks[K] = prefix + rem;
        let cur = rem;
        for (let k = K - 1; k >= 0; k--) {
          const prevEnd = parent[k][cur];
          breaks[k] = prefix + prevEnd;
          cur = prevEnd;
        }
        bestBreaks = breaks;
      }
    }

    if (bestBreaks.length === 0) {
      // Sparse fallback when M < K: match each row monotonically to its nearest day marker by Y
      let minMarkerIdx = 0;
      const lastSubjects = new Set<string>();
      for (const r of aulaRows) {
        const rowMidY = (r.topY + r.bottomY) / 2;
        let bestIdx = minMarkerIdx;
        let bestD = Infinity;
        for (let k = minMarkerIdx; k < K; k++) {
          const d = Math.abs(rowMidY - dayMarkers[k].y);
          if (d < bestD) {
            bestD = d;
            bestIdx = k;
          }
        }
        minMarkerIdx = bestIdx;
        emitTasksForRow(r, dayMarkers[bestIdx].date);
        prevPageDate = dayMarkers[bestIdx].date;
        lastSubjects.add(rowIdent(r));
      }
      prevPageSubjectKeys = lastSubjects;
      continue;
    }

    if (prevPageDate && bestPrefix > 0) {
      for (let i = 0; i < bestPrefix; i++) {
        emitTasksForRow(aulaRows[i], prevPageDate);
      }
    }

    for (let k = 0; k < K; k++) {
      const start = bestBreaks[k];
      const endEx = bestBreaks[k + 1];
      const marker = dayMarkers[k];
      const nextSubjects = new Set<string>();
      for (let i = start; i < endEx; i++) {
        emitTasksForRow(aulaRows[i], marker.date);
        nextSubjects.add(rowIdent(aulaRows[i]));
      }
      prevPageDate = marker.date;
      prevPageSubjectKeys = nextSubjects;
    }
  }

  if (extracted.length < 3) {
    return null;
  }

  const finalTitle = docTitle
    ? `Cronograma · ${docTitle}`
    : baseFileTitle || 'Cronograma Importado';

  return {
    suggestedTitle: finalTitle,
    cards: buildStudyCardsFromExtracted(extracted, 'pdf-table'),
    extractionMethod: 'local',
  };
}

/**
 * Extracts text lines from a PDF while preserving weekly 7-column table grids
 * (Monday..Sunday columns arranged horizontally on a page) so cards in different
 * day columns are never merged into the same line.
 */
async function extractPagesPositionedItems(buffer: ArrayBuffer): Promise<PositionedItem[][]> {
  const loadingTask = pdfjsLib.getDocument({ data: new Uint8Array(buffer) });
  const pdf = await loadingTask.promise;
  const pages: PositionedItem[][] = [];

  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const textContent = await page.getTextContent();
    const items: PositionedItem[] = [];
    for (const item of textContent.items) {
      if ('str' in item && item.str.trim()) {
        const transform = item.transform || [1, 0, 0, 1, 0, 0];
        items.push({
          str: item.str,
          x: Number(transform[4]) || 0,
          y: Number(transform[5]) || 0,
          width: 'width' in item ? Number(item.width) || 0 : 0,
        });
      }
    }
    pages.push(items);
  }
  return pages;
}

function extractPdfLinesFromPages(pagesItems: PositionedItem[][]): string[] {
  const allLines: string[] = [];

  for (const items of pagesItems) {
    if (items.length === 0) continue;

    // Detect horizontal bands that contain 4+ weekday column headers (7-day grid layout)
    const sortedTopDown = [...items].sort((a, b) => b.y - a.y || a.x - b.x);
    const yBands: { y: number; items: PositionedItem[] }[] = [];
    for (const it of sortedTopDown) {
      const band = yBands.find((b) => Math.abs(b.y - it.y) <= 8);
      if (band) {
        band.items.push(it);
      } else {
        yBands.push({ y: it.y, items: [it] });
      }
    }

    const headerBands: {
      y: number;
      columns: { centerX: number; offset: number }[];
    }[] = [];

    for (const band of yBands) {
      const foundCols: { centerX: number; offset: number }[] = [];
      for (const it of band.items) {
        const txt = it.str.trim();
        for (const wp of WEEKDAY_PATTERNS) {
          if (wp.regex.test(txt) || wp.shortRegex.test(txt)) {
            const centerX = it.x + it.width / 2;
            if (!foundCols.some((c) => c.offset === wp.offset)) {
              foundCols.push({ centerX, offset: wp.offset });
            }
            break;
          }
        }
      }
      if (foundCols.length >= 4) {
        foundCols.sort((a, b) => a.centerX - b.centerX);
        headerBands.push({ y: band.y, columns: foundCols });
      }
    }

    if (headerBands.length === 0) {
      allLines.push(...groupItemsIntoLines(items));
      continue;
    }

    headerBands.sort((a, b) => b.y - a.y);

    const topItems = items.filter((it) => it.y > headerBands[0].y + 10);
    if (topItems.length > 0) {
      allLines.push(...groupItemsIntoLines(topItems));
    }

    for (let bIdx = 0; bIdx < headerBands.length; bIdx++) {
      const band = headerBands[bIdx];
      const upperY = band.y + 10;
      const lowerY = bIdx + 1 < headerBands.length ? headerBands[bIdx + 1].y + 10 : -Infinity;

      const bandItems = items.filter((it) => it.y <= upperY && it.y > lowerY);
      const colBuckets: Map<number, PositionedItem[]> = new Map();
      band.columns.forEach((_, idx) => colBuckets.set(idx, []));

      for (const it of bandItems) {
        const itemCenter = it.x + it.width / 2;
        let bestColIdx = 0;
        let bestDist = Infinity;
        band.columns.forEach((col, idx) => {
          const d = Math.abs(itemCenter - col.centerX);
          if (d < bestDist) {
            bestDist = d;
            bestColIdx = idx;
          }
        });
        colBuckets.get(bestColIdx)?.push(it);
      }

      for (let idx = 0; idx < band.columns.length; idx++) {
        const colItems = colBuckets.get(idx) || [];
        if (colItems.length > 0) {
          allLines.push(...groupItemsIntoLines(colItems));
        }
      }
    }
  }

  return allLines;
}

const SUBJECT_RULES: {
  pattern: RegExp;
  subject: SubjectKey;
  label: string;
}[] = [
  {
    pattern: /\b(?:geografia\s+e\s+hist[óo]ria\s+do\s+maranh[ãa]o|geo\s*\/\s*hist\s*ma|geo\s+hist\s+ma|hist[óo]ria\s+do\s+maranh[ãa]o|geografia\s+do\s+maranh[ãa]o)\b/i,
    subject: 'geo_hist_ma',
    label: 'Geografia e História do Maranhão',
  },
  {
    pattern: /\b(?:no[çc][õo]es\s+de\s+inform[áa]tica|inform[áa]tica)\b/i,
    subject: 'informatica',
    label: 'Noções de Informática',
  },
  {
    pattern: /\b(?:l[íi]ngua\s+portuguesa|portugu[êe]s)\b/i,
    subject: 'portugues',
    label: 'Língua Portuguesa',
  },
  {
    pattern: /\b(?:conhecimentos\s+espec[íi]ficos|espec[íi]fic[oa]s?)\b/i,
    subject: 'especificos',
    label: 'Conhecimentos Específicos',
  },
  {
    pattern: /\b(?:reda[çc][ãa]o(?:\s+oficial)?|discursiva)\b/i,
    subject: 'redacao',
    label: 'Redação',
  },
  {
    pattern: /\b(?:simulado|prova)\b/i,
    subject: 'simulado',
    label: 'Simulado / Prova',
  },
  {
    pattern: /\b(?:folga|descanso|sexta-feira\s+santa|natal|ano\s+novo|feriado)\b/i,
    subject: 'folga',
    label: 'Folga / Descanso',
  },
];

const EXTRA_SUBJECT_RULES: { pattern: RegExp; label: string }[] = [
  { pattern: /\b(?:matem[áa]tica(?:\s+e\s+racioc[íi]nio\s+l[óo]gico)?|c[áa]lculo|[áa]lgebra|geometria)\b/i, label: 'Matemática' },
  { pattern: /\b(?:hist[óo]ria(?:\s+geral|\s+do\s+brasil)?)\b/i, label: 'História' },
  { pattern: /\b(?:racioc[íi]nio\s+l[óo]gico|rlm)\b/i, label: 'Raciocínio Lógico' },
  { pattern: /\b(?:direito\s+constitucional)\b/i, label: 'Direito Constitucional' },
  { pattern: /\b(?:direito\s+administrativo)\b/i, label: 'Direito Administrativo' },
  { pattern: /\b(?:direito\s+penal)\b/i, label: 'Direito Penal' },
  { pattern: /\b(?:conhecimentos\s+pedag[óo]gicos|pedagogia|did[áa]tica|ldb|bncc)\b/i, label: 'Conhecimentos Pedagógicos' },
  { pattern: /\b(?:f[íi]sica)\b/i, label: 'Física' },
  { pattern: /\b(?:qu[íi]mica)\b/i, label: 'Química' },
  { pattern: /\b(?:biologia)\b/i, label: 'Biologia' },
  { pattern: /\b(?:geografia)\b/i, label: 'Geografia' },
  { pattern: /\b(?:ingl[êe]s)\b/i, label: 'Inglês' },
  { pattern: /\b(?:legisla[çc][ãa]o)\b/i, label: 'Legislação' },
];

function detectDateFromLine(
  line: string,
  baseMonday: string,
  currentWeekIndex: number,
  lastDate: string
): { date: string | null; weekIndex: number } {
  const isoMatch = line.match(/\b(20\d{2})-(\d{2})-(\d{2})\b/);
  if (isoMatch) {
    return { date: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`, weekIndex: currentWeekIndex };
  }

  const fullBrMatch = line.match(/\b(\d{1,2})[\/\-](\d{1,2})[\/\-](20\d{2})\b/);
  if (fullBrMatch) {
    const d = fullBrMatch[1].padStart(2, '0');
    const m = fullBrMatch[2].padStart(2, '0');
    const y = fullBrMatch[3];
    return { date: `${y}-${m}-${d}`, weekIndex: currentWeekIndex };
  }

  const shortBrMatch = line.match(/\b(\d{1,2})\/(\d{1,2})\b/);
  if (shortBrMatch) {
    const day = Number(shortBrMatch[1]);
    const month = Number(shortBrMatch[2]);
    if (day >= 1 && day <= 31 && month >= 1 && month <= 12) {
      const refYear = Number(lastDate.slice(0, 4)) || new Date().getFullYear();
      const refMonth = Number(lastDate.slice(5, 7)) || 1;
      const year = month < refMonth - 6 ? refYear + 1 : refYear;
      return {
        date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
        weekIndex: currentWeekIndex,
      };
    }
  }

  const dayWeekdayMatch = line.match(
    /^\s*(\d{1,2})\s*[-–—]\s*(?:segunda|ter[çc]a|quarta|quinta|sexta|s[áa]bado|domingo)/i
  );
  if (dayWeekdayMatch) {
    const day = Number(dayWeekdayMatch[1]);
    const prevDay = Number(lastDate.slice(8, 10)) || 1;
    let year = Number(lastDate.slice(0, 4)) || new Date().getFullYear();
    let month = Number(lastDate.slice(5, 7)) || 1;
    if (prevDay > 15 && day < prevDay - 14) {
      month += 1;
      if (month > 12) {
        month = 1;
        year += 1;
      }
    }
    return {
      date: `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`,
      weekIndex: currentWeekIndex,
    };
  }

  let nextWeekIdx = currentWeekIndex;
  const weekMatch = line.match(/\bsemana\s*0?(\d{1,2})\b/i);
  if (weekMatch) {
    nextWeekIdx = Math.max(0, Number(weekMatch[1]) - 1);
  }

  for (const wp of WEEKDAY_PATTERNS) {
    if (wp.regex.test(line) || wp.shortRegex.test(line.trim())) {
      const monday = addDaysIso(baseMonday, nextWeekIdx * 7);
      const candidate = addDaysIso(monday, wp.offset);
      const prevOffset = getDayIndexMonFirst(lastDate);
      if (!weekMatch && wp.offset < prevOffset) {
        nextWeekIdx += 1;
        const nextMon = addDaysIso(baseMonday, nextWeekIdx * 7);
        return { date: addDaysIso(nextMon, wp.offset), weekIndex: nextWeekIdx };
      }
      return { date: candidate, weekIndex: nextWeekIdx };
    }
  }

  const dayNumMatch = line.match(/^\s*dia\s*0?(\d{1,3})\b/i);
  if (dayNumMatch) {
    const offset = Math.max(0, Number(dayNumMatch[1]) - 1);
    return {
      date: addDaysIso(baseMonday, offset),
      weekIndex: Math.floor(offset / 7),
    };
  }

  return { date: null, weekIndex: nextWeekIdx };
}

function stripKnownTokens(
  text: string,
  inferredSpecificSubject: string | null
): {
  subject: SubjectKey | null;
  subjectLabel: string | null;
  kind: TaskKind | null;
  kindLabel: string | null;
  remainder: string;
} {
  let working = text.trim();
  let detectedSubject: SubjectKey | null = null;
  let detectedSubjectLabel: string | null = null;
  let detectedKind: TaskKind | null = null;
  let detectedKindLabel: string | null = null;

  for (const rule of SUBJECT_RULES) {
    if (rule.pattern.test(working)) {
      detectedSubject = rule.subject;
      detectedSubjectLabel =
        rule.subject === 'especificos' && inferredSpecificSubject
          ? inferredSpecificSubject
          : rule.label;
      if (rule.subject !== 'simulado' && rule.subject !== 'redacao' && rule.subject !== 'folga') {
        working = working.replace(rule.pattern, ' ').trim();
      }
      break;
    }
  }

  if (!detectedSubject) {
    for (const extra of EXTRA_SUBJECT_RULES) {
      if (extra.pattern.test(working)) {
        const isInferredSpecific =
          inferredSpecificSubject &&
          stripAccents(extra.label) === stripAccents(inferredSpecificSubject);
        detectedSubject = isInferredSpecific ? 'especificos' : 'personalizada';
        detectedSubjectLabel = extra.label;
        working = working.replace(extra.pattern, ' ').trim();
        break;
      }
    }
  }

  const kindMatchers: { regex: RegExp; kind: TaskKind; label: string; strip: boolean }[] = [
    { regex: /\[?\s*t[óo]pico\s+novo\s*\]?/i, kind: 'novo', label: 'Tópico novo', strip: true },
    { regex: /\[?\s*(?:rev\.?|revis[ãa]o)\s*24\s*h\s*\]?/i, kind: 'rev_24h', label: 'Revisão 24h', strip: true },
    { regex: /\[?\s*(?:rev\.?|revis[ãa]o)\s*7\s*(?:d|dias?)\s*\]?/i, kind: 'rev_7d', label: 'Revisão 7d', strip: true },
    { regex: /\[?\s*(?:rev\.?|revis[ãa]o)\s*15\s*(?:d|dias?)\s*\]?/i, kind: 'rev_15d', label: 'Revisão 15d', strip: true },
    { regex: /\[?\s*(?:rev\.?|revis[ãa]o)\s*30\s*(?:d|dias?)\s*\]?/i, kind: 'rev_30d', label: 'Revisão 30d', strip: true },
    { regex: /\[?\s*(?:rev\.?|revis[ãa]o)\s*60\s*(?:d|dias?)\s*\]?/i, kind: 'rev_60d', label: 'Revisão 60d', strip: true },
    { regex: /\[?\s*pr[áa]tica\s*\]?/i, kind: 'pratica', label: 'Prática', strip: true },
    { regex: /\[?\s*(?:simulado|prova)\s*\]?/i, kind: 'prova', label: 'Prova', strip: false },
    { regex: /\[?\s*folga\s*\]?/i, kind: 'folga', label: 'Folga', strip: true },
  ];

  for (const km of kindMatchers) {
    if (km.regex.test(working)) {
      detectedKind = km.kind;
      detectedKindLabel = km.label;
      if (km.strip) {
        working = working.replace(km.regex, ' ').trim();
      }
      break;
    }
  }

  working = working
    .replace(/^[\s\-–—:|•·\[\]()]+|[\s\-–—:|•·\[\]]+$/g, '')
    .replace(/\s+/g, ' ')
    .trim();

  return {
    subject: detectedSubject,
    subjectLabel: detectedSubjectLabel,
    kind: detectedKind,
    kindLabel: detectedKindLabel,
    remainder: working,
  };
}

export async function parsePdfLocally(
  file: File,
  defaultStartDate: string
): Promise<PdfImportResult> {
  const buffer = await file.arrayBuffer();
  const pagesItems = await extractPagesPositionedItems(buffer);

  if (pagesItems.every((p) => p.length === 0)) {
    throw new Error(
      'Este PDF parece ser uma imagem/escaneamento sem texto selecionável. Conecte-se à internet para usar a leitura inteligente ou use um PDF com texto.'
    );
  }

  // 1. Prefer the SEDUC-MA 3-column chronological table parser when header matches
  const seducTableResult = parseSeducTablePages(pagesItems, defaultStartDate, file.name);
  if (seducTableResult && seducTableResult.cards.length >= 3) {
    return seducTableResult;
  }

  // 2. Fallback: 7-column weekly grid or sequential text parser
  const lines = extractPdfLinesFromPages(pagesItems);
  const baseTitle = file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim();
  const headerHint = `${baseTitle} ${lines.slice(0, 6).join(' ')}`;
  const inferredSpecificSubject = inferSpecificSubjectFromTitle(headerHint);

  const baseMonday = getMondayOfWeek(defaultStartDate);
  let activeDate = defaultStartDate;
  let currentWeekIdx = 0;

  const extracted: RawExtractedTask[] = [];
  let currentCard: RawExtractedTask | null = null;

  const flushCurrentCard = () => {
    if (!currentCard) return;
    if (
      currentCard.title ||
      currentCard.materialPdf ||
      currentCard.materialVideo ||
      currentCard.kind === 'prova' ||
      currentCard.kind === 'folga'
    ) {
      if (!currentCard.title) {
        currentCard.title =
          currentCard.kind === 'folga'
            ? 'Descanso programado'
            : currentCard.kind === 'prova'
              ? 'Simulado'
              : currentCard.subjectLabel;
      }
      extracted.push(currentCard);
    }
    currentCard = null;
  };

  const ignoredLineRegex =
    /^(?:p[áa]gina\s+\d+(?:\s*(?:de|\/)\s*\d+)?|page\s+\d+\s+of\s+\d+|cronograma(?:\s+de\s+estudos)?.*|per[íi]odo\s*:.*|hor[áa]rio|data\s+disciplina|observa[çc][õo]es|seduc[\s\-]?ma|\d+\s*\/\s*\d+\s*tarefas?)$/i;

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+/g, ' ').trim();
    if (!line || line.length < 2 || ignoredLineRegex.test(line)) continue;

    const banner = parseMonthYearBanner(line);
    if (banner) {
      activeDate = `${banner.year}-${String(banner.month).padStart(2, '0')}-01`;
      continue;
    }

    if (/^material\s*:\s*$/i.test(line)) {
      continue;
    }

    const pdfLineMatch = line.match(/^(?:material\s*:\s*)?pdf\s*[:\-]\s*(.+)$/i);
    if (pdfLineMatch && currentCard) {
      const mats = parseMaterialReferences(line.replace(/^material\s*:\s*/i, ''), undefined);
      if (mats.materialPdf) {
        currentCard.materialPdf = currentCard.materialPdf
          ? `${currentCard.materialPdf}\n${mats.materialPdf}`
          : mats.materialPdf;
        currentCard.hasPdf = true;
      }
      if (mats.materialVideo) {
        currentCard.materialVideo = currentCard.materialVideo
          ? `${currentCard.materialVideo}\n${mats.materialVideo}`
          : mats.materialVideo;
        currentCard.hasVideo = true;
      }
      continue;
    }

    const videoLineMatch = line.match(/^(?:material\s*:\s*)?v[íi]deo(?:aula)?\s*[:\-]\s*(.+)$/i);
    if (videoLineMatch && currentCard) {
      const mats = parseMaterialReferences(undefined, line.replace(/^material\s*:\s*/i, ''));
      if (mats.materialPdf) {
        currentCard.materialPdf = currentCard.materialPdf
          ? `${currentCard.materialPdf}\n${mats.materialPdf}`
          : mats.materialPdf;
        currentCard.hasPdf = true;
      }
      if (mats.materialVideo) {
        currentCard.materialVideo = currentCard.materialVideo
          ? `${currentCard.materialVideo}\n${mats.materialVideo}`
          : mats.materialVideo;
        currentCard.hasVideo = true;
      }
      continue;
    }

    const dateRes = detectDateFromLine(line, baseMonday, currentWeekIdx, activeDate);
    currentWeekIdx = dateRes.weekIndex;
    if (dateRes.date && dateRes.date !== activeDate) {
      flushCurrentCard();
      activeDate = dateRes.date;
    } else if (dateRes.date) {
      activeDate = dateRes.date;
    }

    const withoutDate = line
      .replace(/\b20\d{2}-\d{2}-\d{2}\b/g, '')
      .replace(/\b\d{1,2}[\/\-]\d{1,2}(?:[\/\-]20\d{2})?\b/g, '')
      .replace(
        /\b\d{1,2}\s*[-–—]\s*(?:segunda|ter[çc]a|quarta|quinta|sexta)(?:-feira)?\b|\bs[áa]bado\b|\bdomingo\b/gi,
        ''
      )
      .replace(
        /\b(?:segunda|ter[çc]a|quarta|quinta|sexta)(?:-feira)?\b|\bs[áa]bado\b|\bdomingo\b/gi,
        ''
      )
      .replace(/\b(?:seg|ter|qua|qui|sex|s[áa]b|dom)\.?\b/gi, '')
      .replace(/\bsemana\s*0?\d{1,2}\b/gi, '')
      .replace(/^[\s\-–—:|•·()]+|[\s\-–—:|•·()]+$/g, '')
      .trim();

    if (!withoutDate || withoutDate.length < 2) {
      continue;
    }

    if (/^(?:\d+\s*\/\s*\d+|hoje)$/i.test(withoutDate)) {
      continue;
    }

    const parsedTokens = stripKnownTokens(withoutDate, inferredSpecificSubject);
    const startsNewCard = Boolean(parsedTokens.subject || parsedTokens.kind);

    if (startsNewCard) {
      flushCurrentCard();

      const subject: SubjectKey = parsedTokens.subject || 'personalizada';
      const subjectLabel =
        parsedTokens.subjectLabel ||
        (subject !== 'personalizada' ? SUBJECT_META[subject].label : 'Estudo');
      const kind: TaskKind =
        parsedTokens.kind ||
        (subject === 'simulado'
          ? 'prova'
          : subject === 'folga'
            ? 'folga'
            : subject === 'redacao'
              ? 'pratica'
              : 'novo');
      const kindLabel =
        parsedTokens.kindLabel ||
        (kind === 'novo'
          ? 'Tópico novo'
          : kind === 'prova'
            ? 'Prova'
            : kind === 'folga'
              ? 'Folga'
              : kind === 'pratica'
                ? 'Prática'
                : 'Tarefa');

      const isSimuladoOrFolga =
        subject === 'simulado' || subject === 'folga' || kind === 'prova' || kind === 'folga';

      currentCard = {
        date: activeDate,
        subject,
        subjectLabel,
        kind,
        kindLabel,
        title: parsedTokens.remainder,
        hasVideo: !isSimuladoOrFolga && kind === 'novo',
        hasPdf: !isSimuladoOrFolga && (kind === 'novo' || kind === 'pratica'),
        hasQuestions: !isSimuladoOrFolga,
        estimatedMinutes: 0,
      };
      continue;
    }

    if (currentCard && !currentCard.title) {
      currentCard.title = withoutDate;
      continue;
    }

    const splitMatch = withoutDate.match(/^([^:–\-]{3,36})\s*[:\-–]\s*(.+)$/);
    if (splitMatch && !/^(aula|cap[íi]tulo|tema|dia|m[óo]dulo)$/i.test(splitMatch[1].trim())) {
      flushCurrentCard();
      const left = splitMatch[1].trim();
      const right = splitMatch[2].trim();
      const { subject, subjectLabel } = normalizeSubject('', left);
      const { kind, kindLabel } = normalizeKind('', '', right);
      const isSimuladoOrFolga =
        subject === 'simulado' || subject === 'folga' || kind === 'prova' || kind === 'folga';

      currentCard = {
        date: activeDate,
        subject,
        subjectLabel: subject === 'personalizada' ? left : subjectLabel,
        kind,
        kindLabel,
        title: right,
        hasVideo: !isSimuladoOrFolga && kind === 'novo',
        hasPdf: !isSimuladoOrFolga && kind === 'novo',
        hasQuestions: !isSimuladoOrFolga,
        estimatedMinutes: 0,
      };
    } else if (currentCard) {
      currentCard.title = `${currentCard.title} ${withoutDate}`.trim();
    } else {
      const { kind, kindLabel } = normalizeKind('', '', withoutDate);
      currentCard = {
        date: activeDate,
        subject: inferredSpecificSubject ? 'especificos' : 'personalizada',
        subjectLabel: inferredSpecificSubject || 'Estudo',
        kind,
        kindLabel,
        title: withoutDate,
        hasVideo: kind === 'novo',
        hasPdf: kind === 'novo',
        hasQuestions: kind !== 'folga' && kind !== 'prova',
        estimatedMinutes: 0,
      };
    }
  }

  flushCurrentCard();

  if (extracted.length === 0) {
    throw new Error(
      'Não foi possível identificar tarefas automaticamente neste PDF. Verifique se o PDF contém texto com matérias ou datas.'
    );
  }

  return {
    suggestedTitle: baseTitle || 'Cronograma Importado',
    cards: buildStudyCardsFromExtracted(extracted, 'pdf-local'),
    extractionMethod: 'local',
  };
}

export async function parsePdfScheduleFile(
  file: File,
  defaultStartDate: string,
  options?: { forceLocal?: boolean; preferAi?: boolean }
): Promise<PdfImportResult> {
  if (options?.forceLocal) {
    return parsePdfLocally(file, defaultStartDate);
  }

  let localAttempt: PdfImportResult | null = null;
  let localError: unknown = null;

  if (!options?.preferAi) {
    try {
      localAttempt = await parsePdfLocally(file, defaultStartDate);
      if (localAttempt.cards.length >= 3) {
        return localAttempt;
      }
    } catch (err) {
      localError = err;
    }
  }

  const isOffline = typeof navigator !== 'undefined' && navigator.onLine === false;
  if (isOffline) {
    if (localAttempt && localAttempt.cards.length > 0) {
      return localAttempt;
    }
    if (options?.preferAi) {
      return await parsePdfLocally(file, defaultStartDate);
    }
    if (localError instanceof Error) {
      throw localError;
    }
    throw new Error(
      'Você está offline e não foi possível identificar tarefas estruturadas neste PDF.'
    );
  }

  const buffer = await file.arrayBuffer();
  const pdfBase64 = arrayBufferToBase64(buffer);

  try {
    const response = await fetch('/api/parse-pdf', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        pdfBase64,
        fileName: file.name,
        defaultStartDate,
      }),
    });

    if (response.status === 404) {
      if (localAttempt && localAttempt.cards.length > 0) return localAttempt;
      return await parsePdfLocally(file, defaultStartDate);
    }

    const data = (await response.json().catch(() => ({}))) as {
      error?: string;
      code?: string;
      suggestedTitle?: string;
      tasks?: RawExtractedTask[];
    };

    if (!response.ok) {
      if (
        (response.status === 503 || response.status === 429 || response.status === 500 || data.code === 'NO_API_KEY') &&
        localAttempt &&
        localAttempt.cards.length > 0
      ) {
        return localAttempt;
      }
      throw new Error(data.error || `Erro ao processar PDF (HTTP ${response.status}).`);
    }

    const rawTasks = Array.isArray(data.tasks) ? data.tasks : [];
    if (rawTasks.length === 0) {
      if (localAttempt && localAttempt.cards.length > 0) return localAttempt;
      throw new Error('Nenhuma atividade foi extraída do PDF.');
    }

    return {
      suggestedTitle:
        data.suggestedTitle?.trim() ||
        file.name.replace(/\.pdf$/i, '').replace(/[_-]+/g, ' ').trim() ||
        'Cronograma Importado',
      cards: buildStudyCardsFromExtracted(rawTasks, 'pdf-ai'),
      extractionMethod: 'ai',
    };
  } catch (err) {
    if (localAttempt && localAttempt.cards.length > 0) {
      return localAttempt;
    }
    if (err instanceof TypeError) {
      if (localError) throw localError;
      return await parsePdfLocally(file, defaultStartDate);
    }
    throw err;
  }
}
