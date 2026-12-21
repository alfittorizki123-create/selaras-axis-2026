import { describe, expect, it } from 'vitest';
import { parseRouteFromHash } from '../../src/App.jsx';
import {
  getInvolvedProjectMembers,
  getProjectRelatedActivities,
} from '../../src/pages/ProjectDetailPage.jsx';

describe('UX-001 Detail Proyek — Routing & Helper Regression Tests', () => {
  describe('parseRouteFromHash', () => {
    it('mem-parsing daftar proyek, detail proyek, dan tab aktif dengan tepat', () => {
      expect(parseRouteFromHash('#/proyek')).toEqual({
        page: 'proyek',
        projectDetailId: null,
        projectTab: 'ringkasan',
      });

      expect(parseRouteFromHash('#/proyek/p-1')).toEqual({
        page: 'proyek',
        projectDetailId: 'p-1',
        projectTab: 'ringkasan',
      });

      expect(parseRouteFromHash('#/proyek/p-1?tab=tugas')).toEqual({
        page: 'proyek',
        projectDetailId: 'p-1',
        projectTab: 'tugas',
      });

      expect(parseRouteFromHash('#/proyek/p-2?tab=proses')).toEqual({
        page: 'proyek',
        projectDetailId: 'p-2',
        projectTab: 'proses',
      });

      expect(parseRouteFromHash('#/proyek/p-3?tab=aktivitas')).toEqual({
        page: 'proyek',
        projectDetailId: 'p-3',
        projectTab: 'aktivitas',
      });
    });

    it('menangani tab tidak valid dan rute tidak dikenal secara aman', () => {
      expect(parseRouteFromHash('#/proyek/p-1?tab=ngawur')).toEqual({
        page: 'proyek',
        projectDetailId: 'p-1',
        projectTab: 'ringkasan',
      });

      expect(parseRouteFromHash('#/tugas')).toEqual({
        page: 'tugas',
        projectDetailId: null,
        projectTab: 'ringkasan',
      });

      expect(parseRouteFromHash('#/tidak-ada')).toEqual({
        page: 'ringkasan',
        projectDetailId: null,
        projectTab: 'ringkasan',
      });
    });
  });

  describe('getInvolvedProjectMembers', () => {
    it('menghitung anggota terlibat secara dinamis dari assigneeId unik tanpa menghitung ganda hambatan', () => {
      const members = [
        { id: 'm-1', name: 'Nadia Pratama', role: 'lead', title: 'Lead' },
        { id: 'm-2', name: 'Raka Wijaya', role: 'member', title: 'Konten' },
        { id: 'm-3', name: 'Siti Rahma', role: 'member', title: 'Desain' },
      ];
      const projectTasks = [
        { id: 't-1', projectId: 'p-1', assigneeId: 'm-2', status: 'in_progress', blocked: true },
        { id: 't-2', projectId: 'p-1', assigneeId: 'm-2', status: 'done', blocked: false },
        { id: 't-3', projectId: 'p-1', assigneeId: 'm-1', status: 'todo', blocked: false },
      ];

      const involved = getInvolvedProjectMembers(projectTasks, members);
      expect(involved).toHaveLength(2);
      expect(involved.some((item) => item.member.id === 'm-3')).toBe(false);

      const raka = involved.find((item) => item.member.id === 'm-2');
      expect(raka.total).toBe(2);
      expect(raka.active).toBe(1);
      expect(raka.done).toBe(1);
      expect(raka.blocked).toBe(1);
    });
  });

  describe('getProjectRelatedActivities', () => {
    it('hanya mengembalikan aktivitas milik proyek aktif dan menolak aktivitas proyek lain atau tanpa relasi', () => {
      const projectTasks = [{ id: 't-10', projectId: 'p-1' }];
      const activities = [
        { id: 'a-1', projectId: 'p-1', taskId: 't-10', message: 'Tugas p-1' },
        { id: 'a-2', projectId: null, taskId: 't-10', message: 'Fallback relasi taskId valid' },
        { id: 'a-3', projectId: 'p-2', taskId: 't-20', message: 'Aktivitas proyek lain' },
        { id: 'a-4', projectId: null, taskId: null, message: 'Aktivitas global tanpa relasi' },
      ];

      const filtered = getProjectRelatedActivities(activities, 'p-1', projectTasks);
      expect(filtered.map((a) => a.id)).toEqual(['a-1', 'a-2']);
    });
  });
});
