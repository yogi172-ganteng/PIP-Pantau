import React from 'react';
import { formatDateTimeId, getTarunaStage } from '../pip/schema';
import { Taruna } from '../pip/types';

const STAGE_TEXT: Record<ReturnType<typeof getTarunaStage>['tone'], string> = {
  neutral: 'text-[#5A6A72]',
  amber: 'text-[#B45309] font-medium',
  blue: 'text-[#0369A1] font-medium',
  green: 'text-[#15803D] font-semibold',
};

/** Taruna yang memiliki catatan, terbaru diubah paling atas. Klik membuka detailnya. */
export function CatatanTarunaSection({
  rows,
  onSelectTaruna,
}: {
  rows: Taruna[];
  onSelectTaruna: (taruna: Taruna) => void;
}) {
  return (
    <section aria-labelledby="heading-catatan-taruna" className="bg-white border border-[#E5E2DC] rounded-xl">
      <div className="flex flex-wrap items-baseline justify-between gap-2 p-5 border-b border-[#E5E2DC]">
        <h2 id="heading-catatan-taruna" className="text-lg font-semibold text-[#16242B]">
          Taruna dengan Catatan
        </h2>
        <span className="text-xs font-mono tabular-nums text-[#5A6A72]">{rows.length} taruna</span>
      </div>

      {rows.length === 0 ? (
        <div className="py-10 px-5 text-center">
          <p className="text-sm font-medium text-[#16242B]">Tidak ada catatan taruna</p>
          <p className="mt-1 text-xs leading-relaxed text-[#5A6A72]">
            Catatan yang ditulis di detail taruna akan tampil di sini.
          </p>
        </div>
      ) : (
        <div className="divide-y divide-[#EDEAE4]">
          {rows.map((taruna) => {
            const stage = getTarunaStage(taruna);
            const catatan = taruna.catatan.trim();
            return (
              <button
                key={taruna.id}
                type="button"
                onClick={() => onSelectTaruna(taruna)}
                aria-label={`Buka detail ${taruna.nama}`}
                className="block w-full text-left px-5 py-4 transition-colors hover:bg-[#FAF9F6] focus:outline-none focus:ring-2 focus:ring-inset focus:ring-[#0F3542]/25"
              >
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-semibold text-[#16242B]">{taruna.nama}</p>
                  <span className="shrink-0 text-xs tabular-nums text-[#5A6A72]">
                    {formatDateTimeId(taruna.updatedAt)}
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#5A6A72]">
                  {taruna.kelas} · {taruna.jurusan} ·{' '}
                  <span className={STAGE_TEXT[stage.tone]}>{stage.label}</span>
                </p>
                <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-[#4A5A63]" title={catatan}>
                  {catatan}
                </p>
              </button>
            );
          })}
        </div>
      )}
    </section>
  );
}
