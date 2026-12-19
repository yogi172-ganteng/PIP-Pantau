import test from 'node:test';
import assert from 'node:assert/strict';
import {
  applyStageToggle,
  buildTarunaPayload,
  canEditTarunaStatus,
  canManageMasterData,
  enforceStageInvariants,
  formatThousandDots,
  isBootstrappedAdminEmail,
  matchesTarunaSearch,
  parseNominalInput,
  validateTarunaInput,
} from './schema';
import { exportTarunaToCsv, findDuplicateNisns, parseCsvNominal, parseTarunaCsv } from './csv';
import {
  computeDanaTertundaBuckets,
  computeKompetensiRecap,
  computeKpiSummary,
  extractClassOptions,
} from './analytics';
import { DEFAULT_NOMINAL_PIP, KANAL_PENCAIRAN_OPTIONS, Taruna, UserProfile } from './types';
import { getTableEmptyStateCopy, getTableResultStatusText } from '../components/tarunaTableStatus';

function makeTaruna(overrides: Partial<Taruna> = {}): Taruna {
  return {
    id: 'taruna-1',
    nama: 'Budi Pratama',
    nisn: '0081234567',
    kelas: 'XI NKPI 1',
    waliKelas: 'Pak Yosep',
    jurusan: 'Nautika Kapal Penangkapan Ikan',
    tahap: '2026',
    nominal: 1800000,
    rekeningAktif: false,
    noRekening: '',
    tanggalAktivasi: '',
    danaMasuk: false,
    tanggalDanaMasuk: '',
    danaDitarik: false,
    tanggalTarik: '',
    kanalPencairan: '',
    checkedDocs: [],
    catatan: '',
    updatedByUid: 'admin-1',
    updatedByName: 'Admin',
    createdAt: '2026-01-01T00:00:00.000Z',
    updatedAt: '2026-01-01T00:00:00.000Z',
    ...overrides,
  };
}

test('isBootstrappedAdminEmail matches no emails (bootstrap list emptied)', () => {
  assert.equal(isBootstrappedAdminEmail('yogirananto@gmail.com'), false);
  assert.equal(isBootstrappedAdminEmail('YOGI172@admin.smk.belajar.id'), false);
  assert.equal(isBootstrappedAdminEmail('guru@smk.belajar.id'), false);
});

test('enforceStageInvariants and applyStageToggle preserve 3-stage hierarchy', () => {
  assert.deepEqual(
    enforceStageInvariants({ rekeningAktif: false, danaMasuk: false, danaDitarik: true }),
    { rekeningAktif: true, danaMasuk: true, danaDitarik: true },
  );
  assert.deepEqual(
    enforceStageInvariants({ rekeningAktif: false, danaMasuk: true, danaDitarik: false }),
    { rekeningAktif: true, danaMasuk: true, danaDitarik: false },
  );
  assert.deepEqual(
    applyStageToggle({ rekeningAktif: true, danaMasuk: true, danaDitarik: true }, 'rekeningAktif', false),
    { rekeningAktif: false, danaMasuk: false, danaDitarik: false },
  );
  assert.deepEqual(
    applyStageToggle({ rekeningAktif: true, danaMasuk: true, danaDitarik: true }, 'danaMasuk', false),
    { rekeningAktif: true, danaMasuk: false, danaDitarik: false },
  );
  assert.deepEqual(
    enforceStageInvariants({ rekeningAktif: true, danaMasuk: false, danaDitarik: false }),
    { rekeningAktif: true, danaMasuk: false, danaDitarik: false },
  );
  assert.deepEqual(
    applyStageToggle({ rekeningAktif: false, danaMasuk: false, danaDitarik: false }, 'rekeningAktif', true),
    { rekeningAktif: true, danaMasuk: false, danaDitarik: false },
  );
});

test('validateTarunaInput rejects invalid NISN and enforces limits', () => {
  const errors = validateTarunaInput({
    nama: 'Taruna Uji',
    nisn: '12345',
    kelas: 'XI TKN 1',
    waliKelas: 'Ibu Maria',
    jurusan: 'Teknika Kapal Niaga',
    tahap: '2026',
    nominal: 1800000,
  });
  assert.ok(errors.some((e) => e.includes('NISN')));

  const payload = buildTarunaPayload(
    {
      nama: '  Taruna Uji  ',
      nisn: '0089876543',
      kelas: 'XI TKN 1',
      waliKelas: 'Ibu Maria',
      jurusan: 'Teknika Kapal Niaga',
      tahap: '2026',
      nominal: 1800000,
      danaDitarik: true,
    },
    { uid: 'u1', displayName: 'Operator' },
    undefined,
    '2026-02-01T00:00:00.000Z',
  );
  assert.equal(payload.nama, 'Taruna Uji');
  assert.equal(payload.rekeningAktif, true);
  assert.equal(payload.danaMasuk, true);
  assert.equal(payload.danaDitarik, true);

  assert.equal(formatThousandDots(1800000), '1.800.000');
  assert.equal(formatThousandDots(900000), '900.000');
  assert.equal(formatThousandDots(0), '');
  assert.equal(parseNominalInput('1.800.000'), 1800000);
  assert.equal(parseNominalInput('Rp 900.000'), 900000);
  assert.equal(parseNominalInput('999.999.999'), 50000000);
  assert.equal(parseNominalInput(''), 0);

  const floatErrors = validateTarunaInput({
    nama: 'Taruna Float',
    nisn: '0081234567',
    kelas: 'XI TKN 1',
    waliKelas: 'Ibu Maria',
    jurusan: 'Teknika Kapal Niaga',
    tahap: '2026',
    nominal: 1800000.5,
  });
  assert.ok(floatErrors.some((e) => e.includes('bilangan bulat')));
  assert.equal(parseCsvNominal('Rp 1.800.000,00'), 1800000);
  assert.equal(parseCsvNominal('1800000.50'), 1800001);
  assert.equal(parseCsvNominal('1,800,000'), 1800000);
  assert.equal(parseCsvNominal(''), DEFAULT_NOMINAL_PIP);
  assert.equal(parseCsvNominal('0'), 0);
  assert.equal(parseCsvNominal('-50000'), -1);
  assert.ok(Number.isNaN(parseCsvNominal('tidak-valid')));

  const badNominalCsv = [
    'Nama,NISN,Kelas,Nominal',
    'Nol Taruna,0081234561,XI NKPI 1,0',
    'Minus Taruna,0081234562,XI NKPI 1,-50000',
    'Rusak Taruna,0081234563,XI NKPI 1,abc',
  ].join('\n');
  const badNominalResult = parseTarunaCsv(badNominalCsv);
  assert.equal(badNominalResult.validRows.length, 1);
  assert.equal(badNominalResult.validRows[0].nominal, 0);
  assert.equal(badNominalResult.errors.length, 2);
  assert.ok(badNominalResult.errors.every((e) => e.message.includes('Nominal')));
});

test('matchesTarunaSearch hides NISN from table search matching', () => {
  const taruna = makeTaruna({ nama: 'Rian Latu', nisn: '9998887776', kelas: 'XII NKN 1' });
  assert.equal(matchesTarunaSearch(taruna, 'Rian'), true);
  assert.equal(matchesTarunaSearch(taruna, 'XII NKN'), true);
  assert.equal(matchesTarunaSearch(taruna, '9998887776'), false);
});

test('RBAC helpers enforce admin, kepala_smk read-only, and wali_kelas class scope', () => {
  const tarunaA = makeTaruna({ kelas: 'XI NKPI 1' });
  const tarunaB = makeTaruna({ kelas: 'XII TKN 1' });

  const admin: UserProfile = {
    uid: 'a1',
    email: 'yogirananto@gmail.com',
    displayName: 'Admin',
    role: 'admin',
    assignedClass: '',
    createdAt: '',
    updatedAt: '',
  };
  const kepala: UserProfile = { ...admin, uid: 'k1', role: 'kepala_smk' };
  const wali: UserProfile = { ...admin, uid: 'w1', role: 'wali_kelas', assignedClass: 'XI NKPI 1' };

  assert.equal(canManageMasterData(admin), true);
  assert.equal(canManageMasterData(kepala), false);
  assert.equal(canEditTarunaStatus(kepala, tarunaA), false);
  assert.equal(canEditTarunaStatus(wali, tarunaA), true);
  assert.equal(canEditTarunaStatus(wali, tarunaB), false);
});

test('CSV parser and exporter handle valid rows, errors, and round-trip', () => {
  const csv = [
    'Nama,NISN,Kelas,Wali Kelas,Kompetensi Keahlian,Tahun Penyaluran,Nominal,Rekening Aktif,Dana Masuk,Dana Ditarik',
    'Andi Putra,0081112223,XI NKPI 1,Pak Budi,Nautika Kapal Penangkapan Ikan,2026,1800000,Ya,Tidak,Ya',
    'Salah NISN,123,XI NKPI 1,Pak Budi,Teknika Kapal Niaga,2026,1800000,Tidak,Tidak,Tidak',
  ].join('\n');

  const parsed = parseTarunaCsv(csv);
  assert.equal(parsed.validRows.length, 1);
  assert.equal(parsed.errors.length, 1);
  assert.equal(parsed.validRows[0].danaMasuk, true);

  const exported = exportTarunaToCsv([makeTaruna()]);
  assert.ok(exported.includes('0081234567'));
  assert.ok(exported.includes('Budi Pratama'));
});

test('nomor rekening terisi tidak mengaktifkan status rekening saat impor CSV', () => {
  const csv = [
    [
      'Nama',
      'NISN',
      'Kelas',
      'Wali Kelas',
      'Kompetensi Keahlian',
      'Tahun Penyaluran',
      'Nominal',
      'Rekening Aktif',
      'No Rekening',
      'Tanggal Aktivasi',
      'Dana Masuk',
      'Tanggal Dana Masuk',
      'Dana Ditarik',
      'Tanggal Tarik',
      'Kanal Pencairan',
      'Catatan',
    ].join(','),
    [
      'Andi Putra',
      '0081112223',
      'XI NKPI 1',
      'Pak Budi',
      'Nautika Kapal Penangkapan Ikan',
      '2026',
      '1800000',
      'Belum',
      '1234567890',
      '',
      'Belum',
      '',
      'Belum',
      '',
      '',
      '',
    ].join(','),
  ].join('\n');

  const parsed = parseTarunaCsv(csv);
  assert.equal(parsed.validRows.length, 1);
  const payload = buildTarunaPayload(parsed.validRows[0], {
    uid: 'admin-1',
    displayName: 'Admin',
  });
  assert.equal(payload.noRekening, '1234567890');
  assert.equal(payload.rekeningAktif, false);
  assert.equal(payload.danaMasuk, false);
  assert.equal(payload.danaDitarik, false);
});

test('table result status and empty-state copy describe the cause', () => {
  assert.equal(
    getTableResultStatusText({ filteredCount: 76, totalCount: 76, searchQuery: '' }),
    'Total 76 taruna',
  );
  assert.equal(
    getTableResultStatusText({ filteredCount: 18, totalCount: 76, searchQuery: '' }),
    'Menampilkan 18 dari 76 taruna',
  );
  assert.equal(
    getTableResultStatusText({ filteredCount: 0, totalCount: 76, searchQuery: ' Budi ' }),
    '0 hasil untuk “Budi” dari 76 taruna',
  );
  assert.equal(
    getTableResultStatusText({ filteredCount: 0, totalCount: 76, searchQuery: '' }),
    '0 hasil filter dari 76 taruna',
  );
  assert.deepEqual(getTableEmptyStateCopy(0, ''), {
    title: 'Belum ada data taruna',
    detail: 'Gunakan Tambah Taruna atau Impor CSV untuk mulai mencatat.',
    showReset: false,
  });
  assert.deepEqual(getTableEmptyStateCopy(76, 'Budi'), {
    title: 'Tidak ada hasil untuk “Budi”',
    detail: 'Periksa ejaan nama, kelas, atau wali kelas, lalu coba lagi.',
    showReset: true,
  });
  assert.deepEqual(getTableEmptyStateCopy(76, ''), {
    title: 'Tidak ada taruna dengan filter ini',
    detail: 'Longgarkan filter atau tampilkan semua taruna.',
    showReset: true,
  });
});

test('parseTarunaCsv reads quoted fields containing newlines', () => {
  const csv = [
    'Nama,NISN,Kelas,Catatan',
    'Budi Pratama,0081234567,XI NKPI 1,"baris satu',
    'baris dua"',
  ].join('\n');
  const result = parseTarunaCsv(csv);
  assert.deepEqual(result.errors, []);
  assert.equal(result.validRows.length, 1);
  assert.equal(result.validRows[0].catatan, 'baris satu\nbaris dua');
});

test('findDuplicateNisns reports each repeated NISN once and ignores blanks', () => {
  assert.deepEqual(
    findDuplicateNisns(['0081112223', ' 0081112223 ', '0089990001', '', '0089990001']),
    ['0081112223', '0089990001'],
  );
  assert.deepEqual(findDuplicateNisns(['0081112223', '0089990001']), []);
});

test('computeKompetensiRecap menghitung kolom per kompetensi keahlian', () => {
  const rows = [
    makeTaruna({
      jurusan: 'Teknika Kapal Niaga',
      rekeningAktif: true,
      danaMasuk: true,
      danaDitarik: true,
      nominal: 1800000,
    }),
    makeTaruna({
      id: 'x2',
      jurusan: 'Teknika Kapal Niaga',
      rekeningAktif: true,
      danaMasuk: true,
      danaDitarik: false,
      nominal: 1800000,
    }),
    makeTaruna({
      id: 'x3',
      jurusan: 'Teknika Kapal Niaga',
      rekeningAktif: false,
      danaMasuk: false,
      danaDitarik: false,
      nominal: 1800000,
    }),
    makeTaruna({
      id: 'x4',
      jurusan: 'Nautika Kapal Niaga',
      rekeningAktif: false,
      danaMasuk: false,
      danaDitarik: false,
      nominal: 1800000,
    }),
  ];

  assert.deepEqual(computeKompetensiRecap(rows), [
    {
      kompetensi: 'Teknika Kapal Niaga',
      totalTaruna: 3,
      belumAktivasi: 1,
      danaMasukBelumTarik: 1,
      sudahTarik: 1,
      nominalSudahTarik: 1800000,
    },
    {
      kompetensi: 'Nautika Kapal Niaga',
      totalTaruna: 1,
      belumAktivasi: 1,
      danaMasukBelumTarik: 0,
      sudahTarik: 0,
      nominalSudahTarik: 0,
    },
  ]);
});

test('analytics helpers compute KPI accurately', () => {
  const rows = [
    makeTaruna({ id: '1', kelas: 'XI NKPI 1', rekeningAktif: true, danaMasuk: true, danaDitarik: true }),
    makeTaruna({ id: '2', kelas: 'XI NKPI 1', rekeningAktif: true, danaMasuk: false, danaDitarik: false }),
    makeTaruna({
      id: '3',
      kelas: 'XII TKN 1',
      jurusan: 'Teknika Kapal Niaga',
      rekeningAktif: false,
      danaMasuk: false,
      danaDitarik: false,
    }),
  ];

  const kpi = computeKpiSummary(rows);
  assert.equal(kpi.totalTaruna, 3);
  assert.equal(kpi.rekeningAktifCount, 2);
  assert.equal(kpi.belumAktifCount, 1);
  assert.equal(kpi.danaMasukCount, 1);
  assert.equal(kpi.danaDitarikCount, 1);

  const classes = extractClassOptions([
    makeTaruna({ kelas: 'XII TKN 2' }),
    makeTaruna({ kelas: ' XI NKPI 1 ' }),
    makeTaruna({ kelas: 'XI NKPI 1' }),
    makeTaruna({ kelas: 'X NKN 10' }),
    makeTaruna({ kelas: 'X NKN 2' }),
    makeTaruna({ kelas: '   ' }),
  ]).map((item) => item.kelas);
  assert.deepEqual(classes, ['X NKN 2', 'X NKN 10', 'XI NKPI 1', 'XII TKN 2']);

  const classOptions = extractClassOptions([
    makeTaruna({ kelas: 'X NKPI', waliKelas: 'Fanli Adoe' }),
    makeTaruna({ kelas: 'X NKPI', waliKelas: 'Fanli Adoe' }),
    makeTaruna({ kelas: 'X NKPI', waliKelas: '' }),
    makeTaruna({ kelas: 'XI TKN 1', waliKelas: '' }),
  ]);
  assert.deepEqual(classOptions, [
    { kelas: 'X NKPI', waliKelas: 'Fanli Adoe' },
    { kelas: 'XI TKN 1', waliKelas: '' },
  ]);
});

test('aging hanya menghitung dana masuk yang belum ditarik', () => {
  const now = new Date('2026-11-30T00:00:00.000Z');
  const rows = [
    makeTaruna({ id: '1', danaMasuk: true, danaDitarik: false, tanggalDanaMasuk: '2026-11-25' }),
    makeTaruna({ id: '2', danaMasuk: true, danaDitarik: false, tanggalDanaMasuk: '2026-10-20' }),
    makeTaruna({ id: '3', danaMasuk: true, danaDitarik: false, tanggalDanaMasuk: '' }),
    makeTaruna({ id: '4', danaMasuk: true, danaDitarik: true, tanggalDanaMasuk: '2026-09-01' }),
    makeTaruna({ id: '5', danaMasuk: false, danaDitarik: false, tanggalDanaMasuk: '2026-09-01' }),
  ];

  const buckets = computeDanaTertundaBuckets(rows, now);
  assert.deepEqual(
    buckets.map((b) => b.count),
    [1, 0, 1, 1],
  );
});

test('kanal pencairan menyediakan Teller Bank BNI dan Kartu ATM / Debit SimPel', () => {
  assert.deepEqual([...KANAL_PENCAIRAN_OPTIONS], ['Teller Bank BNI', 'Kartu ATM / Debit SimPel']);
});

test('exportTarunaToCsv menetralkan formula spreadsheet dan mengutip carriage return', () => {
  const csv = exportTarunaToCsv([
    makeTaruna({
      nama: '=SUM(1,2)',
      waliKelas: '+Budi',
      catatan: 'baris1\rbaris2',
      nominal: 1800000,
    }),
  ]);
  const [, row] = csv.split('\n');
  assert.ok(row.startsWith('"\'=SUM(1,2)"'), `nama formula harus dikutip & diberi apostrof: ${row}`);
  assert.ok(row.includes("'+Budi"), `waliKelas formula harus diberi apostrof: ${row}`);
  assert.ok(row.includes('"baris1\rbaris2"'), `carriage return harus dikutip: ${row}`);
  assert.ok(row.includes(',1800000,'), `nominal numerik harus tetap angka murni: ${row}`);
});
