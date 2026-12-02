import assert from 'node:assert/strict';

type AuthContext = {
  uid: string;
  emailVerified: boolean;
} | null;

const SERVER_TIME = '__SERVER_TIME__';

function isValidId(id: unknown): id is string {
  return typeof id === 'string' && id.length >= 1 && id.length <= 128 && /^[a-zA-Z0-9_-]+$/.test(id);
}

function hasOnly(keys: string[], allowed: string[]): boolean {
  return keys.every((k) => allowed.includes(k));
}

function hasAll(keys: string[], required: string[]): boolean {
  return required.every((k) => keys.includes(k));
}

function canWriteUserProfile(
  auth: AuthContext,
  userId: string,
  incoming: Record<string, unknown>,
  existing: Record<string, unknown> | null
): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId || !isValidId(userId)) return false;
  const keys = Object.keys(incoming);
  if (
    !hasAll(keys, ['userId', 'email', 'displayName', 'activeScheduleId', 'theme', 'createdAt', 'updatedAt']) ||
    !hasOnly(keys, ['userId', 'email', 'displayName', 'activeScheduleId', 'theme', 'notifSettings', 'createdAt', 'updatedAt'])
  ) {
    return false;
  }
  if (!isValidId(incoming.userId) || incoming.userId !== userId || incoming.userId !== auth.uid) return false;
  if (typeof incoming.email !== 'string' || incoming.email.length > 254) return false;
  if (typeof incoming.displayName !== 'string' || incoming.displayName.length > 120) return false;
  if (!isValidId(incoming.activeScheduleId)) return false;
  if (incoming.theme !== 'light' && incoming.theme !== 'dark') return false;
  if (!existing) {
    return incoming.createdAt === SERVER_TIME && incoming.updatedAt === SERVER_TIME;
  }
  return (
    incoming.userId === existing.userId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === SERVER_TIME
  );
}

function canWriteSchedule(
  auth: AuthContext,
  userId: string,
  scheduleId: string,
  parentExists: boolean,
  incoming: Record<string, unknown>,
  existing: Record<string, unknown> | null
): boolean {
  if (!auth || !auth.emailVerified || auth.uid !== userId || !parentExists) return false;
  if (!isValidId(userId) || !isValidId(scheduleId)) return false;
  const keys = Object.keys(incoming);
  if (
    !hasAll(keys, ['id', 'ownerId', 'title', 'cards', 'simulados', 'sessionLogs', 'createdAt', 'updatedAt']) ||
    !hasOnly(keys, [
      'id',
      'ownerId',
      'title',
      'anchorDate',
      'isDefaultTemplate',
      'isExampleTemplate',
      'cards',
      'simulados',
      'sessionLogs',
      'customDisciplines',
      'createdAt',
      'updatedAt',
    ])
  ) {
    return false;
  }
  if (incoming.id !== scheduleId || incoming.ownerId !== userId || incoming.ownerId !== auth.uid) return false;
  if (typeof incoming.title !== 'string' || incoming.title.length < 1 || incoming.title.length > 120) return false;
  if (!Array.isArray(incoming.cards) || incoming.cards.length > 2000) return false;
  if (!Array.isArray(incoming.simulados) || incoming.simulados.length > 500) return false;
  if (!Array.isArray(incoming.sessionLogs) || incoming.sessionLogs.length > 5000) return false;
  if (!existing) {
    return incoming.createdAt === SERVER_TIME && incoming.updatedAt === SERVER_TIME;
  }
  return (
    incoming.id === existing.id &&
    incoming.ownerId === existing.ownerId &&
    incoming.createdAt === existing.createdAt &&
    incoming.updatedAt === SERVER_TIME
  );
}

const validUser = {
  userId: 'uid1',
  email: 'estudante@gmail.com',
  displayName: 'Estudante',
  activeScheduleId: 'sched-1',
  theme: 'light',
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

const validSched = {
  id: 'sched-1',
  ownerId: 'uid1',
  title: 'SEDUC-MA',
  cards: [],
  simulados: [],
  sessionLogs: [],
  createdAt: SERVER_TIME,
  updatedAt: SERVER_TIME,
};

assert.equal(canWriteUserProfile({ uid: 'uid1', emailVerified: true }, 'uid1', validUser, null), true);
assert.equal(canWriteSchedule({ uid: 'uid1', emailVerified: true }, 'uid1', 'sched-1', true, validSched, null), true);

// Dirty Dozen adversarial rejections
assert.equal(canWriteUserProfile(null, 'uid1', validUser, null), false, '1. Unauthenticated');
assert.equal(canWriteUserProfile({ uid: 'uid1', emailVerified: false }, 'uid1', validUser, null), false, '2. Unverified');
assert.equal(canWriteUserProfile({ uid: 'uid2', emailVerified: true }, 'uid1', validUser, null), false, '3/4. Cross-user');
assert.equal(canWriteSchedule({ uid: 'uid1', emailVerified: true }, 'uid1', 'sched-1', true, { ...validSched, ownerId: 'uid2' }, null), false, '5. Spoofed owner');
assert.equal(canWriteUserProfile({ uid: 'uid1', emailVerified: true }, 'uid1', { ...validUser, isAdmin: true }, null), false, '6. Ghost field');
assert.equal(canWriteSchedule({ uid: 'uid1', emailVerified: true }, 'uid1', 'sched-1', true, { ...validSched, id: 'other' }, null), false, '7. ID mismatch');
assert.equal(canWriteSchedule({ uid: 'uid1', emailVerified: true }, 'uid1', 'bad$id', true, { ...validSched, id: 'bad$id' }, null), false, '8. Invalid ID');
assert.equal(canWriteUserProfile({ uid: 'uid1', emailVerified: true }, 'uid1', { ...validUser, createdAt: '2026-01-01' }, null), false, '9. Client timestamp');
assert.equal(canWriteSchedule({ uid: 'uid1', emailVerified: true }, 'uid1', 'sched-1', true, { ...validSched, createdAt: 'tampered' }, validSched), false, '10. Immutable createdAt');
assert.equal(canWriteSchedule({ uid: 'uid1', emailVerified: true }, 'uid1', 'sched-1', true, { ...validSched, cards: 'not-array' }, null), false, '11. Value poisoning');
assert.equal(canWriteSchedule({ uid: 'uid1', emailVerified: true }, 'uid1', 'sched-1', false, validSched, null), false, '12. Orphaned subcollection');

console.log('All 12 Dirty Dozen security spec assertions passed.');
