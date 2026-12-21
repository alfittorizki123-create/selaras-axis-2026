export const TASK_STATUS = {
  TODO: 'todo',
  IN_PROGRESS: 'in_progress',
  DONE: 'done',
};

export const STATUS_META = {
  todo: { label: 'Belum Dimulai' },
  in_progress: { label: 'Sedang Dikerjakan' },
  done: { label: 'Selesai' },
};

export const STATUS_ORDER = [
  TASK_STATUS.TODO,
  TASK_STATUS.IN_PROGRESS,
  TASK_STATUS.DONE,
];

const VALID_STATUS_SET = new Set(STATUS_ORDER);

export function isValidTaskStatus(status) {
  return typeof status === 'string' && VALID_STATUS_SET.has(status);
}

export function isActiveTaskStatus(status) {
  return status !== TASK_STATUS.DONE;
}

export function getTaskStatusLabel(status) {
  if (status === TASK_STATUS.DONE) return STATUS_META.done.label;
  if (status === TASK_STATUS.IN_PROGRESS) return STATUS_META.in_progress.label;
  if (status === TASK_STATUS.TODO) return STATUS_META.todo.label;
  if (status === 'active') return 'Aktif';
  return STATUS_META.todo.label;
}

/**
 * Migrasi status tugas lama ('active'/'done') ke skema 3 status secara idempotent.
 * - 'todo', 'in_progress', 'done' dipertahankan apa adanya.
 * - 'active' lama -> 'in_progress' HANYA jika ada sub-tugas yang sudah dicentang
 *   atau bukti eksplisit startedAt; komentar/lampiran/blocked saja -> 'todo'.
 */
export function migrateTaskStatus(task) {
  const rawStatus = task?.status;
  if (isValidTaskStatus(rawStatus)) {
    return rawStatus;
  }
  if (rawStatus === 'active') {
    const subtasks = Array.isArray(task?.subtasks) ? task.subtasks : [];
    const hasCheckedSubtask = subtasks.some((s) => Boolean(s?.done));
    const hasExplicitStartedAt =
      typeof task?.startedAt === 'string' && task.startedAt.trim().length > 0;
    return hasCheckedSubtask || hasExplicitStartedAt
      ? TASK_STATUS.IN_PROGRESS
      : TASK_STATUS.TODO;
  }
  return TASK_STATUS.TODO;
}

/**
 * Menentukan status langkah berikutnya untuk aksi cepat 1-klik / swipe:
 * todo -> in_progress -> done, dan done -> in_progress (reopen).
 */
export function getNextTaskStatus(currentStatus) {
  if (currentStatus === TASK_STATUS.DONE) return TASK_STATUS.IN_PROGRESS;
  if (currentStatus === TASK_STATUS.TODO) return TASK_STATUS.IN_PROGRESS;
  return TASK_STATUS.DONE;
}
