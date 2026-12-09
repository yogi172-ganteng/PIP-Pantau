import React from 'react';
import { formatRupiah } from '../pip/schema';
import { KompetensiRecapItem } from '../pip/analytics';

export function KompetensiRecapSection({ items }: { items: KompetensiRecapItem[] }) {
  return (
    <section aria-labelledby="heading-rekap-kompetensi" className="bg-white border border-[#E5E2DC] rounded-xl">
      <div className="p-5 border-b border-[#E5E2DC]">
        <h2 id="heading-rekap-kompetensi" className="text-lg font-semibold text-[#16242B]">
          Rekap per Kompetensi Keahlian
        </h2>
      </div>

      {/* Mobile cards */}
      <div className="md:hidden">
        {items.length === 0 ? (
          <p className="py-10 px-5 text-center text-sm leading-relaxed text-[#5A6A72]">
            Belum ada data kompetensi yang tercatat.
          </p>
        ) : (
          <div className="divide-y divide-[#EDEAE4]">
            {items.map((item) => (
              <div key={item.kompetensi} className="p-4">
                <div className="flex items-start justify-between gap-3">
                  <p className="min-w-0 font-semibold text-[#16242B]">{item.kompetensi}</p>
                  <div className="text-right shrink-0">
                    <p className="font-mono tabular-nums text-sm font-semibold text-[#16242B]">
                      {item.totalTaruna}
                    </p>
                    <p className="mt-0.5 text-xs text-[#5A6A72]">Taruna Terdata</p>
                  </div>
                </div>

                <div className="mt-3 flex items-start justify-between gap-2 rounded-lg bg-[#FAF9F6] border border-[#EDEAE4] px-3 py-2.5 text-center">
                  <div className="flex-1">
                    <p className="font-mono tabular-nums text-sm text-[#B45309]">{item.belumAktivasi}</p>
                    <p className="mt-0.5 text-xs leading-snug text-[#5A6A72]">
                      <span className="block">Belum</span>
                      <span className="block">Aktivasi</span>
                    </p>
                  </div>
                  <div className="flex-1">
                    <p className="font-mono tabular-nums text-sm text-[#0369A1]">{item.danaMasukBelumTarik}</p>
                    <p className="mt-0.5 text-xs leading-snug text-[#5A6A72]">
                      <span className="block">Sudah Masuk,</span>
                      <span className="block">Belum Tarik</span>
                    </p>
                  </div>
                  <div className="flex-1">
                    <p className="font-mono tabular-nums text-sm font-semibold text-[#15803D]">{item.sudahTarik}</p>
                    <p className="mt-0.5 text-xs leading-snug text-[#5A6A72]">
                      <span className="block">Sudah</span>
                      <span className="block">Tarik</span>
                    </p>
                  </div>
                </div>

                <div className="mt-3 flex items-baseline justify-between gap-3">
                  <span className="text-xs text-[#5A6A72]">Nominal Sudah Tarik</span>
                  <span className="text-sm font-mono tabular-nums font-medium text-[#16242B]">
                    {formatRupiah(item.nominalSudahTarik)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* Desktop table */}
      <div className="hidden md:block overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-xs font-semibold text-[#5A6A72]">
              <th scope="col" className="py-3 px-5 min-w-[11.5rem] text-balance">Kompetensi Keahlian</th>
              <th scope="col" className="py-3 px-4 text-right min-w-[7rem] text-balance">Taruna Terdata</th>
              <th scope="col" className="py-3 px-4 text-right min-w-[7rem] text-balance">Belum Aktivasi</th>
              <th scope="col" className="py-3 px-4 text-right min-w-[9.5rem] text-balance">Sudah Masuk, Belum Tarik</th>
              <th scope="col" className="py-3 px-4 text-right min-w-[6.5rem] text-balance">Sudah Tarik</th>
              <th scope="col" className="py-3 px-5 text-right min-w-[9.5rem] text-balance">Nominal Sudah Tarik</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDEAE4] text-sm">
            {items.length === 0 ? (
              <tr>
                <td colSpan={6} className="py-10 px-5 text-center text-sm leading-relaxed text-[#5A6A72]">
                  Belum ada data kompetensi yang tercatat.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.kompetensi} className="hover:bg-[#FAF9F6]">
                  <td className="py-3 px-5 font-semibold text-[#16242B] text-balance">{item.kompetensi}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{item.totalTaruna}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#B45309]">
                    {item.belumAktivasi}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0369A1]">
                    {item.danaMasukBelumTarik}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums font-semibold text-[#15803D]">
                    {item.sudahTarik}
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums">
                    {formatRupiah(item.nominalSudahTarik)}
                  </td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>
    </section>
  );
}
