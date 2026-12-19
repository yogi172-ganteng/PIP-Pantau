import test from 'node:test';
import assert from 'node:assert/strict';
import { handleCreateStaff, mapCreateUserError, resolveCallerAdmin } from './authApi.ts';
import type { ApiResponse } from './http.ts';

function makeMockRes() {
  let statusCode = 0;
  let jsonBody: unknown = null;
  const res: ApiResponse = {
    status(code) {
      statusCode = code;
      return res;
    },
    json(body) {
      jsonBody = body;
      return res;
    },
  };
  return { res, getStatus: () => statusCode, getBody: () => jsonBody };
}

test('resolveCallerAdmin hanya menerima profil admin', () => {
  assert.equal(resolveCallerAdmin('admin', 'guru@smk.belajar.id', true), true);
  assert.equal(resolveCallerAdmin('admin', 'guru@smk.belajar.id', false), true);
  assert.equal(resolveCallerAdmin('wali_kelas', 'guru@smk.belajar.id', true), false);
  assert.equal(resolveCallerAdmin('kepala_smk', 'kepala@smk.belajar.id', true), false);
  // Daftar bootstrap kosong: email mana pun tidak otomatis menjadi admin.
  assert.equal(resolveCallerAdmin(undefined, 'yogirananto@gmail.com', true), false);
  assert.equal(resolveCallerAdmin(null, null, false), false);
});

test('mapCreateUserError memetakan error Supabase Auth secara tepat', () => {
  assert.equal(mapCreateUserError({ code: 'email_exists', message: 'User exists' })?.status, 409);
  assert.equal(
    mapCreateUserError({ message: 'A user with this email address has already been registered' })?.status,
    409,
  );
  assert.equal(mapCreateUserError({ code: 'email_provider_disabled' })?.status, 400);
  assert.equal(mapCreateUserError({ message: 'Signups are disabled' })?.status, 400);
  assert.equal(mapCreateUserError({ code: 'weak_password' })?.status, 400);
  assert.equal(mapCreateUserError(new Error('network timeout')), null);
});

test('handleCreateStaff menolak request tidak sah sebelum menyentuh Supabase', async () => {
  const wrongMethod = makeMockRes();
  await handleCreateStaff({ method: 'GET', headers: {} }, wrongMethod.res);
  assert.equal(wrongMethod.getStatus(), 405);

  const noToken = makeMockRes();
  await handleCreateStaff({ method: 'POST', headers: {}, body: {} }, noToken.res);
  assert.equal(noToken.getStatus(), 401);

  const missingClass = makeMockRes();
  await handleCreateStaff(
    {
      method: 'POST',
      headers: { authorization: 'Bearer fake-token' },
      body: {
        email: 'wali@sekolah.sch.id',
        password: 'password123',
        displayName: 'Wali Kelas',
        role: 'wali_kelas',
        assignedClass: '',
      },
    },
    missingClass.res,
  );
  assert.equal(missingClass.getStatus(), 400);
});
