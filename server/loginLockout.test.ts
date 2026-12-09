import test from 'node:test';
import assert from 'node:assert/strict';
import { normalizeLoginEmail } from './loginLockout';

test('normalizeLoginEmail validates and normalizes email strings', () => {
  assert.equal(normalizeLoginEmail('  Yogi@Example.COM '), 'yogi@example.com');
  assert.equal(normalizeLoginEmail('invalid-email'), null);
  assert.equal(normalizeLoginEmail(''), null);
  assert.equal(normalizeLoginEmail(12345), null);
});
