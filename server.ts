import 'dotenv/config';
import express from 'express';
import { createServer as createHttpServer } from 'http';
import path from 'path';
import { fileURLToPath } from 'url';
import { GoogleGenAI, Type } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VALID_SUBJECTS = [
  'geo_hist_ma',
  'informatica',
  'portugues',
  'especificos',
  'redacao',
  'simulado',
  'folga',
  'personalizada',
] as const;

const VALID_KINDS = [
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
] as const;

interface ParsedPdfTask {
  date: string;
  subject: string;
  subjectLabel: string;
  kind: string;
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

interface ParsedPdfResponse {
  suggestedTitle: string;
  tasks: ParsedPdfTask[];
}

function getAiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey || apiKey === 'MY_GEMINI_API_KEY') {
    return null;
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

function extractReadableApiError(err: unknown): { status: number; message: string } {
  const raw = err instanceof Error ? err.message : String(err || 'Erro ao processar PDF.');
  let status = 500;
  let parsedMessage = raw;

  try {
    const jsonStart = raw.indexOf('{');
    if (jsonStart >= 0) {
      const parsed = JSON.parse(raw.slice(jsonStart)) as {
        error?: { code?: number; message?: string; status?: string };
      };
      if (parsed?.error?.code) {
        status = parsed.error.code;
      }
      if (parsed?.error?.message) {
        parsedMessage = parsed.error.message;
      }
    }
  } catch {
    // keep raw string
  }

  if (status === 503 || /high demand|unavailable/i.test(parsedMessage)) {
    return {
      status: 503,
      message: 'O serviço de IA está com alta demanda no momento. Use a leitura local ou tente novamente em instantes.',
    };
  }
  if (status === 429 || /resource_exhausted|quota/i.test(parsedMessage)) {
    return {
      status: 429,
      message: 'Limite temporário de requisições atingido. Tente novamente em alguns segundos.',
    };
  }
  if (status === 403 || status === 401 || /api_key_invalid|permission_denied/i.test(parsedMessage)) {
    return {
      status: 403,
      message: 'Chave de API inválida ou sem permissão em Settings > Secrets.',
    };
  }

  return { status, message: parsedMessage };
}

async function generatePdfExtractionWithRetry(
  ai: GoogleGenAI,
  cleanBase64: string,
  prompt: string
) {
  const modelsToTry = ['gemini-4-hydrogen', 'gemini-4-hydrogen', 'gemini-3.1-flash-lite'];
  let lastError: unknown = null;

  for (let attempt = 0; attempt < modelsToTry.length; attempt++) {
    const model = modelsToTry[attempt];
    try {
      return await ai.models.generateContent({
        model,
        contents: {
          parts: [
            {
              inlineData: {
                mimeType: 'application/pdf',
                data: cleanBase64,
              },
            },
            { text: prompt },
          ],
        },
        config: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: Type.OBJECT,
            properties: {
              suggestedTitle: {
                type: Type.STRING,
                description: 'Título sugerido para o cronograma extraído do PDF.',
              },
              tasks: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    date: { type: Type.STRING },
                    subject: { type: Type.STRING },
                    subjectLabel: { type: Type.STRING },
                    kind: { type: Type.STRING },
                    kindLabel: { type: Type.STRING },
                    title: { type: Type.STRING },
                    materialPdf: { type: Type.STRING },
                    materialVideo: { type: Type.STRING },
                    notes: { type: Type.STRING },
                    hasVideo: { type: Type.BOOLEAN },
                    hasPdf: { type: Type.BOOLEAN },
                    hasQuestions: { type: Type.BOOLEAN },
                    estimatedMinutes: { type: Type.NUMBER },
                  },
                  required: ['date', 'subject', 'subjectLabel', 'kind', 'kindLabel', 'title'],
                },
              },
            },
            required: ['suggestedTitle', 'tasks'],
          },
        },
      });
    } catch (err) {
      lastError = err;
      const { status } = extractReadableApiError(err);
      const isTransient = status === 503 || status === 429 || status === 500;
      if (!isTransient || attempt === modelsToTry.length - 1) {
        throw err;
      }
      await sleep(700 * (attempt + 1));
    }
  }

  throw lastError;
}

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT) || 3000;

  app.use(express.json({ limit: '25mb' }));

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true });
  });

  app.post('/api/parse-pdf', async (req, res) => {
    try {
      const body = req.body as {
        pdfBase64?: unknown;
        fileName?: unknown;
        defaultStartDate?: unknown;
      };

      if (typeof body?.pdfBase64 !== 'string' || !body.pdfBase64.trim()) {
        res.status(400).json({ error: 'Arquivo PDF inválido ou vazio.' });
        return;
      }

      const cleanBase64 = body.pdfBase64.replace(/^data:application\/pdf;base64,/, '').trim();
      const approxBytes = Math.floor((cleanBase64.length * 3) / 4);
      if (approxBytes > 18 * 1024 * 1024) {
        res.status(400).json({ error: 'O PDF excede o limite de 18 MB.' });
        return;
      }

      const ai = getAiClient();
      if (!ai) {
        res.status(503).json({
          error:
            'GEMINI_API_KEY não configurada no servidor. Configure a chave em Settings > Secrets ou use a leitura local do PDF.',
          code: 'NO_API_KEY',
        });
        return;
      }

      const fileName =
        typeof body.fileName === 'string' && body.fileName.trim()
          ? body.fileName.trim()
          : 'cronograma.pdf';

      const defaultStartDate =
        typeof body.defaultStartDate === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(body.defaultStartDate)
          ? body.defaultStartDate
          : new Date().toISOString().slice(0, 10);

      const prompt = [
        'Analise este arquivo PDF de cronograma de estudos e extraia todas as atividades/tarefas organizadas por data.',
        `Nome do arquivo: "${fileName}".`,
        `Data de referência inicial (segunda-feira base caso o PDF informe apenas dias da semana sem data do calendário): ${defaultStartDate}.`,
        'Modelo de referência esperado (SEDUC-MA / cronograma semanal de estudos):',
        '- Os cartões possuem: Data (ex: 26/11/2026), Disciplina (ex: Geografia e História do Maranhão, Noções de Informática, Língua Portuguesa, Conhecimentos Específicos / História / Matemática, Redação, Simulado / Prova, Folga), Tipo (Tópico novo, Revisão 24h, Revisão 7d, Revisão 15d, Revisão 30d, Revisão 60d, Prática, Prova/Simulado, Folga), Título do assunto, e referências opcionais "PDF: ..." e "Vídeo: ...".',
        '- NÃO crie cartões separados para linhas de "PDF: ..." ou "Vídeo: ...": anexe essas referências nos campos materialPdf e materialVideo do respectivo cartão!',
        '- Se uma mesma célula/linha tiver mais de uma atividade (ex.: "Tópico novo: X" seguido de "Revisão 7d: Y"), cada atividade deve receber APENAS o seu próprio bloco "Material:" imediatamente abaixo dela — nunca misture materiais de tópicos/revisões diferentes no mesmo cartão!',
        'Regras de extração:',
        '1. suggestedTitle: título curto e claro para o cronograma (ex.: "História SEDUC-MA", "ENEM 2026").',
        '2. Para cada atividade encontrada no PDF, retorne um item em tasks com:',
        '   - date: formato exato YYYY-MM-DD.',
        '   - subject: geo_hist_ma, informatica, portugues, especificos (use também para disciplinas como "Específico História"), redacao, simulado, folga, ou "personalizada" para outras matérias.',
        '   - subjectLabel: copie o nome EXATO da disciplina conforme aparece no PDF (ex.: "Específico História", "Geografia e História do Maranhão", "Noções de Informática", "Matemática e Raciocínio Lógico").',
        '   - kind: novo, rev_24h, rev_7d, rev_15d, rev_30d, rev_60d, pratica, prova, folga, custom.',
        '   - kindLabel: rótulo curto em português ("Tópico novo", "Revisão 24h", "Revisão 7d", "Revisão 15d", "Revisão 30d", "Revisão 60d", "Prática", "Prova", "Folga").',
        '   - title: assunto/conteúdo principal do cartão.',
        '   - materialPdf: referência(s) de PDF daquela atividade (ignore "Sem PDF relacionado"). Se houver mais de um PDF, separe cada um com quebra de linha (\\n), sem repetir o prefixo "PDF:".',
        '   - materialVideo: referência(s) de vídeo daquela atividade (ignore "Sem vídeo relacionado"). Se houver mais de um vídeo, separe cada um com quebra de linha (\\n), sem repetir o prefixo "Vídeo:".',
        '   - notes: observações extras se houver.',
        '   - hasVideo: true apenas quando houver vídeo relacionado (não marque true se disser "Sem vídeo relacionado").',
        '   - hasPdf: true apenas quando houver PDF relacionado (não marque true se disser "Sem PDF relacionado").',
        '   - hasQuestions: true para aulas e revisões, false para simulado e folga.',
        '   - estimatedMinutes: 0 (a menos que haja duração explícita).',
        '3. Extraia todas as tarefas reais mantendo a ordem cronológica exata.',
      ].join('\n');

      const response = await generatePdfExtractionWithRetry(ai, cleanBase64, prompt);
      const rawText = (response?.text ?? '{}').trim();
      const parsed = JSON.parse(rawText) as Partial<ParsedPdfResponse>;
      const rawTasks = Array.isArray(parsed.tasks) ? parsed.tasks : [];

      const sanitizedTasks: ParsedPdfTask[] = rawTasks
        .filter((t) => t && typeof t === 'object')
        .map((t) => {
          const date = /^\d{4}-\d{2}-\d{2}$/.test(String(t.date || ''))
            ? String(t.date)
            : defaultStartDate;
          const subject = VALID_SUBJECTS.includes(t.subject as (typeof VALID_SUBJECTS)[number])
            ? String(t.subject)
            : 'personalizada';
          const kind = VALID_KINDS.includes(t.kind as (typeof VALID_KINDS)[number])
            ? String(t.kind)
            : 'custom';
          const rawPdf = t.materialPdf ? String(t.materialPdf).trim() : '';
          const rawVideo = t.materialVideo ? String(t.materialVideo).trim() : '';
          const cleanPdf = /sem pdf relacionado/i.test(rawPdf) ? '' : rawPdf;
          const cleanVideo = /sem v[íi]deo relacionado/i.test(rawVideo) ? '' : rawVideo;

          return {
            date,
            subject,
            subjectLabel: String(t.subjectLabel || 'Estudo').trim() || 'Estudo',
            kind,
            kindLabel: String(t.kindLabel || 'Tarefa').trim() || 'Tarefa',
            title: String(t.title || '').trim(),
            materialPdf: cleanPdf,
            materialVideo: cleanVideo,
            notes: t.notes ? String(t.notes).trim() : '',
            hasVideo: Boolean(t.hasVideo),
            hasPdf: Boolean(t.hasPdf),
            hasQuestions: Boolean(t.hasQuestions),
            estimatedMinutes:
              typeof t.estimatedMinutes === 'number' && Number.isFinite(t.estimatedMinutes)
                ? Math.max(0, Math.round(t.estimatedMinutes))
                : 0,
          };
        })
        .filter((t) => t.title || t.subjectLabel || t.materialPdf || t.materialVideo);

      if (sanitizedTasks.length === 0) {
        res.status(422).json({
          error:
            'Não foi possível identificar atividades de estudo estruturadas neste PDF.',
        });
        return;
      }

      res.json({
        suggestedTitle:
          typeof parsed.suggestedTitle === 'string' && parsed.suggestedTitle.trim()
            ? parsed.suggestedTitle.trim()
            : fileName.replace(/\.pdf$/i, ''),
        tasks: sanitizedTasks,
      });
    } catch (err) {
      console.error('Erro em /api/parse-pdf:', err);
      const { status, message } = extractReadableApiError(err);
      res.status(status).json({ error: message });
    }
  });

  const httpServer = createHttpServer(app);

  if (process.env.NODE_ENV !== 'production') {
    if (!process.env.DISABLE_HMR && (process.env.K_SERVICE || process.env.APPLET_ID)) {
      process.env.DISABLE_HMR = 'true';
    }
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  httpServer.listen(port, '0.0.0.0', () => {
    console.log(`Server listening on http://0.0.0.0:${port}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
