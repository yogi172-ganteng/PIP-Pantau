import {
  DEFAULT_NOMINAL_PIP,
  DEFAULT_TAHUN_PENYALURAN,
  Taruna,
  TarunaFormInput,
} from './types';
import {
  enforceStageInvariants,
  FIELD_LIMITS,
  normalizeJurusan,
  validateTarunaInput,
} from './schema';

export interface CsvImportRowError {
  line: number;
  message: string;
}

export interface CsvParseResult {
  validRows: TarunaFormInput[];
  errors: CsvImportRowError[];
}

function parseCsvRecords(text: string, delimiter: string): string[][] {
  const records: string[][] = [];
  let record: string[] = [];
  let current = '';
  let inQuotes = false;

  const pushCell = () => {
    record.push(current.trim());
    current = '';
  };
  const pushRecord = () => {
    pushCell();
    records.push(record);
    record = [];
  };

  for (let i = 0; i < text.length; i += 1) {
    const ch = text[i];
    if (inQuotes) {
      if (ch === '"') {
        if (text[i + 1] === '"') {
          current += '"';
          i += 1;
        } else {
          inQuotes = false;
        }
      } else {
        current += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === delimiter) {
      pushCell();
    } else if (ch === '\n') {
      pushRecord();
    } else if (ch === '\r') {
      if (text[i + 1] === '\n') i += 1;
      pushRecord();
    } else {
      current += ch;
    }
  }
  if (current.length > 0 || record.length > 0) pushRecord();
  return records;
}

function parseBooleanCell(raw: string | undefined): boolean {
  if (!raw) return false;
  const v = raw.trim().toLowerCase();
  return v === 'true' || v === '1' || v === 'ya' || v === 'yes' || v === 'sudah' || v === 'aktif';
}

function normalizeHeader(header: string): string {
  return header.trim().toLowerCase().replace(/[^a-z0-9]/g, '');
}

export function parseCsvNominal(raw: string): number {
  const cleaned = raw.replace(/rp|idr|\s+/gi, '');
  if (!cleaned) {
    return DEFAULT_NOMINAL_PIP;
  }

  let integerValue = 0;
  if (/^\d+(,\d{3})+$/.test(cleaned)) {
    integerValue = Number.parseInt(cleaned.replace(/,/g, ''), 10);
  } else if (cleaned.includes(',')) {
    const wholePart = cleaned.split(',')[0].replace(/[^0-9]/g, '');
    integerValue = wholePart ? Number.parseInt(wholePart, 10) : 0;
  } else if (/^\d+\.\d{1,2}$/.test(cleaned)) {
    integerValue = Math.round(Number.parseFloat(cleaned));
  } else {
    const digits = cleaned.replace(/[^0-9]/g, '');
    integerValue = digits ? Number.parseInt(digits, 10) : 0;
  }

  if (!Number.isFinite(integerValue) || integerValue <= 0) {
    return DEFAULT_NOMINAL_PIP;
  }
  return Math.min(FIELD_LIMITS.nominalMax, Math.trunc(integerValue));
}

export function findDuplicateNisns(nisns: string[]): string[] {
  const seen = new Set<string>();
  const duplicates = new Set<string>();
  for (const raw of nisns) {
    const nisn = raw.trim();
    if (!nisn) continue;
    if (seen.has(nisn)) duplicates.add(nisn);
    seen.add(nisn);
  }
  return [...duplicates];
}

export function parseTarunaCsv(csvText: string): CsvParseResult {
  const firstLineEnd = csvText.indexOf('\n');
  const headerLine = (firstLineEnd >= 0 ? csvText.slice(0, firstLineEnd) : csvText).replace(/\r$/, '');
  const commaCount = (headerLine.match(/,/g) || []).length;
  const semicolonCount = (headerLine.match(/;/g) || []).length;
  const delimiter = semicolonCount > commaCount ? ';' : ',';

  const records = parseCsvRecords(csvText, delimiter).filter(
    (record) => !(record.length === 1 && record[0] === ''),
  );

  if (records.length < 2) {
    return {
      validRows: [],
      errors: [{ line: 1, message: 'CSV harus memiliki baris header dan minimal 1 baris data.' }],
    };
  }

  const rawHeaders = records[0].map(normalizeHeader);
  const colIndex = (aliases: string[]): number =>
    rawHeaders.findIndex((h) => aliases.includes(h));

  const idxNama = colIndex(['nama', 'namataruna', 'namalengkap', 'namasiswa']);
  const idxNisn = colIndex(['nisn']);
  const idxKelas = colIndex(['kelas', 'rombel']);
  const idxWali = colIndex(['walikelas', 'namawalikelas', 'wali']);
  const idxJurusan = colIndex(['jurusan', 'kompetensikeahlian', 'programkeahlian']);
  const idxTahun = colIndex(['tahun', 'tahap', 'tahunpenyaluran']);
  const idxNominal = colIndex(['nominal', 'danapip', 'jumlah']);
  const idxRekAktif = colIndex(['rekeningaktif', 'statusrekening', 'aktivasi']);
  const idxNoRek = colIndex(['norekening', 'rekening', 'noreksimpel']);
  const idxTglAktif = colIndex(['tanggalaktivasi', 'tglaktivasi']);
  const idxDanaMasuk = colIndex(['danamasuk', 'statusdanamasuk']);
  const idxTglMasuk = colIndex(['tanggaldanamasuk', 'tgldanamasuk']);
  const idxDanaDitarik = colIndex(['danaditarik', 'penarikandana', 'sudahtarik']);
  const idxTglTarik = colIndex(['tanggaltarik', 'tgltarik']);
  const idxKanal = colIndex(['kanalpencairan', 'kanal']);
  const idxCatatan = colIndex(['catatan', 'keterangan']);

  if (idxNama === -1 || idxNisn === -1 || idxKelas === -1) {
    return {
      validRows: [],
      errors: [
        {
          line: 1,
          message: 'Header wajib mencakup kolom Nama, NISN, dan Kelas.',
        },
      ],
    };
  }

  const validRows: TarunaFormInput[] = [];
  const errors: CsvImportRowError[] = [];

  for (let rowIdx = 1; rowIdx < records.length; rowIdx += 1) {
    const lineNumber = rowIdx + 1;
    const cells = records[rowIdx];
    const getCell = (idx: number) => (idx >= 0 && idx < cells.length ? cells[idx] : '');

    const nominalParsed = idxNominal >= 0 ? parseCsvNominal(getCell(idxNominal)) : DEFAULT_NOMINAL_PIP;
    const stages = enforceStageInvariants({
      rekeningAktif: parseBooleanCell(getCell(idxRekAktif)),
      danaMasuk: parseBooleanCell(getCell(idxDanaMasuk)),
      danaDitarik: parseBooleanCell(getCell(idxDanaDitarik)),
    });

    const candidate: TarunaFormInput = {
      nama: getCell(idxNama),
      nisn: getCell(idxNisn).replace(/\s+/g, ''),
      kelas: getCell(idxKelas),
      waliKelas: getCell(idxWali),
      jurusan: normalizeJurusan(getCell(idxJurusan)),
      tahap: getCell(idxTahun) || DEFAULT_TAHUN_PENYALURAN,
      nominal: Number.isFinite(nominalParsed) && nominalParsed > 0 ? nominalParsed : DEFAULT_NOMINAL_PIP,
      rekeningAktif: stages.rekeningAktif,
      noRekening: getCell(idxNoRek),
      tanggalAktivasi: getCell(idxTglAktif),
      danaMasuk: stages.danaMasuk,
      tanggalDanaMasuk: getCell(idxTglMasuk),
      danaDitarik: stages.danaDitarik,
      tanggalTarik: getCell(idxTglTarik),
      kanalPencairan: getCell(idxKanal),
      checkedDocs: [],
      catatan: getCell(idxCatatan),
    };

    const rowErrors = validateTarunaInput(candidate);
    if (rowErrors.length > 0) {
      errors.push({ line: lineNumber, message: rowErrors.join(' ') });
    } else {
      validRows.push(candidate);
    }
  }

  return { validRows, errors };
}

function escapeCsvCell(value: string | number | boolean): string {
  const raw = String(value ?? '');
  // Cegah formula injection saat dibuka di Excel/Sheets (hanya untuk nilai string).
  const safe = typeof value === 'string' && /^[=+\-@\t\r]/.test(raw) ? `'${raw}` : raw;
  if (/[,"\r\n]/.test(safe)) {
    return `"${safe.replace(/"/g, '""')}"`;
  }
  return safe;
}

export function exportTarunaToCsv(rows: Taruna[]): string {
  const headers = [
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
  ];

  const csvRows = [headers.join(',')];
  for (const row of rows) {
    csvRows.push(
      [
        row.nama,
        row.nisn,
        row.kelas,
        row.waliKelas,
        row.jurusan,
        row.tahap,
        row.nominal,
        row.rekeningAktif ? 'Ya' : 'Belum',
        row.noRekening,
        row.tanggalAktivasi,
        row.danaMasuk ? 'Ya' : 'Belum',
        row.tanggalDanaMasuk,
        row.danaDitarik ? 'Ya' : 'Belum',
        row.tanggalTarik,
        row.kanalPencairan,
        row.catatan,
      ]
        .map(escapeCsvCell)
        .join(','),
    );
  }

  return csvRows.join('\n');
}

export const CSV_TEMPLATE_SAMPLE = [
  'Nama,NISN,Kelas,Wali Kelas,Kompetensi Keahlian,Tahun Penyaluran,Nominal,Rekening Aktif,No Rekening,Dana Masuk,Dana Ditarik',
  'Ahmad Pratama,0081234567,XI NKPI 1,Budi Santoso,Nautika Kapal Penangkapan Ikan,2026,1800000,Ya,1234567890,Belum,Belum',
].join('\n');
