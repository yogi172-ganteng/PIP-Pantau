import React, { useMemo, useState } from 'react';
import { computeDanaTertundaBuckets } from '../pip/analytics';
import { Taruna } from '../pip/types';

const TONE_COLORS: Record<string, string> = {
  amber: 'bg-[#F59E0B]',
  blue: 'bg-[#38BDF8]',
  red: 'bg-[#DC2626]',
  muted: 'bg-[#E2DDD3]',
};

export function DanaTertundaAging({
  rows,
  canManage,
  onApplyGlobalDate,
}: {
  rows: Taruna[];
  canManage: boolean;
  onApplyGlobalDate: (date: string) => Promise<void>;
}) {
  const [date, setDate] = useState('');
  const [busy, setBusy] = useState(false);
  const buckets = useMemo(() => computeDanaTertundaBuckets(rows), [rows]);
  const total = buckets.reduce((sum, bucket) => sum + bucket.count, 0);

  async function handleApply(e: React.FormEvent) {
    e.preventDefault();
    if (!date) return;
    setBusy(true);
    try {
      await onApplyGlobalDate(date);
    } finally {
      setBusy(false);
    }
  }

  return (
    <section className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-4">
      <div className="space-y-1">
        <h2 className="text-lg font-semibold text-[#16242B]">Dana Masuk Belum Ditarik</h2>
        <p className="text-xs leading-relaxed text-[#5A6A72]">
          Umur dana sejak tanggal masuk. Hanya taruna yang dananya sudah masuk tapi belum ditarik.
        </p>
      </div>

      {total === 0 ? (
        <p className="text-sm text-[#5A6A72]">Tidak ada dana masuk yang menggantung.</p>
      ) : (
        <div className="space-y-2.5">
          {buckets.map((bucket) => (
            <div key={bucket.label} className="space-y-1">
              <div className="flex items-center justify-between text-xs text-[#4A5A63]">
                <span>{bucket.label}</span>
                <span className="font-mono tabular-nums font-semibold">{bucket.count}</span>
              </div>
              <div className="h-1.5 rounded-full bg-[#F3F0EA] overflow-hidden">
                <div
                  className={`h-full rounded-full ${TONE_COLORS[bucket.tone]}`}
                  style={{ width: `${Math.round((bucket.count / total) * 100)}%` }}
                />
              </div>
            </div>
          ))}
        </div>
      )}

      {canManage && (
        <form onSubmit={handleApply} className="flex flex-col sm:flex-row sm:items-end gap-3 pt-3 border-t border-[#EDEAE4]">
          <div className="space-y-1">
            <label htmlFor="global-dana-masuk" className="block text-xs font-medium text-[#4A5A63]">
              Tanggal dana masuk
            </label>
            <input
              id="global-dana-masuk"
              type="date"
              required
              value={date}
              onChange={(e) => setDate(e.target.value)}
              className="w-full sm:w-auto h-10 px-3 text-sm bg-white border border-[#D8D4CC] rounded-lg text-[#16242B]"
            />
          </div>
          <button
            type="submit"
            disabled={busy || !date}
            className="inline-flex items-center justify-center h-10 px-4 text-sm font-semibold text-white bg-[#0F3542] hover:bg-[#154656] disabled:opacity-50 rounded-lg sm:self-end"
          >
            {busy ? 'Menyimpan...' : 'Terapkan'}
          </button>
        </form>
      )}
    </section>
  );
}
