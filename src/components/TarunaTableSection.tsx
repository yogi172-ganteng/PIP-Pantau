import React, { useEffect, useMemo, useState } from 'react';
import {
  ChevronLeft,
  ChevronRight,
  Eye,
  Search,
  Trash2,
} from 'lucide-react';
import {
  formatRupiah,
  getTarunaStage,
} from '../pip/schema';
import {
  JURUSAN_OPTIONS,
  StageFilter,
  Taruna,
  UserProfile,
} from '../pip/types';

interface TarunaTableSectionProps {
  profile: UserProfile;
  rows: Taruna[];
  allTaruna: Taruna[];
  searchQuery: string;
  onSearchChange: (q: string) => void;
  jurusanFilter: string;
  onJurusanFilterChange: (val: string) => void;
  kelasFilter: string;
  onKelasFilterChange: (val: string) => void;
  stageFilter: StageFilter;
  onStageFilterChange: (val: StageFilter) => void;
  tahunFilter: string;
  onTahunFilterChange: (val: string) => void;
  onSelectTaruna: (taruna: Taruna) => void;
  onBulkUpdateStage: (ids: string[], stage: 'rekeningAktif' | 'danaMasuk' | 'danaDitarik', tanggalTarik?: string) => void;
  onRequestDeleteTaruna: (taruna: Taruna) => void;
  onRequestBulkDelete: (ids: string[]) => void;
}

const STAGE_BADGE_TEXT: Record<'neutral' | 'amber' | 'blue' | 'green', string> = {
  neutral: 'text-[#5A6A72]',
  amber: 'text-[#B45309] font-medium',
  blue: 'text-[#0369A1] font-medium',
  green: 'text-[#15803D] font-semibold',
};

export function TarunaTableSection({
  profile,
  rows,
  allTaruna,
  searchQuery,
  onSearchChange,
  jurusanFilter,
  onJurusanFilterChange,
  kelasFilter,
  onKelasFilterChange,
  stageFilter,
  onStageFilterChange,
  tahunFilter,
  onTahunFilterChange,
  onSelectTaruna,
  onBulkUpdateStage,
  onRequestDeleteTaruna,
  onRequestBulkDelete,
}: TarunaTableSectionProps) {
  const [pageSize, setPageSize] = useState<10 | 25 | 50 | 100>(10);
  const [currentPage, setCurrentPage] = useState(1);
  const [selectedIds, setSelectedIds] = useState<string[]>([]);
  const [showTarikPicker, setShowTarikPicker] = useState(false);
  const [tarikDate, setTarikDate] = useState('');

  const isAdmin = profile.role === 'admin';
  const isKepala = profile.role === 'kepala_smk';

  const uniqueKelas = useMemo(
    () =>
      Array.from(new Set(allTaruna.map((item) => item.kelas).filter(Boolean))).sort((a, b) =>
        a.localeCompare(b, 'id'),
      ),
    [allTaruna],
  );

  const uniqueTahun = useMemo(
    () =>
      Array.from(new Set(allTaruna.map((item) => item.tahap).filter(Boolean))).sort((a, b) =>
        b.localeCompare(a),
      ),
    [allTaruna],
  );

  const totalPages = Math.max(1, Math.ceil(rows.length / pageSize));
  const safePage = Math.min(currentPage, totalPages);
  const paginatedRows = useMemo(() => {
    const start = (safePage - 1) * pageSize;
    return rows.slice(start, start + pageSize);
  }, [rows, safePage, pageSize]);

  // Pilihan massal tidak boleh bertahan melewati perubahan filter (barisnya tak terlihat lagi).
  useEffect(() => {
    setSelectedIds([]);
  }, [searchQuery, jurusanFilter, kelasFilter, stageFilter, tahunFilter]);

  const visibleRowIds = useMemo(() => paginatedRows.map((r) => r.id), [paginatedRows]);
  const allVisibleSelected =
    isAdmin &&
    visibleRowIds.length > 0 &&
    visibleRowIds.every((id) => selectedIds.includes(id));

  function toggleSelectAllVisible() {
    if (!isAdmin) return;
    if (allVisibleSelected) {
      setSelectedIds((prev) => prev.filter((id) => !visibleRowIds.includes(id)));
    } else {
      setSelectedIds((prev) => Array.from(new Set([...prev, ...visibleRowIds])));
    }
  }

  function toggleRowSelection(id: string) {
    if (!isAdmin) return;
    setSelectedIds((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  }

  const pageNumbers = useMemo(() => {
    const pages: number[] = [];
    const start = Math.max(1, safePage - 2);
    const end = Math.min(totalPages, safePage + 2);
    for (let p = start; p <= end; p += 1) {
      pages.push(p);
    }
    return pages;
  }, [safePage, totalPages]);

  const trimmedSearchQuery = searchQuery.trim();
  const resultStatusText =
    rows.length === allTaruna.length
      ? `Total ${allTaruna.length} taruna`
      : rows.length === 0 && trimmedSearchQuery
        ? `0 hasil untuk “${trimmedSearchQuery}” dari ${allTaruna.length} taruna`
        : rows.length === 0
          ? `0 hasil filter dari ${allTaruna.length} taruna`
          : `Menampilkan ${rows.length} dari ${allTaruna.length} taruna`;

  function resetTableFilters() {
    onSearchChange('');
    onJurusanFilterChange('all');
    onKelasFilterChange('all');
    onStageFilterChange('all');
    onTahunFilterChange('all');
    setCurrentPage(1);
    document.getElementById('cari-taruna')?.focus({ preventScroll: true });
  }

  const emptyState = (
    <div className="mx-auto max-w-md space-y-2.5">
      <p className="text-sm font-medium text-[#16242B]">
        {allTaruna.length === 0
          ? 'Belum ada data taruna'
          : trimmedSearchQuery
            ? `Tidak ada hasil untuk “${trimmedSearchQuery}”`
            : 'Tidak ada taruna dengan filter ini'}
      </p>
      <p className="text-xs leading-relaxed text-[#5A6A72]">
        {allTaruna.length === 0
          ? 'Gunakan Tambah Taruna atau Impor CSV untuk mulai mencatat.'
          : trimmedSearchQuery
            ? 'Periksa ejaan nama, kelas, atau wali kelas, lalu coba lagi.'
            : 'Longgarkan filter atau tampilkan semua taruna.'}
      </p>
      {allTaruna.length > 0 && (
        <button
          type="button"
          onClick={resetTableFilters}
          className="inline-flex items-center justify-center px-3.5 py-2 text-xs font-medium bg-white border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg text-[#16242B] focus:outline-none focus:ring-2 focus:ring-[#0F3542]/20"
        >
          Atur ulang pencarian & filter
        </button>
      )}
    </div>
  );

  return (
    <section aria-labelledby="heading-tabel-taruna" className="bg-white border border-[#E5E2DC] rounded-xl">
      {/* Header & Filter Controls */}
      <div className="p-5 border-b border-[#E5E2DC] space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-3">
          <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
            <h1 id="heading-tabel-taruna" className="text-lg font-semibold text-[#16242B]">
              Daftar Taruna Penerima PIP
            </h1>
            <span role="status" aria-atomic="true" className="min-w-0 text-xs font-mono tabular-nums leading-snug text-[#5A6A72]">
              {resultStatusText}
            </span>
          </div>

          <div className="flex items-baseline gap-2 text-xs text-[#5A6A72]">
            <label htmlFor="page-size-select" className="whitespace-nowrap">
              Baris per halaman:
            </label>
            <select
              id="page-size-select"
              value={pageSize}
              onChange={(e) => {
                setPageSize(Number(e.target.value) as 10 | 25 | 50 | 100);
                setCurrentPage(1);
              }}
              className="px-2.5 py-1.5 bg-white border border-[#D8D4CC] rounded-lg text-xs font-mono tabular-nums text-[#16242B] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          <div className="relative lg:col-span-2">
            <Search className="w-4 h-4 text-[#718087] absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              id="cari-taruna"
              type="search"
              aria-label="Cari taruna"
              value={searchQuery}
              onChange={(e) => {
                onSearchChange(e.target.value);
                setCurrentPage(1);
              }}
              placeholder="Cari nama taruna, kelas, atau wali kelas..."
              className="w-full pl-9 pr-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B] placeholder:text-[#8E9BA1] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
            />
          </div>

          <select
            aria-label="Filter kompetensi keahlian"
            value={jurusanFilter}
            onChange={(e) => {
              onJurusanFilterChange(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
          >
            <option value="all">Semua Jurusan</option>
            {JURUSAN_OPTIONS.map((j) => (
              <option key={j} value={j}>
                {j}
              </option>
            ))}
          </select>

          <select
            aria-label="Filter kelas"
            value={kelasFilter}
            onChange={(e) => {
              onKelasFilterChange(e.target.value);
              setCurrentPage(1);
            }}
            className="px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
          >
            <option value="all">Semua Kelas</option>
            {uniqueKelas.map((k) => (
              <option key={k} value={k}>
                {k}
              </option>
            ))}
          </select>

          <div className="flex gap-2">
            <select
              aria-label="Filter status penyaluran"
              value={stageFilter}
              onChange={(e) => {
                onStageFilterChange(e.target.value as StageFilter);
                setCurrentPage(1);
              }}
              className="flex-1 min-w-0 px-3 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
            >
              <option value="all">Semua Status</option>
              <option value="belum_aktif">Belum Aktivasi</option>
              <option value="rekening_aktif">Rekening Aktif</option>
              <option value="dana_masuk">Dana Masuk</option>
              <option value="dana_ditarik">Sudah Tarik Dana</option>
            </select>

            {uniqueTahun.length > 1 && (
              <select
                aria-label="Filter tahun penyaluran"
                value={tahunFilter}
                onChange={(e) => {
                  onTahunFilterChange(e.target.value);
                  setCurrentPage(1);
                }}
                className="px-2.5 py-2 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
              >
                <option value="all">Semua Tahun</option>
                {uniqueTahun.map((t) => (
                  <option key={t} value={t}>
                    {t}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Admin Bulk Action Bar */}
        {isAdmin && selectedIds.length > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-lg bg-[#FAF9F6] border border-[#E5E2DC]">
            <span className="text-xs font-medium text-[#16242B] font-mono tabular-nums">
              {selectedIds.length} taruna dipilih
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStage(selectedIds, 'rekeningAktif');
                  setSelectedIds([]);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-[#D8D4CC] hover:bg-[#F3F0EA] rounded-md text-[#16242B] whitespace-nowrap"
              >
                Tandai Rekening Aktif
              </button>
              <button
                type="button"
                onClick={() => {
                  onBulkUpdateStage(selectedIds, 'danaMasuk');
                  setSelectedIds([]);
                }}
                className="px-3 py-1.5 text-xs font-medium bg-white border border-[#D8D4CC] hover:bg-[#F3F0EA] rounded-md text-[#16242B] whitespace-nowrap"
              >
                Tandai Dana Masuk
              </button>
              <button
                type="button"
                onClick={() => setShowTarikPicker(true)}
                className="px-3 py-1.5 text-xs font-medium bg-[#0F3542] hover:bg-[#154656] rounded-md text-white whitespace-nowrap"
              >
                Tandai Sudah Tarik
              </button>
              {showTarikPicker && (
                <>
                  <input
                    type="date"
                    aria-label="Tanggal penarikan dana"
                    value={tarikDate}
                    onChange={(e) => setTarikDate(e.target.value)}
                    className="px-2.5 py-1.5 text-xs bg-white border border-[#D8D4CC] rounded-md text-[#16242B] focus:outline-none focus:border-[#0F3542] focus:ring-2 focus:ring-[#0F3542]/15"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      onBulkUpdateStage(selectedIds, 'danaDitarik', tarikDate || undefined);
                      setSelectedIds([]);
                      setShowTarikPicker(false);
                      setTarikDate('');
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-[#15803D] hover:bg-[#166534] rounded-md text-white whitespace-nowrap"
                  >
                    Konfirmasi
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      setShowTarikPicker(false);
                      setTarikDate('');
                    }}
                    className="px-3 py-1.5 text-xs font-medium bg-white border border-[#D8D4CC] hover:bg-[#F3F0EA] rounded-md text-[#16242B] whitespace-nowrap"
                  >
                    Batal
                  </button>
                </>
              )}
              <button
                type="button"
                onClick={() => {
                  onRequestBulkDelete(selectedIds);
                  setSelectedIds([]);
                }}
                className="px-3 py-1.5 text-xs font-medium text-[#DC2626] bg-white border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md whitespace-nowrap"
              >
                Hapus Terpilih
              </button>
            </div>
          </div>
        )}
      </div>

      {/* Mobile cards */}
      <div className="md:hidden">
        {isAdmin && paginatedRows.length > 0 && (
          <label className="flex items-center gap-2 px-4 py-3 border-b border-[#E5E2DC] bg-[#FAF9F6] text-xs text-[#5A6A72]">
            <input
              type="checkbox"
              aria-label="Pilih semua baris di halaman ini"
              checked={allVisibleSelected}
              onChange={toggleSelectAllVisible}
              className="rounded border-[#C5C0B6] text-[#EA580C] size-4 focus:ring-2 focus:ring-[#EA580C]/40 focus:ring-offset-1"
            />
            <span>Pilih semua di halaman ini</span>
          </label>
        )}

        {paginatedRows.length === 0 ? (
          <div className="py-12 px-6 text-center">{emptyState}</div>
        ) : (
          <div className="divide-y divide-[#EDEAE4]">
            {paginatedRows.map((taruna) => {
              const stage = getTarunaStage(taruna);
              const checked = selectedIds.includes(taruna.id);
              return (
                <div key={taruna.id} className="p-4">
                  <div className="flex items-start gap-3">
                    {isAdmin && (
                      <input
                        type="checkbox"
                        aria-label={`Pilih ${taruna.nama}`}
                        checked={checked}
                        onChange={() => toggleRowSelection(taruna.id)}
                        className="mt-1 rounded border-[#C5C0B6] text-[#EA580C] size-4 focus:ring-2 focus:ring-[#EA580C]/40 focus:ring-offset-1"
                      />
                    )}
                    <div className="min-w-0 flex-1 space-y-3">
                      <div className="flex items-start justify-between gap-3">
                        <div className="min-w-0">
                          <button
                            type="button"
                            onClick={() => onSelectTaruna(taruna)}
                            title={taruna.nama}
                            className="text-left font-medium text-[#16242B] hover:text-[#B8420A] transition-colors"
                          >
                            {taruna.nama}
                          </button>
                          <p className="mt-0.5 text-xs text-[#5A6A72]">
                            {taruna.kelas}
                            {taruna.waliKelas ? ` · Wali: ${taruna.waliKelas}` : ''}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5A6A72]">{taruna.jurusan}</p>
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-mono tabular-nums text-sm font-medium text-[#16242B]">
                            {formatRupiah(taruna.nominal)}
                          </p>
                          <p className="mt-0.5 text-xs text-[#5A6A72]">Tahun {taruna.tahap}</p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between gap-3">
                        <div>
                          <p className={`text-xs ${STAGE_BADGE_TEXT[stage.tone]}`}>{stage.label}</p>
                          <div className="mt-1.5 flex items-center gap-1" aria-hidden="true">
                            <span className={`h-1.5 w-5 rounded-full ${taruna.rekeningAktif ? 'bg-[#D97706]' : 'bg-[#E5E2DC]'}`} />
                            <span className={`h-1.5 w-5 rounded-full ${taruna.danaMasuk ? 'bg-[#0284C7]' : 'bg-[#E5E2DC]'}`} />
                            <span className={`h-1.5 w-5 rounded-full ${taruna.danaDitarik ? 'bg-[#16A34A]' : 'bg-[#E5E2DC]'}`} />
                          </div>
                        </div>
                        <div className="inline-flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => onSelectTaruna(taruna)}
                            aria-label={`Lihat detail ${taruna.nama}`}
                            className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#16242B] border border-[#D8D4CC] hover:bg-[#F3F0EA] rounded-md whitespace-nowrap"
                          >
                            <Eye className="w-3.5 h-3.5" />
                            <span>{isKepala ? 'Lihat' : 'Detail'}</span>
                          </button>
                          {isAdmin && (
                            <button
                              type="button"
                              onClick={() => onRequestDeleteTaruna(taruna)}
                              aria-label={`Hapus ${taruna.nama}`}
                              className="p-1.5 text-[#DC2626] border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full min-w-[54rem] text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-xs font-semibold text-[#5A6A72]">
              {isAdmin && (
                <th className="py-3 pl-5 pr-2 w-10">
                  <input
                    type="checkbox"
                    aria-label="Pilih semua baris di halaman ini"
                    checked={allVisibleSelected}
                    onChange={toggleSelectAllVisible}
                    className="rounded border-[#C5C0B6] text-[#EA580C] size-4 focus:ring-2 focus:ring-[#EA580C]/40 focus:ring-offset-1"
                  />
                </th>
              )}
              <th className="py-3 px-4 min-w-[10rem]">Nama Taruna</th>
              <th className="py-3 px-4 whitespace-nowrap w-[13rem] min-w-[13rem]">Kelas</th>
              <th className="py-3 px-4 w-[14rem] min-w-[14rem]">Kompetensi Keahlian</th>
              <th className="py-3 px-4 text-right">Nominal</th>
              <th className="py-3 px-4">Status 3 Tahap</th>
              <th className="py-3 pl-2 pr-3 text-right">Aksi</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDEAE4] text-sm">
            {paginatedRows.length === 0 ? (
              <tr>
                <td
                  colSpan={isAdmin ? 7 : 6}
                  className="py-12 px-6 text-center text-sm leading-relaxed text-[#5A6A72]"
                >
                  {emptyState}
                </td>
              </tr>
            ) : (
              paginatedRows.map((taruna) => {
                const stage = getTarunaStage(taruna);
                const checked = selectedIds.includes(taruna.id);
                return (
                  <tr
                    key={taruna.id}
                    className="hover:bg-[#FAF9F6] transition-colors"
                  >
                    {isAdmin && (
                      <td className="py-3 pl-5 pr-2 align-top">
                        <input
                          type="checkbox"
                          aria-label={`Pilih ${taruna.nama}`}
                          checked={checked}
                          onChange={() => toggleRowSelection(taruna.id)}
                          className="mt-1 rounded border-[#C5C0B6] text-[#EA580C] size-4 focus:ring-2 focus:ring-[#EA580C]/40 focus:ring-offset-1"
                        />
                      </td>
                    )}

                    <td className="py-3 px-4 align-top min-w-[10rem]">
                      <button
                        type="button"
                        onClick={() => onSelectTaruna(taruna)}
                        title={taruna.nama}
                        className="text-left font-medium text-[#16242B] hover:text-[#B8420A] transition-colors line-clamp-2 lg:line-clamp-none break-words"
                      >
                        {taruna.nama}
                      </button>
                      <div className="mt-0.5 text-xs text-[#5A6A72] flex items-center gap-1.5">
                        <span>Tahun {taruna.tahap}</span>
                      </div>
                    </td>

                    <td className="py-3 px-4 align-top w-[13rem] min-w-[13rem]">
                      <p className="font-medium text-[#16242B] whitespace-nowrap">
                        {taruna.kelas}
                      </p>
                      {taruna.waliKelas && (
                        <p className="mt-0.5 text-xs text-[#5A6A72] truncate" title={`Wali: ${taruna.waliKelas}`}>
                          Wali: {taruna.waliKelas}
                        </p>
                      )}
                    </td>

                    <td className="py-3 px-4 align-top text-xs text-[#4A5A63] w-[14rem] min-w-[14rem]">
                      <p className="line-clamp-2 lg:line-clamp-none break-words">{taruna.jurusan}</p>
                    </td>

                    <td className="py-3 px-4 align-top text-right font-mono tabular-nums font-medium text-[#16242B] whitespace-nowrap">
                      {formatRupiah(taruna.nominal)}
                    </td>

                    <td className="py-3 px-4 align-top">
                      <p className={`text-xs whitespace-nowrap ${STAGE_BADGE_TEXT[stage.tone]}`}>
                        {stage.label}
                      </p>
                      <div className="mt-1.5 flex items-center gap-1" aria-hidden="true">
                        <span
                          className={`h-1.5 w-5 rounded-full ${
                            taruna.rekeningAktif ? 'bg-[#D97706]' : 'bg-[#E5E2DC]'
                          }`}
                        />
                        <span
                          className={`h-1.5 w-5 rounded-full ${
                            taruna.danaMasuk ? 'bg-[#0284C7]' : 'bg-[#E5E2DC]'
                          }`}
                        />
                        <span
                          className={`h-1.5 w-5 rounded-full ${
                            taruna.danaDitarik ? 'bg-[#16A34A]' : 'bg-[#E5E2DC]'
                          }`}
                        />
                      </div>
                    </td>

                    <td className="py-3 pl-2 pr-3 align-top text-right">
                      <div className="inline-flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onSelectTaruna(taruna)}
                          aria-label={`Lihat detail ${taruna.nama}`}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#16242B] border border-[#D8D4CC] hover:bg-[#F3F0EA] rounded-md whitespace-nowrap"
                        >
                          <Eye className="w-3.5 h-3.5" />
                          <span>{isKepala ? 'Lihat' : 'Detail'}</span>
                        </button>

                        {isAdmin && (
                          <button
                            type="button"
                            onClick={() => onRequestDeleteTaruna(taruna)}
                            aria-label={`Hapus ${taruna.nama}`}
                            className="p-1.5 text-[#DC2626] border border-[#FECACA] hover:bg-[#FEF2F2] rounded-md"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        )}
                      </div>
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {rows.length > 0 && (
        <div className="px-5 py-4 border-t border-[#E5E2DC] flex flex-wrap items-center justify-between gap-3 text-xs text-[#5A6A72]">
          <span className="font-mono tabular-nums">
            Halaman {safePage} dari {totalPages}
          </span>
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              disabled={safePage <= 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D8D4CC] rounded-md text-[#16242B] hover:bg-[#F7F6F2] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
              Sebelumnya
            </button>

            {pageNumbers.map((pageNum) => (
              <button
                key={pageNum}
                type="button"
                onClick={() => setCurrentPage(pageNum)}
                className={`px-2.5 py-1.5 rounded-md font-mono tabular-nums border whitespace-nowrap ${
                  pageNum === safePage
                    ? 'bg-[#0F3542] text-white border-[#0F3542]'
                    : 'bg-white text-[#16242B] border-[#D8D4CC] hover:bg-[#F7F6F2]'
                }`}
              >
                {pageNum}
              </button>
            ))}

            <button
              type="button"
              disabled={safePage >= totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="inline-flex items-center gap-1 px-2.5 py-1.5 border border-[#D8D4CC] rounded-md text-[#16242B] hover:bg-[#F7F6F2] disabled:opacity-45 disabled:cursor-not-allowed whitespace-nowrap"
            >
              Berikutnya
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
