import { formatDateID, isDueSoon, isOverdue, offsetDate } from './format.js';

export const STATUS_META = {
  active: { id: 'active', label: 'Aktif' },
  done: { id: 'done', label: 'Selesai' },
};

export const STATUS_ORDER = ['active', 'done'];

export function getMemberTaskStats(memberId, tasks) {
  const activeTasks = tasks.filter((t) => t.assigneeId === memberId && t.status === 'active');
  const doneTasks = tasks.filter((t) => t.assigneeId === memberId && t.status === 'done');
  const overdueTasks = activeTasks.filter((t) => isOverdue(t.dueDate, t.status));

  return {
    activeCount: activeTasks.length,
    doneCount: doneTasks.length,
    overdueCount: overdueTasks.length,
    activeTasks,
  };
}

export function getProjectProgress(projectId, tasks) {
  const scoped = tasks.filter((t) => t.projectId === projectId);
  const total = scoped.length;
  const done = scoped.filter((t) => t.status === 'done').length;
  const active = total - done;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { total, done, active, percent };
}

export function buildTeamSummary({ projects, members, tasks, selectedProjectId = 'all' }) {
  const targetProjects =
    selectedProjectId === 'all'
      ? projects
      : projects.filter((p) => p.id === selectedProjectId);

  const scopedTasks =
    selectedProjectId === 'all'
      ? tasks
      : tasks.filter((t) => t.projectId === selectedProjectId);

  const total = scopedTasks.length;
  const done = scopedTasks.filter((t) => t.status === 'done').length;
  const active = total - done;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const overdueTasks = scopedTasks.filter((t) => isOverdue(t.dueDate, t.status));

  const scopeLabel =
    selectedProjectId === 'all'
      ? `seluruh proyek (${projects.length} proyek aktif)`
      : targetProjects[0]?.name || 'Proyek terpilih';

  const memberMap = new Map(members.map((m) => [m.id, m]));

  const memberLines = members.map((m) => {
    const stat = getMemberTaskStats(m.id, scopedTasks);
    return `- ${m.name} (${m.title}): ${stat.activeCount} tugas aktif, ${stat.doneCount} selesai`;
  });

  const overdueLines =
    overdueTasks.length > 0
      ? overdueTasks.map(
          (t) =>
            `- "${t.title}" (Penanggung jawab: ${
              memberMap.get(t.assigneeId)?.name || '-'
            }, tenggat ${formatDateID(t.dueDate)})`
        )
      : ['- Tidak ada tugas yang melewati tenggat.'];

  const lines = [
    `RINGKASAN PROGRES TIM — SELARAS`,
    `Cakupan: ${scopeLabel}`,
    `Tanggal Rekap: ${formatDateID(offsetDate(0))}`,
    ``,
    `1. Progres Tugas:`,
    `- Total ${total} tugas: ${done} selesai (${percent}%), ${active} masih aktif.`,
    ``,
    `2. Tugas Lewat Tenggat (${overdueTasks.length}):`,
    ...overdueLines,
    ``,
    `3. Pembagian Tugas Tim:`,
    ...memberLines,
  ];

  return {
    scopeLabel,
    stats: {
      projectCount: targetProjects.length,
      total,
      done,
      active,
      percent,
      overdueCount: overdueTasks.length,
    },
    plainText: lines.join('\n'),
  };
}

function escapeCsvCell(value) {
  let raw = String(value ?? '');
  if (raw !== '-' && /^[\s]*[=+\-@\t\r]/.test(raw)) {
    raw = `'${raw}`;
  }
  if (/[",\r\n]/.test(raw)) {
    return `"${raw.replace(/"/g, '""')}"`;
  }
  return raw;
}

/**
 * Membangun konten CSV ber-BOM UTF-8 agar kolom & karakter terbaca rapi di Excel.
 */
export function buildTasksCsv({ projects, members, tasks, selectedProjectId = 'all' }) {
  const scopedTasks =
    selectedProjectId === 'all'
      ? tasks
      : tasks.filter((t) => t.projectId === selectedProjectId);

  const projectMap = new Map(projects.map((p) => [p.id, p]));
  const memberMap = new Map(members.map((m) => [m.id, m]));

  const headers = [
    'Judul Tugas',
    'Proyek',
    'Penanggung Jawab',
    'Jabatan',
    'Status',
    'Progres Sub-tugas',
    'Tenggat',
    'Keterangan Tenggat',
    'Jumlah Lampiran',
    'Jumlah Komentar',
  ];

  const rows = scopedTasks.map((task) => {
    const proj = projectMap.get(task.projectId);
    const owner = memberMap.get(task.assigneeId);
    const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subDone = subs.filter((s) => s.done).length;
    const subSummary = subs.length > 0 ? `${subDone}/${subs.length}` : '-';
    const dueNote = isOverdue(task.dueDate, task.status)
      ? 'Lewat Tenggat'
      : isDueSoon(task.dueDate, task.status, 3)
        ? 'Tenggat Dekat'
        : task.status === 'done'
          ? 'Selesai'
          : 'Sesuai Jadwal';

    return [
      task.title,
      proj?.name || '-',
      owner?.name || '-',
      owner?.title || '-',
      task.status === 'done' ? 'Selesai' : 'Aktif',
      subSummary,
      task.dueDate || '-',
      dueNote,
      Array.isArray(task.attachments) ? task.attachments.length : 0,
      Array.isArray(task.comments) ? task.comments.length : 0,
    ];
  });

  const csvBody = [headers, ...rows]
    .map((row) => row.map(escapeCsvCell).join(','))
    .join('\r\n');

  return `\uFEFF${csvBody}`;
}
