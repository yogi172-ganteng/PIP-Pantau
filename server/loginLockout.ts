export interface LockStatusResult {
  locked: boolean;
  remainingSeconds: number;
  failedAttempts: number;
  maxAttempts: number;
}

interface AttemptEntry {
  failedAttempts: number;
  lockedUntil: number;
  lastUpdatedAt: number;
}

export const MAX_FAILED_ATTEMPTS = 5;
export const LOCKOUT_DURATION_MS = 5 * 60 * 1000;
export const MAX_STORE_ENTRIES = 10_000;

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeLoginEmail(rawEmail: unknown): string | null {
  if (typeof rawEmail !== 'string') {
    return null;
  }
  const normalized = rawEmail.trim().toLowerCase();
  if (!normalized || normalized.length > 254 || !EMAIL_PATTERN.test(normalized)) {
    return null;
  }
  return normalized;
}

export class LoginAttemptStore {
  private readonly store = new Map<string, AttemptEntry>();
  private readonly maxEntries: number;
  private readonly maxFailedAttempts: number;
  private readonly lockoutDurationMs: number;

  constructor(options?: {
    maxEntries?: number;
    maxFailedAttempts?: number;
    lockoutDurationMs?: number;
  }) {
    this.maxEntries = options?.maxEntries ?? MAX_STORE_ENTRIES;
    this.maxFailedAttempts = options?.maxFailedAttempts ?? MAX_FAILED_ATTEMPTS;
    this.lockoutDurationMs = options?.lockoutDurationMs ?? LOCKOUT_DURATION_MS;
  }

  get size(): number {
    return this.store.size;
  }

  private pruneIfExpired(email: string, now: number): AttemptEntry | undefined {
    const entry = this.store.get(email);
    if (!entry) {
      return undefined;
    }
    if (entry.lockedUntil > 0 && now >= entry.lockedUntil) {
      this.store.delete(email);
      return undefined;
    }
    return entry;
  }

  private enforceCapacity(now: number): void {
    if (this.store.size < this.maxEntries) {
      return;
    }
    for (const [key, value] of this.store.entries()) {
      if (value.lockedUntil > 0 && now >= value.lockedUntil) {
        this.store.delete(key);
      }
    }
    while (this.store.size >= this.maxEntries) {
      const oldestKey = this.store.keys().next().value;
      if (!oldestKey) {
        break;
      }
      this.store.delete(oldestKey);
    }
  }

  getStatus(email: string, now = Date.now()): LockStatusResult {
    const entry = this.pruneIfExpired(email, now);
    if (!entry) {
      return {
        locked: false,
        remainingSeconds: 0,
        failedAttempts: 0,
        maxAttempts: this.maxFailedAttempts,
      };
    }

    if (entry.lockedUntil > now) {
      const remainingSeconds = Math.max(1, Math.ceil((entry.lockedUntil - now) / 1000));
      return {
        locked: true,
        remainingSeconds,
        failedAttempts: entry.failedAttempts,
        maxAttempts: this.maxFailedAttempts,
      };
    }

    return {
      locked: false,
      remainingSeconds: 0,
      failedAttempts: entry.failedAttempts,
      maxAttempts: this.maxFailedAttempts,
    };
  }

  recordFailure(email: string, now = Date.now()): LockStatusResult {
    const existing = this.pruneIfExpired(email, now);
    if (existing && existing.lockedUntil > now) {
      return this.getStatus(email, now);
    }

    const nextAttempts = (existing?.failedAttempts ?? 0) + 1;
    const isNowLocked = nextAttempts >= this.maxFailedAttempts;
    const lockedUntil = isNowLocked ? now + this.lockoutDurationMs : 0;

    if (!existing) {
      this.enforceCapacity(now);
    } else {
      this.store.delete(email);
    }

    this.store.set(email, {
      failedAttempts: nextAttempts,
      lockedUntil,
      lastUpdatedAt: now,
    });

    return {
      locked: isNowLocked,
      remainingSeconds: isNowLocked ? Math.ceil(this.lockoutDurationMs / 1000) : 0,
      failedAttempts: nextAttempts,
      maxAttempts: this.maxFailedAttempts,
    };
  }

  clear(email: string): void {
    this.store.delete(email);
  }
}
