import {
  ClassRecapItem,
  JURUSAN_OPTIONS,
  KpiSummary,
  Taruna,
} from './types';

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

export interface RekeningChartDatum {
  name: string;
  value: number;
  fill: string;
}

export function computeRekeningChartData(list: Taruna[]): RekeningChartDatum[] {
  const kpi = computeKpiSummary(list);
  return [
    { name: 'Sudah Aktif', value: kpi.rekeningAktifCount, fill: '#0F3542' },
    { name: 'Belum Aktif', value: kpi.belumAktifCount, fill: '#E2DDD3' },
  ];
}

export interface JurusanChartDatum {
  jurusan: string;
  shortLabel: string;
  fill: string;
  total: number;
  rekeningAktif: number;
  danaDitarik: number;
}

const SHORT_JURUSAN_LABELS: Record<string, string> = {
  'Nautika Kapal Penangkapan Ikan': 'NKPI',
  'Teknika Kapal Niaga': 'TKN',
  'Nautika Kapal Niaga': 'NKN',
};

const JURUSAN_COLORS: Record<string, string> = {
  'Nautika Kapal Penangkapan Ikan': '#EAB308',
  'Teknika Kapal Niaga': '#DC2626',
  'Nautika Kapal Niaga': '#2563EB',
};

export function computeJurusanDistribution(list: Taruna[]): JurusanChartDatum[] {
  return JURUSAN_OPTIONS.map((jurusan) => {
    const items = list.filter((item) => item.jurusan === jurusan);
    return {
      jurusan,
      shortLabel: SHORT_JURUSAN_LABELS[jurusan] || jurusan,
      fill: JURUSAN_COLORS[jurusan] || '#0F3542',
      total: items.length,
      rekeningAktif: items.filter((i) => i.rekeningAktif).length,
      danaDitarik: items.filter((i) => i.danaDitarik).length,
    };
  });
}

export function computeClassRecap(list: Taruna[]): ClassRecapItem[] {
  const map = new Map<string, Taruna[]>();
  for (const item of list) {
    const key = item.kelas || 'Tanpa Kelas';
    const arr = map.get(key) ?? [];
    arr.push(item);
    map.set(key, arr);
  }

  return Array.from(map.entries())
    .map(([kelas, items]) => {
      const totalTaruna = items.length;
      const rekeningAktif = items.filter((i) => i.rekeningAktif).length;
      const danaMasuk = items.filter((i) => i.danaMasuk).length;
      const danaDitarik = items.filter((i) => i.danaDitarik).length;
      const totalNominal = items.reduce((sum, i) => sum + (i.nominal || 0), 0);
      const wali = items.find((i) => i.waliKelas.trim().length > 0)?.waliKelas || '-';
      const jurusan = items[0]?.jurusan || '-';
      const persenSelesai =
        totalTaruna === 0 ? 0 : Math.round((danaDitarik / totalTaruna) * 100);

      return {
        kelas,
        waliKelas: wali,
        jurusan,
        totalTaruna,
        rekeningAktif,
        danaMasuk,
        danaDitarik,
        totalNominal,
        persenSelesai,
      };
    })
    .sort((a, b) => a.kelas.localeCompare(b.kelas, 'id'));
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


