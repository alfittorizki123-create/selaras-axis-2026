/**
 * Serializes workspace state into a formatted SELARAS JSON backup string.
 * @param {object} state
 * @param {string} [exportedAtISO]
 * @returns {string}
 */
export function serializeWorkspaceBackup(state, exportedAtISO = new Date().toISOString()) {
  const safeState = state && typeof state === 'object' ? state : {};
  const payload = {
    app: 'SELARAS',
    schemaVersion: 2,
    exportedAt: exportedAtISO,
    data: {
      members: Array.isArray(safeState.members) ? safeState.members : [],
      invitations: Array.isArray(safeState.invitations) ? safeState.invitations : [],
      projects: Array.isArray(safeState.projects) ? safeState.projects : [],
      tasks: Array.isArray(safeState.tasks) ? safeState.tasks : [],
      activities: Array.isArray(safeState.activities) ? safeState.activities : [],
      activeUserId: typeof safeState.activeUserId === 'string' ? safeState.activeUserId : '',
      theme: safeState.theme === 'dark' ? 'dark' : 'light',
    },
  };

  return JSON.stringify(payload, null, 2);
}

/**
 * Parses and validates a SELARAS JSON backup string.
 * @param {string} rawJson
 * @returns {{ valid: boolean, data?: object, error: string | null }}
 */
export function parseAndValidateWorkspaceBackup(rawJson) {
  let parsed;
  try {
    parsed = JSON.parse(rawJson);
  } catch {
    return {
      valid: false,
      error: 'Format file JSON tidak valid.',
    };
  }

  if (
    !parsed ||
    typeof parsed !== 'object' ||
    parsed.app !== 'SELARAS' ||
    !parsed.data ||
    typeof parsed.data !== 'object' ||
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

  return {
    valid: true,
    data: parsed.data,
    error: null,
  };
}
