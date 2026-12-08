import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  BookOpen,
  CalendarDays,
  ChevronDown,
  FolderKanban,
  Keyboard,
  LayoutDashboard,
  ListTodo,
  Menu,
  Moon,
  PanelLeftClose,
  PanelLeftOpen,
  RotateCcw,
  Search,
  Sun,
  Users,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { isOverdue } from '../../utils/format.js';
import { isSoundEnabled, playSfx, toggleSoundEnabled } from '../../utils/soundFx.js';
import { getMemberTaskStats } from '../../utils/summary.js';
import { runThemeRippleTransition } from '../../utils/viewTransitions.js';
import { Avatar, Kbd, RoleBadge } from '../ui/Primitives.jsx';
import { ConfirmDialog } from '../ui/Modal.jsx';
import { ToastContainer } from '../ui/ToastContainer.jsx';
import { CommandPalette } from './CommandPalette.jsx';
import { NotificationMenu } from './NotificationMenu.jsx';
import { ShortcutHelpModal } from './ShortcutHelpModal.jsx';
import selarasLogo from '../../assets/selaras-logo.png';

function isEditableTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'));
}

export const NAV_ITEMS = [
  { id: 'ringkasan', label: 'Ringkasan', shortLabel: 'Ringkas', Icon: LayoutDashboard },
  { id: 'proyek', label: 'Proyek', shortLabel: 'Proyek', Icon: FolderKanban },
  { id: 'tugas', label: 'Semua Tugas', shortLabel: 'Tugas', Icon: ListTodo },
  { id: 'kalender', label: 'Kalender', shortLabel: 'Kalender', Icon: CalendarDays },
  { id: 'tim', label: 'Anggota Tim', shortLabel: 'Tim', Icon: Users },
  { id: 'aktivitas', label: 'Aktivitas & Laporan', shortLabel: 'Laporan', Icon: Activity },
  { id: 'panduan', label: 'Panduan', shortLabel: 'Panduan', Icon: BookOpen },
];

export function AppShell({
  currentPage,
  selectedProjectId = 'all',
  onNavigate,
  onPreloadPage,
  onSelectProject,
  children,
}) {
  const {
    members,
    tasks,
    activeUser,
    theme,
    switchUser,
    toggleTheme,
    resetDemoData,
  } = useWorkspace();

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(true);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(() => isSoundEnabled());
  const userMenuRef = useRef(null);
  const userMenuTriggerRef = useRef(null);
  const userMenuListRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const mobileCloseBtnRef = useRef(null);

  const handleToggleSound = useCallback(() => {
    setSoundEnabled(toggleSoundEnabled());
  }, []);

  useEffect(() => {
    const syncSoundState = () => {
      setSoundEnabled(isSoundEnabled());
    };
    window.addEventListener('selaras-sfx-change', syncSoundState);
    window.addEventListener('storage', syncSoundState);
    return () => {
      window.removeEventListener('selaras-sfx-change', syncSoundState);
      window.removeEventListener('storage', syncSoundState);
    };
  }, []);

  useEffect(() => {
    const handleGlobalKeyDown = (e) => {
      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setShortcutsOpen(false);
        setUserMenuOpen(false);
        setMobileDrawerOpen(false);
        setCommandPaletteOpen((prev) => {
          const next = !prev;
          if (next) playSfx('tick');
          return next;
        });
        return;
      }

      if (e.key === '?' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (isEditableTarget(e.target)) return;
        e.preventDefault();
        setCommandPaletteOpen(false);
        setUserMenuOpen(false);
        setMobileDrawerOpen(false);
        setShortcutsOpen((prev) => {
          const next = !prev;
          if (next) playSfx('tick');
          return next;
        });
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  useEffect(() => {
    if (!mobileDrawerOpen) return undefined;
    mobileCloseBtnRef.current?.focus();
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setMobileDrawerOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };
    document.addEventListener('keydown', handleEsc);
    return () => document.removeEventListener('keydown', handleEsc);
  }, [mobileDrawerOpen]);

  useEffect(() => {
    if (!userMenuOpen) return undefined;
    const selectedOption =
      userMenuListRef.current?.querySelector('[role="option"][aria-selected="true"]') ||
      userMenuListRef.current?.querySelector('[role="option"]');
    selectedOption?.focus();

    const handleClickOutside = (e) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target)) {
        setUserMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        setUserMenuOpen(false);
        userMenuTriggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc);
    };
  }, [userMenuOpen]);

  const handleUserMenuKeyDown = (e) => {
    const options = Array.from(
      userMenuListRef.current?.querySelectorAll('[role="option"]') || []
    );
    if (options.length === 0) return;

    const currentIndex = options.indexOf(document.activeElement);
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      const next = currentIndex >= 0 ? (currentIndex + 1) % options.length : 0;
      options[next]?.focus();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      const prev =
        currentIndex >= 0 ? (currentIndex - 1 + options.length) % options.length : options.length - 1;
      options[prev]?.focus();
    } else if (e.key === 'Home') {
      e.preventDefault();
      options[0]?.focus();
    } else if (e.key === 'End') {
      e.preventDefault();
      options[options.length - 1]?.focus();
    }
  };

  const overdueCount = useMemo(
    () => tasks.filter((t) => isOverdue(t.dueDate, t.status)).length,
    [tasks]
  );

  const activeNav = NAV_ITEMS.find((item) => item.id === currentPage) || NAV_ITEMS[0];

  return (
    <div className="min-h-screen bg-[#F4F4F4] text-[#1F1F1F] dark:bg-[#111110] dark:text-[#F4F4F0]">
      {/* Skip-to-content (Aksesibilitas Keyboard Wajib) */}
      <a
        href="#main-content"
        className="sr-only focus:not-sr-only focus:fixed focus:top-3 focus:left-3 focus:z-[70] focus:rounded-xl focus:bg-[#1F1F1F] focus:px-4 focus:py-2.5 focus:text-sm focus:font-semibold focus:text-white focus:shadow-lg dark:focus:bg-[#F6F7ED] dark:focus:text-[#1F1F1F]"
      >
        Loncat ke konten utama
      </a>

      {/* Backdrop Sidebar Mobile */}
      {mobileDrawerOpen && (
        <div
          className="fixed inset-0 z-30 bg-black/45 backdrop-blur-[1px] lg:hidden print:hidden"
          onClick={() => setMobileDrawerOpen(false)}
          aria-hidden="true"
        />
      )}

      {/* Sidebar (Desktop mini icon-rail <-> full & Mobile slide-over dari kiri) */}
      <aside
        aria-label="Navigasi utama"
        className={`fixed inset-y-0 left-0 z-40 flex w-64 flex-col border-r border-neutral-200/80 bg-white transition-[transform,width,visibility] duration-200 ease-out dark:border-neutral-800 dark:bg-[#191918] lg:visible lg:pointer-events-auto lg:translate-x-0 lg:shadow-none print:hidden ${
          mobileDrawerOpen
            ? 'visible pointer-events-auto translate-x-0 shadow-2xl'
            : 'invisible pointer-events-none -translate-x-full'
        } ${desktopSidebarOpen ? 'lg:w-64' : 'lg:w-[76px]'}`}
      >
        <div
          className={`flex h-16 items-center border-b border-neutral-200/80 dark:border-neutral-800 ${
            desktopSidebarOpen
              ? 'justify-between gap-2 px-4'
              : 'justify-between gap-2 px-4 lg:justify-center lg:px-0'
          }`}
        >
          <div className={`flex min-w-0 items-center gap-3 ${desktopSidebarOpen ? '' : 'lg:hidden'}`}>
            <img
              src={selarasLogo}
              alt="Logo SELARAS"
              className="h-9 w-9 shrink-0 rounded-xl border border-neutral-200/80 object-cover dark:border-neutral-700"
            />
            <div className="min-w-0">
              <p className="text-base font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
                SELARAS
              </p>
              <p className="truncate text-[11px] font-medium text-neutral-500 dark:text-neutral-400">
                Kerja Tim Lebih Sederhana
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => {
              playSfx('tick');
              setDesktopSidebarOpen((prev) => !prev);
            }}
            aria-expanded={desktopSidebarOpen}
            aria-label={desktopSidebarOpen ? 'Perkecil sidebar' : 'Perluas sidebar'}
            title={desktopSidebarOpen ? 'Perkecil Sidebar' : 'Perluas Sidebar'}
            className="hidden h-9 w-9 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] lg:inline-flex dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
          >
            {desktopSidebarOpen ? (
              <PanelLeftClose className="h-4 w-4" aria-hidden="true" />
            ) : (
              <PanelLeftOpen className="h-4 w-4" aria-hidden="true" />
            )}
          </button>

          <button
            ref={mobileCloseBtnRef}
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              mobileMenuBtnRef.current?.focus();
            }}
            aria-label="Tutup menu navigasi"
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] lg:hidden dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <nav className="flex-1 space-y-1.5 overflow-y-auto px-3 py-3">
          {NAV_ITEMS.map(({ id, label, Icon }) => {
            const active = currentPage === id;
            const navAriaLabel =
              id === 'tugas' && overdueCount > 0
                ? `${label} (${overdueCount} lewat tenggat)`
                : label;
            return (
              <button
                key={id}
                type="button"
                onMouseEnter={() => onPreloadPage?.(id)}
                onFocus={() => onPreloadPage?.(id)}
                onClick={() => {
                  onNavigate(id);
                  setMobileDrawerOpen(false);
                }}
                aria-current={active ? 'page' : undefined}
                aria-label={navAriaLabel}
                title={!desktopSidebarOpen ? navAriaLabel : undefined}
                className={`relative flex min-h-11 w-full items-center rounded-xl py-2.5 text-sm transition cursor-pointer ${
                  desktopSidebarOpen
                    ? 'justify-between gap-2 px-3.5'
                    : 'justify-between gap-2 px-3.5 lg:mx-auto lg:w-11 lg:justify-center lg:px-0'
                } ${
                  active
                    ? 'bg-[#F4F4F4] font-semibold text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]'
                    : 'font-medium text-neutral-600 hover:bg-[#F4F4F4]/70 hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:bg-[#20201E] dark:hover:text-[#F4F4F0]'
                }`}
              >
                {active && (
                  <span
                    aria-hidden="true"
                    className="hidden lg:block sidebar-active-rail absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[#1F1F1F] dark:bg-[#F6F7ED]"
                  />
                )}
                <span className="flex items-center gap-3">
                  <Icon
                    className={`h-5 w-5 shrink-0 ${
                      active ? 'text-[#1F1F1F] dark:text-[#F6F7ED]' : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                    aria-hidden="true"
                  />
                  <span className={desktopSidebarOpen ? '' : 'lg:hidden'}>{label}</span>
                </span>

                {id === 'tugas' && overdueCount > 0 && (
                  <>
                    <span
                      title={`${overdueCount} tugas lewat tenggat`}
                      aria-hidden="true"
                      className={`rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-semibold tabular-nums text-[#BE123C] dark:bg-rose-950/70 dark:text-rose-300 ${
                        desktopSidebarOpen ? '' : 'lg:hidden'
                      }`}
                    >
                      {overdueCount}
                    </span>
                    {!desktopSidebarOpen && (
                      <span
                        title={`${overdueCount} tugas lewat tenggat`}
                        aria-hidden="true"
                        className="absolute top-1.5 right-1.5 hidden h-2 w-2 rounded-full bg-[#BE123C] lg:block dark:bg-rose-400"
                      />
                    )}
                  </>
                )}
              </button>
            );
          })}
        </nav>

        <div className="space-y-1.5 border-t border-neutral-200/80 p-3 dark:border-neutral-800">
          <button
            type="button"
            onClick={() => {
              playSfx('tick');
              setMobileDrawerOpen(false);
              setShortcutsOpen(true);
            }}
            aria-label="Pintasan Keyboard (?)"
            title={!desktopSidebarOpen ? 'Pintasan Keyboard (?)' : undefined}
            className={`flex min-h-10 w-full items-center rounded-xl py-2 text-xs font-medium text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-300 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer ${
              desktopSidebarOpen ? 'justify-between gap-2 px-3' : 'justify-center px-3 lg:px-0'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className={desktopSidebarOpen ? '' : 'lg:hidden'}>Pintasan</span>
            </span>
            {desktopSidebarOpen && <Kbd>?</Kbd>}
          </button>

          <button
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              setResetConfirmOpen(true);
            }}
            aria-label="Reset Data Demo"
            title={!desktopSidebarOpen ? 'Reset Data Demo' : undefined}
            className={`flex min-h-10 w-full items-center justify-center gap-2 rounded-xl border border-neutral-200/90 bg-white py-2 text-xs font-medium text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#242422] cursor-pointer ${
              desktopSidebarOpen ? 'px-3' : 'px-3 lg:px-0'
            }`}
          >
            <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span className={desktopSidebarOpen ? '' : 'lg:hidden'}>Reset Data Demo</span>
          </button>
        </div>
      </aside>

      {/* Area Kanan */}
      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-200 ease-out print:pl-0 ${
          desktopSidebarOpen ? 'lg:pl-64' : 'lg:pl-[76px]'
        }`}
      >
        <header className="topbar-scroll-elevate sticky top-0 z-20 border-b border-neutral-200/80 bg-white/85 backdrop-blur-md dark:border-neutral-800 dark:bg-[#191918]/85 print:hidden">
          <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-2 px-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 items-center gap-2.5">
              <img
                src={selarasLogo}
                alt="Logo SELARAS"
                className="h-8 w-8 shrink-0 rounded-xl border border-neutral-200/80 object-cover lg:hidden dark:border-neutral-700"
              />

              <div className="min-w-0">
                <p className="hidden text-xs font-medium text-neutral-500 lg:block dark:text-neutral-400">
                  Workspace{' '}
                  <span className="mx-1 text-neutral-300 dark:text-neutral-600" aria-hidden="true">
                    /
                  </span>{' '}
                  <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">{activeNav.label}</span>
                </p>
                <p className="truncate text-base font-semibold text-[#1F1F1F] lg:hidden dark:text-[#F6F7ED]">
                  {activeNav.label}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  playSfx('tick');
                  setCommandPaletteOpen(true);
                }}
                aria-label="Cari cepat (Command Palette ⌘K)"
                title="Cari cepat (⌘K / Ctrl+K)"
                className="inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-neutral-200/90 bg-white/90 px-2.5 text-xs font-medium text-neutral-500 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] sm:min-w-0 sm:px-3 dark:border-neutral-800 dark:bg-[#191918]/90 dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
              >
                <Search className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span className="hidden sm:inline">Cari cepat…</span>
                <Kbd className="hidden md:inline-flex">⌘K</Kbd>
              </button>

              <NotificationMenu onNavigate={onNavigate} />

              <div className="relative" ref={userMenuRef}>
                <button
                  ref={userMenuTriggerRef}
                  type="button"
                  onClick={() => {
                    setUserMenuOpen((prev) => {
                      const next = !prev;
                      if (next) playSfx('tick');
                      return next;
                    });
                  }}
                  aria-expanded={userMenuOpen}
                  aria-haspopup="listbox"
                  aria-label="Pilih pengguna aktif"
                  className="inline-flex min-h-10 items-center gap-2 rounded-xl border border-neutral-200/90 bg-white px-2.5 py-1.5 text-left text-xs font-medium text-[#1F1F1F] transition hover:bg-[#F4F4F4] dark:border-neutral-800 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422] cursor-pointer"
                >
                  <Avatar name={activeUser?.name} highlight size="sm" />
                  <span className="hidden max-w-[140px] truncate sm:block">
                    {activeUser?.name}
                  </span>
                  <span className="hidden md:inline-flex">
                    <RoleBadge role={activeUser?.role} compact />
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-neutral-600 transition-transform duration-150 dark:text-neutral-400 ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {userMenuOpen && (
                  <div
                    ref={userMenuListRef}
                    role="listbox"
                    aria-label="Pilih pengguna aktif"
                    onKeyDown={handleUserMenuKeyDown}
                    className="popover-enter fixed inset-x-3 top-[70px] rounded-2xl border border-neutral-200 bg-white p-2 shadow-xl sm:absolute sm:inset-x-auto sm:top-auto sm:right-0 sm:mt-2 sm:w-72 dark:border-neutral-800 dark:bg-[#191918]"
                  >
                    <p className="px-2.5 py-1.5 text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                      Pilih Pengguna Aktif
                    </p>
                    <div className="mt-1 space-y-1 max-h-72 overflow-y-auto">
                      {members.map((member) => {
                        const selected = member.id === activeUser?.id;
                        const stat = getMemberTaskStats(member.id, tasks);
                        return (
                          <button
                            key={member.id}
                            type="button"
                            role="option"
                            aria-selected={selected}
                            onClick={() => {
                              switchUser(member.id);
                              setUserMenuOpen(false);
                              userMenuTriggerRef.current?.focus();
                            }}
                            className={`flex w-full items-center justify-between gap-2 rounded-xl px-2.5 py-2 text-left transition cursor-pointer ${
                              selected
                                ? 'bg-[#F4F4F4] dark:bg-[#242422]'
                                : 'hover:bg-[#F4F4F4]/70 dark:hover:bg-[#20201E]'
                            }`}
                          >
                            <div className="flex min-w-0 items-center gap-2.5">
                              <Avatar name={member.name} highlight={selected} size="sm" />
                              <div className="min-w-0">
                                <div className="flex items-center gap-1.5">
                                  <p className="truncate text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                                    {member.name}
                                  </p>
                                  <RoleBadge role={member.role} compact />
                                </div>
                                <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {member.title}
                                </p>
                              </div>
                            </div>
                            <span className="shrink-0 rounded-full bg-[#F4F4F4] px-2 py-0.5 text-[11px] font-medium tabular-nums text-neutral-600 dark:bg-[#242422] dark:text-neutral-300">
                              {stat.activeCount} aktif
                            </span>
                          </button>
                        );
                      })}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={handleToggleSound}
                aria-pressed={soundEnabled}
                aria-label={soundEnabled ? 'Nonaktifkan efek suara UI' : 'Aktifkan efek suara UI'}
                title={soundEnabled ? 'Suara UI Aktif' : 'Suara UI Nonaktif'}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-200/90 bg-white text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#242422] cursor-pointer"
              >
                {soundEnabled ? (
                  <Volume2 className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <VolumeX className="h-4 w-4 text-neutral-400 dark:text-neutral-500" aria-hidden="true" />
                )}
              </button>

              <button
                type="button"
                data-theme-toggle
                onClick={(e) => {
                  playSfx('tick');
                  runThemeRippleTransition(e, toggleTheme);
                }}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-200/90 bg-white text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#242422] cursor-pointer"
                aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              >
                {theme === 'dark' ? (
                  <Sun className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon className="h-4 w-4" aria-hidden="true" />
                )}
              </button>

              {/* Tombol Hamburger Mobile di paling kanan */}
              <button
                ref={mobileMenuBtnRef}
                type="button"
                onClick={() => setMobileDrawerOpen((prev) => !prev)}
                aria-expanded={mobileDrawerOpen}
                aria-label={mobileDrawerOpen ? 'Tutup menu navigasi' : 'Buka menu navigasi'}
                title="Menu Navigasi"
                className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200/90 bg-white text-neutral-700 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] lg:hidden dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-200 dark:hover:bg-[#242422] cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-4 pt-5 pb-10 outline-none sm:px-6 lg:px-8 print:max-w-none print:p-0"
        >
          <div className="page-transition-stage">{children}</div>
        </main>
      </div>

      <CommandPalette
        open={commandPaletteOpen}
        onClose={() => setCommandPaletteOpen(false)}
        navItems={NAV_ITEMS}
        currentPage={currentPage}
        selectedProjectId={selectedProjectId}
        onNavigate={onNavigate}
        onPreloadPage={onPreloadPage}
        onSelectProject={onSelectProject}
        onOpenShortcuts={() => setShortcutsOpen(true)}
        onRequestReset={() => setResetConfirmOpen(true)}
        soundEnabled={soundEnabled}
        onToggleSound={handleToggleSound}
      />

      <ShortcutHelpModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Reset Data Demo?"
        message="Seluruh perubahan akan dikembalikan ke data contoh awal (3 proyek, 5 anggota tim, dan daftar tugas demo)."
        confirmLabel="Ya, Reset Data"
      />

      <ToastContainer />
    </div>
  );
}
