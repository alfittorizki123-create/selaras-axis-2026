import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useReducer,
  useState,
} from 'react';
import { createSeedData } from '../data/seedData.js';
import { generateId } from '../utils/format.js';
import { getSmartRebalanceSuggestion, STATUS_META } from '../utils/workload.js';

const STORAGE_KEY = 'selaras_workspace_v1';

const DEFAULT_WALKTHROUGH = {
  workloadTested: false,
  memberFlowTested: false,
  reviewTested: false,
  reportTested: false,
};

function buildInitialState() {
  try {
    const saved = localStorage.getItem(STORAGE_KEY);
    if (saved) {
      const parsed = JSON.parse(saved);
      if (
        parsed &&
        Array.isArray(parsed.members) &&
        parsed.members.length > 0 &&
        Array.isArray(parsed.projects) &&
        Array.isArray(parsed.tasks) &&
        Array.isArray(parsed.activities)
      ) {
        const hasActiveUser = parsed.members.some((m) => m.id === parsed.activeUserId);
        return {
          members: parsed.members,
          projects: parsed.projects,
          tasks: parsed.tasks,
          activities: parsed.activities,
          activeUserId: hasActiveUser ? parsed.activeUserId : parsed.members[0].id,
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
          walkthrough: { ...DEFAULT_WALKTHROUGH, ...(parsed.walkthrough || {}) },
        };
      }
    }
  } catch {
    // Jika storage rusak atau diblokir, lanjut muat data demo awal
  }

  const seed = createSeedData();
  return {
    ...seed,
    activeUserId: seed.members[0].id,
    theme: 'light',
    walkthrough: { ...DEFAULT_WALKTHROUGH },
  };
}

function createActivity({ actorId, projectId = null, taskId = null, type, message }) {
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorId,
    projectId,
    taskId,
    type,
    message,
  };
}

function workspaceReducer(state, action) {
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
        activities: [activity, ...state.activities],
      };
    }

    case 'DELETE_PROJECT': {
      const { projectId, activity } = action.payload;
      return {
        ...state,
        projects: state.projects.filter((p) => p.id !== projectId),
        tasks: state.tasks.filter((t) => t.projectId !== projectId),
        activities: [activity, ...state.activities],
      };
    }

    case 'ADD_MEMBER': {
      const { member, activity } = action.payload;
      return {
        ...state,
        members: [...state.members, member],
        activities: [activity, ...state.activities],
      };
    }

    case 'CREATE_TASK': {
      const { task, activity } = action.payload;
      return {
        ...state,
        tasks: [task, ...state.tasks],
        activities: [activity, ...state.activities],
        walkthrough: { ...state.walkthrough, workloadTested: true },
      };
    }

    case 'UPDATE_TASK': {
      const { taskId, updates, activity, walkthroughPatch } = action.payload;
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === taskId ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
        ),
        activities: activity ? [activity, ...state.activities] : state.activities,
        walkthrough: walkthroughPatch
          ? { ...state.walkthrough, ...walkthroughPatch }
          : state.walkthrough,
      };
    }

    case 'DELETE_TASK': {
      const { taskId, activity } = action.payload;
      return {
        ...state,
        tasks: state.tasks.filter((t) => t.id !== taskId),
        activities: [activity, ...state.activities],
      };
    }

    case 'MARK_WALKTHROUGH':
      return {
        ...state,
        walkthrough: { ...state.walkthrough, ...action.patch },
      };

    case 'RESET_DEMO': {
      const seed = createSeedData();
      return {
        ...seed,
        activeUserId: seed.members[0].id,
        theme: state.theme,
        walkthrough: { ...DEFAULT_WALKTHROUGH },
      };
    }

    case 'IMPORT_WORKSPACE': {
      const { members, projects, tasks, activities } = action.payload;
      const defaultLead = members.find((m) => m.role === 'lead') || members[0];
      return {
        ...state,
        members,
        projects,
        tasks,
        activities,
        activeUserId: defaultLead.id,
      };
    }

    default:
      return state;
  }
}

const WorkspaceContext = createContext(null);

export function WorkspaceProvider({ children }) {
  const [state, dispatch] = useReducer(workspaceReducer, undefined, buildInitialState);
  const [toasts, setToasts] = useState([]);
  const [selectedTaskId, setSelectedTaskId] = useState(null);

  // Sinkronkan tema Light/Dark ke <html>
  useEffect(() => {
    document.documentElement.classList.toggle('dark', state.theme === 'dark');
  }, [state.theme]);

  // Simpan otomatis ke localStorage setiap ada perubahan
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Abaikan jika kuota storage penuh
    }
  }, [state]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((item) => item.id !== id));
  }, []);

  const notify = useCallback(
    (message, tone = 'info') => {
      const id = generateId('toast');
      setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
      window.setTimeout(() => {
        dismissToast(id);
      }, 3600);
    },
    [dismissToast]
  );

  const activeUser = useMemo(
    () => state.members.find((m) => m.id === state.activeUserId) || state.members[0],
    [state.members, state.activeUserId]
  );

  const isLead = activeUser?.role === 'lead';

  const canEditTask = useCallback(
    (task) => {
      if (!task || !activeUser) return false;
      return activeUser.role === 'lead' || task.assigneeId === activeUser.id;
    },
    [activeUser]
  );

  const getMemberName = useCallback(
    (id) => state.members.find((m) => m.id === id)?.name || 'Anggota',
    [state.members]
  );

  const switchUser = useCallback(
    (memberId) => {
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return;
      dispatch({ type: 'SWITCH_USER', memberId });
      const roleLabel = target.role === 'lead' ? 'Team Lead' : 'Anggota Tim';
      notify(`Beralih ke ${target.name} (${roleLabel})`, 'info');
    },
    [state.members, notify]
  );

  const toggleTheme = useCallback(() => {
    dispatch({ type: 'TOGGLE_THEME' });
  }, []);

  const openTaskDetail = useCallback((taskId) => setSelectedTaskId(taskId), []);
  const closeTaskDetail = useCallback(() => setSelectedTaskId(null), []);

  const createProject = useCallback(
    ({ name, categoryTag, description, deadline }) => {
      if (!isLead) {
        notify('Khusus Team Lead — ganti peran di header untuk membuat proyek.', 'warning');
        return { ok: false };
      }
      const project = {
        id: generateId('p'),
        name: name.trim(),
        categoryTag: (categoryTag || 'Umum').trim(),
        description: (description || '').trim(),
        deadline,
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: project.id,
        type: 'project',
        message: `${activeUser.name} membuat proyek baru "${project.name}".`,
      });
      dispatch({ type: 'CREATE_PROJECT', payload: { project, activity } });
      notify(`Proyek "${project.name}" berhasil dibuat.`, 'success');
      return { ok: true, project };
    },
    [isLead, activeUser, notify]
  );

  const deleteProject = useCallback(
    (projectId) => {
      if (!isLead) {
        notify('Khusus Team Lead untuk menghapus proyek.', 'warning');
        return;
      }
      const target = state.projects.find((p) => p.id === projectId);
      if (!target) return;
      const selectedTask = state.tasks.find((t) => t.id === selectedTaskId);
      if (selectedTask?.projectId === projectId) {
        setSelectedTaskId(null);
      }
      const activity = createActivity({
        actorId: activeUser.id,
        projectId,
        type: 'project',
        message: `${activeUser.name} menghapus proyek "${target.name}".`,
      });
      dispatch({ type: 'DELETE_PROJECT', payload: { projectId, activity } });
      notify(`Proyek "${target.name}" dihapus.`, 'info');
    },
    [isLead, state.projects, state.tasks, selectedTaskId, activeUser, notify]
  );

  const addMember = useCallback(
    ({ name, title, role = 'member', capacityPoints = 8 }) => {
      if (!isLead) {
        notify('Khusus Team Lead untuk menambah anggota tim.', 'warning');
        return { ok: false };
      }
      const member = {
        id: generateId('m'),
        name: name.trim(),
        role: role === 'lead' ? 'lead' : 'member',
        title: (title || 'Anggota Tim').trim(),
        capacityPoints: Math.min(16, Math.max(4, Number(capacityPoints) || 8)),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        type: 'member',
        message: `${activeUser.name} menambahkan anggota baru: ${member.name} (${member.title}).`,
      });
      dispatch({ type: 'ADD_MEMBER', payload: { member, activity } });
      notify(`${member.name} ditambahkan ke tim & tersedia di Role Switcher.`, 'success');
      return { ok: true, member };
    },
    [isLead, activeUser, notify]
  );

  const createTask = useCallback(
    ({ projectId, title, description, weight, assigneeId, dueDate, subtasks = [], forcedOverload = false }) => {
      if (!isLead) {
        notify('Khusus Team Lead — ganti peran di header untuk membuat tugas.', 'warning');
        return { ok: false };
      }
      const now = new Date().toISOString();
      const task = {
        id: generateId('t'),
        projectId,
        title: title.trim(),
        description: (description || '').trim(),
        status: 'todo',
        weight: Number(weight) || 2,
        assigneeId,
        dueDate,
        isBlocked: false,
        blockerReason: '',
        subtasks: subtasks
          .filter((s) => s.trim())
          .map((s) => ({ id: generateId('st'), title: s.trim(), done: false })),
        comments: [],
        createdAt: now,
        updatedAt: now,
      };
      const assigneeName = getMemberName(assigneeId);
      const overloadNote = forcedOverload ? ' (dilanjutkan meski berstatus Overload)' : '';
      const activity = createActivity({
        actorId: activeUser.id,
        projectId,
        taskId: task.id,
        type: 'assign',
        message: `${activeUser.name} menugaskan "${task.title}" kepada ${assigneeName}${overloadNote}.`,
      });
      dispatch({ type: 'CREATE_TASK', payload: { task, activity } });
      notify(`Tugas "${task.title}" ditugaskan ke ${assigneeName}.`, 'success');
      return { ok: true, task };
    },
    [isLead, activeUser, getMemberName, notify]
  );

  const deleteTask = useCallback(
    (taskId) => {
      if (!isLead) {
        notify('Khusus Team Lead untuk menghapus tugas.', 'warning');
        return;
      }
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (selectedTaskId === taskId) setSelectedTaskId(null);
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId,
        type: 'status',
        message: `${activeUser.name} menghapus tugas "${task.title}".`,
      });
      dispatch({ type: 'DELETE_TASK', payload: { taskId, activity } });
      notify(`Tugas "${task.title}" dihapus.`, 'info');
    },
    [isLead, state.tasks, selectedTaskId, activeUser, notify]
  );

  const reassignTask = useCallback(
    (taskId, newAssigneeId, isSmartRebalance = false) => {
      if (!isLead) {
        notify('Khusus Team Lead — ganti peran di header untuk mengalihkan tugas.', 'warning');
        return { ok: false };
      }
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || task.assigneeId === newAssigneeId) return { ok: false };

      const oldName = getMemberName(task.assigneeId);
      const newName = getMemberName(newAssigneeId);
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        type: isSmartRebalance ? 'rebalance' : 'assign',
        message: isSmartRebalance
          ? `${activeUser.name} menerapkan Smart Rebalance: mengalihkan "${task.title}" dari ${oldName} ke ${newName}.`
          : `${activeUser.name} mengalihkan tugas "${task.title}" dari ${oldName} ke ${newName}.`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { assigneeId: newAssigneeId },
          activity,
          walkthroughPatch: { workloadTested: true },
        },
      });
      notify(
        isSmartRebalance
          ? `Smart Rebalance diterapkan! "${task.title}" dialihkan ke ${newName}.`
          : `Tugas dialihkan dari ${oldName} ke ${newName}.`,
        'success'
      );
      return { ok: true };
    },
    [isLead, state.tasks, activeUser, getMemberName, notify]
  );

  const applySmartRebalance = useCallback(() => {
    if (!isLead) {
      notify('Khusus Team Lead — ganti peran ke Nadia Pratama untuk menerapkan saran.', 'warning');
      return { ok: false };
    }
    const suggestion = getSmartRebalanceSuggestion(state.members, state.tasks);
    if (!suggestion) {
      notify('Beban kerja seluruh tim sudah seimbang.', 'info');
      return { ok: false };
    }
    return reassignTask(suggestion.task.id, suggestion.toMember.id, true);
  }, [isLead, state.members, state.tasks, reassignTask, notify]);

  const moveTaskStatus = useCallback(
    (taskId, newStatus) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || task.status === newStatus) return { ok: false };

      if (!canEditTask(task)) {
        const owner = getMemberName(task.assigneeId);
        notify(
          `Tugas ini milik ${owner}. Beralih ke akun ${owner} atau Team Lead untuk mengubah status.`,
          'warning'
        );
        return { ok: false };
      }

      if (!isLead && newStatus === 'done') {
        notify(
          'Hanya Team Lead yang dapat menyetujui tugas ke Selesai — ajukan ke Perlu Review atau ganti peran di header.',
          'warning'
        );
        return { ok: false };
      }

      const updates = { status: newStatus };
      if (newStatus === 'done') {
        updates.isBlocked = false;
        updates.blockerReason = '';
      }

      const type =
        newStatus === 'in_review'
          ? 'review_submit'
          : newStatus === 'done'
            ? 'approve'
            : 'status';

      const statusLabel = STATUS_META[newStatus]?.label || newStatus;
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        type,
        message:
          newStatus === 'in_review'
            ? `${activeUser.name} mengajukan tugas "${task.title}" ke tahap Perlu Review.`
            : newStatus === 'done'
              ? `${activeUser.name} menyetujui tugas "${task.title}" menjadi Selesai.`
              : `${activeUser.name} memindahkan "${task.title}" ke status ${statusLabel}.`,
      });

      const walkthroughPatch =
        newStatus === 'in_review' && !isLead
          ? { memberFlowTested: true }
          : newStatus === 'done' && isLead
            ? { reviewTested: true }
            : null;

      dispatch({
        type: 'UPDATE_TASK',
        payload: { taskId, updates, activity, walkthroughPatch },
      });
      notify(`Status "${task.title}" diperbarui ke ${statusLabel}.`, 'success');
      return { ok: true };
    },
    [state.tasks, canEditTask, isLead, activeUser, getMemberName, notify]
  );

  const approveTask = useCallback(
    (taskId) => {
      if (!isLead) {
        notify('Hanya Team Lead yang dapat menyetujui tugas.', 'warning');
        return { ok: false };
      }
      return moveTaskStatus(taskId, 'done');
    },
    [isLead, moveTaskStatus, notify]
  );

  const requestRevision = useCallback(
    (taskId, note) => {
      if (!isLead) {
        notify('Hanya Team Lead yang dapat meminta revisi.', 'warning');
        return { ok: false };
      }
      const cleanNote = (note || '').trim();
      if (cleanNote.length < 5) {
        return { ok: false, error: 'Catatan revisi wajib diisi minimal 5 karakter.' };
      }
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };

      const comment = {
        id: generateId('c'),
        authorId: activeUser.id,
        text: `Permintaan Revisi: ${cleanNote}`,
        type: 'revision',
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        type: 'revision',
        message: `${activeUser.name} meminta revisi pada "${task.title}" (${cleanNote}).`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: {
            status: 'in_progress',
            comments: [...task.comments, comment],
          },
          activity,
          walkthroughPatch: { reviewTested: true },
        },
      });
      notify(`Revisi dikirim untuk "${task.title}". Status kembali ke Dikerjakan.`, 'warning');
      return { ok: true };
    },
    [isLead, state.tasks, activeUser, notify]
  );

  const setBlocker = useCallback(
    (taskId, reason) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };
      if (!canEditTask(task)) {
        notify('Hanya pemilik tugas atau Team Lead yang dapat menandai Blocker.', 'warning');
        return { ok: false };
      }
      const cleanReason = (reason || '').trim();
      if (cleanReason.length < 5) {
        return { ok: false, error: 'Alasan kendala (Blocker) wajib diisi minimal 5 karakter.' };
      }

      const comment = {
        id: generateId('c'),
        authorId: activeUser.id,
        text: `Ditandai Blocker: ${cleanReason}`,
        type: 'blocker',
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        type: 'blocker',
        message: `${activeUser.name} menandai Blocker pada "${task.title}" (${cleanReason}).`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: {
            isBlocked: true,
            blockerReason: cleanReason,
            comments: [...task.comments, comment],
          },
          activity,
          walkthroughPatch: !isLead ? { memberFlowTested: true } : null,
        },
      });
      notify(`Blocker dicatat dan langsung tampil di Radar Dashboard.`, 'warning');
      return { ok: true };
    },
    [state.tasks, canEditTask, activeUser, isLead, notify]
  );

  const resolveBlocker = useCallback(
    (taskId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !canEditTask(task)) {
        notify('Hanya pemilik tugas atau Team Lead yang dapat menyelesaikan Blocker.', 'warning');
        return { ok: false };
      }
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        type: 'blocker',
        message: `${activeUser.name} menyatakan kendala (Blocker) pada "${task.title}" telah teratasi.`,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { isBlocked: false, blockerReason: '' },
          activity,
        },
      });
      notify(`Blocker pada "${task.title}" ditandai teratasi.`, 'success');
      return { ok: true };
    },
    [state.tasks, canEditTask, activeUser, notify]
  );

  const toggleSubtask = useCallback(
    (taskId, subtaskId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (!canEditTask(task)) {
        notify('Hanya pemilik tugas atau Team Lead yang dapat mencentang subtask.', 'warning');
        return;
      }
      const updated = task.subtasks.map((st) =>
        st.id === subtaskId ? { ...st, done: !st.done } : st
      );
      dispatch({
        type: 'UPDATE_TASK',
        payload: { taskId, updates: { subtasks: updated }, activity: null },
      });
    },
    [state.tasks, canEditTask, notify]
  );

  const addSubtask = useCallback(
    (taskId, title) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || !canEditTask(task)) return { ok: false };
      const clean = (title || '').trim();
      if (clean.length < 2) return { ok: false };
      const next = [...task.subtasks, { id: generateId('st'), title: clean, done: false }];
      dispatch({
        type: 'UPDATE_TASK',
        payload: { taskId, updates: { subtasks: next }, activity: null },
      });
      return { ok: true };
    },
    [state.tasks, canEditTask]
  );

  const addComment = useCallback(
    (taskId, text) => {
      const task = state.tasks.find((t) => t.id === taskId);
      const clean = (text || '').trim();
      if (!task || clean.length < 2) {
        return { ok: false, error: 'Komentar minimal 2 karakter.' };
      }
      const comment = {
        id: generateId('c'),
        authorId: activeUser.id,
        text: clean,
        type: 'comment',
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        type: 'status',
        message: `${activeUser.name} mengomentari tugas "${task.title}".`,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { comments: [...task.comments, comment] },
          activity,
        },
      });
      notify('Komentar berhasil ditambahkan.', 'success');
      return { ok: true };
    },
    [state.tasks, activeUser, notify]
  );

  const markReportTested = useCallback(() => {
    dispatch({ type: 'MARK_WALKTHROUGH', patch: { reportTested: true } });
  }, []);

  const resetDemoData = useCallback(() => {
    setSelectedTaskId(null);
    dispatch({ type: 'RESET_DEMO' });
    notify('Data demo berhasil dikembalikan ke kondisi awal.', 'success');
  }, [notify]);

  const exportWorkspaceJSON = useCallback(() => {
    return JSON.stringify(
      {
        app: 'SELARAS',
        version: 1,
        exportedAt: new Date().toISOString(),
        data: {
          members: state.members,
          projects: state.projects,
          tasks: state.tasks,
          activities: state.activities,
        },
      },
      null,
      2
    );
  }, [state.members, state.projects, state.tasks, state.activities]);

  const importWorkspaceJSON = useCallback(
    (rawText) => {
      try {
        const parsed = JSON.parse(rawText);
        const source = parsed?.data || parsed;
        if (
          !source ||
          !Array.isArray(source.members) ||
          source.members.length === 0 ||
          !Array.isArray(source.projects) ||
          !Array.isArray(source.tasks) ||
          !Array.isArray(source.activities)
        ) {
          return {
            ok: false,
            error: 'Format JSON tidak valid. Pastikan file berasal dari ekspor SELARAS.',
          };
        }
        const validMembers = source.members.every((m) => m.id && m.name && m.role);
        const validTasks = source.tasks.every((t) => t.id && t.title && t.status);
        if (!validMembers || !validTasks) {
          return {
            ok: false,
            error: 'Isi data anggota atau tugas tidak lengkap. Restore dibatalkan agar data aman.',
          };
        }
        setSelectedTaskId(null);
        dispatch({ type: 'IMPORT_WORKSPACE', payload: source });
        notify('Backup data JSON berhasil dipulihkan!', 'success');
        return { ok: true };
      } catch {
        return {
          ok: false,
          error: 'File gagal dibaca sebagai JSON. Periksa kembali file backup Anda.',
        };
      }
    },
    [notify]
  );

  const walkthroughCount = useMemo(
    () => Object.values(state.walkthrough).filter(Boolean).length,
    [state.walkthrough]
  );

  const value = useMemo(
    () => ({
      ...state,
      activeUser,
      isLead,
      canEditTask,
      getMemberName,
      toasts,
      dismissToast,
      notify,
      selectedTaskId,
      openTaskDetail,
      closeTaskDetail,
      walkthroughCount,
      switchUser,
      toggleTheme,
      createProject,
      deleteProject,
      addMember,
      createTask,
      deleteTask,
      reassignTask,
      applySmartRebalance,
      moveTaskStatus,
      approveTask,
      requestRevision,
      setBlocker,
      resolveBlocker,
      toggleSubtask,
      addSubtask,
      addComment,
      markReportTested,
      resetDemoData,
      exportWorkspaceJSON,
      importWorkspaceJSON,
    }),
    [
      state,
      activeUser,
      isLead,
      canEditTask,
      getMemberName,
      toasts,
      dismissToast,
      notify,
      selectedTaskId,
      openTaskDetail,
      closeTaskDetail,
      walkthroughCount,
      switchUser,
      toggleTheme,
      createProject,
      deleteProject,
      addMember,
      createTask,
      deleteTask,
      reassignTask,
      applySmartRebalance,
      moveTaskStatus,
      approveTask,
      requestRevision,
      setBlocker,
      resolveBlocker,
      toggleSubtask,
      addSubtask,
      addComment,
      markReportTested,
      resetDemoData,
      exportWorkspaceJSON,
      importWorkspaceJSON,
    ]
  );

  return <WorkspaceContext.Provider value={value}>{children}</WorkspaceContext.Provider>;
}

export function useWorkspace() {
  const ctx = useContext(WorkspaceContext);
  if (!ctx) {
    throw new Error('useWorkspace harus dipanggil di dalam WorkspaceProvider');
  }
  return ctx;
}