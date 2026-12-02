import { User } from 'firebase/auth';
import {
  collection,
  deleteDoc,
  doc,
  getDoc,
  getDocs,
  onSnapshot,
  query,
  serverTimestamp,
  setDoc,
  Timestamp,
  updateDoc,
  where,
} from 'firebase/firestore';
import {
  CustomDiscipline,
  NotificationSettings,
  SimuladoScore,
  StudyCard,
  StudySchedule,
  StudySessionLog,
} from '../types/schedule';
import {
  db,
  FirestoreErrorInfo,
  handleFirestoreError,
  OperationType,
} from './firebaseClient';

export function formatCloudErrorMessage(err: unknown): string {
  const rawMsg = err instanceof Error ? err.message : String(err || '');
  let innerError = rawMsg;
  let path = '';
  let op = '';

  try {
    const parsed = JSON.parse(rawMsg) as Partial<FirestoreErrorInfo>;
    if (parsed && typeof parsed.error === 'string') {
      innerError = parsed.error;
      path = parsed.path || '';
      op = parsed.operationType || '';
    }
  } catch {
    // rawMsg is not JSON
  }

  const lower = innerError.toLowerCase();
  if (lower.includes('quota exceeded')) {
    return 'Limite diário gratuito do banco de dados atingido. A cota é renovada no dia seguinte; seus dados continuam salvos localmente.';
  }
  if (lower.includes('client is offline') || lower.includes('unavailable') || lower.includes('network')) {
    return 'Sem conexão estável com o servidor da nuvem no momento. Verifique sua internet e clique em "Sincronizar agora".';
  }
  if (lower.includes('exceeds the maximum allowed size') || lower.includes('resource-exhausted')) {
    return 'Um dos cronogramas ultrapassou o limite de tamanho por documento (1 MB) na nuvem.';
  }
  if (lower.includes('permission') || lower.includes('insufficient')) {
    const context = [op, path].filter(Boolean).join(' · ');
    return `Permissão recusada na nuvem${context ? ` (${context})` : ''}: ${innerError}`;
  }
  if (lower.includes('not-found') || lower.includes('does not exist')) {
    return `Banco de dados não encontrado na configuração atual (${innerError}). Recarregue a página e tente novamente.`;
  }

  return innerError
    ? `Não foi possível sincronizar agora (${innerError}). Seus dados continuam salvos localmente.`
    : 'Não foi possível sincronizar com a nuvem agora. Seus dados continuam salvos localmente.';
}

export type CloudSyncStatus = 'offline' | 'syncing' | 'synced' | 'error';

export const FIRESTORE_LIMITS = {
  MAX_ID_LENGTH: 128,
  MAX_TITLE_LENGTH: 120,
  MAX_EMAIL_LENGTH: 254,
  MAX_DISPLAY_NAME_LENGTH: 120,
  MAX_CARDS: 2000,
  MAX_SIMULADOS: 500,
  MAX_SESSION_LOGS: 5000,
  MAX_CUSTOM_DISCIPLINES: 200,
  MAX_SNOOZED_DATES: 500,
};

export function sanitizeFirestoreId(raw: string, fallbackPrefix = 'sched'): string {
  const cleaned = (raw || '')
    .trim()
    .replace(/[^a-zA-Z0-9_-]/g, '-')
    .slice(0, FIRESTORE_LIMITS.MAX_ID_LENGTH);
  return cleaned || `${fallbackPrefix}-${Date.now()}`;
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  if (value === null || typeof value !== 'object') return false;
  const proto = Object.getPrototypeOf(value);
  return proto === Object.prototype || proto === null;
}

export function stripUndefinedDeep<T>(value: T): T {
  if (Array.isArray(value)) {
    return value.map((item) => stripUndefinedDeep(item)) as unknown as T;
  }
  if (isPlainObject(value)) {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value)) {
      if (v !== undefined) {
        out[k] = stripUndefinedDeep(v);
      }
    }
    return out as T;
  }
  return value;
}

function sanitizeNotifSettings(settings: NotificationSettings): NotificationSettings {
  const snoozeEntries = Object.entries(settings.snoozedDates || {}).slice(
    0,
    FIRESTORE_LIMITS.MAX_SNOOZED_DATES
  );
  const cleanSnoozes: Record<string, string> = {};
  for (const [k, v] of snoozeEntries) {
    if (typeof k === 'string' && typeof v === 'string') {
      cleanSnoozes[k] = v;
    }
  }
  return {
    enabled: Boolean(settings.enabled),
    browserNotifications: Boolean(settings.browserNotifications),
    autoCheckIntervalMinutes: Math.min(
      1440,
      Math.max(1, Math.round(Number(settings.autoCheckIntervalMinutes) || 15))
    ),
    snoozedDates: cleanSnoozes,
  };
}

function buildUserProfilePayload(
  user: User,
  activeScheduleId: string,
  theme: 'light' | 'dark',
  notifSettings: NotificationSettings,
  isCreate: boolean
): Record<string, unknown> {
  const safeId = sanitizeFirestoreId(user.uid, 'user');
  const safeActiveSchedId = sanitizeFirestoreId(activeScheduleId, 'sched');
  const displayName = (
    user.displayName ||
    user.email?.split('@')[0] ||
    'Estudante'
  )
    .trim()
    .slice(0, FIRESTORE_LIMITS.MAX_DISPLAY_NAME_LENGTH);

  const cleaned = stripUndefinedDeep<Record<string, unknown>>({
    userId: safeId,
    email: (user.email || '').trim().slice(0, FIRESTORE_LIMITS.MAX_EMAIL_LENGTH),
    displayName,
    activeScheduleId: safeActiveSchedId,
    theme: theme === 'dark' ? 'dark' : 'light',
    notifSettings: sanitizeNotifSettings(notifSettings),
  });

  cleaned.updatedAt = serverTimestamp();
  if (isCreate) {
    cleaned.createdAt = serverTimestamp();
  }

  return cleaned;
}

function buildSchedulePayload(
  user: User,
  schedule: StudySchedule,
  isCreate: boolean
): Record<string, unknown> {
  const safeScheduleId = sanitizeFirestoreId(schedule.id, 'sched');
  const safeTitle =
    schedule.title.trim().slice(0, FIRESTORE_LIMITS.MAX_TITLE_LENGTH) || 'Meu Cronograma';
  const safeAnchor =
    schedule.anchorDate && /^\d{4}-\d{2}-\d{2}$/.test(schedule.anchorDate)
      ? schedule.anchorDate
      : undefined;

  const base: Record<string, unknown> = {
    id: safeScheduleId,
    ownerId: user.uid,
    title: safeTitle,
    isDefaultTemplate: Boolean(schedule.isDefaultTemplate),
    isExampleTemplate: Boolean(schedule.isExampleTemplate),
    cards: (schedule.cards || []).slice(0, FIRESTORE_LIMITS.MAX_CARDS),
    simulados: (schedule.simulados || []).slice(0, FIRESTORE_LIMITS.MAX_SIMULADOS),
    sessionLogs: (schedule.sessionLogs || []).slice(0, FIRESTORE_LIMITS.MAX_SESSION_LOGS),
    customDisciplines: (schedule.customDisciplines || []).slice(
      0,
      FIRESTORE_LIMITS.MAX_CUSTOM_DISCIPLINES
    ),
  };

  if (safeAnchor) {
    base.anchorDate = safeAnchor;
  }

  const cleaned = stripUndefinedDeep(base);
  cleaned.updatedAt = serverTimestamp();
  if (isCreate) {
    cleaned.createdAt = serverTimestamp();
  }

  return cleaned;
}

function timestampToIso(val: unknown, fallbackIso: string): string {
  if (val instanceof Timestamp) {
    return val.toDate().toISOString();
  }
  if (typeof val === 'string' && val.trim()) {
    return val;
  }
  return fallbackIso;
}

function parseRemoteSchedule(raw: Record<string, unknown>, fallbackId: string): StudySchedule {
  const nowIso = new Date().toISOString();
  return {
    id: typeof raw.id === 'string' && raw.id ? raw.id : fallbackId,
    title: typeof raw.title === 'string' && raw.title ? raw.title : 'Meu Cronograma',
    anchorDate: typeof raw.anchorDate === 'string' ? raw.anchorDate : undefined,
    isDefaultTemplate: Boolean(raw.isDefaultTemplate),
    isExampleTemplate: Boolean(raw.isExampleTemplate),
    createdAt: timestampToIso(raw.createdAt, nowIso),
    updatedAt: timestampToIso(raw.updatedAt, nowIso),
    cards: Array.isArray(raw.cards) ? (raw.cards as StudyCard[]) : [],
    simulados: Array.isArray(raw.simulados) ? (raw.simulados as SimuladoScore[]) : [],
    sessionLogs: Array.isArray(raw.sessionLogs) ? (raw.sessionLogs as StudySessionLog[]) : [],
    customDisciplines: Array.isArray(raw.customDisciplines)
      ? (raw.customDisciplines as CustomDiscipline[])
      : [],
  };
}

export function scheduleContentSignature(schedule: StudySchedule): string {
  return JSON.stringify(
    stripUndefinedDeep({
      id: sanitizeFirestoreId(schedule.id, 'sched'),
      title: schedule.title.trim().slice(0, FIRESTORE_LIMITS.MAX_TITLE_LENGTH) || 'Meu Cronograma',
      anchorDate:
        schedule.anchorDate && /^\d{4}-\d{2}-\d{2}$/.test(schedule.anchorDate)
          ? schedule.anchorDate
          : null,
      isDefaultTemplate: Boolean(schedule.isDefaultTemplate),
      isExampleTemplate: Boolean(schedule.isExampleTemplate),
      cards: (schedule.cards || []).slice(0, FIRESTORE_LIMITS.MAX_CARDS),
      simulados: (schedule.simulados || []).slice(0, FIRESTORE_LIMITS.MAX_SIMULADOS),
      sessionLogs: (schedule.sessionLogs || []).slice(0, FIRESTORE_LIMITS.MAX_SESSION_LOGS),
      customDisciplines: (schedule.customDisciplines || []).slice(
        0,
        FIRESTORE_LIMITS.MAX_CUSTOM_DISCIPLINES
      ),
    })
  );
}

export async function ensureUserProfileInCloud(
  user: User,
  activeScheduleId: string,
  theme: 'light' | 'dark',
  notifSettings: NotificationSettings
): Promise<boolean> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(
        userRef,
        buildUserProfilePayload(user, activeScheduleId, theme, notifSettings, true)
      );
      return true;
    }
    return false;
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, userPath);
  }
}

export async function syncUserPreferencesToCloud(
  user: User,
  activeScheduleId: string,
  theme: 'light' | 'dark',
  notifSettings: NotificationSettings
): Promise<void> {
  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  try {
    const snap = await getDoc(userRef);
    if (!snap.exists()) {
      await setDoc(
        userRef,
        buildUserProfilePayload(user, activeScheduleId, theme, notifSettings, true)
      );
    } else {
      const payload = buildUserProfilePayload(
        user,
        activeScheduleId,
        theme,
        notifSettings,
        false
      );
      // Do not overwrite userId during updateDoc
      delete payload.userId;
      await updateDoc(userRef, payload);
    }
  } catch (error) {
    handleFirestoreError(error, OperationType.UPDATE, userPath);
  }
}

export async function syncScheduleToCloud(
  user: User,
  schedule: StudySchedule,
  knownRemoteIds: Set<string>
): Promise<string> {
  const safeId = sanitizeFirestoreId(schedule.id, 'sched');
  const normalizedSchedule =
    safeId === schedule.id ? schedule : { ...schedule, id: safeId };
  const path = `users/${user.uid}/schedules/${safeId}`;
  const schedRef = doc(db, 'users', user.uid, 'schedules', safeId);

  try {
    if (knownRemoteIds.has(safeId)) {
      const payload = buildSchedulePayload(user, normalizedSchedule, false);
      delete payload.id;
      delete payload.ownerId;
      await updateDoc(schedRef, payload);
    } else {
      const existingSnap = await getDoc(schedRef);
      if (existingSnap.exists()) {
        const payload = buildSchedulePayload(user, normalizedSchedule, false);
        delete payload.id;
        delete payload.ownerId;
        await updateDoc(schedRef, payload);
      } else {
        await setDoc(schedRef, buildSchedulePayload(user, normalizedSchedule, true));
      }
      knownRemoteIds.add(safeId);
    }
    return scheduleContentSignature(normalizedSchedule);
  } catch (error) {
    handleFirestoreError(error, OperationType.WRITE, path);
  }
}

export async function deleteScheduleFromCloud(
  user: User,
  scheduleId: string,
  knownRemoteIds: Set<string>
): Promise<void> {
  const safeId = sanitizeFirestoreId(scheduleId, 'sched');
  const path = `users/${user.uid}/schedules/${safeId}`;
  try {
    await deleteDoc(doc(db, 'users', user.uid, 'schedules', safeId));
    knownRemoteIds.delete(safeId);
  } catch (error) {
    handleFirestoreError(error, OperationType.DELETE, path);
  }
}

export interface CloudHydrationResult {
  schedules: StudySchedule[];
  activeScheduleId: string;
  theme: 'light' | 'dark';
  notifSettings: NotificationSettings;
  knownRemoteIds: Set<string>;
  syncedSignatures: Map<string, string>;
  uploadedLocalCount: number;
}

export async function hydrateAndMergeCloudData(
  user: User,
  localSchedules: StudySchedule[],
  localActiveId: string,
  localTheme: 'light' | 'dark',
  localNotifSettings: NotificationSettings
): Promise<CloudHydrationResult> {
  const normalizedLocal = localSchedules.map((s) => ({
    ...s,
    id: sanitizeFirestoreId(s.id, 'sched'),
  }));
  const safeLocalActiveId = sanitizeFirestoreId(localActiveId, 'sched');

  const userPath = `users/${user.uid}`;
  const userRef = doc(db, 'users', user.uid);
  const schedulesPath = `users/${user.uid}/schedules`;
  const schedulesQuery = query(
    collection(db, 'users', user.uid, 'schedules'),
    where('ownerId', '==', user.uid)
  );

  let userSnap;
  try {
    userSnap = await getDoc(userRef);
  } catch (error) {
    handleFirestoreError(error, OperationType.GET, userPath);
  }

  let nextTheme = localTheme;
  let nextNotif = localNotifSettings;
  let cloudActiveId = safeLocalActiveId;

  if (!userSnap.exists()) {
    try {
      await setDoc(
        userRef,
        buildUserProfilePayload(user, safeLocalActiveId, localTheme, localNotifSettings, true)
      );
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, userPath);
    }
  } else {
    const uData = userSnap.data() as Record<string, unknown>;
    if (uData.theme === 'light' || uData.theme === 'dark') {
      nextTheme = uData.theme;
    }
    if (uData.notifSettings && typeof uData.notifSettings === 'object') {
      const ns = uData.notifSettings as Partial<NotificationSettings>;
      nextNotif = {
        enabled: ns.enabled ?? localNotifSettings.enabled,
        browserNotifications: ns.browserNotifications ?? localNotifSettings.browserNotifications,
        autoCheckIntervalMinutes:
          ns.autoCheckIntervalMinutes ?? localNotifSettings.autoCheckIntervalMinutes,
        snoozedDates: ns.snoozedDates ?? localNotifSettings.snoozedDates,
      };
    }
    if (typeof uData.activeScheduleId === 'string' && uData.activeScheduleId) {
      cloudActiveId = uData.activeScheduleId;
    }
  }

  let remoteSnap;
  try {
    remoteSnap = await getDocs(schedulesQuery);
  } catch (error) {
    handleFirestoreError(error, OperationType.LIST, schedulesPath);
  }

  const knownRemoteIds = new Set<string>();
  const syncedSignatures = new Map<string, string>();
  const remoteSchedules: StudySchedule[] = [];

  remoteSnap.forEach((docSnap) => {
    const parsed = parseRemoteSchedule(docSnap.data() as Record<string, unknown>, docSnap.id);
    knownRemoteIds.add(parsed.id);
    syncedSignatures.set(parsed.id, scheduleContentSignature(parsed));
    remoteSchedules.push(parsed);
  });

  // Cloud has existing schedules: keep cloud truth for shared IDs; upload any non-example local-only schedules
  if (remoteSchedules.length > 0) {
    const remoteById = new Map(remoteSchedules.map((s) => [s.id, s]));
    const localOnlyCustom = normalizedLocal.filter(
      (s) => !remoteById.has(s.id) && !s.isExampleTemplate
    );

    let uploadedLocalCount = 0;
    for (const localSched of localOnlyCustom) {
      const sig = await syncScheduleToCloud(user, localSched, knownRemoteIds);
      syncedSignatures.set(localSched.id, sig);
      uploadedLocalCount += 1;
    }

    const merged = [...remoteSchedules, ...localOnlyCustom];
    const resolvedActiveId = merged.some((s) => s.id === cloudActiveId)
      ? cloudActiveId
      : merged[0].id;

    if (resolvedActiveId !== cloudActiveId) {
      await syncUserPreferencesToCloud(user, resolvedActiveId, nextTheme, nextNotif);
    }

    return {
      schedules: merged,
      activeScheduleId: resolvedActiveId,
      theme: nextTheme,
      notifSettings: nextNotif,
      knownRemoteIds,
      syncedSignatures,
      uploadedLocalCount,
    };
  }

  // Cloud is empty: upload all current local schedules
  let uploadedLocalCount = 0;
  for (const localSched of normalizedLocal) {
    const sig = await syncScheduleToCloud(user, localSched, knownRemoteIds);
    syncedSignatures.set(localSched.id, sig);
    uploadedLocalCount += 1;
  }

  return {
    schedules: normalizedLocal,
    activeScheduleId: safeLocalActiveId,
    theme: nextTheme,
    notifSettings: nextNotif,
    knownRemoteIds,
    syncedSignatures,
    uploadedLocalCount,
  };
}

export function subscribeToCloudSync(
  user: User,
  onSchedulesSnapshot: (schedules: StudySchedule[]) => void,
  onProfileSnapshot: (profile: {
    activeScheduleId?: string;
    theme?: 'light' | 'dark';
    notifSettings?: NotificationSettings;
  }) => void,
  onError?: (err: unknown) => void
): () => void {
  const userPath = `users/${user.uid}`;
  const schedulesPath = `users/${user.uid}/schedules`;

  const unsubUser = onSnapshot(
    doc(db, 'users', user.uid),
    (docSnap) => {
      if (!docSnap.exists() || docSnap.metadata.hasPendingWrites) return;
      const data = docSnap.data() as Record<string, unknown>;
      onProfileSnapshot({
        activeScheduleId:
          typeof data.activeScheduleId === 'string' ? data.activeScheduleId : undefined,
        theme: data.theme === 'light' || data.theme === 'dark' ? data.theme : undefined,
        notifSettings:
          data.notifSettings && typeof data.notifSettings === 'object'
            ? (data.notifSettings as NotificationSettings)
            : undefined,
      });
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.GET, userPath);
      } catch (structuredErr) {
        onError?.(structuredErr);
      }
    }
  );

  const schedulesQuery = query(
    collection(db, 'users', user.uid, 'schedules'),
    where('ownerId', '==', user.uid)
  );

  const unsubSchedules = onSnapshot(
    schedulesQuery,
    (querySnap) => {
      if (querySnap.metadata.hasPendingWrites) return;
      const list: StudySchedule[] = [];
      querySnap.forEach((docSnap) => {
        list.push(parseRemoteSchedule(docSnap.data() as Record<string, unknown>, docSnap.id));
      });
      onSchedulesSnapshot(list);
    },
    (error) => {
      try {
        handleFirestoreError(error, OperationType.LIST, schedulesPath);
      } catch (structuredErr) {
        onError?.(structuredErr);
      }
    }
  );

  return () => {
    unsubUser();
    unsubSchedules();
  };
}
