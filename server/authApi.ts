import { createClient, type SupabaseClient } from '@supabase/supabase-js';
import { BOOTSTRAPPED_ADMIN_EMAILS } from '../src/pip/types.ts';
import { normalizeLoginEmail } from './loginLockout.ts';
import { readBearerToken, readBodyObject, type ApiRequest, type ApiResponse } from './http.ts';

interface LockStatus {
  locked: boolean;
  remainingSeconds: number;
  failedAttempts: number;
  maxAttempts: number;
}

let cachedAdmin: SupabaseClient | null = null;

function createServiceClient(): SupabaseClient {
  const url = process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) {
    throw new Error('SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib dikonfigurasi di server.');
  }
  return createClient(url, key, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
}

function getAdminClient(): SupabaseClient {
  cachedAdmin ??= createServiceClient();
  return cachedAdmin;
}

function toLockStatus(row: unknown): LockStatus {
  const value = Array.isArray(row) ? row[0] : row;
  const item = (value ?? {}) as Record<string, unknown>;
  return {
    locked: Boolean(item.locked),
    remainingSeconds: Number(item.remaining_seconds) || 0,
    failedAttempts: Number(item.failed_attempts) || 0,
    maxAttempts: Number(item.max_attempts) || 5,
  };
}

function requirePost(req: ApiRequest, res: ApiResponse): boolean {
  if (req.method && req.method !== 'POST') {
    res.status(405).json({ error: 'Metode tidak diizinkan.' });
    return false;
  }
  return true;
}

function invalidEmail(res: ApiResponse): void {
  res.status(400).json({ error: 'Format email tidak valid.' });
}

export function resolveCallerAdmin(
  profileRole: string | null | undefined,
  normalizedEmail: string | null,
  verified: boolean,
): boolean {
  return (
    profileRole === 'admin' ||
    (verified &&
      normalizedEmail !== null &&
      (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(normalizedEmail))
  );
}

export function mapCreateUserError(error: unknown): { status: number; error: string } | null {
  const err = error as { code?: string; message?: string } | null;
  const code = String(err?.code ?? '').toLowerCase();
  const message = String(err?.message ?? '').toLowerCase();
  if (
    code === 'email_exists' ||
    code === 'user_already_exists' ||
    message.includes('already been registered') ||
    message.includes('already registered')
  ) {
    return { status: 409, error: 'Email tersebut sudah terdaftar pada Supabase Auth.' };
  }
  if (code === 'email_provider_disabled' || message.includes('signups are disabled')) {
    return {
      status: 400,
      error: 'Penyedia Email/Password belum aktif di Supabase Dashboard (Authentication > Providers).',
    };
  }
  if (code === 'weak_password' || message.includes('password should be')) {
    return {
      status: 400,
      error: 'Kata sandi tidak memenuhi kebijakan keamanan Supabase Auth.',
    };
  }
  return null;
}

function serverError(res: ApiResponse, error: unknown): void {
  console.error('Auth API error:', error);
  res.status(500).json({ error: 'Layanan autentikasi sedang tidak tersedia.' });
}

export async function handleLoginStatus(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!requirePost(req, res)) return;
  const email = normalizeLoginEmail(readBodyObject(req).email);
  if (!email) {
    invalidEmail(res);
    return;
  }
  try {
    const { data, error } = await getAdminClient().rpc('pip_login_status', { p_email: email });
    if (error) throw error;
    const status = toLockStatus(data);
    res.status(status.locked ? 423 : 200).json(status);
  } catch (error) {
    serverError(res, error);
  }
}

export interface LoginDeps {
  getAdminClient?: () => Pick<SupabaseClient, 'rpc'>;
  createAuthClient?: () => Pick<SupabaseClient, 'auth'>;
}

export async function handleLogin(
  req: ApiRequest,
  res: ApiResponse,
  deps: LoginDeps = {},
): Promise<void> {
  if (!requirePost(req, res)) return;
  const body = readBodyObject(req);
  const email = normalizeLoginEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  if (!email || !password) {
    res.status(400).json({ error: 'Email dan kata sandi wajib diisi.' });
    return;
  }
  try {
    const rpc = (deps.getAdminClient ?? getAdminClient)();
    const before = await rpc.rpc('pip_login_status', { p_email: email });
    if (before.error) throw before.error;
    const status = toLockStatus(before.data);
    if (status.locked) {
      res.status(423).json({ ...status, error: 'Terlalu banyak percobaan gagal.' });
      return;
    }

    // Sign-in menempelkan token pengguna ke client — pakai client sekali pakai agar client service bersama tetap bersih.
    const authClient = (deps.createAuthClient ?? createServiceClient)();
    const { data, error } = await authClient.auth.signInWithPassword({ email, password });
    if (error || !data.session) {
      const authError = error as { code?: string; message?: string } | null;
      const code = String(authError?.code ?? '');
      const message = String(authError?.message ?? '');
      if (code === 'email_not_confirmed' || message.toLowerCase().includes('not confirmed')) {
        res.status(401).json({ error: 'Email belum terverifikasi. Cek kotak masuk email untuk tautan verifikasi.' });
        return;
      }

      const failed = await rpc.rpc('pip_login_failure', { p_email: email });
      if (failed.error) throw failed.error;
      const next = toLockStatus(failed.data);
      if (next.locked) {
        res.status(423).json({ ...next, error: 'Akun dikunci sementara selama 5 menit.' });
        return;
      }
      const remaining = Math.max(0, next.maxAttempts - next.failedAttempts);
      res.status(401).json({
        ...next,
        error: `Email atau kata sandi salah. Sisa percobaan: ${remaining}.`,
      });
      return;
    }

    const { error: clearError } = await rpc.rpc('pip_login_success', { p_email: email });
    if (clearError) throw clearError;

    res.status(200).json({
      access_token: data.session.access_token,
      refresh_token: data.session.refresh_token,
      expires_in: data.session.expires_in,
    });
  } catch (error) {
    serverError(res, error);
  }
}

export async function handleCreateStaff(req: ApiRequest, res: ApiResponse): Promise<void> {
  if (!requirePost(req, res)) return;
  const token = readBearerToken(req);
  if (!token) {
    res.status(401).json({ error: 'Token otorisasi tidak ditemukan.' });
    return;
  }

  const body = readBodyObject(req);
  const email = normalizeLoginEmail(body.email);
  const password = typeof body.password === 'string' ? body.password : '';
  const displayName = typeof body.displayName === 'string' ? body.displayName.trim().slice(0, 120) : '';
  const role = body.role === 'kepala_smk' || body.role === 'wali_kelas' ? body.role : null;
  const assignedClass =
    typeof body.assignedClass === 'string' ? body.assignedClass.trim().slice(0, 40) : '';

  if (!email || password.length < 6 || !displayName || !role) {
    res.status(400).json({ error: 'Data staf tidak lengkap atau kata sandi kurang dari 6 karakter.' });
    return;
  }
  if (role === 'wali_kelas' && !assignedClass) {
    res.status(400).json({ error: 'Wali kelas wajib memiliki kelas binaan.' });
    return;
  }

  try {
    const admin = getAdminClient();
    const { data: callerData, error: callerError } = await admin.auth.getUser(token);
    if (callerError || !callerData.user) {
      res.status(401).json({ error: 'Token admin tidak valid.' });
      return;
    }

    const callerEmail = normalizeLoginEmail(callerData.user.email);
    const verified = Boolean(callerData.user.email_confirmed_at);
    const { data: callerProfile, error: profileError } = await admin
      .from('users')
      .select('role')
      .eq('uid', callerData.user.id)
      .maybeSingle();
    if (profileError) throw profileError;
    const isAdmin = resolveCallerAdmin(callerProfile?.role, callerEmail, verified);
    if (!isAdmin) {
      res.status(403).json({ error: 'Hanya Admin PIP yang dapat membuat akun staf.' });
      return;
    }

    const { data: created, error: createError } = await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
      user_metadata: { display_name: displayName },
    });
    if (createError || !created.user) {
      const mapped = mapCreateUserError(createError);
      if (mapped) {
        res.status(mapped.status).json({ error: mapped.error });
        return;
      }
      throw createError ?? new Error('Gagal membuat user Auth.');
    }

    const nowIso = new Date().toISOString();
    const { error: insertError } = await admin.from('users').insert({
      uid: created.user.id,
      email,
      displayName,
      role,
      assignedClass: role === 'wali_kelas' ? assignedClass : '',
      createdAt: nowIso,
      updatedAt: nowIso,
    });
    if (insertError) {
      await admin.auth.admin.deleteUser(created.user.id).catch(() => undefined);
      throw insertError;
    }

    res.status(200).json({ uid: created.user.id });
  } catch (error) {
    serverError(res, error);
  }
}
