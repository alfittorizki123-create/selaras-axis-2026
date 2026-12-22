import { describe, expect, it } from 'vitest';
import {
  canReopenTask,
  getTaskPrimaryAction,
  validateDependencyConsistencyForTask,
} from '../../src/utils/taskGuards.js';
import { TASK_STATUS } from '../../src/utils/taskStatus.js';
import { createSeedData } from '../../src/data/seedData.js';

describe('Batch 1 — FLOW-001..007 User Flow & Business Logic Regression', () => {
  it('FLOW-002: getTaskPrimaryAction menyesuaikan tombol dengan kondisi aktual & kombinasi guard', () => {
    const tasks = [
      { id: 't-done', projectId: 'p-1', title: 'Prasyarat Selesai', status: TASK_STATUS.DONE, dependencies: [] },
      { id: 't-open', projectId: 'p-1', title: 'Prasyarat Aktif', status: TASK_STATUS.IN_PROGRESS, dependencies: [] },
      { id: 't-todo-ok', projectId: 'p-1', title: 'Siap Mulai', status: TASK_STATUS.TODO, dependencies: ['t-done'] },
      { id: 't-todo-wait', projectId: 'p-1', title: 'Menunggu', status: TASK_STATUS.TODO, dependencies: ['t-open'] },
      {
        id: 't-todo-both',
        projectId: 'p-1',
        title: 'Menunggu & Terhambat',
        status: TASK_STATUS.TODO,
        blocked: true,
        blockerReason: 'Aset belum tersedia',
        dependencies: ['t-open'],
      },
      { id: 't-prog-ok', projectId: 'p-1', title: 'Berjalan Aman', status: TASK_STATUS.IN_PROGRESS, dependencies: ['t-done'] },
      {
        id: 't-prog-blocked',
        projectId: 'p-1',
        title: 'Berjalan Terhambat',
        status: TASK_STATUS.IN_PROGRESS,
        blocked: true,
        blockerReason: 'Menunggu persetujuan vendor',
        dependencies: [],
      },
      { id: 't-done-child', projectId: 'p-1', title: 'Turunan Selesai', status: TASK_STATUS.DONE, dependencies: ['t-done'] },
    ];

    expect(getTaskPrimaryAction(tasks[2], tasks, true)).toMatchObject({
      kind: 'start',
      label: 'Mulai',
      targetStatus: TASK_STATUS.IN_PROGRESS,
    });
    expect(getTaskPrimaryAction(tasks[3], tasks, true)).toMatchObject({
      kind: 'view_prerequisites',
      label: 'Lihat Prasyarat',
      targetStatus: null,
      focusSection: 'dependencies',
    });
    expect(getTaskPrimaryAction(tasks[4], tasks, true)).toMatchObject({
      kind: 'view_prerequisites',
      label: 'Lihat Prasyarat',
      targetStatus: null,
      alsoBlocked: true,
    });
    expect(getTaskPrimaryAction(tasks[5], tasks, true)).toMatchObject({
      kind: 'complete',
      label: 'Selesai',
      targetStatus: TASK_STATUS.DONE,
    });
    expect(getTaskPrimaryAction(tasks[6], tasks, true)).toMatchObject({
      kind: 'view_blocker',
      label: 'Lihat Hambatan',
      targetStatus: null,
      focusSection: 'blocker',
    });
    expect(getTaskPrimaryAction(tasks[0], tasks, true)).toMatchObject({
      kind: 'reopen_locked',
      targetStatus: null,
      focusSection: 'dependencies',
    });
    expect(getTaskPrimaryAction(tasks[7], tasks, true)).toMatchObject({
      kind: 'reopen',
      label: 'Buka Kembali',
      targetStatus: TASK_STATUS.IN_PROGRESS,
    });
    // Non-owner Member tidak menerima aksi pengelolaan
    expect(getTaskPrimaryAction(tasks[5], tasks, false)).toMatchObject({
      kind: 'detail',
      label: 'Detail',
      targetStatus: null,
    });
  });

  it('FLOW-003: menolak penambahan prasyarat belum selesai pada tugas in_progress atau done, namun izinkan melepas dep lama', () => {
    const tasks = [
      { id: 'a', projectId: 'p-1', title: 'Riset', status: TASK_STATUS.IN_PROGRESS, dependencies: [] },
      { id: 'b', projectId: 'p-1', title: 'Desain', status: TASK_STATUS.IN_PROGRESS, dependencies: [] },
      { id: 'c', projectId: 'p-1', title: 'Rilis', status: TASK_STATUS.DONE, dependencies: [] },
      { id: 'd', projectId: 'p-1', title: 'Fondasi', status: TASK_STATUS.DONE, dependencies: [] },
      { id: 'legacy', projectId: 'p-1', title: 'Legacy', status: TASK_STATUS.IN_PROGRESS, dependencies: ['a'] },
    ];

    // Menambah prasyarat belum selesai ke tugas in_progress -> ditolak
    const addToInProgress = validateDependencyConsistencyForTask(tasks[1], ['a'], tasks);
    expect(addToInProgress.valid).toBe(false);
    expect(addToInProgress.error).toContain('Riset');

    // Menambah prasyarat sudah selesai ke tugas in_progress -> diterima
    const addDoneToInProgress = validateDependencyConsistencyForTask(tasks[1], ['d'], tasks);
    expect(addDoneToInProgress.valid).toBe(true);

    // Menambah prasyarat belum selesai ke tugas done -> ditolak
    const addToDone = validateDependencyConsistencyForTask(tasks[2], ['a'], tasks);
    expect(addToDone.valid).toBe(false);
    expect(addToDone.error).toContain('Riset');

    // Melepas prasyarat lama dari tugas legacy tetap diizinkan
    const removeLegacy = validateDependencyConsistencyForTask(tasks[4], [], tasks);
    expect(removeLegacy.valid).toBe(true);
  });

  it('FLOW-003: canReopenTask menolak reopen prasyarat jika tugas turunan sedang dikerjakan atau sudah selesai', () => {
    const tasks = [
      { id: 'p1', projectId: 'p-1', title: 'Prasyarat', status: TASK_STATUS.DONE, dependencies: [] },
      { id: 'c1', projectId: 'p-1', title: 'Turunan Berjalan', status: TASK_STATUS.IN_PROGRESS, dependencies: ['p1'] },
    ];
    const check = canReopenTask('p1', tasks);
    expect(check.allowed).toBe(false);
    expect(check.dependentTaskIds).toEqual(['c1']);
    expect(check.reason).toContain('sedang dikerjakan');
  });

  it('FLOW-003: seluruh data demo seedData konsisten tanpa tugas in_progress/done berprasyarat belum selesai', () => {
    const seed = createSeedData();
    const taskMap = new Map(seed.tasks.map((t) => [t.id, t]));
    for (const task of seed.tasks) {
      if (task.status === TASK_STATUS.IN_PROGRESS || task.status === TASK_STATUS.DONE) {
        const deps = Array.isArray(task.dependencies) ? task.dependencies : [];
        for (const depId of deps) {
          const dep = taskMap.get(depId);
          expect(dep?.status).toBe(TASK_STATUS.DONE);
        }
      }
    }
  });
});
