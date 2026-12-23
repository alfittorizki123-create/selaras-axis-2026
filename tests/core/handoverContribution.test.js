import fs from 'node:fs';
import path from 'node:path';
import { describe, expect, it } from 'vitest';
import {
  getSubtaskContributors,
  requiresHandoverNote,
  validateHandoverReason,
} from '../../src/utils/taskGuards.js';
import { getMemberTaskStats, getProjectProgress } from '../../src/utils/summary.js';
import {
  parseAndValidateWorkspaceBackup,
  serializeWorkspaceBackup,
} from '../../src/utils/workspaceBackup.js';
import { loadInitialStateResult, STORAGE_KEY } from '../../src/store/WorkspaceContext.jsx';
import { buildUserNotifications } from '../../src/utils/notifications.js';
import { buildDependencyGraph } from '../../src/plugins/process-tree/treeLogic.js';

const MEMBERS = [
  { id: 'm-nadia', name: 'Nadia Pratama', title: 'Lead', role: 'lead' },
  { id: 'm-siti', name: 'Siti Rahma', title: 'Designer', role: 'member' },
  { id: 'm-raka', name: 'Raka Wijaya', title: 'Engineer', role: 'member' },
  { id: 'm-dina', name: 'Dina Lestari', title: 'QA', role: 'member' },
];

describe('Task Handover & Contribution Integrity (FIX-01..FIX-05)', () => {
  it('FIX-05: mewajibkan catatan kontekstual pada tugas in_progress, bersub-tugas selesai, atau terhambat', () => {
    const todoClean = { id: 't-1', status: 'todo', blocked: false, subtasks: [{ id: 's1', text: 'A', done: false }] };
    const inProg = { id: 't-2', status: 'in_progress', blocked: false, subtasks: [] };
    const withSubDone = { id: 't-3', status: 'todo', blocked: false, subtasks: [{ id: 's1', text: 'A', done: true }] };
    const blockedTask = { id: 't-4', status: 'todo', blocked: true, subtasks: [] };

    expect(requiresHandoverNote(todoClean)).toBe(false);
    expect(requiresHandoverNote(inProg)).toBe(true);
    expect(requiresHandoverNote(withSubDone)).toBe(true);
    expect(requiresHandoverNote(blockedTask)).toBe(true);

    // Tugas todo bersih cukup alasan generik
    expect(validateHandoverReason(todoClean, 'Beban kerja menumpuk').valid).toBe(true);

    // Tugas berjalan / bersub-tugas selesai / terhambat menolak alasan generik saja atau catatan spasi
    expect(validateHandoverReason(inProg, 'Beban kerja menumpuk').valid).toBe(false);
    expect(validateHandoverReason(withSubDone, 'Beban kerja menumpuk', { handoverNote: '   ' }).valid).toBe(false);
    expect(validateHandoverReason([todoClean, blockedTask], 'Penyeimbangan beban kerja tim').valid).toBe(false);

    // Diterima jika menyertakan catatan serah terima kontekstual
    expect(
      validateHandoverReason(inProg, 'Beban kerja menumpuk — Draft 3/5 selesai, lanjutkan review', {
        handoverNote: 'Draft 3/5 selesai, lanjutkan review',
      }).valid
    ).toBe(true);
  });

  it('FIX-02 & FIX-04: skenario Nadia (3/5) -> Siti (2/5) -> selesai, pengalihan berantai, dan total tim tetap 1', () => {
    const task = {
      id: 't-main',
      projectId: 'p-1',
      title: 'Rilis Panduan Produk',
      status: 'done',
      assigneeId: 'm-siti',
      dueDate: '2026-12-30',
      subtasks: [
        { id: 's1', text: 'Riset', done: true, completedById: 'm-nadia', completedAt: '2026-12-20T09:00:00Z' },
        { id: 's2', text: 'Kerangka', done: true, completedById: 'm-nadia', completedAt: '2026-12-20T10:00:00Z' },
        { id: 's3', text: 'Draft awal', done: true, completedById: 'm-nadia', completedAt: '2026-12-20T11:00:00Z' },
        { id: 's4', text: 'Finalisasi', done: true, completedById: 'm-siti', completedAt: '2026-12-21T09:00:00Z' },
        { id: 's5', text: 'Publikasi', done: true, completedById: 'm-siti', completedAt: '2026-12-21T10:00:00Z' },
      ],
    };

    const contributors = getSubtaskContributors(task.subtasks, MEMBERS);
    expect(contributors).toEqual([
      { memberId: 'm-nadia', name: 'Nadia Pratama', completedCount: 3 },
      { memberId: 'm-siti', name: 'Siti Rahma', completedCount: 2 },
    ]);

    // Total tugas selesai tim tetap 1 (tidak terduplikasi ke Nadia dan Siti sekaligus)
    const nadiaStats = getMemberTaskStats('m-nadia', [task]);
    const sitiStats = getMemberTaskStats('m-siti', [task]);
    const projProgress = getProjectProgress('p-1', [task]);
    expect(nadiaStats.doneCount).toBe(0);
    expect(sitiStats.doneCount).toBe(1);
    expect(projProgress.done).toBe(1);

    // Aman jika anggota kontributor sebelumnya sudah dihapus
    const withoutNadia = MEMBERS.filter((m) => m.id !== 'm-nadia');
    const afterDelete = getSubtaskContributors(task.subtasks, withoutNadia);
    expect(afterDelete[0].name).toBe('Anggota sebelumnya');
  });

  it('FIX-02: data legacy tanpa completedById tetap valid & backup JSON mempertahankan metadata kontributor', () => {
    const state = {
      schemaVersion: 3,
      members: MEMBERS,
      invitations: [],
      projects: [{ id: 'p-1', name: 'Proyek A', categoryTag: 'Umum', description: '', deadline: '2026-12-30' }],
      tasks: [
        {
          id: 't-legacy',
          projectId: 'p-1',
          title: 'Tugas Campuran Legacy & Baru',
          status: 'in_progress',
          assigneeId: 'm-dina',
          dueDate: '2026-12-30',
          subtasks: [
            { id: 's-old', text: 'Langkah lama', done: true },
            { id: 's-new', text: 'Langkah baru', done: true, completedById: 'm-nadia', completedAt: '2026-12-22T08:00:00Z' },
            { id: 's-open', text: 'Langkah belum', done: false, completedById: 'm-nadia', completedAt: '2026-12-22T08:00:00Z' },
          ],
          comments: [],
          attachments: [],
        },
      ],
      activities: [],
      readNotifKeysByUser: {},
      activeUserId: 'm-nadia',
      theme: 'light',
    };

    // Round-trip export/import JSON + normalizeState via mock storage (simulasi refresh)
    const rawJson = serializeWorkspaceBackup(state);
    const parsed = parseAndValidateWorkspaceBackup(rawJson);
    expect(parsed.valid).toBe(true);

    const mockStorage = {
      getItem: (key) => (key === STORAGE_KEY ? JSON.stringify(parsed.data) : null),
    };
    const loaded = loadInitialStateResult(mockStorage);
    expect(loaded.migrationFailed).toBe(false);

    const loadedSubtasks = loaded.state.tasks[0].subtasks;
    // Legacy tanpa completedById tidak dikarang
    expect(loadedSubtasks[0].completedById).toBeUndefined();
    // Metadata baru tetap terjaga setelah export/import & refresh
    expect(loadedSubtasks[1].completedById).toBe('m-nadia');
    expect(loadedSubtasks[1].completedAt).toBe('2026-12-22T08:00:00Z');
    // Sub-tugas done=false tidak menyimpan metadata selesai aktif
    expect(loadedSubtasks[2].completedById).toBeUndefined();

    // Label netral untuk data lama
    const contributors = getSubtaskContributors(loadedSubtasks, MEMBERS);
    expect(contributors.some((c) => c.memberId === null && c.name.includes('data lama'))).toBe(true);
    expect(contributors.some((c) => c.memberId === 'm-nadia' && c.completedCount === 1)).toBe(true);
  });

  it('FIX-03: notifikasi pemilik lama dan penerima baru tetap akurat dan tidak terganggu aktivitas sub-tugas', () => {
    const activities = [
      {
        id: 'act-sub-1',
        kind: 'subtask_completed',
        actorId: 'm-nadia',
        actorName: 'Nadia Pratama',
        taskId: 't-1',
        projectId: 'p-1',
        targetMemberId: 'm-raka',
        timestamp: '2026-12-22T09:00:00Z',
        message: 'Nadia Pratama menyelesaikan sub-tugas "Riset".',
      },
      {
        id: 'act-re-1',
        kind: 'task_reassigned',
        actorId: 'm-nadia',
        actorName: 'Nadia Pratama',
        taskId: 't-1',
        projectId: 'p-1',
        previousAssigneeId: 'm-raka',
        targetMemberId: 'm-siti',
        newAssigneeName: 'Siti Rahma',
        taskTitle: 'Rilis Panduan Produk',
        timestamp: '2026-12-22T10:00:00Z',
        message: 'Nadia Pratama mengalihkan "Rilis Panduan Produk" dari Raka Wijaya ke Siti Rahma.',
      },
    ];

    const rakaNotifs = buildUserNotifications({
      activeUser: MEMBERS[2],
      tasks: [],
      projects: [],
      activities,
      readKeys: [],
    }).personal;
    const sitiNotifs = buildUserNotifications({
      activeUser: MEMBERS[1],
      tasks: [],
      projects: [],
      activities,
      readKeys: [],
    }).personal;

    expect(rakaNotifs.some((n) => n.key === 'act:act-re-1:from')).toBe(true);
    expect(sitiNotifs.some((n) => n.key === 'act:act-re-1')).toBe(true);
    // Aktivitas sub-tugas tidak membuat notifikasi personal spam
    expect(rakaNotifs.some((n) => n.key?.includes('act-sub-1'))).toBe(false);
  });

  it('FINAL-06: penghapusan prasyarat B dari rantai A -> B -> C membersihkan dependensi C tanpa edge rusak di Peta Proses', () => {
    const initialTasks = [
      { id: 't-a', projectId: 'p-1', title: 'A', status: 'todo', assigneeId: 'm-nadia', dueDate: '2026-12-28', dependencies: [] },
      { id: 't-b', projectId: 'p-1', title: 'B', status: 'todo', assigneeId: 'm-nadia', dueDate: '2026-12-29', dependencies: ['t-a'] },
      { id: 't-c', projectId: 'p-1', title: 'C', status: 'todo', assigneeId: 'm-nadia', dueDate: '2026-12-30', dependencies: ['t-b'] },
    ];
    // Simulasi logika DELETE_TASK reducer pada t-b
    const afterDeleteB = initialTasks
      .filter((t) => t.id !== 't-b')
      .map((t) =>
        t.dependencies.includes('t-b')
          ? { ...t, dependencies: t.dependencies.filter((id) => id !== 't-b') }
          : t
      );

    expect(afterDeleteB.map((t) => t.id)).toEqual(['t-a', 't-c']);
    expect(afterDeleteB.find((t) => t.id === 't-c')?.dependencies).toEqual([]);

    const graph = buildDependencyGraph(afterDeleteB, { id: 'p-1', name: 'Proyek 1' }, '2026-12-23');
    expect(graph.root.totalTasks).toBe(2);
    expect(graph.edges).toHaveLength(0);
    expect(graph.independentNodes).toHaveLength(2);
  });

  it('FINAL-07: notifikasi tugas terhapus untuk Anggota ditandai taskDeleted=true sehingga aman saat diklik', () => {
    const activities = [
      {
        id: 'act-del-1',
        kind: 'task_deleted',
        actorId: 'm-nadia',
        actorName: 'Nadia Pratama',
        taskId: 't-deleted',
        projectId: 'p-1',
        targetMemberId: 'm-raka',
        taskTitle: 'Tugas Lama Raka',
        timestamp: '2026-12-23T10:00:00Z',
        message: 'Nadia Pratama menghapus tugas "Tugas Lama Raka".',
      },
    ];

    const rakaPersonal = buildUserNotifications({
      activeUser: MEMBERS[2],
      tasks: [],
      projects: [],
      activities,
      readKeys: [],
    }).personal;

    const delNotif = rakaPersonal.find((n) => n.key === 'act:act-del-1');
    expect(delNotif).toBeTruthy();
    expect(delNotif.taskDeleted).toBe(true);
  });

  it('FINAL-04: seluruh elemen form (input, select, textarea) di src/ memiliki id atau name', () => {
    const srcRoot = path.resolve(process.cwd(), 'src');
    const missing = [];
    function walk(dir) {
      for (const entry of fs.readdirSync(dir)) {
        const full = path.join(dir, entry);
        if (fs.statSync(full).isDirectory()) walk(full);
        else if (full.endsWith('.jsx')) {
          const content = fs.readFileSync(full, 'utf8');
          const re = /<(input|select|textarea)\b([\s\S]*?)\/?>/g;
          let m;
          while ((m = re.exec(content)) !== null) {
            if (!/\b(id|name)\s*=/.test(m[2])) {
              missing.push(path.relative(srcRoot, full));
            }
          }
        }
      }
    }
    walk(srcRoot);
    expect(missing).toEqual([]);
  });
});
