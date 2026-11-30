import React, { useState } from 'react';
import {
  Anchor,
  BarChart3,
  Download,
  History,
  LogOut,
  Menu,
  Plus,
  School,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { KpiSummary, NavSection, SCHOOL_NAME, UserProfile } from '../pip/types';

interface SidebarShellProps {
  profile: UserProfile;
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
  kpi: KpiSummary;
  onOpenAddModal: () => void;
  onOpenImportModal: () => void;
  onExportCsv: () => void;
  onOpenUsersModal: () => void;
  onSignOut: () => void;
  children: React.ReactNode;
}

const ROLE_LABELS: Record<UserProfile['role'], string> = {
  admin: 'Admin',
  kepala_smk: 'Kepala Sekolah',
  wali_kelas: 'Wali Kelas',
  pending: 'Menunggu Akses',
};

const NAV_TITLES: Record<NavSection, string> = {
  rekap: 'Rekap & Grafik Penyaluran',
  taruna: 'Data Taruna SimPel BNI',
  kelas: 'Rekap Per Kelas',
  audit: 'Riwayat Audit',
  staf: 'Manajemen Staf',
};

export function SidebarShell({
  profile,
  activeNav,
  onSelectNav,
  kpi,
  onOpenAddModal,
  onOpenImportModal,
  onExportCsv,
  onOpenUsersModal,
  onSignOut,
  children,
}: SidebarShellProps) {
  const [mobileOpen, setMobileOpen] = useState(false);
  const isAdmin = profile.role === 'admin';

  const navItems: { id: NavSection; label: string; icon: React.ReactNode }[] = [
    { id: 'rekap', label: 'Rekap', icon: <BarChart3 className="w-4 h-4 shrink-0" /> },
    { id: 'taruna', label: 'Data Taruna', icon: <Users className="w-4 h-4 shrink-0" /> },
    { id: 'kelas', label: 'Rekap Kelas', icon: <School className="w-4 h-4 shrink-0" /> },
    { id: 'audit', label: 'Riwayat Audit', icon: <History className="w-4 h-4 shrink-0" /> },
  ];

  const sidebarContent = (
    <div className="flex flex-col h-full bg-[#0F3542] text-[#F8FAFC]">
      {/* Brand Identity */}
      <div className="px-5 py-5 border-b border-white/10 flex items-center justify-between gap-3">
        <div className="flex items-center gap-3 min-w-0">
          <div className="w-9 h-9 rounded-lg bg-[#EA580C] flex items-center justify-center text-white shrink-0">
            <Anchor className="w-4 h-4" />
          </div>
          <div className="min-w-0">
            <p className="text-sm font-bold text-white truncate">Pantau PIP</p>
            <p className="text-xs text-[#A9C4CD] truncate">{SCHOOL_NAME}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Tutup menu navigasi"
          className="lg:hidden p-1.5 rounded-lg text-[#A9C4CD] hover:text-white hover:bg-white/10"
        >
          <X className="w-5 h-5" />
        </button>
      </div>

      {/* Main Navigation */}
      <nav aria-label="Navigasi utama" className="px-3 py-4 space-y-1 flex-1 overflow-y-auto">
        {navItems.map((item) => {
          const active = activeNav === item.id;
          return (
            <button
              key={item.id}
              type="button"
              onClick={() => {
                onSelectNav(item.id);
                setMobileOpen(false);
              }}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-white/15 text-white'
                  : 'text-[#C2D7DE] hover:bg-white/10 hover:text-white'
              }`}
            >
              {item.icon}
              <span>{item.label}</span>
            </button>
          );
        })}

        {isAdmin && (
          <button
            type="button"
            onClick={() => {
              setMobileOpen(false);
              onOpenUsersModal();
            }}
            className="w-full flex items-center gap-3 px-3.5 py-2.5 rounded-lg text-sm font-medium text-[#C2D7DE] hover:bg-white/10 hover:text-white transition-colors whitespace-nowrap shrink-0"
          >
            <UserCog className="w-4 h-4 shrink-0" />
            <span>Kelola Staf</span>
          </button>
        )}

        {/* Compact 3-Stage Stepper Progress Summary in Sidebar */}
        <div className="mt-6 pt-5 border-t border-white/10 px-2 space-y-3">
          <p className="text-xs font-medium text-[#A9C4CD]">Progres 3 Tahap Penyaluran</p>
          <div className="space-y-2.5 text-xs">
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[#E2EEF2]">
                <span>1. Rekening Aktif</span>
                <span className="font-mono tabular-nums font-semibold">{kpi.persenAktivasi}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#F59E0B] rounded-full transition-all"
                  style={{ width: `${kpi.persenAktivasi}%` }}
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[#E2EEF2]">
                <span>2. Dana Masuk</span>
                <span className="font-mono tabular-nums font-semibold">{kpi.persenDanaMasuk}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#38BDF8] rounded-full transition-all"
                  style={{ width: `${kpi.persenDanaMasuk}%` }}
                />
              </div>
            </div>
            <div className="space-y-1">
              <div className="flex items-center justify-between text-[#E2EEF2]">
                <span>3. Dana Ditarik</span>
                <span className="font-mono tabular-nums font-semibold">{kpi.persenPenarikan}%</span>
              </div>
              <div className="h-1.5 rounded-full bg-white/10 overflow-hidden">
                <div
                  className="h-full bg-[#22C55E] rounded-full transition-all"
                  style={{ width: `${kpi.persenPenarikan}%` }}
                />
              </div>
            </div>
          </div>
        </div>
      </nav>

      {/* Account Footer */}
      <div className="p-4 border-t border-white/10 space-y-3">
        <div className="space-y-0.5 min-w-0">
          <p className="text-sm font-medium text-white truncate">{profile.displayName}</p>
          <p className="text-xs text-[#A9C4CD] truncate">
            {ROLE_LABELS[profile.role]}
            {profile.role === 'wali_kelas' && profile.assignedClass
              ? ` · ${profile.assignedClass}`
              : ''}
          </p>
        </div>
        <button
          type="button"
          onClick={onSignOut}
          className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E2EEF2] bg-white/10 hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap"
        >
          <LogOut className="w-3.5 h-3.5" />
          Keluar
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-[#F7F6F2] flex">
      {/* Desktop Fixed Sidebar */}
      <aside className="hidden lg:block w-64 shrink-0 sticky top-0 h-screen">
        {sidebarContent}
      </aside>

      {/* Mobile Drawer Backdrop */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-50 w-72 max-w-[85vw] h-full">{sidebarContent}</aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E2DC] px-4 sm:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu navigasi"
              className="lg:hidden p-2 -ml-2 rounded-lg text-[#16242B] hover:bg-[#F7F6F2]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="hidden sm:inline text-[#6B7A82] whitespace-nowrap">
                {SCHOOL_NAME}
              </span>
              <span className="hidden sm:inline text-[#C5C0B6]" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#16242B] truncate">
                {NAV_TITLES[activeNav]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onExportCsv}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#16242B] bg-white border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">Ekspor CSV</span>
              <span className="sm:hidden">CSV</span>
            </button>

            {isAdmin && (
              <>
                <button
                  type="button"
                  onClick={onOpenImportModal}
                  className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#16242B] bg-white border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor CSV
                </button>
                <button
                  type="button"
                  onClick={onOpenAddModal}
                  className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#EA580C] hover:bg-[#C2410C] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Taruna
                </button>
              </>
            )}
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 p-4 sm:p-8 max-w-[1280px] w-full mx-auto space-y-6">
          {children}
        </main>
      </div>
    </div>
  );
}
