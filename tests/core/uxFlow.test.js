import { describe, expect, it } from 'vitest';
import { NAV_ITEMS, readInitialSidebarOpen } from '../../src/components/layout/AppShell.jsx';
import { parseRouteFromHash } from '../../src/App.jsx';
import { getDefaultTaskScope } from '../../src/pages/TugasPage.jsx';
import { getUnmetDependencies } from '../../src/utils/taskGuards.js';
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
});
