import React, { useState } from 'react';
import { User } from 'firebase/auth';
import {
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Info,
  LogOut,
  RefreshCw,
  Trash2,
  X,
} from 'lucide-react';
import { CalendarEventItem, StudyCard } from '../types/schedule';
import { formatDateFull } from '../utils/dateUtils';
import { getGoogleAuthEnvironmentStatus } from '../services/googleAuth';
import { exportCardsToIcs } from '../services/googleCalendar';

interface GoogleCalendarPanelProps {
  isOpen: boolean;
  onClose: () => void;
  user: User | null;
  hasToken: boolean;
  isLoggingIn: boolean;
  isSyncing: boolean;
  syncError: string | null;
  weekLabel: string;
  weekCards: StudyCard[];
  allCards: StudyCard[];
  calendarEvents: CalendarEventItem[];
  onSignIn: () => void;
  onSignOut: () => void;
  onRefreshEvents: () => void;
  onConfirmSyncWeek: (startHour: number, durationMinutes: number) => void;
  onConfirmDeleteSyncedEvents: (eventIds: string[]) => void;
  onNotify?: (message: string) => void;
}

type PendingAction =
  | { type: 'sync_week'; cardsToSync: StudyCard[]; startHour: number; durationMinutes: number }
  | { type: 'delete_synced'; eventIds: string[] }
  | null;

export const GoogleCalendarPanel: React.FC<GoogleCalendarPanelProps> = ({
  isOpen,
  onClose,
  user,
  hasToken,
  isLoggingIn,
  isSyncing,
  syncError,
  weekLabel,
  weekCards,
  allCards,
  calendarEvents,
  onSignIn,
  onSignOut,
  onRefreshEvents,
  onConfirmSyncWeek,
  onConfirmDeleteSyncedEvents,
  onNotify,
}) => {
  const [startHour, setStartHour] = useState(19);
  const [durationMinutes, setDurationMinutes] = useState(50);
  const [pendingAction, setPendingAction] = useState<PendingAction>(null);

  if (!isOpen) return null;

  const envStatus = getGoogleAuthEnvironmentStatus();
  const actionableWeekCards = weekCards.filter((c) => c.kind !== 'folga');
  const actionableAllCards = allCards.filter((c) => c.kind !== 'folga');
  const syncedEventsInWeek = calendarEvents.filter((ev) =>
    Boolean(ev.extendedProperties?.private?.seducPlannerCardId)
  );

  const handleExportIcs = (scope: 'week' | 'all') => {
    const target = scope === 'week' ? actionableWeekCards : actionableAllCards;
    const fileName =
      scope === 'week' ? 'AgendaAtiva-semana.ics' : 'AgendaAtiva-cronograma-completo.ics';
    const exported = exportCardsToIcs(target, startHour, durationMinutes, fileName);
    if (exported > 0) {
      onNotify?.(
        `Arquivo .ics gerado com ${exported} atividade(s). Abra-o no celular para importar no Google Agenda.`
      );
    } else {
      onNotify?.('Nenhuma tarefa válida encontrada para exportar.');
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="gcal-modal-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 px-2 pt-[max(1rem,env(safe-area-inset-top))] pb-[max(1rem,env(safe-area-inset-bottom))] sm:p-4 backdrop-blur-[2px]"
    >
      <div className="flex max-h-[86dvh] w-full max-w-xl flex-col overflow-hidden rounded-xl border border-slate-200 bg-white shadow-xl dark:border-slate-800 dark:bg-slate-900">
        <div className="flex shrink-0 items-center justify-between border-b border-slate-200 px-4 py-3 sm:px-5 sm:py-4 dark:border-slate-800">
          <div className="flex items-center gap-2">
            <Calendar className="h-4 w-4 text-blue-600 dark:text-blue-400" />
            <h2
              id="gcal-modal-title"
              className="font-display text-base font-semibold text-slate-900 dark:text-white"
            >
              Sincronização com Google Calendar
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Fechar Google Calendar"
            className="flex h-8 w-8 items-center justify-center rounded-lg text-slate-500 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-400 dark:hover:bg-slate-800 dark:hover:text-white cursor-pointer"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto p-4 sm:p-5 space-y-5">
          {syncError && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-700 dark:border-rose-900 dark:bg-rose-950/50 dark:text-rose-300">
              {syncError}
            </div>
          )}

          {/* Account Authentication Section */}
          {!hasToken ? (
            <div className="space-y-4">
              {envStatus.supported ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-5 text-center dark:border-slate-800 dark:bg-slate-950/50">
                  <p className="text-sm font-medium text-slate-900 dark:text-white">
                    Conecte sua conta Google para sincronizar o cronograma
                  </p>
                  <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
                    Visualize compromissos da sua agenda e envie suas metas semanais com lembretes automáticos.
                  </p>

                  <div className="mt-4 flex justify-center">
                    <button
                      type="button"
                      onClick={onSignIn}
                      disabled={isLoggingIn}
                      className="gsi-material-button"
                    >
                      <div className="gsi-material-button-state" />
                      <div className="gsi-material-button-content-wrapper">
                        <div className="gsi-material-button-icon">
                          <svg
                            version="1.1"
                            xmlns="http://www.w3.org/2000/svg"
                            viewBox="0 0 48 48"
                            style={{ display: 'block' }}
                          >
                            <path
                              fill="#EA4335"
                              d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                            />
                            <path
                              fill="#4285F4"
                              d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                            />
                            <path
                              fill="#FBBC05"
                              d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                            />
                            <path
                              fill="#34A853"
                              d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                            />
                            <path fill="none" d="M0 0h48v48H0z" />
                          </svg>
                        </div>
                        <span className="gsi-material-button-contents">
                          {isLoggingIn ? 'Conectando...' : 'Sign in with Google'}
                        </span>
                      </div>
                    </button>
                  </div>
                </div>
              ) : (
                <div className="rounded-xl border border-amber-200 bg-amber-50/80 p-4 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/30 dark:text-amber-200 space-y-2">
                  <div className="flex items-start gap-2">
                    <Info className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" />
                    <div className="space-y-1">
                      <p className="font-semibold">
                        Importação direta para o Google Agenda no celular
                      </p>
                      <p className="leading-relaxed text-amber-800 dark:text-amber-300">
                        {envStatus.reason}
                      </p>
                    </div>
                  </div>
                  <div className="pt-1">
                    <a
                      href="https://ais-pre-gesysf52ky2u7f37yr6sdp-911823166382.us-east1.run.app"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 font-semibold text-blue-700 hover:underline dark:text-blue-400"
                    >
                      <ExternalLink className="h-3.5 w-3.5" />
                      <span>Ou abrir versão Web no navegador para sincronizar online</span>
                    </a>
                  </div>
                </div>
              )}

              {/* Universal Offline .ICS Export (Works in APK, HTML file, and Web) */}
              <div className="rounded-xl border border-slate-200 bg-white p-4 space-y-3 dark:border-slate-800 dark:bg-slate-900/70">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Enviar para Google Agenda / Calendário do celular (.ics)
                  </h3>
                  <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                    Funciona offline no APK, no arquivo HTML e em qualquer aparelho. Ao abrir o arquivo baixado, o Google Agenda cria os eventos com alerta de 15 min antes.
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Horário inicial dos estudos
                    </label>
                    <select
                      value={startHour}
                      onChange={(e) => setStartHour(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {[6, 7, 8, 9, 13, 14, 18, 19, 20, 21].map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Duração padrão por cartão
                    </label>
                    <select
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value={30}>30 minutos</option>
                      <option value={45}>45 minutos</option>
                      <option value={50}>50 minutos</option>
                      <option value={60}>60 minutos</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={actionableWeekCards.length === 0}
                    onClick={() => handleExportIcs('week')}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>Exportar esta semana ({actionableWeekCards.length})</span>
                  </button>

                  <button
                    type="button"
                    disabled={actionableAllCards.length === 0}
                    onClick={() => handleExportIcs('all')}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-xs font-medium text-slate-800 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700 cursor-pointer"
                  >
                    <Calendar className="h-3.5 w-3.5 text-blue-600 dark:text-blue-400" />
                    <span>Cronograma completo ({actionableAllCards.length})</span>
                  </button>
                </div>
              </div>
            </div>
          ) : (
            <>
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-slate-200 bg-slate-50 px-4 py-3 dark:border-slate-800 dark:bg-slate-800/60">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-400">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Conectado ao Google Calendar</span>
                  </div>
                  <p className="mt-0.5 truncate text-xs text-slate-600 dark:text-slate-300">
                    {user?.email || user?.displayName || 'Conta Google conectada'}
                  </p>
                </div>

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={onRefreshEvents}
                    disabled={isSyncing}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-100 disabled:opacity-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 dark:hover:bg-slate-800 cursor-pointer"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin' : ''}`} />
                    <span>Atualizar</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex items-center gap-1 rounded-lg border border-slate-200 bg-white px-3 py-1.5 text-xs font-medium text-slate-600 hover:text-rose-600 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300 dark:hover:text-rose-400 cursor-pointer"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    <span>Sair</span>
                  </button>
                </div>
              </div>

              {/* Sync Configuration for Current Week */}
              <div className="rounded-xl border border-slate-200 p-4 space-y-4 dark:border-slate-800">
                <div>
                  <h3 className="text-sm font-semibold text-slate-900 dark:text-white">
                    Enviar semana selecionada para a agenda
                  </h3>
                  <p className="text-xs text-slate-500 dark:text-slate-400">
                    {weekLabel} ({actionableWeekCards.length} atividades)
                  </p>
                </div>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Horário inicial dos estudos
                    </label>
                    <select
                      value={startHour}
                      onChange={(e) => setStartHour(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      {[6, 7, 8, 9, 13, 14, 18, 19, 20, 21].map((h) => (
                        <option key={h} value={h}>
                          {String(h).padStart(2, '0')}:00
                        </option>
                      ))}
                    </select>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-slate-700 dark:text-slate-300">
                      Duração padrão por cartão
                    </label>
                    <select
                      value={durationMinutes}
                      onChange={(e) => setDurationMinutes(Number(e.target.value))}
                      className="h-9 w-full rounded-lg border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                    >
                      <option value={30}>30 minutos</option>
                      <option value={45}>45 minutos</option>
                      <option value={50}>50 minutos</option>
                      <option value={60}>60 minutos</option>
                    </select>
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2 pt-1">
                  <button
                    type="button"
                    disabled={isSyncing || actionableWeekCards.length === 0}
                    onClick={() =>
                      setPendingAction({
                        type: 'sync_week',
                        cardsToSync: actionableWeekCards,
                        startHour,
                        durationMinutes,
                      })
                    }
                    className="inline-flex items-center gap-1.5 rounded-lg bg-blue-600 px-4 py-2 text-xs font-medium text-white hover:bg-blue-700 disabled:opacity-50 dark:bg-blue-500 dark:hover:bg-blue-600 cursor-pointer"
                  >
                    <Calendar className="h-3.5 w-3.5" />
                    <span>
                      Sincronizar {actionableWeekCards.length} atividade(s) desta semana
                    </span>
                  </button>

                  {syncedEventsInWeek.length > 0 && (
                    <button
                      type="button"
                      disabled={isSyncing}
                      onClick={() =>
                        setPendingAction({
                          type: 'delete_synced',
                          eventIds: syncedEventsInWeek.map((e) => e.id),
                        })
                      }
                      className="inline-flex items-center gap-1.5 rounded-lg border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-medium text-rose-700 hover:bg-rose-100 dark:border-rose-900 dark:bg-rose-950/40 dark:text-rose-300 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>Remover {syncedEventsInWeek.length} sincronizado(s)</span>
                    </button>
                  )}
                </div>
              </div>

              {/* Mandatory Explicit Confirmation Dialog for Workspace Mutation */}
              {pendingAction && (
                <div className="rounded-xl border border-amber-300 bg-amber-50 p-4 dark:border-amber-800 dark:bg-amber-950/40">
                  <h4 className="text-sm font-semibold text-amber-900 dark:text-amber-200">
                    Confirmar alteração no Google Calendar
                  </h4>
                  {pendingAction.type === 'sync_week' ? (
                    <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                      Esta ação criará ou atualizará{' '}
                      <strong className="font-semibold">
                        {pendingAction.cardsToSync.length} evento(s)
                      </strong>{' '}
                      na sua agenda principal do Google Calendar a partir das{' '}
                      {String(pendingAction.startHour).padStart(2, '0')}:00. Deseja prosseguir?
                    </p>
                  ) : (
                    <p className="mt-1 text-xs text-amber-800 dark:text-amber-300">
                      Tem certeza que deseja excluir{' '}
                      <strong className="font-semibold">
                        {pendingAction.eventIds.length} evento(s)
                      </strong>{' '}
                      sincronizado(s) do seu Google Calendar? Esta ação não pode ser desfeita.
                    </p>
                  )}
                  <div className="mt-3 flex items-center justify-end gap-2">
                    <button
                      type="button"
                      onClick={() => setPendingAction(null)}
                      className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs font-medium text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200 cursor-pointer"
                    >
                      Cancelar
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        if (pendingAction.type === 'sync_week') {
                          onConfirmSyncWeek(
                            pendingAction.startHour,
                            pendingAction.durationMinutes
                          );
                        } else {
                          onConfirmDeleteSyncedEvents(pendingAction.eventIds);
                        }
                        setPendingAction(null);
                      }}
                      className="rounded-lg bg-blue-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-blue-700 cursor-pointer"
                    >
                      Confirmar
                    </button>
                  </div>
                </div>
              )}

              {/* Events List for Current Week */}
              <div className="space-y-2">
                <h3 className="text-xs font-semibold text-slate-700 dark:text-slate-300">
                  Eventos na sua agenda nesta semana ({calendarEvents.length})
                </h3>
                {calendarEvents.length === 0 ? (
                  <p className="rounded-lg border border-dashed border-slate-200 p-4 text-center text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
                    Nenhum evento encontrado no Google Calendar para esta semana.
                  </p>
                ) : (
                  <div className="max-h-48 overflow-y-auto divide-y divide-slate-100 rounded-lg border border-slate-200 dark:divide-slate-800 dark:border-slate-800">
                    {calendarEvents.map((ev) => {
                      const rawStart = ev.start?.dateTime || ev.start?.date || '';
                      const dateStr = rawStart.slice(0, 10);
                      const timeStr = ev.start?.dateTime
                        ? new Date(ev.start.dateTime).toLocaleTimeString('pt-BR', {
                            hour: '2-digit',
                            minute: '2-digit',
                          })
                        : 'Dia todo';
                      return (
                        <div
                          key={ev.id}
                          className="flex items-center justify-between gap-2 px-3 py-2 text-xs"
                        >
                          <div className="min-w-0">
                            <p className="truncate font-medium text-slate-800 dark:text-slate-100">
                              {ev.summary || '(Sem título)'}
                            </p>
                            <p className="font-mono-tabular text-[11px] text-slate-500 dark:text-slate-400">
                              {dateStr ? formatDateFull(dateStr) : ''} · {timeStr}
                            </p>
                          </div>
                          {ev.htmlLink && (
                            <a
                              href={ev.htmlLink}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 shrink-0"
                              title="Abrir no Google Calendar"
                            >
                              <ExternalLink className="h-3.5 w-3.5" />
                            </a>
                          )}
                        </div>
                      );
                    })}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
