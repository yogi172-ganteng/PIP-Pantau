export type UserRole = 'admin' | 'kepala_smk' | 'wali_kelas' | 'pending';

export type JurusanName =
  | 'Nautika Kapal Penangkapan Ikan'
  | 'Teknika Kapal Niaga'
  | 'Nautika Kapal Niaga';

export type StageFilter = 'all' | 'belum_aktif' | 'rekening_aktif' | 'dana_masuk' | 'dana_ditarik';

export type NavSection = 'rekap' | 'taruna' | 'kelas' | 'audit' | 'staf';

export const SCHOOL_NAME = 'SMK Maritim Nusantara Kupang';

export const BOOTSTRAPPED_ADMIN_EMAILS = [
  'yogirananto@gmail.com',
  'yogi172@admin.smk.belajar.id',
] as const;

export const JURUSAN_OPTIONS: readonly JurusanName[] = [
  'Nautika Kapal Penangkapan Ikan',
  'Teknika Kapal Niaga',
  'Nautika Kapal Niaga',
] as const;

// Bank kini memaksa anak bikin kartu ATM; teller tetap jalan.
export const KANAL_PENCAIRAN_OPTIONS = ['Teller Bank BNI', 'Kartu ATM / Debit SimPel'] as const;

export const DEFAULT_TAHUN_PENYALURAN = '2026';
export const DEFAULT_NOMINAL_PIP = 1800000;

export interface ChecklistDocItem {
  id: string;
  label: string;
}

export const CHECKLIST_DOCS: readonly ChecklistDocItem[] = [
  { id: 'kk', label: 'Fotokopi Kartu Keluarga (KK)' },
  { id: 'ktp_ortu', label: 'KTP Orang Tua / Wali' },
  { id: 'ket_sekolah', label: 'Surat Keterangan Aktif Sekolah' },
  { id: 'buku_simpel', label: 'Buku Tabungan SimPel BNI' },
  { id: 'bukti_transaksi', label: 'Bukti Penarikan' },
  { id: 'formulir_simpel', label: 'Formulir Pembukaan Rekening SimPel BNI' },
  { id: 'akta_kelahiran', label: 'Akta Kelahiran' },
  { id: 'biodata_rapor', label: 'Copy Biodata Rapor' },
] as const;

export const LEGACY_DUMMY_DOC_IDS: readonly string[] = [
  'dummy-1',
  'dummy-2',
  'dummy-3',
  'dummy-4',
  'dummy-5',
  'seed-1',
  'seed-2',
  'seed-3',
] as const;

export interface UserProfile {
  uid: string;
  email: string;
  displayName: string;
  role: UserRole;
  assignedClass: string;
  createdAt: string;
  updatedAt: string;
}

export interface Taruna {
  id: string;
  nama: string;
  nisn: string;
  kelas: string;
  waliKelas: string;
  jurusan: JurusanName;
  tahap: string;
  nominal: number;
  rekeningAktif: boolean;
  noRekening: string;
  tanggalAktivasi: string;
  danaMasuk: boolean;
  tanggalDanaMasuk: string;
  danaDitarik: boolean;
  tanggalTarik: string;
  kanalPencairan: string;
  checkedDocs: string[];
  catatan: string;
  updatedByUid: string;
  updatedByName: string;
  createdAt: string;
  updatedAt: string;
}

export type TarunaPayload = Omit<Taruna, 'id'>;

export interface TarunaFormInput {
  nama: string;
  nisn: string;
  kelas: string;
  waliKelas: string;
  jurusan: JurusanName;
  tahap: string;
  nominal: number;
  rekeningAktif?: boolean;
  noRekening?: string;
  tanggalAktivasi?: string;
  danaMasuk?: boolean;
  tanggalDanaMasuk?: string;
  danaDitarik?: boolean;
  tanggalTarik?: string;
  kanalPencairan?: string;
  checkedDocs?: string[];
  catatan?: string;
}

export interface AuditLog {
  id: string;
  tarunaId: string;
  tarunaNama: string;
  kelas: string;
  action: string;
  summary: string;
  actorUid: string;
  actorName: string;
  actorRole: 'admin' | 'wali_kelas';
  createdAt: string;
}

export interface KpiSummary {
  totalTaruna: number;
  rekeningAktifCount: number;
  belumAktifCount: number;
  danaMasukCount: number;
  danaDitarikCount: number;
  totalNominalTerdata: number;
  totalNominalMasuk: number;
  totalNominalDitarik: number;
  persenAktivasi: number;
  persenDanaMasuk: number;
  persenPenarikan: number;
}

export interface ClassRecapItem {
  kelas: string;
  waliKelas: string;
  jurusan: string;
  totalTaruna: number;
  rekeningAktif: number;
  danaMasuk: number;
  danaDitarik: number;
  totalNominal: number;
  persenSelesai: number;
}
