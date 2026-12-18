import { describe, expect, it } from 'vitest';
import {
  canCompleteTask,
  evaluateCapacityGuard,
  validateBlockerUpdate,
  validateDependencies,
  validateTaskDueDateAgainstProject,
} from '../../src/utils/taskGuards.js';

describe('Task Guards (Blocker, Dependency & Capacity Soft Guard)', () => {
  it('Test Case 1: memvalidasi alasan hambatan wajib minimal 5 karakter setelah trim', () => {
    const emptyReason = validateBlockerUpdate(true, '   ');
    expect(emptyReason.valid).toBe(false);

    const validReason = validateBlockerUpdate(true, 'Menunggu persetujuan API');
    expect(validReason.valid).toBe(true);
    expect(validReason.normalizedReason).toBe('Menunggu persetujuan API');

    const unblocked = validateBlockerUpdate(false, 'Catatan lama');
    expect(unblocked.valid).toBe(true);
    expect(unblocked.normalizedReason).toBe('');
  });

  it('Test Case 2: memblokir penyelesaian tugas jika blocked atau prasyarat belum selesai', () => {
    const allTasks = [
      { id: 't-1', status: 'active' },
      { id: 't-2', status: 'done' },
    ];

    const blockedByDep = canCompleteTask(
      { id: 't-3', blocked: false, dependencies: ['t-1', 't-2'] },
      allTasks
    );
    expect(blockedByDep.allowed).toBe(false);
    expect(blockedByDep.blockingTaskIds).toEqual(['t-1']);

    const readyToComplete = canCompleteTask(
      { id: 't-3', blocked: false, dependencies: ['t-2'] },
      allTasks
    );
    expect(readyToComplete.allowed).toBe(true);
    expect(readyToComplete.blockingTaskIds).toEqual([]);

    const blockedDirectly = canCompleteTask(
      { id: 't-4', blocked: true, dependencies: [] },
      allTasks
    );
    expect(blockedDirectly.allowed).toBe(false);
  });

  it('Test Case 3: mengevaluasi Capacity Soft Guard berdasarkan proyeksi beban dan keterlambatan', () => {
    const referenceDateISO = '2026-12-13';
    const threeActiveTasks = [
      { id: 'a-1', assigneeId: 'm-2', status: 'active', dueDate: '2026-12-20' },
      { id: 'a-2', assigneeId: 'm-2', status: 'active', dueDate: '2026-12-20' },
      { id: 'a-3', assigneeId: 'm-2', status: 'active', dueDate: '2026-12-20' },
    ];

    const overloaded = evaluateCapacityGuard('m-2', threeActiveTasks, referenceDateISO);
    expect(overloaded.projectedActive).toBe(4);
    expect(overloaded.isOverloaded).toBe(true);
    expect(overloaded.level).toBe('warning');

    const twoActiveTasks = threeActiveTasks.slice(0, 2);
    const safe = evaluateCapacityGuard('m-2', twoActiveTasks, referenceDateISO);
    expect(safe.projectedActive).toBe(3);
    expect(safe.isOverloaded).toBe(false);
    expect(safe.level).toBe('safe');
  });

  it('Test Case 4: menolak self-dependency dan circular dependency', () => {
    const allTasks = [
      { id: 't-1', dependencies: ['t-2'] },
      { id: 't-2', dependencies: [] },
    ];

    expect(validateDependencies('t-1', ['t-1'], allTasks).valid).toBe(false);
    expect(validateDependencies('t-2', ['t-1'], allTasks).valid).toBe(false);
    expect(validateDependencies('t-3', ['t-2'], allTasks).valid).toBe(true);
  });

  it('Test Case 5: memvalidasi tenggat tugas terhadap tenggat proyek induk', () => {
    const exceeding = validateTaskDueDateAgainstProject('2026-12-25', '2026-12-20');
    expect(exceeding.isExceeding).toBe(true);
    expect(exceeding.message).toContain('2026-12-20');

    const exact = validateTaskDueDateAgainstProject('2026-12-20', '2026-12-20');
    expect(exact.isExceeding).toBe(false);
    expect(exact.message).toBeNull();

    const noProjectDeadline = validateTaskDueDateAgainstProject('2026-12-18', '');
    expect(noProjectDeadline.isExceeding).toBe(false);
    expect(noProjectDeadline.message).toBeNull();
  });

  it('Test Case 6: mendeteksi circular dependency transitif 3-node (A -> B -> C -> A)', () => {
    const chainTasks = [
      { id: 'A', dependencies: ['B'] },
      { id: 'B', dependencies: ['C'] },
      { id: 'C', dependencies: [] },
    ];

    const cyclic = validateDependencies('C', ['A'], chainTasks);
    expect(cyclic.valid).toBe(false);
    expect(cyclic.error).toBeTruthy();

    const acyclic = validateDependencies('D', ['A'], chainTasks);
    expect(acyclic.valid).toBe(true);
  });

  it('Test Case 7: Capacity Soft Guard memicu warning saat ada tugas overdue dan menghormati excludeTaskId', () => {
    const referenceDateISO = '2026-12-13';
    const tasksWithOverdue = [
      { id: 'o-1', assigneeId: 'm-3', status: 'active', dueDate: '2026-12-10' },
    ];

    const overdueWarning = evaluateCapacityGuard('m-3', tasksWithOverdue, referenceDateISO);
    expect(overdueWarning.overdueCount).toBe(1);
    expect(overdueWarning.isOverloaded).toBe(true);
    expect(overdueWarning.level).toBe('warning');

    const excludedSelf = evaluateCapacityGuard('m-3', tasksWithOverdue, referenceDateISO, 'o-1');
    expect(excludedSelf.activeCount).toBe(0);
    expect(excludedSelf.overdueCount).toBe(0);
    expect(excludedSelf.isOverloaded).toBe(false);
    expect(excludedSelf.level).toBe('safe');
  });
});
