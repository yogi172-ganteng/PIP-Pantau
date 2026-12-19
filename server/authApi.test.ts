import test from 'node:test';
import assert from 'node:assert/strict';
import { handleCreateStaff, handleLogin, mapCreateUserError, resolveCallerAdmin } from './authApi.ts';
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

test('handleLogin menangani terkunci, sandi salah, email belum terverifikasi, dan sukses', async () => {
  const makeDeps = (options: {
    statusRow?: Record<string, unknown>;
    failureRow?: Record<string, unknown>;
    signInResult: { data: { session: Record<string, unknown> | null }; error: unknown };
  }) => {
    const calls: string[] = [];
    return {
      calls,
      deps: {
        getAdminClient: () =>
          ({
            rpc: async (name: string) => {
              calls.push(name);
              if (name === 'pip_login_status') {
                return {
                  data: options.statusRow ?? { locked: false, remaining_seconds: 0, failed_attempts: 0, max_attempts: 5 },
                  error: null,
                };
              }
              if (name === 'pip_login_failure') {
                return {
                  data: options.failureRow ?? { locked: false, remaining_seconds: 0, failed_attempts: 1, max_attempts: 5 },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
          }) as never,
        createAuthClient: () =>
          ({
            auth: {
              signInWithPassword: async () => {
                calls.push('signInWithPassword');
                return options.signInResult;
              },
            },
          }) as never,
      },
    };
  };

  // 1. Akun sudah terkunci: tidak boleh memanggil signInWithPassword.
  const lockedMock = makeDeps({
    statusRow: { locked: true, remaining_seconds: 120, failed_attempts: 5, max_attempts: 5 },
    signInResult: { data: { session: null }, error: null },
  });
  const lockedRes = makeMockRes();
  await handleLogin(
    { method: 'POST', headers: {}, body: { email: 'user@smk.sch.id', password: 'pw' } },
    lockedRes.res,
    lockedMock.deps,
  );
  assert.equal(lockedRes.getStatus(), 423);
  assert.deepEqual(lockedMock.calls, ['pip_login_status']);

  // 2. Email belum terverifikasi: tidak menambah hitungan gagal.
  const unverifiedMock = makeDeps({
    signInResult: { data: { session: null }, error: { code: 'email_not_confirmed', message: 'Email not confirmed' } },
  });
  const unverifiedRes = makeMockRes();
  await handleLogin(
    { method: 'POST', headers: {}, body: { email: 'user@smk.sch.id', password: 'pw' } },
    unverifiedRes.res,
    unverifiedMock.deps,
  );
  assert.equal(unverifiedRes.getStatus(), 401);
  assert.match(String((unverifiedRes.getBody() as { error: string }).error), /Email belum terverifikasi/);
  assert.deepEqual(unverifiedMock.calls, ['pip_login_status', 'signInWithPassword']);

  // 3. Sandi salah ke-2: balas 401 dengan sisa percobaan.
  const wrongMock = makeDeps({
    failureRow: { locked: false, remaining_seconds: 0, failed_attempts: 2, max_attempts: 5 },
    signInResult: { data: { session: null }, error: { message: 'Invalid login credentials' } },
  });
  const wrongRes = makeMockRes();
  await handleLogin(
    { method: 'POST', headers: {}, body: { email: 'user@smk.sch.id', password: 'salah' } },
    wrongRes.res,
    wrongMock.deps,
  );
  assert.equal(wrongRes.getStatus(), 401);
  assert.match(String((wrongRes.getBody() as { error: string }).error), /Sisa percobaan: 3/);

  // 4. Sandi salah ke-5: kunci akun 423.
  const lockTriggerMock = makeDeps({
    failureRow: { locked: true, remaining_seconds: 300, failed_attempts: 5, max_attempts: 5 },
    signInResult: { data: { session: null }, error: { message: 'Invalid login credentials' } },
  });
  const lockTriggerRes = makeMockRes();
  await handleLogin(
    { method: 'POST', headers: {}, body: { email: 'user@smk.sch.id', password: 'salah' } },
    lockTriggerRes.res,
    lockTriggerMock.deps,
  );
  assert.equal(lockTriggerRes.getStatus(), 423);

  // 5. Login berhasil: hapus counter dan kirim token.
  const okMock = makeDeps({
    signInResult: {
      data: { session: { access_token: 'atk', refresh_token: 'rtk', expires_in: 3600 } },
      error: null,
    },
  });
  const okRes = makeMockRes();
  await handleLogin(
    { method: 'POST', headers: {}, body: { email: 'user@smk.sch.id', password: 'benar' } },
    okRes.res,
    okMock.deps,
  );
  assert.equal(okRes.getStatus(), 200);
  assert.deepEqual(okRes.getBody(), { access_token: 'atk', refresh_token: 'rtk', expires_in: 3600 });
  assert.deepEqual(okMock.calls, ['pip_login_status', 'signInWithPassword', 'pip_login_success']);
});
