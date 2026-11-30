import React, { useEffect, useState } from 'react';
import { signInWithEmailAndPassword, signInWithPopup, signOut } from 'firebase/auth';
import { AlertCircle, Anchor, ArrowRight, Clock, Lock, LogOut, Mail, RefreshCw } from 'lucide-react';
import { auth, googleProvider } from '../firebase';
import { formatCountdownSeconds } from '../pip/schema';
import { SCHOOL_NAME, UserProfile } from '../pip/types';

interface LockStatusResponse {
  locked: boolean;
  remainingSeconds: number;
  failedAttempts: number;
  maxAttempts?: number;
}

export function AuthGate({
  onGoogleLoginSuccess,
}: {
  onGoogleLoginSuccess?: () => void;
}) {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);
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

      const credential = await signInWithEmailAndPassword(auth, normalizedEmail, password);
      const idToken = await credential.user.getIdToken();
      await fetch('/api/auth/login-success', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${idToken}`,
        },
        body: JSON.stringify({ email: normalizedEmail }),
      }).catch(() => undefined);
      setLockSeconds(0);
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';

      if (code === 'auth/operation-not-allowed') {
        setErrorMsg(
          'Login Email/Password belum diaktifkan di Firebase Console (Authentication > Sign-in method).',
        );
        return;
      }

      try {
        const failRes = await fetch('/api/auth/login-failure', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ email: normalizedEmail }),
        });
        if (failRes.status === 423 || failRes.ok) {
          const data = (await failRes.json()) as LockStatusResponse;
          if (data.locked) {
            setLockSeconds(data.remainingSeconds);
            setErrorMsg('Akun dikunci sementara selama 5 menit karena 5 kali percobaan gagal.');
            return;
          }
          const remainingTries = Math.max(0, (data.maxAttempts ?? 5) - data.failedAttempts);
          setErrorMsg(
            `Email atau kata sandi salah. Sisa percobaan sebelum kunci sementara: ${remainingTries}.`,
          );
          return;
        }
      } catch {
        // fallback message
      }

      setErrorMsg('Email atau kata sandi tidak sesuai.');
    } finally {
      setLoading(false);
    }
  }

  async function handleGoogleSignIn() {
    setErrorMsg('');
    setGoogleLoading(true);
    try {
      await signInWithPopup(auth, googleProvider);
      onGoogleLoginSuccess?.();
    } catch (err: unknown) {
      const code =
        typeof err === 'object' && err !== null && 'code' in err
          ? String((err as { code: unknown }).code)
          : '';
      if (code !== 'auth/popup-closed-by-user') {
        setErrorMsg('Gagal masuk dengan Google. Pastikan pop-up diizinkan di peramban.');
      }
    } finally {
      setGoogleLoading(false);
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
                Pemantauan Penyaluran Tabungan SimPel BNI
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
              <p className="text-sm font-medium text-[#EA580C]">Pantau PIP · {SCHOOL_NAME}</p>
              <h2 className="text-2xl sm:text-3xl font-bold text-[#16242B]">
                Selamat Datang
              </h2>
              <p className="text-sm text-[#5A6A72]">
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
                className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] disabled:opacity-55 disabled:cursor-not-allowed rounded-lg transition-colors whitespace-nowrap"
              >
                {loading ? 'Memeriksa...' : isLocked ? `Terkunci (${formatCountdownSeconds(lockSeconds)})` : 'Masuk dengan Email'}
                {!loading && !isLocked && <ArrowRight className="w-4 h-4" />}
              </button>
            </form>

            <div className="relative flex items-center py-1">
              <div className="flex-grow border-t border-[#E5E2DC]" />
              <span className="px-3 text-xs text-[#6B7A82]">atau</span>
              <div className="flex-grow border-t border-[#E5E2DC]" />
            </div>

            <button
              type="button"
              onClick={handleGoogleSignIn}
              disabled={googleLoading}
              className="w-full inline-flex items-center justify-center gap-2.5 px-4 py-2.5 text-sm font-medium text-[#16242B] bg-white border border-[#D8D4CC] hover:bg-[#F7F6F2] disabled:opacity-55 rounded-lg transition-colors whitespace-nowrap"
            >
              <svg className="w-4 h-4 shrink-0" viewBox="0 0 24 24" aria-hidden="true">
                <path
                  fill="#4285F4"
                  d="M23.745 12.27c0-.7-.06-1.4-.19-2.07H12v4.51h6.6c-.29 1.52-1.14 2.82-2.4 3.68v3.05h3.88c2.27-2.09 3.665-5.17 3.665-9.17Z"
                />
                <path
                  fill="#34A853"
                  d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.88-3.05c-1.08.72-2.45 1.16-4.05 1.16-3.12 0-5.77-2.11-6.72-4.96H1.29v3.14C3.26 21.3 7.31 24 12 24Z"
                />
                <path
                  fill="#FBBC05"
                  d="M5.28 14.24c-.24-.72-.38-1.49-.38-2.24s.14-1.52.38-2.24V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.99-3.14Z"
                />
                <path
                  fill="#EA4335"
                  d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.99 3.14c.95-2.85 3.6-4.96 6.72-4.96Z"
                />
              </svg>
              {googleLoading ? 'Menghubungkan Google...' : 'Masuk dengan Akun Google'}
            </button>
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
          <p className="text-xs font-medium text-[#EA580C]">{SCHOOL_NAME}</p>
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
            onClick={() => void signOut(auth)}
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
