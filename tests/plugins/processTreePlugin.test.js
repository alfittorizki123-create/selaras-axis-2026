import { describe, expect, it } from 'vitest';
import {
  buildProcessTree,
  clampZoom,
  resolveNodeStatusColor,
} from '../../src/plugins/process-tree/treeLogic.js';

describe('Process Tree Plugin Logic', () => {
  it('Test Case 1: mengevaluasi prioritas 5-Status Color secara deterministik', () => {
    const referenceDateISO = '2026-12-13';

    const taskA = { id: 'a', status: 'done', dueDate: '2026-12-01' };
    const taskB = { id: 'b', status: 'in_progress', dueDate: '2026-12-10' };
    const taskC = { id: 'c', status: 'todo', dueDate: '2026-12-15' };
    const taskD = { id: 'd', status: 'in_progress', dueDate: '2026-12-20' };
    const taskE = { id: 'e', status: 'todo', dueDate: '2026-12-25' };

    expect(resolveNodeStatusColor(taskA, referenceDateISO)).toBe('green');
    expect(resolveNodeStatusColor(taskB, referenceDateISO)).toBe('red');
    expect(resolveNodeStatusColor(taskC, referenceDateISO)).toBe('yellow');
    expect(resolveNodeStatusColor(taskD, referenceDateISO)).toBe('blue');
    expect(resolveNodeStatusColor(taskE, referenceDateISO)).toBe('gray');
  });

  it('Test Case 2: mengelompokkan 4-Stage Genealogy Tree dan menghitung progres', () => {
    const referenceDateISO = '2026-12-13';
    const tasks = [
      { id: 't-1', title: 'Tahap 1', status: 'todo', dueDate: '2026-12-20', assigneeId: 'm-1' },
      { id: 't-2', title: 'Tahap 2', status: 'in_progress', dueDate: '2026-12-20', assigneeId: 'm-2' },
      { id: 't-3', title: 'Tahap 3', status: 'review', dueDate: '2026-12-20', assigneeId: 'm-3' },
      { id: 't-4', title: 'Tahap 4', status: 'done', dueDate: '2026-12-10', assigneeId: 'm-4' },
    ];

    const tree = buildProcessTree(tasks, { name: 'Demo' }, referenceDateISO);

    expect(tree.root.name).toBe('Demo');
    expect(tree.root.totalTasks).toBe(4);
    expect(tree.root.doneCount).toBe(1);
    expect(tree.root.progressPercent).toBe(25);
    expect(tree.stages).toHaveLength(4);
    expect(tree.stages.every((stage) => stage.nodes.length === 1)).toBe(true);

    const emptyTree = buildProcessTree([], { name: 'Demo' }, referenceDateISO);
    expect(emptyTree.root.totalTasks).toBe(0);
    expect(emptyTree.root.progressPercent).toBe(0);
    expect(emptyTree.stages).toHaveLength(4);
  });

  it('Test Case 3: clampZoom membatasi zoom pada rentang 50..150', () => {
    expect(clampZoom(20)).toBe(50);
    expect(clampZoom(100)).toBe(100);
    expect(clampZoom(220)).toBe(150);
  });
});
