import React from 'react';
import { Bell, CalendarClock, CalendarSync, Check, Clock, X } from 'lucide-react';
import { NotificationSettings, StudyCard, SUBJECT_META } from '../types/schedule';
import { formatDateFull } from '../utils/dateUtils';

interface NotificationsPanelProps {
  isOpen: boolean;
  onClose: () => void;
  overdueCards: StudyCard[];
  todayCards: StudyCard[];
  upcomingCards: StudyCard[];
  settings: NotificationSettings;
  onUpdateSettings: (next: NotificationSettings) => void;
  onToggleComplete: (id: string) => void;
  onJumpToDate: (date: string) => void;
  onSnoozeToday: (id: string) => void;
  onRequestBrowserPermission: () => void;
  onOpenRecalculate?: () => void;
}

export const NotificationsPanel: React.FC<NotificationsPanelProps> = ({
  isOpen,
  onClose,
  overdueCards,
  todayCards,
  upcomingCards,
  settings,
  onUpdateSettings,
  onToggleComplete,
  onJumpToDate,
  onSnoozeToday,
  onRequestBrowserPermission,
  onOpenRecalculate,
}) => {
  if (!isOpen) return null;

  const browserSupported = typeof window !== 'undefined' && 'Notification' in window;
  const browserPermission = browserSupported ? Notification.permission : 'denied';

  const renderCardRow = (card: StudyCard, statusLabel: string, statusClass: string) => {
    const meta = SUBJECT_META[card.subject] || SUBJECT_META.personalizada;
    return (
      <div
        key={card.id}
        className="rounded-lg border border-slate-200 bg-white p-3 dark:border-slate-800 dark:bg-slate-900"
      >
        <div className="flex items-start justify-between gap-2">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
              <span className={`font-semibold ${statusClass}`}>{statusLabel}</span>
              <span className="text-slate-400">·</span>
              <span className="font-mono-tabular text-slate-500 dark:text-slate-400">
                {formatDateFull(card.date)}
              </span>
              <span className="text-slate-400">·</span>
              <span className={`font-medium ${meta.textClass}`}>
                {card.subjectLabel?.trim() || meta.label}
              </span>
            </div>
            <p className="mt-1 text-xs font-medium text-slate-900 dark:text-slate-100">
              {card.title ? `${card.kindLabel}: ${card.title}` : card.kindLabel}
            </p>
          </div>
          <button
            type="button"
            onClick={() => onToggleComplete(card.id)}
            title="Marcar como concluída"
            className="flex h-7 w-7 shrink-0 items-center justify-center rounded-md border border-slate-200 text-slate-500 hover:border-emerald-600 hover:bg-emerald-50 hover:text-emerald-700 dark:border-slate-700 dark:text-slate-400 dark:hover:bg-emerald-950/50 dark:hover:text-emerald-400 cursor-pointer"
          >
            <Check className="h-3.5 w-3.5" />
          </button>
        </div>

        <div className="mt-2 flex items-center gap-3 text-[11px]">
          <button
            type="button"
            onClick={() => {
              onJumpToDate(card.date);
              onClose();
            }}
            className="font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 cursor-pointer"
          >
            Ir para semana
          </button>
          <button
            type="button"
            onClick={() => onSnoozeToday(card.id)}
            className="text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200 cursor-pointer"
          >
            Silenciar hoje
          </button>
        </div>
      </div>
    );
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="notif-panel-title"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
      className="fixed inset-0 z-50 flex justify-end bg-slate-950/50 backdrop-blur-[2px]"
    >
      <div className="flex h-full w-full max-w-md flex-col border-l border-slate-200 bg-slate-50 shadow-xl dark:border-slate-800 dark:bg-slate-950">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 bg-white px-5 pt-[max(1.25rem,env(safe-area-inset-top))] pb-3.5 dark:border-slate-800 dark:bg-slate-900">
          <div className="flex items-center gap-2 min-w-0">
            <Bell className="h-4 w-4 shrink-0 text-blue-600 dark:text-blue-400" />
            <h2
              id="notif-panel-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white truncate"
            >
              Lembretes Automáticos
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar lembretes"
            className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-slate-200 bg-slate-50 px-2.5 text-xs font-medium text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300 dark:hover:bg-slate-700 dark:hover:text-white cursor-pointer"
          >
            <X className="h-3.5 w-3.5" />
            <span>Fechar</span>
          </button>
        </div>

        {/* Settings Header */}
        <div className="border-b border-slate-200 bg-white px-5 py-3.5 space-y-2.5 dark:border-slate-800 dark:bg-slate-900">
          <label className="flex items-center justify-between text-xs font-medium text-slate-700 dark:text-slate-200 cursor-pointer">
            <span>Alertas automáticos no aplicativo</span>
            <input
              type="checkbox"
              checked={settings.enabled}
              onChange={(e) =>
                onUpdateSettings({ ...settings, enabled: e.target.checked })
              }
              className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
            />
          </label>

          {browserSupported && (
            <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
              <span>Notificações do navegador</span>
              {browserPermission === 'granted' ? (
                <label className="inline-flex items-center gap-1.5 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={settings.browserNotifications}
                    onChange={(e) =>
                      onUpdateSettings({
                        ...settings,
                        browserNotifications: e.target.checked,
                      })
                    }
                    className="h-4 w-4 rounded border-slate-300 text-blue-600 focus:ring-blue-500"
                  />
                  <span>Ativo</span>
                </label>
              ) : (
                <button
                  type="button"
                  onClick={onRequestBrowserPermission}
                  className="rounded-md border border-slate-200 bg-slate-50 px-2.5 py-1 text-[11px] font-medium text-blue-600 hover:bg-slate-100 dark:border-slate-700 dark:bg-slate-800 dark:text-blue-400 cursor-pointer"
                >
                  Ativar no navegador
                </button>
              )}
            </div>
          )}

          <div className="flex items-center justify-between text-xs text-slate-600 dark:text-slate-300">
            <span className="inline-flex items-center gap-1.5">
              <Clock className="h-3.5 w-3.5 text-slate-400" />
              Frequência da verificação automática
            </span>
            <select
              value={settings.autoCheckIntervalMinutes}
              onChange={(e) =>
                onUpdateSettings({
                  ...settings,
                  autoCheckIntervalMinutes: Number(e.target.value),
                })
              }
              className="rounded-md border border-slate-200 bg-white px-2 py-1 text-xs text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
            >
              <option value={5}>A cada 5 min</option>
              <option value={15}>A cada 15 min</option>
              <option value={30}>A cada 30 min</option>
              <option value={60}>A cada 60 min</option>
            </select>
          </div>
        </div>

        {/* Reminders Feed */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {overdueCards.length === 0 &&
          todayCards.length === 0 &&
          upcomingCards.length === 0 ? (
            <div className="rounded-xl border border-dashed border-slate-200 bg-white p-8 text-center dark:border-slate-800 dark:bg-slate-900">
              <CalendarClock className="mx-auto h-7 w-7 text-emerald-600 dark:text-emerald-400" />
              <p className="mt-2 text-sm font-medium text-slate-800 dark:text-slate-100">
                Tudo em dia!
              </p>
              <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                Não há tarefas atrasadas ou pendentes para hoje.
              </p>
            </div>
          ) : (
            <>
              {overdueCards.length > 0 && (
                <div className="space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <h3 className="text-xs font-semibold text-rose-700 dark:text-rose-400">
                      Prazos atrasados ({overdueCards.length})
                    </h3>
                    {onOpenRecalculate && (
                      <button
                        type="button"
                        onClick={() => {
                          onClose();
                          onOpenRecalculate();
                        }}
                        className="inline-flex items-center gap-1 rounded-md border border-sky-200 bg-sky-50 px-2.5 py-1 text-[11px] font-semibold text-sky-700 hover:bg-sky-100 dark:border-sky-800/70 dark:bg-sky-950/50 dark:text-sky-300 dark:hover:bg-sky-950/80 whitespace-nowrap shrink-0 cursor-pointer"
                      >
                        <CalendarSync className="h-3 w-3" aria-hidden="true" />
                        <span>Recalcular atrasos</span>
                      </button>
                    )}
                  </div>
                  {overdueCards.map((c) =>
                    renderCardRow(c, 'Atrasada', 'text-rose-600 dark:text-rose-400')
                  )}
                </div>
              )}

              {todayCards.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-amber-700 dark:text-amber-400">
                    Pendentes para hoje ({todayCards.length})
                  </h3>
                  {todayCards.map((c) =>
                    renderCardRow(c, 'Hoje', 'text-amber-600 dark:text-amber-400')
                  )}
                </div>
              )}

              {upcomingCards.length > 0 && (
                <div className="space-y-2">
                  <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                    Próximos prazos (3 dias) ({upcomingCards.length})
                  </h3>
                  {upcomingCards.map((c) =>
                    renderCardRow(c, 'Em breve', 'text-blue-600 dark:text-blue-400')
                  )}
                </div>
              )}
            </>
          )}
        </div>

        {/* Sticky bottom close bar for easy mobile one-thumb dismissal */}
        <div className="shrink-0 border-t border-slate-200 bg-white px-5 pt-3 pb-[max(0.85rem,env(safe-area-inset-bottom))] dark:border-slate-800 dark:bg-slate-900">
          <button
            type="button"
            onClick={onClose}
            className="w-full rounded-xl bg-slate-100 py-2.5 text-xs font-semibold text-slate-800 hover:bg-slate-200 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 transition-colors cursor-pointer"
          >
            Fechar lembretes
          </button>
        </div>
      </div>
    </div>
  );
};
