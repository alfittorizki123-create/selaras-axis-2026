import { offsetDate } from './format.js';
import { isActiveTaskStatus, TASK_STATUS } from './taskStatus.js';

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
 * Mengecek prasyarat (dependencies) tugas yang belum berstatus 'done'.
 * @param {object} task
 * @param {Array} allTasks
 */
export function getUnmetDependencies(task, allTasks = []) {
  if (!task || typeof task !== 'object') {
    return { waiting: false, blockingTaskIds: [], blockingTaskTitles: [] };
  }
  const safeTasks = Array.isArray(allTasks) ? allTasks : [];
  const taskMap = new Map(safeTasks.map((t) => [t.id, t]));
  const deps = Array.isArray(task.dependencies) ? task.dependencies : [];

  const blockingTasks = deps
    .map((depId) => taskMap.get(depId))
    .filter((depTask) => depTask && depTask.status !== TASK_STATUS.DONE);

  return {
    waiting: blockingTasks.length > 0,
    blockingTaskIds: blockingTasks.map((t) => t.id),
    blockingTaskTitles: blockingTasks.map((t) => t.title || t.id),
  };
}

/**
 * Mengecek apakah tugas boleh mulai dikerjakan ('in_progress').
 * Ditolak jika masih terdapat prasyarat yang belum 'done'.
 */
export function canStartTask(task, allTasks = []) {
  if (!task || typeof task !== 'object') {
    return {
      allowed: false,
      blockingTaskIds: [],
      reason: 'Tugas tidak ditemukan.',
    };
  }

  const unmet = getUnmetDependencies(task, allTasks);
  if (unmet.waiting) {
    return {
      allowed: false,
      blockingTaskIds: unmet.blockingTaskIds,
      reason: `Menunggu tugas prasyarat selesai sebelum memulai: ${unmet.blockingTaskTitles.join(', ')}.`,
    };
  }

  return {
    allowed: true,
    blockingTaskIds: [],
  };
}

/**
 * Mengecek apakah tugas boleh diselesaikan ('done').
 * Ditolak jika tugas sedang terhambat (blocked) atau memiliki prasyarat belum 'done'.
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

  const unmet = getUnmetDependencies(task, allTasks);
  if (unmet.waiting) {
    return {
      allowed: false,
      blockingTaskIds: unmet.blockingTaskIds,
      reason: 'Menunggu tugas prasyarat selesai terlebih dahulu.',
    };
  }

  return {
    allowed: true,
    blockingTaskIds: [],
  };
}

/**
 * Mengecek apakah tugas yang sudah 'done' boleh dibuka kembali (reopen ke 'in_progress').
 * Ditolak jika ada tugas turunan yang bergantung padanya dan sudah berstatus 'done'.
 */
export function canReopenTask(taskId, allTasks = []) {
  const safeTasks = Array.isArray(allTasks) ? allTasks : [];
  const blockingDependents = safeTasks.filter(
    (t) =>
      t &&
      t.id !== taskId &&
      t.status === TASK_STATUS.DONE &&
      Array.isArray(t.dependencies) &&
      t.dependencies.includes(taskId)
  );

  if (blockingDependents.length > 0) {
    const titles = blockingDependents.map((t) => `"${t.title || t.id}"`);
    return {
      allowed: false,
      dependentTaskIds: blockingDependents.map((t) => t.id),
      dependentTaskTitles: blockingDependents.map((t) => t.title || t.id),
      reason: `Tidak dapat membuka kembali tugas ini karena tugas turunan sudah selesai: ${titles.join(', ')}.`,
    };
  }

  return {
    allowed: true,
    dependentTaskIds: [],
    dependentTaskTitles: [],
  };
}

/**
 * Memvalidasi daftar ID prasyarat agar bebas self-dependency,
 * lintas proyek, dan circular dependency.
 */
export function validateDependencies(taskId, depIds = [], allTasks = [], projectId = null) {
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
  const ownerTask = taskMap.get(taskId);
  const resolvedProjectId =
    typeof projectId === 'string' && projectId.trim()
      ? projectId
      : typeof ownerTask?.projectId === 'string' && ownerTask.projectId.trim()
        ? ownerTask.projectId
        : null;

  if (resolvedProjectId) {
    for (const depId of safeDeps) {
      const depTask = taskMap.get(depId);
      if (depTask && depTask.projectId && depTask.projectId !== resolvedProjectId) {
        return {
          valid: false,
          error: 'Prasyarat hanya dapat dipilih dari tugas dalam proyek yang sama.',
        };
      }
    }
  }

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
 * Mengevaluasi Capacity Soft Guard saat menugaskan atau mengalihkan satu tugas.
 * Memisahkan peringatan beban kerja padat vs tugas lewat tenggat.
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
      isActiveTaskStatus(t.status) &&
      (excludeTaskId === null || t.id !== excludeTaskId)
  );

  const activeCount = activeTasks.length;
  const overdueCount = activeTasks.filter(
    (t) => typeof t.dueDate === 'string' && t.dueDate.trim() !== '' && t.dueDate < referenceDateISO
  ).length;
  const projectedActive = activeCount + 1;
  const isWorkloadHeavy = projectedActive >= 4;
  const hasOverdueTasks = overdueCount > 0;
  const isOverloaded = isWorkloadHeavy || hasOverdueTasks;

  const warnings = [];
  if (isWorkloadHeavy) {
    warnings.push({
      code: 'heavy_workload',
      message: `Beban kerja padat: akan memegang ${projectedActive} tugas aktif.`,
    });
  }
  if (hasOverdueTasks) {
    warnings.push({
      code: 'overdue_tasks',
      message: `Perhatian tenggat: masih memiliki ${overdueCount} tugas melewati tenggat.`,
    });
  }

  return {
    isOverloaded,
    isWorkloadHeavy,
    hasOverdueTasks,
    warnings,
    level: isOverloaded ? 'warning' : 'safe',
    activeCount,
    projectedActive,
    overdueCount,
  };
}

/**
 * Memvalidasi agar tenggat tugas tidak melewati tenggat proyek induknya.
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

/**
 * Memvalidasi perubahan tenggat proyek terhadap seluruh tugas yang sudah ada di proyek tersebut.
 */
export function validateProjectDeadlineChange(projectId, nextDeadlineISO, allTasks = []) {
  if (!projectId || !nextDeadlineISO) {
    return { valid: true, conflictingTasks: [], error: null };
  }

  const safeTasks = Array.isArray(allTasks) ? allTasks : [];
  const conflictingTasks = safeTasks.filter(
    (t) =>
      t &&
      t.projectId === projectId &&
      typeof t.dueDate === 'string' &&
      t.dueDate.trim() !== '' &&
      t.dueDate > nextDeadlineISO
  );

  if (conflictingTasks.length > 0) {
    const previewNames = conflictingTasks
      .slice(0, 3)
      .map((t) => `"${t.title}" (${t.dueDate})`)
      .join(', ');
    const moreSuffix =
      conflictingTasks.length > 3 ? ` dan ${conflictingTasks.length - 3} tugas lainnya` : '';
    return {
      valid: false,
      conflictingTasks,
      error: `Tenggat proyek (${nextDeadlineISO}) lebih awal dari ${conflictingTasks.length} tugas: ${previewNames}${moreSuffix}. Sesuaikan tenggat tugas tersebut terlebih dahulu.`,
    };
  }

  return { valid: true, conflictingTasks: [], error: null };
}

/**
 * Mengembalikan true hanya jika tugas aktif sedang terhambat.
 * Tugas yang sudah selesai tidak pernah ditampilkan sebagai terhambat.
 */
export function isTaskBlocked(task) {
  return Boolean(task && task.blocked === true && task.status !== TASK_STATUS.DONE);
}

/**
 * Menghitung sub-tugas yang belum dicentang sebelum tugas diselesaikan (QA-006).
 */
export function getIncompleteSubtasksInfo(task) {
  const subtasks = Array.isArray(task?.subtasks) ? task.subtasks : [];
  const totalCount = subtasks.length;
  if (totalCount === 0) {
    return { hasIncomplete: false, remainingCount: 0, totalCount: 0 };
  }
  const remainingCount = subtasks.filter((s) => !s?.done).length;
  return {
    hasIncomplete: remainingCount > 0,
    remainingCount,
    totalCount,
  };
}

/**
 * Mengevaluasi proyeksi kapasitas untuk pengalihan massal (QA-004).
 * Tidak menghitung ganda tugas yang sudah dimiliki penerima.
 */
export function evaluateBatchCapacityGuard(
  assigneeId,
  tasksToReassign = [],
  allTasks = [],
  referenceDateISO = offsetDate(0)
) {
  const safeAll = Array.isArray(allTasks) ? allTasks : [];
  const safeSelected = Array.isArray(tasksToReassign) ? tasksToReassign : [];

  const activeOwned = safeAll.filter(
    (t) => t && t.assigneeId === assigneeId && isActiveTaskStatus(t.status)
  );
  const ownedIds = new Set(activeOwned.map((t) => t.id));

  const incomingTasks = safeSelected.filter(
    (t) => t && isActiveTaskStatus(t.status) && t.assigneeId !== assigneeId && !ownedIds.has(t.id)
  );

  const activeCount = activeOwned.length;
  const incomingCount = incomingTasks.length;
  const projectedActive = activeCount + incomingCount;
  const overdueCount = activeOwned.filter(
    (t) => typeof t.dueDate === 'string' && t.dueDate.trim() !== '' && t.dueDate < referenceDateISO
  ).length;

  const isWorkloadHeavy = incomingCount > 0 && projectedActive >= 4;
  const hasOverdueTasks = overdueCount > 0;
  const isOverloaded = isWorkloadHeavy || hasOverdueTasks;

  const warnings = [];
  if (isWorkloadHeavy) {
    warnings.push({
      code: 'heavy_workload',
      message: `Beban kerja padat: akan memegang ${projectedActive} tugas aktif (${activeCount} saat ini + ${incomingCount} dialihkan).`,
    });
  }
  if (hasOverdueTasks) {
    warnings.push({
      code: 'overdue_tasks',
      message: `Perhatian tenggat: masih memiliki ${overdueCount} tugas melewati tenggat.`,
    });
  }

  return {
    activeCount,
    incomingCount,
    projectedActive,
    overdueCount,
    isWorkloadHeavy,
    hasOverdueTasks,
    isOverloaded,
    level: isOverloaded ? 'warning' : 'safe',
    warnings,
  };
}
