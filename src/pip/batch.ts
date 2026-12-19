export type SyncTable = 'taruna' | 'auditLogs' | 'users';

/**
 * Menggabungkan event perubahan tabel dalam jendela debounce,
 * lalu hanya meneruskan tabel yang benar-benar berubah.
 */
export function createDirtyTableBatcher<T extends string>(
  onFlush: (tables: Set<T>) => void,
  delayMs = 500,
) {
  const dirty = new Set<T>();
  let timer: ReturnType<typeof setTimeout> | undefined;
  return {
    schedule(table: T) {
      dirty.add(table);
      if (timer !== undefined) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = undefined;
        const snapshot = new Set(dirty);
        dirty.clear();
        onFlush(snapshot);
      }, delayMs);
    },
    cancel() {
      if (timer !== undefined) clearTimeout(timer);
      timer = undefined;
      dirty.clear();
    },
  };
}

/** Memecah array menjadi potongan berukuran maksimal `size`. */
export function chunkItems<T>(items: T[], size = 200): T[][] {
  if (!Number.isInteger(size) || size <= 0) {
    throw new RangeError('Ukuran chunk harus berupa bilangan bulat positif.');
  }
  const chunks: T[][] = [];
  for (let i = 0; i < items.length; i += size) {
    chunks.push(items.slice(i, i + size));
  }
  return chunks;
}
