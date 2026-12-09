import test from 'node:test';
import assert from 'node:assert/strict';
import { resolveCallerAdmin } from './authApi.ts';

test('resolveCallerAdmin hanya menerima profil admin', () => {
  assert.equal(resolveCallerAdmin('admin', 'guru@smk.belajar.id', true), true);
  assert.equal(resolveCallerAdmin('admin', 'guru@smk.belajar.id', false), true);
  assert.equal(resolveCallerAdmin('wali_kelas', 'guru@smk.belajar.id', true), false);
  assert.equal(resolveCallerAdmin('kepala_smk', 'kepala@smk.belajar.id', true), false);
  // Daftar bootstrap kosong: email mana pun tidak otomatis menjadi admin.
  assert.equal(resolveCallerAdmin(undefined, 'yogirananto@gmail.com', true), false);
  assert.equal(resolveCallerAdmin(null, null, false), false);
});
