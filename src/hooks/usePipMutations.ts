import { handleDataError, OperationType, supabase } from '../supabase';
import { findDuplicateNisns } from '../pip/csv';
import {
  buildTarunaPayload,
  canEditTarunaStatus,
  canManageMasterData,
  enforceStageInvariants,
  validateTarunaInput,
} from '../pip/schema';
import { Taruna, TarunaFormInput, UserProfile, UserRole } from '../pip/types';

export type DeleteTarget =
  | { mode: 'single'; taruna: Taruna }
  | { mode: 'bulk'; ids: string[] };

type ShowToast = (type: 'success' | 'error', message: string) => void;

interface TarunaMutationsDeps {
  profile: UserProfile | null;
  tarunaList: Taruna[];
  deleteTarget: DeleteTarget | null;
  selectedTarunaId: string | null;
  showToast: ShowToast;
  setSelectedTarunaId: (id: string | null) => void;
}

/** Semua mutasi data taruna + audit. Perilaku sama dengan handler lama di App. */
export function useTarunaMutations({
  profile,
  tarunaList,
  deleteTarget,
  selectedTarunaId,
  showToast,
  setSelectedTarunaId,
}: TarunaMutationsDeps) {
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

  return {
    handleApplyGlobalDanaMasukDate,
    handleCreateTaruna,
    handleImportCsvRows,
    handleSaveTarunaDetail,
    handleBulkUpdateStage,
    handleConfirmDelete,
  };
}

interface StaffMutationsDeps {
  profile: UserProfile | null;
  showToast: ShowToast;
}

/** Mutasi akun staf: pembuatan lewat API server dan perubahan peran. */
export function useStaffMutations({ profile, showToast }: StaffMutationsDeps) {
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

  return { handleCreateStaff, handleUpdateUserRole };
}
