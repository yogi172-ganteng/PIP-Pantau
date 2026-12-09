import React, { useEffect, useRef, useState } from 'react';
import { useDialogFocus } from './useDialogFocus';
import { Check, Save, Trash2, X } from 'lucide-react';
import {
  applyStageToggle,
  canEditTarunaStatus,
  canManageMasterData,
  formatDateTimeId,
  formatRupiah,
  formatThousandDots,
  parseNominalInput,
} from '../pip/schema';
import {
  CHECKLIST_DOCS,
  JURUSAN_OPTIONS,
  KANAL_PENCAIRAN_OPTIONS,
  Taruna,
  TarunaFormInput,
  UserProfile,
} from '../pip/types';

interface TarunaDetailDrawerProps {
  taruna: Taruna | null;
  profile: UserProfile;
  onClose: () => void;
  onSave: (tarunaId: string, updated: TarunaFormInput) => Promise<void>;
  onDelete: (taruna: Taruna) => void;
}

export function TarunaDetailDrawer({
  taruna,
  profile,
  onClose,
  onSave,
  onDelete,
}: TarunaDetailDrawerProps) {
  const [form, setForm] = useState<TarunaFormInput | null>(null);
  const [saving, setSaving] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const formForIdRef = useRef<string | null>(null);

  useEffect(() => {
    if (!taruna) {
      formForIdRef.current = null;
      setForm(null);
      setErrorMsg('');
      return;
    }
    // Hanya isi ulang form saat baris berubah — refetch realtime tidak boleh menghapus ketikan.
    if (formForIdRef.current === taruna.id) return;
    formForIdRef.current = taruna.id;
    setForm({
      nama: taruna.nama,
      nisn: taruna.nisn,
      kelas: taruna.kelas,
      waliKelas: taruna.waliKelas,
      jurusan: taruna.jurusan,
      tahap: taruna.tahap,
      nominal: taruna.nominal,
      rekeningAktif: taruna.rekeningAktif,
      noRekening: taruna.noRekening,
      tanggalAktivasi: taruna.tanggalAktivasi,
      danaMasuk: taruna.danaMasuk,
      tanggalDanaMasuk: taruna.tanggalDanaMasuk,
      danaDitarik: taruna.danaDitarik,
      tanggalTarik: taruna.tanggalTarik,
      kanalPencairan: taruna.kanalPencairan,
      checkedDocs: [...taruna.checkedDocs],
      catatan: taruna.catatan,
    });
    setErrorMsg('');
  }, [taruna]);

  const [isXlViewport, setIsXlViewport] = useState(
    () => typeof window !== 'undefined' && window.matchMedia('(min-width: 1280px)').matches,
  );

  useEffect(() => {
    const query = window.matchMedia('(min-width: 1280px)');
    const onChange = () => setIsXlViewport(query.matches);
    query.addEventListener('change', onChange);
    return () => query.removeEventListener('change', onChange);
  }, []);

  const dialogRef = useRef<HTMLElement>(null);
  // Overlay di bawah xl = modal (kunci Tab); panel statis di xl = jangan kunci Tab.
  useDialogFocus(dialogRef, Boolean(taruna && form), onClose, { trap: !isXlViewport });

  if (!taruna || !form) return null;

  const isKepalaReadOnly = profile.role === 'kepala_smk';
  const isAdmin = canManageMasterData(profile);
  const canEdit = canEditTarunaStatus(profile, taruna);

  function toggleStage(field: 'rekeningAktif' | 'danaMasuk' | 'danaDitarik') {
    if (!canEdit || !form) return;
    const next = applyStageToggle(
      {
        rekeningAktif: Boolean(form.rekeningAktif),
        danaMasuk: Boolean(form.danaMasuk),
        danaDitarik: Boolean(form.danaDitarik),
      },
      field,
      !form[field],
    );
    setForm({ ...form, ...next });
  }

  function toggleDoc(docId: string) {
    if (!canEdit || !form) return;
    const current = form.checkedDocs ?? [];
    const next = current.includes(docId)
      ? current.filter((d) => d !== docId)
      : [...current, docId];
    setForm({ ...form, checkedDocs: next });
  }

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!taruna || !form || !canEdit) return;
    setErrorMsg('');
    setSaving(true);
    try {
      await onSave(taruna.id, form);
      onClose();
    } catch (err: unknown) {
      setErrorMsg(err instanceof Error ? err.message : 'Gagal menyimpan perubahan.');
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex justify-end xl:static xl:inset-auto xl:z-auto xl:block xl:min-w-0">
      <div className="fixed inset-0 bg-black/40 xl:hidden" onClick={onClose} aria-hidden="true" />
      <aside
        role="dialog"
        aria-modal="true"
        ref={dialogRef}
        aria-labelledby="drawer-taruna-title"
        className="relative z-10 w-full max-w-xl bg-white h-full overflow-y-auto border-l border-[#E5E2DC] flex flex-col xl:max-w-none xl:h-auto xl:border xl:border-[#E5E2DC] xl:rounded-xl xl:sticky xl:top-20 xl:max-h-[calc(100vh-6rem)]"
      >
        {/* Header (NISN sengaja disembunyikan) */}
        <div className="px-6 py-5 border-b border-[#E5E2DC] flex items-start justify-between gap-4 sticky top-0 bg-white z-10">
          <div className="space-y-1 min-w-0">
            <h2 id="drawer-taruna-title" className="text-lg font-bold text-[#16242B] truncate">
              {taruna.nama}
            </h2>
            <p className="text-xs text-[#5A6A72]">
              {taruna.kelas}
              {taruna.waliKelas ? ` · Wali: ${taruna.waliKelas}` : ''}
              {' · '}
              {taruna.jurusan}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup panel detail"
            className="p-2 rounded-lg text-[#5A6A72] hover:text-[#16242B] hover:bg-[#F7F6F2]"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Pure Read-Only View for Kepala Sekolah */}
        {isKepalaReadOnly ? (
          <div className="p-6 space-y-6 flex-1 text-sm">
            <div className="grid grid-cols-2 gap-4 pb-5 border-b border-[#E5E2DC]">
              <div>
                <p className="text-xs text-[#5A6A72]">Tahun Penyaluran</p>
                <p className="mt-1 font-medium text-[#16242B] font-mono tabular-nums">
                  {taruna.tahap}
                </p>
              </div>
              <div>
                <p className="text-xs text-[#5A6A72]">Nominal PIP</p>
                <p className="mt-1 font-mono tabular-nums font-semibold text-[#16242B]">
                  {formatRupiah(taruna.nominal)}
                </p>
              </div>
            </div>

            <div className="space-y-3 pb-5 border-b border-[#E5E2DC]">
              <h3 className="text-sm font-semibold text-[#16242B]">Status 3 Tahap Penyaluran</h3>
              <dl className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#4A5A63]">1. Aktivasi Rekening</dt>
                  <dd className="text-right">
                    <span className={taruna.rekeningAktif ? 'font-semibold text-[#15803D]' : 'text-[#5A6A72]'}>
                      {taruna.rekeningAktif ? 'Sudah Aktif' : 'Belum Aktif'}
                    </span>
                    {taruna.noRekening && (
                      <p className="text-xs font-mono tabular-nums text-[#5A6A72]">
                        No. Rek: {taruna.noRekening}
                        {taruna.tanggalAktivasi ? ` · ${taruna.tanggalAktivasi}` : ''}
                      </p>
                    )}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#4A5A63]">2. Dana Masuk Rekening</dt>
                  <dd className="text-right">
                    <span className={taruna.danaMasuk ? 'font-semibold text-[#0369A1]' : 'text-[#5A6A72]'}>
                      {taruna.danaMasuk ? 'Sudah Masuk' : 'Belum Masuk'}
                    </span>
                    {taruna.tanggalDanaMasuk && (
                      <p className="text-xs text-[#5A6A72] font-mono tabular-nums">
                        {taruna.tanggalDanaMasuk}
                      </p>
                    )}
                  </dd>
                </div>

                <div className="flex items-start justify-between gap-3">
                  <dt className="text-[#4A5A63]">3. Penarikan Dana</dt>
                  <dd className="text-right">
                    <span className={taruna.danaDitarik ? 'font-semibold text-[#15803D]' : 'text-[#5A6A72]'}>
                      {taruna.danaDitarik ? 'Sudah Ditarik' : 'Belum Ditarik'}
                    </span>
                    {(taruna.kanalPencairan || taruna.tanggalTarik) && (
                      <p className="text-xs text-[#5A6A72]">
                        {taruna.kanalPencairan || ''}
                        {taruna.tanggalTarik ? ` · ${taruna.tanggalTarik}` : ''}
                      </p>
                    )}
                  </dd>
                </div>
              </dl>
            </div>

            <div className="space-y-2 pb-5 border-b border-[#E5E2DC]">
              <h3 className="text-sm font-semibold text-[#16242B]">Kelengkapan Berkas</h3>
              <ul className="space-y-1.5">
                {CHECKLIST_DOCS.map((docItem) => {
                  const checked = taruna.checkedDocs.includes(docItem.id);
                  return (
                    <li key={docItem.id} className="flex items-center justify-between text-xs">
                      <span className="text-[#4A5A63]">{docItem.label}</span>
                      <span className={checked ? 'font-semibold text-[#15803D]' : 'text-[#8E9BA1]'}>
                        {checked ? 'Lengkap' : 'Belum'}
                      </span>
                    </li>
                  );
                })}
              </ul>
            </div>

            <div className="space-y-1.5">
              <h3 className="text-sm font-semibold text-[#16242B]">Catatan Operator / Wali Kelas</h3>
              <p className="text-sm text-[#4A5A63] whitespace-pre-wrap">
                {taruna.catatan || 'Tidak ada catatan.'}
              </p>
              <p className="pt-3 text-xs text-[#8E9BA1]">
                Diperbarui oleh {taruna.updatedByName} · {formatDateTimeId(taruna.updatedAt)}
              </p>
            </div>
          </div>
        ) : (
          /* Interactive Form for Admin and Assigned Wali Kelas */
          <form onSubmit={handleSubmit} className="p-6 space-y-6 flex-1 text-sm">
            {errorMsg && (
              <div className="p-3 rounded-lg bg-[#FEF2F2] border border-[#FECACA] text-xs text-[#991B1B]">
                {errorMsg}
              </div>
            )}

            {/* Core Identity (Admin Editable, Wali Kelas Read-Only) */}
            {isAdmin ? (
              <div className="space-y-3 pb-5 border-b border-[#E5E2DC]">
                <h3 className="text-sm font-semibold text-[#16242B]">Identitas Taruna</h3>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="detail-nama" className="block text-xs font-medium text-[#5A6A72] mb-1">
                      Nama Lengkap
                    </label>
                    <input
                      id="detail-nama"
                      type="text"
                      required
                      value={form.nama}
                      onChange={(e) => setForm({ ...form, nama: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="detail-nisn" className="block text-xs font-medium text-[#5A6A72] mb-1">
                      NISN (10 Digit)
                    </label>
                    <input
                      id="detail-nisn"
                      type="text"
                      required
                      maxLength={10}
                      value={form.nisn}
                      onChange={(e) => setForm({ ...form, nisn: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="detail-kelas" className="block text-xs font-medium text-[#5A6A72] mb-1">
                      Kelas
                    </label>
                    <input
                      id="detail-kelas"
                      type="text"
                      required
                      value={form.kelas}
                      onChange={(e) => setForm({ ...form, kelas: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
                    />
                  </div>
                  <div>
                    <label htmlFor="detail-wali" className="block text-xs font-medium text-[#5A6A72] mb-1">
                      Nama Wali Kelas
                    </label>
                    <input
                      id="detail-wali"
                      type="text"
                      value={form.waliKelas}
                      onChange={(e) => setForm({ ...form, waliKelas: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
                    />
                  </div>
                  <div className="sm:col-span-2">
                    <label htmlFor="detail-jurusan" className="block text-xs font-medium text-[#5A6A72] mb-1">
                      Kompetensi Keahlian
                    </label>
                    <select
                      id="detail-jurusan"
                      value={form.jurusan}
                      onChange={(e) =>
                        setForm({ ...form, jurusan: e.target.value as TarunaFormInput['jurusan'] })
                      }
                      className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm bg-white"
                    >
                      {JURUSAN_OPTIONS.map((j) => (
                        <option key={j} value={j}>
                          {j}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="detail-tahun" className="block text-xs font-medium text-[#5A6A72] mb-1">
                      Tahun Penyaluran
                    </label>
                    <input
                      id="detail-tahun"
                      type="text"
                      value={form.tahap}
                      onChange={(e) => setForm({ ...form, tahap: e.target.value })}
                      className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="detail-nominal" className="block text-xs font-medium text-[#5A6A72] mb-1">
                      Nominal (Rp)
                    </label>
                    <input
                      id="detail-nominal"
                      type="text"
                      inputMode="numeric"
                      value={formatThousandDots(form.nominal)}
                      onChange={(e) =>
                        setForm({ ...form, nominal: parseNominalInput(e.target.value) })
                      }
                      placeholder="1.800.000"
                      className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm font-mono tabular-nums"
                    />
                  </div>
                </div>
              </div>
            ) : (
              <div className="grid grid-cols-2 gap-3 pb-4 border-b border-[#E5E2DC] text-xs">
                <div>
                  <span className="text-[#5A6A72]">Tahun Penyaluran</span>
                  <p className="font-medium text-[#16242B] font-mono tabular-nums">
                    {taruna.tahap}
                  </p>
                </div>
                <div>
                  <span className="text-[#5A6A72]">Nominal</span>
                  <p className="font-mono tabular-nums font-semibold text-[#16242B]">
                    {formatRupiah(taruna.nominal)}
                  </p>
                </div>
              </div>
            )}

            {/* 3-Stage Disbursement Controls */}
            <div className="space-y-4 pb-5 border-b border-[#E5E2DC]">
              <h3 className="text-sm font-semibold text-[#16242B]">Progres 3 Tahap SimPel BNI</h3>

              {/* Stage 1 */}
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E2DC] space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="font-medium text-[#16242B]">1. Rekening SimPel Aktif</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.rekeningAktif)}
                    onChange={() => toggleStage('rekeningAktif')}
                    className="w-4 h-4 rounded border-[#C5C0B6] text-[#EA580C]"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="detail-norek" className="block text-xs text-[#5A6A72] mb-1">
                      Nomor Rekening BNI
                    </label>
                    <input
                      id="detail-norek"
                      type="text"
                      value={form.noRekening ?? ''}
                      onChange={(e) => setForm({ ...form, noRekening: e.target.value })}
                      placeholder="Contoh: 1234567890"
                      className="w-full px-3 py-1.5 bg-white border border-[#D8D4CC] rounded-lg text-xs font-mono tabular-nums"
                    />
                  </div>
                  <div>
                    <label htmlFor="detail-tgl-aktif" className="block text-xs text-[#5A6A72] mb-1">
                      Tanggal Aktivasi
                    </label>
                    <input
                      id="detail-tgl-aktif"
                      type="date"
                      value={form.tanggalAktivasi ?? ''}
                      onChange={(e) => setForm({ ...form, tanggalAktivasi: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-[#D8D4CC] rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>
              </div>

              {/* Stage 2 */}
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E2DC] space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="font-medium text-[#16242B]">2. Dana Masuk Rekening</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.danaMasuk)}
                    onChange={() => toggleStage('danaMasuk')}
                    className="w-4 h-4 rounded border-[#C5C0B6] text-[#EA580C]"
                  />
                </label>
                <div>
                  <label htmlFor="detail-tgl-masuk" className="block text-xs text-[#5A6A72] mb-1">
                    Tanggal Dana Masuk
                  </label>
                  <input
                    id="detail-tgl-masuk"
                    type="date"
                    value={form.tanggalDanaMasuk ?? ''}
                    onChange={(e) => setForm({ ...form, tanggalDanaMasuk: e.target.value })}
                    className="w-full px-3 py-1.5 bg-white border border-[#D8D4CC] rounded-lg text-xs font-mono"
                  />
                </div>
              </div>

              {/* Stage 3 */}
              <div className="p-4 rounded-xl bg-[#FAF9F6] border border-[#E5E2DC] space-y-3">
                <label className="flex items-center justify-between gap-3 cursor-pointer">
                  <span className="font-medium text-[#16242B]">3. Dana Sudah Ditarik</span>
                  <input
                    type="checkbox"
                    checked={Boolean(form.danaDitarik)}
                    onChange={() => toggleStage('danaDitarik')}
                    className="w-4 h-4 rounded border-[#C5C0B6] text-[#EA580C]"
                  />
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                  <div>
                    <label htmlFor="detail-kanal" className="block text-xs text-[#5A6A72] mb-1">
                      Kanal Pencairan
                    </label>
                    <select
                      id="detail-kanal"
                      value={form.kanalPencairan ?? ''}
                      onChange={(e) => setForm({ ...form, kanalPencairan: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-[#D8D4CC] rounded-lg text-xs"
                    >
                      <option value="">Pilih kanal pencairan</option>
                      {KANAL_PENCAIRAN_OPTIONS.map((k) => (
                        <option key={k} value={k}>
                          {k}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label htmlFor="detail-tgl-tarik" className="block text-xs text-[#5A6A72] mb-1">
                      Tanggal Penarikan
                    </label>
                    <input
                      id="detail-tgl-tarik"
                      type="date"
                      value={form.tanggalTarik ?? ''}
                      onChange={(e) => setForm({ ...form, tanggalTarik: e.target.value })}
                      className="w-full px-3 py-1.5 bg-white border border-[#D8D4CC] rounded-lg text-xs font-mono"
                    />
                  </div>
                </div>
              </div>
            </div>

            {/* Document Checklist */}
            <div className="space-y-2.5 pb-5 border-b border-[#E5E2DC]">
              <h3 className="text-sm font-semibold text-[#16242B]">Kelengkapan Berkas</h3>
              <div className="space-y-2">
                {CHECKLIST_DOCS.map((docItem) => {
                  const checked = (form.checkedDocs ?? []).includes(docItem.id);
                  return (
                    <label
                      key={docItem.id}
                      className="flex items-center gap-2.5 text-xs text-[#16242B] cursor-pointer"
                    >
                      <span
                        className={`w-4 h-4 rounded border flex items-center justify-center shrink-0 ${
                          checked
                            ? 'bg-[#0F3542] border-[#0F3542] text-white'
                            : 'bg-white border-[#C5C0B6]'
                        }`}
                      >
                        {checked && <Check className="w-3 h-3" />}
                      </span>
                      <input
                        type="checkbox"
                        className="sr-only"
                        checked={checked}
                        onChange={() => toggleDoc(docItem.id)}
                      />
                      <span>{docItem.label}</span>
                    </label>
                  );
                })}
              </div>
            </div>

            {/* Notes */}
            <div className="space-y-1.5">
              <label htmlFor="detail-catatan" className="block text-sm font-semibold text-[#16242B]">
                Catatan
              </label>
              <textarea
                id="detail-catatan"
                rows={3}
                maxLength={1000}
                value={form.catatan ?? ''}
                onChange={(e) => setForm({ ...form, catatan: e.target.value })}
                placeholder="Tambahkan catatan kendala aktivasi, jadwal ke bank, dll."
                className="w-full px-3 py-2 border border-[#D8D4CC] rounded-lg text-sm"
              />
            </div>

            {/* Sticky Action Footer */}
            <div className="pt-4 border-t border-[#E5E2DC] flex items-center justify-between gap-3">
              {isAdmin ? (
                <button
                  type="button"
                  onClick={() => onDelete(taruna)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#DC2626] border border-[#FECACA] hover:bg-[#FEF2F2] rounded-lg whitespace-nowrap"
                >
                  <Trash2 className="w-3.5 h-3.5" />
                  Hapus Taruna
                </button>
              ) : (
                <span className="text-xs text-[#5A6A72]">Perubahan tercatat di log audit</span>
              )}

              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 text-xs font-medium text-[#4A5A63] border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg whitespace-nowrap"
                >
                  Batal
                </button>
                <button
                  type="submit"
                  disabled={saving}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] disabled:opacity-55 rounded-lg whitespace-nowrap"
                >
                  <Save className="w-3.5 h-3.5" />
                  {saving ? 'Menyimpan...' : 'Simpan Perubahan'}
                </button>
              </div>
            </div>
          </form>
        )}
      </aside>
    </div>
  );
}
