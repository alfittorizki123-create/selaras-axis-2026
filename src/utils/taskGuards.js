import { offsetDate } from './format.js';
import { isActiveTaskStatus, TASK_STATUS } from './taskStatus.js';
import { validateMaxLength } from './inputLimits.js';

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
  if (isBlocked) {
    const maxCheck = validateMaxLength(trimmed, 'BLOCKER_REASON');
    if (!maxCheck.ok) {
      return {
        valid: false,
        error: maxCheck.error,
      };
    }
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
 * Ditolak jika ada tugas turunan yang bergantung padanya dan sudah 'done' atau 'in_progress'
 * agar tidak muncul tugas berjalan/selesai dengan prasyarat belum selesai (FLOW-003).
 */
export function canReopenTask(taskId, allTasks = []) {
  const safeTasks = Array.isArray(allTasks) ? allTasks : [];
  const blockingDone = safeTasks.filter(
    (t) =>
      t &&
      t.id !== taskId &&
      t.status === TASK_STATUS.DONE &&
      Array.isArray(t.dependencies) &&
      t.dependencies.includes(taskId)
  );

  if (blockingDone.length > 0) {
    const titles = blockingDone.map((t) => `"${t.title || t.id}"`);
    return {
      allowed: false,
      dependentTaskIds: blockingDone.map((t) => t.id),
      dependentTaskTitles: blockingDone.map((t) => t.title || t.id),
      reason: `Tidak dapat membuka kembali tugas ini karena tugas turunan sudah selesai: ${titles.join(', ')}.`,
    };
  }

  const blockingInProgress = safeTasks.filter(
    (t) =>
      t &&
      t.id !== taskId &&
      t.status === TASK_STATUS.IN_PROGRESS &&
      Array.isArray(t.dependencies) &&
      t.dependencies.includes(taskId)
  );

  if (blockingInProgress.length > 0) {
    const titles = blockingInProgress.map((t) => `"${t.title || t.id}"`);
    return {
      allowed: false,
      dependentTaskIds: blockingInProgress.map((t) => t.id),
      dependentTaskTitles: blockingInProgress.map((t) => t.title || t.id),
      reason: `Tidak dapat membuka kembali tugas ini karena tugas turunan sedang dikerjakan: ${titles.join(', ')}.`,
    };
  }

  return {
    allowed: true,
    dependentTaskIds: [],
    dependentTaskTitles: [],
  };
}

/**
 * Validasi konsistensi penambahan prasyarat berdasarkan status tugas aktual (FLOW-003).
 * - Menolak self, cross-project, dan circular dependency.
 * - Menolak PENAMBAHAN prasyarat yang belum selesai pada tugas 'in_progress' atau 'done'
 *   tanpa menghalangi penghapusan prasyarat lama yang tidak konsisten.
 */
export function validateDependencyConsistencyForTask(task, depIds = [], allTasks = []) {
  if (!task || typeof task !== 'object') {
    return { valid: false, error: 'Tugas tidak ditemukan.' };
  }

  const baseCheck = validateDependencies(task.id, depIds, allTasks, task.projectId);
  if (!baseCheck.valid) {
    return baseCheck;
  }

  const safeTasks = Array.isArray(allTasks) ? allTasks : [];
  const taskMap = new Map(safeTasks.map((t) => [t.id, t]));
  const existingDeps = new Set(Array.isArray(task.dependencies) ? task.dependencies : []);
  const addedDeps = baseCheck.normalizedDependencies.filter((depId) => !existingDeps.has(depId));

  if (task.status === TASK_STATUS.DONE || task.status === TASK_STATUS.IN_PROGRESS) {
    const incompleteAdded = addedDeps
      .map((depId) => taskMap.get(depId))
      .filter((depTask) => depTask && depTask.status !== TASK_STATUS.DONE);

    if (incompleteAdded.length > 0) {
      const titles = incompleteAdded.map((t) => `"${t.title || t.id}"`).join(', ');
      return {
        valid: false,
        blockingTaskIds: incompleteAdded.map((t) => t.id),
        error:
          task.status === TASK_STATUS.DONE
            ? `Tugas yang sudah selesai tidak dapat menambahkan prasyarat yang belum selesai: ${titles}.`
            : `Tugas yang sedang dikerjakan tidak dapat menambahkan prasyarat yang belum selesai: ${titles}. Kembalikan ke Belum Dimulai atau selesaikan prasyarat terlebih dahulu.`,
      };
    }
  }

  return baseCheck;
}

/**
 * Menentukan satu tindakan utama kartu/daftar/kalender/detail tugas secara konsisten (FLOW-001 & FLOW-002).
 * Mengembalikan tindakan yang sesuai kondisi aktual tanpa menawarkan aksi yang pasti ditolak guard.
 */
export function getTaskPrimaryAction(task, allTasks = [], canManage = false) {
  if (!task || !canManage) {
    return {
      kind: 'detail',
      label: 'Detail',
      targetStatus: null,
      focusSection: null,
      reason: null,
    };
  }

  const unmet = getUnmetDependencies(task, allTasks);
  const blocked = isTaskBlocked(task);

  if (task.status === TASK_STATUS.DONE) {
    const reopen = canReopenTask(task.id, allTasks);
    if (reopen.allowed) {
      return {
        kind: 'reopen',
        label: 'Buka Kembali',
        targetStatus: TASK_STATUS.IN_PROGRESS,
        focusSection: null,
        reason: null,
      };
    }
    return {
      kind: 'reopen_locked',
      label: 'Terkunci Turunan',
      targetStatus: null,
      focusSection: 'dependencies',
      reason: reopen.reason,
      dependentTaskIds: reopen.dependentTaskIds,
      dependentTaskTitles: reopen.dependentTaskTitles,
    };
  }

  if (task.status === TASK_STATUS.TODO) {
    if (unmet.waiting) {
      return {
        kind: 'view_prerequisites',
        label: 'Lihat Prasyarat',
        targetStatus: null,
        focusSection: 'dependencies',
        reason: `Menunggu prasyarat selesai: ${unmet.blockingTaskTitles.join(', ')}.`,
        blockingTaskIds: unmet.blockingTaskIds,
        blockingTaskTitles: unmet.blockingTaskTitles,
        alsoBlocked: blocked,
      };
    }
    if (blocked) {
      return {
        kind: 'view_blocker',
        label: 'Lihat Hambatan',
        targetStatus: null,
        focusSection: 'blocker',
        reason: task.blockerReason || 'Tugas sedang terhambat.',
      };
    }
    return {
      kind: 'start',
      label: 'Mulai',
      targetStatus: TASK_STATUS.IN_PROGRESS,
      focusSection: null,
      reason: null,
    };
  }

  // Status IN_PROGRESS
  if (blocked) {
    return {
      kind: 'view_blocker',
      label: 'Lihat Hambatan',
      targetStatus: null,
      focusSection: 'blocker',
      reason: task.blockerReason || 'Tugas sedang terhambat.',
      alsoWaiting: unmet.waiting,
      blockingTaskIds: unmet.blockingTaskIds,
      blockingTaskTitles: unmet.blockingTaskTitles,
    };
  }
  if (unmet.waiting) {
    return {
      kind: 'view_prerequisites',
      label: 'Lihat Prasyarat',
      targetStatus: null,
      focusSection: 'dependencies',
      reason: `Menunggu prasyarat selesai: ${unmet.blockingTaskTitles.join(', ')}.`,
      blockingTaskIds: unmet.blockingTaskIds,
      blockingTaskTitles: unmet.blockingTaskTitles,
    };
  }

  return {
    kind: 'complete',
    label: 'Selesai',
    targetStatus: TASK_STATUS.DONE,
    focusSection: null,
    reason: null,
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

export const GENERIC_HANDOVER_REASONS = new Set([
  'beban kerja menumpuk',
  'penyesuaian prioritas',
  'anggota berhalangan',
  'alasan lainnya',
  'penyeimbangan beban kerja tim',
  'penyesuaian prioritas dan fokus proyek',
  'penanggung jawab sebelumnya sedang berhalangan',
  'beban kerja saat ini sedang menumpuk',
  'penyesuaian prioritas dan fokus tim',
  'anggota sebelumnya sedang berhalangan',
]);

/**
 * Menentukan apakah pengalihan tugas mewajibkan catatan serah terima kontekstual (FIX-05).
 */
export function requiresHandoverNote(task) {
  if (!task || typeof task !== 'object') return false;
  if (task.status === TASK_STATUS.IN_PROGRESS) return true;
  if (isActiveTaskStatus(task.status) && Boolean(task.blocked)) return true;
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  return subtasks.some((s) => Boolean(s?.done));
}

/**
 * Validasi bersama alasan & catatan serah terima untuk pengalihan individual, Tinjau Saran, dan massal.
 */
export function validateHandoverReason(taskOrTasks, reason = '', options = {}) {
  const cleanReason = String(reason || '').trim();
  const tasksList = Array.isArray(taskOrTasks)
    ? taskOrTasks.filter(Boolean)
    : taskOrTasks
      ? [taskOrTasks]
      : [];
  const needsContextualNote = tasksList.some((t) => requiresHandoverNote(t));

  if (cleanReason.length < 5) {
    return {
      valid: false,
      needsContextualNote,
      error: needsContextualNote
        ? 'Tugas yang sudah berjalan, memiliki progres sub-tugas, atau terhambat wajib menyertakan catatan serah terima minimal 5 karakter.'
        : 'Alasan serah terima wajib diisi minimal 5 karakter.',
    };
  }

  const maxReasonCheck = validateMaxLength(cleanReason, 'HANDOVER_NOTE');
  if (!maxReasonCheck.ok) {
    return {
      valid: false,
      needsContextualNote,
      error: maxReasonCheck.error,
    };
  }

  if (typeof options.handoverNote === 'string') {
    const maxNoteCheck = validateMaxLength(options.handoverNote, 'HANDOVER_NOTE');
    if (!maxNoteCheck.ok) {
      return {
        valid: false,
        needsContextualNote,
        error: maxNoteCheck.error,
      };
    }
  }

  if (needsContextualNote) {
    if (typeof options.handoverNote === 'string') {
      if (options.handoverNote.trim().length < 5) {
        return {
          valid: false,
          needsContextualNote: true,
          error:
            'Tugas yang sudah berjalan, memiliki progres sub-tugas, atau terhambat wajib menyertakan catatan serah terima minimal 5 karakter.',
        };
      }
    } else if (GENERIC_HANDOVER_REASONS.has(cleanReason.toLowerCase())) {
      return {
        valid: false,
        needsContextualNote: true,
        error:
          'Alasan generik saja belum cukup. Tambahkan catatan serah terima singkat tentang pekerjaan yang sudah selesai dan perlu dilanjutkan.',
      };
    }
  }

  return { valid: true, needsContextualNote, error: null };
}

/**
 * Menghitung ringkasan kontribusi sub-tugas selesai berdasarkan completedById aktual (FIX-04).
 */
export function getSubtaskContributors(subtasks = [], members = []) {
  const safeSubtasks = Array.isArray(subtasks) ? subtasks : [];
  const memberMap = new Map(
    (Array.isArray(members) ? members : []).map((m) => [m.id, m.name])
  );
  const counts = new Map();

  for (const sub of safeSubtasks) {
    if (!sub?.done) continue;
    const key =
      typeof sub.completedById === 'string' && sub.completedById.trim()
        ? sub.completedById.trim()
        : '__legacy__';
    counts.set(key, (counts.get(key) || 0) + 1);
  }

  return Array.from(counts.entries())
    .map(([memberId, completedCount]) => ({
      memberId: memberId === '__legacy__' ? null : memberId,
      name:
        memberId === '__legacy__'
          ? 'Kontributor sebelumnya (data lama)'
          : memberMap.get(memberId) || 'Anggota sebelumnya',
      completedCount,
    }))
    .sort((a, b) => b.completedCount - a.completedCount);
}
