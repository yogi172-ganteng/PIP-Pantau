import React, { useRef, useState } from 'react';
import { useDialogFocus } from './useDialogFocus';
import { AlertCircle, CheckCircle2, FileSpreadsheet, Plus, Trash2, Upload, X } from 'lucide-react';
import { CSV_TEMPLATE_SAMPLE, CsvParseResult, parseTarunaCsv } from '../pip/csv';
import { formatThousandDots, parseNominalInput, validateTarunaInput } from '../pip/schema';
import {
  DEFAULT_NOMINAL_PIP,
  DEFAULT_TAHUN_PENYALURAN,
  JURUSAN_OPTIONS,
  TarunaFormInput,
} from '../pip/types';

export function AddTarunaModal({
  open,
  onClose,
  onCreate,
}: {
  open: boolean;
  onClose: () => void;
  onCreate: (input: TarunaFormInput) => Promise<void>;
}) {
  const [nama, setNama] = useState('');
  const [nisn, setNisn] = useState('');
  const [kelas, setKelas] = useState('');
  const [waliKelas, setWaliKelas] = useState('');
  const [jurusan, setJurusan] = useState<TarunaFormInput['jurusan']>(JURUSAN_OPTIONS[0]);
  const [tahap, setTahap] = useState(DEFAULT_TAHUN_PENYALURAN);
  const [nominal, setNominal] = useState(DEFAULT_NOMINAL_PIP);
  const [errorMsg, setErrorMsg] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, open, onClose);

  if (!open) return null;

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const candidate: TarunaFormInput = {
      nama,
      nisn,
      kelas,
      waliKelas,
      jurusan,
      tahap,
      nominal,
    };
    const errors = validateTarunaInput(candidate);
    if (errors.length > 0) {
      setErrorMsg(errors.join(' '));
      return;
    }

    setErrorMsg('');
    setSubmitting(true);
    try {
      await onCreate(candidate);
      setNama('');
      setNisn('');
      setKelas('');
      setWaliKelas('');
      setTahap(DEFAULT_TAHUN_PENYALURAN);
      setNominal(DEFAULT_NOMINAL_PIP);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menambah data Taruna.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        ref={dialogRef}
        aria-labelledby="add-taruna-title"
        className="relative z-10 w-full max-w-lg bg-white border border-[#E5E2DC] rounded-2xl overflow-hidden"
      >
        <div className="px-6 py-4 border-b border-[#E5E2DC] flex items-center justify-between">
          <h2 id="add-taruna-title" className="text-base font-bold text-[#16242B]">
            Tambah Taruna Penerima PIP
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal tambah taruna"
            className="p-1.5 rounded-lg text-[#5A6A72] hover:bg-[#F7F6F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4 text-sm">
          {errorMsg && (
            <div className="flex items-start gap-2 p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
              <AlertCircle className="w-4 h-4 shrink-0 mt-0.5" />
              <span>{errorMsg}</span>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div className="sm:col-span-2">
              <label htmlFor="add-nama" className="block text-xs font-medium text-[#5A6A72] mb-1">
                Nama Lengkap Taruna
              </label>
              <input
                id="add-nama"
                type="text"
                required
                value={nama}
                onChange={(e) => setNama(e.target.value)}
                placeholder="Nama sesuai dapodik / buku SimPel"
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
              />
            </div>

            <div>
              <label htmlFor="add-nisn" className="block text-xs font-medium text-[#5A6A72] mb-1">
                NISN (10 Digit)
              </label>
              <input
                id="add-nisn"
                type="text"
                required
                maxLength={10}
                value={nisn}
                onChange={(e) => setNisn(e.target.value.replace(/[^0-9]/g, ''))}
                placeholder="0081234567"
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm font-mono tabular-nums"
              />
            </div>

            <div>
              <label htmlFor="add-kelas" className="block text-xs font-medium text-[#5A6A72] mb-1">
                Kelas
              </label>
              <input
                id="add-kelas"
                type="text"
                required
                value={kelas}
                onChange={(e) => setKelas(e.target.value)}
                placeholder="Contoh: XI NKPI 1"
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
              />
            </div>

            <div>
              <label htmlFor="add-wali" className="block text-xs font-medium text-[#5A6A72] mb-1">
                Nama Wali Kelas
              </label>
              <input
                id="add-wali"
                type="text"
                value={waliKelas}
                onChange={(e) => setWaliKelas(e.target.value)}
                placeholder="Opsional"
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
              />
            </div>

            <div>
              <label htmlFor="add-tahun" className="block text-xs font-medium text-[#5A6A72] mb-1">
                Tahun Penyaluran
              </label>
              <input
                id="add-tahun"
                type="text"
                required
                value={tahap}
                onChange={(e) => setTahap(e.target.value)}
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm font-mono tabular-nums"
              />
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="add-jurusan" className="block text-xs font-medium text-[#5A6A72] mb-1">
                Kompetensi Keahlian
              </label>
              <select
                id="add-jurusan"
                value={jurusan}
                onChange={(e) => setJurusan(e.target.value as TarunaFormInput['jurusan'])}
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm bg-white"
              >
                {JURUSAN_OPTIONS.map((j) => (
                  <option key={j} value={j}>
                    {j}
                  </option>
                ))}
              </select>
            </div>

            <div className="sm:col-span-2">
              <label htmlFor="add-nominal" className="block text-xs font-medium text-[#5A6A72] mb-1">
                Nominal Dana (Rp)
              </label>
              <input
                id="add-nominal"
                type="text"
                inputMode="numeric"
                value={formatThousandDots(nominal)}
                onChange={(e) => setNominal(parseNominalInput(e.target.value))}
                placeholder="1.800.000"
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm font-mono tabular-nums"
              />
            </div>
          </div>

          <div className="pt-4 border-t border-[#E5E2DC] flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-xs font-medium text-[#4A5A63] border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg whitespace-nowrap"
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-55 rounded-lg whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              {submitting ? 'Menyimpan...' : 'Simpan Taruna'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

export function ImportCsvModal({
  open,
  onClose,
  onImportRows,
}: {
  open: boolean;
  onClose: () => void;
  onImportRows: (rows: TarunaFormInput[]) => Promise<void>;
}) {
  const [csvText, setCsvText] = useState('');
  const [parsed, setParsed] = useState<CsvParseResult | null>(null);
  const [importing, setImporting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, open, onClose);

  if (!open) return null;

  function handleParse(text: string) {
    setCsvText(text);
    if (!text.trim()) {
      setParsed(null);
      return;
    }
    setParsed(parseTarunaCsv(text));
  }

  function handleFileChange(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 2 * 1024 * 1024) {
      setParsed({
        validRows: [],
        errors: [{ line: 1, message: 'Ukuran berkas melebihi 2MB. Perkecil berkas lalu coba lagi.' }],
      });
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      handleParse(String(reader.result ?? ''));
    };
    reader.readAsText(file);
  }

  async function handleConfirmImport() {
    if (!parsed || parsed.validRows.length === 0) return;
    setImporting(true);
    try {
      await onImportRows(parsed.validRows);
      setCsvText('');
      setParsed(null);
      onClose();
    } finally {
      setImporting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40" onClick={onClose} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        ref={dialogRef}
        aria-labelledby="import-csv-title"
        className="relative z-10 w-full max-w-2xl bg-white border border-[#E5E2DC] rounded-2xl overflow-hidden max-h-[90vh] flex flex-col"
      >
        <div className="px-6 py-4 border-b border-[#E5E2DC] flex items-center justify-between">
          <div className="flex items-center gap-2">
            <FileSpreadsheet className="w-4 h-4 text-[#0F3542]" />
            <h2 id="import-csv-title" className="text-base font-bold text-[#16242B]">
              Impor Data Taruna dari CSV
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup modal impor CSV"
            className="p-1.5 rounded-lg text-[#5A6A72] hover:bg-[#F7F6F2]"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="p-6 space-y-4 overflow-y-auto text-sm">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <label className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#16242B] bg-[#FAF9F6] border border-[#D8D4CC] hover:bg-[#F3F0EA] rounded-lg cursor-pointer">
              <Upload className="w-3.5 h-3.5" />
              <span>Pilih Berkas .CSV</span>
              <input type="file" accept=".csv,text/csv" onChange={handleFileChange} className="sr-only" />
            </label>

            <button
              type="button"
              onClick={() => handleParse(CSV_TEMPLATE_SAMPLE)}
              className="text-xs font-medium text-[#B8420A] hover:underline"
            >
              Isi Contoh Format CSV
            </button>
          </div>

          <div>
            <label htmlFor="csv-textarea" className="block text-xs font-medium text-[#5A6A72] mb-1">
              Atau tempel teks CSV langsung di sini
            </label>
            <textarea
              id="csv-textarea"
              rows={6}
              value={csvText}
              onChange={(e) => handleParse(e.target.value)}
              placeholder="Nama,NISN,Kelas,Wali Kelas,Kompetensi Keahlian,Tahun Penyaluran,Nominal"
              className="w-full p-3 border border-[#D8D4CC] rounded-lg text-xs font-mono"
            />
          </div>

          {parsed && (
            <div className="space-y-2 p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E2DC] text-xs">
              <div className="flex items-center gap-2 text-[#15803D] font-medium">
                <CheckCircle2 className="w-4 h-4" />
                <span>{parsed.validRows.length} baris valid siap diimpor</span>
              </div>
              {parsed.errors.length > 0 && (
                <div className="space-y-1 text-[#991B1B] pt-1">
                  <p className="font-medium">{parsed.errors.length} baris dilewati karena error:</p>
                  <ul className="list-disc pl-5 space-y-0.5 max-h-28 overflow-y-auto">
                    {parsed.errors.map((err, idx) => (
                      <li key={idx}>
                        Baris {err.line}: {err.message}
                      </li>
                    ))}
                  </ul>
                </div>
              )}
            </div>
          )}
        </div>

        <div className="px-6 py-4 border-t border-[#E5E2DC] flex items-center justify-end gap-2">
          <button
            type="button"
            onClick={onClose}
            className="px-4 py-2 text-xs font-medium text-[#4A5A63] border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={!parsed || parsed.validRows.length === 0 || importing}
            onClick={() => void handleConfirmImport()}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-55 rounded-lg whitespace-nowrap"
          >
            {importing ? 'Mengimpor...' : `Impor ${parsed?.validRows.length ?? 0} Taruna`}
          </button>
        </div>
      </div>
    </div>
  );
}

export function ConfirmDeleteModal({
  open,
  title,
  message,
  onCancel,
  onConfirm,
}: {
  open: boolean;
  title: string;
  message: string;
  onCancel: () => void;
  onConfirm: () => Promise<void>;
}) {
  const [deleting, setDeleting] = useState(false);
  const dialogRef = useRef<HTMLDivElement>(null);
  useDialogFocus(dialogRef, open, onCancel);

  if (!open) return null;

  async function handleConfirm() {
    setDeleting(true);
    try {
      await onConfirm();
      onCancel();
    } finally {
      setDeleting(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/40" onClick={onCancel} aria-hidden="true" />
      <div
        role="dialog"
        aria-modal="true"
        ref={dialogRef}
        aria-labelledby="confirm-delete-title"
        className="relative z-10 max-w-md w-full bg-white border border-[#E5E2DC] rounded-2xl p-6 space-y-4"
      >
        <div className="flex items-center gap-2.5 text-[#DC2626]">
          <Trash2 className="w-5 h-5 shrink-0" />
          <h2 id="confirm-delete-title" className="text-base font-bold text-[#16242B]">
            {title}
          </h2>
        </div>
        <p className="text-sm text-[#4A5A63] leading-relaxed">{message}</p>
        <div className="flex items-center justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onCancel}
            className="px-4 py-2 text-xs font-medium text-[#4A5A63] border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg whitespace-nowrap"
          >
            Batal
          </button>
          <button
            type="button"
            disabled={deleting}
            onClick={() => void handleConfirm()}
            className="px-4 py-2 text-xs font-semibold text-white bg-[#DC2626] hover:bg-[#B91C1C] disabled:opacity-55 rounded-lg whitespace-nowrap"
          >
            {deleting ? 'Menghapus...' : 'Ya, Hapus'}
          </button>
        </div>
      </div>
    </div>
  );
}
