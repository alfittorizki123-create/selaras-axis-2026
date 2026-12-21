export const MAX_BACKUP_BYTES = 2 * 1024 * 1024;
export const BACKUP_SCHEMA_VERSION = 3;

const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

function isPlainRecord(value) {
  return Boolean(value && typeof value === 'object' && !Array.isArray(value));
}

function isNonEmptyString(value) {
  return typeof value === 'string' && value.trim().length > 0;
}

function sanitizeExportTasks(tasks) {
  if (!Array.isArray(tasks)) return [];
  return tasks.map((task) => {
    if (!isPlainRecord(task) || !Array.isArray(task.attachments)) return task;
    return {
      ...task,
      attachments: task.attachments.filter((att) => isPlainRecord(att) && att.kind === 'link'),
    };
  });
}

/**
 * Serializes workspace state into a formatted SELARAS JSON backup string.
 * @param {object} state
 * @param {string} [exportedAtISO]
 * @returns {string}
 */
export function serializeWorkspaceBackup(state, exportedAtISO = new Date().toISOString()) {
  const safeState = isPlainRecord(state) ? state : {};
  const payload = {
    app: 'SELARAS',
    schemaVersion: BACKUP_SCHEMA_VERSION,
    exportedAt: exportedAtISO,
    data: {
      members: Array.isArray(safeState.members) ? safeState.members : [],
      invitations: Array.isArray(safeState.invitations) ? safeState.invitations : [],
      projects: Array.isArray(safeState.projects) ? safeState.projects : [],
      tasks: sanitizeExportTasks(safeState.tasks),
      activities: Array.isArray(safeState.activities) ? safeState.activities : [],
      readNotifKeysByUser: isPlainRecord(safeState.readNotifKeysByUser)
        ? safeState.readNotifKeysByUser
        : {},
      activeUserId: typeof safeState.activeUserId === 'string' ? safeState.activeUserId : '',
      theme: safeState.theme === 'dark' ? 'dark' : 'light',
    },
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and validates a SELARAS JSON backup string.
 * @param {string} rawJson
 * @returns {{ valid: boolean, data?: object, strippedFileAttachments?: number, error: string | null }}
 */
export function parseAndValidateWorkspaceBackup(rawJson) {
  if (typeof rawJson !== 'string') {
    return {
      valid: false,
      error: 'Format file JSON tidak valid.',
    };
  }

  if (new TextEncoder().encode(rawJson).length > MAX_BACKUP_BYTES) {
    return {
      valid: false,
      error: 'Ukuran file backup melebihi batas maksimal 2 MB.',
    };
  }

  let parsed;
  try {
    parsed = JSON.parse(rawJson, (key, value) => (FORBIDDEN_KEYS.has(key) ? undefined : value));
  } catch {
    return {
      valid: false,
      error: 'Format file JSON tidak valid.',
    };
  }

  if (!isPlainRecord(parsed) || parsed.app !== 'SELARAS' || !isPlainRecord(parsed.data)) {
    return {
      valid: false,
      error: 'Struktur backup SELARAS tidak lengkap atau tidak dikenali.',
    };
  }

  if (
    parsed.schemaVersion !== undefined &&
    (!Number.isInteger(parsed.schemaVersion) ||
      parsed.schemaVersion < 1 ||
      parsed.schemaVersion > BACKUP_SCHEMA_VERSION)
  ) {
    return {
      valid: false,
      error: 'Versi skema backup SELARAS tidak didukung.',
    };
  }

  if (
    !Array.isArray(parsed.data.members) ||
    parsed.data.members.length === 0 ||
    !Array.isArray(parsed.data.projects) ||
    !Array.isArray(parsed.data.tasks)
  ) {
    return {
      valid: false,
      error: 'Struktur backup SELARAS tidak lengkap atau tidak dikenali.',
    };
  }

  const membersValid = parsed.data.members.every(
    (m) => isPlainRecord(m) && isNonEmptyString(m.id) && isNonEmptyString(m.name)
  );
  if (!membersValid) {
    return {
      valid: false,
      error: 'Data anggota pada file backup tidak valid atau rusak.',
    };
  }

  const projectsValid = parsed.data.projects.every(
    (p) => isPlainRecord(p) && isNonEmptyString(p.id) && isNonEmptyString(p.name)
  );
  if (!projectsValid) {
    return {
      valid: false,
      error: 'Data proyek pada file backup tidak valid atau rusak.',
    };
  }

  const tasksValid = parsed.data.tasks.every(
    (t) => isPlainRecord(t) && isNonEmptyString(t.id) && isNonEmptyString(t.title)
  );
  if (!tasksValid) {
    return {
      valid: false,
      error: 'Data tugas pada file backup tidak valid atau rusak.',
    };
  }

  let strippedFileAttachments = 0;
  const sanitizedTasks = parsed.data.tasks.map((task) => {
    if (!Array.isArray(task.attachments)) return task;
    const kept = [];
    for (const att of task.attachments) {
      if (isPlainRecord(att) && att.kind === 'file') {
        strippedFileAttachments += 1;
      } else if (isPlainRecord(att) && att.kind === 'link') {
        kept.push(att);
      }
    }
    return { ...task, attachments: kept };
  });

  return {
    valid: true,
    data: {
      ...parsed.data,
      tasks: sanitizedTasks,
    },
    strippedFileAttachments,
    error: null,
  };
}
