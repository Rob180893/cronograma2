import React, { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Move, Plus, Sun } from 'lucide-react';
import { CalendarEventItem, CustomDiscipline, StudyCard, SUBJECT_META } from '../types/schedule';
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
  customDisciplines?: CustomDiscipline[];
  calendarEvents: CalendarEventItem[];
  activeTimerCardId: string | null;
  onToggleComplete: (id: string) => void;
  onToggleVideo: (id: string) => void;
  onTogglePdf: (id: string) => void;
  onToggleQuestions: (id: string) => void;
  onMoveToDate: (id: string, targetDate: string, targetIndex?: number) => void;
  onAddTaskForDate: (date: string) => void;
  onEditCard: (card: StudyCard) => void;
  onDeleteCard: (id: string) => void;
  onStartTimer: (card: StudyCard) => void;
  weekLabel?: string;
  canPrevWeek?: boolean;
  canNextWeek?: boolean;
  onPrevWeek?: () => void;
  onNextWeek?: () => void;
}

interface DragSession {
  card: StudyCard;
  pointerId: number;
  pointerType: string;
  viaGrip: boolean;
  startX: number;
  startY: number;
  currentX: number;
  currentY: number;
  offsetX: number;
  offsetY: number;
  width: number;
  previewHeight: number;
  started: boolean;
  holdTimerId: number | null;
}

interface DropTarget {
  date: string;
  index: number;
  isTabTarget?: boolean;
}

interface DragPreviewState {
  card: StudyCard;
  x: number;
  y: number;
  width: number;
  previewHeight: number;
}

export const WeeklyTable: React.FC<WeeklyTableProps> = ({
  weekDates,
  todayIso,
  cards,
  customDisciplines = [],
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
  weekLabel,
  canPrevWeek = false,
  canNextWeek = false,
  onPrevWeek,
  onNextWeek,
}) => {
  const [mobileSelectedDayIdx, setMobileSelectedDayIdx] = useState<number>(() => {
    const todayIdx = weekDates.indexOf(todayIso);
    return todayIdx >= 0 ? todayIdx : 0;
  });
  const [mobileShowAllDays, setMobileShowAllDays] = useState(false);

  const [dragPreview, setDragPreview] = useState<DragPreviewState | null>(null);
  const [dropTarget, setDropTarget] = useState<DropTarget | null>(null);

  const desktopTableScrollRef = useRef<HTMLDivElement | null>(null);
  const dragSessionRef = useRef<DragSession | null>(null);
  const dropTargetRef = useRef<DropTarget | null>(null);
  const rafIdRef = useRef<number | null>(null);
  const pendingFlipRef = useRef<Map<string, number> | null>(null);
  const flipRafRef = useRef<number | null>(null);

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

  const cardsByDateRef = useRef(cardsByDate);
  cardsByDateRef.current = cardsByDate;
  const onMoveToDateRef = useRef(onMoveToDate);
  onMoveToDateRef.current = onMoveToDate;

  const eventsByDate: Record<string, CalendarEventItem[]> = {};
  weekDates.forEach((d) => {
    eventsByDate[d] = [];
  });
  calendarEvents.forEach((ev) => {
    const startVal = ev.start?.dateTime || ev.start?.date || '';
    const dateKey = startVal.slice(0, 10);
    const isSyncedPlannerEvent = Boolean(ev.extendedProperties?.private?.seducPlannerCardId);
    if (eventsByDate[dateKey] && !isSyncedPlannerEvent) {
      eventsByDate[dateKey].push(ev);
    }
  });

  const snapshotCardTops = useCallback(() => {
    const map = new Map<string, number>();
    document.querySelectorAll<HTMLElement>('[data-card-id]').forEach((el) => {
      const id = el.getAttribute('data-card-id');
      if (!id) return;
      const rect = el.getBoundingClientRect();
      if (rect.width > 0 && rect.height > 0) {
        map.set(id, rect.top);
      }
    });
    pendingFlipRef.current = map;
  }, []);

  // FLIP animation: whenever cards shift to open or close space during drag, glide them smoothly
  useLayoutEffect(() => {
    const snapshot = pendingFlipRef.current;
    if (!snapshot || snapshot.size === 0) return;
    pendingFlipRef.current = null;

    if (flipRafRef.current !== null) {
      window.cancelAnimationFrame(flipRafRef.current);
      flipRafRef.current = null;
    }

    const els = Array.from(document.querySelectorAll<HTMLElement>('[data-card-id]'));
    els.forEach((el) => {
      el.style.transition = 'none';
      el.style.transform = '';
    });

    const animatedEls: HTMLElement[] = [];
    els.forEach((el) => {
      const id = el.getAttribute('data-card-id');
      if (!id) return;
      const prevTop = snapshot.get(id);
      if (prevTop === undefined) return;
      const rect = el.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const dy = prevTop - rect.top;
      if (Math.abs(dy) > 1) {
        el.style.transform = `translate3d(0, ${Math.round(dy)}px, 0)`;
        animatedEls.push(el);
      }
    });

    if (animatedEls.length === 0) return;

    // Force layout before starting the CSS transition to target position
    void document.body.offsetHeight;

    flipRafRef.current = window.requestAnimationFrame(() => {
      animatedEls.forEach((el) => {
        el.style.transition = 'transform 210ms cubic-bezier(0.22, 1, 0.36, 1)';
        el.style.transform = '';
      });
      flipRafRef.current = null;
    });
  }, [dropTarget, dragPreview?.card.id, cards]);

  const computeDropTarget = useCallback(
    (clientX: number, clientY: number, draggedCard: StudyCard): DropTarget | null => {
      const elements = document.elementsFromPoint(clientX, clientY);

      // 1. Mobile 1-day strip tab target (allows dragging onto Mon..Sun tabs)
      for (const el of elements) {
        const tabEl = (el as HTMLElement).closest?.('[data-drop-day-tab]') as HTMLElement | null;
        if (tabEl) {
          const tabDate = tabEl.getAttribute('data-drop-day-tab');
          if (tabDate) {
            const list = (cardsByDateRef.current[tabDate] || []).filter(
              (c) => c.id !== draggedCard.id
            );
            return { date: tabDate, index: list.length, isTabTarget: true };
          }
        }
      }

      // 2. Direct day column container under pointer
      let colEl: HTMLElement | null = null;
      for (const el of elements) {
        const candidate = (el as HTMLElement).closest?.('[data-drop-date]') as HTMLElement | null;
        if (candidate) {
          colEl = candidate;
          break;
        }
      }

      // 3. Fallback when cursor is over top sticky header / viewport edge during auto-scroll
      if (!colEl) {
        const allCols = Array.from(
          document.querySelectorAll<HTMLElement>('[data-drop-date]')
        ).filter((el) => {
          const r = el.getBoundingClientRect();
          return r.width > 0 && r.height > 0;
        });

        if (allCols.length > 0) {
          let bestCol: HTMLElement | null = null;
          let bestDist = Infinity;

          for (const candidate of allCols) {
            const r = candidate.getBoundingClientRect();
            const dx =
              clientX < r.left ? r.left - clientX : clientX > r.right ? clientX - r.right : 0;
            const dy =
              clientY < r.top ? r.top - clientY : clientY > r.bottom ? clientY - r.bottom : 0;
            const dist = dx * 2 + dy;
            if (dist < bestDist) {
              bestDist = dist;
              bestCol = candidate;
            }
          }
          colEl = bestCol;
        }
      }

      if (!colEl) return null;
      const targetDate = colEl.getAttribute('data-drop-date');
      if (!targetDate) return null;

      const stackEl = colEl.querySelector<HTMLElement>('[data-cards-stack]');
      const cardEls = Array.from(colEl.querySelectorAll<HTMLElement>('[data-card-id]')).filter(
        (el) => el.getAttribute('data-card-id') !== draggedCard.id
      );

      if (cardEls.length === 0) {
        return { date: targetDate, index: 0 };
      }

      // Use stack-relative offsetTop so CSS FLIP transforms never cause midpoint oscillation
      const stackTop = stackEl ? stackEl.getBoundingClientRect().top : 0;

      for (let i = 0; i < cardEls.length; i++) {
        const cardEl = cardEls[i];
        const midY = stackEl
          ? stackTop + cardEl.offsetTop + cardEl.offsetHeight / 2
          : cardEl.getBoundingClientRect().top + cardEl.getBoundingClientRect().height / 2;

        if (clientY < midY) {
          return { date: targetDate, index: i };
        }
      }

      return { date: targetDate, index: cardEls.length };
    },
    []
  );

  const updateDropTarget = useCallback(
    (next: DropTarget | null) => {
      const prev = dropTargetRef.current;
      if (
        prev?.date === next?.date &&
        prev?.index === next?.index &&
        Boolean(prev?.isTabTarget) === Boolean(next?.isTabTarget)
      ) {
        return;
      }
      snapshotCardTops();
      dropTargetRef.current = next;
      setDropTarget(next);
    },
    [snapshotCardTops]
  );

  const stopDragSession = useCallback(
    (commitDrop: boolean) => {
      const session = dragSessionRef.current;
      if (!session) return;

      if (session.holdTimerId !== null) {
        window.clearTimeout(session.holdTimerId);
      }
      if (rafIdRef.current !== null) {
        window.cancelAnimationFrame(rafIdRef.current);
        rafIdRef.current = null;
      }

      const finalDrop = dropTargetRef.current;
      const wasStarted = session.started;
      const draggedCard = session.card;

      if (wasStarted) {
        snapshotCardTops();
      }

      dragSessionRef.current = null;
      dropTargetRef.current = null;
      setDragPreview(null);
      setDropTarget(null);
      document.body.style.userSelect = '';

      if (commitDrop && wasStarted && finalDrop) {
        onMoveToDateRef.current(draggedCard.id, finalDrop.date, finalDrop.index);
      }
    },
    [snapshotCardTops]
  );

  const activateDragSession = useCallback(
    (session: DragSession) => {
      if (session.started) return;
      session.started = true;
      document.body.style.userSelect = 'none';

      if (
        session.pointerType === 'touch' &&
        typeof navigator !== 'undefined' &&
        'vibrate' in navigator
      ) {
        try {
          navigator.vibrate(12);
        } catch {
          // ignore
        }
      }

      snapshotCardTops();

      setDragPreview({
        card: session.card,
        x: session.currentX - session.offsetX,
        y: session.currentY - session.offsetY,
        width: session.width,
        previewHeight: session.previewHeight,
      });

      const initialDrop = computeDropTarget(session.currentX, session.currentY, session.card);
      dropTargetRef.current = initialDrop;
      setDropTarget(initialDrop);

      const runAutoScrollLoop = () => {
        const s = dragSessionRef.current;
        if (!s || !s.started) return;

        let scrolled = false;
        const topThreshold = 132;
        const bottomThreshold = window.innerHeight - 92;

        let dy = 0;
        if (s.currentY < topThreshold) {
          const ratio = Math.min(1, (topThreshold - s.currentY) / 100);
          dy = -Math.ceil(4 + ratio * 15);
        } else if (s.currentY > bottomThreshold) {
          const ratio = Math.min(1, (s.currentY - bottomThreshold) / 85);
          dy = Math.ceil(4 + ratio * 15);
        }

        if (dy !== 0) {
          const beforeY = window.scrollY;
          window.scrollBy(0, dy);
          if (window.scrollY !== beforeY) {
            scrolled = true;
          }
        }

        const tableEl = desktopTableScrollRef.current;
        if (tableEl && tableEl.scrollWidth > tableEl.clientWidth) {
          const tr = tableEl.getBoundingClientRect();
          const edgeX = 72;
          let dx = 0;
          if (s.currentX < tr.left + edgeX && tableEl.scrollLeft > 0) {
            const ratio = Math.min(1, (tr.left + edgeX - s.currentX) / edgeX);
            dx = -Math.ceil(4 + ratio * 14);
          } else if (
            s.currentX > tr.right - edgeX &&
            tableEl.scrollLeft + tableEl.clientWidth < tableEl.scrollWidth
          ) {
            const ratio = Math.min(1, (s.currentX - (tr.right - edgeX)) / edgeX);
            dx = Math.ceil(4 + ratio * 14);
          }
          if (dx !== 0) {
            const beforeX = tableEl.scrollLeft;
            tableEl.scrollLeft += dx;
            if (tableEl.scrollLeft !== beforeX) {
              scrolled = true;
            }
          }
        }

        if (scrolled) {
          const updatedDrop = computeDropTarget(s.currentX, s.currentY, s.card);
          updateDropTarget(updatedDrop);
        }

        rafIdRef.current = window.requestAnimationFrame(runAutoScrollLoop);
      };

      rafIdRef.current = window.requestAnimationFrame(runAutoScrollLoop);
    },
    [computeDropTarget, snapshotCardTops, updateDropTarget]
  );

  useEffect(() => {
    const handlePointerMove = (e: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s || e.pointerId !== s.pointerId) return;

      s.currentX = e.clientX;
      s.currentY = e.clientY;

      if (!s.started) {
        const dist = Math.hypot(e.clientX - s.startX, e.clientY - s.startY);
        if (s.viaGrip) {
          if (dist >= 3) {
            activateDragSession(s);
          }
          return;
        }
        if (s.pointerType === 'mouse') {
          if (dist >= 6) {
            activateDragSession(s);
          }
          return;
        }
        if (dist > 8) {
          stopDragSession(false);
        }
        return;
      }

      setDragPreview({
        card: s.card,
        x: e.clientX - s.offsetX,
        y: e.clientY - s.offsetY,
        width: s.width,
        previewHeight: s.previewHeight,
      });

      const nextDrop = computeDropTarget(e.clientX, e.clientY, s.card);
      updateDropTarget(nextDrop);
    };

    const handlePointerUp = (e: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s || e.pointerId !== s.pointerId) return;
      stopDragSession(true);
    };

    const handlePointerCancel = (e: PointerEvent) => {
      const s = dragSessionRef.current;
      if (!s || e.pointerId !== s.pointerId) return;
      stopDragSession(false);
    };

    const handleTouchMove = (e: TouchEvent) => {
      const s = dragSessionRef.current;
      if (s?.started) {
        e.preventDefault();
      }
    };

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && dragSessionRef.current?.started) {
        stopDragSession(false);
      }
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    window.addEventListener('pointercancel', handlePointerCancel);
    window.addEventListener('touchmove', handleTouchMove, { passive: false });
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
      window.removeEventListener('pointercancel', handlePointerCancel);
      window.removeEventListener('touchmove', handleTouchMove);
      window.removeEventListener('keydown', handleKeyDown);
      if (flipRafRef.current !== null) {
        window.cancelAnimationFrame(flipRafRef.current);
      }
      stopDragSession(false);
    };
  }, [activateDragSession, computeDropTarget, stopDragSession, updateDropTarget]);

  const handlePointerDragStart = useCallback(
    (
      e: React.PointerEvent<HTMLElement>,
      card: StudyCard,
      cardElement: HTMLElement,
      viaGrip: boolean
    ) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;

      stopDragSession(false);

      const rect = cardElement.getBoundingClientRect();
      const previewWidth = Math.min(Math.max(rect.width, 210), 290);
      const previewHeight = Math.min(Math.max(Math.round(rect.height), 56), 116);
      const offsetX = Math.min(Math.max(e.clientX - rect.left, 16), previewWidth - 16);
      const offsetY = Math.min(Math.max(e.clientY - rect.top, 14), 48);

      const session: DragSession = {
        card,
        pointerId: e.pointerId,
        pointerType: e.pointerType,
        viaGrip,
        startX: e.clientX,
        startY: e.clientY,
        currentX: e.clientX,
        currentY: e.clientY,
        offsetX,
        offsetY,
        width: previewWidth,
        previewHeight,
        started: false,
        holdTimerId: null,
      };

      if (!viaGrip && e.pointerType !== 'mouse') {
        session.holdTimerId = window.setTimeout(() => {
          const current = dragSessionRef.current;
          if (current === session && !current.started) {
            activateDragSession(current);
          }
        }, 180);
      }

      dragSessionRef.current = session;
    },
    [activateDragSession, stopDragSession]
  );

  const handleMoveStep = useCallback(
    (cardId: string, direction: 'up' | 'down') => {
      const card = cards.find((c) => c.id === cardId);
      if (!card) return;
      const dayList = cardsByDateRef.current[card.date] || [];
      const currentIdx = dayList.findIndex((c) => c.id === cardId);
      if (currentIdx < 0) return;
      const nextIdx = direction === 'up' ? currentIdx - 1 : currentIdx + 1;
      if (nextIdx < 0 || nextIdx >= dayList.length) return;
      snapshotCardTops();
      onMoveToDate(cardId, card.date, nextIdx);
    },
    [cards, onMoveToDate, snapshotCardTops]
  );

  const draggingCard = dragPreview?.card || null;
  const draggingPreviewHeight = dragPreview?.previewHeight || 84;

  const weekSummaryTotal = weekDates.reduce((acc, d) => acc + cardsByDate[d].length, 0);
  const weekSummaryDone = weekDates.reduce(
    (acc, d) => acc + cardsByDate[d].filter((c) => c.completed).length,
    0
  );
  const weekSummaryPct =
    weekSummaryTotal > 0 ? Math.round((weekSummaryDone / weekSummaryTotal) * 100) : 0;

  const renderInsertionPreview = (card: StudyCard, heightPx: number) => {
    const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
    const label = card.subjectLabel?.trim() || meta.label;
    return (
      <div
        key={`preview-${card.id}`}
        style={{ minHeight: `${heightPx}px` }}
        className="flex flex-col justify-center rounded-xl border-2 border-dashed border-sky-500 bg-sky-50/95 px-3 py-2.5 shadow-xs dark:border-sky-400 dark:bg-sky-950/50"
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="min-w-0 truncate">
            <span className={`font-semibold ${meta.textClass}`}>{label}</span>
            <span className="mx-1 text-slate-400 dark:text-slate-500">·</span>
            <span className="font-medium text-slate-600 dark:text-slate-300">
              {card.kindLabel}
            </span>
          </div>
          <span className="shrink-0 rounded-md bg-sky-600 px-1.5 py-0.5 text-[10px] font-semibold text-white dark:bg-sky-500">
            Encaixar aqui
          </span>
        </div>
        {card.title && (
          <p className="mt-1 line-clamp-2 text-xs font-medium text-slate-800 dark:text-slate-100">
            {card.title}
          </p>
        )}
      </div>
    );
  };

  const renderDayColumn = (date: string, dayIdx: number, isMobile = false) => {
    const dayCards = cardsByDate[date] || [];
    const dayCalEvents = eventsByDate[date] || [];
    const doneCount = dayCards.filter((c) => c.completed).length;
    const isToday = date === todayIso;
    const isColumnDropTarget = dropTarget?.date === date && !dropTarget.isTabTarget;

    // Exclude the dragged card from its column flow so neighboring cards physically shift
    // to close its old gap and open space directly at dropTarget.index
    const visibleCards = draggingCard
      ? dayCards.filter((c) => c.id !== draggingCard.id)
      : dayCards;

    const showInsertionPreview = Boolean(isColumnDropTarget && draggingCard);

    const renderedStack: React.ReactNode[] = [];
    for (let i = 0; i <= visibleCards.length; i++) {
      if (showInsertionPreview && draggingCard && dropTarget?.index === i) {
        renderedStack.push(renderInsertionPreview(draggingCard, draggingPreviewHeight));
      }

      if (i < visibleCards.length) {
        const card = visibleCards[i];
        const realIdx = dayCards.findIndex((c) => c.id === card.id);
        renderedStack.push(
          <StudyCardItem
            key={card.id}
            card={card}
            customDisciplines={customDisciplines}
            weekDates={weekDates}
            isActiveTimerCard={activeTimerCardId === card.id}
            canMoveUp={realIdx > 0}
            canMoveDown={realIdx < dayCards.length - 1}
            onToggleComplete={onToggleComplete}
            onToggleVideo={onToggleVideo}
            onTogglePdf={onTogglePdf}
            onToggleQuestions={onToggleQuestions}
            onMoveToDate={onMoveToDate}
            onMoveStep={handleMoveStep}
            onEdit={onEditCard}
            onDelete={onDeleteCard}
            onStartTimer={onStartTimer}
            onPointerDragStart={handlePointerDragStart}
          />
        );
      }
    }

    const isWeekend = dayIdx >= 5;

    return (
      <div
        key={date}
        data-drop-date={date}
        className={`flex flex-col ${
          isMobile
            ? 'rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900'
            : 'min-h-[540px] border-r last:border-r-0 border-slate-200/80 dark:border-slate-800'
        } transition-colors ${
          isColumnDropTarget
            ? 'bg-sky-50/65 ring-2 ring-inset ring-sky-400/60 dark:bg-sky-950/25'
            : isToday
              ? 'bg-sky-50/20 dark:bg-sky-950/10'
              : ''
        }`}
      >
        {/* Column Header */}
        <div
          className={`flex items-center justify-between border-b border-slate-200/80 px-3 py-2.5 dark:border-slate-800 ${
            isToday
              ? 'bg-gradient-to-r from-sky-100/85 to-indigo-50/80 dark:from-sky-950/60 dark:to-indigo-950/40'
              : isWeekend
                ? 'bg-amber-50/60 dark:bg-amber-950/20'
                : 'bg-slate-50/80 dark:bg-slate-900/90'
          }`}
        >
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span
                className={`text-xs font-bold truncate ${
                  isToday
                    ? 'text-sky-700 dark:text-sky-300'
                    : isWeekend
                      ? 'text-amber-800 dark:text-amber-300'
                      : 'text-slate-900 dark:text-slate-100'
                }`}
              >
                {DAY_NAMES_PT[dayIdx]}
              </span>
              {isToday && (
                <span className="text-[11px] font-bold text-sky-600 dark:text-sky-400">
                  · Hoje
                </span>
              )}
            </div>
            <div className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
              {formatDateShort(date)}
            </div>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <span
              className={`font-mono-tabular text-[11px] font-medium ${
                dayCards.length > 0 && doneCount === dayCards.length
                  ? 'text-emerald-600 dark:text-emerald-400 font-semibold'
                  : 'text-slate-500 dark:text-slate-400'
              }`}
            >
              {doneCount}/{dayCards.length}
            </span>
            <button
              type="button"
              onClick={() => onAddTaskForDate(date)}
              aria-label={`Adicionar tarefa em ${DAY_NAMES_PT[dayIdx]} ${formatDateShort(date)}`}
              title="Adicionar tarefa neste dia"
              className="flex h-7 w-7 items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 shadow-2xs hover:border-sky-300 hover:bg-sky-50 hover:text-sky-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {/* Google Calendar External Events for this day */}
        {dayCalEvents.length > 0 && (
          <div className="border-b border-slate-200/80 bg-sky-50/40 p-2 space-y-1 dark:border-slate-800 dark:bg-slate-800/30">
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
                  className="flex items-start gap-1.5 rounded-lg border border-sky-200/80 bg-white px-2 py-1.5 text-[11px] text-slate-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300"
                >
                  <Calendar className="mt-0.5 h-3 w-3 shrink-0 text-sky-600 dark:text-sky-400" />
                  <div className="min-w-0">
                    <span className="font-mono-tabular font-medium text-slate-500 dark:text-slate-400">
                      {timeStr}
                    </span>{' '}
                    <span className="font-medium break-normal">{ev.summary}</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        {/* Cards Stack (relative so offsetTop gives exact resting layout coords during FLIP) */}
        <div
          data-cards-stack={date}
          className="relative flex flex-1 flex-col gap-2.5 p-2.5"
        >
          {renderedStack.length === 0 ? (
            <div className="flex flex-1 flex-col items-center justify-center rounded-xl border border-dashed border-slate-200/90 bg-slate-50/40 px-3 py-8 text-center dark:border-slate-800 dark:bg-slate-900/30">
              <Sun className="mb-1.5 h-5 w-5 text-amber-400 dark:text-amber-500/80" aria-hidden="true" />
              <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
                Dia livre para organizar
              </p>
              <button
                type="button"
                onClick={() => onAddTaskForDate(date)}
                className="mt-2 inline-flex items-center gap-1 rounded-lg bg-sky-50 px-2.5 py-1 text-xs font-semibold text-sky-700 hover:bg-sky-100 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-950/80 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Adicionar tarefa</span>
              </button>
            </div>
          ) : (
            renderedStack
          )}
        </div>

        {/* Column Footer Quick Add */}
        {dayCards.length > 0 && (
          <div className="border-t border-slate-100 p-2 dark:border-slate-800/70">
            <button
              type="button"
              onClick={() => onAddTaskForDate(date)}
              className="flex w-full items-center justify-center gap-1 rounded-lg py-1.5 text-xs font-medium text-slate-500 hover:bg-sky-50 hover:text-sky-700 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-sky-300 transition-colors cursor-pointer"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova tarefa</span>
            </button>
          </div>
        )}
      </div>
    );
  };

  const renderFloatingGhost = () => {
    if (!dragPreview) return null;
    const { card, x, y, width } = dragPreview;
    const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
    const targetIdx = dropTarget ? weekDates.indexOf(dropTarget.date) : -1;
    const targetDayLabel =
      targetIdx >= 0 && dropTarget
        ? `${DAY_NAMES_SHORT_PT[targetIdx]} ${formatDateShort(dropTarget.date)}`
        : null;

    return (
      <div
        aria-hidden="true"
        style={{
          transform: `translate3d(${Math.round(x)}px, ${Math.round(y)}px, 0)`,
          width: `${Math.round(width)}px`,
        }}
        className="fixed left-0 top-0 z-[90] pointer-events-none select-none rounded-xl border-2 border-sky-500 bg-white/95 p-3 shadow-2xl ring-4 ring-sky-400/20 backdrop-blur-xs dark:border-sky-400 dark:bg-slate-900/95"
      >
        <div className="flex items-center justify-between gap-2 text-[11px]">
          <div className="flex items-center gap-1.5 min-w-0 truncate">
            <Move className="h-3.5 w-3.5 shrink-0 text-sky-600 dark:text-sky-400" />
            <span className={`font-semibold ${meta.textClass}`}>
              {card.subjectLabel?.trim() || meta.label}
            </span>
            <span className="text-slate-400 dark:text-slate-500">·</span>
            <span className="truncate font-medium text-slate-600 dark:text-slate-300">
              {card.kindLabel}
            </span>
          </div>
          {targetDayLabel && (
            <span className="shrink-0 rounded-md bg-sky-50 px-1.5 py-0.5 font-mono-tabular text-[10px] font-semibold text-sky-700 dark:bg-sky-950/70 dark:text-sky-300">
              → {targetDayLabel}
            </span>
          )}
        </div>
        {card.title && (
          <p className="mt-1.5 line-clamp-2 text-[13px] font-medium leading-snug text-slate-900 dark:text-slate-100">
            {card.title}
          </p>
        )}
      </div>
    );
  };

  return (
    <div className="w-full px-3 py-4 sm:px-5">
      {/* Week Header Context Bar */}
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-slate-200/80 bg-white px-4 py-3 shadow-2xs dark:border-slate-800 dark:bg-slate-900">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <h1 className="font-display text-lg font-bold text-slate-900 dark:text-white">
              {getMonthNamePt(weekDates[3] || weekDates[0])}
            </h1>
            {weekLabel && onPrevWeek && onNextWeek && (
              <div className="flex items-center gap-1 text-xs text-slate-500 dark:text-slate-400">
                <button
                  type="button"
                  onClick={onPrevWeek}
                  disabled={!canPrevWeek}
                  aria-label="Semana anterior"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronLeft className="h-3.5 w-3.5" />
                </button>
                <span className="font-mono-tabular px-1 font-medium text-slate-600 dark:text-slate-300">
                  {weekLabel}
                </span>
                <button
                  type="button"
                  onClick={onNextWeek}
                  disabled={!canNextWeek}
                  aria-label="Próxima semana"
                  className="inline-flex h-6 w-6 items-center justify-center rounded-md border border-slate-200 bg-slate-50 text-slate-600 hover:bg-sky-50 hover:text-sky-700 disabled:opacity-40 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 cursor-pointer disabled:cursor-not-allowed"
                >
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              </div>
            )}
          </div>
          <p className="text-xs text-slate-500 dark:text-slate-400">
            Segure e arraste pelo ícone lateral (ou pelo cartão) para subir, descer ou trocar de dia.
          </p>
        </div>
        <div className="flex items-center gap-3">
          <div className="text-right">
            <div className="text-xs text-slate-600 dark:text-slate-300 font-mono-tabular">
              {weekSummaryTotal > 0 && weekSummaryDone === weekSummaryTotal ? (
                <span className="font-semibold text-emerald-600 dark:text-emerald-400">
                  Semana 100% concluída!
                </span>
              ) : (
                <>
                  Progresso:{' '}
                  <span className="font-bold text-slate-900 dark:text-white">
                    {weekSummaryDone}/{weekSummaryTotal}
                  </span>{' '}
                  ({weekSummaryPct}%)
                </>
              )}
            </div>
            <div className="mt-1.5 h-2 w-36 overflow-hidden rounded-full bg-slate-100 dark:bg-slate-800">
              <div
                className="h-full rounded-full bg-gradient-to-r from-emerald-400 via-teal-400 to-sky-500 transition-all duration-300"
                style={{ width: `${weekSummaryPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Mobile View (< md): Day selector strip + toggle all days */}
      <div className="md:hidden space-y-3">
        <div className="flex items-center justify-between gap-2">
          <div className="grid flex-1 grid-cols-7 gap-1 rounded-xl border border-sky-100 bg-sky-50/75 p-1 dark:border-slate-800 dark:bg-slate-800">
            {weekDates.map((d, idx) => {
              const count = (cardsByDate[d] || []).length;
              const isSelected = !mobileShowAllDays && mobileSelectedDayIdx === idx;
              const isToday = d === todayIso;
              const isTabDropHover = dropTarget?.isTabTarget && dropTarget.date === d;
              return (
                <button
                  key={d}
                  type="button"
                  data-drop-day-tab={d}
                  onClick={() => {
                    setMobileShowAllDays(false);
                    setMobileSelectedDayIdx(idx);
                  }}
                  className={`flex flex-col items-center rounded-lg py-1.5 text-[11px] transition-colors cursor-pointer ${
                    isTabDropHover
                      ? 'bg-sky-600 text-white ring-2 ring-sky-400'
                      : isSelected
                        ? 'bg-white text-sky-700 shadow-xs font-semibold dark:bg-slate-700 dark:text-sky-300'
                        : isToday
                          ? 'text-sky-600 dark:text-sky-400 font-semibold'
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
            className="text-xs font-semibold text-sky-600 dark:text-sky-400 cursor-pointer"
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
      <div
        ref={desktopTableScrollRef}
        className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="grid min-w-[1280px] grid-cols-7">
          {weekDates.map((date, idx) => renderDayColumn(date, idx, false))}
        </div>
      </div>

      {/* Floating Card Preview while dragging */}
      {renderFloatingGhost()}
    </div>
  );
};
