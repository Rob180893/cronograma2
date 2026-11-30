export interface FormattedMaterials {
  pdfLines: string[];
  videoLines: string[];
  materialPdf?: string;
  materialVideo?: string;
}

const NO_MATERIAL_REGEX =
  /^(?:sem\s+(?:pdf|v[íi]deo(?:aula)?)\s+relacionad[oa]|nenhum(?:a)?|n[ãa]o\s+h[áa]|[-–—]+)$/i;

const PREPOSITION_BEFORE_LABEL_REGEX = /\b(?:em|de|do|da|dos|das|no|na|nos|nas|com|para|por)\s+$/i;

function splitOutsideParens(input: string): string[] {
  const parts: string[] = [];
  let current = '';
  let depth = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (ch === '(') {
      depth += 1;
      current += ch;
    } else if (ch === ')') {
      depth = Math.max(0, depth - 1);
      current += ch;
    } else if (ch === '\n' || ((ch === ';' || ch === '|') && depth === 0)) {
      if (current.trim()) parts.push(current.trim());
      current = '';
    } else {
      current += ch;
    }
  }
  if (current.trim()) parts.push(current.trim());
  return parts;
}

function splitEmbeddedMaterialLabels(chunk: string): string[] {
  const regex = /\b(pdf|v[íi]deoaula|v[íi]deo)\s*[:\-]/gi;
  const splitIndices: number[] = [];
  let match: RegExpExecArray | null;

  while ((match = regex.exec(chunk)) !== null) {
    const idx = match.index;
    if (idx === 0) continue;
    const before = chunk.slice(0, idx);
    if (PREPOSITION_BEFORE_LABEL_REGEX.test(before)) continue;
    splitIndices.push(idx);
  }

  if (splitIndices.length === 0) return [chunk];

  const out: string[] = [];
  let prev = 0;
  for (const idx of splitIndices) {
    const part = chunk.slice(prev, idx).trim();
    if (part) out.push(part);
    prev = idx;
  }
  const tail = chunk.slice(prev).trim();
  if (tail) out.push(tail);
  return out;
}

function addUnique(list: string[], value: string) {
  const clean = value.replace(/^[\s;|\-–—]+/, '').replace(/\s+/g, ' ').trim();
  if (!clean || NO_MATERIAL_REGEX.test(clean)) return;
  if (!list.some((existing) => existing.toLowerCase() === clean.toLowerCase())) {
    list.push(clean);
  }
}

/**
 * Splits and normalizes raw PDF and Video reference strings (whether from a fresh PDF import,
 * AI output, or legacy semicolon-merged cards) into clean per-item lines.
 */
export function parseMaterialReferences(
  rawPdf?: string,
  rawVideo?: string
): FormattedMaterials {
  const pdfLines: string[] = [];
  const videoLines: string[] = [];

  const processRaw = (raw: string | undefined, defaultType: 'pdf' | 'video') => {
    if (!raw || !raw.trim()) return;
    const chunks = splitOutsideParens(raw);
    for (const chunk of chunks) {
      const subPieces = splitEmbeddedMaterialLabels(chunk);
      for (const piece of subPieces) {
        const pdfMatch = piece.match(/^pdf\s*[:\-]\s*(.+)$/i);
        if (pdfMatch) {
          addUnique(pdfLines, pdfMatch[1]);
          continue;
        }
        const vidMatch = piece.match(/^v[íi]deo(?:aula)?\s*[:\-]\s*(.+)$/i);
        if (vidMatch) {
          addUnique(videoLines, vidMatch[1]);
          continue;
        }
        // Handle bare "PDF:" or "Vídeo:" with no content
        if (/^(?:pdf|v[íi]deo(?:aula)?)\s*[:\-]?$/i.test(piece)) {
          continue;
        }
        if (defaultType === 'pdf') {
          addUnique(pdfLines, piece);
        } else {
          addUnique(videoLines, piece);
        }
      }
    }
  };

  processRaw(rawPdf, 'pdf');
  processRaw(rawVideo, 'video');

  return {
    pdfLines,
    videoLines,
    materialPdf: pdfLines.length > 0 ? pdfLines.join('\n') : undefined,
    materialVideo: videoLines.length > 0 ? videoLines.join('\n') : undefined,
  };
}
