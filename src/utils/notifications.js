import { formatDateID, formatDateTimeID, isDueSoon, isOverdue } from './format.js';
import { TASK_STATUS } from './taskStatus.js';

const MAX_PERSONAL_ACTIVITY_NOTIFS = 15;
const MAX_TEAM_ACTIVITY_NOTIFS = 6;

function classifyPersonalActivity(act) {
  const kind = act?.kind || '';
  const msg = String(act?.message || '').toLowerCase();

  if (kind === 'task_reassigned' || msg.includes('mengalihkan')) {
    return { tone: 'assigned', badge: 'Pengalihan Tugas' };
  }
  if (kind === 'task_assigned' || msg.includes('menambahkan tugas')) {
    return { tone: 'assigned', badge: 'Tugas Baru' };
  }
  if (kind === 'task_comment' || msg.includes('komentar')) {
    return { tone: 'personal', badge: 'Komentar Tugas' };
  }
  return { tone: 'personal', badge: 'Tugas Anda' };
}

/**
 * Menyusun daftar notifikasi terpisah antara Notifikasi Personal dan Aktivitas Umum Tim.
 * - Hambatan aktif dikirim ke seluruh Lead (tidak bocor ke Member lain).
 * - Notifikasi personal tidak tergeser batas 6 aktivitas umum tim.
 * - Menggunakan key deterministik agar tidak duplikat saat render ulang/refresh.
 * - Tugas yang sudah dihapus tidak menghasilkan navigasi rusak.
 */
export function buildUserNotifications({
  activeUser,
  tasks = [],
  projects = [],
  members = [],
  activities = [],
  readNotifKeysByUser = {},
}) {
  if (!activeUser || !activeUser.id) {
    return { personal: [], team: [], all: [], unreadKeys: [] };
  }

  const safeTasks = Array.isArray(tasks) ? tasks : [];
  const safeProjects = Array.isArray(projects) ? projects : [];
  const safeMembers = Array.isArray(members) ? members : [];
  const safeActivities = Array.isArray(activities) ? activities : [];

  const projectMap = new Map(safeProjects.map((p) => [p.id, p.name]));
  const memberMap = new Map(safeMembers.map((m) => [m.id, m.name]));
  const taskMap = new Map(safeTasks.map((t) => [t.id, t]));
  const readKeys = new Set(readNotifKeysByUser?.[activeUser.id] || []);
  const isLead = activeUser.role === 'lead';

  const personal = [];
  const seenKeys = new Set();
  const usedActivityIds = new Set();

  const pushPersonal = (item) => {
    if (!item || seenKeys.has(item.key)) return;
    seenKeys.add(item.key);
    personal.push({
      ...item,
      section: 'personal',
      read: readKeys.has(item.key),
    });
  };

  // 1. Hambatan aktif -> diterima seluruh Lead (tugas selesai tidak pernah dianggap terhambat)
  if (isLead) {
    safeTasks.forEach((task) => {
      if (!task || task.status === TASK_STATUS.DONE || task.blocked !== true) return;
      const projName = projectMap.get(task.projectId) || 'Proyek';
      const ownerName = memberMap.get(task.assigneeId) || 'Anggota';
      const reason = String(task.blockerReason || '').trim() || 'Perlu bantuan koordinasi';
      const key = `blocker:${task.id}:${reason}`;
      pushPersonal({
        key,
        tone: 'blocker',
        badge: 'Hambatan Tim',
        title: task.title,
        meta: `${projName} · ${ownerName} — ${reason}`,
        taskId: task.id,
        taskDeleted: false,
      });
    });
  }

  // 2. Pengingat tenggat tugas aktif milik pengguna aktif
  safeTasks.forEach((task) => {
    if (!task || task.assigneeId !== activeUser.id || task.status === TASK_STATUS.DONE) return;
    const projName = projectMap.get(task.projectId) || 'Proyek';

    if (isOverdue(task.dueDate, task.status)) {
      pushPersonal({
        key: `due:${task.id}:${task.dueDate}`,
        tone: 'overdue',
        badge: 'Lewat Tenggat',
        title: task.title,
        meta: `${projName} · Tenggat ${formatDateID(task.dueDate)}`,
        taskId: task.id,
        taskDeleted: false,
      });
    } else if (isDueSoon(task.dueDate, task.status, 3)) {
      pushPersonal({
        key: `soon:${task.id}:${task.dueDate}`,
        tone: 'soon',
        badge: 'Tenggat Dekat',
        title: task.title,
        meta: `${projName} · Tenggat ${formatDateID(task.dueDate)}`,
        taskId: task.id,
        taskDeleted: false,
      });
    }
  });

  // 3. Aktivitas personal untuk pengguna aktif (penugasan, pengalihan, komentar)
  let personalActCount = 0;
  for (const act of safeActivities) {
    if (personalActCount >= MAX_PERSONAL_ACTIVITY_NOTIFS) break;
    if (!act || act.actorId === activeUser.id) continue;
    if (act.kind === 'blocker_reported') continue;

    const relatedTask = act.taskId ? taskMap.get(act.taskId) : null;
    const isPersonalTarget =
      act.targetMemberId === activeUser.id ||
      (Boolean(relatedTask) && relatedTask.assigneeId === activeUser.id);

    if (!isPersonalTarget) continue;

    const taskDeleted = Boolean(act.taskId) && !relatedTask;
    const { tone, badge } = classifyPersonalActivity(act);
    const timeLabel = formatDateTimeID(act.timestamp);

    usedActivityIds.add(act.id);
    personalActCount += 1;
    pushPersonal({
      key: `act:${act.id}`,
      tone,
      badge,
      title: act.message,
      meta: taskDeleted ? `${timeLabel} · Tugas sudah dihapus` : timeLabel,
      taskId: relatedTask ? relatedTask.id : null,
      taskDeleted,
    });
  }

  // 4. Aktivitas Umum Tim (maks 6 terbaru, terpisah dari personal)
  const team = [];
  for (const act of safeActivities) {
    if (team.length >= MAX_TEAM_ACTIVITY_NOTIFS) break;
    if (!act || act.actorId === activeUser.id || usedActivityIds.has(act.id)) continue;
    if (act.kind === 'blocker_reported') continue;
    if (act.targetMemberId && act.targetMemberId !== activeUser.id) continue;

    const key = `act:${act.id}`;
    if (seenKeys.has(key)) continue;
    seenKeys.add(key);

    const relatedTask = act.taskId ? taskMap.get(act.taskId) : null;
    const taskDeleted = Boolean(act.taskId) && !relatedTask;
    const timeLabel = formatDateTimeID(act.timestamp);

    team.push({
      key,
      section: 'team',
      tone: 'activity',
      badge: 'Aktivitas Tim',
      title: act.message,
      meta: taskDeleted ? `${timeLabel} · Tugas sudah dihapus` : timeLabel,
      taskId: relatedTask ? relatedTask.id : null,
      taskDeleted,
      read: readKeys.has(key),
    });
  }

  const all = [...personal, ...team];
  const unreadKeys = all.filter((item) => !item.read).map((item) => item.key);

  return { personal, team, all, unreadKeys };
}
