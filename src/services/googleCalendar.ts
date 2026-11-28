import { CalendarEventItem, StudyCard } from '../types/schedule';

const CALENDAR_BASE = 'https://www.googleapis.com/calendar/v3/calendars/primary/events';

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

function buildLocalDateTimeIso(dateStr: string, totalMinutesFromMidnight: number): string {
  const hrs = Math.floor(totalMinutesFromMidnight / 60) % 24;
  const mins = totalMinutesFromMidnight % 60;
  // Use browser timezone offset
  const sampleDate = new Date(`${dateStr}T${pad2(hrs)}:${pad2(mins)}:00`);
  const tzOffsetMins = -sampleDate.getTimezoneOffset();
  const sign = tzOffsetMins >= 0 ? '+' : '-';
  const absOffset = Math.abs(tzOffsetMins);
  const offH = pad2(Math.floor(absOffset / 60));
  const offM = pad2(absOffset % 60);
  return `${dateStr}T${pad2(hrs)}:${pad2(mins)}:00${sign}${offH}:${offM}`;
}

export async function fetchWeekCalendarEvents(
  accessToken: string,
  mondayIso: string,
  sundayIso: string
): Promise<CalendarEventItem[]> {
  const timeMin = new Date(`${mondayIso}T00:00:00`).toISOString();
  const timeMax = new Date(`${sundayIso}T23:59:59`).toISOString();

  const url = new URL(CALENDAR_BASE);
  url.searchParams.set('timeMin', timeMin);
  url.searchParams.set('timeMax', timeMax);
  url.searchParams.set('singleEvents', 'true');
  url.searchParams.set('orderBy', 'startTime');
  url.searchParams.set('maxResults', '250');

  const res = await fetch(url.toString(), {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Erro ao carregar eventos (${res.status}): ${errText}`);
  }

  const data = await res.json();
  return (data.items || []) as CalendarEventItem[];
}

export async function upsertStudyCardToCalendar(
  accessToken: string,
  card: StudyCard,
  startMinutesOfDay: number,
  durationMinutes: number
): Promise<CalendarEventItem> {
  const startIso = buildLocalDateTimeIso(card.date, startMinutesOfDay);
  const endIso = buildLocalDateTimeIso(card.date, startMinutesOfDay + Math.max(15, durationMinutes));

  const descLines = [
    `Disciplina: ${card.subjectLabel}`,
    `Tipo: ${card.kindLabel}`,
    card.materialPdf ? `PDF: ${card.materialPdf}` : null,
    card.materialVideo ? `Vídeo: ${card.materialVideo}` : null,
    card.notes ? `Observações: ${card.notes}` : null,
    `Status: ${card.completed ? 'Concluído' : 'Pendente'}`,
  ].filter(Boolean);

  const payload = {
    summary: `[SEDUC-MA] ${card.subjectLabel} — ${card.title || card.kindLabel}`,
    description: descLines.join('\n'),
    start: { dateTime: startIso },
    end: { dateTime: endIso },
    reminders: {
      useDefault: false,
      overrides: [{ method: 'popup', minutes: 15 }],
    },
    extendedProperties: {
      private: {
        seducPlannerCardId: card.id,
      },
    },
  };

  if (card.googleEventId) {
    const patchRes = await fetch(`${CALENDAR_BASE}/${encodeURIComponent(card.googleEventId)}`, {
      method: 'PATCH',
      headers: {
        Authorization: `Bearer ${accessToken}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(payload),
    });

    if (patchRes.ok) {
      return (await patchRes.json()) as CalendarEventItem;
    }
    if (patchRes.status !== 404 && patchRes.status !== 410) {
      const errText = await patchRes.text();
      throw new Error(`Erro ao atualizar evento (${patchRes.status}): ${errText}`);
    }
  }

  const createRes = await fetch(CALENDAR_BASE, {
    method: 'POST',
    headers: {
      Authorization: `Bearer ${accessToken}`,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(payload),
  });

  if (!createRes.ok) {
    const errText = await createRes.text();
    throw new Error(`Erro ao criar evento (${createRes.status}): ${errText}`);
  }

  return (await createRes.json()) as CalendarEventItem;
}

export async function deleteCalendarEvent(
  accessToken: string,
  eventId: string
): Promise<void> {
  const res = await fetch(`${CALENDAR_BASE}/${encodeURIComponent(eventId)}`, {
    method: 'DELETE',
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  if (!res.ok && res.status !== 404 && res.status !== 410) {
    const errText = await res.text();
    throw new Error(`Erro ao remover evento (${res.status}): ${errText}`);
  }
}
