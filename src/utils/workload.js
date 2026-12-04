import { isOverdue, formatDateID } from './format.js';

export const WEIGHT_META = {
  1: { label: 'Ringan', points: 1, badgeClass: 'bg-slate-100 text-slate-700 dark:bg-slate-700/70 dark:text-slate-200' },
  2: { label: 'Sedang', points: 2, badgeClass: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300' },
  3: { label: 'Berat', points: 3, badgeClass: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300' },
};

export const STATUS_META = {
  todo: { id: 'todo', label: 'Todo', shortLabel: 'Todo' },
  in_progress: { id: 'in_progress', label: 'Dikerjakan', shortLabel: 'Dikerjakan' },
  in_review: { id: 'in_review', label: 'Perlu Review', shortLabel: 'Review' },
  done: { id: 'done', label: 'Selesai', shortLabel: 'Selesai' },
};

export const STATUS_ORDER = ['todo', 'in_progress', 'in_review', 'done'];

export function classifyLoad(points, capacity = 8) {
  const cap = Math.max(1, Number(capacity) || 8);
  const ratio = points / cap;
  const percent = Math.round(ratio * 100);

  if (ratio > 1) {
    return { points, capacity: cap, percent, level: 'overload', label: 'Overload' };
  }
  if (ratio > 0.625) {
    return { points, capacity: cap, percent, level: 'busy', label: 'Padat' };
  }
  return { points, capacity: cap, percent, level: 'safe', label: 'Aman' };
}

export function getMemberLoad(member, tasks) {
  const activeTasks = tasks.filter(
    (t) => t.assigneeId === member.id && t.status !== 'done'
  );
  const points = activeTasks.reduce((sum, t) => sum + (Number(t.weight) || 1), 0);
  return {
    ...classifyLoad(points, member.capacityPoints),
    activeTasks,
  };
}

export function simulateMemberLoad(member, tasks, addedWeight, excludeTaskId = null) {
  const basePoints = tasks
    .filter(
      (t) =>
        t.assigneeId === member.id &&
        t.status !== 'done' &&
        t.id !== excludeTaskId
    )
    .reduce((sum, t) => sum + (Number(t.weight) || 1), 0);

  return classifyLoad(basePoints + (Number(addedWeight) || 1), member.capacityPoints);
}

export function findRecommendedAssignee(members, tasks, weight, excludeMemberId = null, excludeTaskId = null) {
  const candidates = members
    .filter((m) => m.id !== excludeMemberId)
    .map((member) => ({
      member,
      projected: simulateMemberLoad(member, tasks, weight, excludeTaskId),
    }));

  if (candidates.length === 0) return null;

  // Prioritaskan Anggota Tim terlebih dahulu sebelum Team Lead agar realistis
  const memberOnly = candidates.filter((c) => c.member.role === 'member');
  const pool = memberOnly.length > 0 ? memberOnly : candidates;

  pool.sort((a, b) => a.projected.percent - b.projected.percent);
  return pool[0];
}

export function getSmartRebalanceSuggestion(members, tasks) {
  const loads = members.map((member) => ({
    member,
    load: getMemberLoad(member, tasks),
  }));

  const overloaded = loads
    .filter((item) => item.load.level === 'overload')
    .sort((a, b) => b.load.percent - a.load.percent);

  if (overloaded.length === 0) return null;

  const source = overloaded[0];

  // Pilih tugas aktif yang paling aman dipindahkan: Todo non-blocker > Dikerjakan non-blocker
  const movableTasks = source.load.activeTasks
    .filter((t) => t.status !== 'in_review')
    .sort((a, b) => {
      const score = (t) =>
        (t.status === 'todo' ? 0 : 10) +
        (t.isBlocked ? 20 : 0) +
        Math.abs(t.weight - 2);
      return score(a) - score(b);
    });

  if (movableTasks.length === 0) return null;

  for (const task of movableTasks) {
    const targetCandidates = loads
      .filter((item) => item.member.id !== source.member.id)
      .map((item) => ({
        member: item.member,
        before: item.load,
        after: classifyLoad(item.load.points + task.weight, item.member.capacityPoints),
      }))
      .filter((c) => c.after.level !== 'overload');

    if (targetCandidates.length === 0) continue;

    // Utamakan Anggota Tim paling longgar, baru Team Lead jika semua anggota penuh
    const memberTargets = targetCandidates.filter((c) => c.member.role === 'member');
    const pool = memberTargets.length > 0 ? memberTargets : targetCandidates;
    pool.sort((a, b) => a.after.percent - b.after.percent);

    const chosen = pool[0];
    const afterFrom = classifyLoad(
      source.load.points - task.weight,
      source.member.capacityPoints
    );

    return {
      fromMember: source.member,
      toMember: chosen.member,
      task,
      beforeFrom: source.load,
      afterFrom,
      beforeTo: chosen.before,
      afterTo: chosen.after,
    };
  }

  return null;
}

export function getProjectProgress(projectId, tasks) {
  const projectTasks = tasks.filter((t) => t.projectId === projectId);
  const total = projectTasks.length;
  const done = projectTasks.filter((t) => t.status === 'done').length;
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);
  return { total, done, percent };
}

export function buildExecutiveSummary({ projects, members, tasks, selectedProjectId = 'all' }) {
  const filteredTasks =
    selectedProjectId === 'all'
      ? tasks
      : tasks.filter((t) => t.projectId === selectedProjectId);

  const scopeLabel =
    selectedProjectId === 'all'
      ? `seluruh proyek (${projects.length} proyek aktif)`
      : `proyek "${projects.find((p) => p.id === selectedProjectId)?.name || '-'}"`;

  const total = filteredTasks.length;
  const done = filteredTasks.filter((t) => t.status === 'done').length;
  const inReview = filteredTasks.filter((t) => t.status === 'in_review').length;
  const blocked = filteredTasks.filter((t) => t.isBlocked && t.status !== 'done');
  const overdue = filteredTasks.filter((t) => isOverdue(t.dueDate, t.status));
  const percent = total === 0 ? 0 : Math.round((done / total) * 100);

  const memberLoads = members.map((m) => ({
    member: m,
    load: getMemberLoad(m, tasks),
  }));
  const overloadedMembers = memberLoads.filter((x) => x.load.level === 'overload');

  const lines = [
    `RINGKASAN EKSEKUTIF TIM — SELARAS`,
    `Cakupan: ${scopeLabel}`,
    `Tanggal Rekap: ${formatDateID(new Date().toISOString().slice(0, 10))}`,
    ``,
    `1. Progres Pekerjaan:`,
    `- Total ${total} tugas: ${done} selesai (${percent}%), ${inReview} menunggu review Team Lead.`,
    ``,
    `2. Radar Kendala & Tenggat:`,
    blocked.length > 0
      ? `- ${blocked.length} tugas berstatus Blocker: ${blocked.map((t) => `"${t.title}" (${t.blockerReason})`).join('; ')}.`
      : `- Tidak ada tugas berstatus Blocker saat ini.`,
    overdue.length > 0
      ? `- ${overdue.length} tugas melewati tenggat: ${overdue.map((t) => `"${t.title}"`).join(', ')}.`
      : `- Seluruh tugas aktif masih berada dalam batas tenggat waktu.`,
    ``,
    `3. Kesehatan Beban Kerja Tim:`,
    overloadedMembers.length > 0
      ? `- Perhatian: ${overloadedMembers.map((x) => `${x.member.name} (${x.load.points}/${x.load.capacity} poin • ${x.load.percent}%)`).join(', ')} berstatus Overload. Disarankan menerapkan Smart Rebalance.`
      : `- Seluruh anggota tim (${members.length} orang) berada pada beban kerja seimbang (tidak ada Overload).`,
  ];

  return {
    scopeLabel,
    stats: {
      total,
      done,
      percent,
      inReview,
      blockedCount: blocked.length,
      overdueCount: overdue.length,
      overloadedCount: overloadedMembers.length,
    },
    plainText: lines.join('\n'),
  };
}