import test from 'node:test';
import assert from 'node:assert/strict';
import {
  isSameProfile,
  PROFILE_CACHE_KEY,
  readCachedProfile,
  readStoredSessionUserId,
  type StorageLike,
  writeCachedProfile,
} from './profileCache';
import type { UserProfile } from './types';

function makeMemoryStorage(initial: Record<string, string> = {}): StorageLike & { data: Map<string, string> } {
  const data = new Map(Object.entries(initial));
  return {
    data,
    get length() {
      return data.size;
    },
    key(index: number) {
      return Array.from(data.keys())[index] ?? null;
    },
    getItem(key: string) {
      return data.get(key) ?? null;
    },
    setItem(key: string, value: string) {
      data.set(key, value);
    },
    removeItem(key: string) {
      data.delete(key);
    },
  };
}

function makeProfile(overrides: Partial<UserProfile> = {}): UserProfile {
  return {
    uid: 'user-1',
    email: 'admin@smk.sch.id',
    displayName: 'Admin PIP',
    role: 'admin',
    assignedClass: '',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('readStoredSessionUserId membaca user.id dari key sb-*-auth-token dan tahan data rusak', () => {
  assert.equal(readStoredSessionUserId(null), null);
  assert.equal(readStoredSessionUserId(makeMemoryStorage()), null);
  assert.equal(
    readStoredSessionUserId(makeMemoryStorage({ 'sb-abc-auth-token': '{rusak' })),
    null,
  );
  assert.equal(
    readStoredSessionUserId(makeMemoryStorage({ 'other-key': JSON.stringify({ user: { id: 'x' } }) })),
    null,
  );
  assert.equal(
    readStoredSessionUserId(makeMemoryStorage({ 'sb-abc-auth-token': JSON.stringify({ user: { id: 'user-1' } }) })),
    'user-1',
  );
});

test('readCachedProfile dan writeCachedProfile memvalidasi uid, role, dan menghapus cache', () => {
  const storage = makeMemoryStorage();
  const profile = makeProfile();

  writeCachedProfile(profile, storage);
  assert.deepEqual(readCachedProfile('user-1', storage), profile);
  assert.equal(readCachedProfile('user-2', storage), null);

  storage.setItem(PROFILE_CACHE_KEY, JSON.stringify({ ...profile, role: 'superadmin' }));
  assert.equal(readCachedProfile('user-1', storage), null);

  storage.setItem(PROFILE_CACHE_KEY, '{bukan-json');
  assert.equal(readCachedProfile('user-1', storage), null);

  writeCachedProfile(null, storage);
  assert.equal(storage.getItem(PROFILE_CACHE_KEY), null);
});

test('isSameProfile mendeteksi perubahan field penting dan mengabaikan referensi baru identik', () => {
  const base = makeProfile();
  assert.equal(isSameProfile(null, base), false);
  assert.equal(isSameProfile(base, { ...base }), true);
  assert.equal(isSameProfile(base, { ...base, role: 'wali_kelas' }), false);
  assert.equal(isSameProfile(base, { ...base, displayName: 'Nama Baru' }), false);
  assert.equal(isSameProfile(base, { ...base, updatedAt: '2026-02-01T00:00:00.000Z' }), false);
});
