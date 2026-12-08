import { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  CornerDownLeft,
  Keyboard,
  Moon,
  RotateCcw,
  Search,
  Sun,
  Volume2,
  VolumeX,
  X,
} from 'lucide-react';
import { usePresence } from '../../hooks/usePresence.js';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { formatDateID, isOverdue } from '../../utils/format.js';
import { playSfx, toggleSoundEnabled } from '../../utils/soundFx.js';
import { runThemeRippleTransition } from '../../utils/viewTransitions.js';
import { Avatar, Kbd, OverdueBadge, ProjectDot, StatusBadge } from '../ui/Primitives.jsx';

const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

function scoreToken(token, haystack, primaryText) {
  if (!token) return 1;

  const primaryIdx = primaryText.indexOf(token);
  if (primaryIdx === 0) return 120;
  if (primaryIdx > 0) {
    const prevChar = primaryText[primaryIdx - 1];
    return prevChar === ' ' || prevChar === ':' || prevChar === '-' ? 96 : 78;
  }

  const hayIdx = haystack.indexOf(token);
  if (hayIdx !== -1) return 54;

  // Ordered subsequence fuzzy match against primary text + haystack
  let tIdx = 0;
  let streak = 0;
  let bonus = 0;
  for (let i = 0; i < haystack.length && tIdx < token.length; i += 1) {
    if (haystack[i] === token[tIdx]) {
      tIdx += 1;
      streak += 1;
      bonus += streak * 3;
    } else {
      streak = 0;
    }
  }

  if (tIdx === token.length) {
    return Math.min(42, 14 + bonus);
  }

  return 0;
}

function scoreCommandItem(queryTokens, item) {
  if (queryTokens.length === 0) return 1;
  const primary = item.searchPrimary;
  const haystack = item.searchHaystack;

  let total = 0;
  for (const token of queryTokens) {
    const s = scoreToken(token, haystack, primary);
    if (s <= 0) return 0;
    total += s;
  }
  return total;
}

export function CommandPalette({
  open,
  onClose,
  navItems = [],
  currentPage,
  selectedProjectId = 'all',
  onNavigate,
  onPreloadPage,
  onSelectProject,
  onOpenShortcuts,
  onRequestReset,
  soundEnabled = true,
  onToggleSound,
}) {
  const {
    projects,
    tasks,
    members,
    activeUser,
    theme,
    toggleTheme,
    switchUser,
    openTaskDetail,
  } = useWorkspace();

  const { mounted, state } = usePresence(open, 150);
  const dialogTitleId = useId();
  const listboxId = useId();
  const panelRef = useRef(null);
  const inputRef = useRef(null);
  const optionRefs = useRef(new Map());
  const didExecuteRef = useRef(false);
  const onCloseRef = useRef(onClose);

  const [query, setQuery] = useState('');
  const [activeIndex, setActiveIndex] = useState(0);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    didExecuteRef.current = false;
    setQuery('');
    setActiveIndex(0);

    const prevFocus = document.activeElement;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const rafId = window.requestAnimationFrame(() => {
      inputRef.current?.focus();
    });

    const handleCaptureKeyDown = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (e.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
          (el) => !el.hasAttribute('hidden') && el.getClientRects().length > 0
        );
        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus();
          return;
        }
        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (!panel.contains(active) || active === first || active === panel) {
            e.preventDefault();
            last.focus();
          }
        } else if (!panel.contains(active) || active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    document.addEventListener('keydown', handleCaptureKeyDown, true);

    return () => {
      window.cancelAnimationFrame(rafId);
      document.removeEventListener('keydown', handleCaptureKeyDown, true);
      document.body.style.overflow = prevOverflow;

      if (
        !didExecuteRef.current &&
        prevFocus &&
        prevFocus.isConnected &&
        typeof prevFocus.focus === 'function'
      ) {
        prevFocus.focus();
      }
    };
  }, [open]);

  const projectNameById = useMemo(
    () => new Map(projects.map((p) => [p.id, p.name])),
    [projects]
  );

  const queryTokens = useMemo(
    () =>
      query
        .toLowerCase()
        .trim()
        .split(/\s+/)
        .filter(Boolean),
    [query]
  );

  const allSections = useMemo(() => {
    const pageItems = navItems.map((nav) => {
      const label = nav.label;
      const isCurrent = currentPage === nav.id;
      return {
        id: `nav:${nav.id}`,
        group: 'Navigasi Halaman',
        kind: 'nav',
        pageId: nav.id,
        label,
        Icon: nav.Icon,
        isCurrent,
        hint: isCurrent ? 'Halaman Aktif' : 'Buka',
        searchPrimary: label.toLowerCase(),
        searchHaystack: `${label} ${nav.shortLabel || ''} halaman navigasi buka`.toLowerCase(),
        onTrigger: () => {
          onNavigate?.(nav.id);
        },
      };
    });

    const isDark = theme === 'dark';
    const handleSoundFlip = () => {
      if (typeof onToggleSound === 'function') {
        onToggleSound();
      } else {
        toggleSoundEnabled();
      }
    };

    const actionItems = [
      {
        id: 'action:theme',
        group: 'Aksi Cepat',
        kind: 'action',
        label: isDark ? 'Ganti ke Tema Terang' : 'Ganti ke Tema Gelap',
        subtitle: isDark ? 'Mode gelap sedang aktif' : 'Mode terang sedang aktif',
        Icon: isDark ? Sun : Moon,
        hint: 'Tema',
        searchPrimary: 'ganti tema terang gelap',
        searchHaystack: 'ganti tema terang gelap mode tampilan dark light'.toLowerCase(),
        onTrigger: () => {
          runThemeRippleTransition(null, toggleTheme);
        },
      },
      {
        id: 'action:sound',
        group: 'Aksi Cepat',
        kind: 'action',
        label: soundEnabled ? 'Suara UI Aktif — Nonaktifkan' : 'Suara UI Nonaktif — Aktifkan',
        subtitle: 'Efek suara mikro taktil Web Audio',
        Icon: soundEnabled ? Volume2 : VolumeX,
        hint: soundEnabled ? 'Aktif' : 'Nonaktif',
        searchPrimary: 'suara ui aktif nonaktif',
        searchHaystack: 'suara ui aktif nonaktif audio efek bunyi mute sound'.toLowerCase(),
        onTrigger: () => {
          handleSoundFlip();
        },
      },
      {
        id: 'action:shortcuts',
        group: 'Aksi Cepat',
        kind: 'action',
        label: 'Tampilkan Pintasan Keyboard',
        subtitle: 'Daftar lengkap tombol cepat ruang kerja',
        Icon: Keyboard,
        kbd: '?',
        searchPrimary: 'tampilkan pintasan keyboard',
        searchHaystack: 'tampilkan pintasan keyboard bantuan shortcut tombol ?'.toLowerCase(),
        onTrigger: () => {
          onOpenShortcuts?.();
        },
      },
      {
        id: 'action:reset',
        group: 'Aksi Cepat',
        kind: 'action',
        label: 'Reset Data Demo',
        subtitle: 'Kembalikan proyek, anggota, dan tugas contoh awal',
        Icon: RotateCcw,
        hint: 'Konfirmasi',
        searchPrimary: 'reset data demo',
        searchHaystack: 'reset data demo ulang contoh awal'.toLowerCase(),
        onTrigger: () => {
          onRequestReset?.();
        },
      },
    ];

    const projectItems = projects.map((proj) => {
      const label = `Buka Tugas Proyek: ${proj.name}`;
      const isSelected = currentPage === 'tugas' && selectedProjectId === proj.id;
      return {
        id: `project:${proj.id}`,
        group: 'Proyek',
        kind: 'project',
        projectId: proj.id,
        pageId: 'tugas',
        label,
        projectName: proj.name,
        categoryTag: proj.categoryTag,
        isCurrent: isSelected,
        searchPrimary: `${proj.name} ${label}`.toLowerCase(),
        searchHaystack: `${label} ${proj.name} ${proj.categoryTag || ''} proyek tugas`.toLowerCase(),
        onTrigger: () => {
          if (typeof onSelectProject === 'function') {
            onSelectProject(proj.id);
          } else {
            onNavigate?.('tugas', { transitionType: 'drill-in', projectId: proj.id });
          }
        },
      };
    });

    const rankedTasks = [...tasks].sort((a, b) => {
      const aOver = isOverdue(a.dueDate, a.status) ? 0 : a.status === 'active' ? 1 : 2;
      const bOver = isOverdue(b.dueDate, b.status) ? 0 : b.status === 'active' ? 1 : 2;
      if (aOver !== bOver) return aOver - bOver;
      return String(a.dueDate || '9999').localeCompare(String(b.dueDate || '9999'));
    });

    const taskItems = rankedTasks.map((task) => {
      const projName = projectNameById.get(task.projectId) || 'Proyek';
      const overdue = isOverdue(task.dueDate, task.status);
      return {
        id: `task:${task.id}`,
        group: 'Tugas',
        kind: 'task',
        task,
        overdue,
        projectName: projName,
        dueLabel: formatDateID(task.dueDate),
        label: task.title,
        searchPrimary: task.title.toLowerCase(),
        searchHaystack: `${task.title} ${projName} ${task.status === 'done' ? 'selesai' : 'aktif'} ${overdue ? 'lewat tenggat' : ''} tugas`.toLowerCase(),
        onTrigger: () => {
          openTaskDetail(task.id);
        },
      };
    });

    const memberItems = members.map((member) => {
      const isActiveMember = member.id === activeUser?.id;
      return {
        id: `member:${member.id}`,
        group: 'Ganti Pengguna Aktif',
        kind: 'member',
        member,
        isCurrent: isActiveMember,
        label: member.name,
        subtitle: member.title,
        searchPrimary: member.name.toLowerCase(),
        searchHaystack: `${member.name} ${member.title || ''} ganti pengguna aktif anggota tim`.toLowerCase(),
        onTrigger: () => {
          if (!isActiveMember) {
            switchUser(member.id);
          }
        },
      };
    });

    return [
      { title: 'Navigasi Halaman', items: pageItems, emptyLimit: 7, queryLimit: 7 },
      { title: 'Aksi Cepat', items: actionItems, emptyLimit: 4, queryLimit: 4 },
      { title: 'Proyek', items: projectItems, emptyLimit: 6, queryLimit: 8 },
      { title: 'Tugas', items: taskItems, emptyLimit: 5, queryLimit: 8 },
      { title: 'Ganti Pengguna Aktif', items: memberItems, emptyLimit: 6, queryLimit: 6 },
    ];
  }, [
    navItems,
    currentPage,
    selectedProjectId,
    theme,
    soundEnabled,
    projects,
    tasks,
    members,
    activeUser,
    projectNameById,
    onNavigate,
    onSelectProject,
    onOpenShortcuts,
    onRequestReset,
    onToggleSound,
    toggleTheme,
    openTaskDetail,
    switchUser,
  ]);

  const { groupedResults, flatItems } = useMemo(() => {
    const isSearching = queryTokens.length > 0;
    const groups = [];
    const flat = [];

    for (const section of allSections) {
      let matched;
      if (!isSearching) {
        matched = section.items.slice(0, section.emptyLimit);
      } else {
        matched = section.items
          .map((item) => ({ item, score: scoreCommandItem(queryTokens, item) }))
          .filter((entry) => entry.score > 0)
          .sort((a, b) => b.score - a.score)
          .slice(0, section.queryLimit)
          .map((entry) => entry.item);
      }

      if (matched.length > 0) {
        const itemsWithIndex = matched.map((item) => {
          const flatIndex = flat.length;
          const enriched = { ...item, flatIndex };
          flat.push(enriched);
          return enriched;
        });
        groups.push({ title: section.title, items: itemsWithIndex });
      }
    }

    return { groupedResults: groups, flatItems: flat };
  }, [allSections, queryTokens]);

  const safeActiveIndex =
    flatItems.length === 0 ? -1 : Math.min(activeIndex, flatItems.length - 1);
  const activeItem = safeActiveIndex >= 0 ? flatItems[safeActiveIndex] : null;

  useEffect(() => {
    if (!open || !activeItem) return;
    if (activeItem.pageId) {
      onPreloadPage?.(activeItem.pageId);
    }
    const el = optionRefs.current.get(activeItem.id);
    if (el && typeof el.scrollIntoView === 'function') {
      el.scrollIntoView({ block: 'nearest' });
    }
  }, [open, activeItem, onPreloadPage]);

  const executeItem = useCallback(
    (item) => {
      if (!item) return;
      didExecuteRef.current = true;
      playSfx('pop');
      onClose();
      item.onTrigger?.();
    },
    [onClose]
  );

  const handleInputKeyDown = (e) => {
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      playSfx('tick');
      setActiveIndex((prev) => {
        const base = Math.min(prev, flatItems.length - 1);
        return (base + 1) % flatItems.length;
      });
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      if (flatItems.length === 0) return;
      playSfx('tick');
      setActiveIndex((prev) => {
        const base = Math.min(prev, flatItems.length - 1);
        return (base - 1 + flatItems.length) % flatItems.length;
      });
    } else if (e.key === 'Enter') {
      if (activeItem) {
        e.preventDefault();
        executeItem(activeItem);
      }
    }
  };

  if (!mounted) return null;

  const isOpenState = state === 'open';
  const activeDescendantId = activeItem ? `${listboxId}-${activeItem.id}` : undefined;

  const paletteNode = (
    <div
      className={`fixed inset-0 z-[60] flex items-start justify-center bg-black/50 px-3 pt-[8dvh] pb-4 backdrop-blur-[2px] transition-opacity duration-[150ms] ease-[var(--ease-out)] sm:px-4 sm:pt-[12dvh] print:hidden ${
        isOpenState ? 'opacity-100' : 'opacity-0'
      } ${!open ? 'pointer-events-none' : ''}`}
      onMouseDown={(e) => {
        if (open && e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={dialogTitleId}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`flex max-h-[82dvh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-neutral-200/90 bg-white text-[#1F1F1F] shadow-2xl outline-none transition-[transform,opacity] duration-[150ms] ease-[var(--ease-out)] dark:border-neutral-800 dark:bg-[#191918] dark:text-[#F4F4F0] ${
          isOpenState
            ? 'translate-y-0 scale-100 opacity-100'
            : 'translate-y-1.5 scale-[0.97] opacity-0'
        }`}
      >
        <h2 id={dialogTitleId} className="sr-only">
          Command Palette SELARAS
        </h2>

        {/* Input Pencarian Cepat */}
        <div className="flex items-center gap-2.5 border-b border-neutral-200/80 px-4 py-3 dark:border-neutral-800">
          <Search
            className="h-4 w-4 shrink-0 text-neutral-400 dark:text-neutral-500"
            aria-hidden="true"
          />
          <input
            ref={inputRef}
            type="text"
            role="combobox"
            aria-expanded="true"
            aria-autocomplete="list"
            aria-controls={listboxId}
            aria-activedescendant={activeDescendantId}
            aria-label="Cari halaman, aksi cepat, proyek, tugas, atau anggota tim"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setActiveIndex(0);
            }}
            onKeyDown={handleInputKeyDown}
            placeholder="Ketik halaman, proyek, tugas, anggota, atau perintah…"
            className="min-w-0 flex-1 bg-transparent text-sm text-[#1F1F1F] placeholder:text-neutral-400 focus:outline-none focus-visible:outline-none dark:text-[#F6F7ED] dark:placeholder:text-neutral-500"
          />
          {query && (
            <button
              type="button"
              onClick={() => {
                setQuery('');
                setActiveIndex(0);
                inputRef.current?.focus();
              }}
              aria-label="Bersihkan kata kunci"
              className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg text-neutral-400 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
            >
              <X className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          )}
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup Command Palette"
            className="inline-flex shrink-0 items-center rounded-md transition hover:opacity-80 cursor-pointer"
          >
            <Kbd>Esc</Kbd>
          </button>
        </div>

        {/* Daftar Hasil Terelompok */}
        <div
          id={listboxId}
          role="listbox"
          aria-label="Hasil perintah dan navigasi"
          className="flex-1 overflow-y-auto overscroll-contain p-2"
        >
          {groupedResults.length === 0 ? (
            <div className="flex flex-col items-center justify-center px-4 py-10 text-center">
              <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Tidak ditemukan hasil untuk &ldquo;{query.trim()}&rdquo;
              </p>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                Coba cari nama halaman, judul tugas, proyek, anggota tim, atau &ldquo;tema&rdquo;.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {groupedResults.map((group) => (
                <div key={group.title}>
                  <p className="editorial-eyebrow px-2.5 pt-1.5 pb-1 text-neutral-500 dark:text-neutral-400">
                    {group.title}
                  </p>
                  <div className="space-y-0.5">
                    {group.items.map((item) => {
                      const isSelected = item.flatIndex === safeActiveIndex;
                      const ItemIcon = item.Icon || null;

                      return (
                        <button
                          key={item.id}
                          ref={(el) => {
                            if (el) {
                              optionRefs.current.set(item.id, el);
                            } else {
                              optionRefs.current.delete(item.id);
                            }
                          }}
                          id={`${listboxId}-${item.id}`}
                          type="button"
                          role="option"
                          aria-selected={isSelected}
                          onMouseEnter={() => {
                            if (safeActiveIndex !== item.flatIndex) {
                              setActiveIndex(item.flatIndex);
                            }
                            if (item.pageId) {
                              onPreloadPage?.(item.pageId);
                            }
                          }}
                          onClick={() => executeItem(item)}
                          className={`flex w-full items-center justify-between gap-3 rounded-xl px-2.5 py-2 text-left transition-colors duration-100 cursor-pointer ${
                            isSelected
                              ? 'bg-[#F4F4F4] text-[#1F1F1F] dark:bg-[#252523] dark:text-[#F6F7ED]'
                              : 'text-neutral-700 hover:bg-[#F4F4F4]/70 dark:text-neutral-300 dark:hover:bg-[#20201E]'
                          }`}
                        >
                          {/* Kiri: Ikon / Dot / Avatar + Label */}
                          <div className="flex min-w-0 flex-1 items-center gap-2.5">
                            {item.kind === 'project' ? (
                              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-neutral-200/80 bg-white dark:border-neutral-700/80 dark:bg-[#191918]">
                                <ProjectDot projectId={item.projectId} className="h-2.5 w-2.5" />
                              </span>
                            ) : item.kind === 'member' ? (
                              <Avatar
                                name={item.member.name}
                                highlight={item.isCurrent}
                                size="sm"
                              />
                            ) : item.kind === 'task' ? (
                              <span className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border border-neutral-200/80 bg-white dark:border-neutral-700/80 dark:bg-[#191918]">
                                <ProjectDot
                                  projectId={item.task.projectId}
                                  className="h-2 w-2"
                                />
                              </span>
                            ) : (
                              <span
                                className={`inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
                                  isSelected
                                    ? 'border-neutral-300/90 bg-white text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F6F7ED]'
                                    : 'border-neutral-200/70 bg-[#FAF9F5] text-neutral-600 dark:border-neutral-800 dark:bg-[#151514] dark:text-neutral-400'
                                }`}
                              >
                                {ItemIcon && (
                                  <ItemIcon className="h-3.5 w-3.5" aria-hidden="true" />
                                )}
                              </span>
                            )}

                            <div className="min-w-0 flex-1">
                              <p className="truncate text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                                {item.label}
                              </p>
                              {item.kind === 'task' && (
                                <p className="mt-0.5 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {item.projectName} · Tenggat {item.dueLabel}
                                </p>
                              )}
                              {item.subtitle && (
                                <p className="mt-0.5 truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                                  {item.subtitle}
                                </p>
                              )}
                            </div>
                          </div>

                          {/* Kanan: Badge / Status / Kbd */}
                          <div className="flex shrink-0 items-center gap-1.5">
                            {item.kind === 'task' &&
                              (item.overdue ? (
                                <OverdueBadge />
                              ) : (
                                <StatusBadge status={item.task.status} />
                              ))}

                            {item.kind === 'project' && item.categoryTag && (
                              <span className="hidden rounded-full border border-neutral-200/80 bg-white px-2 py-0.5 text-[10.5px] font-medium text-neutral-600 sm:inline-flex dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300">
                                {item.categoryTag}
                              </span>
                            )}

                            {item.isCurrent && (
                              <span className="rounded-full bg-[#F6F7ED] px-2 py-0.5 text-[10.5px] font-semibold text-[#1F1F1F] ring-1 ring-[#1F1F1F]/12 dark:bg-[#F6F7ED]/12 dark:text-[#F6F7ED] dark:ring-[#F6F7ED]/20">
                                Aktif
                              </span>
                            )}

                            {item.kbd && <Kbd>{item.kbd}</Kbd>}

                            {!item.kbd && !item.isCurrent && item.hint && (
                              <span className="hidden text-[11px] font-medium text-neutral-400 sm:inline dark:text-neutral-500">
                                {item.hint}
                              </span>
                            )}

                            {isSelected && (
                              <CornerDownLeft
                                className="h-3.5 w-3.5 text-neutral-400 dark:text-neutral-500"
                                aria-hidden="true"
                              />
                            )}
                          </div>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Footer Petunjuk Keyboard */}
        <div className="flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/80 bg-[#FAF9F5]/80 px-4 py-2 text-[11px] text-neutral-500 dark:border-neutral-800 dark:bg-[#141413] dark:text-neutral-400">
          <div className="flex items-center gap-3">
            <span className="inline-flex items-center gap-1">
              <Kbd>↑</Kbd>
              <Kbd>↓</Kbd>
              <span>Navigasi</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd>↵</Kbd>
              <span>Pilih</span>
            </span>
            <span className="inline-flex items-center gap-1">
              <Kbd>Esc</Kbd>
              <span>Tutup</span>
            </span>
          </div>
          <span className="hidden font-mono text-[10.5px] text-neutral-400 sm:inline dark:text-neutral-500">
            SELARAS Command
          </span>
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(paletteNode, document.body) : paletteNode;
}
