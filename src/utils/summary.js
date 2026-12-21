import { formatDateID, isDueSoon, isOverdue, offsetDate } from './format.js';
import {
  getTaskStatusLabel,
  isActiveTaskStatus,
  STATUS_META,
  STATUS_ORDER,
  TASK_STATUS,
} from './taskStatus.js';

export { STATUS_META, STATUS_ORDER };

export function getMemberTaskStats(memberId, tasks) {
  const activeTasks = tasks.filter(
    (t) => t.assigneeId === memberId && isActiveTaskStatus(t.status)
  );
  const doneTasks = tasks.filter(
    (t) => t.assigneeId === memberId && t.status === TASK_STATUS.DONE
  );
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
  const done = scoped.filter((t) => t.status === TASK_STATUS.DONE).length;
  const active = total - done;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const isCompleted = total > 0 && done === total;
  const status = isCompleted ? 'completed' : 'active';
  const statusLabel = isCompleted ? 'Selesai' : 'Aktif';
  return { total, done, active, percent, isCompleted, status, statusLabel };
}

/**
 * Menghitung ringkasan dampak penghapusan proyek secara dinamis (QA-009).
 */
export function getProjectDeletionSummary(project, tasks = []) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const scoped = project?.id ? safeTasks.filter((t) => t.projectId === project.id) : [];
  const totalTasks = scoped.length;
  const doneTasks = scoped.filter((t) => t.status === TASK_STATUS.DONE).length;
  const activeTasks = scoped.filter((t) => isActiveTaskStatus(t.status)).length;
  let attachmentCount = 0;
  let fileAttachmentCount = 0;
  scoped.forEach((task) => {
    const atts = Array.isArray(task.attachments) ? task.attachments : [];
    attachmentCount += atts.length;
    fileAttachmentCount += atts.filter((att) => att?.kind === 'file').length;
  });

  return {
    projectName: project?.name || '',
    totalTasks,
    activeTasks,
    doneTasks,
    attachmentCount,
    fileAttachmentCount,
  };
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
  const done = scopedTasks.filter((t) => t.status === TASK_STATUS.DONE).length;
  const active = total - done;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  const overdueTasks = scopedTasks.filter((t) => isOverdue(t.dueDate, t.status));
  const blockedTasks = scopedTasks.filter(
    (t) => t.status !== TASK_STATUS.DONE && t.blocked === true
  );

  const projectStatuses = targetProjects.map((p) => getProjectProgress(p.id, tasks));
  const completedProjectCount = projectStatuses.filter((p) => p.isCompleted).length;
  const activeProjectCount = targetProjects.length - completedProjectCount;

  const singleProjectStatus =
    selectedProjectId !== 'all' && targetProjects[0]
      ? getProjectProgress(targetProjects[0].id, tasks).statusLabel
      : null;

  const scopeLabel =
    selectedProjectId === 'all'
      ? completedProjectCount > 0
        ? `seluruh proyek (${activeProjectCount} aktif, ${completedProjectCount} selesai)`
        : `seluruh proyek (${projects.length} proyek aktif)`
      : `${targetProjects[0]?.name || 'Proyek terpilih'}${singleProjectStatus ? ` (${singleProjectStatus})` : ''}`;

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

  const blockedLines =
    blockedTasks.length > 0
      ? blockedTasks.map(
          (t) =>
            `- "${t.title}" (Penanggung jawab: ${
              memberMap.get(t.assigneeId)?.name || '-'
            }, alasan: ${t.blockerReason || 'Sedang terhambat'})`
        )
      : ['- Tidak ada tugas yang terhambat.'];

  const lines = [
    `RINGKASAN PROGRES TIM — SELARAS`,
    `Cakupan: ${scopeLabel}`,
    `Tanggal Rekap: ${formatDateID(offsetDate(0))}`,
    ``,
    `1. Progres Tugas:`,
    `- Total ${total} tugas: ${done} selesai (${percent}%), ${active} masih aktif, ${blockedTasks.length} terhambat.`,
    ``,
    `2. Tugas Lewat Tenggat (${overdueTasks.length}):`,
    ...overdueLines,
    ``,
    `3. Tugas Terhambat (${blockedTasks.length}):`,
    ...blockedLines,
    ``,
    `4. Pembagian Tugas Tim:`,
    ...memberLines,
  ];

  return {
    scopeLabel,
    stats: {
      projectCount: targetProjects.length,
      activeProjectCount,
      completedProjectCount,
      total,
      done,
      active,
      percent,
      overdueCount: overdueTasks.length,
      blockedCount: blockedTasks.length,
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
    'Hambatan',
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
    const blockerText =
      task.status !== TASK_STATUS.DONE && task.blocked === true
        ? `Terhambat: ${task.blockerReason || 'Perlu koordinasi'}`
        : '-';
    const dueNote = isOverdue(task.dueDate, task.status)
      ? 'Lewat Tenggat'
      : isDueSoon(task.dueDate, task.status, 3)
        ? 'Tenggat Dekat'
        : task.status === TASK_STATUS.DONE
          ? 'Selesai'
          : 'Sesuai Jadwal';

    return [
      task.title,
      proj?.name || '-',
      owner?.name || '-',
      owner?.title || '-',
      getTaskStatusLabel(task.status),
      blockerText,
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
