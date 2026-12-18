import { offsetDate } from '../../utils/format.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtc(isoDate) {
  if (typeof isoDate !== 'string' || !isoDate.trim()) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }
  return Date.UTC(year, month - 1, day);
}

function diffDaysIso(targetIso, referenceIso) {
  const targetUtc = parseIsoDateUtc(targetIso);
  const refUtc = parseIsoDateUtc(referenceIso);
  if (targetUtc === null || refUtc === null) return null;
  return Math.round((targetUtc - refUtc) / MS_PER_DAY);
}

/**
 * Membatasi level zoom kanvas Peta Proses antara 50% dan 150%.
 * @param {number} level
 * @returns {number}
 */
export function clampZoom(level) {
  const numeric = Number(level);
  if (!Number.isFinite(numeric)) return 100;
  return Math.min(150, Math.max(50, Math.round(numeric)));
}

/**
 * Menentukan warna status 5-tier secara deterministik berdasarkan prioritas:
 * green (done) -> red (blocked / overdue) -> yellow (<= 2 hari) -> blue (in_progress / review / active) -> gray (todo).
 * @param {object} task
 * @param {string} [referenceDateISO]
 * @returns {'green' | 'red' | 'yellow' | 'blue' | 'gray'}
 */
export function resolveNodeStatusColor(task, referenceDateISO = offsetDate(0)) {
  if (!task || typeof task !== 'object') return 'gray';

  const status = String(task.status || '').toLowerCase();
  if (status === 'done') {
    return 'green';
  }

  const diffDays = diffDaysIso(task.dueDate, referenceDateISO);
  if (task.blocked === true || (diffDays !== null && diffDays < 0)) {
    return 'red';
  }

  if (diffDays !== null && diffDays >= 0 && diffDays <= 2) {
    return 'yellow';
  }

  if (status === 'in_progress' || status === 'review') {
    return 'blue';
  }

  if (status === 'active') {
    return resolveStageKey(task) === 'todo' ? 'gray' : 'blue';
  }

  return 'gray';
}

function resolveStageKey(task) {
  const status = String(task?.status || '').toLowerCase();
  if (status === 'done') return 'done';
  if (status === 'review') return 'review';
  if (status === 'in_progress') return 'in_progress';
  if (status === 'todo') return 'todo';

  // Pemetaan adaptif untuk tugas SELARAS ('active') berdasarkan progres sub-tugas
  const subtasks = Array.isArray(task?.subtasks) ? task.subtasks : [];
  if (subtasks.length > 0) {
    const doneSub = subtasks.filter((s) => s?.done).length;
    if (doneSub === 0) return 'todo';
    if (doneSub === subtasks.length) return 'review';
  }

  return 'in_progress';
}

const STAGE_DEFINITIONS = [
  { id: 'todo', label: 'Stage 1 · Belum Mulai', order: 1 },
  { id: 'in_progress', label: 'Stage 2 · Sedang Dikerjakan', order: 2 },
  { id: 'review', label: 'Stage 3 · Tinjauan & Finalisasi', order: 3 },
  { id: 'done', label: 'Stage 4 · Selesai', order: 4 },
];

/**
 * Membangun struktur pohon 4-Stage Process Genealogy Tree dari daftar tugas & proyek.
 * @param {Array} tasks
 * @param {object|null} project
 * @param {string} [referenceDateISO]
 */
export function buildProcessTree(tasks = [], project = null, referenceDateISO = offsetDate(0)) {
  const safeTasks = Array.isArray(tasks)
    ? tasks.filter((t) => t && typeof t === 'object')
    : [];
  const totalTasks = safeTasks.length;
  const doneCount = safeTasks.filter((t) => String(t.status || '').toLowerCase() === 'done').length;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((doneCount / totalTasks) * 100);

  const stageBuckets = new Map(
    STAGE_DEFINITIONS.map((def) => [def.id, { ...def, nodes: [] }])
  );

  for (const task of safeTasks) {
    const stageKey = resolveStageKey(task);
    const bucket = stageBuckets.get(stageKey) || stageBuckets.get('in_progress');
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subtasksDone = subtasks.filter((s) => s?.done).length;

    bucket.nodes.push({
      id: task.id,
      title: task.title,
      status: task.status,
      colorToken: resolveNodeStatusColor(task, referenceDateISO),
      assigneeId: task.assigneeId || '',
      dueDate: task.dueDate || '',
      projectId: task.projectId || '',
      subtasksDone,
      subtasksTotal: subtasks.length,
    });
  }

  return {
    root: {
      name: project?.name || 'Semua Proyek Aktif',
      totalTasks,
      doneCount,
      progressPercent,
    },
    stages: STAGE_DEFINITIONS.map((def) => stageBuckets.get(def.id)),
  };
}
