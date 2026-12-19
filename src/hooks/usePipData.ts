import { useCallback, useEffect, useState } from 'react';
import { handleDataError, OperationType, supabase } from '../supabase';
import { createDirtyTableBatcher, type SyncTable } from '../pip/batch';
import { AuditLog, Taruna, UserProfile } from '../pip/types';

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

/**
 * Data utama + realtime: fetch awal sesuai role dan refetch ter-debounce
 * setiap ada perubahan di tabel taruna/auditLogs/users.
 */
export function usePipData(profile: UserProfile | null) {
  const [tarunaList, setTarunaList] = useState<Taruna[]>([]);
  const [auditLogs, setAuditLogs] = useState<AuditLog[]>([]);
  const [usersList, setUsersList] = useState<UserProfile[]>([]);

  const clearPipData = useCallback(() => {
    setTarunaList([]);
    setAuditLogs([]);
    setUsersList([]);
  }, []);

  useEffect(() => {
    if (!profile || profile.role === 'pending') {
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

    // Rentetan event (mis. hapus massal) digabung dan hanya me-refetch tabel yang berubah.
    const batcher = createDirtyTableBatcher<SyncTable>((tables) => {
      if (tables.has('taruna')) void fetchTaruna().catch(() => undefined);
      if (tables.has('auditLogs')) void fetchAudit().catch(() => undefined);
      if (tables.has('users') && profile.role === 'admin') {
        void fetchUsers().catch(() => undefined);
      }
    }, 500);

    const channel = supabase
      .channel(`pip-${profile.uid}`)
      .on('postgres_changes', { event: '*', schema: 'public', table: 'taruna' }, () => batcher.schedule('taruna'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'auditLogs' }, () => batcher.schedule('auditLogs'))
      .on('postgres_changes', { event: '*', schema: 'public', table: 'users' }, () => batcher.schedule('users'))
      .subscribe();

    return () => {
      active = false;
      batcher.cancel();
      void supabase.removeChannel(channel);
    };
  }, [profile]);

  return { tarunaList, auditLogs, usersList, clearPipData };
}
