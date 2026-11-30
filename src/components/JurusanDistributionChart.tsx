import React from 'react';
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import { JurusanChartDatum } from '../pip/analytics';

export function JurusanDistributionChart({ data }: { data: JurusanChartDatum[] }) {
  const total = data.reduce((sum, item) => sum + item.total, 0);

  return (
    <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 flex flex-col justify-between gap-4">
      <div>
        <h2 className="text-base font-semibold text-[#16242B]">Distribusi Kompetensi Keahlian</h2>
      </div>

      {total === 0 ? (
        <div className="h-56 flex items-center justify-center text-sm text-[#6B7A82]">
          Belum ada data kompetensi keahlian.
        </div>
      ) : (
        <div className="h-56 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <BarChart
              data={data}
              layout="vertical"
              margin={{ top: 4, right: 20, left: 8, bottom: 4 }}
            >
              <CartesianGrid strokeDasharray="3 3" stroke="#EDEAE4" horizontal={false} />
              <XAxis
                type="number"
                allowDecimals={false}
                tick={{ fontSize: 12, fill: '#5A6A72' }}
                axisLine={{ stroke: '#E5E2DC' }}
              />
              <YAxis
                type="category"
                dataKey="jurusan"
                width={185}
                tick={{ fontSize: 11, fill: '#16242B' }}
                axisLine={{ stroke: '#E5E2DC' }}
              />
              <Tooltip
                formatter={(value, name) => [
                  `${value ?? 0} taruna`,
                  name === 'total' ? 'Total Terdata' : String(name ?? ''),
                ]}
                contentStyle={{
                  borderRadius: '8px',
                  border: '1px solid #E5E2DC',
                  fontSize: '12px',
                }}
              />
              <Bar dataKey="total" name="Total Terdata" radius={[0, 6, 6, 0]} barSize={24}>
                {data.map((entry) => (
                  <Cell key={entry.jurusan} fill={entry.fill} />
                ))}
              </Bar>
            </BarChart>
          </ResponsiveContainer>
        </div>
      )}
    </div>
  );
}
