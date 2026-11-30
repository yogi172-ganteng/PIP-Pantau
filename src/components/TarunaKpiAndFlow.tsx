import React from 'react';
import { CheckCircle2, CreditCard, Landmark, Users, Wallet } from 'lucide-react';
import { formatRupiah } from '../pip/schema';
import { KpiSummary, StageFilter } from '../pip/types';

export function TarunaKpiAndFlow({
  kpi,
  activeStageFilter,
  onSelectStageFilter,
}: {
  kpi: KpiSummary;
  activeStageFilter: StageFilter;
  onSelectStageFilter: (filter: StageFilter) => void;
}) {
  const steps: {
    stepNumber: string;
    filter: StageFilter;
    title: string;
    count: number;
    percent: number;
    caption: string;
    icon: React.ReactNode;
  }[] = [
    {
      stepNumber: '01',
      filter: 'rekening_aktif',
      title: 'Aktivasi Rekening SimPel',
      count: kpi.rekeningAktifCount,
      percent: kpi.persenAktivasi,
      caption: `${kpi.belumAktifCount} taruna belum aktivasi`,
      icon: <CreditCard className="w-4 h-4" />,
    },
    {
      stepNumber: '02',
      filter: 'dana_masuk',
      title: 'Dana Masuk Rekening',
      count: kpi.danaMasukCount,
      percent: kpi.persenDanaMasuk,
      caption: formatRupiah(kpi.totalNominalMasuk),
      icon: <Landmark className="w-4 h-4" />,
    },
    {
      stepNumber: '03',
      filter: 'dana_ditarik',
      title: 'Penarikan Dana',
      count: kpi.danaDitarikCount,
      percent: kpi.persenPenarikan,
      caption: formatRupiah(kpi.totalNominalDitarik),
      icon: <Wallet className="w-4 h-4" />,
    },
  ];

  return (
    <section aria-labelledby="heading-rekap" className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 id="heading-rekap" className="text-2xl font-bold text-[#16242B] tracking-tight">
            Rekap
          </h1>
          <p className="text-sm text-[#5A6A72]">
            Ringkasan penyaluran dana PIP Tabungan SimPel BNI.
          </p>
        </div>

        {activeStageFilter !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectStageFilter('all')}
            className="text-xs font-medium text-[#EA580C] hover:text-[#C2410C] underline underline-offset-4 whitespace-nowrap"
          >
            Tampilkan semua tahap
          </button>
        )}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Taruna Terdata</span>
            <Users className="w-4 h-4 text-[#0F3542]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16242B]">
            {kpi.totalTaruna}
          </p>
          <p className="text-xs text-[#6B7A82] font-mono tabular-nums">
            Total pagu {formatRupiah(kpi.totalNominalTerdata)}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Status Rekening</span>
            <CreditCard className="w-4 h-4 text-[#D97706]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16242B]">
            {kpi.rekeningAktifCount}{' '}
            <span className="text-sm font-medium text-[#6B7A82]">({kpi.persenAktivasi}%)</span>
          </p>
          <p className="text-xs text-[#6B7A82]">
            {kpi.belumAktifCount} taruna belum aktivasi
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Dana Masuk Rekening</span>
            <Landmark className="w-4 h-4 text-[#0284C7]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16242B]">
            {kpi.danaMasukCount}{' '}
            <span className="text-sm font-medium text-[#6B7A82]">({kpi.persenDanaMasuk}%)</span>
          </p>
          <p className="text-xs text-[#6B7A82] font-mono tabular-nums">
            {formatRupiah(kpi.totalNominalMasuk)}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Penarikan Dana</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-bold font-mono tabular-nums text-[#16242B]">
            {kpi.danaDitarikCount}{' '}
            <span className="text-sm font-medium text-[#6B7A82]">({kpi.persenPenarikan}%)</span>
          </p>
          <p className="text-xs text-[#6B7A82] font-mono tabular-nums">
            {formatRupiah(kpi.totalNominalDitarik)}
          </p>
        </div>
      </div>

      {/* Neo-Campus Visual 3-Stage Stepper */}
      <div className="bg-white border border-[#E5E2DC] rounded-xl p-5">
        <div className="pb-4 border-b border-[#E5E2DC]">
          <h2 className="text-sm font-semibold text-[#16242B]">Alur Penyaluran</h2>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-4">
          {steps.map((step) => {
            const isSelected = activeStageFilter === step.filter;
            return (
              <button
                key={step.filter}
                type="button"
                onClick={() => onSelectStageFilter(isSelected ? 'all' : step.filter)}
                className={`text-left p-4 rounded-xl border transition-colors ${
                  isSelected
                    ? 'border-[#EA580C] bg-[#FFF7ED]'
                    : 'border-[#E5E2DC] bg-[#FAF9F6] hover:bg-[#F3F0EA]'
                }`}
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-mono tabular-nums font-semibold text-[#0F3542]">
                    Tahap {step.stepNumber}
                  </span>
                  <span className="text-[#5A6A72]">{step.icon}</span>
                </div>
                <p className="mt-2 text-sm font-semibold text-[#16242B]">{step.title}</p>
                <div className="mt-3 flex items-baseline justify-between gap-2">
                  <span className="text-lg font-bold font-mono tabular-nums text-[#16242B]">
                    {step.count} taruna
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#5A6A72]">
                    {step.percent}%
                  </span>
                </div>
                <p className="mt-1 text-xs text-[#6B7A82] font-mono tabular-nums truncate">
                  {step.caption}
                </p>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
