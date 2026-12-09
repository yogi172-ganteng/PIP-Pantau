import { JURUSAN_OPTIONS, KpiSummary, Taruna } from './types';

export function computeKpiSummary(list: Taruna[]): KpiSummary {
  const totalTaruna = list.length;
  let rekeningAktifCount = 0;
  let danaMasukCount = 0;
  let danaDitarikCount = 0;
  let totalNominalTerdata = 0;
  let totalNominalMasuk = 0;
  let totalNominalDitarik = 0;

  for (const item of list) {
    const nominal = Number.isFinite(item.nominal) ? item.nominal : 0;
    totalNominalTerdata += nominal;
    if (item.rekeningAktif) {
      rekeningAktifCount += 1;
    }
    if (item.danaMasuk) {
      danaMasukCount += 1;
      totalNominalMasuk += nominal;
    }
    if (item.danaDitarik) {
      danaDitarikCount += 1;
      totalNominalDitarik += nominal;
    }
  }

  const belumAktifCount = Math.max(0, totalTaruna - rekeningAktifCount);
  const pct = (count: number) =>
    totalTaruna === 0 ? 0 : Math.round((count / totalTaruna) * 100);

  return {
    totalTaruna,
    rekeningAktifCount,
    belumAktifCount,
    danaMasukCount,
    danaDitarikCount,
    totalNominalTerdata,
    totalNominalMasuk,
    totalNominalDitarik,
    persenAktivasi: pct(rekeningAktifCount),
    persenDanaMasuk: pct(danaMasukCount),
    persenPenarikan: pct(danaDitarikCount),
  };
}

export interface AgingBucket {
  label: string;
  count: number;
  tone: 'amber' | 'blue' | 'red' | 'muted';
}

/** Taruna yang dana masuknya sudah lama tapi belum ditarik. */
export function computeDanaTertundaBuckets(list: Taruna[], now = new Date()): AgingBucket[] {
  const buckets: AgingBucket[] = [
    { label: '0–7 hari', count: 0, tone: 'amber' },
    { label: '8–30 hari', count: 0, tone: 'blue' },
    { label: '> 30 hari', count: 0, tone: 'red' },
    { label: 'Tanpa tanggal', count: 0, tone: 'muted' },
  ];

  for (const item of list) {
    if (!item.danaMasuk || item.danaDitarik) continue;
    const raw = String(item.tanggalDanaMasuk ?? '').trim();
    // Tanggal polos ditafsir lokal agar umur dana tidak meleset di batas hari.
    const parsedDate = /^\d{4}-\d{2}-\d{2}$/.test(raw) ? `${raw}T00:00:00` : raw;
    const timestamp = raw ? new Date(parsedDate).getTime() : Number.NaN;
    if (!raw || !Number.isFinite(timestamp)) {
      buckets[3].count += 1;
      continue;
    }
    const days = Math.max(0, Math.floor((now.getTime() - timestamp) / 86_400_000));
    if (days <= 7) buckets[0].count += 1;
    else if (days <= 30) buckets[1].count += 1;
    else buckets[2].count += 1;
  }

  return buckets;
}

export interface KompetensiRecapItem {
  kompetensi: string;
  totalTaruna: number;
  belumAktivasi: number;
  danaMasukBelumTarik: number;
  sudahTarik: number;
  nominalSudahTarik: number;
}

/** Ringkasan penyaluran per kompetensi keahlian, urut mengikuti JURUSAN_OPTIONS. */
export function computeKompetensiRecap(list: Taruna[]): KompetensiRecapItem[] {
  const groups = new Map<string, Taruna[]>();
  for (const item of list) {
    const key = item.jurusan || '-';
    const arr = groups.get(key) ?? [];
    arr.push(item);
    groups.set(key, arr);
  }

  const order = (name: string) => {
    const idx = (JURUSAN_OPTIONS as readonly string[]).indexOf(name);
    return idx === -1 ? JURUSAN_OPTIONS.length : idx;
  };

  return Array.from(groups.entries())
    .sort(([a], [b]) => order(a) - order(b) || a.localeCompare(b, 'id'))
    .map(([kompetensi, items]) => ({
      kompetensi,
      totalTaruna: items.length,
      belumAktivasi: items.filter((i) => !i.rekeningAktif).length,
      danaMasukBelumTarik: items.filter((i) => i.danaMasuk && !i.danaDitarik).length,
      sudahTarik: items.filter((i) => i.danaDitarik).length,
      nominalSudahTarik: items
        .filter((i) => i.danaDitarik)
        .reduce((sum, i) => sum + (i.nominal || 0), 0),
    }));
}

export interface ClassOption {
  kelas: string;
  waliKelas: string;
}

export function extractClassOptions(list: Pick<Taruna, 'kelas' | 'waliKelas'>[]): ClassOption[] {
  const byClass = new Map<string, Map<string, number>>();
  for (const item of list) {
    const kelas = item.kelas.trim();
    if (!kelas) continue;
    let counts = byClass.get(kelas);
    if (!counts) {
      counts = new Map<string, number>();
      byClass.set(kelas, counts);
    }
    const wali = item.waliKelas.trim();
    if (wali) {
      counts.set(wali, (counts.get(wali) ?? 0) + 1);
    }
  }

  return Array.from(byClass.entries())
    .sort(([a], [b]) => a.localeCompare(b, 'id', { numeric: true }))
    .map(([kelas, counts]) => {
      let bestWali = '';
      let bestCount = 0;
      for (const [wali, count] of counts.entries()) {
        if (count > bestCount) {
          bestWali = wali;
          bestCount = count;
        }
      }
      return { kelas, waliKelas: bestWali };
    });
}

export function extractAvailableClasses(list: Pick<Taruna, 'kelas' | 'waliKelas'>[]): string[] {
  return extractClassOptions(list).map((item) => item.kelas);
}


