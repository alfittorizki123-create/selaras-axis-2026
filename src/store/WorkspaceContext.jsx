import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useState } from 'react';
import { createSeedData } from '../data/seedData.js';
import { generateId } from '../utils/format.js';

const STORAGE_KEY = 'selaras_v2_workspace';

const WorkspaceContext = createContext(null);

function loadInitialState() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (
        parsed &&
        Array.isArray(parsed.members) &&
        parsed.members.length > 0 &&
        Array.isArray(parsed.projects) &&
        Array.isArray(parsed.tasks) &&
        Array.isArray(parsed.activities)
      ) {
        return {
          ...parsed,
          tasks: parsed.tasks.map((t) => ({
            ...t,
            comments: Array.isArray(t.comments) ? t.comments : [],
            subtasks: Array.isArray(t.subtasks) ? t.subtasks : [],
          })),
          invitations: Array.isArray(parsed.invitations) ? parsed.invitations : [],
          readNotifKeysByUser:
            parsed.readNotifKeysByUser && typeof parsed.readNotifKeysByUser === 'object'
              ? parsed.readNotifKeysByUser
              : {},
          activeUserId: parsed.activeUserId || parsed.members[0].id,
          theme: parsed.theme === 'dark' ? 'dark' : 'light',
        };
      }
    }
  } catch {
    // Fallback bersih ke seedData jika penyimpanan lokal tidak terbaca
  }

  const seed = createSeedData();
  return {
    ...seed,
    activeUserId: seed.members[0].id,
    theme: 'light',
  };
}

function createActivity({ actorId, projectId = null, taskId = null, targetMemberId = null, message }) {
  return {
    id: generateId('act'),
    timestamp: new Date().toISOString(),
    actorId,
    projectId,
    taskId,
    targetMemberId,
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

    case 'UPDATE_PROJECT': {
      const { projectId, updates, activity } = action.payload;
      return {
        ...state,
        projects: state.projects.map((p) => (p.id === projectId ? { ...p, ...updates } : p)),
        activities: activity ? [activity, ...state.activities] : state.activities,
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

    case 'UPDATE_MEMBER': {
      const { memberId, updates, activity } = action.payload;
      return {
        ...state,
        members: state.members.map((m) => (m.id === memberId ? { ...m, ...updates } : m)),
        activities: activity ? [activity, ...state.activities] : state.activities,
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
        activities: activity ? [activity, ...state.activities] : state.activities,
      };
    }

    case 'INVITE_MEMBER': {
      const { invitation, activity } = action.payload;
      return {
        ...state,
        invitations: [invitation, ...(state.invitations || [])],
        activities: [activity, ...state.activities],
      };
    }

    case 'ACCEPT_INVITATION': {
      const { invitationId, member, activity, switchToMember } = action.payload;
      return {
        ...state,
        members: [...state.members, member],
        invitations: (state.invitations || []).filter((inv) => inv.id !== invitationId),
        activeUserId: switchToMember ? member.id : state.activeUserId,
        activities: [activity, ...state.activities],
      };
    }

    case 'CANCEL_INVITATION': {
      const { invitationId, activity } = action.payload;
      return {
        ...state,
        invitations: (state.invitations || []).filter((inv) => inv.id !== invitationId),
        activities: activity ? [activity, ...state.activities] : state.activities,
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
        activities: [activity, ...state.activities],
      };
    }

    case 'UPDATE_TASK': {
      const { taskId, updates, activity } = action.payload;
      return {
        ...state,
        tasks: state.tasks.map((t) =>
          t.id === taskId ? { ...t, ...updates, updatedAt: new Date().toISOString() } : t
        ),
        activities: activity ? [activity, ...state.activities] : state.activities,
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

    case 'RESET_DEMO': {
      const seed = createSeedData();
      return {
        ...seed,
        activeUserId: seed.members[0].id,
        theme: state.theme,
      };
    }

    default:
      return state;
  }
}

export function WorkspaceProvider({ children }) {
  const [state, dispatch] = useReducer(workspaceReducer, undefined, loadInitialState);
  const [selectedTaskId, setSelectedTaskId] = useState(null);
  const [toasts, setToasts] = useState([]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Abaikan jika penyimpanan penuh/private
    }
  }, [state]);

  useEffect(() => {
    const root = document.documentElement;
    if (state.theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
  }, [state.theme]);

  const dismissToast = useCallback((id) => {
    setToasts((prev) => prev.filter((t) => t.id !== id));
  }, []);

  const notify = useCallback((message, tone = 'info') => {
    const id = generateId('toast');
    setToasts((prev) => [...prev.slice(-2), { id, message, tone }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3400);
  }, []);

  const activeUser = useMemo(
    () => state.members.find((m) => m.id === state.activeUserId) || state.members[0],
    [state.members, state.activeUserId]
  );

  const getMemberName = useCallback(
    (memberId) => state.members.find((m) => m.id === memberId)?.name || 'Anggota',
    [state.members]
  );

  const openTaskDetail = useCallback((taskId) => setSelectedTaskId(taskId), []);
  const closeTaskDetail = useCallback(() => setSelectedTaskId(null), []);

  const switchUser = useCallback(
    (memberId) => {
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return;
      dispatch({ type: 'SWITCH_USER', memberId });
      notify(`Aktif sebagai ${target.name}`, 'info');
    },
    [state.members, notify]
  );

  const toggleTheme = useCallback(() => {
    dispatch({ type: 'TOGGLE_THEME' });
  }, []);

  const createProject = useCallback(
    ({ name, categoryTag, description, deadline }) => {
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
        message: `${activeUser.name} membuat proyek baru "${project.name}".`,
      });
      dispatch({ type: 'CREATE_PROJECT', payload: { project, activity } });
      notify(`Proyek "${project.name}" berhasil dibuat.`, 'success');
      return { ok: true, project };
    },
    [activeUser, notify]
  );

  const updateProject = useCallback(
    (projectId, { name, categoryTag, description, deadline }) => {
      const proj = state.projects.find((p) => p.id === projectId);
      if (!proj) return { ok: false };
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
    [state.projects, activeUser, notify]
  );

  const deleteProject = useCallback(
    (projectId) => {
      const proj = state.projects.find((p) => p.id === projectId);
      if (!proj) return;
      if (selectedTaskId) {
        const selectedTask = state.tasks.find((t) => t.id === selectedTaskId);
        if (selectedTask?.projectId === projectId) setSelectedTaskId(null);
      }
      const activity = createActivity({
        actorId: activeUser.id,
        message: `${activeUser.name} menghapus proyek "${proj.name}".`,
      });
      dispatch({ type: 'DELETE_PROJECT', payload: { projectId, activity } });
      notify(`Proyek "${proj.name}" dihapus.`, 'info');
    },
    [state.projects, state.tasks, selectedTaskId, activeUser, notify]
  );

  const addMember = useCallback(
    ({ name, title }) => {
      const member = {
        id: generateId('m'),
        name: name.trim(),
        title: title.trim(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        message: `${activeUser.name} menambahkan ${member.name} (${member.title}) ke tim.`,
      });
      dispatch({ type: 'ADD_MEMBER', payload: { member, activity } });
      notify(`${member.name} berhasil ditambahkan ke tim.`, 'success');
      return { ok: true, member };
    },
    [activeUser, notify]
  );

  const updateMember = useCallback(
    (memberId, { name, title, email }) => {
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false, error: 'Anggota tidak ditemukan.' };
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

      const updates = {
        name: name.trim(),
        title: title.trim(),
        email: cleanEmail,
      };
      const activity = createActivity({
        actorId: activeUser.id,
        targetMemberId: memberId,
        message: `${activeUser.name} memperbarui profil anggota ${updates.name} (${updates.title}).`,
      });
      dispatch({ type: 'UPDATE_MEMBER', payload: { memberId, updates, activity } });
      notify(`Profil ${updates.name} diperbarui.`, 'success');
      return { ok: true };
    },
    [state.members, state.invitations, activeUser, notify]
  );

  const deleteMember = useCallback(
    (memberId, fallbackAssigneeId) => {
      if (state.members.length <= 1) {
        notify('Minimal harus ada 1 anggota aktif di ruang kerja.', 'info');
        return { ok: false };
      }
      const target = state.members.find((m) => m.id === memberId);
      if (!target) return { ok: false };
      const fallback =
        state.members.find((m) => m.id === fallbackAssigneeId && m.id !== memberId) ||
        state.members.find((m) => m.id !== memberId);
      if (!fallback) return { ok: false };

      const reassignedCount = state.tasks.filter((t) => t.assigneeId === memberId).length;
      const actorId = activeUser.id === memberId ? fallback.id : activeUser.id;
      const actorName = activeUser.id === memberId ? fallback.name : activeUser.name;
      const activity = createActivity({
        actorId,
        targetMemberId: fallback.id,
        message:
          reassignedCount > 0
            ? `${actorName} menghapus ${target.name} dari tim (${reassignedCount} tugas dialihkan ke ${fallback.name}).`
            : `${actorName} menghapus ${target.name} dari tim.`,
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
    [state.members, state.tasks, activeUser, notify]
  );

  const inviteMember = useCallback(
    ({ name, title, email }) => {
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
        token: `gabung-${Math.random().toString(36).slice(2, 8)}`,
        name: name.trim(),
        title: title.trim(),
        email: cleanEmail,
        invitedById: activeUser.id,
        createdAt: new Date().toISOString(),
      };
      const activity = createActivity({
        actorId: activeUser.id,
        message: `${activeUser.name} mengundang ${invitation.name} (${invitation.email}) bergabung ke tim.`,
      });
      dispatch({ type: 'INVITE_MEMBER', payload: { invitation, activity } });
      notify(`Undangan bergabung dibuat untuk ${invitation.name}.`, 'success');
      return { ok: true, invitation };
    },
    [state.members, state.invitations, activeUser, notify]
  );

  const acceptInvitation = useCallback(
    (inviteIdOrToken, { switchToMember = false } = {}) => {
      const invitation = (state.invitations || []).find(
        (inv) => inv.id === inviteIdOrToken || inv.token === inviteIdOrToken
      );
      if (!invitation) {
        return { ok: false, error: 'Undangan tidak ditemukan atau sudah diterima sebelumnya.' };
      }
      const member = {
        id: generateId('m'),
        name: invitation.name,
        title: invitation.title,
        email: invitation.email,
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
    [state.invitations, activeUser, notify]
  );

  const cancelInvitation = useCallback(
    (invitationId) => {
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
    },
    [state.invitations, activeUser, notify]
  );

  const createTask = useCallback(
    ({ projectId, title, description, assigneeId, dueDate }) => {
      const task = {
        id: generateId('t'),
        projectId,
        title: title.trim(),
        description: (description || '').trim(),
        status: 'active',
        assigneeId,
        dueDate,
        subtasks: [],
        comments: [],
        createdAt: new Date().toISOString(),
        updatedAt: new Date().toISOString(),
      };
      const assigneeName = getMemberName(assigneeId);
      const activity = createActivity({
        actorId: activeUser.id,
        projectId,
        taskId: task.id,
        targetMemberId: assigneeId,
        message: `${activeUser.name} menambahkan tugas "${task.title}" untuk ${assigneeName}.`,
      });
      dispatch({ type: 'CREATE_TASK', payload: { task, activity } });
      notify(`Tugas "${task.title}" ditugaskan ke ${assigneeName}.`, 'success');
      return { ok: true, task };
    },
    [activeUser, getMemberName, notify]
  );

  const updateTaskInfo = useCallback(
    (taskId, { projectId, title, description, assigneeId, dueDate }) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };

      const activity = createActivity({
        actorId: activeUser.id,
        projectId: projectId || task.projectId,
        taskId: task.id,
        message: `${activeUser.name} memperbarui detail tugas "${title.trim()}".`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: {
            projectId,
            title: title.trim(),
            description: (description || '').trim(),
            assigneeId,
            dueDate,
          },
          activity,
        },
      });
      notify('Detail tugas diperbarui.', 'success');
      return { ok: true };
    },
    [state.tasks, activeUser, notify]
  );

  const deleteTask = useCallback(
    (taskId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      if (selectedTaskId === taskId) setSelectedTaskId(null);
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId,
        message: `${activeUser.name} menghapus tugas "${task.title}".`,
      });
      dispatch({ type: 'DELETE_TASK', payload: { taskId, activity } });
      notify(`Tugas "${task.title}" dihapus.`, 'info');
    },
    [state.tasks, selectedTaskId, activeUser, notify]
  );

  const setTaskStatus = useCallback(
    (taskId, nextStatus) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || task.status === nextStatus) return;
      const activity = createActivity({
        actorId: activeUser.id,
        projectId: task.projectId,
        taskId: task.id,
        message:
          nextStatus === 'done'
            ? `${activeUser.name} menyelesaikan tugas "${task.title}".`
            : `${activeUser.name} mengaktifkan kembali tugas "${task.title}".`,
      });
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { status: nextStatus },
          activity,
        },
      });
      notify(
        nextStatus === 'done'
          ? `Tugas "${task.title}" ditandai Selesai.`
          : `Tugas "${task.title}" kembali Aktif.`,
        nextStatus === 'done' ? 'success' : 'info'
      );
    },
    [state.tasks, activeUser, notify]
  );

  const reassignTask = useCallback(
    (taskId, newAssigneeId, reason = '') => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task || task.assigneeId === newAssigneeId) return { ok: false };
      const oldName = getMemberName(task.assigneeId);
      const newName = getMemberName(newAssigneeId);
      const cleanReason = reason.trim();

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
      notify(`Tugas dialihkan dari ${oldName} ke ${newName}.`, 'info');
      return { ok: true };
    },
    [state.tasks, activeUser, getMemberName, notify]
  );

  const addComment = useCallback(
    (taskId, text) => {
      const cleaned = text.trim();
      if (cleaned.length < 2) {
        return { ok: false, error: 'Komentar minimal 2 karakter.' };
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
        message: `${activeUser.name} menulis komentar pada "${task.title}".`,
      });

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { comments: [...task.comments, comment] },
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
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return { ok: false };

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
    [state.tasks, activeUser, notify]
  );

  const toggleSubtask = useCallback(
    (taskId, subtaskId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const currentSubtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
      const target = currentSubtasks.find((s) => s.id === subtaskId);
      if (!target) return;

      const updatedSubtasks = currentSubtasks.map((s) =>
        s.id === subtaskId ? { ...s, done: !s.done } : s
      );
      const doneCount = updatedSubtasks.filter((s) => s.done).length;
      const activity =
        !target.done && doneCount === updatedSubtasks.length
          ? createActivity({
              actorId: activeUser.id,
              projectId: task.projectId,
              taskId: task.id,
              targetMemberId: task.assigneeId,
              message: `${activeUser.name} menuntaskan seluruh sub-tugas (${doneCount}/${updatedSubtasks.length}) pada "${task.title}".`,
            })
          : null;

      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { subtasks: updatedSubtasks },
          activity,
        },
      });
    },
    [state.tasks, activeUser]
  );

  const deleteSubtask = useCallback(
    (taskId, subtaskId) => {
      const task = state.tasks.find((t) => t.id === taskId);
      if (!task) return;
      const currentSubtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
      dispatch({
        type: 'UPDATE_TASK',
        payload: {
          taskId,
          updates: { subtasks: currentSubtasks.filter((s) => s.id !== subtaskId) },
          activity: null,
        },
      });
    },
    [state.tasks]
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

  const resetDemoData = useCallback(() => {
    setSelectedTaskId(null);
    dispatch({ type: 'RESET_DEMO' });
    notify('Data demo dikembalikan ke kondisi awal.', 'success');
  }, [notify]);

  const value = useMemo(
    () => ({
      ...state,
      activeUser,
      getMemberName,
      toasts,
      dismissToast,
      notify,
      selectedTaskId,
      openTaskDetail,
      closeTaskDetail,
      switchUser,
      toggleTheme,
      createProject,
      updateProject,
      deleteProject,
      addMember,
      updateMember,
      deleteMember,
      inviteMember,
      acceptInvitation,
      cancelInvitation,
      createTask,
      updateTaskInfo,
      deleteTask,
      setTaskStatus,
      reassignTask,
      addComment,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
    }),
    [
      state,
      activeUser,
      getMemberName,
      toasts,
      dismissToast,
      notify,
      selectedTaskId,
      openTaskDetail,
      closeTaskDetail,
      switchUser,
      toggleTheme,
      createProject,
      updateProject,
      deleteProject,
      addMember,
      updateMember,
      deleteMember,
      inviteMember,
      acceptInvitation,
      cancelInvitation,
      createTask,
      updateTaskInfo,
      deleteTask,
      setTaskStatus,
      reassignTask,
      addComment,
      addSubtask,
      toggleSubtask,
      deleteSubtask,
      markNotificationRead,
      markAllNotificationsRead,
      resetDemoData,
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
