import React, { useState } from 'react';
import { Calendar, Plus } from 'lucide-react';
import { CalendarEventItem, StudyCard } from '../types/schedule';
import {
  DAY_NAMES_PT,
  DAY_NAMES_SHORT_PT,
  formatDateShort,
  getMonthNamePt,
} from '../utils/dateUtils';
import { StudyCardItem } from './StudyCardItem';

interface WeeklyTableProps {
  weekDates: string[];
  todayIso: string;
  cards: StudyCard[];
  calendarEvents: CalendarEventItem[];
  activeTimerCardId: string | null;
  onToggleComplete: (id: string) => void;
  onToggleVideo: (id: string) => void;
  onTogglePdf: (id: string) => void;
  onToggleQuestions: (id: string) => void;
  onMoveToDate: (id: string, targetDate: string) => void;
  onAddTaskForDate: (date: string) => void;
  onEditCard: (card: StudyCard) => void;
  onDeleteCard: (id: string) => void;
  onStartTimer: (card: StudyCard) => void;
}

export const WeeklyTable: React.FC<WeeklyTableProps> = ({
  weekDates,
  todayIso,
  cards,
  calendarEvents,
  activeTimerCardId,
  onToggleComplete,
  onToggleVideo,
  onTogglePdf,
  onToggleQuestions,
  onMoveToDate,
  onAddTaskForDate,
  onEditCard,
  onDeleteCard,
  onStartTimer,
}) => {
  const [draggedCardId, setDraggedCardId] = useState<string | null>(null);
  const [dragOverDate, setDragOverDate] = useState<string | null>(null);
  const [mobileSelectedDayIdx, setMobileSelectedDayIdx] = useState<number>(() => {
    const todayIdx = weekDates.indexOf(todayIso);
    return todayIdx >= 0 ? todayIdx : 0;
  });
  const [mobileShowAllDays, setMobileShowAllDays] = useState(false);

  const cardsByDate: Record<string, StudyCard[]> = {};
  weekDates.forEach((d) => {
    cardsByDate[d] = [];
  });
  cards.forEach((c) => {
    if (cardsByDate[c.date]) {
      cardsByDate[c.date].push(c);
    }
  });
  Object.keys(cardsByDate).forEach((d) => {
    cardsByDate[d].sort((a, b) => a.order - b.order);
  });

  const eventsByDate: Record<string, CalendarEventItem[]> = {};
  weekDates.forEach((d) => {
    eventsByDate[d] = [];
  });
  calendarEvents.forEach((ev) => {
    const startVal = ev.start?.dateTime || ev.start?.date || '';
    const dateKey = startVal.slice(0, 10);
    // Avoid duplicating events created by our planner if already linked to a card
    const isSyncedPlannerEvent = Boolean(ev.extendedProperties?.private?.seducPlannerCardId);
    if (eventsByDate[dateKey] && !isSyncedPlannerEvent) {
      eventsByDate[dateKey].push(ev);
    }
  });

  const handleDragStart = (e: React.DragEvent, cardId: string) => {
    setDraggedCardId(cardId);
    e.dataTransfer.setData('text/plain', cardId);
    e.dataTransfer.effectAllowed = 'move';
  };

  const handleDragEnd = () => {
    setDraggedCardId(null);
    setDragOverDate(null);
  };

  const handleDragOverDay = (e: React.DragEvent, date: string) => {
    e.preventDefault();
    e.dataTransfer.dropEffect = 'move';
    if (dragOverDate !== date) {
      setDragOverDate(date);
    }
  };

  const handleDropOnDay = (e: React.DragEvent, targetDate: string) => {
    e.preventDefault();
    const cardId = e.dataTransfer.getData('text/plain') || draggedCardId;
    if (cardId) {
      onMoveToDate(cardId, targetDate);
    }
    setDraggedCardId(null);
    setDragOverDate(null);
  };

  const weekSummaryTotal = weekDates.reduce((acc, d) => acc + cardsByDate[d].length, 0);
  const weekSummaryDone = weekDates.reduce(
    (acc, d) => acc + cardsByDate[d].filter((c) => c.completed).length,
    0
  );

  const renderDayColumn = (date: string, dayIdx: number, isMobile = false) => {
    const dayCards = cardsByDate[date] || [];
    const dayCalEvents = eventsByDate[date] || [];
    const doneCount = dayCards.filter((c) => c.completed).length;
    const isToday = date === todayIso;
    const isDropTarget = dragOverDate === date;

    return (
      <div
        key={date}
        onDragOver={(e) => handleDragOverDay(e, date)}
        onDragLeave={() => {
          if (dragOverDate === date) setDragOverDate(null);
        }}
        onDrop={(e) => handleDropOnDay(e, date)}
        className={`flex flex-col ${
          isMobile
            ? 'rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900'
            : 'min-h-[540px] border-r last:border-r-0 border-slate-200 dark:border-slate-800'
        } transition-colors ${
          isDropTarget
            ? 'bg-blue-50/70 ring-2 ring-inset ring-blue-500/60 dark:bg-blue-950/30'
            : ''
        }`}
      >
        {/* Column Header */}
        <div
          className={`flex items-center justify-between border-b border-slate-200 px-3 py-2.5 dark:border-slate-800 ${
            isToday
              ? 'bg-blue-50/70 dark:bg-blue-950/40'
              : 'bg-slate-50 dark:bg-slate-900/90'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-xs font-semibold truncate ${
                  isToday
                    ? 'text-blue-700 dark:text-blue-400'
                    : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {DAY_NAMES_PT[dayIdx]}
              </span>
              {isToday && (
                <span className="text-[11px] font-semibold text-blue-600 dark:text-blue-400">
                  · Hoje
                </span>
              )}
            </div>
            <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {formatDateShort(date)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {doneCount}/{dayCards.length}
            </span>
            <button
              type="button"
              onClick={() => onAddTaskForDate(date)}
              aria-label={`Adicionar tarefa em ${DAY_NAMES_PT[dayIdx]} ${formatDateShort(date)}`}
              title="Adicionar tarefa neste dia"
              className="flex h-7 w-7 items-center justify-center rounded-md border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Google Calendar External Events for this day */}
        {dayCalEvents.length > 0 && (
          <div className="border-b border-slate-200 bg-slate-50/60 p-2 space-y-1 dark:border-slate-800 dark:bg-slate-800/30">
            {dayCalEvents.map((ev) => {
              const timeStr = ev.start?.dateTime
                ? new Date(ev.start.dateTime).toLocaleTimeString('pt-BR', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })
                : 'Dia todo';
              return (
                <div
                  key={ev.id}
                  className="flex items-start gap-1.5 rounded-md border border-slate-200/80 bg-white px-2 py-1.5 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <Calendar className="mt-0.5 h-3 w-3 shrink-0 text-blue-600 dark:text-blue-400" />
                  <div className="min-w-0">
                    <span className="font-mono-tabular font-medium text-slate-500 dark:text-slate-400">
                      {timeStr}
                    </span>{' '}
                    <span className="font-medium break-words">{ev.summary}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Cards Stack */}
        <div className="flex flex-1 flex-col gap-2 p-2.5">
          {dayCards.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-lg border border-dashed border-slate-200 px-3 py-8 text-center dark:border-slate-800">
              <p className="text-xs text-slate-400 dark:text-slate-500">
                Nenhuma atividade agendada
              </p>
              <button
                type="button"
                onClick={() => onAddTaskForDate(date)}
                className="mt-2 inline-flex items-center gap-1 text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar tarefa</span>
              </button>
            </div>
          ) : (
            dayCards.map((card) => (
              <StudyCardItem
                key={card.id}
                card={card}
                weekDates={weekDates}
                isActiveTimerCard={activeTimerCardId === card.id}
                onToggleComplete={onToggleComplete}
                onToggleVideo={onToggleVideo}
                onTogglePdf={onTogglePdf}
                onToggleQuestions={onToggleQuestions}
                onMoveToDate={onMoveToDate}
                onEdit={onEditCard}
                onDelete={onDeleteCard}
                onStartTimer={onStartTimer}
                onDragStartCard={handleDragStart}
                onDragEndCard={handleDragEnd}
              />
            ))
          )}
        </div>

        {/* Column Footer Quick Add */}
        {dayCards.length > 0 && (
          <div className="border-t border-slate-100 p-2 dark:border-slate-800/70">
            <button
              type="button"
              onClick={() => onAddTaskForDate(date)}
              className="flex w-full items-center justify-center gap-1 rounded-md py-1.5 text-xs font-medium text-slate-500 hover:bg-slate-100 hover:text-slate-800 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-slate-200 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova tarefa</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="mx-auto max-w-[1440px] px-4 py-5 sm:px-6">
      {/* Week Header Context Bar */}
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <h1 className="font-display text-lg font-semibold text-slate-900 dark:text-white">
            {getMonthNamePt(weekDates[3] || weekDates[0])}
          </h1>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Arraste e solte os cartões entre Segunda e Domingo para reorganizar seus estudos.
          </p>
        </div>
        <div className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
          Progresso da semana:{' '}
          <span className="font-semibold text-slate-900 dark:text-white">
            {weekSummaryDone}/{weekSummaryTotal}
          </span>{' '}
          concluídas
        </div>
      </div>

      {/* Mobile View (< md): Day selector strip + toggle all days */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-7 gap-1 rounded-lg bg-slate-100 p-1 dark:bg-slate-800">
            {weekDates.map((d, idx) => {
              const count = (cardsByDate[d] || []).length;
              const isSelected = !mobileShowAllDays && mobileSelectedDayIdx === idx;
              const isToday = d === todayIso;
              return (
                <button
                  key={d}
                  type="button"
                  onClick={() => {
                    setMobileShowAllDays(false);
                    setMobileSelectedDayIdx(idx);
                  }}
                  className={`flex flex-col items-center rounded-md py-1.5 text-[11px] transition-colors cursor-pointer ${
                    isSelected
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-700 dark:text-white'
                      : isToday
                        ? 'text-blue-600 dark:text-blue-400 font-semibold'
                        : 'text-slate-600 dark:text-slate-400'
                  }`}
                >
                  <span className="font-semibold">{DAY_NAMES_SHORT_PT[idx]}</span>
                  <span className="font-mono-tabular text-[10px] opacity-80">
                    {formatDateShort(d).slice(0, 2)} · {count}
                  </span>
                </button>
              );
            })}
          </div>
        </div>

        <div className="flex justify-end">
          <button
            type="button"
            onClick={() => setMobileShowAllDays((prev) => !prev)}
            className="text-xs font-medium text-blue-600 dark:text-blue-400 cursor-pointer"
          >
            {mobileShowAllDays ? 'Mostrar apenas 1 dia' : 'Ver semana completa'}
          </button>
        </div>

        {mobileShowAllDays ? (
          <div className="space-y-3">
            {weekDates.map((d, idx) => renderDayColumn(d, idx, true))}
          </div>
        ) : (
          renderDayColumn(
            weekDates[mobileSelectedDayIdx] || weekDates[0],
            mobileSelectedDayIdx,
            true
          )
        )}
      </div>

      {/* Desktop & Tablet Weekly Table Format (Monday to Sunday) */}
      <div className="hidden md:block overflow-x-auto rounded-xl border border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="grid min-w-[1050px] grid-cols-7">
          {weekDates.map((date, idx) => renderDayColumn(date, idx, false))}
        </div>
      </div>
    </div>
  );
};
