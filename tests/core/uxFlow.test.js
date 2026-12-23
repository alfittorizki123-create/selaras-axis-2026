import fs from 'node:fs';
import path from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { NAV_ITEMS, readInitialSidebarOpen } from '../../src/components/layout/AppShell.jsx';
import { parseRouteFromHash } from '../../src/App.jsx';
import {
  getDefaultTaskScope,
  getTaskCardActionTone,
  pickDefaultMobileKanbanColumn,
  resolveMobileFilterDecision,
} from '../../src/pages/TugasPage.jsx';
import { resolveMobileToastPlacement } from '../../src/components/ui/ToastContainer.jsx';
import { resolveSwipeGestureAction } from '../../src/components/ui/SwipeableTaskCard.jsx';
import { lockBodyScroll, unlockBodyScroll } from '../../src/utils/scrollLock.js';
import {
  isExpectedViewTransitionAbort,
  runPageTransition,
  runThemeRippleTransition,
} from '../../src/utils/viewTransitions.js';
import { getUnmetDependencies, validateDependencies } from '../../src/utils/taskGuards.js';
import {
  composeHandoverReason,
  simulateReassignWorkload,
} from '../../src/components/tasks/ReassignTaskModal.jsx';
import { loadInitialStateResult, STORAGE_KEY } from '../../src/store/WorkspaceContext.jsx';
import { TASK_STATUS } from '../../src/utils/taskStatus.js';

describe('UX-FLOW-001..008 regression tests', () => {
  it('UX-FLOW-001: desktop sidebar defaults to open and preserves user preference', () => {
    const emptyStore = { getItem: () => null };
    const collapsedStore = { getItem: () => 'false' };
    const expandedStore = { getItem: () => 'true' };

    expect(readInitialSidebarOpen(emptyStore)).toBe(true);
    expect(readInitialSidebarOpen(collapsedStore)).toBe(false);
    expect(readInitialSidebarOpen(expandedStore)).toBe(true);
  });

  it('UX-FLOW-003: sidebar uses label "Tugas" and role default scope matches Lead vs Member', () => {
    const tugasNav = NAV_ITEMS.find((item) => item.id === 'tugas');
    expect(tugasNav?.label).toBe('Tugas');
    expect(getDefaultTaskScope(true)).toBe('all');
    expect(getDefaultTaskScope(false)).toBe('mine');
  });

  it('UX-FLOW-003: legacy #/tugas?view=process URLs redirect cleanly to Detail Proyek or Proyek', () => {
    const withProject = parseRouteFromHash('#/tugas?view=process&projectId=proj-alpha');
    expect(withProject).toEqual({
      page: 'proyek',
      projectDetailId: 'proj-alpha',
      projectTab: 'proses',
      legacyProcessRedirect: true,
    });

    const withoutProject = parseRouteFromHash('#/tugas?view=process');
    expect(withoutProject).toEqual({
      page: 'proyek',
      projectDetailId: null,
      projectTab: 'ringkasan',
      legacyProcessRedirect: true,
    });

    const normalTugas = parseRouteFromHash('#/tugas');
    expect(normalTugas).toEqual({
      page: 'tugas',
      projectDetailId: null,
      projectTab: 'ringkasan',
    });
  });

  it('UX-FLOW-008: unmet dependencies expose exact blocking task titles for drawer visibility', () => {
    const tasks = [
      { id: 't-1', projectId: 'p-1', title: 'Riset Kebutuhan', status: TASK_STATUS.IN_PROGRESS, dependencies: [] },
      { id: 't-2', projectId: 'p-1', title: 'Desain Wireframe', status: TASK_STATUS.TODO, dependencies: ['t-1'] },
    ];
    const unmet = getUnmetDependencies(tasks[1], tasks);
    expect(unmet.waiting).toBe(true);
    expect(unmet.blockingTaskIds).toEqual(['t-1']);
    expect(unmet.blockingTaskTitles).toEqual(['Riset Kebutuhan']);
  });

  it('MOB-004: pickDefaultMobileKanbanColumn memprioritaskan Sedang Dikerjakan lalu Belum Dimulai lalu Selesai, dan menghormati filter eksplisit', () => {
    const todoOnly = [{ id: '1', status: TASK_STATUS.TODO }];
    const doneOnly = [{ id: '2', status: TASK_STATUS.DONE }];
    const mixed = [
      { id: '1', status: TASK_STATUS.TODO },
      { id: '2', status: TASK_STATUS.IN_PROGRESS },
    ];
    expect(pickDefaultMobileKanbanColumn(mixed, 'all')).toBe(TASK_STATUS.IN_PROGRESS);
    expect(pickDefaultMobileKanbanColumn(todoOnly, 'all')).toBe(TASK_STATUS.TODO);
    expect(pickDefaultMobileKanbanColumn(doneOnly, 'all')).toBe(TASK_STATUS.DONE);
    expect(pickDefaultMobileKanbanColumn(mixed, TASK_STATUS.DONE)).toBe(TASK_STATUS.DONE);
  });
});

describe('Batch 3 bug fixes AUD-B3-01..04 regression tests', () => {
  const originalWindow = globalThis.window;
  const originalDocument = globalThis.document;

  afterEach(() => {
    globalThis.window = originalWindow;
    globalThis.document = originalDocument;
  });

  it('AUD-B3-01: scrollLock mendukung nested overlay dan memulihkan scrollY tepat saat overlay terakhir tutup', () => {
    const scrollTo = vi.fn();
    const bodyStyle = { overflow: '', position: '', top: '', left: '', right: '', width: '' };
    globalThis.window = { scrollY: 340, pageYOffset: 340, scrollTo };
    globalThis.document = { body: { style: bodyStyle } };

    // Overlay 1 (sidebar mobile) + Overlay 2 (dialog konfirmasi)
    lockBodyScroll();
    expect(bodyStyle.position).toBe('fixed');
    expect(bodyStyle.top).toBe('-340px');
    lockBodyScroll();

    // Sidebar tutup saat resize ke desktop -> dialog kedua masih mengunci scroll
    unlockBodyScroll();
    expect(bodyStyle.position).toBe('fixed');
    expect(scrollTo).not.toHaveBeenCalled();

    // Dialog kedua tutup -> scroll dilepas & posisi dipulihkan
    unlockBodyScroll();
    expect(bodyStyle.position).toBe('');
    expect(bodyStyle.overflow).toBe('');
    expect(scrollTo).toHaveBeenCalledWith({ top: 340, left: 0, behavior: 'instant' });

    // Unlock berlebih aman (tidak melempar / tidak negatif)
    unlockBodyScroll();
    expect(scrollTo).toHaveBeenCalledTimes(1);
  });

  it('AUD-B3-02: isExpectedViewTransitionAbort membedakan abort browser yang wajar vs error aplikasi', () => {
    expect(isExpectedViewTransitionAbort({ name: 'InvalidStateError', message: 'Viewport size changed' })).toBe(true);
    expect(isExpectedViewTransitionAbort({ name: 'AbortError', message: 'Transition was skipped' })).toBe(true);
    expect(isExpectedViewTransitionAbort({ name: 'TimeoutError', message: 'Timed out' })).toBe(true);
    expect(isExpectedViewTransitionAbort(new TypeError('Cannot read properties of undefined'))).toBe(false);
    expect(isExpectedViewTransitionAbort(new ReferenceError('foo is not defined'))).toBe(false);
    expect(isExpectedViewTransitionAbort(new Error('Real app error'))).toBe(false);
    expect(isExpectedViewTransitionAbort(null)).toBe(false);
  });

  it('AUD-B3-02: runPageTransition & runThemeRippleTransition meredam InvalidStateError resize tanpa menjalankan callback dua kali', async () => {
    const attrs = new Map();
    const classes = new Set();
    const root = {
      style: { setProperty: vi.fn() },
      setAttribute: (k, v) => attrs.set(k, v),
      getAttribute: (k) => attrs.get(k) ?? null,
      removeAttribute: (k) => attrs.delete(k),
      classList: {
        contains: (c) => classes.has(c),
        toggle: (c, force) => (force ? classes.add(c) : classes.delete(c)),
      },
    };
    const abortErr = Object.assign(
      new Error('Transition was aborted because of invalid state. Viewport size changed'),
      { name: 'InvalidStateError' }
    );
    const unhandled = [];
    const onUnhandled = (reason) => unhandled.push(reason);
    process.on('unhandledRejection', onUnhandled);

    try {
      globalThis.window = {
        innerWidth: 1280,
        matchMedia: () => ({ matches: false }),
      };
      globalThis.document = {
        documentElement: root,
        querySelector: () => null,
        startViewTransition: (arg) => {
          const fn = typeof arg === 'function' ? arg : arg.update;
          fn();
          return {
            updateCallbackDone: Promise.resolve(),
            ready: Promise.reject(abortErr),
            finished: Promise.reject(abortErr),
          };
        },
      };

      const pageUpdate = vi.fn();
      const pageRes = await runPageTransition({ update: pageUpdate, type: 'nav-down' });
      expect(pageRes.usedViewTransition).toBe(true);
      expect(pageUpdate).toHaveBeenCalledTimes(1);

      const themeToggle = vi.fn(() => classes.add('dark'));
      const themeRes = runThemeRippleTransition({ clientX: 100, clientY: 20 }, themeToggle);
      expect(themeRes.usedViewTransition).toBe(true);
      expect(themeToggle).toHaveBeenCalledTimes(1);

      await new Promise((r) => setTimeout(r, 20));
      expect(unhandled).toEqual([]);
      expect(attrs.has('data-vt-type')).toBe(false);
      expect(attrs.has('data-vt')).toBe(false);
    } finally {
      process.off('unhandledRejection', onUnhandled);
    }
  });

  it('AUD-B3-02: error aplikasi nyata di dalam callback tidak ditelan dan callback tidak dieksekusi dua kali', async () => {
    const attrs = new Map();
    const root = {
      setAttribute: (k, v) => attrs.set(k, v),
      getAttribute: (k) => attrs.get(k) ?? null,
      removeAttribute: (k) => attrs.delete(k),
    };
    globalThis.window = { matchMedia: () => ({ matches: false }) };
    globalThis.document = {
      documentElement: root,
      startViewTransition: (arg) => {
        const fn = typeof arg === 'function' ? arg : arg.update;
        fn();
        return { updateCallbackDone: Promise.resolve(), ready: Promise.resolve(), finished: Promise.resolve() };
      },
    };

    const failingUpdate = vi.fn(() => {
      throw new TypeError('Real application failure');
    });

    await expect(runPageTransition({ update: failingUpdate })).rejects.toThrow('Real application failure');
    expect(failingUpdate).toHaveBeenCalledTimes(1);
    expect(attrs.has('data-vt-type')).toBe(false);
  });

  it('AUD-B3-02: fallback browser tanpa object-syntax startViewTransition tetap menjalankan callback tepat sekali', async () => {
    const attrs = new Map();
    const root = {
      setAttribute: (k, v) => attrs.set(k, v),
      getAttribute: (k) => attrs.get(k) ?? null,
      removeAttribute: (k) => attrs.delete(k),
    };
    globalThis.window = { matchMedia: () => ({ matches: false }) };
    globalThis.document = {
      documentElement: root,
      startViewTransition: (arg) => {
        if (typeof arg !== 'function') throw new TypeError('Object options not supported');
        arg();
        return { updateCallbackDone: Promise.resolve(), ready: Promise.resolve(), finished: Promise.resolve() };
      },
    };

    const update = vi.fn();
    const res = await runPageTransition({ update });
    expect(res.usedViewTransition).toBe(true);
    expect(update).toHaveBeenCalledTimes(1);
  });

  it('AUD-B3-03: dismiss/resize membuang draft filter yang belum dikonfirmasi, apply menerapkannya, dan reset hanya mengosongkan filter modal', () => {
    const applied = {
      projectId: 'p-1',
      assignee: 'm-2',
      status: TASK_STATUS.IN_PROGRESS,
      due: 'overdue',
      onlyMine: false,
    };
    const draft = {
      projectId: 'p-2',
      assignee: 'm-3',
      status: TASK_STATUS.DONE,
      due: 'soon',
      onlyMine: false,
    };

    // Dismiss (termasuk auto-close saat resize >=768px) -> draft dibuang, applied utuh
    expect(resolveMobileFilterDecision(applied, draft, 'dismiss')).toEqual(applied);

    // Apply (klik Terapkan) -> draft diterapkan
    expect(resolveMobileFilterDecision(applied, draft, 'apply')).toEqual(draft);

    // Apply dengan onlyMine aktif -> assignee di-reset ke 'all'
    expect(
      resolveMobileFilterDecision(applied, { ...draft, onlyMine: true }, 'apply')
    ).toEqual({
      projectId: 'p-2',
      assignee: 'all',
      status: TASK_STATUS.DONE,
      due: 'soon',
      onlyMine: true,
    });

    // Reset -> hanya field filter yang dikosongkan
    expect(resolveMobileFilterDecision(applied, draft, 'reset')).toEqual({
      projectId: 'all',
      assignee: 'all',
      status: 'all',
      due: 'all',
      onlyMine: false,
    });
  });

  it('AUD-B3-04: touchcancel tidak pernah memicu aksi swipe sebelum maupun sesudah threshold', () => {
    // Sebelum & sesudah threshold pada touchcancel -> selalu null
    expect(
      resolveSwipeGestureAction({ eventType: 'touchcancel', locked: 'horizontal', finalX: 40, canManage: true })
    ).toBeNull();
    expect(
      resolveSwipeGestureAction({ eventType: 'touchcancel', locked: 'horizontal', finalX: 96, canManage: true })
    ).toBeNull();
    expect(
      resolveSwipeGestureAction({ eventType: 'touchcancel', locked: 'horizontal', finalX: -96, canManage: true })
    ).toBeNull();

    // touchend normal tetap memicu aksi sesuai threshold & izin
    expect(
      resolveSwipeGestureAction({ eventType: 'touchend', locked: 'horizontal', finalX: 80, canManage: true })
    ).toBe('toggle_status');
    expect(
      resolveSwipeGestureAction({ eventType: 'touchend', locked: 'horizontal', finalX: 80, canManage: false })
    ).toBeNull();
    expect(
      resolveSwipeGestureAction({ eventType: 'touchend', locked: 'horizontal', finalX: -80, canManage: false })
    ).toBe('open_detail');
    expect(
      resolveSwipeGestureAction({ eventType: 'touchend', locked: 'vertical', finalX: 96, canManage: true })
    ).toBeNull();
  });
});

describe('Batch 5 UI/UX polish & accessibility regression tests (AUD-B4-001..010)', () => {
  const readSrc = (rel) => fs.readFileSync(path.resolve(process.cwd(), rel), 'utf8');

  it('AUD-B4-001 & AUD-B4-008: TugasPage menghindari konflik hidden+inline-flex pada Button dan merapikan placeholder', () => {
    const src = readSrc('src/pages/TugasPage.jsx');
    expect(src).not.toMatch(/<Button[^>]*className="[^"]*\bhidden\b/);
    expect(src).toContain('placeholder="Tambah cepat tugas..."');
    expect(src).toContain('Default ditugaskan ke Anda.');
  });

  it('AUD-B4-006: CommandPalette memakai lockBodyScroll/unlockBodyScroll tanpa mutasi overflow manual', () => {
    const src = readSrc('src/components/layout/CommandPalette.jsx');
    expect(src).toContain('lockBodyScroll()');
    expect(src).toContain('unlockBodyScroll()');
    expect(src).not.toContain("document.body.style.overflow = 'hidden'");
  });

  it('AUD-B4-007 & AUD-B4-010: struktur heading h2 di Kalender/Laporan/Panduan dan tanpa tombol + Tambah ganda saat agenda kosong', () => {
    const calSrc = readSrc('src/components/tasks/TaskCalendarView.jsx');
    const lapSrc = readSrc('src/pages/AktivitasLaporanPage.jsx');
    const panSrc = readSrc('src/pages/PanduanPage.jsx');

    expect(calSrc).toContain('isLead && selectedTasks.length > 0');
    expect(calSrc).not.toContain('<h3 className="text-sm font-semibold text-[#1F1F1F]');
    expect(lapSrc).toMatch(/<h2[^>]*>\s*Ringkasan Progres Tim/);
    expect(panSrc).not.toContain('<h3 className="mt-0.5 text-base font-semibold');
  });

  it('AUD-B4-009: konsistensi Bahasa Indonesia pada Panduan dan Ringkasan tanpa copy kursor-only', () => {
    const panSrc = readSrc('src/pages/PanduanPage.jsx');
    const ringSrc = readSrc('src/pages/RingkasanPage.jsx');

    expect(panSrc).not.toContain('1-Click Smart Workload Rebalance');
    expect(panSrc).not.toContain('Switch User /');
    expect(panSrc).not.toContain('Quick-Add');
    expect(panSrc).toContain('Seimbangkan Beban Kerja');
    expect(ringSrc).not.toContain('Arahkan kursor pada kurva');
    expect(ringSrc).toContain('Arahkan kursor atau ketuk grafik');
  });
});

describe('Batch 5.1 visual & behavioral regression tests (VIS-001..004)', () => {
  it('VIS-002: resolveMobileToastPlacement memilih bottom-compact secara default dan menghindari konflik floating toolbar maupun modal/drawer', () => {
    expect(resolveMobileToastPlacement()).toBe('bottom-compact');
    expect(resolveMobileToastPlacement({ hasFloatingToolbar: false, hasOpenDialog: false })).toBe(
      'bottom-compact'
    );
    expect(resolveMobileToastPlacement({ hasFloatingToolbar: true, hasOpenDialog: false })).toBe(
      'bottom-above-toolbar'
    );
    expect(resolveMobileToastPlacement({ hasFloatingToolbar: false, hasOpenDialog: true })).toBe(
      'top-compact'
    );
    expect(resolveMobileToastPlacement({ hasFloatingToolbar: true, hasOpenDialog: true })).toBe(
      'top-compact'
    );
  });

  it('VIS-004: getTaskCardActionTone menjaga gaya netral untuk Mulai dan Selesai tanpa bergantung pada status terlambat', () => {
    expect(getTaskCardActionTone('start', false)).toBe('default');
    expect(getTaskCardActionTone('complete', false)).toBe('default');
    expect(getTaskCardActionTone('view_blocker', false)).toBe('attention');
    expect(getTaskCardActionTone('view_prerequisites', false)).toBe('attention');
    expect(getTaskCardActionTone('reopen_locked', true)).toBe('locked');
    expect(getTaskCardActionTone('reopen', true)).toBe('done');
  });
});

describe('Batch 6.1 technical polish regression tests (B6-04, B6-06)', () => {
  it('B6-04: kandidat prasyarat yang memicu siklus terdeteksi preventif tanpa menghalangi pelepasan dependensi existing', () => {
    const projectTasks = [
      { id: 't-a', projectId: 'p-1', dependencies: [] },
      { id: 't-b', projectId: 'p-1', dependencies: ['t-a'] },
      { id: 't-c', projectId: 'p-1', dependencies: ['t-b'] },
    ];

    // Menambahkan t-c sebagai prasyarat t-a memicu siklus A -> C -> B -> A
    expect(validateDependencies('t-a', ['t-c'], projectTasks, 'p-1').valid).toBe(false);
    // Melepas dependensi existing (t-b melepas t-a) tetap valid
    expect(validateDependencies('t-b', [], projectTasks, 'p-1').valid).toBe(true);
  });

  it('B6-06: loadInitialStateResult menandai migrationFailed pada storage korup tanpa menimpa data lama', () => {
    const writes = [];
    const corruptRaw = '{invalid-json-payload';
    const mockCorruptStorage = {
      getItem: (key) => (key === STORAGE_KEY ? corruptRaw : null),
      setItem: (key, val) => writes.push({ key, val }),
    };

    const failedRes = loadInitialStateResult(mockCorruptStorage);
    expect(failedRes.migrationFailed).toBe(true);
    expect(failedRes.migrationError).toBeTruthy();
    expect(writes).toHaveLength(0);

    const normalStorage = {
      getItem: () => null,
      setItem: (key, val) => writes.push({ key, val }),
    };
    const normalRes = loadInitialStateResult(normalStorage);
    expect(normalRes.migrationFailed).toBe(false);
  });
});

describe('UX Handover refinement tests (HANDOVER-03, HANDOVER-04)', () => {
  it('HANDOVER-03: simulateReassignWorkload menghitung perubahan tugas aktif aktual dan mengabaikan tugas selesai', () => {
    const sampleTasks = [
      { id: 't-1', assigneeId: 'm-1', status: 'in_progress' },
      { id: 't-2', assigneeId: 'm-1', status: 'todo' },
      { id: 't-3', assigneeId: 'm-1', status: 'done' },
      { id: 't-4', assigneeId: 'm-2', status: 'todo' },
      { id: 't-5', assigneeId: 'm-2', status: 'done' },
    ];

    const simActive = simulateReassignWorkload(sampleTasks[0], 'm-2', sampleTasks);
    expect(simActive).toEqual({
      ownerBefore: 2,
      ownerAfter: 1,
      targetBefore: 1,
      targetAfter: 2,
      isTaskActive: true,
    });

    const simDone = simulateReassignWorkload(sampleTasks[2], 'm-2', sampleTasks);
    expect(simDone).toEqual({
      ownerBefore: 2,
      ownerAfter: 2,
      targetBefore: 1,
      targetAfter: 1,
      isTaskActive: false,
    });
  });

  it('HANDOVER-04: composeHandoverReason menggabungkan alasan pengalihan dan catatan serah terima secara kompatibel', () => {
    expect(composeHandoverReason('Beban kerja menumpuk', '')).toBe('Beban kerja menumpuk');
    expect(
      composeHandoverReason('Penyesuaian prioritas', 'Lanjutkan review desain halaman utama')
    ).toBe('Penyesuaian prioritas — Lanjutkan review desain halaman utama');
    expect(composeHandoverReason('Alasan lainnya', 'Perlu keahlian khusus animasi')).toBe(
      'Perlu keahlian khusus animasi'
    );
    expect(composeHandoverReason('Alasan lainnya', '   ')).toBe('');
  });
});
