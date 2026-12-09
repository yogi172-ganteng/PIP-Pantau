import React from 'react';
import { AlertTriangle, CheckCircle2, Clock, CreditCard, Flag, Landmark, Users, Wallet } from 'lucide-react';
import { formatRupiah } from '../pip/schema';
import { KpiSummary, StageFilter } from '../pip/types';

export function TarunaKpiAndFlow({
  kpi,
  activeStageFilter,
  onSelectStageFilter,
  overdueCount = 0,
}: {
  kpi: KpiSummary;
  activeStageFilter: StageFilter;
  onSelectStageFilter: (filter: StageFilter) => void;
  overdueCount?: number;
}) {
  const steps: {
    stepNumber: string;
    filter: StageFilter;
    title: string;
    count: number;
    percent: number;
    caption: string;
    icon: React.ReactNode;
    badgeClass: string;
  }[] = [
    {
      stepNumber: '01',
      filter: 'rekening_aktif',
      title: 'Aktivasi Rekening',
      count: kpi.rekeningAktifCount,
      percent: kpi.persenAktivasi,
      caption: `${kpi.belumAktifCount} taruna belum aktivasi`,
      icon: <CreditCard className="w-4 h-4" />,
      badgeClass: 'bg-[#F59E0B] text-[#16242B]',
    },
    {
      stepNumber: '02',
      filter: 'dana_masuk',
      title: 'Dana Masuk Rekening',
      count: kpi.danaMasukCount,
      percent: kpi.persenDanaMasuk,
      caption: formatRupiah(kpi.totalNominalMasuk),
      icon: <Landmark className="w-4 h-4" />,
      badgeClass: 'bg-[#38BDF8] text-[#16242B]',
    },
    {
      stepNumber: '03',
      filter: 'dana_ditarik',
      title: 'Penarikan Dana',
      count: kpi.danaDitarikCount,
      percent: kpi.persenPenarikan,
      caption: formatRupiah(kpi.totalNominalDitarik),
      icon: <Wallet className="w-4 h-4" />,
      badgeClass: 'bg-[#4ADE80] text-[#16242B]',
    },
  ];

  // KPI menampilkan sudut pandang dana; rincian per tahap (jumlah taruna & %) ada di Alur.
  const pctDariPagu = (value: number) =>
    kpi.totalNominalTerdata === 0
      ? 0
      : Math.round((value / kpi.totalNominalTerdata) * 100);

  // Narasi perkembangan + macet dari angka yang sama (bukan teks tempelan).
  const waitingWithdrawalCount = kpi.danaMasukCount - kpi.danaDitarikCount;
  const progressClauses: string[] = [];
  if (kpi.totalTaruna > 0) {
    if (kpi.danaDitarikCount === kpi.totalTaruna) {
      progressClauses.push(`Semua ${kpi.totalTaruna} taruna sudah tarik dana`);
    } else {
      progressClauses.push(
        kpi.danaDitarikCount > 0
          ? `${kpi.danaDitarikCount} dari ${kpi.totalTaruna} taruna sudah tarik dana`
          : 'Belum ada taruna yang menarik dana',
      );
      if (kpi.belumAktifCount > 0) {
        progressClauses.push(`${kpi.belumAktifCount} masih menunggu aktivasi rekening`);
      }
      if (waitingWithdrawalCount > 0) {
        progressClauses.push(`${waitingWithdrawalCount} dananya sudah masuk, menunggu ditarik`);
      }
      if (overdueCount > 0) {
        progressClauses.push(`${overdueCount} di antaranya menunggu lebih dari 30 hari`);
      }
    }
  }
  const narrative =
    kpi.totalTaruna === 0
      ? 'Belum ada taruna terdata untuk ditampilkan.'
      : `${progressClauses.join('; ')}.`;

  return (
    <section aria-labelledby="heading-rekap" className="space-y-5">
      <div className="flex flex-wrap items-baseline justify-between gap-3">
        <div>
          <h1 id="heading-rekap" className="text-[32px] leading-none font-extrabold text-[#16242B] tracking-tight">
            Rekap
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[#5A6A72]">
            {narrative}
          </p>
        </div>

        {activeStageFilter !== 'all' && (
          <button
            type="button"
            onClick={() => onSelectStageFilter('all')}
            className="text-xs font-medium text-[#B8420A] hover:text-[#9A3412] underline underline-offset-4 whitespace-nowrap"
          >
            Tampilkan semua tahap
          </button>
        )}
      </div>

      {/* Rute 3 tahap di atas grid chart: satu-satunya panel gelap di halaman ini */}
      <div
        className="rounded-xl bg-[#0F3542] p-5 sm:p-6 relative overflow-hidden"
        style={{
          backgroundImage:
            'linear-gradient(rgba(255,255,255,0.045) 1px, transparent 1px), linear-gradient(90deg, rgba(255,255,255,0.045) 1px, transparent 1px)',
          backgroundSize: '28px 28px',
        }}
      >
        <div className="flex flex-wrap items-baseline justify-between gap-x-4 gap-y-1">
          <h2 className="text-lg font-semibold text-white">Alur Penyaluran</h2>
          <span className="text-xs text-[#A9C4CD]">Pilih tahap untuk membuka Data Taruna terfilter</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-5">
          {steps.map((step, index) => {
            const isSelected = activeStageFilter === step.filter;
            const isLast = index === steps.length - 1;
            return (
              <button
                key={step.filter}
                type="button"
                onClick={() => onSelectStageFilter(isSelected ? 'all' : step.filter)}
                aria-pressed={isSelected}
                aria-label={`Tahap ${step.stepNumber}: ${step.title}, ${step.count} taruna, ${step.percent}%`}
                className={`relative text-left p-4 rounded-xl border transition-colors cursor-pointer ${
                  isSelected
                    ? 'border-[#F59E0B] bg-white/10 ring-1 ring-[#F59E0B]/70'
                    : 'border-white/15 bg-white/5 hover:bg-white/10'
                } ${
                  isLast
                    ? ''
                    : "md:after:content-[''] md:after:absolute md:after:top-[33px] md:after:left-full md:after:w-4 md:after:border-t-2 md:after:border-dashed md:after:border-white/30"
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <span
                    className={`flex h-9 w-9 items-center justify-center rounded-full text-xs font-bold font-mono tabular-nums ${step.badgeClass}`}
                  >
                    {step.stepNumber}
                  </span>
                  <span className="text-[#A9C4CD]">{step.icon}</span>
                </div>
                <p className="mt-3 text-sm font-semibold text-white">{step.title}</p>
                <div className="mt-2 flex items-baseline justify-between gap-2">
                  <span className="text-xl font-extrabold font-mono tabular-nums text-white">
                    {step.count} taruna
                  </span>
                  <span className="text-xs font-mono tabular-nums text-[#C2D7DE]">
                    {step.percent}%
                  </span>
                </div>
                <p className="mt-1 text-xs font-mono tabular-nums text-[#A9C4CD] truncate" title={step.caption}>
                  {step.caption}
                </p>
              </button>
            );
          })}
        </div>

        {(kpi.belumAktifCount > 0 || waitingWithdrawalCount > 0 || overdueCount === 0) && (
          <div className="mt-5 flex flex-wrap gap-x-6 gap-y-2 border-t border-white/10 pt-4 text-xs">
            {kpi.belumAktifCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[#FDE68A]">
                <Flag className="w-3.5 h-3.5 shrink-0" />
                {kpi.belumAktifCount} belum aktivasi
              </span>
            )}
            {waitingWithdrawalCount > 0 && (
              <span className="inline-flex items-center gap-1.5 text-[#7DD3FC]">
                <Clock className="w-3.5 h-3.5 shrink-0" />
                {waitingWithdrawalCount} menunggu penarikan
              </span>
            )}
            {overdueCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 font-medium text-[#FCA5A5]">
                <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
                {overdueCount} menunggu lebih dari 30 hari
              </span>
            ) : (
              <span className="inline-flex items-center gap-1.5 text-[#A9C4CD]">
                <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
                Tidak ada dana menggantung lebih dari 30 hari
              </span>
            )}
          </div>
        )}
      </div>

      {/* 4 KPI Summary Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <div className="bg-white border border-[#E5E2DC] border-t-4 border-t-[#0F3542] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Taruna Terdata</span>
            <Users className="w-4 h-4 text-[#0F3542]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#16242B]">
            {kpi.totalTaruna}
          </p>
          <p className="text-xs text-[#5A6A72] font-mono tabular-nums">
            Total pagu {formatRupiah(kpi.totalNominalTerdata)}
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] border-t-4 border-t-[#0284C7] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Dana Masuk</span>
            <Landmark className="w-4 h-4 text-[#0284C7]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#16242B]">
            {formatRupiah(kpi.totalNominalMasuk)}
          </p>
          <p className="text-xs text-[#5A6A72] font-mono tabular-nums">
            {pctDariPagu(kpi.totalNominalMasuk)}% dari pagu
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] border-t-4 border-t-[#16A34A] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Sudah Ditarik</span>
            <CheckCircle2 className="w-4 h-4 text-[#16A34A]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#16242B]">
            {formatRupiah(kpi.totalNominalDitarik)}
          </p>
          <p className="text-xs text-[#5A6A72] font-mono tabular-nums">
            {pctDariPagu(kpi.totalNominalDitarik)}% dari pagu
          </p>
        </div>

        <div className="bg-white border border-[#E5E2DC] border-t-4 border-t-[#D97706] rounded-xl p-5 space-y-2">
          <div className="flex items-center justify-between text-xs font-medium text-[#5A6A72]">
            <span>Belum Masuk</span>
            <CreditCard className="w-4 h-4 text-[#D97706]" />
          </div>
          <p className="text-2xl font-extrabold font-mono tabular-nums text-[#16242B]">
            {formatRupiah(kpi.totalNominalTerdata - kpi.totalNominalMasuk)}
          </p>
          <p className="text-xs text-[#5A6A72] font-mono tabular-nums">Sisa dari total pagu</p>
        </div>
      </div>
    </section>
  );
}
