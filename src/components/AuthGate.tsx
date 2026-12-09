import React, { useEffect, useState } from 'react';
import { AlertCircle, Anchor, ArrowRight, Clock, Lock, LogOut, Mail, RefreshCw } from 'lucide-react';
import { supabase } from '../supabase';
import { formatCountdownSeconds } from '../pip/schema';
import { SCHOOL_NAME, UserProfile } from '../pip/types';

interface LockStatusResponse {
  locked: boolean;
  remainingSeconds: number;
  failedAttempts: number;
  maxAttempts?: number;
}

interface LoginResponse extends LockStatusResponse {
  error?: string;
  access_token?: string;
  refresh_token?: string;
}

export function AuthGate() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (lockSeconds <= 0) return undefined;
    const timer = window.setInterval(() => {
      setLockSeconds((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [lockSeconds]);

  async function checkLockStatus(targetEmail: string): Promise<LockStatusResponse | null> {
    const trimmed = targetEmail.trim().toLowerCase();
    if (!trimmed || !trimmed.includes('@')) return null;
    try {
      const res = await fetch('/api/auth/login-status', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: trimmed }),
      });
      if (!res.ok && res.status !== 423) return null;
      const data = (await res.json()) as LockStatusResponse;
      if (data.locked) {
        setLockSeconds(data.remainingSeconds);
      } else {
        setLockSeconds(0);
      }
      return data;
    } catch {
      return null;
    }
  }

  async function handleEmailSignIn(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');

    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || !password) {
      setErrorMsg('Masukkan email dan kata sandi terlebih dahulu.');
      return;
    }

    setLoading(true);
    try {
      const preCheck = await checkLockStatus(normalizedEmail);
      if (preCheck?.locked) {
        setErrorMsg('Terlalu banyak percobaan gagal. Silakan tunggu hingga timer berakhir.');
        return;
      }

      const res = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ email: normalizedEmail, password }),
      });
      const data = (await res.json()) as LoginResponse;

      if (res.status === 423 || data.locked) {
        setLockSeconds(data.remainingSeconds || 0);
        setErrorMsg(data.error || 'Terlalu banyak percobaan gagal.');
        return;
      }
      if (!res.ok || !data.access_token || !data.refresh_token) {
        if (String(data.error || '').includes('not confirmed')) {
          setErrorMsg(
            'Email belum terverifikasi. Cek kotak masuk email Anda untuk tautan verifikasi.',
          );
          return;
        }
        setErrorMsg(data.error || 'Email atau kata sandi tidak sesuai.');
        return;
      }

      await supabase.auth.setSession({
        access_token: data.access_token,
        refresh_token: data.refresh_token,
      });
      setLockSeconds(0);
    } catch {
      setErrorMsg('Tidak dapat menghubungi server masuk. Coba lagi.');
    } finally {
      setLoading(false);
    }
  }

  const isLocked = lockSeconds > 0;

  return (
    <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-4 sm:p-8">
      <div className="w-full max-w-5xl bg-white border border-[#E5E2DC] rounded-2xl overflow-hidden grid grid-cols-1 lg:grid-cols-12">
        {/* Left Neo-Campus Maritime Overview Panel */}
        <aside className="order-2 lg:order-1 lg:col-span-5 bg-[#0F3542] text-[#F8FAFC] p-7 sm:p-10 flex flex-col justify-center gap-6">
          <div className="space-y-5">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#EA580C] flex items-center justify-center text-white shrink-0">
                <Anchor className="w-5 h-5" />
              </div>
              <div>
                <p className="text-base font-semibold text-white">Pantau PIP</p>
                <p className="text-xs text-[#A9C4CD]">{SCHOOL_NAME}</p>
              </div>
            </div>

            <div className="space-y-3 pt-1">
              <h1 className="text-2xl sm:text-3xl font-bold text-white leading-snug [text-wrap:balance]">
                Pemantauan Penyaluran Dana PIP
              </h1>
              <p className="text-sm text-[#B7CFD6] leading-relaxed">
                Pantau progres pencairan Program Indonesia Pintar Taruna {SCHOOL_NAME}.
              </p>
            </div>
          </div>
        </aside>

        {/* Right Sign-In Card */}
        <main className="order-1 lg:order-2 lg:col-span-7 p-7 sm:p-12 flex flex-col justify-center">
          <div className="max-w-md w-full mx-auto space-y-6">
            <div className="space-y-1.5">
              <p className="text-sm font-medium text-[#B8420A]">Pantau PIP · {SCHOOL_NAME}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#16242B]">
                Selamat Datang
              </h2>
              <p className="text-sm leading-relaxed text-[#5A6A72]">
                Masuk untuk mengakses data penyaluran PIP {SCHOOL_NAME}.
              </p>
            </div>

            {isLocked && (
              <div
                role="alert"
                className="flex items-start gap-3 p-4 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B]"
              >
                <Clock className="w-5 h-5 shrink-0 mt-0.5" />
                <div className="space-y-1 text-sm">
                  <p className="font-semibold">Akses Masuk Dikunci Sementara</p>
                  <p className="text-xs leading-relaxed">
                    Terlalu banyak percobaan sandi salah. Coba lagi dalam{' '}
                    <span
                      data-testid="lockout-timer"
                      className="font-mono tabular-nums font-bold text-[#7F1D1D]"
                    >
                      {formatCountdownSeconds(lockSeconds)}
                    </span>
                    .
                  </p>
                </div>
              </div>
            )}

            {errorMsg && !isLocked && (
              <div
                role="alert"
                className="flex items-start gap-2.5 p-3.5 rounded-xl bg-[#FEF2F2] border border-[#FECACA] text-[#991B1B] text-sm"
              >
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{errorMsg}</span>
              </div>
            )}

            <form onSubmit={handleEmailSignIn} className="space-y-4">
              <div className="space-y-1.5">
                <label htmlFor="login-email" className="block text-sm font-medium text-[#16242B]">
                  Email Staf
                </label>
                <div className="relative">
                  <Mail className="w-4 h-4 text-[#718087] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-email"
                    type="email"
                    autoComplete="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    onBlur={() => {
                      void checkLockStatus(email);
                    }}
                    placeholder="nama@smkmaritim.sch.id"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B] placeholder:text-[#8E9BA1] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
                  />
                </div>
              </div>

              <div className="space-y-1.5">
                <label htmlFor="login-password" className="block text-sm font-medium text-[#16242B]">
                  Kata Sandi
                </label>
                <div className="relative">
                  <Lock className="w-4 h-4 text-[#718087] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
                  <input
                    id="login-password"
                    type="password"
                    autoComplete="current-password"
                    required
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Masukkan kata sandi"
                    className="w-full pl-10 pr-4 py-2.5 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B] placeholder:text-[#8E9BA1] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading || isLocked}
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-55 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
              >
                {loading ? 'Memeriksa...' : isLocked ? `Terkunci (${formatCountdownSeconds(lockSeconds)})` : 'Masuk dengan Email'}
                {!loading && !isLocked && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

          </div>
        </main>
      </div>
    </div>
  );
}

export function PendingAccessView({
  profile,
  onRefresh,
}: {
  profile: UserProfile;
  onRefresh: () => void;
}) {
  return (
    <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-6">
      <div className="max-w-md w-full bg-white border border-[#E5E2DC] rounded-2xl p-8 space-y-5">
        <div className="space-y-1.5">
          <p className="text-xs font-medium text-[#B8420A]">{SCHOOL_NAME}</p>
          <h1 className="text-xl font-bold text-[#16242B]">Menunggu Penetapan Peran</h1>
        </div>
        <p className="text-sm text-[#4A5A63] leading-relaxed">
          Akun <span className="font-medium text-[#16242B]">{profile.email}</span> sudah terdaftar dan sedang menunggu Admin PIP menetapkan akses sebagai Kepala Sekolah atau Wali Kelas.
        </p>
        <div className="flex flex-wrap items-center gap-3 pt-2">
          <button
            type="button"
            onClick={onRefresh}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-white bg-[#0F3542] hover:bg-[#154656] rounded-lg transition-colors whitespace-nowrap"
          >
            <RefreshCw className="w-4 h-4" />
            Periksa Status
          </button>
          <button
            type="button"
            onClick={() => void supabase.auth.signOut()}
            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium text-[#4A5A63] border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg transition-colors whitespace-nowrap"
          >
            <LogOut className="w-4 h-4" />
            Keluar
          </button>
        </div>
      </div>
    </div>
  );
}
