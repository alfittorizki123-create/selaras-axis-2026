import { describe, expect, it } from 'vitest';
import {
  getNextTaskStatus,
  getTaskStatusLabel,
  isActiveTaskStatus,
  migrateTaskStatus,
  TASK_STATUS,
} from '../../src/utils/taskStatus.js';
import {
  canCompleteTask,
  canReopenTask,
  canStartTask,
  evaluateBatchCapacityGuard,
  evaluateCapacityGuard,
  getIncompleteSubtasksInfo,
  validateDependencies,
  validateProjectDeadlineChange,
} from '../../src/utils/taskGuards.js';
import {
  buildTasksCsv,
  buildTeamSummary,
  getMemberTaskStats,
  getProjectDeletionSummary,
  getProjectProgress,
} from '../../src/utils/summary.js';
import { buildUserNotifications } from '../../src/utils/notifications.js';
import {
  buildDependencyGraph,
  clampZoom,
} from '../../src/plugins/process-tree/treeLogic.js';
import { buildLaporanXlsxBytes } from '../../src/utils/xlsxExport.js';
import {
  BACKUP_SCHEMA_VERSION,
  parseAndValidateWorkspaceBackup,
  serializeWorkspaceBackup,
} from '../../src/utils/workspaceBackup.js';
import {
  normalizeState,
  workspaceReducer,
} from '../../src/store/WorkspaceContext.jsx';

describe('Issue #1 Regression Suite — SELARAS', () => {
  describe('QA-005: 3-Status Foundation & Safe Schema Migration', () => {
    it('memetakan status legacy active dengan aman tanpa menjadikan komentar/lampiran sebagai bukti mulai', () => {
      expect(
        migrateTaskStatus({
          status: 'active',
          subtasks: [{ id: 's1', text: 'A', done: false }],
          comments: [{ id: 'c1', text: 'Halo' }],
          attachments: [{ id: 'a1', kind: 'link', url: 'https://example.com' }],
        })
      ).toBe(TASK_STATUS.TODO);

      expect(
        migrateTaskStatus({
          status: 'active',
          subtasks: [{ id: 's1', text: 'A', done: true }],
        })
      ).toBe(TASK_STATUS.IN_PROGRESS);

      expect(migrateTaskStatus({ status: 'done' })).toBe(TASK_STATUS.DONE);
      expect(migrateTaskStatus({ status: 'todo' })).toBe(TASK_STATUS.TODO);
      expect(migrateTaskStatus({ status: 'in_progress' })).toBe(TASK_STATUS.IN_PROGRESS);
    });

    it('migrasi normalizeState bersifat idempotent dan tidak menghilangkan data', () => {
      const legacy = {
        schemaVersion: 2,
        members: [{ id: 'm1', name: 'Nadia', title: 'Lead', role: 'lead' }],
        projects: [{ id: 'p1', name: 'Proyek A', deadline: '2026-12-30' }],
        tasks: [
          {
            id: 't1',
            projectId: 'p1',
            title: 'Tugas Lama 1',
            assigneeId: 'm1',
            status: 'active',
            dueDate: '2026-12-28',
            blocked: true,
            blockerReason: 'Menunggu desain',
            subtasks: [{ id: 's1', text: 'Step 1', done: false }],
            comments: [{ id: 'c1', authorId: 'm1', text: 'Catatan' }],
            attachments: [{ id: 'a1', kind: 'link', name: 'Doc', url: 'https://example.com' }],
            dependencies: [],
          },
          {
            id: 't2',
            projectId: 'p1',
            title: 'Tugas Lama 2',
            assigneeId: 'm1',
            status: 'active',
            dueDate: '2026-12-29',
            subtasks: [{ id: 's2', text: 'Step 1', done: true }],
            dependencies: ['t1'],
          },
        ],
        activities: [],
        activeUserId: 'm1',
      };

      const once = normalizeState(legacy);
      const twice = normalizeState(once);

      expect(once.schemaVersion).toBe(3);
      expect(once.tasks[0].status).toBe(TASK_STATUS.TODO);
      expect(once.tasks[0].blocked).toBe(true);
      expect(once.tasks[0].blockerReason).toBe('Menunggu desain');
      expect(once.tasks[0].attachments).toHaveLength(1);
      expect(once.tasks[1].status).toBe(TASK_STATUS.IN_PROGRESS);
      expect(once.tasks[1].dependencies).toEqual(['t1']);
      expect(twice).toEqual(once);
    });

    it('getNextTaskStatus dan isActiveTaskStatus konsisten untuk 3 status', () => {
      expect(isActiveTaskStatus(TASK_STATUS.TODO)).toBe(true);
      expect(isActiveTaskStatus(TASK_STATUS.IN_PROGRESS)).toBe(true);
      expect(isActiveTaskStatus(TASK_STATUS.DONE)).toBe(false);
      expect(getNextTaskStatus(TASK_STATUS.TODO)).toBe(TASK_STATUS.IN_PROGRESS);
      expect(getNextTaskStatus(TASK_STATUS.IN_PROGRESS)).toBe(TASK_STATUS.DONE);
      expect(getNextTaskStatus(TASK_STATUS.DONE)).toBe(TASK_STATUS.IN_PROGRESS);
      expect(getTaskStatusLabel(TASK_STATUS.TODO)).toBe('Belum Dimulai');
      expect(getTaskStatusLabel(TASK_STATUS.IN_PROGRESS)).toBe('Sedang Dikerjakan');
      expect(getTaskStatusLabel(TASK_STATUS.DONE)).toBe('Selesai');
    });
  });

  describe('QA-002 & QA-TEST-07: Prasyarat, Reopen, Deadline Proyek & Delete Task', () => {
    const tasks = [
      { id: 't1', projectId: 'p1', title: 'Analisis', status: 'todo', dueDate: '2026-12-25', dependencies: [] },
      { id: 't2', projectId: 'p1', title: 'Desain', status: 'todo', dueDate: '2026-12-28', dependencies: ['t1'] },
      { id: 't3', projectId: 'p2', title: 'Proyek Lain', status: 'todo', dueDate: '2026-12-26', dependencies: [] },
    ];

    it('menolak self-dependency, circular dependency, dan cross-project dependency', () => {
      expect(validateDependencies('t1', ['t1'], tasks).valid).toBe(false);
      expect(validateDependencies('t1', ['t2'], tasks).valid).toBe(false);
      expect(validateDependencies('t1', ['t3'], tasks).valid).toBe(false);
      expect(validateDependencies('t2', ['t1'], tasks).valid).toBe(true);
    });

    it('prasyarat belum selesai memblokir mulai dan selesai; tugas blocked tidak bisa selesai', () => {
      expect(canStartTask(tasks[1], tasks).allowed).toBe(false);
      expect(canCompleteTask(tasks[1], tasks).allowed).toBe(false);

      const blockedTask = { ...tasks[0], blocked: true, blockerReason: 'Menunggu approval' };
      expect(canCompleteTask(blockedTask, [blockedTask]).allowed).toBe(false);
    });

    it('memblokir pembukaan kembali prasyarat jika tugas turunan sudah selesai', () => {
      const doneChain = [
        { id: 't1', projectId: 'p1', title: 'Analisis', status: 'done', dependencies: [] },
        { id: 't2', projectId: 'p1', title: 'Desain', status: 'done', dependencies: ['t1'] },
      ];
      const check = canReopenTask(doneChain[0].id, doneChain);
      expect(check.allowed).toBe(false);
      expect(check.dependentTaskIds).toHaveLength(1);
      expect(check.reason).toContain('Desain');
      expect(canReopenTask(doneChain[1].id, doneChain).allowed).toBe(true);
    });

    it('validasi perubahan deadline proyek menolak konflik dan menerima tenggat aman', () => {
      const conflict = validateProjectDeadlineChange('p1', '2026-12-26', tasks);
      expect(conflict.valid).toBe(false);
      expect(conflict.conflictingTasks).toHaveLength(1);
      expect(conflict.conflictingTasks[0].title).toBe('Desain');

      const safe = validateProjectDeadlineChange('p1', '2026-12-29', tasks);
      expect(safe.valid).toBe(true);
    });

    it('DELETE_TASK membersihkan referensi dependencies tugas lain', () => {
      const initial = normalizeState({
        members: [{ id: 'm1', name: 'Nadia', title: 'Lead', role: 'lead' }],
        projects: [{ id: 'p1', name: 'Proyek A', deadline: '2026-12-30' }],
        tasks: [
          { id: 't1', projectId: 'p1', title: 'A', assigneeId: 'm1', status: 'todo', dueDate: '2026-12-25', dependencies: [] },
          { id: 't2', projectId: 'p1', title: 'B', assigneeId: 'm1', status: 'todo', dueDate: '2026-12-28', dependencies: ['t1'] },
        ],
        activities: [],
        activeUserId: 'm1',
      });
      const next = workspaceReducer(initial, { type: 'DELETE_TASK', payload: { taskId: 't1' } });
      expect(next.tasks).toHaveLength(1);
      expect(next.tasks[0].dependencies).toEqual([]);
    });
  });

  describe('QA-001 & QA-010: Peta Proses Berbasis Dependensi Nyata', () => {
    it('membangun DAG berarah untuk branching, konvergensi, bertingkat, dan tugas independen tanpa duplikasi', () => {
      const sample = [
        { id: 'A', projectId: 'p1', title: 'Analisis', status: 'done', dependencies: [] },
        { id: 'B', projectId: 'p1', title: 'Desain', status: 'in_progress', dependencies: ['A'] },
        { id: 'C', projectId: 'p1', title: 'Konten', status: 'todo', dependencies: ['A'] },
        { id: 'D', projectId: 'p1', title: 'Pengujian', status: 'todo', dependencies: ['B', 'C'] },
        { id: 'E', projectId: 'p1', title: 'Independen', status: 'todo', dependencies: [] },
      ];
      const graph = buildDependencyGraph(sample, { id: 'p1', name: 'Peluncuran' }, '2026-12-21');
      expect(graph.nodes).toHaveLength(4);
      expect(graph.independentNodes).toHaveLength(1);
      expect(graph.edges).toHaveLength(4);
      expect(graph.layerCount).toBe(3);

      const nodeById = new Map(graph.nodes.map((n) => [n.id, n]));
      expect(nodeById.get('A').col).toBe(0);
      expect(nodeById.get('B').col).toBe(1);
      expect(nodeById.get('C').col).toBe(1);
      expect(nodeById.get('D').col).toBe(2);
      expect(clampZoom(40)).toBe(50);
      expect(clampZoom(180)).toBe(150);
    });

    it('tahan terhadap siklus data legacy dan mengabaikan relasi lintas proyek', () => {
      const cyclic = [
        { id: 'X', projectId: 'p1', title: 'X', status: 'todo', dependencies: ['Y'] },
        { id: 'Y', projectId: 'p1', title: 'Y', status: 'todo', dependencies: ['X', 'Z'] },
        { id: 'Z', projectId: 'p2', title: 'Z', status: 'todo', dependencies: [] },
      ];
      const graph = buildDependencyGraph(cyclic, null, '2026-12-21');
      expect(graph.nodes.length + graph.independentNodes.length).toBe(3);
      expect(graph.edges.some((e) => e.from === 'Z' || e.to === 'Z')).toBe(false);
    });
  });

  describe('QA-003, QA-004, QA-006, QA-009, QA-012 & L-05', () => {
    it('notifikasi hambatan diterima seluruh Lead dan terisolasi dari Member lain', () => {
      const lead1 = { id: 'lead-1', name: 'Nadia', role: 'lead' };
      const lead2 = { id: 'lead-2', name: 'Budi', role: 'lead' };
      const memberA = { id: 'mem-a', name: 'Raka', role: 'member' };
      const memberB = { id: 'mem-b', name: 'Siti', role: 'member' };
      const projects = [{ id: 'p1', name: 'Peluncuran' }];
      const tasks = [
        {
          id: 't1',
          projectId: 'p1',
          title: 'Integrasi API',
          assigneeId: 'mem-a',
          status: 'in_progress',
          dueDate: '2026-12-30',
          blocked: true,
          blockerReason: 'Dokumen belum siap',
        },
      ];
      const activities = Array.from({ length: 8 }, (_, idx) => ({
        id: `act-${idx}`,
        actorId: 'mem-a',
        message: `Aktivitas umum ${idx}`,
        timestamp: '2026-12-21T10:00:00Z',
      }));

      const notifLead1 = buildUserNotifications({ activeUser: lead1, tasks, projects, activities, referenceDateISO: '2026-12-21' });
      const notifLead2 = buildUserNotifications({ activeUser: lead2, tasks, projects, activities, referenceDateISO: '2026-12-21' });
      const notifMemberB = buildUserNotifications({ activeUser: memberB, tasks, projects, activities, referenceDateISO: '2026-12-21' });

      expect(notifLead1.personal.some((n) => n.tone === 'blocker' && n.taskId === 't1')).toBe(true);
      expect(notifLead2.personal.some((n) => n.tone === 'blocker' && n.taskId === 't1')).toBe(true);
      expect(notifMemberB.personal.some((n) => n.tone === 'blocker')).toBe(false);
      expect(memberA.id).toBe('mem-a');
    });

    it('evaluateBatchCapacityGuard tidak menghitung ganda tugas milik penerima dan memisahkan warning', () => {
      const tasks = [
        { id: 't1', assigneeId: 'm1', status: 'in_progress', dueDate: '2026-12-10' }, // overdue
        { id: 't2', assigneeId: 'm1', status: 'todo', dueDate: '2026-12-28' },
        { id: 't3', assigneeId: 'm2', status: 'todo', dueDate: '2026-12-29' },
        { id: 't4', assigneeId: 'm2', status: 'todo', dueDate: '2026-12-30' },
      ];
      const guard = evaluateBatchCapacityGuard('m1', [tasks[0], tasks[2], tasks[3]], tasks, '2026-12-21');
      expect(guard.incomingCount).toBe(2);
      expect(guard.projectedActive).toBe(4);
      expect(guard.isWorkloadHeavy).toBe(true);
      expect(guard.hasOverdueTasks).toBe(true);
      expect(guard.warnings.length).toBe(2);

      const single = evaluateCapacityGuard('m1', tasks, '2026-12-21');
      expect(single.hasOverdueTasks).toBe(true);
    });

    it('getProjectProgress (L-05) & getProjectDeletionSummary (QA-009) akurat', () => {
      const project = { id: 'p1', name: 'Website Baru' };
      expect(getProjectProgress('p1', []).isCompleted).toBe(false);
      expect(getProjectProgress('p1', []).statusLabel).toBe('Aktif');

      const allDone = [
        {
          id: 't1',
          projectId: 'p1',
          status: 'done',
          attachments: [
            { id: 'a1', kind: 'file', name: 'a.pdf' },
            { id: 'a2', kind: 'link', name: 'Figma' },
          ],
        },
      ];
      expect(getProjectProgress('p1', allDone).isCompleted).toBe(true);
      expect(getProjectProgress('p1', allDone).percent).toBe(100);

      const del = getProjectDeletionSummary(project, allDone);
      expect(del.totalTasks).toBe(1);
      expect(del.activeTasks).toBe(0);
      expect(del.doneTasks).toBe(1);
      expect(del.attachmentCount).toBe(2);
      expect(del.fileAttachmentCount).toBe(1);
    });

    it('getIncompleteSubtasksInfo, CSV, Excel, dan Backup JSON v3 konsisten', () => {
      const taskWithSubs = {
        id: 't1',
        projectId: 'p1',
        title: 'Tugas A',
        assigneeId: 'm1',
        status: 'in_progress',
        dueDate: '2026-12-28',
        blocked: true,
        blockerReason: 'Menunggu review',
        subtasks: [
          { id: 's1', text: '1', done: true },
          { id: 's2', text: '2', done: false },
          { id: 's3', text: '3', done: false },
        ],
        comments: [],
        attachments: [],
      };
      const subInfo = getIncompleteSubtasksInfo(taskWithSubs);
      expect(subInfo.hasIncomplete).toBe(true);
      expect(subInfo.remainingCount).toBe(2);
      expect(subInfo.totalCount).toBe(3);

      const members = [{ id: 'm1', name: 'Nadia', title: 'Lead', role: 'lead' }];
      const projects = [{ id: 'p1', name: 'Proyek A', deadline: '2026-12-30' }];

      expect(getMemberTaskStats('m1', [taskWithSubs]).activeCount).toBe(1);
      const summary = buildTeamSummary({ projects, members, tasks: [taskWithSubs] });
      expect(summary.stats.blockedCount).toBe(1);
      expect(summary.plainText).toContain('Menunggu review');

      const csv = buildTasksCsv({ projects, members, tasks: [taskWithSubs] });
      expect(csv).toContain('Hambatan');
      expect(csv).toContain('Menunggu review');

      const xlsx = buildLaporanXlsxBytes({ projects, members, tasks: [taskWithSubs] });
      expect(xlsx).toBeInstanceOf(Uint8Array);
      expect(xlsx.byteLength).toBeGreaterThan(500);

      const json = serializeWorkspaceBackup({
        members,
        invitations: [],
        projects,
        tasks: [taskWithSubs],
        activities: [],
        activeUserId: 'm1',
        theme: 'light',
      });
      const rawBackup = JSON.parse(json);
      expect(rawBackup.schemaVersion).toBe(BACKUP_SCHEMA_VERSION);
      const parsed = parseAndValidateWorkspaceBackup(json);
      expect(parsed.valid).toBe(true);
      expect(parsed.data.tasks).toHaveLength(1);
    });
  });
});
