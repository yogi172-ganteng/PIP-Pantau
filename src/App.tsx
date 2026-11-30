import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, signOut, User } from 'firebase/auth';
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  getDoc,
  limit,
  onSnapshot,
  orderBy,
  query,
  setDoc,
  updateDoc,
  where,
  writeBatch,
} from 'firebase/firestore';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import {
  auth,
  createStaffAuthAccount,
  db,
  handleFirestoreError,
  OperationType,
  testFirestoreConnection,
} from './firebase';
import { AuthGate, PendingAccessView } from './components/AuthGate';
import { AuditLogSection } from './components/AuditLogSection';
import { ClassRecapSection } from './components/ClassRecapSection';
import { JurusanDistributionChart } from './components/JurusanDistributionChart';
import { RekeningStatusChart } from './components/RekeningStatusChart';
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
import {
  computeClassRecap,
  computeJurusanDistribution,
  computeKpiSummary,
  computeRekeningChartData,
  extractClassOptions,
} from './pip/analytics';
import { exportTarunaToCsv } from './pip/csv';
import {
  buildTarunaPayload,
  canEditTarunaStatus,
  canManageMasterData,
  enforceStageInvariants,
  isBootstrappedAdminEmail,
  matchesStageFilter,
  matchesTarunaSearch,
  validateTarunaInput,
} from './pip/schema';
import {
  AuditLog,
  LEGACY_DUMMY_DOC_IDS,
  NavSection,
  StageFilter,
  Taruna,
  TarunaFormInput,
  UserProfile,
  UserRole,
} from './pip/types';

interface ToastState {
  type: 'success' | 'error';
  message: string;
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [offlineBanner, setOfflineBanner] = useState(false);

  const [tarunaList, setTarunaList] = useState<Taruna[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);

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
  const [deleteTarget, setDeleteTarget] = useState<
    | { mode: 'single'; taruna: Taruna }
    | { mode: 'bulk'; ids: string[] }
    | null
  >(null);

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
    void testFirestoreConnection().then((res) => {
      if (!res.online) {
        setOfflineBanner(true);
      }
    });
  }, []);

  const loadOrBootstrapProfile = useCallback(async (user: User) => {
    setProfileLoading(true);
    const userRef = doc(db, 'users', user.uid);
    try {
      const snap = await getDoc(userRef);
      if (snap.exists()) {
        setProfile(snap.data() as UserProfile);
        return;
      }

      if (!user.emailVerified) {
        setProfile(null);
        await signOut(auth);
        return;
      }

      const nowIso = new Date().toISOString();
      const email = (user.email ?? '').trim().toLowerCase();
      const role: UserRole = isBootstrappedAdminEmail(email) ? 'admin' : 'pending';
      const newProfile: UserProfile = {
        uid: user.uid,
        email,
        displayName: (user.displayName || email.split('@')[0] || 'Pengguna').slice(0, 120),
        role,
        assignedClass: '',
        createdAt: nowIso,
        updatedAt: nowIso,
      };
      await setDoc(userRef, newProfile);
      setProfile(newProfile);
    } catch (error) {
      handleFirestoreError(error, OperationType.GET, `users/${user.uid}`);
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setTarunaList([]);
        setAuditLogs([]);
        setUsersList([]);
        return;
      }
      void loadOrBootstrapProfile(user);
    });
    return () => unsubscribe();
  }, [loadOrBootstrapProfile]);

  // One-time cleanup of legacy dummy documents when Admin signs in
  useEffect(() => {
    if (!profile || profile.role !== 'admin') return;
    const cleanupKey = `pip_legacy_cleanup_${profile.uid}`;
    if (window.sessionStorage.getItem(cleanupKey)) return;
    window.sessionStorage.setItem(cleanupKey, 'done');

    void (async () => {
      for (const legacyId of LEGACY_DUMMY_DOC_IDS) {
        try {
          const ref = doc(db, 'taruna', legacyId);
          const snap = await getDoc(ref);
          if (snap.exists()) {
            await deleteDoc(ref);
          }
        } catch {
          // Abaikan jika tidak ada atau tidak memiliki izin
        }
      }
    })();
  }, [profile]);

  // Real-time Firestore listeners gated on authenticated active profile
  useEffect(() => {
    if (!firebaseUser || !profile || profile.role === 'pending') {
      return undefined;
    }

    const tarunaQuery =
      profile.role === 'wali_kelas'
        ? query(collection(db, 'taruna'), where('kelas', '==', profile.assignedClass))
        : query(collection(db, 'taruna'), orderBy('nama', 'asc'));

    const unsubTaruna = onSnapshot(
      tarunaQuery,
      (snapshot) => {
        const next = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<Taruna, 'id'>) }))
          .sort((a, b) => a.nama.localeCompare(b.nama, 'id'));
        setTarunaList(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'taruna');
      },
    );

    const auditQuery =
      profile.role === 'wali_kelas'
        ? query(
            collection(db, 'auditLogs'),
            where('kelas', '==', profile.assignedClass),
            limit(100),
          )
        : query(collection(db, 'auditLogs'), orderBy('createdAt', 'desc'), limit(100));

    const unsubAudit = onSnapshot(
      auditQuery,
      (snapshot) => {
        const next = snapshot.docs
          .map((d) => ({ id: d.id, ...(d.data() as Omit<AuditLog, 'id'>) }))
          .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
        setAuditLogs(next);
      },
      (error) => {
        handleFirestoreError(error, OperationType.LIST, 'auditLogs');
      },
    );

    let unsubUsers: (() => void) | undefined;
    if (profile.role === 'admin') {
      unsubUsers = onSnapshot(
        collection(db, 'users'),
        (snapshot) => {
          const next = snapshot.docs
            .map((d) => d.data() as UserProfile)
            .sort((a, b) => a.displayName.localeCompare(b.displayName, 'id'));
          setUsersList(next);
        },
        (error) => {
          handleFirestoreError(error, OperationType.LIST, 'users');
        },
      );
    }

    return () => {
      unsubTaruna();
      unsubAudit();
      unsubUsers?.();
    };
  }, [firebaseUser, profile]);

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
  const rekeningChartData = useMemo(() => computeRekeningChartData(tarunaList), [tarunaList]);
  const jurusanChartData = useMemo(() => computeJurusanDistribution(tarunaList), [tarunaList]);
  const classRecapItems = useMemo(() => computeClassRecap(tarunaList), [tarunaList]);
  const classOptions = useMemo(() => extractClassOptions(tarunaList), [tarunaList]);

  const selectedTaruna = useMemo(
    () => tarunaList.find((item) => item.id === selectedTarunaId) ?? null,
    [tarunaList, selectedTarunaId],
  );

  async function writeAuditEntry(
    tarunaId: string,
    tarunaNama: string,
    kelas: string,
    action: string,
    summary: string,
  ) {
    if (!profile || (profile.role !== 'admin' && profile.role !== 'wali_kelas')) return;
    try {
      await addDoc(collection(db, 'auditLogs'), {
        tarunaId,
        tarunaNama: tarunaNama.slice(0, 120),
        kelas: kelas.slice(0, 40),
        action: action.slice(0, 60),
        summary: summary.slice(0, 500),
        actorUid: profile.uid,
        actorName: profile.displayName.slice(0, 120),
        actorRole: profile.role,
        createdAt: new Date().toISOString(),
      });
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'auditLogs');
    }
  }

  async function handleCreateTaruna(input: TarunaFormInput) {
    if (!canManageMasterData(profile) || !profile) return;
    const errors = validateTarunaInput(input);
    if (errors.length > 0) {
      throw new Error(errors.join(' '));
    }
    const payload = buildTarunaPayload(input, {
      uid: profile.uid,
      displayName: profile.displayName,
    });
    try {
      const ref = await addDoc(collection(db, 'taruna'), payload);
      await writeAuditEntry(
        ref.id,
        payload.nama,
        payload.kelas,
        'Tambah Taruna',
        `Menambahkan data Taruna baru (${payload.jurusan}, Tahun ${payload.tahap}).`,
      );
      showToast('success', `Data ${payload.nama} berhasil ditambahkan.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, 'taruna');
    }
  }

  async function handleImportCsvRows(rows: TarunaFormInput[]) {
    if (!canManageMasterData(profile) || !profile) return;
    const chunkSize = 200;
    try {
      for (let i = 0; i < rows.length; i += chunkSize) {
        const batch = writeBatch(db);
        const chunk = rows.slice(i, i + chunkSize);
        for (const item of chunk) {
          const docRef = doc(collection(db, 'taruna'));
          const payload = buildTarunaPayload(item, {
            uid: profile.uid,
            displayName: profile.displayName,
          });
          batch.set(docRef, payload);
        }
        await batch.commit();
      }
      await writeAuditEntry(
        'batch-import',
        `${rows.length} Taruna`,
        'Semua Kelas',
        'Impor CSV',
        `Mengimpor ${rows.length} data Taruna melalui berkas CSV.`,
      );
      showToast('success', `${rows.length} data Taruna berhasil diimpor.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.WRITE, 'taruna');
    }
  }

  async function handleSaveTarunaDetail(tarunaId: string, updated: TarunaFormInput) {
    const existing = tarunaList.find((t) => t.id === tarunaId);
    if (!existing || !profile || !canEditTarunaStatus(profile, existing)) return;

    const nowIso = new Date().toISOString();
    const targetRef = doc(db, 'taruna', tarunaId);

    try {
      if (profile.role === 'admin') {
        const errors = validateTarunaInput(updated);
        if (errors.length > 0) {
          throw new Error(errors.join(' '));
        }
        const payload = buildTarunaPayload(
          updated,
          { uid: profile.uid, displayName: profile.displayName },
          existing.createdAt,
          nowIso,
        );
        await updateDoc(targetRef, payload);
        await writeAuditEntry(
          tarunaId,
          payload.nama,
          payload.kelas,
          'Perbarui Data',
          'Memperbarui identitas & status penyaluran Taruna.',
        );
      } else {
        // Wali Kelas hanya memperbarui field status, perbankan, berkas, dan catatan
        const stages = enforceStageInvariants({
          rekeningAktif: Boolean(updated.rekeningAktif),
          danaMasuk: Boolean(updated.danaMasuk),
          danaDitarik: Boolean(updated.danaDitarik),
        });
        const checkedDocs = Array.isArray(updated.checkedDocs)
          ? Array.from(new Set(updated.checkedDocs)).slice(0, 20)
          : [];
        await updateDoc(targetRef, {
          rekeningAktif: stages.rekeningAktif,
          noRekening: (updated.noRekening ?? '').trim().slice(0, 40),
          tanggalAktivasi: (updated.tanggalAktivasi ?? '').trim().slice(0, 20),
          danaMasuk: stages.danaMasuk,
          tanggalDanaMasuk: (updated.tanggalDanaMasuk ?? '').trim().slice(0, 20),
          danaDitarik: stages.danaDitarik,
          tanggalTarik: (updated.tanggalTarik ?? '').trim().slice(0, 20),
          kanalPencairan: (updated.kanalPencairan ?? '').trim().slice(0, 60),
          checkedDocs,
          catatan: (updated.catatan ?? '').trim().slice(0, 1000),
          updatedByUid: profile.uid,
          updatedByName: profile.displayName.slice(0, 120),
          updatedAt: nowIso,
        });
        await writeAuditEntry(
          tarunaId,
          existing.nama,
          existing.kelas,
          'Perbarui Status',
          'Memperbarui status rekening, pencairan, atau kelengkapan berkas.',
        );
      }
      showToast('success', `Perubahan untuk ${existing.nama} tersimpan.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `taruna/${tarunaId}`);
    }
  }

  async function handleBulkUpdateStage(
    ids: string[],
    stage: 'rekeningAktif' | 'danaMasuk' | 'danaDitarik',
  ) {
    if (!canManageMasterData(profile) || !profile || ids.length === 0) return;
    const nowIso = new Date().toISOString();
    const stages = enforceStageInvariants({
      rekeningAktif: stage === 'rekeningAktif',
      danaMasuk: stage === 'danaMasuk',
      danaDitarik: stage === 'danaDitarik',
    });

    try {
      const batch = writeBatch(db);
      for (const id of ids) {
        const target = tarunaList.find((t) => t.id === id);
        if (!target) continue;
        const merged = enforceStageInvariants({
          rekeningAktif: target.rekeningAktif || stages.rekeningAktif,
          danaMasuk: target.danaMasuk || stages.danaMasuk,
          danaDitarik: target.danaDitarik || stages.danaDitarik,
        });
        batch.update(doc(db, 'taruna', id), {
          ...merged,
          updatedByUid: profile.uid,
          updatedByName: profile.displayName.slice(0, 120),
          updatedAt: nowIso,
        });
      }
      await batch.commit();
      await writeAuditEntry(
        'bulk-update',
        `${ids.length} Taruna`,
        'Semua Kelas',
        'Pembaruan Kolektif',
        `Menandai ${ids.length} taruna ke tahap ${stage}.`,
      );
      showToast('success', `${ids.length} data Taruna berhasil diperbarui secara kolektif.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, 'taruna');
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || !canManageMasterData(profile)) return;
    try {
      if (deleteTarget.mode === 'single') {
        const { taruna } = deleteTarget;
        await deleteDoc(doc(db, 'taruna', taruna.id));
        await writeAuditEntry(
          taruna.id,
          taruna.nama,
          taruna.kelas,
          'Hapus Taruna',
          `Menghapus data Taruna ${taruna.nama}.`,
        );
        if (selectedTarunaId === taruna.id) {
          setSelectedTarunaId(null);
        }
        showToast('success', `Data ${taruna.nama} dihapus.`);
      } else {
        const batch = writeBatch(db);
        for (const id of deleteTarget.ids) {
          batch.delete(doc(db, 'taruna', id));
        }
        await batch.commit();
        await writeAuditEntry(
          'bulk-delete',
          `${deleteTarget.ids.length} Taruna`,
          'Semua Kelas',
          'Hapus Kolektif',
          `Menghapus ${deleteTarget.ids.length} data Taruna terpilih.`,
        );
        showToast('success', `${deleteTarget.ids.length} data Taruna dihapus.`);
      }
    } catch (error) {
      handleFirestoreError(error, OperationType.DELETE, 'taruna');
    }
  }

  async function handleCreateStaff(payload: {
    displayName: string;
    email: string;
    password: string;
    role: 'kepala_smk' | 'wali_kelas';
    assignedClass: string;
  }) {
    if (!canManageMasterData(profile)) return;
    const staffUid = await createStaffAuthAccount(payload.email, payload.password);
    const nowIso = new Date().toISOString();
    const newStaffProfile: UserProfile = {
      uid: staffUid,
      email: payload.email,
      displayName: payload.displayName.slice(0, 120),
      role: payload.role,
      assignedClass: payload.role === 'wali_kelas' ? payload.assignedClass.slice(0, 40) : '',
      createdAt: nowIso,
      updatedAt: nowIso,
    };
    try {
      await setDoc(doc(db, 'users', staffUid), newStaffProfile);
      showToast('success', `Akun staf ${payload.displayName} berhasil dibuat.`);
    } catch (error) {
      handleFirestoreError(error, OperationType.CREATE, `users/${staffUid}`);
    }
  }

  async function handleUpdateUserRole(
    uid: string,
    updates: { displayName: string; role: UserRole; assignedClass: string },
  ) {
    if (!canManageMasterData(profile)) return;
    try {
      await updateDoc(doc(db, 'users', uid), {
        displayName: updates.displayName.slice(0, 120),
        role: updates.role,
        assignedClass: updates.role === 'wali_kelas' ? updates.assignedClass.slice(0, 40) : '',
        updatedAt: new Date().toISOString(),
      });
      showToast('success', 'Peran pengguna berhasil diperbarui.');
    } catch (error) {
      handleFirestoreError(error, OperationType.UPDATE, `users/${uid}`);
    }
  }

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

  if (!authReady || profileLoading) {
    return (
      <div className="min-h-screen bg-[#F7F6F2] flex items-center justify-center p-6">
        <div className="bg-white border border-[#E5E2DC] rounded-xl px-6 py-4 text-sm text-[#4A5A63]">
          Memuat sesi Pantau PIP...
        </div>
      </div>
    );
  }

  if (!firebaseUser || !profile) {
    return <AuthGate />;
  }

  if (profile.role === 'pending') {
    return (
      <PendingAccessView
        profile={profile}
        onRefresh={() => {
          if (firebaseUser) {
            void loadOrBootstrapProfile(firebaseUser);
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
        kpi={kpi}
        onOpenAddModal={() => setAddModalOpen(true)}
        onOpenImportModal={() => setImportModalOpen(true)}
        onExportCsv={handleExportCsv}
        onOpenUsersModal={() => setUsersModalOpen(true)}
        onSignOut={() => void signOut(auth)}
      >
        {offlineBanner && (
          <div className="p-3.5 rounded-xl bg-[#FEF3C7] border border-[#FDE68A] text-xs text-[#92400E]">
            Koneksi ke server Firestore terdeteksi offline. Periksa jaringan internet atau konfigurasi Firebase Anda.
          </div>
        )}

        {(activeNav === 'rekap' || activeNav === 'taruna') && (
          <>
            {activeNav === 'rekap' && (
              <>
                <TarunaKpiAndFlow
                  kpi={kpi}
                  activeStageFilter={stageFilter}
                  onSelectStageFilter={(next) => {
                    setStageFilter(next);
                  }}
                />

                <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <RekeningStatusChart data={rekeningChartData} />
                  <JurusanDistributionChart data={jurusanChartData} />
                </div>
              </>
            )}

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
              onBulkUpdateStage={(ids, stage) => void handleBulkUpdateStage(ids, stage)}
              onRequestDeleteTaruna={(t) => setDeleteTarget({ mode: 'single', taruna: t })}
              onRequestBulkDelete={(ids) => setDeleteTarget({ mode: 'bulk', ids })}
            />
          </>
        )}

        {activeNav === 'kelas' && <ClassRecapSection items={classRecapItems} />}

        {activeNav === 'audit' && <AuditLogSection logs={auditLogs} />}
      </SidebarShell>

      <TarunaDetailDrawer
        taruna={selectedTaruna}
        profile={profile}
        onClose={() => setSelectedTarunaId(null)}
        onSave={handleSaveTarunaDetail}
        onDelete={(t) => setDeleteTarget({ mode: 'single', taruna: t })}
      />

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
