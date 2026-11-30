import React from 'react';
import { Cell, Pie, PieChart, ResponsiveContainer, Tooltip } from 'recharts';
import { RekeningChartDatum } from '../pip/analytics';

export function RekeningStatusChart({ data }: { data: RekeningChartDatum[] }) {
  const total = data.reduce((sum, item) => sum + item.value, 0);
  const aktif = data.find((d) => d.name === 'Sudah Aktif')?.value ?? 0;
  const belum = data.find((d) => d.name === 'Belum Aktif')?.value ?? 0;

  return (
    <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex flex-col justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold text-[#16242B]">Status Aktivasi Rekening</h2>
      </div>

      {total === 0 ? (
        <div className="h-56 flex items-center justify-center text-sm text-[#6B7A82]">
          Belum ada data Taruna untuk ditampilkan.
        </div>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 items-center gap-4">
          <div className="h-52 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <PieChart>
                <Pie
                  data={data}
                  dataKey="value"
                  nameKey="name"
                  cx="50%"
                  cy="50%"
                  innerRadius={52}
                  outerRadius={80}
                  paddingAngle={2}
                  stroke="none"
                >
                  {data.map((entry) => (
                    <Cell key={entry.name} fill={entry.fill} />
                  ))}
                </Pie>
                <Tooltip
                  formatter={(value) => [`${value ?? 0} taruna`, 'Jumlah']}
                  contentStyle={{
                    borderRadius: '8px',
                    border: '1px solid #E5E2DC',
                    fontSize: '12px',
                  }}
                />
              </PieChart>
            </ResponsiveContainer>
          </div>

          <div className="space-y-3 text-sm">
            <div className="flex items-center justify-between py-2 border-b border-[#E5E2DC]">
              <span className="flex items-center gap-2 text-[#16242B]">
                <span className="w-3 h-3 rounded-sm bg-[#0F3542] shrink-0" />
                Sudah Aktif
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#16242B]">
                {aktif}
              </span>
            </div>
            <div className="flex items-center justify-between py-2 border-b border-[#E5E2DC]">
              <span className="flex items-center gap-2 text-[#16242B]">
                <span className="w-3 h-3 rounded-sm bg-[#E2DDD3] shrink-0" />
                Belum Aktif
              </span>
              <span className="font-mono tabular-nums font-semibold text-[#16242B]">
                {belum}
              </span>
            </div>
            <div className="flex items-center justify-between pt-1 text-xs text-[#6B7A82]">
              <span>Total Terdata</span>
              <span className="font-mono tabular-nums font-semibold text-[#16242B]">{total}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
