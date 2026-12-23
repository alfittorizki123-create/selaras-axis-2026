import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  BookOpen,
  CalendarDays,
  ChevronDown,
  ChevronLeft,
  FolderKanban,
  Keyboard,
  LayoutDashboard,
  ListTodo,
  Menu,
  Moon,
  RotateCcw,
  Search,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { isOverdue } from '../../utils/format.js';
import { playSfx } from '../../utils/soundFx.js';
import { getMemberTaskStats } from '../../utils/summary.js';
import { runThemeRippleTransition } from '../../utils/viewTransitions.js';
import { lockBodyScroll, unlockBodyScroll } from '../../utils/scrollLock.js';
import { Avatar, Kbd, RoleBadge, SelarasLogoMark } from '../ui/Primitives.jsx';
import { ConfirmDialog } from '../ui/Modal.jsx';
import { ToastContainer } from '../ui/ToastContainer.jsx';
import { CommandPalette } from './CommandPalette.jsx';
import { NotificationMenu } from './NotificationMenu.jsx';
import { ShortcutHelpModal } from './ShortcutHelpModal.jsx';
import { TaskFormModal } from '../tasks/TaskFormModal.jsx';

function isEditableTarget(target) {
  if (!target || !(target instanceof Element)) return false;
  const tag = target.tagName;
  if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') return true;
  return target.isContentEditable || Boolean(target.closest('[contenteditable="true"]'));
}

const SIDEBAR_STORAGE_KEY = 'selaras_v2_sidebar_open';

export function readInitialSidebarOpen(storage) {
  try {
    const store = storage || (typeof window !== 'undefined' ? window.localStorage : null);
    const saved = store?.getItem(SIDEBAR_STORAGE_KEY);
    if (saved === 'false') return false;
    if (saved === 'true') return true;
    return true;
  } catch {
    return true;
  }
}

export const NAV_ITEMS = [
  { id: 'ringkasan', label: 'Ringkasan', shortLabel: 'Ringkasan', group: 'utama', Icon: LayoutDashboard },
  { id: 'proyek', label: 'Proyek', shortLabel: 'Proyek', group: 'utama', Icon: FolderKanban },
  { id: 'tugas', label: 'Tugas', shortLabel: 'Tugas', group: 'utama', Icon: ListTodo },
  { id: 'kalender', label: 'Kalender', shortLabel: 'Kalender', group: 'utama', Icon: CalendarDays },
  { id: 'tim', label: 'Anggota Tim', shortLabel: 'Tim', group: 'kolaborasi', Icon: Users },
  { id: 'aktivitas', label: 'Aktivitas & Laporan', shortLabel: 'Laporan', group: 'kolaborasi', Icon: Activity },
  { id: 'panduan', label: 'Panduan', shortLabel: 'Panduan', group: 'bantuan', Icon: BookOpen },
];

const NAV_GROUPS = [
  { id: 'utama', label: 'Ruang Kerja' },
  { id: 'kolaborasi', label: 'Tim & Laporan' },
  { id: 'bantuan', label: 'Bantuan' },
];

export function AppShell({
  currentPage,
  selectedProjectId = 'all',
  breadcrumbExtra = null,
  onBreadcrumbParentClick = null,
  onNavigate,
  onPreloadPage,
  onSelectProject,
  children,
}) {
  const {
    projects,
    members,
    tasks,
    activeUser,
    isLead,
    migrationFailed,
    theme,
    requestSwitchUser,
    toggleTheme,
    resetDemoData,
    notify,
  } = useWorkspace();

  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(readInitialSidebarOpen);

  const toggleDesktopSidebar = useCallback(() => {
    playSfx('tick');
    setDesktopSidebarOpen((prev) => {
      const next = !prev;
      try {
        window.localStorage.setItem(SIDEBAR_STORAGE_KEY, String(next));
      } catch {
        // Abaikan jika penyimpanan lokal tidak tersedia
      }
      return next;
    });
  }, []);
  const [mobileDrawerOpen, setMobileDrawerOpen] = useState(false);
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const [resetConfirmOpen, setResetConfirmOpen] = useState(false);
  const [commandPaletteOpen, setCommandPaletteOpen] = useState(false);
  const [shortcutsOpen, setShortcutsOpen] = useState(false);
  const [quickCreateTaskOpen, setQuickCreateTaskOpen] = useState(false);
  const userMenuRef = useRef(null);
  const userMenuTriggerRef = useRef(null);
  const userMenuListRef = useRef(null);
  const mobileMenuBtnRef = useRef(null);
  const mobileCloseBtnRef = useRef(null);

  useEffect(() => {
    setQuickCreateTaskOpen(false);
    if (!isLead) {
      setResetConfirmOpen(false);
    }
  }, [activeUser?.id, isLead]);

  useEffect(() => {
    const handleOpenSwitcher = () => {
      setCommandPaletteOpen(false);
      setShortcutsOpen(false);
      setMobileDrawerOpen(false);
      setUserMenuOpen(true);
      playSfx('tick');
    };
    window.addEventListener('selaras:open-user-switcher', handleOpenSwitcher);
    return () => window.removeEventListener('selaras:open-user-switcher', handleOpenSwitcher);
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

      if ((e.metaKey || e.ctrlKey) && !e.altKey && e.key.toLowerCase() === 'b') {
        e.preventDefault();
        toggleDesktopSidebar();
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
        return;
      }

      if (e.key.toLowerCase() === 'c' && !e.metaKey && !e.ctrlKey && !e.altKey) {
        if (isEditableTarget(e.target) || document.querySelector('[role="dialog"]')) return;
        e.preventDefault();
        if (!isLead) {
          notify('Hanya Lead yang dapat membuat tugas baru.', 'warning');
          return;
        }
        if (projects.length === 0) {
          notify('Buat proyek terlebih dahulu sebelum menambahkan tugas.', 'warning');
          return;
        }
        setCommandPaletteOpen(false);
        setShortcutsOpen(false);
        setUserMenuOpen(false);
        setMobileDrawerOpen(false);
        setQuickCreateTaskOpen(true);
        playSfx('tick');
      }
    };

    document.addEventListener('keydown', handleGlobalKeyDown);
    return () => document.removeEventListener('keydown', handleGlobalKeyDown);
  }, [toggleDesktopSidebar, isLead, projects.length, notify]);

  useEffect(() => {
    if (!mobileDrawerOpen) return undefined;
    const desktopMq =
      typeof window !== 'undefined' && typeof window.matchMedia === 'function'
        ? window.matchMedia('(min-width: 1024px)')
        : null;
    if (desktopMq?.matches) {
      setMobileDrawerOpen(false);
      return undefined;
    }

    lockBodyScroll();
    mobileCloseBtnRef.current?.focus();

    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setMobileDrawerOpen(false);
        mobileMenuBtnRef.current?.focus();
      }
    };
    const handleBreakpointChange = (e) => {
      if (e.matches) {
        setMobileDrawerOpen(false);
      }
    };

    document.addEventListener('keydown', handleEsc, true);
    if (desktopMq) {
      if (typeof desktopMq.addEventListener === 'function') {
        desktopMq.addEventListener('change', handleBreakpointChange);
      } else if (typeof desktopMq.addListener === 'function') {
        desktopMq.addListener(handleBreakpointChange);
      }
    }

    return () => {
      document.removeEventListener('keydown', handleEsc, true);
      if (desktopMq) {
        if (typeof desktopMq.removeEventListener === 'function') {
          desktopMq.removeEventListener('change', handleBreakpointChange);
        } else if (typeof desktopMq.removeListener === 'function') {
          desktopMq.removeListener(handleBreakpointChange);
        }
      }
      unlockBodyScroll();
    };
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
        e.preventDefault();
        e.stopPropagation();
        setUserMenuOpen(false);
        userMenuTriggerRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleClickOutside);
    document.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleClickOutside);
      document.removeEventListener('keydown', handleEsc, true);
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

  const workspaceProgress = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const active = total - done;
    const percent = total > 0 ? Math.round((done / total) * 100) : 0;
    return { total, done, active, percent };
  }, [tasks]);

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

      {/* Sidebar (Desktop collapsible editorial icon-rail <-> full & Mobile slide-over) */}
      <aside
        aria-label="Navigasi utama"
        data-overlay-open={mobileDrawerOpen ? 'true' : undefined}
        className={`fixed inset-y-0 left-0 z-40 flex w-[min(86vw,264px)] flex-col border-r border-neutral-200/80 bg-white/95 pb-[env(safe-area-inset-bottom)] backdrop-blur-xl transition-[transform,width,visibility] duration-250 ease-[var(--ease-out)] dark:border-neutral-800/90 dark:bg-[#161614]/95 lg:visible lg:pointer-events-auto lg:translate-x-0 lg:pb-0 lg:shadow-none print:hidden ${
          mobileDrawerOpen
            ? 'visible pointer-events-auto translate-x-0 shadow-2xl'
            : 'invisible pointer-events-none -translate-x-full'
        } ${desktopSidebarOpen ? 'lg:w-[264px]' : 'lg:w-[78px]'}`}
      >
        {/* Floating Edge Minimize / Expand Handle (Desktop) */}
        <button
          type="button"
          onClick={toggleDesktopSidebar}
          aria-expanded={desktopSidebarOpen}
          aria-label={desktopSidebarOpen ? 'Minimize sidebar (⌘B)' : 'Perluas sidebar (⌘B)'}
          title={desktopSidebarOpen ? 'Minimize Sidebar (⌘B)' : 'Perluas Sidebar (⌘B)'}
          className="hidden lg:inline-flex absolute top-[18px] -right-3.5 z-50 h-7 w-7 items-center justify-center rounded-full border border-neutral-200/90 bg-white text-neutral-600 shadow-sm transition-[transform,background-color,color,border-color,box-shadow] duration-150 hover:scale-105 hover:border-neutral-300 hover:bg-[#F6F7ED] hover:text-[#1F1F1F] hover:shadow-md active:scale-95 dark:border-neutral-700 dark:bg-[#1E1E1B] dark:text-neutral-300 dark:hover:border-neutral-600 dark:hover:bg-[#262622] dark:hover:text-[#F6F7ED] cursor-pointer"
        >
          <ChevronLeft
            className={`h-3.5 w-3.5 transition-transform duration-200 ease-[var(--ease-out)] ${
              desktopSidebarOpen ? 'rotate-0' : 'rotate-180'
            }`}
            aria-hidden="true"
          />
        </button>

        {/* Brand Header */}
        <div
          className={`flex h-16 shrink-0 items-center border-b border-neutral-200/75 dark:border-neutral-800/80 ${
            desktopSidebarOpen
              ? 'justify-between gap-2 px-4'
              : 'justify-between gap-2 px-4 lg:justify-center lg:px-0'
          }`}
        >
          <button
            type="button"
            onClick={() => {
              if (mobileDrawerOpen) {
                onNavigate('ringkasan');
                setMobileDrawerOpen(false);
              } else if (!desktopSidebarOpen) {
                toggleDesktopSidebar();
              } else {
                onNavigate('ringkasan');
              }
            }}
            title={!desktopSidebarOpen ? 'Perluas Sidebar SELARAS' : 'Kembali ke Ringkasan'}
            className={`group flex min-h-10 min-w-0 items-center gap-3 rounded-xl text-left transition cursor-pointer ${
              desktopSidebarOpen ? 'pr-2' : 'pr-2 lg:justify-center lg:pr-0'
            }`}
          >
            <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-neutral-200/90 bg-[#F6F7ED] p-1.5 shadow-xs transition-transform duration-150 group-hover:scale-[1.03] dark:border-neutral-700/90 dark:bg-[#22221E]">
              <SelarasLogoMark className="h-full w-full" />
              <span
                aria-hidden="true"
                className="absolute -right-0.5 -bottom-0.5 h-2.5 w-2.5 rounded-full border-2 border-white bg-emerald-500 dark:border-[#161614]"
              />
            </div>
            <div className={`min-w-0 ${desktopSidebarOpen ? '' : 'lg:hidden'}`}>
              <p className="text-[15px] font-bold tracking-[0.06em] text-[#1F1F1F] dark:text-[#F6F7ED]">
                SELARAS
              </p>
              <p className="truncate text-[10.5px] font-medium text-neutral-500 dark:text-neutral-400">
                Manajemen Organisasi &amp; Tugas
              </p>
            </div>
          </button>

          <button
            ref={mobileCloseBtnRef}
            type="button"
            onClick={() => {
              setMobileDrawerOpen(false);
              mobileMenuBtnRef.current?.focus();
            }}
            aria-label="Tutup menu navigasi"
            className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] lg:hidden dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        {/* Editorial Grouped Navigation */}
        <nav
          className={`flex-1 space-y-4 px-3 py-4 ${
            desktopSidebarOpen ? 'overflow-y-auto' : 'overflow-y-auto lg:overflow-visible'
          }`}
        >
          {NAV_GROUPS.map((group, groupIdx) => {
            const groupItems = NAV_ITEMS.filter((item) => item.group === group.id);
            return (
              <div key={group.id} className="space-y-1">
                <p
                  className={`px-3 pb-1 font-mono text-[10px] font-medium uppercase tracking-[0.14em] text-neutral-500 dark:text-neutral-400 ${
                    desktopSidebarOpen ? '' : 'lg:hidden'
                  }`}
                >
                  {group.label}
                </p>
                {!desktopSidebarOpen && groupIdx > 0 && (
                  <div
                    aria-hidden="true"
                    className="mx-auto my-2 hidden h-px w-7 bg-neutral-200/90 lg:block dark:bg-neutral-800"
                  />
                )}

                {groupItems.map(({ id, label, Icon }) => {
                  const active = currentPage === id;
                  const navAriaLabel =
                    id === 'tugas' && overdueCount > 0
                      ? `${label} (${overdueCount} tugas lewat tenggat)`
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
                      className={`group relative flex min-h-10 w-full items-center rounded-xl py-2 text-[13.5px] transition-[background-color,color,transform] duration-150 active:scale-[0.99] cursor-pointer ${
                        desktopSidebarOpen
                          ? 'justify-between gap-2 px-3'
                          : 'justify-between gap-2 px-3 lg:mx-auto lg:h-11 lg:w-11 lg:justify-center lg:px-0'
                      } ${
                        active
                          ? 'font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]'
                          : 'font-medium text-neutral-600 hover:bg-[#F4F4F4]/80 hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:bg-[#20201E] dark:hover:text-[#F4F4F0]'
                      }`}
                    >
                      {active && (
                        <span
                          aria-hidden="true"
                          className="sidebar-active-rail pointer-events-none absolute inset-0 rounded-xl bg-[#F6F7ED] shadow-[inset_0_0_0_1px_rgba(31,31,31,0.08)] dark:bg-[#22221E] dark:shadow-[inset_0_0_0_1px_rgba(246,247,237,0.1)]"
                        >
                          <span className="hidden lg:block absolute left-0 top-2 bottom-2 w-[3px] rounded-full bg-[#1F1F1F] dark:bg-[#F6F7ED]" />
                        </span>
                      )}
                      <span className="relative z-10 flex items-center gap-3">
                        <Icon
                          className={`h-[18px] w-[18px] shrink-0 transition-transform duration-150 group-hover:scale-105 ${
                            active
                              ? 'text-[#1F1F1F] dark:text-[#F6F7ED]'
                              : 'text-neutral-500 group-hover:text-[#1F1F1F] dark:text-neutral-400 dark:group-hover:text-[#F6F7ED]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className={desktopSidebarOpen ? 'truncate' : 'truncate lg:hidden'}>
                          {label}
                        </span>
                      </span>

                      {id === 'tugas' && overdueCount > 0 && (
                        <>
                          <span
                            title={`${overdueCount} tugas aktif melewati tenggat di ruang kerja`}
                            aria-hidden="true"
                            className={`relative z-10 shrink-0 rounded-full bg-[#FFF1F2] px-2 py-0.5 font-mono text-[10px] font-semibold tabular-nums text-[#BE123C] dark:bg-rose-950/70 dark:text-rose-300 ${
                              desktopSidebarOpen ? '' : 'lg:hidden'
                            }`}
                          >
                            {overdueCount} terlambat
                          </span>
                          {!desktopSidebarOpen && (
                            <span
                              title={`${overdueCount} tugas lewat tenggat`}
                              aria-hidden="true"
                              className="absolute top-2 right-2 z-10 hidden h-2 w-2 rounded-full bg-[#BE123C] ring-2 ring-white lg:block dark:bg-rose-400 dark:ring-[#161614]"
                            />
                          )}
                        </>
                      )}

                      {/* Floating Tooltip Pill when Minimized on Desktop */}
                      {!desktopSidebarOpen && (
                        <span
                          aria-hidden="true"
                          className="pointer-events-none invisible absolute left-[calc(100%+12px)] z-50 hidden -translate-x-1 items-center gap-2 whitespace-nowrap rounded-lg border border-neutral-800 bg-[#1F1F1F] px-2.5 py-1.5 text-xs font-medium text-[#F6F7ED] opacity-0 shadow-lg transition-[opacity,transform] duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 group-focus-visible:visible group-focus-visible:translate-x-0 group-focus-visible:opacity-100 lg:inline-flex dark:border-neutral-700 dark:bg-[#F6F7ED] dark:text-[#1F1F1F]"
                        >
                          <span>{label}</span>
                          {id === 'tugas' && overdueCount > 0 && (
                            <span className="rounded-full bg-rose-500/20 px-1.5 py-0.5 font-mono text-[10px] font-semibold text-rose-300 dark:bg-rose-600/15 dark:text-rose-700">
                              {overdueCount} lewat tenggat
                            </span>
                          )}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            );
          })}
        </nav>

        {/* Live Editorial Workspace Progress Card (Expanded <-> Mini Circular Ring) */}
        <div className="px-3 pb-2">
          <button
            type="button"
            onClick={() => {
              onNavigate('ringkasan');
              setMobileDrawerOpen(false);
            }}
            className={`w-full rounded-2xl border border-neutral-200/80 bg-[#F6F7ED]/90 p-3 text-left transition hover:border-neutral-300 dark:border-neutral-800 dark:bg-[#22221E]/90 dark:hover:border-neutral-700 cursor-pointer ${
              desktopSidebarOpen ? 'block' : 'block lg:hidden'
            }`}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="inline-flex items-center gap-1.5 font-mono text-[10px] font-medium uppercase tracking-[0.12em] text-neutral-600 dark:text-neutral-300">
                <Sparkles className="h-3 w-3 text-[#1F1F1F] dark:text-[#F6F7ED]" aria-hidden="true" />
                <span>Progres Tim</span>
              </span>
              <span className="font-mono text-xs font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {workspaceProgress.percent}%
              </span>
            </div>
            <div className="mt-2 h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/90 dark:bg-neutral-800">
              <div
                className="h-full origin-left rounded-full bg-[#1F1F1F] transition-transform duration-500 ease-[var(--ease-out)] dark:bg-[#F6F7ED]"
                style={{ transform: `scaleX(${workspaceProgress.percent / 100})` }}
              />
            </div>
            <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400">
              <span className="font-mono tabular-nums">
                {projects.length} proyek · {workspaceProgress.active} aktif
              </span>
              <RoleBadge role={activeUser?.role} size="xs" />
            </div>
          </button>

          {!desktopSidebarOpen && (
            <button
              type="button"
              onClick={() => onNavigate('ringkasan')}
              aria-label={`Progres tim ${workspaceProgress.percent}%`}
              className="group relative mx-auto hidden h-11 w-11 items-center justify-center rounded-xl border border-neutral-200/80 bg-[#F6F7ED]/90 transition hover:border-neutral-300 lg:flex dark:border-neutral-800 dark:bg-[#22221E]/90 dark:hover:border-neutral-700 cursor-pointer"
            >
              <svg className="h-8 w-8 -rotate-90" viewBox="0 0 36 36" aria-hidden="true">
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  strokeWidth="3"
                  className="stroke-neutral-200 dark:stroke-neutral-800"
                />
                <circle
                  cx="18"
                  cy="18"
                  r="14"
                  fill="none"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeDasharray="88"
                  strokeDashoffset={88 - (88 * workspaceProgress.percent) / 100}
                  className="stroke-[#1F1F1F] transition-[stroke-dashoffset] duration-500 dark:stroke-[#F6F7ED]"
                />
              </svg>
              <span className="absolute font-mono text-[9px] font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {workspaceProgress.percent}
              </span>
              <span
                aria-hidden="true"
                className="pointer-events-none invisible absolute left-[calc(100%+12px)] z-50 -translate-x-1 whitespace-nowrap rounded-lg border border-neutral-800 bg-[#1F1F1F] px-2.5 py-1.5 font-mono text-[11px] text-[#F6F7ED] opacity-0 shadow-lg transition-[opacity,transform] duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 dark:border-neutral-700 dark:bg-[#F6F7ED] dark:text-[#1F1F1F]"
              >
                Progres {workspaceProgress.percent}% · {projects.length} proyek
              </span>
            </button>
          )}
        </div>

        {/* Footer Utility Controls */}
        <div className="space-y-1.5 border-t border-neutral-200/75 p-3 dark:border-neutral-800/80">
          <button
            type="button"
            onClick={() => {
              playSfx('tick');
              setMobileDrawerOpen(false);
              setShortcutsOpen(true);
            }}
            aria-label="Pintasan Keyboard (?)"
            className={`group relative flex min-h-10 lg:min-h-9 w-full items-center rounded-xl py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-300 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer ${
              desktopSidebarOpen ? 'justify-between gap-2 px-3' : 'justify-between gap-2 px-3 lg:mx-auto lg:w-11 lg:justify-center lg:px-0'
            }`}
          >
            <span className="inline-flex items-center gap-2">
              <Keyboard className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className={desktopSidebarOpen ? '' : 'lg:hidden'}>Pintasan</span>
            </span>
            <Kbd className={desktopSidebarOpen ? '' : 'hidden'}>?</Kbd>
            {!desktopSidebarOpen && (
              <span
                aria-hidden="true"
                className="pointer-events-none invisible absolute left-[calc(100%+12px)] z-50 hidden -translate-x-1 whitespace-nowrap rounded-lg border border-neutral-800 bg-[#1F1F1F] px-2.5 py-1.5 text-xs font-medium text-[#F6F7ED] opacity-0 shadow-lg transition-[opacity,transform] duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 lg:inline-flex dark:border-neutral-700 dark:bg-[#F6F7ED] dark:text-[#1F1F1F]"
              >
                Pintasan Keyboard (?)
              </span>
            )}
          </button>

          {isLead && (
            <button
              type="button"
              onClick={() => {
                setMobileDrawerOpen(false);
                setResetConfirmOpen(true);
              }}
              aria-label="Reset Data Demo"
              className={`group relative flex min-h-10 lg:min-h-9 w-full items-center justify-center gap-2 rounded-xl border border-neutral-200/90 bg-white py-1.5 text-xs font-medium text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer ${
                desktopSidebarOpen ? 'px-3' : 'px-3 lg:mx-auto lg:w-11 lg:px-0'
              }`}
            >
              <RotateCcw className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              <span className={desktopSidebarOpen ? '' : 'lg:hidden'}>Reset Data Demo</span>
              {!desktopSidebarOpen && (
                <span
                  aria-hidden="true"
                  className="pointer-events-none invisible absolute left-[calc(100%+12px)] z-50 hidden -translate-x-1 whitespace-nowrap rounded-lg border border-neutral-800 bg-[#1F1F1F] px-2.5 py-1.5 text-xs font-medium text-[#F6F7ED] opacity-0 shadow-lg transition-[opacity,transform] duration-150 group-hover:visible group-hover:translate-x-0 group-hover:opacity-100 lg:inline-flex dark:border-neutral-700 dark:bg-[#F6F7ED] dark:text-[#1F1F1F]"
                >
                  Reset Data Demo
                </span>
              )}
            </button>
          )}
        </div>
      </aside>

      {/* Area Kanan */}
      <div
        className={`flex min-h-screen flex-col transition-[padding] duration-250 ease-[var(--ease-out)] print:pl-0 ${
          desktopSidebarOpen ? 'lg:pl-[264px]' : 'lg:pl-[78px]'
        }`}
      >
        <header className="topbar-scroll-elevate sticky top-0 z-20 border-b border-neutral-200/80 bg-white/85 pt-[env(safe-area-inset-top)] backdrop-blur-md dark:border-neutral-800 dark:bg-[#191918]/85 print:hidden">
          <div className="mx-auto flex h-14 max-w-[1440px] items-center justify-between gap-1 px-2 sm:h-16 sm:gap-2 sm:px-6 lg:px-8">
            <div className="flex min-w-0 flex-1 items-center gap-1.5 sm:gap-2.5">
              <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-neutral-200/80 bg-[#F6F7ED] p-1.5 max-[360px]:hidden lg:hidden dark:border-neutral-700 dark:bg-[#22221E]">
                <SelarasLogoMark className="h-full w-full" />
              </div>

              <div className="min-w-0">
                <p className="hidden items-center text-xs font-medium text-neutral-500 lg:flex dark:text-neutral-400">
                  <span>Workspace</span>
                  <span className="mx-1.5 text-neutral-300 dark:text-neutral-600" aria-hidden="true">
                    /
                  </span>
                  {breadcrumbExtra ? (
                    <>
                      <button
                        type="button"
                        onClick={() => onBreadcrumbParentClick?.()}
                        className="shrink-0 font-medium text-neutral-600 transition hover:text-[#1F1F1F] hover:underline dark:text-neutral-300 dark:hover:text-[#F6F7ED] cursor-pointer"
                      >
                        {activeNav.label}
                      </button>
                      <span className="mx-1.5 text-neutral-300 dark:text-neutral-600" aria-hidden="true">
                        /
                      </span>
                      <span className="max-w-[280px] truncate font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                        {breadcrumbExtra}
                      </span>
                    </>
                  ) : (
                    <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">{activeNav.label}</span>
                  )}
                </p>
                <p className="truncate text-sm font-semibold text-[#1F1F1F] sm:text-base lg:hidden dark:text-[#F6F7ED]">
                  <span className="sm:hidden">{activeNav.shortLabel}</span>
                  <span className="hidden sm:inline">{activeNav.label}</span>
                </p>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-1 sm:gap-2">
              <button
                type="button"
                onClick={() => {
                  playSfx('tick');
                  setCommandPaletteOpen(true);
                }}
                aria-label="Cari cepat (Command Palette ⌘K)"
                title="Cari cepat (⌘K / Ctrl+K)"
                className="inline-flex min-h-10 min-w-10 items-center justify-center gap-2 rounded-xl border border-neutral-200/90 bg-white/90 px-2 text-xs font-medium text-neutral-500 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] sm:min-w-0 sm:px-3 dark:border-neutral-800 dark:bg-[#191918]/90 dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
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
                  className="inline-flex min-h-10 items-center gap-1 rounded-xl border border-neutral-200/90 bg-white px-1.5 py-1.5 text-left text-xs font-medium text-[#1F1F1F] transition hover:bg-[#F4F4F4] sm:gap-2 sm:px-2.5 dark:border-neutral-800 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422] cursor-pointer"
                >
                  <Avatar name={activeUser?.name} highlight size="sm" />
                  <span className="hidden max-w-[140px] truncate sm:block">
                    {activeUser?.name}
                  </span>
                  <span className="hidden md:inline-flex">
                    <RoleBadge role={activeUser?.role} compact />
                  </span>
                  <ChevronDown
                    className={`h-4 w-4 text-neutral-600 transition-transform duration-150 max-[360px]:hidden dark:text-neutral-400 ${
                      userMenuOpen ? 'rotate-180' : ''
                    }`}
                    aria-hidden="true"
                  />
                </button>

                {userMenuOpen && (
                  <div
                    ref={userMenuListRef}
                    role="listbox"
                    data-overlay-open="true"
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
                              requestSwitchUser(member.id);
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
                    <p className="mt-2 border-t border-neutral-200/80 px-2.5 pt-2 text-[10.5px] leading-snug text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
                      Mode simulasi lokal: ganti akun untuk mencoba peran Lead &amp; Anggota. Data tersimpan lokal di browser ini tanpa sinkronisasi antarperangkat.
                    </p>
                  </div>
                )}
              </div>

              <button
                type="button"
                data-theme-toggle
                onClick={(e) => {
                  runThemeRippleTransition(e, toggleTheme);
                }}
                className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl border border-neutral-200/90 bg-white text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
                aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
                title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              >
                {theme === 'dark' ? (
                  <Sun key="sun" className="animate-theme-icon h-4 w-4" aria-hidden="true" />
                ) : (
                  <Moon key="moon" className="animate-theme-icon h-4 w-4" aria-hidden="true" />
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
                className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl border border-neutral-200/90 bg-white text-neutral-700 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] lg:hidden dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-200 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
              >
                <Menu className="h-5 w-5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </header>

        <main
          id="main-content"
          tabIndex={-1}
          className="mx-auto w-full max-w-[1440px] flex-1 px-3 pt-3 pb-[max(2rem,env(safe-area-inset-bottom))] outline-none sm:px-6 sm:pt-5 sm:pb-10 lg:px-8 print:max-w-none print:p-0"
        >
          {migrationFailed && (
            <div
              role="alert"
              className="mb-4 flex items-start gap-2.5 rounded-2xl border border-amber-300/90 bg-amber-50/90 px-4 py-3 text-xs leading-relaxed text-amber-950 dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertTriangle
                className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                aria-hidden="true"
              />
              <div>
                <p className="font-semibold">
                  Data lokal sebelumnya belum berhasil dimuat.
                </p>
                <p className="mt-0.5 text-amber-900/90 dark:text-amber-200/90">
                  Penyimpanan perubahan dibatasi sementara untuk melindungi data asli Anda agar tidak tertimpa.
                </p>
              </div>
            </div>
          )}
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
      />

      <ShortcutHelpModal
        open={shortcutsOpen}
        onClose={() => setShortcutsOpen(false)}
      />

      <TaskFormModal
        open={quickCreateTaskOpen}
        onClose={() => setQuickCreateTaskOpen(false)}
        defaultProjectId={selectedProjectId !== 'all' ? selectedProjectId : null}
      />

      <ConfirmDialog
        open={resetConfirmOpen}
        onClose={() => setResetConfirmOpen(false)}
        onConfirm={resetDemoData}
        title="Reset Data Demo?"
        message="Seluruh proyek, tugas, komentar, lampiran file lokal di browser, dan linimasa akan dihapus permanen lalu dikembalikan ke data contoh awal (khusus Lead)."
        confirmLabel="Ya, Reset Data"
        holdToConfirm
      />

      <ToastContainer />
    </div>
  );
}
