export interface TableResultStatusInput {
  filteredCount: number;
  totalCount: number;
  searchQuery: string;
}

/** Teks status jumlah hasil pada header tabel (persis satu kalimat kontekstual). */
export function getTableResultStatusText({
  filteredCount,
  totalCount,
  searchQuery,
}: TableResultStatusInput): string {
  const trimmedSearchQuery = searchQuery.trim();
  if (filteredCount === totalCount) {
    return `Total ${totalCount} taruna`;
  }
  if (filteredCount === 0 && trimmedSearchQuery) {
    return `0 hasil untuk “${trimmedSearchQuery}” dari ${totalCount} taruna`;
  }
  if (filteredCount === 0) {
    return `0 hasil filter dari ${totalCount} taruna`;
  }
  return `Menampilkan ${filteredCount} dari ${totalCount} taruna`;
}

export interface TableEmptyStateCopy {
  title: string;
  detail: string;
  showReset: boolean;
}

/** Copy empty-state tabel: penyebab kosong + jalan keluarnya. */
export function getTableEmptyStateCopy(totalCount: number, searchQuery: string): TableEmptyStateCopy {
  const trimmedSearchQuery = searchQuery.trim();
  if (totalCount === 0) {
    return {
      title: 'Belum ada data taruna',
      detail: 'Gunakan Tambah Taruna atau Impor CSV untuk mulai mencatat.',
      showReset: false,
    };
  }
  if (trimmedSearchQuery) {
    return {
      title: `Tidak ada hasil untuk “${trimmedSearchQuery}”`,
      detail: 'Periksa ejaan nama, kelas, atau wali kelas, lalu coba lagi.',
      showReset: true,
    };
  }
  return {
    title: 'Tidak ada taruna dengan filter ini',
    detail: 'Longgarkan filter atau tampilkan semua taruna.',
    showReset: true,
  };
}
