import React, { useState } from 'react';
import {
  Anchor,
  BarChart3,
  Download,
  History,
  LogOut,
  Menu,
  Plus,
  Upload,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { NavSection, SCHOOL_NAME, UserProfile } from '../pip/types';

interface SidebarShellProps {
  profile: UserProfile;
  activeNav: NavSection;
  onSelectNav: (nav: NavSection) => void;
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
  audit: 'Riwayat Audit',
  staf: 'Manajemen Staf',
};

export function SidebarShell({
  profile,
  activeNav,
  onSelectNav,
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
              aria-current={active ? 'page' : undefined}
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
      {/* Desktop full sidebar */}
      <aside className="hidden lg:flex w-64 shrink-0 sticky top-0 h-screen flex-col">
        {sidebarContent}
      </aside>

      {/* Tablet side rail */}
      <aside className="hidden md:flex lg:hidden w-[84px] shrink-0 sticky top-0 h-screen flex-col bg-[#0F3542] text-[#F8FAFC] border-r border-white/10">
        <div className="px-3 py-5 border-b border-white/10 flex justify-center">
          <div className="w-9 h-9 rounded-lg bg-[#EA580C] flex items-center justify-center text-white shrink-0">
            <Anchor className="w-4 h-4" />
          </div>
        </div>
        <nav aria-label="Navigasi utama" className="flex-1 px-2 py-4 space-y-1">
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`w-full flex flex-col items-center gap-1.5 px-2 py-3 rounded-lg text-xs font-medium transition-colors ${
                  active ? 'bg-white/15 text-white' : 'text-[#C2D7DE] hover:bg-white/10 hover:text-white'
                }`}
              >
                {item.icon}
                <span className="leading-tight text-center">{item.label}</span>
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenUsersModal}
              className="w-full flex flex-col items-center gap-1.5 px-2 py-3 rounded-lg text-xs font-medium text-[#C2D7DE] hover:bg-white/10 hover:text-white transition-colors"
            >
              <UserCog className="w-4 h-4 shrink-0" />
              <span className="leading-tight text-center">Staf</span>
            </button>
          )}
        </nav>
        <div className="p-2 border-t border-white/10">
          <button
            type="button"
            onClick={onSignOut}
            aria-label="Keluar"
            className="w-full flex flex-col items-center gap-1.5 px-2 py-3 rounded-lg text-xs font-medium text-[#C2D7DE] hover:bg-white/10 hover:text-white transition-colors"
          >
            <LogOut className="w-4 h-4 shrink-0" />
            <span>Keluar</span>
          </button>
        </div>
      </aside>

      {/* Mobile account drawer */}
      {mobileOpen && (
        <div className="fixed inset-0 z-50 md:hidden flex">
          <div
            className="fixed inset-0 bg-black/45"
            onClick={() => setMobileOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative z-10 w-72 max-w-[85vw] h-full bg-[#0F3542] text-[#F8FAFC] flex flex-col">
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
                aria-label="Tutup menu"
                className="p-1.5 rounded-lg text-[#A9C4CD] hover:text-white hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <div className="p-4 border-b border-white/10 space-y-0.5 min-w-0">
              <p className="text-sm font-medium text-white truncate">{profile.displayName}</p>
              <p className="text-xs text-[#A9C4CD] truncate">
                {ROLE_LABELS[profile.role]}
                {profile.role === 'wali_kelas' && profile.assignedClass ? ` · ${profile.assignedClass}` : ''}
              </p>
            </div>
            <div className="p-4 mt-auto space-y-2">
              {isAdmin && (
                <button
                  type="button"
                  onClick={() => {
                    setMobileOpen(false);
                    onOpenImportModal();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E2EEF2] bg-white/10 hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap"
                >
                  <Upload className="w-3.5 h-3.5" />
                  Impor CSV
                </button>
              )}
              <button
                type="button"
                onClick={() => {
                  setMobileOpen(false);
                  onExportCsv();
                }}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E2EEF2] bg-white/10 hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap"
              >
                <Download className="w-3.5 h-3.5" />
                Ekspor CSV
              </button>
              <button
                type="button"
                onClick={onSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#E2EEF2] bg-white/10 hover:bg-white/15 rounded-lg transition-colors whitespace-nowrap"
              >
                <LogOut className="w-3.5 h-3.5" />
                Keluar
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Contextual Top Bar */}
        <header className="sticky top-0 z-30 bg-white/95 backdrop-blur-sm border-b border-[#E5E2DC] px-4 md:px-6 lg:px-8 h-16 flex items-center justify-between gap-4">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Buka menu akun"
              className="md:hidden p-2 -ml-2 rounded-lg text-[#16242B] hover:bg-[#F7F6F2]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm min-w-0">
              <span className="font-semibold text-[#16242B] truncate">
                {NAV_TITLES[activeNav]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={onExportCsv}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#16242B] bg-white border border-[#D8D4CC] hover:bg-[#F7F6F2] rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Download className="w-3.5 h-3.5" />
              Ekspor CSV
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
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#C2410C] hover:bg-[#9A3412] rounded-lg transition-colors whitespace-nowrap shrink-0"
                >
                  <Plus className="w-3.5 h-3.5" />
                  Tambah Taruna
                </button>
              </>
            )}
          </div>
        </header>

        {/* Viewport Container */}
        <main className="flex-1 p-4 md:p-6 lg:p-8 max-w-[1280px] w-full mx-auto space-y-6 pb-24 md:pb-8">
          {children}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav
        aria-label="Navigasi utama"
        className="md:hidden fixed bottom-0 inset-x-0 z-40 bg-white/95 backdrop-blur-sm border-t border-[#E5E2DC] px-2 pb-[max(env(safe-area-inset-bottom),0.5rem)] pt-2"
      >
        <div className="grid gap-1" style={{ gridTemplateColumns: `repeat(${navItems.length + (isAdmin ? 1 : 0)}, minmax(0, 1fr))` }}>
          {navItems.map((item) => {
            const active = activeNav === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => onSelectNav(item.id)}
                aria-current={active ? 'page' : undefined}
                className={`flex flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium transition-colors ${
                  active ? 'text-[#B8420A] bg-[#FFF7ED]' : 'text-[#5A6A72] hover:bg-[#F7F6F2]'
                }`}
              >
                {item.icon}
                <span className="leading-tight">{item.label}</span>
              </button>
            );
          })}
          {isAdmin && (
            <button
              type="button"
              onClick={onOpenUsersModal}
              className="flex flex-col items-center gap-1 rounded-lg px-2 py-2 text-xs font-medium text-[#5A6A72] hover:bg-[#F7F6F2] transition-colors"
            >
              <UserCog className="w-4 h-4 shrink-0" />
              <span className="leading-tight">Staf</span>
            </button>
          )}
        </div>
      </nav>
    </div>
  );
}
