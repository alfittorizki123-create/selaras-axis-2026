import { offsetDate } from './format.js';

/**
 * Validasi pembaruan status hambatan (blocker) pada tugas.
 * Jika blocked === true, alasan hambatan wajib minimal 5 karakter setelah trim.
 * @param {boolean} blocked
 * @param {string} blockerReason
 */
export function validateBlockerUpdate(blocked, blockerReason) {
  const isBlocked = Boolean(blocked);
  const trimmed = typeof blockerReason === 'string' ? blockerReason.trim() : '';

  if (isBlocked && trimmed.length < 5) {
    return {
      valid: false,
      error: 'Alasan hambatan wajib diisi minimal 5 karakter.',
    };
  }

  return {
    valid: true,
    normalizedReason: isBlocked ? trimmed : '',
  };
}

/**
 * Mengecek apakah tugas boleh diselesaikan ('done').
 * Ditolak jika tugas sedang terhambat (blocked) atau memiliki prasyarat (dependencies) yang belum 'done'.
 * @param {object} task
 * @param {Array} allTasks
 */
export function canCompleteTask(task, allTasks = []) {
  if (!task || typeof task !== 'object') {
    return {
      allowed: false,
      blockingTaskIds: [],
      reason: 'Tugas tidak ditemukan.',
    };
  }

  if (task.blocked === true) {
    return {
      allowed: false,
      blockingTaskIds: [],
      reason: 'Tugas sedang terhambat. Selesaikan hambatan terlebih dahulu.',
    };
  }

  const safeTasks = Array.isArray(allTasks) ? allTasks : [];
  const taskMap = new Map(safeTasks.map((t) => [t.id, t]));
  const deps = Array.isArray(task.dependencies) ? task.dependencies : [];

  const blockingTaskIds = deps.filter((depId) => {
    const depTask = taskMap.get(depId);
    return depTask && depTask.status !== 'done';
  });

  if (blockingTaskIds.length > 0) {
    return {
      allowed: false,
      blockingTaskIds,
      reason: 'Menunggu tugas prasyarat selesai terlebih dahulu.',
    };
  }

  return {
    allowed: true,
    blockingTaskIds: [],
  };
}

/**
 * Memvalidasi daftar ID prasyarat (dependencies) agar bebas self-dependency dan circular dependency.
 * @param {string} taskId
 * @param {string[]} depIds
 * @param {Array} allTasks
 */
export function validateDependencies(taskId, depIds = [], allTasks = []) {
  const safeDeps = Array.isArray(depIds)
    ? [...new Set(depIds.filter((id) => typeof id === 'string' && id.trim()))]
    : [];

  if (safeDeps.includes(taskId)) {
    return {
      valid: false,
      error: 'Tugas tidak dapat bergantung pada dirinya sendiri.',
    };
  }

  const safeTasks = Array.isArray(allTasks) ? allTasks : [];
  const taskMap = new Map(safeTasks.map((t) => [t.id, t]));

  // Cek circular dependency langsung maupun transitif dari tiap prasyarat
  const hasCycleToSelf = (startId) => {
    const visited = new Set();
    const stack = [startId];
    while (stack.length > 0) {
      const currentId = stack.pop();
      if (currentId === taskId) return true;
      if (visited.has(currentId)) continue;
      visited.add(currentId);
      const currentTask = taskMap.get(currentId);
      const nextDeps = Array.isArray(currentTask?.dependencies) ? currentTask.dependencies : [];
      for (const nextId of nextDeps) {
        if (!visited.has(nextId)) {
          stack.push(nextId);
        }
      }
    }
    return false;
  };

  for (const depId of safeDeps) {
    if (hasCycleToSelf(depId)) {
      return {
        valid: false,
        error: 'Ketergantungan melingkar terdeteksi antar tugas.',
      };
    }
  }

  return {
    valid: true,
    normalizedDependencies: safeDeps,
  };
}

/**
 * Mengevaluasi Capacity Soft Guard saat menugaskan atau mengalihkan tugas ke anggota.
 * @param {string} assigneeId
 * @param {Array} tasks
 * @param {string} [referenceDateISO]
 * @param {string|null} [excludeTaskId]
 */
export function evaluateCapacityGuard(
  assigneeId,
  tasks = [],
  referenceDateISO = offsetDate(0),
  excludeTaskId = null
) {
  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const activeTasks = safeTasks.filter(
    (t) =>
      t &&
      t.assigneeId === assigneeId &&
      t.status !== 'done' &&
      (excludeTaskId === null || t.id !== excludeTaskId)
  );

  const activeCount = activeTasks.length;
  const overdueCount = activeTasks.filter(
    (t) => typeof t.dueDate === 'string' && t.dueDate.trim() !== '' && t.dueDate < referenceDateISO
  ).length;
  const projectedActive = activeCount + 1;
  const isOverloaded = projectedActive >= 4 || overdueCount > 0;

  return {
    isOverloaded,
    level: isOverloaded ? 'warning' : 'safe',
    activeCount,
    projectedActive,
    overdueCount,
  };
}

/**
 * Memvalidasi agar tenggat tugas tidak melewati tenggat proyek induknya.
 * @param {string} taskDueDateISO
 * @param {string} projectDeadlineISO
 */
export function validateTaskDueDateAgainstProject(taskDueDateISO, projectDeadlineISO) {
  if (!taskDueDateISO || !projectDeadlineISO) {
    return { isExceeding: false, message: null };
  }

  if (taskDueDateISO > projectDeadlineISO) {
    return {
      isExceeding: true,
      message: `Tenggat tugas melewati tenggat proyek (${projectDeadlineISO}).`,
    };
  }

  return { isExceeding: false, message: null };
}
