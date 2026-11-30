import test from 'node:test';
import assert from 'node:assert/strict';
import {
  LOCKOUT_DURATION_MS,
  LoginAttemptStore,
  MAX_FAILED_ATTEMPTS,
  normalizeLoginEmail,
} from './loginLockout';

test('normalizeLoginEmail validates and normalizes email strings', () => {
  assert.equal(normalizeLoginEmail('  Yogi@Example.COM '), 'yogi@example.com');
  assert.equal(normalizeLoginEmail('invalid-email'), null);
  assert.equal(normalizeLoginEmail(''), null);
  assert.equal(normalizeLoginEmail(12345), null);
});

test('LoginAttemptStore locks after 5 consecutive failures and expires after 5 minutes', () => {
  const store = new LoginAttemptStore();
  const email = 'staf@smkmaritim.sch.id';
  const t0 = 1_000_000;

  for (let i = 1; i < MAX_FAILED_ATTEMPTS; i += 1) {
    const res = store.recordFailure(email, t0 + i * 1000);
    assert.equal(res.locked, false);
    assert.equal(res.failedAttempts, i);
  }

  const locked = store.recordFailure(email, t0 + 5000);
  assert.equal(locked.locked, true);
  assert.equal(locked.remainingSeconds, 300);
  assert.equal(locked.failedAttempts, 5);

  const midStatus = store.getStatus(email, t0 + 5000 + 120_000);
  assert.equal(midStatus.locked, true);
  assert.equal(midStatus.remainingSeconds, 180);

  const afterExpiry = store.getStatus(email, t0 + 5000 + LOCKOUT_DURATION_MS);
  assert.equal(afterExpiry.locked, false);
  assert.equal(afterExpiry.failedAttempts, 0);
});

test('LoginAttemptStore clear resets attempts and capacity cap evicts oldest', () => {
  const store = new LoginAttemptStore({ maxEntries: 2 });
  store.recordFailure('a@test.com', 100);
  store.recordFailure('b@test.com', 200);
  store.recordFailure('c@test.com', 300);

  assert.equal(store.size, 2);
  assert.equal(store.getStatus('a@test.com', 350).failedAttempts, 0);
  store.clear('b@test.com');
  assert.equal(store.getStatus('b@test.com', 350).failedAttempts, 0);
});
