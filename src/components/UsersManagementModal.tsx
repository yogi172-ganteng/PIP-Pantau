import React, { useRef, useState } from 'react';
import { useDialogFocus } from './useDialogFocus';
import { AlertCircle, CheckCircle2, ExternalLink, Eye, EyeOff, UserPlus, X } from 'lucide-react';
import { SUPABASE_AUTH_USERS_URL } from '../supabase';
import { ClassOption } from '../pip/analytics';
import { UserProfile, UserRole } from '../pip/types';

interface UsersManagementModalProps {
  open: boolean;
  users: UserProfile[];
  classOptions: ClassOption[];
  currentAdminUid: string;
  onClose: () => void;
  onCreateStaff: (payload: {
    displayName: string;
    email: string;
    password: string;
    role: 'kepala_smk' | 'wali_kelas';
    assignedClass: string;
  }) => Promise<void>;
  onUpdateUserRole: (
    uid: string,
    updates: { displayName: string; role: UserRole; assignedClass: string },
  ) => Promise<void>;
}

export function UsersManagementModal({
  open,
  users,
  classOptions,
  currentAdminUid,
  onClose,
  onCreateStaff,
  onUpdateUserRole,
}: UsersManagementModalProps) {
  const [displayName, setDisplayName] = useState('');
  const [nameAutoFilled, setNameAutoFilled] = useState(false);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [role, setRole] = useState<'kepala_smk' | 'wali_kelas'>('wali_kelas');
  const [assignedClass, setAssignedClass] = useState('');
  const [creating, setCreating] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [needsProviderSetup, setNeedsProviderSetup] = useState(false);
  const [successMsg, setSuccessMsg] = useState('');
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, open, onClose);

  if (!open) return null;

  function handleRoleChange(nextRole: 'kepala_smk' | 'wali_kelas') {
    setRole(nextRole);
    if (nextRole === 'kepala_smk') {
      if (nameAutoFilled) {
        setDisplayName('');
        setNameAutoFilled(false);
      }
      return;
    }
    if (assignedClass && (!displayName.trim() || nameAutoFilled)) {
      const matched = classOptions.find((opt) => opt.kelas === assignedClass);
      const nextTeacher = matched?.waliKelas ?? '';
      setDisplayName(nextTeacher);
      setNameAutoFilled(Boolean(nextTeacher));
    }
  }

  function handleClassChange(nextClass: string) {
    setAssignedClass(nextClass);
    const matched = classOptions.find((opt) => opt.kelas === nextClass);
    const nextTeacher = matched?.waliKelas ?? '';
    if (!displayName.trim() || nameAutoFilled) {
      setDisplayName(nextTeacher);
      setNameAutoFilled(Boolean(nextTeacher));
    }
  }

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    setErrorMsg('');
    setNeedsProviderSetup(false);
    setSuccessMsg('');

    if (password.length < 6) {
      setErrorMsg('Kata sandi minimal 6 karakter.');
      return;
    }
    if (role === 'wali_kelas' && !assignedClass.trim()) {
      setErrorMsg('Kelas binaan wajib dipilih untuk akun Wali Kelas.');
      return;
    }

    setCreating(true);
    try {
      await onCreateStaff({
        displayName: displayName.trim(),
        email: email.trim().toLowerCase(),
        password,
        role,
        assignedClass: role === 'wali_kelas' ? assignedClass.trim() : '',
      });
      setDisplayName('');
      setNameAutoFilled(false);
      setEmail('');
      setPassword('');
      setShowPassword(false);
      setAssignedClass('');
      setSuccessMsg('Akun staf berhasil dibuat dan langsung siap digunakan.');
    } catch (err: unknown) {
      const msg = err instanceof Error ? err.message : 'Gagal membuat akun staf.';
      const lowerMsg = msg.toLowerCase();
      if (lowerMsg.includes('email_provider_disabled') || lowerMsg.includes('signups are disabled')) {
        setNeedsProviderSetup(true);
        setErrorMsg(
          'Penyedia Email/Password belum aktif di Supabase Dashboard (Authentication > Providers).',
        );
      } else if (
        lowerMsg.includes('already been registered') ||
        lowerMsg.includes('already registered') ||
        lowerMsg.includes('email_exists')
      ) {
        setErrorMsg('Email tersebut sudah terdaftar pada Supabase Auth.');
      } else {
        setErrorMsg(msg);
      }
    } finally {
      setCreating(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        ref={dialogRef}
        aria-labelledby="users-modal-title"
        className="relative z-10 w-full max-w-3xl bg-white border border-[#E5E2DC] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-[#E5E2DC] flex items-center justify-between">
          <h2 id="users-modal-title" className="text-base font-bold text-[#16242B]">
            Manajemen Akun &amp; Peran Staf
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup manajemen staf"
            className="p-1.5 rounded-lg text-[#5A6A72] hover:bg-[#F7F6F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-6 overflow-y-auto text-sm">
          {/* Create Staff Form */}
          <form onSubmit={handleCreate} className="space-y-4 pb-6 border-b border-[#E5E2DC]">
            <h3 className="text-sm font-semibold text-[#16242B]">Buat Akun Kepala Sekolah / Wali Kelas</h3>

            {errorMsg && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
                <div className="space-y-1.5">
                  <p>{errorMsg}</p>
                  {needsProviderSetup && (
                    <a
                      href={SUPABASE_AUTH_USERS_URL}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 font-semibold underline hover:text-[#7F1D1D]"
                    >
                      Buka Pengaturan Providers Supabase
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            )}
            {successMsg && (
              <div className="flex items-start gap-2 p-3 rounded-lg bg-[#F0FDF4] border border-[#BBF7D0] text-xs text-[#166534]">
                <CheckCircle2 className="w-4 h-4 shrink-0 mt-0.5" />
                <span>{successMsg}</span>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="staff-role" className="block text-xs font-medium text-[#5A6A72] mb-1">
                  Peran
                </label>
                <select
                  id="staff-role"
                  value={role}
                  onChange={(e) => handleRoleChange(e.target.value as 'kepala_smk' | 'wali_kelas')}
                  className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm bg-white"
                >
                  <option value="wali_kelas">Wali Kelas (1 Kelas Binaan)</option>
                  <option value="kepala_smk">Kepala Sekolah (Hanya Baca)</option>
                </select>
              </div>

              {role === 'wali_kelas' && (
                <div>
                  <label htmlFor="staff-class" className="block text-xs font-medium text-[#5A6A72] mb-1">
                    Kelas Binaan
                  </label>
                  <select
                    id="staff-class"
                    required
                    disabled={classOptions.length === 0}
                    value={assignedClass}
                    onChange={(e) => handleClassChange(e.target.value)}
                    className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm bg-white text-[#16242B] disabled:bg-[#F7F6F2] disabled:text-[#5A6A72]"
                  >
                    <option value="">
                      {classOptions.length > 0
                        ? 'Pilih kelas binaan...'
                        : 'Belum ada kelas pada data Taruna'}
                    </option>
                    {classOptions.map((opt) => (
                      <option key={opt.kelas} value={opt.kelas}>
                        {opt.waliKelas ? `${opt.kelas} — ${opt.waliKelas}` : opt.kelas}
                      </option>
                    ))}
                  </select>
                  <p className="mt-1 text-xs text-[#5A6A72]">
                    {classOptions.length > 0
                      ? 'Pilih kelas untuk otomatis mengisi nama wali kelas dari data Taruna.'
                      : 'Tambahkan atau impor data Taruna terlebih dahulu agar daftar kelas tersedia.'}
                  </p>
                </div>
              )}

              <div>
                <label htmlFor="staff-name" className="block text-xs font-medium text-[#5A6A72] mb-1">
                  Nama Lengkap
                </label>
                <input
                  id="staff-name"
                  type="text"
                  required
                  value={displayName}
                  onChange={(e) => {
                    setDisplayName(e.target.value);
                    setNameAutoFilled(false);
                  }}
                  placeholder="Contoh: Fanli Adoe"
                  className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
                />
                {nameAutoFilled && assignedClass && (
                  <p className="mt-1 text-xs text-[#0F3542]">
                    Diisi otomatis dari data wali kelas {assignedClass}.
                  </p>
                )}
              </div>

              <div>
                <label htmlFor="staff-email" className="block text-xs font-medium text-[#5A6A72] mb-1">
                  Email Login
                </label>
                <input
                  id="staff-email"
                  type="email"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="staf@smkmaritim.sch.id"
                  className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
                />
              </div>

              <div className={role === 'wali_kelas' ? 'sm:col-span-2' : ''}>
                <label htmlFor="staff-password" className="block text-xs font-medium text-[#5A6A72] mb-1">
                  Kata Sandi (Min. 6 Karakter)
                </label>
                <div className="relative">
                  <input
                    id="staff-password"
                    type={showPassword ? 'text' : 'password'}
                    required
                    minLength={6}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Minimal 6 karakter"
                    className="w-full pl-3 pr-10 py-2 border border-[#D8D4CC] rounded-lg text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
                    aria-pressed={showPassword}
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 rounded-md text-[#5A6A72] hover:text-[#16242B] hover:bg-[#F7F6F2]"
                  >
                    {showPassword ? (
                      <EyeOff className="w-4 h-4" />
                    ) : (
                      <Eye className="w-4 h-4" />
                    )}
                  </button>
                </div>
              </div>
            </div>

            <div className="flex justify-end">
              <button
                type="submit"
                disabled={creating || (role === 'wali_kelas' && classOptions.length === 0)}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-55 rounded-lg whitespace-nowrap"
              >
                <UserPlus className="w-3.5 h-3.5" />
                {creating ? 'Membuat Akun...' : 'Buat Akun Staf'}
              </button>
            </div>
          </form>

          {/* Existing Users Table */}
          <div className="space-y-3">
            <h3 className="text-sm font-semibold text-[#16242B]">Daftar Pengguna Terdaftar</h3>
            <div className="overflow-x-auto border border-[#E5E2DC] rounded-xl">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="bg-[#FAF9F6] border-b border-[#E5E2DC] text-[#5A6A72]">
                    <th className="py-2.5 px-4">Nama &amp; Email</th>
                    <th className="py-2.5 px-4">Peran</th>
                    <th className="py-2.5 px-4">Kelas Binaan</th>
                    <th className="py-2.5 px-4 text-right">Simpan</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#EDEAE4]">
                  {users.map((user) => (
                    <UserRowEditor
                      key={user.uid}
                      user={user}
                      classOptions={classOptions}
                      isSelf={user.uid === currentAdminUid}
                      onError={(msg) => {
                        setSuccessMsg('');
                        setErrorMsg(msg);
                      }}
                      onSave={async (uid, updates) => {
                        setErrorMsg('');
                        await onUpdateUserRole(uid, updates);
                      }}
                    />
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

function UserRowEditor({
  user,
  classOptions,
  isSelf,
  onError,
  onSave,
}: {
  user: UserProfile;
  classOptions: ClassOption[];
  isSelf: boolean;
  onError: (msg: string) => void;
  onSave: (
    uid: string,
    updates: { displayName: string; role: UserRole; assignedClass: string },
  ) => Promise<void>;
}) {
  const [displayName, setDisplayName] = useState(user.displayName);
  const [role, setRole] = useState<UserRole>(user.role);
  const [assignedClass, setAssignedClass] = useState(user.assignedClass);
  const [saving, setSaving] = useState(false);

  // State lokal tidak disinkronkan dari props: komponen ter-key per uid, dan sinkronisasi
  // saat refetch realtime akan menghapus ketikan yang belum disimpan.
  const rowOptions = React.useMemo(() => {
    const merged = [...classOptions];
    const current = user.assignedClass.trim();
    if (current && !merged.some((opt) => opt.kelas === current)) {
      merged.push({ kelas: current, waliKelas: '' });
    }
    return merged;
  }, [classOptions, user.assignedClass]);

  async function handleSave() {
    if (!displayName.trim()) {
      onError('Nama tidak boleh kosong.');
      return;
    }
    if (role === 'wali_kelas' && !assignedClass.trim()) {
      onError(`Pilih kelas binaan terlebih dahulu untuk ${user.displayName}.`);
      return;
    }

    setSaving(true);
    try {
      await onSave(user.uid, {
        displayName: displayName.trim().slice(0, 120),
        role,
        assignedClass: role === 'wali_kelas' ? assignedClass.trim() : '',
      });
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <tr>
      <td className="py-2.5 px-4">
        <input
          aria-label={`Nama untuk ${user.email}`}
          value={displayName}
          maxLength={120}
          onChange={(e) => setDisplayName(e.target.value)}
          className="w-full px-2.5 py-1.5 border border-[#D8D4CC] rounded-md bg-white text-sm font-medium text-[#16242B]"
        />
        <p className="text-[#5A6A72]">{user.email}</p>
      </td>
      <td className="py-2.5 px-4">
        <select
          disabled={isSelf}
          aria-label={`Peran untuk ${user.email}`}
          value={role}
          onChange={(e) => setRole(e.target.value as UserRole)}
          className="px-2.5 py-1.5 border border-[#D8D4CC] rounded-md bg-white disabled:bg-[#F7F6F2]"
        >
          <option value="admin">Admin</option>
          <option value="kepala_smk">Kepala Sekolah</option>
          <option value="wali_kelas">Wali Kelas</option>
          <option value="pending">Pending</option>
        </select>
      </td>
      <td className="py-2.5 px-4">
        <select
          disabled={isSelf || role !== 'wali_kelas'}
          aria-label={`Kelas binaan untuk ${user.email}`}
          value={role === 'wali_kelas' ? assignedClass : ''}
          onChange={(e) => setAssignedClass(e.target.value)}
          className="min-w-36 max-w-48 px-2.5 py-1.5 border border-[#D8D4CC] rounded-md bg-white text-[#16242B] disabled:bg-[#F7F6F2] disabled:text-[#5A6A72]"
        >
          {role !== 'wali_kelas' ? (
            <option value="">-</option>
          ) : rowOptions.length === 0 ? (
            <option value="">Belum ada kelas</option>
          ) : (
            <>
              <option value="">Pilih kelas...</option>
              {rowOptions.map((opt) => (
                <option key={opt.kelas} value={opt.kelas}>
                  {opt.waliKelas ? `${opt.kelas} — ${opt.waliKelas}` : opt.kelas}
                </option>
              ))}
            </>
          )}
        </select>
      </td>
      <td className="py-2.5 px-4 text-right">
        <button
          type="button"
          disabled={saving}
          onClick={() => void handleSave()}
          className="px-3 py-1.5 font-medium text-white bg-[#0F3542] hover:bg-[#154656] disabled:opacity-45 rounded-md whitespace-nowrap"
        >
          {saving ? '...' : 'Simpan'}
        </button>
      </td>
    </tr>
  );
}
