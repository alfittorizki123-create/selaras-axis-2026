import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useRef,
  useState,
} from 'react';
import { createSeedData } from '../data/seedData.js';
import {
  clearAllAttachmentBlobs,
  deleteAttachmentBlobs,
  MAX_ATTACHMENTS_PER_TASK,
  normalizeAttachments,
  sanitizeHttpUrl,
  saveAttachmentBlob,
  validateAttachmentFile,
} from '../utils/attachments.js';
import { generateId } from '../utils/format.js';
import { validateMaxLength } from '../utils/inputLimits.js';
import { serializeWorkspaceBackup } from '../utils/workspaceBackup.js';
import { eventBus } from '../core/eventBus.js';
import {
  canCompleteTask,
  canReopenTask,
  canStartTask,
  getIncompleteSubtasksInfo,
  validateBlockerUpdate,
  validateDependencyConsistencyForTask,
  validateHandoverReason,
  validateProjectDeadlineChange,
  validateTaskDueDateAgainstProject,
} from '../utils/taskGuards.js';
import {
  isValidTaskStatus,
  migrateTaskStatus,
  TASK_STATUS,
} from '../utils/taskStatus.js';

export const STORAGE_KEY = 'selaras_v2_workspace';
export const SCHEMA_VERSION = 3;
const MAX_ACTIVITIES = 300;
const FORBIDDEN_KEYS = new Set(['__proto__', 'constructor', 'prototype']);

const WorkspaceContext = createContext(null);
const ToastContext = createContext(null);

function generateInviteToken() {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return `gabung-${crypto.randomUUID().replace(/-/g, '').slice(0, 12)}`;
  }
  return `gabung-${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}

function sanitizeReadNotifMap(rawMap) {
  const clean = {};
  if (!rawMap || typeof rawMap !== 'object' || Array.isArray(rawMap)) return clean;
  for (const key of Object.keys(rawMap)) {
    if (FORBIDDEN_KEYS.has(key)) continue;
    const val = rawMap[key];
    if (Array.isArray(val)) {
      clean[key] = val.filter((item) => typeof item === 'string').slice(-120);
    }
  }
  return clean;
}

function sanitizeTaskDependencies(tasks) {
  const taskById = new Map(tasks.map((t) => [t.id, t]));
  const acceptedDepsByTask = new Map(tasks.map((t) => [t.id, []]));

  const canReach = (startId, targetId) => {
    const visited = new Set();
    const stack = [startId];
    while (stack.length > 0) {
      const currentId = stack.pop();
      if (currentId === targetId) return true;
      if (visited.has(currentId)) continue;
      visited.add(currentId);
      const nextDeps = acceptedDepsByTask.get(currentId) || [];
      for (const nextId of nextDeps) {
        if (!visited.has(nextId)) {
          stack.push(nextId);
        }
      }
    }
    return false;
  };

  return tasks.map((task) => {
    const rawDeps = Array.isArray(task.dependencies) ? task.dependencies : [];
    const safeDeps = [];
    for (const depId of rawDeps) {
      const depTask = typeof depId === 'string' ? taskById.get(depId) : null;
      if (
        !depTask ||
        depId === task.id ||
        (task.projectId && depTask.projectId && depTask.projectId !== task.projectId) ||
        safeDeps.includes(depId)
      ) {
        continue;
      }
      if (!canReach(depId, task.id)) {
        safeDeps.push(depId);
        acceptedDepsByTask.get(task.id).push(depId);
      }
    }
    return { ...task, dependencies: safeDeps };
  });
}

export function normalizeState(raw) {
  if (!raw || typeof raw !== 'object' || Array.isArray(raw)) return null;
  if (
    raw.schemaVersion !== undefined &&
    (!Number.isInteger(raw.schemaVersion) ||
      raw.schemaVersion < 1 ||
      raw.schemaVersion > SCHEMA_VERSION)
  ) {
    return null;
  }
  if (!Array.isArray(raw.members)) return null;

  const members = raw.members
    .filter((m) => m && typeof m === 'object' && typeof m.id === 'string' && m.id.trim() && typeof m.name === 'string' && m.name.trim())
    .map((m) => ({
      id: m.id,
      name: m.name,
      title: typeof m.title === 'string' ? m.title : '',
      email: typeof m.email === 'string' ? m.email : '',
      phone: typeof m.phone === 'string' ? m.phone.trim() : '',
      role: m.role === 'lead' ? 'lead' : 'member',
    }));

  if (members.length === 0) return null;

  // Pastikan selalu tersedia minimal 1 Lead (termasuk migrasi dari data lama sebelum fitur peran)
  if (!members.some((m) => m.role === 'lead')) {
    members[0] = { ...members[0], role: 'lead' };
  }

  const projects = Array.isArray(raw.projects)
    ? raw.projects
        .filter((p) => p && typeof p === 'object' && typeof p.id === 'string' && p.id.trim() && typeof p.name === 'string' && p.name.trim())
        .map((p) => ({
          id: p.id,
          name: p.name,
          categoryTag: typeof p.categoryTag === 'string' ? p.categoryTag : 'Umum',
          description: typeof p.description === 'string' ? p.description : '',
          deadline: typeof p.deadline === 'string' ? p.deadline : '',
          createdAt: typeof p.createdAt === 'string' ? p.createdAt : new Date().toISOString(),
        }))
    : [];

  const rawTasks = Array.isArray(raw.tasks)
    ? raw.tasks
        .filter((t) => t && typeof t === 'object' && typeof t.id === 'string' && t.id.trim() && typeof t.title === 'string' && t.title.trim())
        .map((t) => ({
          id: t.id,
          projectId: typeof t.projectId === 'string' ? t.projectId : '',
          title: t.title,
          description: typeof t.description === 'string' ? t.description : '',
          status: migrateTaskStatus(t),
          assigneeId: typeof t.assigneeId === 'string' ? t.assigneeId : members[0].id,
          dueDate: typeof t.dueDate === 'string' ? t.dueDate : '',
          blocked: Boolean(t.blocked),
          blockerReason: typeof t.blockerReason === 'string' ? t.blockerReason : '',
          ...(typeof t.startedAt === 'string' && t.startedAt.trim()
            ? { startedAt: t.startedAt }
            : {}),
          dependencies: Array.isArray(t.dependencies)
            ? [...new Set(t.dependencies.filter((id) => typeof id === 'string' && id.trim()))]
            : [],
          subtasks: Array.isArray(t.subtasks)
            ? t.subtasks
                .filter((s) => s && typeof s === 'object' && typeof s.id === 'string' && typeof s.text === 'string')
                .map((s) => {
                  const done = Boolean(s.done);
                  return {
                    id: s.id,
                    text: s.text,
                    done,
                    ...(done && typeof s.completedById === 'string' && s.completedById.trim()
                      ? { completedById: s.completedById.trim() }
                      : {}),
                    ...(done && typeof s.completedAt === 'string' && s.completedAt.trim()
                      ? { completedAt: s.completedAt.trim() }
                      : {}),
                  };
                })
            : [],
          comments: Array.isArray(t.comments)
            ? t.comments
                .filter((c) => c && typeof c === 'object' && typeof c.id === 'string' && typeof c.text === 'string')
                .map((c) => ({
                  id: c.id,
                  authorId: typeof c.authorId === 'string' ? c.authorId : members[0].id,
                  text: c.text,
                  createdAt: typeof c.createdAt === 'string' ? c.createdAt : new Date().toISOString(),
                }))
            : [],
          attachments: normalizeAttachments(t.attachments),
          createdAt: typeof t.createdAt === 'string' ? t.createdAt : new Date().toISOString(),
          updatedAt: typeof t.updatedAt === 'string' ? t.updatedAt : new Date().toISOString(),
        }))
    : [];

  const tasks = sanitizeTaskDependencies(rawTasks);

  const activities = Array.isArray(raw.activities)
    ? raw.activities
        .filter((a) => a && typeof a === 'object' && typeof a.id === 'string' && typeof a.message === 'string')
        .slice(0, MAX_ACTIVITIES)
        .map((a) => ({
          id: a.id,
          timestamp: typeof a.timestamp === 'string' ? a.timestamp : new Date().toISOString(),
          actorId: typeof a.actorId === 'string' ? a.actorId : members[0].id,
          projectId: typeof a.projectId === 'string' ? a.projectId : null,
          taskId: typeof a.taskId === 'string' ? a.taskId : null,
          targetMemberId: typeof a.targetMemberId === 'string' ? a.targetMemberId : null,
          ...(typeof a.previousAssigneeId === 'string' && a.previousAssigneeId.trim()
            ? { previousAssigneeId: a.previousAssigneeId.trim() }
            : {}),
          ...(typeof a.kind === 'string' && a.kind.trim() ? { kind: a.kind.trim() } : {}),
          ...(typeof a.taskTitle === 'string' && a.taskTitle.trim()
            ? { taskTitle: a.taskTitle.trim() }
            : {}),
          ...(typeof a.newAssigneeName === 'string' && a.newAssigneeName.trim()
            ? { newAssigneeName: a.newAssigneeName.trim() }
            : {}),
          ...(typeof a.actorName === 'string' && a.actorName.trim()
            ? { actorName: a.actorName.trim() }
            : {}),
          ...(a.newRole === 'lead' || a.newRole === 'member' ? { newRole: a.newRole } : {}),
          message: a.message,
        }))
    : [];

  const invitations = Array.isArray(raw.invitations)
    ? raw.invitations
        .filter(
          (inv) =>
            inv &&
            typeof inv === 'object' &&
            typeof inv.id === 'string' &&
            typeof inv.token === 'string' &&
            typeof inv.name === 'string' &&
            typeof inv.email === 'string'
        )
        .map((inv) => ({
          id: inv.id,
          token: inv.token,
          name: inv.name,
          title: typeof inv.title === 'string' ? inv.title : '',
          email: inv.email,
          role: inv.role === 'lead' ? 'lead' : 'member',
          invitedById: typeof inv.invitedById === 'string' ? inv.invitedById : members[0].id,
          createdAt: typeof inv.createdAt === 'string' ? inv.createdAt : new Date().toISOString(),
        }))
    : [];

  const activeUserId = members.some((m) => m.id === raw.activeUserId)
    ? raw.activeUserId
    : members[0].id;

  return {
    schemaVersion: SCHEMA_VERSION,
    members,
    invitations,
    projects,
    tasks,
    activities,
    readNotifKeysByUser: sanitizeReadNotifMap(raw.readNotifKeysByUser),
    activeUserId,
    theme: raw.theme === 'dark' ? 'dark' : 'light',
  };
}

function buildFreshSeedState(theme = 'light') {
  const seed = createSeedData();
  return normalizeState({
    ...seed,
    activeUserId: seed.members[0].id,
    theme,
  });
}

export function loadInitialStateResult(storage = typeof localStorage !== 'undefined' ? localStorage : null) {
  let raw = null;
  try {
    raw = storage ? storage.getItem(STORAGE_KEY) : null;
  } catch {
    return {
      state: buildFreshSeedState('light'),
      migrationFailed: false,
      migrationError: null,
    };
  }

  if (!raw) {
    return {
      state: buildFreshSeedState('light'),
      migrationFailed: false,
      migrationError: null,
    };
  }

  try {
    const parsed = JSON.parse(raw);
    const normalized = normalizeState(parsed);
    if (normalized) {
      return {
        state: normalized,
        migrationFailed: false,
        migrationError: null,
      };
    }
  } catch {
    // Jangan menimpa data lama bila parsing/migrasi gagal
  }

  return {
    state: buildFreshSeedState('light'),
    migrationFailed: true,
    migrationError:
      'Data tersimpan tidak dapat dimigrasi otomatis. Data lama di browser tidak ditimpa demi keamanan.',
  };
}

function prependActivity(activities, activity) {
  if (!activity) return activities;
  return [activity, ...activities].slice(0, MAX_ACTIVITIES);
}

function createActivity({
  actorId,
  projectId = null,
  taskId = null,
  targetMemberId = null,
  previousAssigneeId = null,
  kind = null,
  taskTitle = null,
  newAssigneeName = null,
  actorName = null,
  newRole = null,
  message,
}) {
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorId,
    projectId,
    taskId,
    targetMemberId,
    ...(previousAssigneeId ? { previousAssigneeId } : {}),
    ...(kind ? { kind } : {}),
    ...(taskTitle ? { taskTitle } : {}),
    ...(newAssigneeName ? { newAssigneeName } : {}),
    ...(actorName ? { actorName } : {}),
    ...(newRole ? { newRole } : {}),
    message,
  };
}

export function workspaceReducer(state, action) {
  switch (action.type) {
    case 'SWITCH_USER':
      return { ...state, activeUserId: action.memberId };

    case 'TOGGLE_THEME':
      return { ...state, theme: state.theme === 'dark' ? 'light' : 'dark' };

    case 'CREATE_PROJECT': {
      const { project, activity } = action.payload;
      return {
        ...state,
        projects: [project, ...state.projects],
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'UPDATE_PROJECT': {
      const { projectId, updates, activity } = action.payload;
      return {
        ...state,
        projects: state.projects.map((p) => (p.id === projectId ? { ...p, ...updates } : p)),
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'DELETE_PROJECT': {
      const { projectId, activity } = action.payload;
      const deletedTaskIds = new Set(
        state.tasks.filter((t) => t.projectId === projectId).map((t) => t.id)
      );
      return {
        ...state,
        projects: state.projects.filter((p) => p.id !== projectId),
        tasks: state.tasks
          .filter((t) => t.projectId !== projectId)
          .map((t) =>
            Array.isArray(t.dependencies) && t.dependencies.some((depId) => deletedTaskIds.has(depId))
              ? { ...t, dependencies: t.dependencies.filter((depId) => !deletedTaskIds.has(depId)) }
              : t
          ),
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'UPDATE_MEMBER': {
      const { memberId, updates, activity } = action.payload;
      return {
        ...state,
        members: state.members.map((m) => (m.id === memberId ? { ...m, ...updates } : m)),
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'DELETE_MEMBER': {
      const { memberId, fallbackAssigneeId, activity } = action.payload;
      const nextReadMap = { ...(state.readNotifKeysByUser || {}) };
      delete nextReadMap[memberId];
      return {
        ...state,
        members: state.members.filter((m) => m.id !== memberId),
        tasks: state.tasks.map((t) =>
          t.assigneeId === memberId ? { ...t, assigneeId: fallbackAssigneeId } : t
        ),
        activeUserId: state.activeUserId === memberId ? fallbackAssigneeId : state.activeUserId,
        readNotifKeysByUser: nextReadMap,
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'INVITE_MEMBER': {
      const { invitation, activity } = action.payload;
      return {
        ...state,
        invitations: [invitation, ...(state.invitations || [])],
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'ACCEPT_INVITATION': {
      const { invitationId, member, activity, switchToMember } = action.payload;
      return {
        ...state,
        members: [...state.members, member],
        invitations: (state.invitations || []).filter((inv) => inv.id !== invitationId),
        activeUserId: switchToMember ? member.id : state.activeUserId,
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'CANCEL_INVITATION': {
      const { invitationId, activity } = action.payload;
      return {
        ...state,
        invitations: (state.invitations || []).filter((inv) => inv.id !== invitationId),
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'MARK_NOTIFS_READ': {
      const { userId, keys } = action.payload;
      const existing = state.readNotifKeysByUser?.[userId] || [];
      const merged = Array.from(new Set([...existing, ...keys])).slice(-120);
      return {
        ...state,
        readNotifKeysByUser: {
          ...(state.readNotifKeysByUser || {}),
          [userId]: merged,
        },
      };
    }

    case 'CREATE_TASK': {
      const { task, activity } = action.payload;
      return {
        ...state,
        tasks: [task, ...state.tasks],
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'UPDATE_TASK': {
      const { taskId, updates, activity } = action.payload;
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === taskId ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
        ),
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'DELETE_TASK': {
      const { taskId, activity } = action.payload;
      return {
        ...state,
        tasks: state.tasks
          .filter((t) => t.id !== taskId)
          .map((t) =>
            Array.isArray(t.dependencies) && t.dependencies.includes(taskId)
              ? { ...t, dependencies: t.dependencies.filter((depId) => depId !== taskId) }
              : t
          ),
        activities: prependActivity(state.activities, activity),
      };
    }

    case 'SYNC_FROM_STORAGE': {
      return action.payload;
    }

    case 'RESET_DEMO': {
      return buildFreshSeedState(state.theme);
    }

    default:
      return state;
  }
}

export function WorkspaceProvider({ children }) {
  const initialLoadRef = useRef(null);
  if (initialLoadRef.current === null) {
    initialLoadRef.current = loadInitialStateResult();
  }
  const [state, dispatch] = useReducer(workspaceReducer, initialLoadRef.current.state);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [selectedTaskFocus, setSelectedTaskFocus] = useState(null);
  const [pendingSubtaskCompletion, setPendingSubtaskCompletion] = useState(null);
  const pendingSubtaskCallbackRef = useRef(null);
  const dirtyDraftsRef = useRef(new Set());
  const [pendingUserSwitch, setPendingUserSwitch] = useState(null);
  const [toasts, setToasts] = useState([]);
  const toastTimersRef = useRef(new Map());
  const storageWarnedRef = useRef(false);
  const skipNextPersistRef = useRef(false);
  const persistBlockedRef = useRef(Boolean(initialLoadRef.current.migrationFailed));

  const dismissToast = useCallback((id) => {
    const timer = toastTimersRef.current.get(id);
    if (timer) {
      window.clearTimeout(timer);
      toastTimersRef.current.delete(id);
    }
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message, tone = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => {
      if (prev.length >= 3) {
        const evicted = prev.slice(0, prev.length - 2);
        evicted.forEach((old) => {
          const oldTimer = toastTimersRef.current.get(old.id);
          if (oldTimer) {
            window.clearTimeout(oldTimer);
            toastTimersRef.current.delete(old.id);
          }
        });
      }
      return [...prev.slice(-2), { id, message, tone }];
    });
    const timerId = window.setTimeout(() => {
      toastTimersRef.current.delete(id);
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
    toastTimersRef.current.set(id, timerId);
  }, []);

  useEffect(() => {
    const timers = toastTimersRef.current;
    return () => {
      timers.forEach((timerId) => window.clearTimeout(timerId));
      timers.clear();
    };
  }, []);

  useEffect(() => {
    if (initialLoadRef.current?.migrationFailed && initialLoadRef.current?.migrationError) {
      notify(initialLoadRef.current.migrationError, 'warning');
    }
  }, [notify]);

  useEffect(() => {
    if (persistBlockedRef.current) {
      return;
    }
    if (skipNextPersistRef.current) {
      skipNextPersistRef.current = false;
      return;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
      storageWarnedRef.current = false;
    } catch {
      if (!storageWarnedRef.current) {
        storageWarnedRef.current = true;
        notify(
          'Penyimpanan browser penuh atau dibatasi. Perubahan terbaru mungkin tidak tersimpan setelah muat ulang.',
          'warning'
        );
      }
    }
  }, [state, notify]);

  useEffect(() => {
    const handleStorage = (event) => {
      if (event.key !== STORAGE_KEY || !event.newValue) return;
      try {
        const parsed = JSON.parse(event.newValue);
        const normalized = normalizeState(parsed);
        if (normalized) {
          skipNextPersistRef.current = true;
          dispatch({ type: 'SYNC_FROM_STORAGE', payload: normalized });
        }
      } catch {
        // Abaikan perubahan storage yang tidak valid
      }
    };
    window.addEventListener('storage', handleStorage);
    return () => window.removeEventListener('storage', handleStorage);
  }, []);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const activeUser = useMemo(
    () => state.members.find((m) => m.id === state.activeUserId) || state.members[0],
    [state.members, state.activeUserId]
  );

  const isLead = activeUser?.role === 'lead';

  const canManageTask = useCallback(
    (task) => Boolean(activeUser && task && (activeUser.role === 'lead' || task.assigneeId === activeUser.id)),
    [activeUser]
  );

  const requireLead = useCallback(
    (actionLabel) => {
      const msg = `Akses dibatasi: hanya Lead yang dapat ${actionLabel}.`;
      notify(msg, 'warning');
      return { ok: false, error: msg };
    },
    [notify]
  );

  const getMemberName = useCallback(
    (memberId) => state.members.find((m) => m.id === memberId)?.name || 'Anggota',
    [state.members]
  );

  const openTaskDetail = useCallback((taskId, options = null) => {
    setSelectedTaskId(taskId);
    const section =
      options && typeof options === 'object' && typeof options.focusSection === 'string'
        ? options.focusSection
        : null;
    setSelectedTaskFocus(section ? { section, seq: Date.now() } : null);
  }, []);
  const closeTaskDetail = useCallback(() => {
    setSelectedTaskId(null);
    setSelectedTaskFocus(null);
  }, []);

  const setDraftDirty = useCallback((draftKey, isDirty) => {
    if (!draftKey) return;
    if (isDirty) {
      dirtyDraftsRef.current.add(draftKey);
    } else {
      dirtyDraftsRef.current.delete(draftKey);
    }
  }, []);

  const switchUser = useCallback(
    (memberId) => {
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false };
      setPendingSubtaskCompletion(null);
      pendingSubtaskCallbackRef.current = null;
      setPendingUserSwitch(null);
      dirtyDraftsRef.current.clear();
      dispatch({ type: 'SWITCH_USER', memberId });
      const roleLabel = target.role === 'lead' ? 'Lead' : 'Anggota';
      notify(`Aktif sebagai ${target.name} (${roleLabel})`, 'info');
      return { ok: true };
    },
    [state.members, notify]
  );

  const requestSwitchUser = useCallback(
    (memberId) => {
      if (!memberId || memberId === state.activeUserId) return { ok: false };
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false };
      if (dirtyDraftsRef.current.size > 0) {
        setPendingUserSwitch({
          memberId: target.id,
          memberName: target.name,
          memberRole: target.role,
        });
        return { ok: false, pendingConfirmation: true };
      }
      return switchUser(memberId);
    },
    [state.activeUserId, state.members, switchUser]
  );

  const cancelPendingUserSwitch = useCallback(() => {
    setPendingUserSwitch(null);
  }, []);

  const confirmPendingUserSwitch = useCallback(() => {
    const pending = pendingUserSwitch;
    if (!pending) return { ok: false };
    return switchUser(pending.memberId);
  }, [pendingUserSwitch, switchUser]);

  const toggleTheme = useCallback(() => {
    dispatch({ type: 'TOGGLE_THEME' });
  }, []);

  const createProject = useCallback(
    ({ name, categoryTag, description, deadline }) => {
      if (!isLead) return requireLead('membuat proyek baru');
      const cleanName = String(name || '').trim();
      if (cleanName.length < 3) {
        return { ok: false, error: 'Nama proyek wajib diisi minimal 3 karakter.' };
      }
      const nameMax = validateMaxLength(cleanName, 'PROJECT_NAME');
      if (!nameMax.ok) return { ok: false, error: nameMax.error };
      const descMax = validateMaxLength(description || '', 'PROJECT_DESCRIPTION');
      if (!descMax.ok) return { ok: false, error: descMax.error };
      const project = {
        id: generateId('p'),
        name: cleanName,
        categoryTag: (categoryTag || 'Umum').trim(),
        description: (description || '').trim(),
        deadline,
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: project.id,
        message: `${activeUser.name} membuat proyek baru "${project.name}".`,
      });
      dispatch({ type: 'CREATE_PROJECT', payload: { project, activity } });
      notify(`Proyek "${project.name}" berhasil dibuat.`, 'success');
      return { ok: true, project };
    },
    [isLead, requireLead, activeUser, notify]
  );

  const updateProject = useCallback(
    (projectId, { name, categoryTag, description, deadline }) => {
      if (!isLead) return requireLead('mengubah proyek');
      const proj = state.projects.find((p) => p.id === projectId);
      if (!proj) return { ok: false };
      const cleanName = String(name || '').trim();
      if (cleanName.length < 3) {
        return { ok: false, error: 'Nama proyek wajib diisi minimal 3 karakter.' };
      }
      const nameMax = validateMaxLength(cleanName, 'PROJECT_NAME', { existingValue: proj.name });
      if (!nameMax.ok) return { ok: false, error: nameMax.error };
      const descMax = validateMaxLength(description || '', 'PROJECT_DESCRIPTION', {
        existingValue: proj.description,
      });
      if (!descMax.ok) return { ok: false, error: descMax.error };
      const deadlineCheck = validateProjectDeadlineChange(projectId, deadline, state.tasks);
      if (!deadlineCheck.valid) {
        notify(deadlineCheck.error, 'warning');
        return {
          ok: false,
          error: deadlineCheck.error,
          conflictingTasks: deadlineCheck.conflictingTasks,
        };
      }
      const updates = {
        name: name.trim(),
        categoryTag: (categoryTag || 'Umum').trim(),
        description: (description || '').trim(),
        deadline,
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId,
        message: `${activeUser.name} memperbarui proyek "${updates.name}".`,
      });
      dispatch({ type: 'UPDATE_PROJECT', payload: { projectId, updates, activity } });
      notify(`Proyek "${updates.name}" berhasil diperbarui.`, 'success');
      return { ok: true };
    },
    [isLead, requireLead, state.projects, state.tasks, activeUser, notify]
  );

  const deleteProject = useCallback(
    (projectId) => {
      if (!isLead) return requireLead('menghapus proyek');
      const proj = state.projects.find((p) => p.id === projectId);
      if (!proj) return;
      if (selectedTaskId) {
        const selectedTask = state.tasks.find((t) => t.id === selectedTaskId);
        if (selectedTask?.projectId === projectId) setSelectedTaskId(null);
      }
      const orphanAttachmentIds = state.tasks
        .filter((t) => t.projectId === projectId)
        .flatMap((t) => (Array.isArray(t.attachments) ? t.attachments : []))
        .filter((att) => att.kind === 'file')
        .map((att) => att.id);
      if (orphanAttachmentIds.length > 0) {
        deleteAttachmentBlobs(orphanAttachmentIds);
      }
      const activity = createActivity({
        actorId: activeUser.id,
        message: `${activeUser.name} menghapus proyek "${proj.name}".`,
      });
      dispatch({ type: 'DELETE_PROJECT', payload: { projectId, activity } });
      notify(`Proyek "${proj.name}" dihapus.`, 'info');
      return { ok: true };
    },
    [isLead, requireLead, state.projects, state.tasks, selectedTaskId, activeUser, notify]
  );

  const updateMember = useCallback(
    (memberId, { name, title, email, role }) => {
      if (!isLead) return requireLead('mengubah profil atau peran anggota');
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: 'Anggota tidak ditemukan.' };
      const nextRole = role === 'lead' || role === 'member' ? role : target.role;
      const leadCount = state.members.filter((m) => m.role === 'lead').length;
      if (target.role === 'lead' && nextRole !== 'lead' && leadCount <= 1) {
        return { ok: false, error: 'Minimal harus ada 1 Lead aktif di dalam tim.' };
      }
      const cleanEmail = (email || '').trim().toLowerCase();
      if (cleanEmail) {
        const dupMember = state.members.some(
          (m) => m.id !== memberId && (m.email || '').trim().toLowerCase() === cleanEmail
        );
        if (dupMember) {
          return { ok: false, error: 'Email tersebut sudah digunakan oleh anggota lain.' };
        }
        const dupInvite = (state.invitations || []).some(
          (inv) => (inv.email || '').trim().toLowerCase() === cleanEmail
        );
        if (dupInvite) {
          return { ok: false, error: 'Email tersebut sedang menunggu di daftar undangan.' };
        }
      }

      const cleanName = String(name || '').trim();
      const cleanTitle = String(title || '').trim();
      if (cleanName.length < 2) {
        return { ok: false, error: 'Nama anggota wajib diisi minimal 2 karakter.' };
      }
      const nameMax = validateMaxLength(cleanName, 'MEMBER_NAME', { existingValue: target.name });
      if (!nameMax.ok) return { ok: false, error: nameMax.error };
      if (cleanTitle.length < 2) {
        return { ok: false, error: 'Jabatan / divisi wajib diisi minimal 2 karakter.' };
      }
      const titleMax = validateMaxLength(cleanTitle, 'MEMBER_TITLE', { existingValue: target.title });
      if (!titleMax.ok) return { ok: false, error: titleMax.error };

      const updates = {
        name: cleanName,
        title: cleanTitle,
        email: cleanEmail,
        role: nextRole,
      };
      const roleChanged = nextRole !== target.role;
      const roleDesc = roleChanged
        ? ` — Peran: ${nextRole === 'lead' ? 'Lead' : 'Anggota'}`
        : '';
      const activity = createActivity({
        actorId: activeUser.id,
        ...(roleChanged
          ? {
              targetMemberId: memberId,
              kind: 'role_changed',
              newRole: nextRole,
              actorName: activeUser.name,
            }
          : {}),
        message: `${activeUser.name} memperbarui profil anggota ${updates.name} (${updates.title}${roleDesc}).`,
      });
      dispatch({ type: 'UPDATE_MEMBER', payload: { memberId, updates, activity } });
      notify(`Profil ${updates.name} diperbarui.`, 'success');
      return { ok: true };
    },
    [isLead, requireLead, state.members, state.invitations, activeUser, notify]
  );

  const deleteMember = useCallback(
    (memberId, fallbackAssigneeId) => {
      if (!isLead) return requireLead('menghapus anggota tim');
      if (state.members.length <= 1) {
        notify('Minimal harus ada 1 anggota aktif di ruang kerja.', 'info');
        return { ok: false };
      }
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false };
      if (target.role === 'lead' && state.members.filter((m) => m.role === 'lead').length <= 1) {
        const msg = 'Minimal harus ada 1 Lead aktif di dalam tim.';
        notify(msg, 'warning');
        return { ok: false, error: msg };
      }
      const fallback =
        state.members.find((m) => m.id === fallbackAssigneeId && m.id !== memberId) ||
        state.members.find((m) => m.id !== memberId);
      if (!fallback) return { ok: false };

      const reassignedCount = state.tasks.filter((t) => t.assigneeId === memberId).length;
      const isSelfDelete = activeUser.id === memberId;
      const actorId = isSelfDelete ? fallback.id : activeUser.id;
      const activityMessage = isSelfDelete
        ? reassignedCount > 0
          ? `${target.name} keluar dari tim (${reassignedCount} tugas dialihkan ke ${fallback.name}).`
          : `${target.name} keluar dari tim.`
        : reassignedCount > 0
          ? `${activeUser.name} menghapus ${target.name} dari tim (${reassignedCount} tugas dialihkan ke ${fallback.name}).`
          : `${activeUser.name} menghapus ${target.name} dari tim.`;
      const activity = createActivity({
        actorId,
        targetMemberId: fallback.id,
        message: activityMessage,
      });
      dispatch({
        type: 'DELETE_MEMBER',
        payload: { memberId, fallbackAssigneeId: fallback.id, activity },
      });
      notify(
        reassignedCount > 0
          ? `${target.name} dihapus & ${reassignedCount} tugas dialihkan ke ${fallback.name}.`
          : `${target.name} dihapus dari tim.`,
        'info'
      );
      return { ok: true };
    },
    [isLead, requireLead, state.members, state.tasks, activeUser, notify]
  );

  const inviteMember = useCallback(
    ({ name, title, email, role = 'member' }) => {
      if (!isLead) return requireLead('mengundang anggota baru');
      const cleanName = String(name || '').trim();
      const cleanTitle = String(title || '').trim();
      if (cleanName.length < 2) {
        return { ok: false, error: 'Nama anggota wajib diisi minimal 2 karakter.' };
      }
      const nameMax = validateMaxLength(cleanName, 'MEMBER_NAME');
      if (!nameMax.ok) return { ok: false, error: nameMax.error };
      if (cleanTitle.length < 2) {
        return { ok: false, error: 'Jabatan / divisi wajib diisi minimal 2 karakter.' };
      }
      const titleMax = validateMaxLength(cleanTitle, 'MEMBER_TITLE');
      if (!titleMax.ok) return { ok: false, error: titleMax.error };
      const cleanEmail = email.trim().toLowerCase();
      const emailTakenByMember = state.members.some(
        (m) => (m.email || '').trim().toLowerCase() === cleanEmail
      );
      if (emailTakenByMember) {
        return { ok: false, error: 'Email tersebut sudah terdaftar sebagai anggota aktif.' };
      }
      const emailTakenByInvite = (state.invitations || []).some(
        (inv) => (inv.email || '').trim().toLowerCase() === cleanEmail
      );
      if (emailTakenByInvite) {
        return { ok: false, error: 'Undangan untuk email ini sudah terkirim dan menunggu.' };
      }

      const invitation = {
        id: generateId('inv'),
        token: generateInviteToken(),
        name: name.trim(),
        title: title.trim(),
        email: cleanEmail,
        role: role === 'lead' ? 'lead' : 'member',
        invitedById: activeUser.id,
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        message: `${activeUser.name} mengundang ${invitation.name} (${invitation.email}) bergabung sebagai ${invitation.role === 'lead' ? 'Lead' : 'Anggota'}.`,
      });
      dispatch({ type: 'INVITE_MEMBER', payload: { invitation, activity } });
      notify(`Undangan bergabung dibuat untuk ${invitation.name}.`, 'success');
      return { ok: true, invitation };
    },
    [isLead, requireLead, state.members, state.invitations, activeUser, notify]
  );

  const acceptInvitation = useCallback(
    (inviteIdOrToken, { switchToMember = false } = {}) => {
      if (!switchToMember && !isLead) {
        return requireLead('menyetujui undangan langsung dari daftar');
      }
      const invitation = (state.invitations || []).find(
        (inv) => inv.id === inviteIdOrToken || inv.token === inviteIdOrToken
      );
      if (!invitation) {
        return { ok: false, error: 'Undangan tidak ditemukan atau sudah diterima sebelumnya.' };
      }
      const cleanEmail = (invitation.email || '').trim().toLowerCase();
      if (cleanEmail) {
        const emailAlreadyMember = state.members.some(
          (m) => (m.email || '').trim().toLowerCase() === cleanEmail
        );
        if (emailAlreadyMember) {
          return { ok: false, error: 'Email tersebut sudah terdaftar sebagai anggota aktif.' };
        }
      }
      const member = {
        id: generateId('m'),
        name: invitation.name,
        title: invitation.title,
        email: invitation.email,
        role: invitation.role === 'lead' ? 'lead' : 'member',
      };
      const activity = createActivity({
        actorId: switchToMember ? member.id : activeUser.id,
        targetMemberId: member.id,
        message: `${member.name} (${member.title}) menerima undangan dan bergabung ke tim.`,
      });
      dispatch({
        type: 'ACCEPT_INVITATION',
        payload: {
          invitationId: invitation.id,
          member,
          activity,
          switchToMember,
        },
      });
      notify(
        switchToMember
          ? `Selamat datang, ${member.name}! Anda telah bergabung ke tim.`
          : `${member.name} bergabung ke daftar anggota aktif.`,
        'success'
      );
      return { ok: true, member };
    },
    [isLead, requireLead, state.invitations, state.members, activeUser, notify]
  );

  const cancelInvitation = useCallback(
    (invitationId) => {
      if (!isLead) return requireLead('membatalkan undangan');
      const invitation = (state.invitations || []).find((inv) => inv.id === invitationId);
      if (!invitation) return;
      const activity = createActivity({
        actorId: activeUser.id,
        message: `${activeUser.name} membatalkan undangan untuk ${invitation.name}.`,
      });
      dispatch({
        type: 'CANCEL_INVITATION',
        payload: { invitationId, activity },
      });
      notify(`Undangan untuk ${invitation.name} dibatalkan.`, 'info');
      return { ok: true };
    },
    [isLead, requireLead, state.invitations, activeUser, notify]
  );

  const createTask = useCallback(
    ({ projectId, title, description, assigneeId, dueDate }) => {
      if (!isLead) return requireLead('membuat tugas baru');
      const cleanTitle = (title || '').trim();
      if (!cleanTitle) {
        return { ok: false, error: 'Judul tugas tidak boleh kosong.' };
      }
      const titleMax = validateMaxLength(cleanTitle, 'TASK_TITLE');
      if (!titleMax.ok) {
        return { ok: false, error: titleMax.error };
      }
      const descMax = validateMaxLength(description || '', 'TASK_DESCRIPTION');
      if (!descMax.ok) {
        return { ok: false, error: descMax.error };
      }
      const targetProject = state.projects.find((p) => p.id === projectId);
      if (!targetProject) {
        return { ok: false, error: 'Proyek tidak ditemukan.' };
      }
      const deadlineCheck = validateTaskDueDateAgainstProject(dueDate, targetProject.deadline);
      if (deadlineCheck.isExceeding) {
        return { ok: false, error: deadlineCheck.message };
      }
      if (!state.members.some((m) => m.id === assigneeId)) {
        return { ok: false, error: 'Penanggung jawab tidak ditemukan.' };
      }
      const task = {
        id: generateId('t'),
        projectId,
        title: cleanTitle,
        description: (description || '').trim(),
        status: TASK_STATUS.TODO,
        assigneeId,
        dueDate,
        blocked: false,
        blockerReason: '',
        dependencies: [],
        subtasks: [],
        comments: [],
        attachments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const assigneeName = getMemberName(assigneeId);
      const activity = createActivity({
        actorId: activeUser.id,
        projectId,
        taskId: task.id,
        targetMemberId: assigneeId,
        kind: 'task_assigned',
        message: `${activeUser.name} menambahkan tugas "${task.title}" untuk ${assigneeName}.`,
      });
      dispatch({ type: 'CREATE_TASK', payload: { task, activity } });
      eventBus.emit('task:created', {
        task,
        actorId: activeUser.id,
        timestamp: activity.timestamp,
      });
      notify(`Tugas "${task.title}" ditugaskan ke ${assigneeName}.`, 'success');
      return { ok: true, task };
    },
    [isLead, requireLead, state.projects, state.members, activeUser, getMemberName, notify]
  );

  const updateTaskInfo = useCallback(
    (taskId, { projectId, title, description, assigneeId, dueDate }) => {
      if (!isLead) return requireLead('mengubah rincian tugas');
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };
      const cleanTitle = (title || '').trim();
      if (!cleanTitle) {
        return { ok: false, error: 'Judul tugas tidak boleh kosong.' };
      }
      const titleMax = validateMaxLength(cleanTitle, 'TASK_TITLE', { existingValue: task.title });
      if (!titleMax.ok) {
        return { ok: false, error: titleMax.error };
      }
      const descMax = validateMaxLength(description || '', 'TASK_DESCRIPTION', {
        existingValue: task.description,
      });
      if (!descMax.ok) {
        return { ok: false, error: descMax.error };
      }
      const targetProject = state.projects.find((p) => p.id === projectId);
      if (!targetProject) {
        return { ok: false, error: 'Proyek tidak ditemukan.' };
      }
      const deadlineCheck = validateTaskDueDateAgainstProject(dueDate, targetProject.deadline);
      if (deadlineCheck.isExceeding) {
        return { ok: false, error: deadlineCheck.message };
      }
      if (!state.members.some((m) => m.id === assigneeId)) {
        return { ok: false, error: 'Penanggung jawab tidak ditemukan.' };
      }

      if (projectId !== task.projectId) {
        const dependentTasks = state.tasks.filter(
          (t) =>
            t.id !== task.id &&
            Array.isArray(t.dependencies) &&
            t.dependencies.includes(task.id)
        );
        if (dependentTasks.length > 0) {
          const names = dependentTasks.map((t) => `"${t.title}"`).join(', ');
          return {
            ok: false,
            error: `Proyek tugas tidak dapat dipindahkan karena menjadi prasyarat bagi: ${names}. Lepas prasyarat tersebut terlebih dahulu.`,
          };
        }
      }

      const updates = {
        projectId,
        title: cleanTitle,
        description: (description || '').trim(),
        assigneeId,
        dueDate,
      };
      if (
        projectId !== task.projectId &&
        Array.isArray(task.dependencies) &&
        task.dependencies.length > 0
      ) {
        const targetProjectTaskIds = new Set(
          state.tasks.filter((t) => t.projectId === projectId).map((t) => t.id)
        );
        updates.dependencies = task.dependencies.filter((depId) => targetProjectTaskIds.has(depId));
      }

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: projectId || task.projectId,
        taskId: task.id,
        message: `${activeUser.name} memperbarui detail tugas "${cleanTitle}".`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates,
          activity,
        },
      });
      notify('Detail tugas diperbarui.', 'success');
      return { ok: true };
    },
    [isLead, requireLead, state.tasks, state.projects, state.members, activeUser, notify]
  );

  const deleteTask = useCallback(
    (taskId) => {
      if (!isLead) return requireLead('menghapus tugas');
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (selectedTaskId === taskId) setSelectedTaskId(null);
      const fileIds = (Array.isArray(task.attachments) ? task.attachments : [])
        .filter((att) => att.kind === 'file')
        .map((att) => att.id);
      if (fileIds.length > 0) {
        deleteAttachmentBlobs(fileIds);
      }
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId,
        targetMemberId: task.assigneeId,
        kind: 'task_deleted',
        taskTitle: task.title,
        actorName: activeUser.name,
        message: `${activeUser.name} menghapus tugas "${task.title}".`,
      });
      dispatch({ type: 'DELETE_TASK', payload: { taskId, activity } });
      notify(`Tugas "${task.title}" dihapus.`, 'info');
      return { ok: true };
    },
    [isLead, requireLead, state.tasks, selectedTaskId, activeUser, notify]
  );

  const setTaskStatus = useCallback(
    (taskId, rawNextStatus, options = {}) => {
      const silent = Boolean(options?.silent);
      const referenceTasks = Array.isArray(options?.referenceTasks) ? options.referenceTasks : state.tasks;
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };

      let nextStatus = rawNextStatus === 'active' ? TASK_STATUS.IN_PROGRESS : rawNextStatus;
      if (!isValidTaskStatus(nextStatus)) return { ok: false };
      if (task.status === TASK_STATUS.DONE && nextStatus !== TASK_STATUS.DONE) {
        nextStatus = TASK_STATUS.IN_PROGRESS;
      }
      if (task.status === nextStatus) return { ok: false };

      if (!canManageTask(task)) {
        const msg = 'Hanya Lead atau penanggung jawab tugas ini yang dapat mengubah statusnya.';
        if (!silent) notify(msg, 'warning');
        return { ok: false, error: msg };
      }

      if (task.status === TASK_STATUS.DONE && nextStatus !== TASK_STATUS.DONE) {
        const reopenGuard = canReopenTask(task.id, referenceTasks);
        if (!reopenGuard.allowed) {
          if (!silent) notify(reopenGuard.reason, 'warning');
          return {
            ok: false,
            error: reopenGuard.reason,
            dependentTaskIds: reopenGuard.dependentTaskIds,
          };
        }
      }

      if (task.status === TASK_STATUS.TODO && nextStatus === TASK_STATUS.IN_PROGRESS) {
        const startGuard = canStartTask(task, referenceTasks);
        if (!startGuard.allowed) {
          if (!silent) notify(startGuard.reason, 'warning');
          return {
            ok: false,
            error: startGuard.reason,
            blockingTaskIds: startGuard.blockingTaskIds,
          };
        }
      }

      if (nextStatus === TASK_STATUS.DONE) {
        const guard = canCompleteTask(task, referenceTasks);
        if (!guard.allowed) {
          if (!silent) notify(guard.reason, 'warning');
          return {
            ok: false,
            error: guard.reason,
            blockingTaskIds: guard.blockingTaskIds,
          };
        }
      }

      const nowIso = new Date().toISOString();
      const updates = { status: nextStatus };
      if (nextStatus === TASK_STATUS.IN_PROGRESS && !task.startedAt) {
        updates.startedAt = nowIso;
      }

      const activityMessage =
        nextStatus === TASK_STATUS.DONE
          ? `${activeUser.name} menyelesaikan tugas "${task.title}".`
          : task.status === TASK_STATUS.DONE
            ? `${activeUser.name} membuka kembali tugas "${task.title}" (Sedang Dikerjakan).`
            : nextStatus === TASK_STATUS.IN_PROGRESS
              ? `${activeUser.name} mulai mengerjakan tugas "${task.title}".`
              : `${activeUser.name} mengembalikan "${task.title}" ke Belum Dimulai.`;

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        message: activityMessage,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates,
          activity,
        },
      });
      eventBus.emit('task:statusChanged', {
        taskId,
        fromStatus: task.status,
        toStatus: nextStatus,
        actorId: activeUser.id,
        timestamp: activity.timestamp,
      });
      if (!silent) {
        notify(
          nextStatus === TASK_STATUS.DONE
            ? `Tugas "${task.title}" ditandai Selesai.`
            : nextStatus === TASK_STATUS.IN_PROGRESS
              ? task.status === TASK_STATUS.DONE
                ? `Tugas "${task.title}" dibuka kembali (Sedang Dikerjakan).`
                : `Tugas "${task.title}" kini Sedang Dikerjakan.`
              : `Tugas "${task.title}" dikembalikan ke Belum Dimulai.`,
          nextStatus === TASK_STATUS.DONE ? 'success' : 'info'
        );
      }
      return { ok: true };
    },
    [state.tasks, activeUser, canManageTask, notify]
  );

  const reassignTask = useCallback(
    (taskId, newAssigneeId, reason = '', options = {}) => {
      const silent = Boolean(options?.silent);
      if (!isLead) return requireLead('mengalihkan tugas antar anggota');
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || task.assigneeId === newAssigneeId) return { ok: false };
      if (task.status === TASK_STATUS.DONE) {
        const msg = 'Tugas yang sudah selesai harus dibuka kembali sebelum dapat dialihkan.';
        if (!silent) notify(msg, 'warning');
        return { ok: false, error: msg };
      }
      if (!state.members.some((m) => m.id === newAssigneeId)) {
        return { ok: false, error: 'Penanggung jawab tujuan tidak ditemukan.' };
      }
      const reasonValidation = validateHandoverReason(task, reason, options);
      if (!reasonValidation.valid) {
        return { ok: false, error: reasonValidation.error };
      }
      const oldName = getMemberName(task.assigneeId);
      const newName = getMemberName(newAssigneeId);
      const cleanReason = String(reason || '').trim();

      const nextComments = cleanReason
        ? [
            ...(Array.isArray(task.comments) ? task.comments : []),
            {
              id: generateId('cmt'),
              authorId: activeUser.id,
              text: `[Pengalihan dari ${oldName} ke ${newName}] ${cleanReason}`,
              createdAt: new Date().toISOString(),
            },
          ]
        : Array.isArray(task.comments)
          ? task.comments
          : [];

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        targetMemberId: newAssigneeId,
        previousAssigneeId: task.assigneeId,
        taskTitle: task.title,
        newAssigneeName: newName,
        actorName: activeUser.name,
        kind: 'task_reassigned',
        message: cleanReason
          ? `${activeUser.name} mengalihkan "${task.title}" dari ${oldName} ke ${newName} — Alasan: ${cleanReason}.`
          : `${activeUser.name} mengalihkan "${task.title}" dari ${oldName} ke ${newName}.`,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { assigneeId: newAssigneeId, comments: nextComments },
          activity,
        },
      });
      eventBus.emit('task:reassigned', {
        taskId,
        fromAssigneeId: task.assigneeId,
        toAssigneeId: newAssigneeId,
        actorId: activeUser.id,
        timestamp: activity.timestamp,
      });
      if (!silent) notify(`Tugas dialihkan dari ${oldName} ke ${newName}.`, 'info');
      return { ok: true };
    },
    [isLead, requireLead, state.tasks, state.members, activeUser, getMemberName, notify]
  );

  const batchReassignTasks = useCallback(
    (taskIds = [], newAssigneeId, reason = '', options = {}) => {
      if (!isLead) return requireLead('mengalihkan tugas secara massal');
      const cleanReason = String(reason || '').trim();
      if (!newAssigneeId || !state.members.some((m) => m.id === newAssigneeId)) {
        return { ok: false, error: 'Pilih penanggung jawab tujuan yang valid.' };
      }

      const uniqueIds = [...new Set(Array.isArray(taskIds) ? taskIds : [])];
      const matchedTasks = uniqueIds
        .map((id) => state.tasks.find((t) => t.id === id))
        .filter(Boolean);
      const activeMatched = matchedTasks.filter((t) => t.status !== TASK_STATUS.DONE);

      if (matchedTasks.length > 0 && activeMatched.length === 0) {
        return {
          ok: false,
          error: 'Tugas yang sudah selesai harus dibuka kembali sebelum dapat dialihkan.',
        };
      }

      const eligible = activeMatched.filter((t) => t.assigneeId !== newAssigneeId);

      if (eligible.length === 0) {
        return {
          ok: false,
          error: 'Semua tugas aktif terpilih sudah dipegang oleh anggota tujuan.',
        };
      }

      const reasonValidation = validateHandoverReason(eligible, cleanReason, options);
      if (!reasonValidation.valid) {
        return { ok: false, error: reasonValidation.error };
      }

      const reassignedIds = [];
      for (const task of eligible) {
        const res = reassignTask(task.id, newAssigneeId, cleanReason, {
          ...options,
          silent: true,
        });
        if (res?.ok) reassignedIds.push(task.id);
      }

      const targetName = getMemberName(newAssigneeId);
      if (reassignedIds.length > 0) {
        notify(`${reassignedIds.length} tugas berhasil dialihkan ke ${targetName}.`, 'info');
      }
      return { ok: reassignedIds.length > 0, reassignedIds };
    },
    [isLead, requireLead, state.members, state.tasks, reassignTask, getMemberName, notify]
  );

  const updateTaskBlocker = useCallback(
    (taskId, blocked, blockerReason = '') => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, error: 'Tugas tidak ditemukan.' };
      if (!canManageTask(task)) {
        const msg = 'Hanya Lead atau penanggung jawab tugas ini yang dapat mengubah status hambatan.';
        notify(msg, 'warning');
        return { ok: false, error: msg };
      }
      if (Boolean(blocked) && task.status === 'done') {
        return { ok: false, error: 'Tugas yang sudah selesai tidak dapat ditandai terhambat.' };
      }
      const validation = validateBlockerUpdate(blocked, blockerReason);
      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      const nextBlocked = Boolean(blocked);
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        kind: nextBlocked ? 'blocker_reported' : 'blocker_cleared',
        message: nextBlocked
          ? `${activeUser.name} menandai "${task.title}" terhambat: ${validation.normalizedReason}.`
          : `${activeUser.name} menyelesaikan status hambatan pada "${task.title}".`,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: {
            blocked: nextBlocked,
            blockerReason: validation.normalizedReason,
          },
          activity,
        },
      });
      notify(
        nextBlocked
          ? `Hambatan dicatat pada "${task.title}".`
          : `Hambatan pada "${task.title}" telah dibuka.`,
        nextBlocked ? 'warning' : 'success'
      );
      return { ok: true };
    },
    [state.tasks, activeUser, canManageTask, notify]
  );

  const updateTaskDependencies = useCallback(
    (taskId, depIds = []) => {
      if (!isLead) return requireLead('mengatur prasyarat tugas');
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, error: 'Tugas tidak ditemukan.' };
      const validation = validateDependencyConsistencyForTask(task, depIds, state.tasks);
      if (!validation.valid) {
        return { ok: false, error: validation.error };
      }

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        message: `${activeUser.name} memperbarui prasyarat tugas "${task.title}".`,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { dependencies: validation.normalizedDependencies },
          activity,
        },
      });
      notify('Prasyarat tugas diperbarui.', 'info');
      return { ok: true };
    },
    [isLead, requireLead, state.tasks, activeUser, notify]
  );

  const addComment = useCallback(
    (taskId, text) => {
      const cleaned = text.trim();
      if (cleaned.length < 2) {
        return { ok: false, error: 'Komentar minimal 2 karakter.' };
      }
      const maxCheck = validateMaxLength(cleaned, 'COMMENT_TEXT');
      if (!maxCheck.ok) {
        return { ok: false, error: maxCheck.error };
      }
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };

      const comment = {
        id: generateId('cmt'),
        authorId: activeUser.id,
        text: cleaned,
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        targetMemberId: task.assigneeId,
        kind: 'task_comment',
        message: `${activeUser.name} menulis komentar pada "${task.title}".`,
      });
      const existingComments = Array.isArray(task.comments) ? task.comments : [];

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { comments: [...existingComments, comment] },
          activity,
        },
      });
      notify('Komentar terkirim.', 'success');
      return { ok: true };
    },
    [state.tasks, activeUser, notify]
  );

  const addSubtask = useCallback(
    (taskId, text) => {
      const cleaned = text.trim();
      if (cleaned.length < 2) {
        return { ok: false, error: 'Langkah sub-tugas minimal 2 karakter.' };
      }
      const maxCheck = validateMaxLength(cleaned, 'SUBTASK_TEXT');
      if (!maxCheck.ok) {
        return { ok: false, error: maxCheck.error };
      }
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };
      if (!canManageTask(task)) {
        return {
          ok: false,
          error: 'Hanya Lead atau penanggung jawab tugas ini yang dapat menambah sub-tugas.',
        };
      }

      const currentSubtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
      const nextSubtask = {
        id: generateId('sub'),
        text: cleaned,
        done: false,
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        targetMemberId: task.assigneeId,
        message: `${activeUser.name} menambahkan sub-tugas "${cleaned}" pada "${task.title}".`,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { subtasks: [...currentSubtasks, nextSubtask] },
          activity,
        },
      });
      notify('Sub-tugas ditambahkan.', 'success');
      return { ok: true };
    },
    [state.tasks, activeUser, canManageTask, notify]
  );

  const toggleSubtask = useCallback(
    (taskId, subtaskId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !canManageTask(task)) return;
      const currentSubtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
      const target = currentSubtasks.find((s) => s.id === subtaskId);
      if (!target) return;

      const markingDone = !target.done;
      const nowISO = new Date().toISOString();
      const previousCompletedById =
        typeof target.completedById === 'string' && target.completedById.trim()
          ? target.completedById.trim()
          : null;

      const updatedSubtasks = currentSubtasks.map((s) => {
        if (s.id !== subtaskId) return s;
        if (markingDone) {
          return {
            id: s.id,
            text: s.text,
            done: true,
            completedById: activeUser.id,
            completedAt: nowISO,
          };
        }
        return {
          id: s.id,
          text: s.text,
          done: false,
        };
      });
      const doneCount = updatedSubtasks.filter((s) => s.done).length;
      const activity = markingDone
        ? createActivity({
            actorId: activeUser.id,
            actorName: activeUser.name,
            projectId: task.projectId,
            taskId: task.id,
            targetMemberId: task.assigneeId,
            subtaskId: target.id,
            subtaskTitle: target.text,
            kind: 'subtask_completed',
            message:
              doneCount === updatedSubtasks.length
                ? `${activeUser.name} menyelesaikan sub-tugas "${target.text}" dan menuntaskan seluruh sub-tugas (${doneCount}/${updatedSubtasks.length}) pada "${task.title}".`
                : `${activeUser.name} menyelesaikan sub-tugas "${target.text}" (${doneCount}/${updatedSubtasks.length}) pada "${task.title}".`,
          })
        : createActivity({
            actorId: activeUser.id,
            actorName: activeUser.name,
            projectId: task.projectId,
            taskId: task.id,
            targetMemberId: task.assigneeId,
            subtaskId: target.id,
            subtaskTitle: target.text,
            previousCompletedById,
            kind: 'subtask_reopened',
            message: previousCompletedById
              ? `${activeUser.name} membatalkan centang sub-tugas "${target.text}" (sebelumnya diselesaikan oleh ${getMemberName(previousCompletedById)}) pada "${task.title}".`
              : `${activeUser.name} membatalkan centang sub-tugas "${target.text}" pada "${task.title}".`,
          });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { subtasks: updatedSubtasks },
          activity,
        },
      });
    },
    [state.tasks, activeUser, canManageTask, getMemberName]
  );

  const deleteSubtask = useCallback(
    (taskId, subtaskId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !canManageTask(task)) return;
      const currentSubtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
      const target = currentSubtasks.find((s) => s.id === subtaskId);
      if (!target) return;

      const previousCompletedById =
        target.done && typeof target.completedById === 'string' && target.completedById.trim()
          ? target.completedById.trim()
          : null;

      const activity = target.done
        ? createActivity({
            actorId: activeUser.id,
            actorName: activeUser.name,
            projectId: task.projectId,
            taskId: task.id,
            targetMemberId: task.assigneeId,
            subtaskId: target.id,
            subtaskTitle: target.text,
            previousCompletedById,
            kind: 'subtask_deleted_completed',
            message: previousCompletedById
              ? `${activeUser.name} menghapus sub-tugas selesai "${target.text}" (sebelumnya diselesaikan oleh ${getMemberName(previousCompletedById)}) pada "${task.title}".`
              : `${activeUser.name} menghapus sub-tugas selesai "${target.text}" pada "${task.title}".`,
          })
        : null;

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { subtasks: currentSubtasks.filter((s) => s.id !== subtaskId) },
          activity,
        },
      });
    },
    [state.tasks, activeUser, canManageTask, getMemberName]
  );

  const markNotificationRead = useCallback(
    (key) => {
      if (!key || !activeUser?.id) return;
      dispatch({ type: 'MARK_NOTIFS_READ', payload: { userId: activeUser.id, keys: [key] } });
    },
    [activeUser?.id]
  );

  const markAllNotificationsRead = useCallback(
    (keys) => {
      if (!Array.isArray(keys) || keys.length === 0 || !activeUser?.id) return;
      dispatch({ type: 'MARK_NOTIFS_READ', payload: { userId: activeUser.id, keys } });
    },
    [activeUser?.id]
  );

  const addTaskAttachmentFile = useCallback(
    async (taskId, file) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, error: 'Tugas tidak ditemukan.' };
      if (!canManageTask(task)) {
        return {
          ok: false,
          error: 'Hanya Lead atau penanggung jawab tugas ini yang dapat mengunggah lampiran.',
        };
      }
      const currentAttachments = Array.isArray(task.attachments) ? task.attachments : [];
      if (currentAttachments.length >= MAX_ATTACHMENTS_PER_TASK) {
        return {
          ok: false,
          error: `Maksimal ${MAX_ATTACHMENTS_PER_TASK} lampiran per tugas.`,
        };
      }

      const validation = validateAttachmentFile(file);
      if (!validation.ok) {
        return validation;
      }

      const attachmentId = generateId('att');
      await saveAttachmentBlob(attachmentId, file);

      const nextAttachment = {
        id: attachmentId,
        kind: 'file',
        name: file.name.trim().slice(0, 140),
        url: '',
        mimeType: validation.mimeType,
        size: file.size,
        demoSeedKey: '',
        uploadedById: activeUser.id,
        uploadedAt: new Date().toISOString(),
      };

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        targetMemberId: task.assigneeId,
        message: `${activeUser.name} mengunggah lampiran "${nextAttachment.name}" pada "${task.title}".`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { attachments: [...currentAttachments, nextAttachment] },
          activity,
        },
      });
      notify(`Lampiran "${nextAttachment.name}" berhasil diunggah.`, 'success');
      return { ok: true, attachment: nextAttachment };
    },
    [state.tasks, activeUser, canManageTask, notify]
  );

  const addTaskAttachmentLink = useCallback(
    (taskId, { label, url }) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false, error: 'Tugas tidak ditemukan.' };
      if (!canManageTask(task)) {
        return {
          ok: false,
          error: 'Hanya Lead atau penanggung jawab tugas ini yang dapat menautkan lampiran.',
        };
      }
      const currentAttachments = Array.isArray(task.attachments) ? task.attachments : [];
      if (currentAttachments.length >= MAX_ATTACHMENTS_PER_TASK) {
        return {
          ok: false,
          error: `Maksimal ${MAX_ATTACHMENTS_PER_TASK} lampiran per tugas.`,
        };
      }

      const urlCheck = sanitizeHttpUrl(url);
      if (!urlCheck.ok) {
        return { ok: false, error: urlCheck.error };
      }

      const cleanLabel = String(label || '').trim();
      const displayName = (cleanLabel || `Tautan (${urlCheck.hostname})`).slice(0, 140);

      const nextAttachment = {
        id: generateId('att'),
        kind: 'link',
        name: displayName,
        url: urlCheck.url,
        mimeType: '',
        size: 0,
        demoSeedKey: '',
        uploadedById: activeUser.id,
        uploadedAt: new Date().toISOString(),
      };

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        targetMemberId: task.assigneeId,
        message: `${activeUser.name} menautkan hasil kerja "${displayName}" pada "${task.title}".`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { attachments: [...currentAttachments, nextAttachment] },
          activity,
        },
      });
      notify('Tautan lampiran ditambahkan.', 'success');
      return { ok: true, attachment: nextAttachment };
    },
    [state.tasks, activeUser, canManageTask, notify]
  );

  const removeTaskAttachment = useCallback(
    (taskId, attachmentId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !canManageTask(task)) return;
      const currentAttachments = Array.isArray(task.attachments) ? task.attachments : [];
      const target = currentAttachments.find((att) => att.id === attachmentId);
      if (!target) return;

      if (target.kind === 'file') {
        deleteAttachmentBlobs([attachmentId]);
      }

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        targetMemberId: task.assigneeId,
        message: `${activeUser.name} menghapus lampiran "${target.name}" dari "${task.title}".`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: {
            attachments: currentAttachments.filter((att) => att.id !== attachmentId),
          },
          activity,
        },
      });
      notify(`Lampiran "${target.name}" dihapus.`, 'info');
    },
    [state.tasks, activeUser, canManageTask, notify]
  );

  const resetDemoData = useCallback(() => {
    if (!isLead) return requireLead('mereset data demo workspace');
    setSelectedTaskId(null);
    setPendingSubtaskCompletion(null);
    pendingSubtaskCallbackRef.current = null;
    clearAllAttachmentBlobs();
    dispatch({ type: 'RESET_DEMO' });
    notify('Data demo dikembalikan ke kondisi awal.', 'success');
    return { ok: true };
  }, [isLead, requireLead, notify]);

  const exportWorkspaceData = useCallback(() => {
    if (!isLead) return requireLead('mengekspor backup JSON workspace');
    const json = serializeWorkspaceBackup({
      members: state.members,
      invitations: state.invitations,
      projects: state.projects,
      tasks: state.tasks,
      activities: state.activities,
      readNotifKeysByUser: state.readNotifKeysByUser,
      activeUserId: activeUser?.id || '',
      theme: state.theme,
    });
    return { ok: true, json };
  }, [
    isLead,
    requireLead,
    state.members,
    state.invitations,
    state.projects,
    state.tasks,
    state.activities,
    state.readNotifKeysByUser,
    activeUser?.id,
    state.theme,
  ]);

  const importWorkspaceData = useCallback(
    (rawData) => {
      if (!isLead) return requireLead('memulihkan backup JSON workspace');
      const normalized = normalizeState(rawData);
      if (!normalized) {
        const msg = 'Struktur backup SELARAS tidak lengkap atau tidak dikenali.';
        notify(msg, 'warning');
        return { ok: false, error: msg };
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(normalized));
        storageWarnedRef.current = false;
      } catch {
        const msg =
          'Gagal memulihkan backup: penyimpanan browser penuh atau dibatasi.';
        notify(msg, 'warning');
        return { ok: false, error: msg };
      }
      persistBlockedRef.current = false;
      skipNextPersistRef.current = true;
      setSelectedTaskId(null);
      clearAllAttachmentBlobs();
      dispatch({ type: 'SYNC_FROM_STORAGE', payload: normalized });
      notify('Data workspace berhasil dipulihkan dari backup JSON.', 'success');
      return { ok: true };
    },
    [isLead, requireLead, notify]
  );

  const requestTaskStatusChange = useCallback(
    (taskId, rawNextStatus, onSuccess = null) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };

      let nextStatus = rawNextStatus === 'active' ? TASK_STATUS.IN_PROGRESS : rawNextStatus;
      if (nextStatus !== TASK_STATUS.DONE) {
        const res = setTaskStatus(taskId, nextStatus);
        if (res?.ok) onSuccess?.(res);
        return res;
      }

      if (!canManageTask(task)) {
        return setTaskStatus(taskId, nextStatus);
      }

      const completeGuard = canCompleteTask(task, state.tasks);
      if (!completeGuard.allowed) {
        return setTaskStatus(taskId, nextStatus);
      }

      const subInfo = getIncompleteSubtasksInfo(task);
      if (subInfo.hasIncomplete) {
        pendingSubtaskCallbackRef.current = typeof onSuccess === 'function' ? onSuccess : null;
        setPendingSubtaskCompletion({
          mode: 'single',
          taskIds: [task.id],
          taskTitle: task.title,
          remainingCount: subInfo.remainingCount,
          totalCount: subInfo.totalCount,
        });
        return { ok: false, pendingConfirmation: true };
      }

      const res = setTaskStatus(taskId, nextStatus);
      if (res?.ok) onSuccess?.(res);
      return res;
    },
    [state.tasks, canManageTask, setTaskStatus]
  );

  const requestBatchComplete = useCallback(
    (taskIds = [], onSuccess = null) => {
      const snapshotTasks = state.tasks;
      const uniqueIds = [...new Set(Array.isArray(taskIds) ? taskIds : [])];
      const candidates = uniqueIds
        .map((id) => snapshotTasks.find((t) => t.id === id))
        .filter((t) => t && t.status !== TASK_STATUS.DONE);

      if (candidates.length === 0) {
        return { ok: false, completedIds: [], failedIds: [], pendingIds: [] };
      }

      const completedIds = [];
      const failedIds = [];
      const needsConfirm = [];

      for (const task of candidates) {
        if (!canManageTask(task)) {
          failedIds.push(task.id);
          continue;
        }
        const completeGuard = canCompleteTask(task, snapshotTasks);
        if (!completeGuard.allowed) {
          failedIds.push(task.id);
          continue;
        }
        const subInfo = getIncompleteSubtasksInfo(task);
        if (subInfo.hasIncomplete) {
          needsConfirm.push({ task, subInfo });
        } else {
          const res = setTaskStatus(task.id, TASK_STATUS.DONE, {
            silent: true,
            referenceTasks: snapshotTasks,
          });
          if (res?.ok) completedIds.push(task.id);
          else failedIds.push(task.id);
        }
      }

      const emitBatchSummary = (doneCount, failCount) => {
        if (doneCount > 0 && failCount > 0) {
          notify(
            `${doneCount} tugas berhasil diselesaikan. ${failCount} tugas masih terhambat atau menunggu prasyarat.`,
            'warning'
          );
        } else if (doneCount > 0) {
          notify(`${doneCount} tugas berhasil diselesaikan.`, 'success');
        } else if (failCount > 0) {
          notify(
            `${failCount} tugas belum dapat diselesaikan karena masih terhambat atau menunggu prasyarat.`,
            'warning'
          );
        }
      };

      if (needsConfirm.length > 0) {
        const pendingIds = needsConfirm.map((item) => item.task.id);
        pendingSubtaskCallbackRef.current = typeof onSuccess === 'function' ? onSuccess : null;
        if (needsConfirm.length === 1) {
          const [{ task, subInfo }] = needsConfirm;
          setPendingSubtaskCompletion({
            mode: 'single',
            fromBatch: true,
            taskIds: pendingIds,
            taskTitle: task.title,
            remainingCount: subInfo.remainingCount,
            totalCount: subInfo.totalCount,
            priorCompletedIds: completedIds,
            priorFailedIds: failedIds,
          });
        } else {
          const totalRemaining = needsConfirm.reduce((sum, item) => sum + item.subInfo.remainingCount, 0);
          const totalSubtasks = needsConfirm.reduce((sum, item) => sum + item.subInfo.totalCount, 0);
          setPendingSubtaskCompletion({
            mode: 'batch',
            fromBatch: true,
            taskIds: pendingIds,
            taskCount: needsConfirm.length,
            remainingCount: totalRemaining,
            totalCount: totalSubtasks,
            priorCompletedIds: completedIds,
            priorFailedIds: failedIds,
          });
        }
        if (completedIds.length > 0) {
          onSuccess?.({ completedIds, failedIds, pendingIds });
        }
        return {
          ok: completedIds.length > 0,
          completedIds,
          failedIds,
          pendingIds,
          pendingConfirmation: true,
        };
      }

      emitBatchSummary(completedIds.length, failedIds.length);
      if (completedIds.length > 0) {
        onSuccess?.({ completedIds, failedIds, pendingIds: [] });
      }
      return { ok: completedIds.length > 0, completedIds, failedIds, pendingIds: [] };
    },
    [state.tasks, canManageTask, setTaskStatus, notify]
  );

  const cancelPendingSubtaskCompletion = useCallback(() => {
    const pending = pendingSubtaskCompletion;
    pendingSubtaskCallbackRef.current = null;
    setPendingSubtaskCompletion(null);
    if (pending?.fromBatch) {
      const doneCount = pending.priorCompletedIds?.length || 0;
      const failCount = pending.priorFailedIds?.length || 0;
      if (doneCount > 0 && failCount > 0) {
        notify(
          `${doneCount} tugas berhasil diselesaikan. ${failCount} tugas masih terhambat atau menunggu prasyarat.`,
          'warning'
        );
      } else if (doneCount > 0) {
        notify(`${doneCount} tugas berhasil diselesaikan.`, 'success');
      } else if (failCount > 0) {
        notify(
          `${failCount} tugas belum dapat diselesaikan karena masih terhambat atau menunggu prasyarat.`,
          'warning'
        );
      }
    }
  }, [pendingSubtaskCompletion, notify]);

  const confirmPendingSubtaskCompletion = useCallback(() => {
    const pending = pendingSubtaskCompletion;
    const cb = pendingSubtaskCallbackRef.current;
    pendingSubtaskCallbackRef.current = null;
    setPendingSubtaskCompletion(null);
    if (!pending || !Array.isArray(pending.taskIds)) return { ok: false };

    const snapshotTasks = state.tasks;
    const newlyCompletedIds = [];
    const newlyFailedIds = [];

    for (const id of pending.taskIds) {
      const res = setTaskStatus(id, TASK_STATUS.DONE, {
        silent: Boolean(pending.fromBatch),
        referenceTasks: snapshotTasks,
      });
      if (res?.ok) newlyCompletedIds.push(id);
      else newlyFailedIds.push(id);
    }

    const totalCompletedIds = [...(pending.priorCompletedIds || []), ...newlyCompletedIds];
    const totalFailedIds = [...(pending.priorFailedIds || []), ...newlyFailedIds];

    if (pending.fromBatch) {
      const doneCount = totalCompletedIds.length;
      const failCount = totalFailedIds.length;
      if (doneCount > 0 && failCount > 0) {
        notify(
          `${doneCount} tugas berhasil diselesaikan. ${failCount} tugas masih terhambat atau menunggu prasyarat.`,
          'warning'
        );
      } else if (doneCount > 0) {
        notify(`${doneCount} tugas berhasil diselesaikan.`, 'success');
      } else if (failCount > 0) {
        notify(
          `${failCount} tugas belum dapat diselesaikan karena masih terhambat atau menunggu prasyarat.`,
          'warning'
        );
      }
    }

    if (newlyCompletedIds.length > 0) {
      cb?.({ ok: true, completedIds: newlyCompletedIds, failedIds: totalFailedIds });
    }
    return {
      ok: newlyCompletedIds.length > 0,
      completedIds: totalCompletedIds,
      failedIds: totalFailedIds,
    };
  }, [pendingSubtaskCompletion, state.tasks, setTaskStatus, notify]);

  const toastValue = useMemo(
    () => ({
      toasts,
      dismissToast,
      notify,
    }),
    [toasts, dismissToast, notify]
  );

  const migrationFailed = Boolean(initialLoadRef.current?.migrationFailed);
  const migrationError = initialLoadRef.current?.migrationError || null;

  const value = useMemo(
    () => ({
      ...state,
      migrationFailed,
      migrationError,
      activeUser,
      isLead,
      canManageTask,
      getMemberName,
      notify,
      selectedTaskId,
      selectedTaskFocus,
      openTaskDetail,
      closeTaskDetail,
      switchUser,
      requestSwitchUser,
      pendingUserSwitch,
      confirmPendingUserSwitch,
      cancelPendingUserSwitch,
      setDraftDirty,
      toggleTheme,
      createProject,
      updateProject,
      deleteProject,
      updateMember,
      deleteMember,
      inviteMember,
      acceptInvitation,
      cancelInvitation,
      createTask,
      updateTaskInfo,
      deleteTask,
      setTaskStatus,
      requestTaskStatusChange,
      requestBatchComplete,
      pendingSubtaskCompletion,
      confirmPendingSubtaskCompletion,
      cancelPendingSubtaskCompletion,
      reassignTask,
      batchReassignTasks,
      updateTaskBlocker,
      updateTaskDependencies,
      addComment,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      addTaskAttachmentFile,
      addTaskAttachmentLink,
      removeTaskAttachment,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
      exportWorkspaceData,
      importWorkspaceData,
    }),
    [
      state,
      migrationFailed,
      migrationError,
      activeUser,
      isLead,
      canManageTask,
      getMemberName,
      notify,
      selectedTaskId,
      selectedTaskFocus,
      openTaskDetail,
      closeTaskDetail,
      switchUser,
      requestSwitchUser,
      pendingUserSwitch,
      confirmPendingUserSwitch,
      cancelPendingUserSwitch,
      setDraftDirty,
      toggleTheme,
      createProject,
      updateProject,
      deleteProject,
      updateMember,
      deleteMember,
      inviteMember,
      acceptInvitation,
      cancelInvitation,
      createTask,
      updateTaskInfo,
      deleteTask,
      setTaskStatus,
      requestTaskStatusChange,
      requestBatchComplete,
      pendingSubtaskCompletion,
      confirmPendingSubtaskCompletion,
      cancelPendingSubtaskCompletion,
      reassignTask,
      batchReassignTasks,
      updateTaskBlocker,
      updateTaskDependencies,
      addComment,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      addTaskAttachmentFile,
      addTaskAttachmentLink,
      removeTaskAttachment,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
      exportWorkspaceData,
      importWorkspaceData,
    ]
  );

  return (
    <ToastContext.Provider value={toastValue}>
      <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>
    </ToastContext.Provider>
  );
}

export function useToasts() {
  const ctx = useContext(ToastContext);
  if (!ctx) {
    throw new Error('useToasts harus dipanggil di dalam WorkspaceProvider');
  }
  return ctx;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace harus dipanggil di dalam WorkspaceProvider');
  }
  return ctx;
}

/**
 * Mendaftarkan status perubahan form yang belum disimpan untuk konfirmasi pergantian akun (FLOW-005).
 */
export function useUnsavedDraft(draftKey, isDirty) {
  const { setDraftDirty } = useWorkspace();
  useEffect(() => {
    if (!draftKey) return undefined;
    setDraftDirty(draftKey, Boolean(isDirty));
    return () => {
      setDraftDirty(draftKey, false);
    };
  }, [draftKey, isDirty, setDraftDirty]);
}
