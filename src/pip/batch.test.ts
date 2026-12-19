import test from 'node:test';
import assert from 'node:assert/strict';
import { chunkItems, createDirtyTableBatcher, type SyncTable } from './batch';

function sleep(ms: number) {
  return new Promise((resolve) => setTimeout(resolve, ms));
}

test('dirty table batcher hanya me-refetch tabel yang berubah dalam jendela debounce', async () => {
  const flushes: string[][] = [];
  const batcher = createDirtyTableBatcher<SyncTable>((tables) => {
    flushes.push(Array.from(tables).sort());
  }, 20);

  // Skenario 1: hanya taruna berubah -> auditLogs dan users TIDAK boleh ikut di-refetch.
  batcher.schedule('taruna');
  await sleep(45);
  assert.deepEqual(flushes, [['taruna']]);

  // Skenario 2: rentetan taruna + auditLogs digabung jadi 1 flush tanpa users.
  batcher.schedule('taruna');
  batcher.schedule('taruna');
  batcher.schedule('auditLogs');
  await sleep(45);
  assert.deepEqual(flushes, [['taruna'], ['auditLogs', 'taruna']]);

  // Skenario 3: cancel sebelum debounce selesai -> tidak ada flush basi.
  batcher.schedule('users');
  batcher.cancel();
  await sleep(45);
  assert.equal(flushes.length, 2);
});

test('chunkItems memecah daftar NISN besar agar aman dari batas panjang URL PostgREST', () => {
  assert.deepEqual(chunkItems([]), []);
  assert.deepEqual(chunkItems([1, 2, 3], 2), [[1, 2], [3]]);

  const nisns = Array.from({ length: 450 }, (_, i) => String(i).padStart(10, '0'));
  const chunks = chunkItems(nisns, 200);
  assert.deepEqual(
    chunks.map((c) => c.length),
    [200, 200, 50],
  );
  assert.deepEqual(chunks.flat(), nisns);
  assert.throws(() => chunkItems([1, 2], 0), RangeError);
});
