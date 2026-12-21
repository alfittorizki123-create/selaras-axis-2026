import { describe, expect, it } from 'vitest';
import { buildUserNotifications } from '../../src/utils/notifications.js';
import { buildLaporanXlsxBytes } from '../../src/utils/xlsxExport.js';

describe('ROLE-001..005 Regression Tests — Notifications & Role Rules', () => {
  const lead = { id: 'm-1', name: 'Nadia Pratama', role: 'lead' };
  const siti = { id: 'm-3', name: 'Siti Rahma', role: 'member' };
  const dina = { id: 'm-5', name: 'Dina Lestari', role: 'member' };
  const raka = { id: 'm-2', name: 'Raka Wijaya', role: 'member' };
  const members = [lead, raka, siti, dina];
  const projects = [{ id: 'p-1', name: 'Peluncuran Website' }];

  it('ROLE-004: pengalihan tugas mengirim notifikasi personal ke pemilik lama dan penerima baru tanpa duplikasi', () => {
    const tasks = [
      {
        id: 't-10',
        projectId: 'p-1',
        title: 'Desain Landing Page',
        assigneeId: 'm-5',
        status: 'in_progress',
        dueDate: '2026-12-30',
      },
    ];
    const activities = [
      {
        id: 'act-reassign-1',
        actorId: 'm-1',
        projectId: 'p-1',
        taskId: 't-10',
        targetMemberId: 'm-5',
        previousAssigneeId: 'm-3',
        taskTitle: 'Desain Landing Page',
        newAssigneeName: 'Dina Lestari',
        actorName: 'Nadia Pratama',
        kind: 'task_reassigned',
        message: 'Nadia Pratama mengalihkan "Desain Landing Page" dari Siti Rahma ke Dina Lestari.',
        timestamp: '2026-12-21T10:00:00Z',
      },
    ];

    const sitiNotif = buildUserNotifications({ activeUser: siti, tasks, projects, members, activities });
    const dinaNotif = buildUserNotifications({ activeUser: dina, tasks, projects, members, activities });
    const rakaNotif = buildUserNotifications({ activeUser: raka, tasks, projects, members, activities });

    // Pemilik lama (Siti) menerima notifikasi personal pengalihan
    const sitiItem = sitiNotif.personal.find((n) => n.key === 'act:act-reassign-1:from');
    expect(sitiItem).toBeTruthy();
    expect(sitiItem.title).toContain('Desain Landing Page');
    expect(sitiItem.title).toContain('telah dialihkan dari Anda kepada Dina Lestari oleh Nadia Pratama');

    // Penerima baru (Dina) menerima notifikasi personal penugasan
    const dinaItem = dinaNotif.personal.find((n) => n.key === 'act:act-reassign-1');
    expect(dinaItem).toBeTruthy();
    expect(dinaItem.taskId).toBe('t-10');

    // Anggota tidak terkait (Raka) tidak menerima notifikasi personal
    expect(rakaNotif.personal.some((n) => n.key.includes('act-reassign-1'))).toBe(false);

    // Tidak ada duplikasi saat dipanggil ulang (simulasi refresh)
    const sitiRefresh = buildUserNotifications({ activeUser: siti, tasks, projects, members, activities });
    expect(sitiRefresh.personal.filter((n) => n.key === 'act:act-reassign-1:from')).toHaveLength(1);
  });

  it('ROLE-005: perubahan role mengirim notifikasi personal hanya ke pengguna terkait dan tidak saat hanya profil berubah', () => {
    const activities = [
      {
        id: 'act-role-up',
        actorId: 'm-1',
        targetMemberId: 'm-2',
        kind: 'role_changed',
        newRole: 'lead',
        actorName: 'Nadia Pratama',
        message: 'Nadia Pratama memperbarui profil anggota Raka Wijaya (Produk & Konten — Peran: Lead).',
        timestamp: '2026-12-21T10:05:00Z',
      },
      {
        id: 'act-role-down',
        actorId: 'm-1',
        targetMemberId: 'm-3',
        kind: 'role_changed',
        newRole: 'member',
        actorName: 'Nadia Pratama',
        message: 'Nadia Pratama memperbarui profil anggota Siti Rahma (Desain — Peran: Anggota).',
        timestamp: '2026-12-21T10:06:00Z',
      },
      {
        id: 'act-profile-only',
        actorId: 'm-1',
        message: 'Nadia Pratama memperbarui profil anggota Dina Lestari (Riset Senior).',
        timestamp: '2026-12-21T10:07:00Z',
      },
    ];

    const rakaNotif = buildUserNotifications({ activeUser: raka, tasks: [], projects, members, activities });
    const sitiNotif = buildUserNotifications({ activeUser: siti, tasks: [], projects, members, activities });
    const dinaNotif = buildUserNotifications({ activeUser: dina, tasks: [], projects, members, activities });

    expect(rakaNotif.personal.some((n) => n.title === 'Peran Anda telah diubah menjadi Lead.')).toBe(true);
    expect(rakaNotif.personal.some((n) => n.key === 'act:act-role-down')).toBe(false);

    expect(sitiNotif.personal.some((n) => n.title === 'Peran Anda telah diubah menjadi Anggota.')).toBe(true);
    expect(sitiNotif.personal.some((n) => n.key === 'act:act-role-up')).toBe(false);

    // Dina hanya diubah jabatannya, bukan rolenya -> tidak ada notifikasi personal perubahan peran
    expect(dinaNotif.personal.some((n) => n.badge === 'Perubahan Peran')).toBe(false);
  });

  it('ROLE-005: penghapusan tugas mengirim notifikasi personal ke pemegang tugas dengan taskId null (aman)', () => {
    const activities = [
      {
        id: 'act-del-1',
        actorId: 'm-1',
        projectId: 'p-1',
        taskId: 't-deleted',
        targetMemberId: 'm-3',
        kind: 'task_deleted',
        taskTitle: 'Desain Landing Page',
        actorName: 'Nadia Pratama',
        message: 'Nadia Pratama menghapus tugas "Desain Landing Page".',
        timestamp: '2026-12-21T11:00:00Z',
      },
    ];

    const sitiNotif = buildUserNotifications({ activeUser: siti, tasks: [], projects, members, activities });
    const rakaNotif = buildUserNotifications({ activeUser: raka, tasks: [], projects, members, activities });

    const delItem = sitiNotif.personal.find((n) => n.key === 'act:act-del-1');
    expect(delItem).toBeTruthy();
    expect(delItem.badge).toBe('Tugas Dihapus');
    expect(delItem.title).toBe(
      'Tugas "Desain Landing Page" yang ditugaskan kepada Anda telah dihapus oleh Nadia Pratama.'
    );
    expect(delItem.taskId).toBeNull();
    expect(delItem.taskDeleted).toBe(true);

    // Anggota lain tidak menerima notifikasi personal tugas yang dihapus milik Siti
    expect(rakaNotif.personal.some((n) => n.key === 'act:act-del-1')).toBe(false);
  });

  it('ROLE-001: laporan Excel tetap dapat dibangun untuk Member', () => {
    const bytes = buildLaporanXlsxBytes({
      projects,
      members,
      tasks: [
        {
          id: 't-1',
          projectId: 'p-1',
          title: 'Tugas Operasional',
          assigneeId: 'm-2',
          status: 'todo',
          dueDate: '2026-12-29',
        },
      ],
    });
    expect(bytes).toBeInstanceOf(Uint8Array);
    expect(bytes.byteLength).toBeGreaterThan(500);
  });
});
