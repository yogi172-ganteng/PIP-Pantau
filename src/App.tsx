import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { isSupabaseConfigured, supabase } from './supabase';
import { usePipData } from './hooks/usePipData';
import { useStaffMutations, useTarunaMutations, type DeleteTarget } from './hooks/usePipMutations';
import { AuthGate, PendingAccessView } from './components/AuthGate';
import { AuditLogSection } from './components/AuditLogSection';
import { DanaTertundaAging } from './components/DanaTertundaAging';
import { CatatanTarunaSection } from './components/CatatanTarunaSection';
import { KompetensiRecapSection } from './components/KompetensiRecapSection';
import { SidebarShell } from './components/SidebarShell';
import { TarunaDetailDrawer } from './components/TarunaDetailDrawer';
import { TarunaKpiAndFlow } from './components/TarunaKpiAndFlow';
import {
  AddTarunaModal,
  ConfirmDeleteModal,
  ImportCsvModal,
} from './components/TarunaModals';
import { TarunaTableSection } from './components/TarunaTableSection';
import { UsersManagementModal } from './components/UsersManagementModal';
import { computeDanaTertundaBuckets, computeKompetensiRecap, computeKpiSummary, extractClassOptions } from './pip/analytics';
import { exportTarunaToCsv } from './pip/csv';
import {
  isBootstrappedAdminEmail,
  matchesStageFilter,
  matchesTarunaSearch,
} from './pip/schema';
import {
  NavSection,
  StageFilter,
  Taruna,
  UserProfile,
  UserRole,
} from './pip/types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

const PROFILE_CACHE_KEY = 'pip_cached_profile_v1';
const VALID_ROLES = new Set<UserRole>(['admin', 'kepala_smk', 'wali_kelas', 'pending']);

function readStoredSessionUserId(): string | null {
  try {
    for (let i = 0; i < window.localStorage.length; i += 1) {
      const key = window.localStorage.key(i);
      if (!key || !key.startsWith('sb-') || !key.endsWith('-auth-token')) continue;
      const raw = window.localStorage.getItem(key);
      if (!raw) continue;
      const parsed = JSON.parse(raw) as { user?: { id?: unknown } };
      if (typeof parsed?.user?.id === 'string' && parsed.user.id.length > 0) {
        return parsed.user.id;
      }
    }
  } catch {
    // Abaikan jika localStorage tidak tersedia atau isi rusak.
  }
  return null;
}

function readCachedProfile(expectedUid: string | null): UserProfile | null {
  if (!expectedUid) return null;
  try {
    const raw = window.localStorage.getItem(PROFILE_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<UserProfile>;
    if (
      parsed.uid !== expectedUid ||
      typeof parsed.email !== 'string' ||
      typeof parsed.displayName !== 'string' ||
      typeof parsed.assignedClass !== 'string' ||
      !parsed.role ||
      !VALID_ROLES.has(parsed.role)
    ) {
      return null;
    }
    return {
      uid: parsed.uid,
      email: parsed.email,
      displayName: parsed.displayName,
      role: parsed.role,
      assignedClass: parsed.assignedClass,
      createdAt: typeof parsed.createdAt === 'string' ? parsed.createdAt : '',
      updatedAt: typeof parsed.updatedAt === 'string' ? parsed.updatedAt : '',
    };
  } catch {
    return null;
  }
}

function writeCachedProfile(next: UserProfile | null): void {
  try {
    if (!next) {
      window.localStorage.removeItem(PROFILE_CACHE_KEY);
    } else {
      window.localStorage.setItem(PROFILE_CACHE_KEY, JSON.stringify(next));
    }
  } catch {
    // Abaikan jika penyimpanan browser penuh atau diblokir.
  }
}

function isSameProfile(a: UserProfile | null, b: UserProfile): boolean {
  return (
    a !== null &&
    a.uid === b.uid &&
    a.email === b.email &&
    a.displayName === b.displayName &&
    a.role === b.role &&
    a.assignedClass === b.assignedClass &&
    a.updatedAt === b.updatedAt
  );
}

export default function App() {
  const [initialAuth] = useState(() => {
    const uid = readStoredSessionUserId();
    return { uid, profile: readCachedProfile(uid) };
  });
  const [authReady, setAuthReady] = useState(() => !initialAuth.uid);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(initialAuth.profile);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
  const [offlineBanner, setOfflineBanner] = useState(false);

  const loadedProfileUidRef = useRef<string | null>(initialAuth.profile?.uid ?? null);
  const profileReqIdRef = useRef(0);

  // Tahan query data + realtime sampai sesi Supabase terkonfirmasi (hindari request token kedaluwarsa).
  const activeProfile = authUser ? profile : null;
  const { tarunaList, auditLogs, usersList, clearPipData } = usePipData(activeProfile);

  const [activeNav, setActiveNav] = useState<NavSection>('rekap');
  const [searchQuery, setSearchQuery] = useState('');
  const [jurusanFilter, setJurusanFilter] = useState('all');
  const [kelasFilter, setKelasFilter] = useState('all');
  const [stageFilter, setStageFilter] = useState<StageFilter>('all');
  const [tahunFilter, setTahunFilter] = useState('all');

  const [selectedTarunaId, setSelectedTarunaId] = useState<string | null>(null);
  const [addModalOpen, setAddModalOpen] = useState(false);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [usersModalOpen, setUsersModalOpen] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<DeleteTarget | null>(null);

  const [toast, setToast] = useState<ToastState | null>(null);

  const showToast = useCallback((type: ToastState['type'], message: string) => {
    setToast({ type, message });
  }, []);

  useEffect(() => {
    if (!toast) return undefined;
    const id = window.setTimeout(() => setToast(null), 4000);
    return () => window.clearTimeout(id);
  }, [toast]);

  useEffect(() => {
    setOfflineBanner(!isSupabaseConfigured);
  }, []);

  const loadOrBootstrapProfile = useCallback(async (user: User, options?: { background?: boolean }) => {
    const background = Boolean(options?.background);
    const reqId = ++profileReqIdRef.current;
    if (!background) {
      setProfileError(null);
      setProfileLoading(true);
    }
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('uid', user.id)
        .maybeSingle();
      if (reqId !== profileReqIdRef.current) return;
      if (error) throw error;
      if (data) {
        const fresh = data as UserProfile;
        loadedProfileUidRef.current = fresh.uid;
        writeCachedProfile(fresh);
        setProfileError(null);
        setProfile((prev) => (isSameProfile(prev, fresh) ? prev : fresh));
        return;
      }

      if (!user.email_confirmed_at) {
        loadedProfileUidRef.current = null;
        writeCachedProfile(null);
        setProfile(null);
        await supabase.auth.signOut();
        return;
      }

      const nowIso = new Date().toISOString();
      const email = (user.email ?? '').trim().toLowerCase();
      const role: UserRole = isBootstrappedAdminEmail(email) ? 'admin' : 'pending';
      const newProfile: UserProfile = {
        uid: user.id,
        email,
        displayName:
          (String(user.user_metadata?.display_name ?? '') || email.split('@')[0] || 'Pengguna').slice(0, 120),
        role,
        assignedClass: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      const { error: insertError } = await supabase.from('users').insert(newProfile);
      if (reqId !== profileReqIdRef.current) return;
      if (insertError) throw insertError;
      loadedProfileUidRef.current = newProfile.uid;
      writeCachedProfile(newProfile);
      setProfileError(null);
      setProfile(newProfile);
    } catch (error) {
      if (reqId !== profileReqIdRef.current) return;
      const detail = error instanceof Error ? error.message : JSON.stringify(error);
      console.error('Gagal memuat profil:', detail);
      if (!background) {
        setProfileError(detail.slice(0, 300));
      }
    } finally {
      if (!background && reqId === profileReqIdRef.current) {
        setProfileLoading(false);
      }
    }
  }, []);

  useEffect(() => {
    let deferTimer: number | undefined;
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((event, session) => {
      window.clearTimeout(deferTimer);
      const user = session?.user ?? null;
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        // Batalkan request profil yang masih berjalan agar tidak menimpa state setelah keluar.
        profileReqIdRef.current += 1;
        loadedProfileUidRef.current = null;
        writeCachedProfile(null);
        setProfile(null);
        setProfileLoading(false);
        setProfileError(null);
        clearPipData();
        return;
      }

      const alreadyLoaded = loadedProfileUidRef.current === user.id;
      if (event === 'TOKEN_REFRESHED' && alreadyLoaded) {
        return;
      }

      deferTimer = window.setTimeout(() => {
        void loadOrBootstrapProfile(user, { background: alreadyLoaded });
      }, 0);
    });
    return () => {
      window.clearTimeout(deferTimer);
      subscription.unsubscribe();
    };
  }, [loadOrBootstrapProfile, clearPipData]);

  const filteredTaruna = useMemo(() => {
    return tarunaList.filter((item) => {
      if (jurusanFilter !== 'all' && item.jurusan !== jurusanFilter) return false;
      if (kelasFilter !== 'all' && item.kelas !== kelasFilter) return false;
      if (tahunFilter !== 'all' && item.tahap !== tahunFilter) return false;
      if (!matchesStageFilter(item, stageFilter)) return false;
      if (!matchesTarunaSearch(item, searchQuery)) return false;
      return true;
    });
  }, [tarunaList, jurusanFilter, kelasFilter, tahunFilter, stageFilter, searchQuery]);

  const kpi = useMemo(() => computeKpiSummary(tarunaList), [tarunaList]);
  const kompetensiRecap = useMemo(() => computeKompetensiRecap(tarunaList), [tarunaList]);
  const tarunaWithNotes = useMemo(
    () =>
      tarunaList
        .filter((item) => item.catatan.trim().length > 0)
        .sort((a, b) => b.updatedAt.localeCompare(a.updatedAt)),
    [tarunaList],
  );
  const overdueCount = useMemo(
    () =>
      computeDanaTertundaBuckets(tarunaList).find((bucket) => bucket.label === '> 30 hari')?.count ??
      0,
    [tarunaList],
  );
  const classOptions = useMemo(() => extractClassOptions(tarunaList), [tarunaList]);

  const selectedTaruna = useMemo(
    () => tarunaList.find((item) => item.id === selectedTarunaId) ?? null,
    [tarunaList, selectedTarunaId],
  );

  const {
    handleApplyGlobalDanaMasukDate,
    handleCreateTaruna,
    handleImportCsvRows,
    handleSaveTarunaDetail,
    handleBulkUpdateStage,
    handleConfirmDelete,
  } = useTarunaMutations({
    profile,
    tarunaList,
    deleteTarget,
    selectedTarunaId,
    showToast,
    setSelectedTarunaId,
  });
  const { handleCreateStaff, handleUpdateUserRole } = useStaffMutations({ profile, showToast });

  function handleExportCsv() {
    const csvContent = exportTarunaToCsv(filteredTaruna);
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = url;
    anchor.download = `pantau-pip-smk-maritim-${new Date().toISOString().slice(0, 10)}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
    showToast('success', `Berhasil mengekspor ${filteredTaruna.length} baris ke CSV.`);
  }

  if (!profile && (!authReady || profileLoading)) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E5E2DC] rounded-xl px-6 py-4 text-sm text-[#4A5A63]">
          Memuat profil Pantau PIP...
        </div>
      </div>
    );
  }

  if (profileError && authUser && !profile) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-6">
        <div className="max-w-md w-full bg-white border border-[#E5E2DC] rounded-2xl p-8 space-y-4">
          <h1 className="text-lg font-bold text-[#16242B]">Gagal memuat profil</h1>
          <p className="text-sm text-[#4A5A63] break-words">{profileError}</p>
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              onClick={() => void loadOrBootstrapProfile(authUser)}
              className="px-4 py-2 text-sm font-medium text-white bg-[#0F3542] rounded-lg"
            >
              Coba lagi
            </button>
            <button
              type="button"
              onClick={() => void supabase.auth.signOut()}
              className="px-4 py-2 text-sm font-medium text-[#4A5A63] border border-[#D8D4CC] rounded-lg"
            >
              Keluar
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!profile) {
    return <AuthGate />;
  }

  if (profile.role === 'pending') {
    return (
      <PendingAccessView
        profile={profile}
        onRefresh={() => {
          if (authUser) {
            void loadOrBootstrapProfile(authUser);
          }
        }}
      />
    );
  }

  return (
    <>
      <SidebarShell
        profile={profile}
        activeNav={activeNav}
        onSelectNav={setActiveNav}
        onOpenImportModal={() => setImportModalOpen(true)}
        onExportCsv={handleExportCsv}
        onOpenUsersModal={() => setUsersModalOpen(true)}
        onSignOut={() => void supabase.auth.signOut()}
      >
        {offlineBanner && (
          <div className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-xs text-[#92400E]">
            Konfigurasi Supabase belum lengkap. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di .env.local.
          </div>
        )}

        {activeNav === 'rekap' && (
          <>
            <TarunaKpiAndFlow
              kpi={kpi}
              activeStageFilter={stageFilter}
              onSelectStageFilter={(next) => {
                setStageFilter(next);
                // Klik tahap di Rekap = drill-down ke Data Taruna dengan filter terpasang.
                if (next !== 'all') setActiveNav('taruna');
              }}
              overdueCount={overdueCount}
            />

            <DanaTertundaAging
              rows={tarunaList}
              canManage={profile.role === 'admin'}
              onApplyGlobalDate={handleApplyGlobalDanaMasukDate}
            />

            <KompetensiRecapSection items={kompetensiRecap} />

            <CatatanTarunaSection
              rows={tarunaWithNotes}
              onSelectTaruna={(taruna) => {
                setActiveNav('taruna');
                setSelectedTarunaId(taruna.id);
              }}
            />
          </>
        )}

        {activeNav === 'taruna' && (
          <>
            <div className={selectedTaruna ? 'xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,30rem)] xl:gap-6 xl:items-start' : ''}>
              <TarunaTableSection
                profile={profile}
                rows={filteredTaruna}
                allTaruna={tarunaList}
                searchQuery={searchQuery}
                onSearchChange={setSearchQuery}
                jurusanFilter={jurusanFilter}
                onJurusanFilterChange={setJurusanFilter}
                kelasFilter={kelasFilter}
                onKelasFilterChange={setKelasFilter}
                stageFilter={stageFilter}
                onStageFilterChange={setStageFilter}
                tahunFilter={tahunFilter}
                onTahunFilterChange={setTahunFilter}
                onSelectTaruna={(t) => setSelectedTarunaId(t.id)}
                onAddTaruna={() => setAddModalOpen(true)}
                onBulkUpdateStage={(ids, stage, tanggalTarik) => void handleBulkUpdateStage(ids, stage, tanggalTarik)}
                onRequestDeleteTaruna={(t) => setDeleteTarget({ mode: 'single', taruna: t })}
                onRequestBulkDelete={(ids) => setDeleteTarget({ mode: 'bulk', ids })}
              />
              <TarunaDetailDrawer
                taruna={selectedTaruna}
                profile={profile}
                onClose={() => setSelectedTarunaId(null)}
                onSave={handleSaveTarunaDetail}
                onDelete={(t) => setDeleteTarget({ mode: 'single', taruna: t })}
              />
            </div>
          </>
        )}

        {activeNav === 'audit' && <AuditLogSection logs={auditLogs} />}
      </SidebarShell>

      <AddTarunaModal
        open={addModalOpen}
        onClose={() => setAddModalOpen(false)}
        onCreate={handleCreateTaruna}
      />

      <ImportCsvModal
        open={importModalOpen}
        onClose={() => setImportModalOpen(false)}
        onImportRows={handleImportCsvRows}
      />

      <ConfirmDeleteModal
        open={Boolean(deleteTarget)}
        title={
          deleteTarget?.mode === 'bulk'
            ? `Hapus ${deleteTarget.ids.length} Data Taruna?`
            : `Hapus ${deleteTarget?.taruna.nama ?? 'Taruna'}?`
        }
        message="Tindakan ini menghapus data secara permanen dari database sekolah dan tidak dapat dibatalkan."
        onCancel={() => setDeleteTarget(null)}
        onConfirm={handleConfirmDelete}
      />

      {profile.role === 'admin' && (
        <UsersManagementModal
          open={usersModalOpen}
          users={usersList}
          classOptions={classOptions}
          currentAdminUid={profile.uid}
          onClose={() => setUsersModalOpen(false)}
          onCreateStaff={handleCreateStaff}
          onUpdateUserRole={handleUpdateUserRole}
        />
      )}

      {toast && (
        <div
          role="status"
          className={`fixed bottom-5 right-5 z-50 flex items-center gap-2.5 px-4 py-3 rounded-xl border text-xs font-medium shadow-sm ${
            toast.type === 'success'
              ? 'bg-white border-[#BBF7D0] text-[#166534]'
              : 'bg-white border-[#FECACA] text-[#991B1B]'
          }`}
        >
          {toast.type === 'success' ? (
            <CheckCircle2 className="w-4 h-4 shrink-0" />
          ) : (
            <AlertCircle className="w-4 h-4 shrink-0" />
          )}
          <span>{toast.message}</span>
          <button
            type="button"
            onClick={() => setToast(null)}
            aria-label="Tutup notifikasi"
            className="p-0.5 hover:opacity-75"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}
    </>
  );
}
