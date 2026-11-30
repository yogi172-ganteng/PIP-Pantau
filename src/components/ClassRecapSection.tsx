import React from 'react';
import { ClassRecapItem } from '../pip/types';
import { formatRupiah } from '../pip/schema';

export function ClassRecapSection({ items }: { items: ClassRecapItem[] }) {
  return (
    <section aria-labelledby="heading-rekap-kelas" className="bg-white border border-[#E5E2DC] rounded-xl">
      <div className="p-5 border-b border-[#E5E2DC]">
        <h2 id="heading-rekap-kelas" className="text-base font-semibold text-[#16242B]">
          Rekap Penyaluran Per Kelas
        </h2>
      </div>

      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="border-b border-[#E5E2DC] bg-[#FAF9F6] text-xs font-semibold text-[#5A6A72]">
              <th className="py-3 px-5">Kelas</th>
              <th className="py-3 px-4">Wali Kelas</th>
              <th className="py-3 px-4">Kompetensi Keahlian</th>
              <th className="py-3 px-4 text-right">Taruna</th>
              <th className="py-3 px-4 text-right">Rek. Aktif</th>
              <th className="py-3 px-4 text-right">Dana Masuk</th>
              <th className="py-3 px-4 text-right">Ditarik</th>
              <th className="py-3 px-4 text-right">Total Nominal</th>
              <th className="py-3 px-5 text-right">Tuntas</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-[#EDEAE4] text-sm">
            {items.length === 0 ? (
              <tr>
                <td colSpan={9} className="py-10 px-5 text-center text-sm text-[#6B7A82]">
                  Belum ada data kelas yang tercatat.
                </td>
              </tr>
            ) : (
              items.map((item) => (
                <tr key={item.kelas} className="hover:bg-[#FAF9F6]">
                  <td className="py-3 px-5 font-semibold text-[#16242B] whitespace-nowrap">
                    {item.kelas}
                  </td>
                  <td className="py-3 px-4 text-[#4A5A63]">{item.waliKelas}</td>
                  <td className="py-3 px-4 text-xs text-[#5A6A72]">{item.jurusan}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">{item.totalTaruna}</td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#B45309]">
                    {item.rekeningAktif}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#0369A1]">
                    {item.danaMasuk}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums text-[#15803D] font-semibold">
                    {item.danaDitarik}
                  </td>
                  <td className="py-3 px-4 text-right font-mono tabular-nums">
                    {formatRupiah(item.totalNominal)}
                  </td>
                  <td className="py-3 px-5 text-right font-mono tabular-nums font-semibold text-[#0F3542]">
                    {item.persenSelesai}%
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
