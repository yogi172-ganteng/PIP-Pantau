import {
  BOOTSTRAPPED_ADMIN_EMAILS,
  DEFAULT_NOMINAL_PIP,
  DEFAULT_TAHUN_PENYALURAN,
  JURUSAN_OPTIONS,
  JurusanName,
  StageFilter,
  Taruna,
  TarunaFormInput,
  TarunaPayload,
  UserProfile,
} from './types';

export const FIELD_LIMITS = {
  namaMax: 120,
  nisnLength: 10,
  kelasMax: 40,
  waliKelasMax: 120,
  tahapMin: 4,
  tahapMax: 16,
  noRekeningMax: 40,
  dateMax: 20,
  kanalMax: 60,
  catatanMax: 1000,
  checkedDocsMax: 20,
  nominalMax: 50_000_000,
} as const;

export const NISN_PATTERN = /^[0-9]{10}$/;

export function isBootstrappedAdminEmail(email: string | null | undefined): boolean {
  if (!email) {
    return false;
  }
  const normalized = email.trim().toLowerCase();
  return (BOOTSTRAPPED_ADMIN_EMAILS as readonly string[]).includes(normalized);
}

export function trimToMax(value: unknown, max: number): string {
  if (typeof value !== 'string') {
    return '';
  }
  return value.trim().slice(0, max);
}

export function normalizeJurusan(value: unknown): JurusanName {
  if (typeof value === 'string') {
    const trimmed = value.trim();
    const matched = JURUSAN_OPTIONS.find(
      (item) => item.toLowerCase() === trimmed.toLowerCase(),
    );
    if (matched) {
      return matched;
    }
    const lower = trimmed.toLowerCase();
    if (lower.includes('nkpi') || lower.includes('penangkapan')) {
      return 'Nautika Kapal Penangkapan Ikan';
    }
    if (lower.includes('tkn') || lower.includes('teknika')) {
      return 'Teknika Kapal Niaga';
    }
    if (lower.includes('nkn') || lower.includes('niaga')) {
      return 'Nautika Kapal Niaga';
    }
  }
  return 'Nautika Kapal Penangkapan Ikan';
}

export function enforceStageInvariants(state: {
  rekeningAktif: boolean;
  danaMasuk: boolean;
  danaDitarik: boolean;
}): {
  rekeningAktif: boolean;
  danaMasuk: boolean;
  danaDitarik: boolean;
} {
  const danaDitarik = Boolean(state.danaDitarik);
  const danaMasuk = danaDitarik ? true : Boolean(state.danaMasuk) || Boolean(state.rekeningAktif);
  const rekeningAktif = danaMasuk ? true : Boolean(state.rekeningAktif);
  return { rekeningAktif, danaMasuk, danaDitarik };
}

export function applyStageToggle(
  current: { rekeningAktif: boolean; danaMasuk: boolean; danaDitarik: boolean },
  field: 'rekeningAktif' | 'danaMasuk' | 'danaDitarik',
  nextValue: boolean,
): { rekeningAktif: boolean; danaMasuk: boolean; danaDitarik: boolean } {
  if (field === 'rekeningAktif') {
    if (!nextValue) {
      return { rekeningAktif: false, danaMasuk: false, danaDitarik: false };
    }
    return enforceStageInvariants({ ...current, rekeningAktif: true });
  }
  if (field === 'danaMasuk') {
    if (!nextValue) {
      return {
        rekeningAktif: current.rekeningAktif,
        danaMasuk: false,
        danaDitarik: false,
      };
    }
    return enforceStageInvariants({ ...current, danaMasuk: true });
  }
  // danaDitarik
  if (!nextValue) {
    return {
      rekeningAktif: current.rekeningAktif,
      danaMasuk: current.danaMasuk,
      danaDitarik: false,
    };
  }
  return enforceStageInvariants({ ...current, danaDitarik: true });
}

export function validateTarunaInput(input: TarunaFormInput): string[] {
  const errors: string[] = [];
  const nama = trimToMax(input.nama, FIELD_LIMITS.namaMax);
  const nisn = trimToMax(input.nisn, FIELD_LIMITS.nisnLength);
  const kelas = trimToMax(input.kelas, FIELD_LIMITS.kelasMax);
  const tahap = trimToMax(input.tahap, FIELD_LIMITS.tahapMax);

  if (!nama) {
    errors.push('Nama Taruna wajib diisi.');
  }
  if (!NISN_PATTERN.test(nisn)) {
    errors.push('NISN harus terdiri dari tepat 10 digit angka.');
  }
  if (!kelas) {
    errors.push('Kelas wajib diisi.');
  }
  if (tahap.length < FIELD_LIMITS.tahapMin) {
    errors.push('Tahun penyaluran minimal 4 karakter.');
  }
  const nominal = Number(input.nominal);
  if (
    !Number.isFinite(nominal) ||
    !Number.isInteger(nominal) ||
    nominal < 0 ||
    nominal > FIELD_LIMITS.nominalMax
  ) {
    errors.push('Nominal harus berupa bilangan bulat antara 0 dan 50.000.000.');
  }

  return errors;
}

export function buildTarunaPayload(
  input: TarunaFormInput,
  actor: { uid: string; displayName: string },
  existingCreatedAt?: string,
  nowIso = new Date().toISOString(),
): TarunaPayload {
  const stages = enforceStageInvariants({
    rekeningAktif: Boolean(input.rekeningAktif),
    danaMasuk: Boolean(input.danaMasuk),
    danaDitarik: Boolean(input.danaDitarik),
  });

  const nominalRaw = Number(input.nominal);
  const nominal = Number.isFinite(nominalRaw)
    ? Math.max(0, Math.min(FIELD_LIMITS.nominalMax, Math.round(nominalRaw)))
    : DEFAULT_NOMINAL_PIP;

  const checkedDocs = Array.isArray(input.checkedDocs)
    ? Array.from(
        new Set(
          input.checkedDocs
            .filter((item): item is string => typeof item === 'string' && item.trim().length > 0)
            .map((item) => item.trim().slice(0, 60)),
        ),
      ).slice(0, FIELD_LIMITS.checkedDocsMax)
    : [];

  return {
    nama: trimToMax(input.nama, FIELD_LIMITS.namaMax),
    nisn: trimToMax(input.nisn, FIELD_LIMITS.nisnLength),
    kelas: trimToMax(input.kelas, FIELD_LIMITS.kelasMax),
    waliKelas: trimToMax(input.waliKelas, FIELD_LIMITS.waliKelasMax),
    jurusan: normalizeJurusan(input.jurusan),
    tahap: trimToMax(input.tahap || DEFAULT_TAHUN_PENYALURAN, FIELD_LIMITS.tahapMax) || DEFAULT_TAHUN_PENYALURAN,
    nominal,
    rekeningAktif: stages.rekeningAktif,
    noRekening: trimToMax(input.noRekening ?? '', FIELD_LIMITS.noRekeningMax),
    tanggalAktivasi: trimToMax(input.tanggalAktivasi ?? '', FIELD_LIMITS.dateMax),
    danaMasuk: stages.danaMasuk,
    tanggalDanaMasuk: trimToMax(input.tanggalDanaMasuk ?? '', FIELD_LIMITS.dateMax),
    danaDitarik: stages.danaDitarik,
    tanggalTarik: trimToMax(input.tanggalTarik ?? '', FIELD_LIMITS.dateMax),
    kanalPencairan: trimToMax(input.kanalPencairan ?? '', FIELD_LIMITS.kanalMax),
    checkedDocs,
    catatan: trimToMax(input.catatan ?? '', FIELD_LIMITS.catatanMax),
    updatedByUid: trimToMax(actor.uid, 128),
    updatedByName: trimToMax(actor.displayName || 'Operator', 120) || 'Operator',
    createdAt: existingCreatedAt || nowIso,
    updatedAt: nowIso,
  };
}

export function getTarunaStage(taruna: Pick<Taruna, 'rekeningAktif' | 'danaMasuk' | 'danaDitarik'>): {
  step: 0 | 1 | 2 | 3;
  label: string;
  tone: 'neutral' | 'amber' | 'blue' | 'green';
} {
  if (taruna.danaDitarik) {
    return { step: 3, label: 'Sudah Tarik Dana', tone: 'green' };
  }
  if (taruna.danaMasuk) {
    return { step: 2, label: 'Dana Masuk Rekening', tone: 'blue' };
  }
  if (taruna.rekeningAktif) {
    return { step: 1, label: 'Rekening Aktif', tone: 'amber' };
  }
  return { step: 0, label: 'Belum Aktivasi', tone: 'neutral' };
}

export function matchesStageFilter(
  taruna: Pick<Taruna, 'rekeningAktif' | 'danaMasuk' | 'danaDitarik'>,
  filter: StageFilter,
): boolean {
  if (filter === 'all') return true;
  if (filter === 'belum_aktif') return !taruna.rekeningAktif;
  if (filter === 'rekening_aktif') return taruna.rekeningAktif && !taruna.danaDitarik;
  if (filter === 'dana_masuk') return taruna.danaMasuk && !taruna.danaDitarik;
  if (filter === 'dana_ditarik') return taruna.danaDitarik;
  return true;
}

/**
 * Pencocokan pencarian tabel Taruna.
 * Sengaja TIDAK menyertakan NISN agar NISN tetap tersembunyi di pencarian dan tampilan tabel.
 */
export function matchesTarunaSearch(taruna: Taruna, query: string): boolean {
  const q = query.trim().toLowerCase();
  if (!q) return true;
  const fields = [
    taruna.nama,
    taruna.kelas,
    taruna.waliKelas,
    taruna.jurusan,
    taruna.tahap,
    taruna.noRekening,
  ];
  return fields.some((field) => field.toLowerCase().includes(q));
}

export function canManageMasterData(profile: UserProfile | null): boolean {
  return profile?.role === 'admin';
}

export function canEditTarunaStatus(profile: UserProfile | null, taruna: Taruna): boolean {
  if (!profile) return false;
  if (profile.role === 'admin') return true;
  if (profile.role === 'wali_kelas') {
    return Boolean(profile.assignedClass) && profile.assignedClass === taruna.kelas;
  }
  return false;
}

export function canReadTaruna(profile: UserProfile | null, taruna: Taruna): boolean {
  if (!profile) return false;
  if (profile.role === 'admin' || profile.role === 'kepala_smk') return true;
  if (profile.role === 'wali_kelas') {
    return Boolean(profile.assignedClass) && profile.assignedClass === taruna.kelas;
  }
  return false;
}

export function formatRupiah(amount: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(Number.isFinite(amount) ? amount : 0);
}

export function formatThousandDots(amount: number): string {
  if (!Number.isFinite(amount) || amount <= 0) {
    return '';
  }
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 0,
  }).format(Math.trunc(amount));
}

export function parseNominalInput(raw: string): number {
  const digits = raw.replace(/[^0-9]/g, '');
  if (!digits) {
    return 0;
  }
  const parsed = Number.parseInt(digits, 10);
  if (!Number.isFinite(parsed)) {
    return 0;
  }
  return Math.max(0, Math.min(FIELD_LIMITS.nominalMax, parsed));
}

export function formatCountdownSeconds(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const minutes = Math.floor(safe / 60);
  const seconds = safe % 60;
  return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}`;
}

export function formatDateTimeId(isoString: string): string {
  if (!isoString) return '-';
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return isoString;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}
