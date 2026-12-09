import React, { useCallback, useEffect, useMemo, useState } from 'react';
import type { User } from '@supabase/supabase-js';
import { AlertCircle, CheckCircle2, X } from 'lucide-react';
import { handleDataError, isSupabaseConfigured, OperationType, supabase } from './supabase';
import { AuthGate, PendingAccessView } from './components/AuthGate';
import { AuditLogSection } from './components/AuditLogSection';
import { DanaTertundaAging } from './components/DanaTertundaAging';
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
import { computeKompetensiRecap, computeKpiSummary, extractClassOptions } from './pip/analytics';
import { exportTarunaToCsv, findDuplicateNisns } from './pip/csv';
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

type TarunaRowWithNisn = Taruna & {
  taruna_nisn?: { nisn?: string } | { nisn?: string }[] | null;
};

/** NISN tinggal di tabel taruna_nisn; ratakan ke field Taruna.nisn (kepala sekolah: kosong). */
function flattenTarunaRow(row: TarunaRowWithNisn): Taruna {
  const embed = Array.isArray(row.taruna_nisn) ? row.taruna_nisn[0] : row.taruna_nisn;
  const rest: TarunaRowWithNisn = { ...row };
  delete rest.taruna_nisn;
  return { ...rest, nisn: embed?.nisn ?? '' };
}

export default function App() {
  const [authReady, setAuthReady] = useState(false);
  const [authUser, setAuthUser] = useState<User | null>(null);
  const [profile, setProfile] = useState<UserProfile | null>(null);
  const [profileLoading, setProfileLoading] = useState(false);
  const [profileError, setProfileError] = useState<string | null>(null);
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
    setOfflineBanner(!isSupabaseConfigured);
  }, []);

  const loadOrBootstrapProfile = useCallback(async (user: User) => {
    setProfileError(null);
    setProfileLoading(true);
    try {
      const { data, error } = await supabase
        .from('users')
        .select('*')
        .eq('uid', user.id)
        .maybeSingle();
      if (error) throw error;
      if (data) {
        setProfile(data as UserProfile);
        return;
      }

      if (!user.email_confirmed_at) {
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
      if (insertError) throw insertError;
      setProfile(newProfile);
    } catch (error) {
      const detail = error instanceof Error ? error.message : JSON.stringify(error);
      console.error('Gagal memuat profil:', detail);
      setProfileError(detail.slice(0, 300));
    } finally {
      setProfileLoading(false);
    }
  }, []);

  useEffect(() => {
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, session) => {
      const user = session?.user ?? null;
      setAuthUser(user);
      setAuthReady(true);
      if (!user) {
        setProfile(null);
        setProfileError(null);
        setTarunaList([]);
        setAuditLogs([]);
        setUsersList([]);
        return;
      }
      void loadOrBootstrapProfile(user);
    });
    return () => subscription.unsubscribe();
  }, [loadOrBootstrapProfile]);

  // Real-time Supabase listeners gated on authenticated active profile
  useEffect(() => {
    if (!authUser || !profile || profile.role === 'pending') {
      return undefined;
    }
    let active = true;

    const fetchTaruna = async () => {
      // Kepala sekolah tidak menerima NISN (disembunyikan di UI).
      const columns =
        profile.role === 'kepala_smk'
          ? 'id,nama,kelas,waliKelas,jurusan,tahap,nominal,rekeningAktif,noRekening,tanggalAktivasi,danaMasuk,tanggalDanaMasuk,danaDitarik,tanggalTarik,kanalPencairan,checkedDocs,catatan,updatedByUid,updatedByName,createdAt,updatedAt'
          : '*,taruna_nisn(nisn)';
      let req = supabase.from('taruna').select(columns);
      if (profile.role === 'wali_kelas') {
        req = req.eq('kelas', profile.assignedClass);
      } else {
        req = req.order('nama', { ascending: true });
      }
      const { data, error } = await req;
      if (error) throw error;
      if (active) {
        setTarunaList(
          (data as unknown as TarunaRowWithNisn[])
            .map(flattenTarunaRow)
            .sort((a, b) => a.nama.localeCompare(b.nama, 'id')),
        );
      }
    };

    const fetchAudit = async () => {
      let req = supabase.from('auditLogs').select('*');
      if (profile.role === 'wali_kelas') {
        req = req.eq('kelas', profile.assignedClass).order('createdAt', { ascending: false }).limit(100);
      } else {
        req = req.order('createdAt', { ascending: false }).limit(100);
      }
      const { data, error } = await req;
      if (error) throw error;
      if (active) {
        setAuditLogs(
          (data as AuditLog[]).sort((a, b) => b.createdAt.localeCompare(a.createdAt)),
        );
      }
    };

    const fetchUsers = async () => {
      const { data, error } = await supabase.from('users').select('*');
      if (error) throw error;
      if (active) {
        setUsersList(
          (data as UserProfile[]).sort((a, b) =>
            a.displayName.localeCompare(b.displayName, 'id'),
          ),
        );
      }
    };

    void fetchTaruna().catch((error) => handleDataError(error, OperationType.LIST, 'taruna'));
    void fetchAudit().catch((error) => handleDataError(error, OperationType.LIST, 'auditLogs'));
    if (profile.role === 'admin') {
      void fetchUsers().catch((error) => handleDataError(error, OperationType.LIST, 'users'));
    }

    // Rentetan event (mis. hapus massal) digabung menjadi satu refetch.
    let refetchTimer: number | undefined;
    const scheduleRefetch = () => {
      window.clearTimeout(refetchTimer);
      refetchTimer = window.setTimeout(() => {
        void fetchTaruna().catch(() => undefined);
        void fetchAudit().catch(() => undefined);
        if (profile.role === 'admin') void fetchUsers().catch(() => undefined);
      }, 500);
    };

    const channel = supabase
      .channel(`pip-${profile.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'taruna' }, scheduleRefetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'auditLogs' }, scheduleRefetch)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, scheduleRefetch)
      .subscribe();

    return () => {
      active = false;
      window.clearTimeout(refetchTimer);
      void supabase.removeChannel(channel);
    };
  }, [authUser, profile]);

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
      const { error } = await supabase.from('auditLogs').insert({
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
      if (error) throw error;
    } catch (error) {
      // Audit bersifat best-effort: kegagalannya tidak boleh menggagalkan data yang sudah tersimpan.
      console.error('Gagal menulis audit log:', error);
    }
  }

  async function handleApplyGlobalDanaMasukDate(date: string) {
    if (!canManageMasterData(profile) || !profile) return;
    try {
      const nowIso = new Date().toISOString();
      const { data, error } = await supabase
        .from('taruna')
        .update({
          danaMasuk: true,
          tanggalDanaMasuk: date,
          updatedAt: nowIso,
          updatedByUid: profile.uid,
          updatedByName: profile.displayName.slice(0, 120),
        })
        .eq('rekeningAktif', true)
        .eq('danaMasuk', false)
        .select('id');
      if (error) throw error;

      const count = data?.length ?? 0;
      await writeAuditEntry(
        'global-dana-masuk',
        `${count} Taruna`,
        'Semua Kelas',
        'Tanggal Dana Masuk',
        `Mengaktifkan dana masuk ${date} untuk ${count} taruna.`,
      );
      showToast(
        'success',
        count > 0
          ? `${count} taruna dana masuk berhasil diaktifkan.`
          : 'Tidak ada taruna aktif rekening yang belum menerima dana masuk.',
      );
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Terjadi kesalahan.';
      showToast('error', `Gagal menerapkan tanggal dana masuk: ${detail}`);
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
    const { nisn, ...tarunaPayload } = payload;
    try {
      const { data, error } = await supabase.from('taruna').insert(tarunaPayload).select('id').single();
      if (error) throw error;
      const nisnInsert = await supabase.from('taruna_nisn').insert({ tarunaId: data.id, nisn });
      if (nisnInsert.error) {
        await supabase.from('taruna').delete().eq('id', data.id);
        throw nisnInsert.error;
      }
      await writeAuditEntry(
        data.id,
        payload.nama,
        payload.kelas,
        'Tambah Taruna',
        `Menambahkan data Taruna baru (${payload.jurusan}, Tahun ${payload.tahap}).`,
      );
      showToast('success', `Data ${payload.nama} berhasil ditambahkan.`);
    } catch (error) {
      handleDataError(error, OperationType.CREATE, 'taruna');
    }
  }

  async function handleImportCsvRows(rows: TarunaFormInput[]) {
    if (!canManageMasterData(profile) || !profile || rows.length === 0) return;
    try {
      const nisns = rows.map((row) => row.nisn.trim());
      const csvDuplicates = findDuplicateNisns(nisns);
      if (csvDuplicates.length > 0) {
        throw new Error(`NISN duplikat dalam berkas CSV: ${csvDuplicates.join(', ')}.`);
      }

      const { data: existing, error: lookupError } = await supabase
        .from('taruna_nisn')
        .select('nisn')
        .in('nisn', nisns);
      if (lookupError) throw lookupError;
      const existingNisns = (existing ?? []).map((row) => row.nisn as string);
      if (existingNisns.length > 0) {
        throw new Error(
          `NISN sudah terdaftar: ${existingNisns.slice(0, 10).join(', ')}${existingNisns.length > 10 ? ' ...' : ''}.`,
        );
      }

      const payloads = rows.map((item) => ({
        ...buildTarunaPayload(item, {
          uid: profile.uid,
          displayName: profile.displayName,
        }),
        id: crypto.randomUUID(),
      }));
      const tarunaInserts = payloads.map(({ nisn: _nisn, ...rest }) => rest);
      const { error } = await supabase.from('taruna').insert(tarunaInserts);
      if (error) throw error;
      const nisnInsert = await supabase
        .from('taruna_nisn')
        .insert(payloads.map((p) => ({ tarunaId: p.id, nisn: p.nisn })));
      if (nisnInsert.error) {
        await supabase
          .from('taruna')
          .delete()
          .in('id', payloads.map((p) => p.id));
        throw nisnInsert.error;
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
      const detail = error instanceof Error ? error.message : 'Terjadi kesalahan.';
      showToast('error', `Gagal mengimpor CSV: ${detail}`);
    }
  }

  async function handleSaveTarunaDetail(tarunaId: string, updated: TarunaFormInput) {
    const existing = tarunaList.find((t) => t.id === tarunaId);
    if (!existing || !profile || !canEditTarunaStatus(profile, existing)) return;

    const nowIso = new Date().toISOString();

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
        const { nisn, ...tarunaPayload } = payload;
        const { error } = await supabase.from('taruna').update(tarunaPayload).eq('id', tarunaId);
        if (error) throw error;
        const nisnUpdate = await supabase.from('taruna_nisn').update({ nisn }).eq('tarunaId', tarunaId);
        if (nisnUpdate.error) throw nisnUpdate.error;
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
        const { error } = await supabase
          .from('taruna')
          .update({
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
          })
          .eq('id', tarunaId);
        if (error) throw error;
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
      handleDataError(error, OperationType.UPDATE, `taruna/${tarunaId}`);
    }
  }

  async function handleBulkUpdateStage(
    ids: string[],
    stage: 'rekeningAktif' | 'danaMasuk' | 'danaDitarik',
    tanggalTarik?: string,
  ) {
    if (!canManageMasterData(profile) || !profile || ids.length === 0) return;
    const nowIso = new Date().toISOString();
    const stages = enforceStageInvariants({
      rekeningAktif: stage === 'rekeningAktif',
      danaMasuk: stage === 'danaMasuk',
      danaDitarik: stage === 'danaDitarik',
    });

    try {
      // Kelompokkan id berdasarkan hasil akhir tahapnya (paling banyak 2 kelompok),
      // lalu satu update per kelompok — bukan satu per baris.
      const groups = new Map<string, string[]>();
      for (const id of ids) {
        const target = tarunaList.find((t) => t.id === id);
        if (!target) continue;
        const merged = enforceStageInvariants({
          rekeningAktif: target.rekeningAktif || stages.rekeningAktif,
          danaMasuk: target.danaMasuk || stages.danaMasuk,
          danaDitarik: target.danaDitarik || stages.danaDitarik,
        });
        const key = `${merged.rekeningAktif}|${merged.danaMasuk}|${merged.danaDitarik}`;
        groups.set(key, [...(groups.get(key) ?? []), id]);
      }
      for (const [key, groupIds] of groups) {
        const [rekeningAktif, danaMasuk, danaDitarik] = key.split('|').map((v) => v === 'true');
        const { error } = await supabase
          .from('taruna')
          .update({
            rekeningAktif,
            danaMasuk,
            danaDitarik,
            ...(stage === 'danaDitarik' && tanggalTarik ? { tanggalTarik } : {}),
            updatedByUid: profile.uid,
            updatedByName: profile.displayName.slice(0, 120),
            updatedAt: nowIso,
          })
          .in('id', groupIds);
        if (error) throw error;
      }
      await writeAuditEntry(
        'bulk-update',
        `${ids.length} Taruna`,
        'Semua Kelas',
        'Pembaruan Kolektif',
        `Menandai ${ids.length} taruna ke tahap ${stage}.${tanggalTarik ? ` Tanggal tarik: ${tanggalTarik}.` : ''}`,
      );
      showToast('success', `${ids.length} data Taruna berhasil diperbarui secara kolektif.`);
    } catch (error) {
      const detail = error instanceof Error ? error.message : 'Terjadi kesalahan.';
      showToast('error', `Gagal memperbarui data secara kolektif: ${detail}`);
    }
  }

  async function handleConfirmDelete() {
    if (!deleteTarget || !canManageMasterData(profile)) return;
    try {
      if (deleteTarget.mode === 'single') {
        const { taruna } = deleteTarget;
        const { error } = await supabase.from('taruna').delete().eq('id', taruna.id);
        if (error) throw error;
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
        const { error } = await supabase
          .from('taruna')
          .delete()
          .in('id', deleteTarget.ids);
        if (error) throw error;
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
      const detail = error instanceof Error ? error.message : 'Terjadi kesalahan.';
      showToast('error', `Gagal menghapus data: ${detail}`);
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
    try {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      if (!session?.access_token) throw new Error('Sesi admin tidak ditemukan.');
      const res = await fetch('/api/auth/create-staff', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify(payload),
      });
      const body = (await res.json()) as { uid?: string; error?: string };
      if (!res.ok || !body.uid) throw new Error(body.error || 'Gagal membuat akun staf.');
      showToast('success', `Akun staf ${payload.displayName} berhasil dibuat.`);
    } catch (error) {
      handleDataError(error, OperationType.CREATE, 'users');
    }
  }

  async function handleUpdateUserRole(
    uid: string,
    updates: { displayName: string; role: UserRole; assignedClass: string },
  ) {
    if (!canManageMasterData(profile)) return;
    try {
      const { error } = await supabase
        .from('users')
        .update({
          displayName: updates.displayName.slice(0, 120),
          role: updates.role,
          assignedClass: updates.role === 'wali_kelas' ? updates.assignedClass.slice(0, 40) : '',
          updatedAt: new Date().toISOString(),
        })
        .eq('uid', uid);
      if (error) throw error;
      showToast('success', 'Peran pengguna berhasil diperbarui.');
    } catch (error) {
      handleDataError(error, OperationType.UPDATE, `users/${uid}`);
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

  if (profileError && authUser) {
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

  if (!authUser || !profile) {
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
        onOpenAddModal={() => setAddModalOpen(true)}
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
            />

            <DanaTertundaAging
              rows={tarunaList}
              canManage={profile.role === 'admin'}
              onApplyGlobalDate={handleApplyGlobalDanaMasukDate}
            />

            <KompetensiRecapSection items={kompetensiRecap} />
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
