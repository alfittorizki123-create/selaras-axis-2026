import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  ArrowRight,
  CheckCircle2,
  ChevronDown,
  Circle,
  Compass,
  Crown,
  FolderKanban,
  LayoutDashboard,
  Moon,
  RotateCcw,
  Sparkles,
  Sun,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { getMemberLoad } from '../../utils/workload.js';
import { Avatar, Button, LoadBadge } from '../ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../ui/Modal.jsx';
import { ToastContainer } from '../ui/ToastContainer.jsx';

export const NAV_ITEMS = [
  { id: 'dashboard', label: 'Dashboard', shortLabel: 'Ringkasan', Icon: LayoutDashboard },
  { id: 'proyek', label: 'Proyek & Tugas', shortLabel: 'Proyek', Icon: FolderKanban },
  { id: 'beban-kerja', label: 'Beban Kerja Tim', shortLabel: 'Beban', Icon: Users },
  { id: 'aktivitas', label: 'Aktivitas & Laporan', shortLabel: 'Laporan', Icon: Activity },
];

export function AppShell({ currentPage, onNavigate, children }) {
  const {
    members,
    tasks,
    activeUser,
    isLead,
    theme,
    walkthrough,
    walkthroughCount,
    switchUser,
    toggleTheme,
    resetDemoData,
  } = useWorkspace();

  const [roleMenuOpen, setRoleMenuOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const roleMenuRef = useRef(null);

  // Tutup dropdown Role Switcher saat klik di luar atau tekan Esc
  useEffect(() => {
    if (!roleMenuOpen) return undefined;
    const handleClickOutside = (e) => {
      if (roleMenuRef.current && !roleMenuRef.current.contains(e.target)) {
        setRoleMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') setRoleMenuOpen(false);
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [roleMenuOpen]);

  const memberLoads = useMemo(
    () =>
      members.map((m) => ({
        member: m,
        load: getMemberLoad(m, tasks),
      })),
    [members, tasks]
  );

  const overloadCount = memberLoads.filter((x) => x.load.level === 'overload').length;
  const reviewCount = tasks.filter((t) => t.status === 'in_review').length;

  const activeNav = NAV_ITEMS.find((item) => item.id === currentPage) || NAV_ITEMS[0];

  const guideSteps = [
    {
      done: walkthrough.workloadTested,
      title: '1. Uji Smart Workload & Rebalance (Team Lead)',
      desc: 'Buka Beban Kerja Tim lalu klik "Terapkan Saran" (atau buat tugas baru dan lihat peringatan Soft Guard Overload).',
      targetPage: 'beban-kerja',
    },
    {
      done: walkthrough.memberFlowTested,
      title: '2. Pindah Peran ke Anggota & Ajukan Review / Blocker',
      desc: 'Ganti akun di Header (misal Raka/Dina), buka tugas milik Anda, tandai Blocker atau klik "Ajukan Review".',
      targetPage: 'proyek',
    },
    {
      done: walkthrough.reviewTested,
      title: '3. Kembali ke Team Lead & Setujui / Minta Revisi',
      desc: 'Pindah lagi ke Nadia Pratama (Team Lead), buka tugas berstatus Perlu Review lalu klik Setujui atau Minta Revisi.',
      targetPage: 'dashboard',
    },
    {
      done: walkthrough.reportTested,
      title: '4. Cek Aktivitas & Salin / Cetak Ringkasan Eksekutif',
      desc: 'Buka Aktivitas & Laporan, filter kejadian, lalu klik "Salin Ringkasan" atau "Cetak / Simpan PDF".',
      targetPage: 'aktivitas',
    },
  ];

  return (
    <div className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-900 dark:text-slate-100">
      {/* Skip-to-content (Aksesibilitas Keyboard Wajib) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[60] focus:rounded-xl focus:bg-teal-700 focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg"
      >
        Loncat ke konten utama
      </a>

      {/* Sidebar Desktop (lg+) */}
      <aside
        aria-label="Navigasi utama desktop"
        className="fixed inset-y-0 left-0 z-30 hidden w-64 flex-col border-r border-slate-200/90 bg-white dark:border-slate-800 dark:bg-slate-950/70 lg:flex print:hidden"
      >
        <div className="flex h-16 items-center gap-3 border-b border-slate-200/80 px-5 dark:border-slate-800">
          <div className="flex h-9 w-9 items-center justify-center rounded-xl bg-teal-700 text-white shadow-xs dark:bg-teal-600">
            <Sparkles className="h-5 w-5" aria-hidden="true" />
          </div>
          <div className="min-w-0">
            <p className="text-base font-bold tracking-tight text-slate-900 dark:text-slate-100">
              SELARAS
            </p>
            <p className="truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
              Kerja Tim Satu Ritme
            </p>
          </div>
        </div>

        <nav className="flex-1 space-y-1.5 px-3 py-4">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = currentPage === id;
            const badgeNum =
              id === 'beban-kerja' && overloadCount > 0
                ? { value: overloadCount, cls: 'bg-rose-100 text-rose-700 dark:bg-rose-950 dark:text-rose-300' }
                : id === 'proyek' && reviewCount > 0
                  ? { value: reviewCount, cls: 'bg-amber-100 text-amber-800 dark:bg-amber-950 dark:text-amber-300' }
                  : null;

            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={active ? 'page' : undefined}
                className={`flex min-h-11 w-full items-center justify-between gap-2 rounded-xl px-3.5 py-2.5 text-sm font-semibold transition cursor-pointer ${
                  active
                    ? 'bg-teal-50 text-teal-800 dark:bg-teal-950/70 dark:text-teal-300'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800/80 dark:hover:text-slate-100'
                }`}
              >
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      active ? 'text-teal-700 dark:text-teal-400' : 'text-slate-400 dark:text-slate-500'
                    }`}
                    aria-hidden="true"
                  />
                  <span>{label}</span>
                </span>
                {badgeNum && (
                  <span className={`rounded-full px-2 py-0.5 text-[11px] font-bold ${badgeNum.cls}`}>
                    {badgeNum.value}
                  </span>
                )}
              </button>
            );
          })}
        </nav>

        <div className="border-t border-slate-200/80 p-3 dark:border-slate-800">
          <div className="rounded-xl bg-slate-50 p-3 dark:bg-slate-900">
            <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Mode Aktif
            </p>
            <div className="mt-1.5 flex items-center gap-2.5">
              <Avatar name={activeUser?.name} role={activeUser?.role} size="sm" />
              <div className="min-w-0 flex-1">
                <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                  {activeUser?.name}
                </p>
                <p className="truncate text-[11px] text-teal-700 dark:text-teal-400">
                  {isLead ? 'Team Lead (Akses Penuh)' : 'Anggota Tim'}
                </p>
              </div>
            </div>
          </div>

          <button
            type="button"
            onClick={() => setResetConfirmOpen(true)}
            className="mt-2 flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-slate-200 px-3 py-2 text-xs font-semibold text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-800 dark:text-slate-300 dark:hover:bg-slate-800 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset Data Demo</span>
          </button>
        </div>
      </aside>

      {/* Area Kanan (Header + Konten Utama) */}
            <div className="flex min-h-screen flex-col lg:pl-64 print:pl-0">
        <header className="sticky top-0 z-20 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800 dark:bg-slate-900/90 print:hidden">
          <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-2 px-4 sm:px-6">
            {/* Kiri: Judul halaman (Desktop) / Brand ringkas (HP) */}
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-teal-700 text-white lg:hidden dark:bg-teal-600">
                <Sparkles className="h-4 w-4" aria-hidden="true" />
              </div>
              <div className="min-w-0">
                <h1 className="truncate text-base font-bold text-slate-900 sm:text-lg dark:text-slate-100">
                  {activeNav.label}
                </h1>
              </div>
            </div>

            {/* Kanan: Panduan Uji (0/4) + Role Switcher 1-Klik + Tema + Reset (HP) */}
            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-xl border border-teal-200 bg-teal-50/80 px-2.5 py-1.5 text-xs font-semibold text-teal-800 transition hover:bg-teal-100 dark:border-teal-800/80 dark:bg-teal-950/60 dark:text-teal-300 dark:hover:bg-teal-900/70 cursor-pointer"
                aria-label={`Buka Panduan Uji, progres ${walkthroughCount} dari 4 langkah`}
              >
                <Compass className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Panduan Uji</span>
                <span className="rounded-md bg-teal-700 px-1.5 py-0.5 text-[11px] font-bold text-white dark:bg-teal-500 dark:text-slate-950">
                  {walkthroughCount}/4
                </span>
              </button>

              {/* Role / Member Switcher 1-Klik */}
              <div className="relative" ref={roleMenuRef}>
                <button
                  type="button"
                  onClick={() => setRoleMenuOpen((prev) => !prev)}
                  aria-expanded={roleMenuOpen}
                  aria-haspopup="listbox"
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-left text-xs font-semibold text-slate-800 transition hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100 dark:hover:bg-slate-700/80 cursor-pointer"
                >
                  <Avatar name={activeUser?.name} role={activeUser?.role} size="sm" />
                  <span className="hidden max-w-[120px] truncate md:block">
                    {activeUser?.name}
                  </span>
                  <span className="hidden rounded-md bg-slate-100 px-1.5 py-0.5 text-[10px] font-bold text-slate-600 sm:inline dark:bg-slate-700 dark:text-slate-200">
                    {isLead ? 'Lead' : 'Anggota'}
                  </span>
                  <ChevronDown className="h-4 w-4 text-slate-400" aria-hidden="true" />
                </button>

                {roleMenuOpen && (
                  <div
                    role="listbox"
                    aria-label="Pilih akun untuk simulasi peran"
                    className="absolute right-0 mt-2 w-72 sm:w-80 rounded-2xl border border-slate-200 bg-white p-2 shadow-xl dark:border-slate-700 dark:bg-slate-800"
                  >
                    <p className="px-2.5 py-1.5 text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                      Ganti Akun &amp; Peran (1-Klik)
                    </p>
                    <div className="mt-1 space-y-1 max-h-80 overflow-y-auto">
                      {memberLoads.map(({ member, load }) => {
                        const selected = member.id === activeUser?.id;
                        return (
                          <button
                            key={member.id}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              switchUser(member.id);
                              setRoleMenuOpen(false);
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                              selected
                                ? 'bg-teal-50 dark:bg-teal-950/60'
                                : 'hover:bg-slate-100 dark:hover:bg-slate-700/70'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar name={member.name} role={member.role} size="sm" />
                              <div className="min-w-0">
                                <p className="flex items-center gap-1 truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                                  <span>{member.name}</span>
                                  {member.role === 'lead' && (
                                    <Crown className="h-3.5 w-3.5 shrink-0 text-amber-500" aria-hidden="true" />
                                  )}
                                </p>
                                <p className="truncate text-[11px] text-slate-500 dark:text-slate-400">
                                  {member.role === 'lead' ? 'Team Lead' : member.title}
                                </p>
                              </div>
                            </div>
                            <LoadBadge level={load.level} label={load.label} percent={load.percent} />
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              {/* Toggle Light / Dark Mode */}
              <button
                type="button"
                onClick={toggleTheme}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 hover:text-slate-900 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700 cursor-pointer"
                aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              >
                {theme === 'dark' ? <Sun className="h-4 w-4" /> : <Moon className="h-4 w-4" />}
              </button>

              {/* Tombol Reset cepat untuk HP/Tablet (karena sidebar tersembunyi) */}
              <button
                type="button"
                onClick={() => setResetConfirmOpen(true)}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-600 transition hover:bg-slate-100 lg:hidden dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 cursor-pointer"
                aria-label="Reset data demo"
                title="Reset Data Demo"
              >
                <RotateCcw className="h-4 w-4" />
              </button>
            </div>
          </div>
        </header>

        {/* Konten Utama (diberi ruang bawah pb-24 di HP agar tidak tertutup Bottom Nav) */}
        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-7xl flex-1 px-4 pt-5 pb-24 outline-none sm:px-6 lg:pb-10 print:max-w-none print:p-0"
        >
          {children}
        </main>
      </div>

      {/* Bottom Navigation Bar untuk HP & Tablet (< lg) */}
      <nav
        aria-label="Navigasi utama seluler"
        className="fixed inset-x-0 bottom-0 z-30 border-t border-slate-200 bg-white/95 backdrop-blur-md lg:hidden dark:border-slate-800 dark:bg-slate-950/95 print:hidden"
      >
        <div className="grid grid-cols-4">
          {NAV_ITEMS.map(({ id, shortLabel, Icon }) => {
            const active = currentPage === id;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onNavigate(id)}
                aria-current={active ? 'page' : undefined}
                className={`relative flex min-h-15 flex-col items-center justify-center gap-1 px-1 py-2 text-[11px] font-semibold transition cursor-pointer ${
                  active
                    ? 'text-teal-700 dark:text-teal-400'
                    : 'text-slate-500 hover:text-slate-800 dark:text-slate-400 dark:hover:text-slate-200'
                }`}
              >
                {active && (
                  <span className="absolute top-0 h-0.5 w-10 rounded-full bg-teal-600 dark:bg-teal-400" />
                )}
                <Icon className="h-5 w-5" aria-hidden="true" />
                <span>{shortLabel}</span>
              </button>
            );
          })}
        </div>
      </nav>

      {/* Modal Panduan Uji Juri (0/4) */}
      <Modal
        open={guideOpen}
        onClose={() => setGuideOpen(false)}
        title={`Panduan Uji Alur Utama (${walkthroughCount}/4)`}
        subtitle="Langkah otomatis tercentang hijau saat Anda mencobanya langsung di SELARAS."
        maxWidth="max-w-xl"
      >
        <div className="space-y-3">
          {guideSteps.map((step) => (
            <div
              key={step.title}
              className={`rounded-xl border p-3.5 transition ${
                step.done
                  ? 'border-emerald-200 bg-emerald-50/60 dark:border-emerald-800/70 dark:bg-emerald-950/30'
                  : 'border-slate-200 bg-slate-50/70 dark:border-slate-700 dark:bg-slate-900/50'
              }`}
            >
              <div className="flex items-start gap-3">
                {step.done ? (
                  <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
                ) : (
                  <Circle className="mt-0.5 h-5 w-5 shrink-0 text-slate-400" />
                )}
                <div className="min-w-0 flex-1">
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {step.title}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
                    {step.desc}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      onNavigate(step.targetPage);
                      setGuideOpen(false);
                    }}
                    className="mt-2 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
                  >
                    <span>Buka halaman terkait</span>
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex items-center justify-between gap-2 border-t border-slate-200 pt-4 dark:border-slate-700">
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setGuideOpen(false);
              setResetConfirmOpen(true);
            }}
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Reset Data Demo</span>
          </Button>
          <Button size="sm" onClick={() => setGuideOpen(false)}>
            Tutup Panduan
          </Button>
        </div>
      </Modal>

      {/* Dialog Konfirmasi Reset Demo */}
      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Reset Data Demo?"
        message="Seluruh perubahan yang Anda buat akan dikembalikan ke skenario contoh awal SELARAS (3 proyek, 5 anggota dengan 1 Overload, 2 tugas Perlu Review, dan 1 Blocker)."
        confirmLabel="Ya, Reset Data Demo"
        confirmVariant="warning"
      />

      <ToastContainer />
    </div>
  );
}