import { UserProfile, UserRole } from './types';

export const PROFILE_CACHE_KEY = 'pip_cached_profile_v1';
const VALID_ROLES = new Set<UserRole>(['admin', 'kepala_smk', 'wali_kelas', 'pending']);

export interface StorageLike {
  readonly length: number;
  key(index: number): string | null;
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

function getDefaultStorage(): StorageLike | null {
  try {
    return typeof window !== 'undefined' ? window.localStorage : null;
  } catch {
    return null;
  }
}

export function readStoredSessionUserId(storage: StorageLike | null = getDefaultStorage()): string | null {
  if (!storage) return null;
  try {
    for (let i = 0; i < storage.length; i += 1) {
      const key = storage.key(i);
      if (!key || !key.startsWith('sb-') || !key.endsWith('-auth-token')) continue;
      const raw = storage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { user?: { id?: unknown } };
      if (typeof parsed?.user?.id === 'string' && parsed.user.id.length > 0) {
        return parsed.user.id;
      }
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia atau isi rusak.
  }
  return null;
}

export function readCachedProfile(
  expectedUid: string | null,
  storage: StorageLike | null = getDefaultStorage(),
): UserProfile | null {
  if (!expectedUid || !storage) return null;
  try {
    const raw = storage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (
      parsed.uid !== expectedUid ||
      typeof parsed.email !== 'string' ||
      typeof parsed.displayName !== 'string' ||
      typeof parsed.assignedClass !== 'string' ||
      !parsed.role ||
      !VALID_ROLES.has(parsed.role)
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName,
      role: parsed.role,
      assignedClass: parsed.assignedClass,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

export function writeCachedProfile(
  next: UserProfile | null,
  storage: StorageLike | null = getDefaultStorage(),
): void {
  if (!storage) return;
  try {
    if (!next) {
      storage.removeItem(PROFILE_CACHE_KEY);
    } else {
      storage.setItem(PROFILE_CACHE_KEY, JSON.stringify(next));
    }
  } catch {
    // Abaikan jika penyimpanan browser penuh atau diblokir.
  }
}

export function isSameProfile(a: UserProfile | null, b: UserProfile): boolean {
  return (
    a !== null &&
    a.uid === b.uid &&
    a.email === b.email &&
    a.displayName === b.displayName &&
    a.role === b.role &&
    a.assignedClass === b.assignedClass &&
    a.updatedAt === b.updatedAt
  );
}
