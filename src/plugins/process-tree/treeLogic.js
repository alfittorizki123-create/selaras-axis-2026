import { offsetDate } from '../../utils/format.js';

const MS_PER_DAY = 24 * 60 * 60 * 1000;

function parseIsoDateUtc(isoDate) {
  if (typeof isoDate !== 'string' || !isoDate.trim()) return null;
  const match = /^(\d{4})-(\d{2})-(\d{2})/.exec(isoDate.trim());
  if (!match) return null;
  const year = Number(match[1]);
  const month = Number(match[2]);
  const day = Number(match[3]);
  if (!Number.isFinite(year) || !Number.isFinite(month) || !Number.isFinite(day)) {
    return null;
  }
  return Date.UTC(year, month - 1, day);
}

function diffDaysIso(targetIso, referenceIso) {
  const targetUtc = parseIsoDateUtc(targetIso);
  const refUtc = parseIsoDateUtc(referenceIso);
  if (targetUtc === null || refUtc === null) return null;
  return Math.round((targetUtc - refUtc) / MS_PER_DAY);
}

/**
 * Membatasi level zoom kanvas Peta Proses antara 50% dan 150%.
 * @param {number} level
 * @returns {number}
 */
export function clampZoom(level) {
  const numeric = Number(level);
  if (!Number.isFinite(numeric)) return 100;
  return Math.min(150, Math.max(50, Math.round(numeric)));
}

/**
 * Menentukan warna status 5-tier secara deterministik berdasarkan prioritas:
 * green (done) -> red (blocked / overdue) -> yellow (<= 2 hari) -> blue (in_progress / review / active) -> gray (todo).
 * @param {object} task
 * @param {string} [referenceDateISO]
 * @returns {'green' | 'red' | 'yellow' | 'blue' | 'gray'}
 */
export function resolveNodeStatusColor(task, referenceDateISO = offsetDate(0)) {
  if (!task || typeof task !== 'object') return 'gray';

  const status = String(task.status || '').toLowerCase();
  if (status === 'done') {
    return 'green';
  }

  const diffDays = diffDaysIso(task.dueDate, referenceDateISO);
  if (task.blocked === true || (diffDays !== null && diffDays < 0)) {
    return 'red';
  }

  if (diffDays !== null && diffDays >= 0 && diffDays <= 2) {
    return 'yellow';
  }

  if (status === 'in_progress' || status === 'review') {
    return 'blue';
  }

  if (status === 'active') {
    return resolveStageKey(task) === 'todo' ? 'gray' : 'blue';
  }

  return 'gray';
}

function resolveStageKey(task) {
  const status = String(task?.status || '').toLowerCase();
  if (status === 'done') return 'done';
  if (status === 'review') return 'review';
  if (status === 'in_progress') return 'in_progress';
  if (status === 'todo') return 'todo';

  // Pemetaan adaptif untuk tugas SELARAS ('active') berdasarkan progres sub-tugas
  const subtasks = Array.isArray(task?.subtasks) ? task.subtasks : [];
  if (subtasks.length > 0) {
    const doneSub = subtasks.filter((s) => s?.done).length;
    if (doneSub === 0) return 'todo';
    if (doneSub === subtasks.length) return 'review';
  }

  return 'in_progress';
}

const STAGE_DEFINITIONS = [
  { id: 'todo', label: 'Stage 1 · Belum Mulai', order: 1 },
  { id: 'in_progress', label: 'Stage 2 · Sedang Dikerjakan', order: 2 },
  { id: 'review', label: 'Stage 3 · Tinjauan & Finalisasi', order: 3 },
  { id: 'done', label: 'Stage 4 · Selesai', order: 4 },
];

/**
 * Membangun struktur pohon 4-Stage Process Genealogy Tree dari daftar tugas & proyek.
 * @param {Array} tasks
 * @param {object|null} project
 * @param {string} [referenceDateISO]
 */
export function buildProcessTree(tasks = [], project = null, referenceDateISO = offsetDate(0)) {
  const safeTasks = Array.isArray(tasks)
    ? tasks.filter((t) => t && typeof t === 'object')
    : [];
  const totalTasks = safeTasks.length;
  const doneCount = safeTasks.filter((t) => String(t.status || '').toLowerCase() === 'done').length;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((doneCount / totalTasks) * 100);

  const stageBuckets = new Map(
    STAGE_DEFINITIONS.map((def) => [def.id, { ...def, nodes: [] }])
  );

  for (const task of safeTasks) {
    const stageKey = resolveStageKey(task);
    const bucket = stageBuckets.get(stageKey) || stageBuckets.get('in_progress');
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subtasksDone = subtasks.filter((s) => s?.done).length;

    bucket.nodes.push({
      id: task.id,
      title: task.title,
      status: task.status,
      colorToken: resolveNodeStatusColor(task, referenceDateISO),
      assigneeId: task.assigneeId || '',
      dueDate: task.dueDate || '',
      projectId: task.projectId || '',
      subtasksDone,
      subtasksTotal: subtasks.length,
    });
  }

  return {
    root: {
      name: project?.name || 'Semua Proyek Aktif',
      totalTasks,
      doneCount,
      progressPercent,
    },
    stages: STAGE_DEFINITIONS.map((def) => stageBuckets.get(def.id)),
  };
}

export const GRAPH_LAYOUT = Object.freeze({
  NODE_WIDTH: 256,
  NODE_HEIGHT: 164,
  COL_GAP: 64,
  ROW_GAP: 22,
  PADDING_X: 28,
  PADDING_Y: 28,
});

const OFFICIAL_STATUS_COLUMNS = [
  { id: 'todo', label: 'Belum Dimulai' },
  { id: 'in_progress', label: 'Sedang Dikerjakan' },
  { id: 'done', label: 'Selesai' },
];

/**
 * Membangun graf dependensi berarah (DAG) berbasis task.dependencies aktual.
 * Menjaga 1 node per tugas, tanpa hubungan fiktif, tanpa relasi lintas proyek, dan tahan siklus.
 */
export function buildDependencyGraph(
  tasks = [],
  project = null,
  referenceDateISO = offsetDate(0)
) {
  const safeTasks = Array.isArray(tasks)
    ? tasks.filter((t) => t && typeof t === 'object' && t.id)
    : [];

  // Deduplikasi berdasarkan id agar setiap tugas tampil tepat sekali
  const seenIds = new Set();
  const uniqueTasks = [];
  for (const t of safeTasks) {
    if (seenIds.has(t.id)) continue;
    seenIds.add(t.id);
    uniqueTasks.push(t);
  }

  const totalTasks = uniqueTasks.length;
  const doneCount = uniqueTasks.filter((t) => t.status === 'done').length;
  const progressPercent = totalTasks === 0 ? 0 : Math.round((doneCount / totalTasks) * 100);
  const taskById = new Map(uniqueTasks.map((t) => [t.id, t]));

  // Kumpulkan relasi valid (harus ada di cakupan & proyek yang sama, bukan diri sendiri)
  const inEdges = new Map(uniqueTasks.map((t) => [t.id, []]));
  const outEdges = new Map(uniqueTasks.map((t) => [t.id, []]));
  const edges = [];

  for (const task of uniqueTasks) {
    const deps = Array.isArray(task.dependencies) ? task.dependencies : [];
    const seenDeps = new Set();
    for (const depId of deps) {
      if (!depId || depId === task.id || seenDeps.has(depId)) continue;
      const depTask = taskById.get(depId);
      if (!depTask) continue;
      if (depTask.projectId !== task.projectId) continue;
      seenDeps.add(depId);
      inEdges.get(task.id).push(depId);
      outEdges.get(depId).push(task.id);
      edges.push({
        id: `${depId}->${task.id}`,
        from: depId,
        to: task.id,
        satisfied: depTask.status === 'done',
      });
    }
  }

  // Pisahkan tugas yang terlibat dalam dependensi vs tugas independen
  const connectedIds = new Set();
  for (const edge of edges) {
    connectedIds.add(edge.from);
    connectedIds.add(edge.to);
  }

  const connectedTasks = uniqueTasks.filter((t) => connectedIds.has(t.id));
  const independentTasks = uniqueTasks.filter((t) => !connectedIds.has(t.id));

  // Topological layering (Kahn's algorithm) tahan siklus
  const inDegree = new Map();
  const levelById = new Map();
  for (const t of connectedTasks) {
    inDegree.set(t.id, inEdges.get(t.id).length);
    levelById.set(t.id, 0);
  }

  const queue = [];
  for (const t of connectedTasks) {
    if (inDegree.get(t.id) === 0) queue.push(t.id);
  }

  const visited = new Set();
  while (queue.length > 0) {
    const currId = queue.shift();
    if (visited.has(currId)) continue;
    visited.add(currId);
    const currLevel = levelById.get(currId) || 0;
    for (const nextId of outEdges.get(currId) || []) {
      const nextLevel = Math.max(levelById.get(nextId) || 0, currLevel + 1);
      levelById.set(nextId, nextLevel);
      const remaining = (inDegree.get(nextId) || 1) - 1;
      inDegree.set(nextId, remaining);
      if (remaining === 0) {
        queue.push(nextId);
      }
    }
  }

  // Fallback jika ada data legacy dengan siklus (agar tidak pernah infinite loop & semua node tetap tampil)
  for (const t of connectedTasks) {
    if (!visited.has(t.id)) {
      const parentLevels = (inEdges.get(t.id) || [])
        .filter((pid) => visited.has(pid))
        .map((pid) => (levelById.get(pid) || 0) + 1);
      levelById.set(t.id, parentLevels.length > 0 ? Math.max(...parentLevels) : 0);
    }
  }

  const makeNodeData = (task) => {
    const depIds = inEdges.get(task.id) || [];
    const childIds = outEdges.get(task.id) || [];
    const unmetDepTitles = depIds
      .map((id) => taskById.get(id))
      .filter((t) => t && t.status !== 'done')
      .map((t) => t.title);
    const depTitles = depIds
      .map((id) => taskById.get(id)?.title)
      .filter(Boolean);
    const childTitles = childIds
      .map((id) => taskById.get(id)?.title)
      .filter(Boolean);
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subtasksDone = subtasks.filter((s) => s?.done).length;
    const diffDays = diffDaysIso(task.dueDate, referenceDateISO);
    const isOverdue = task.status !== 'done' && diffDays !== null && diffDays < 0;
    const isBlocked = task.status !== 'done' && task.blocked === true;

    return {
      id: task.id,
      title: task.title,
      status: task.status || 'todo',
      colorToken: resolveNodeStatusColor(task, referenceDateISO),
      assigneeId: task.assigneeId || '',
      dueDate: task.dueDate || '',
      projectId: task.projectId || '',
      blocked: isBlocked,
      blockerReason: isBlocked ? task.blockerReason || '' : '',
      isOverdue,
      unmetDepCount: unmetDepTitles.length,
      unmetDepTitles,
      depIds,
      depTitles,
      childIds,
      childTitles,
      subtasksDone,
      subtasksTotal: subtasks.length,
      level: levelById.get(task.id) ?? 0,
    };
  };

  // Kelompokkan per layer dan urutkan untuk meminimalkan persilangan (barycenter)
  const layersMap = new Map();
  for (const t of connectedTasks) {
    const lvl = levelById.get(t.id) ?? 0;
    if (!layersMap.has(lvl)) layersMap.set(lvl, []);
    layersMap.get(lvl).push(makeNodeData(t));
  }

  const sortedLevels = Array.from(layersMap.keys()).sort((a, b) => a - b);
  const rowIndexById = new Map();
  const positionedNodes = [];
  let maxRows = 0;

  for (let colIdx = 0; colIdx < sortedLevels.length; colIdx++) {
    const lvl = sortedLevels[colIdx];
    const colNodes = layersMap.get(lvl);

    if (colIdx > 0) {
      colNodes.sort((a, b) => {
        const avgA =
          a.depIds.length > 0
            ? a.depIds.reduce((sum, id) => sum + (rowIndexById.get(id) ?? 0), 0) / a.depIds.length
            : Number.MAX_SAFE_INTEGER;
        const avgB =
          b.depIds.length > 0
            ? b.depIds.reduce((sum, id) => sum + (rowIndexById.get(id) ?? 0), 0) / b.depIds.length
            : Number.MAX_SAFE_INTEGER;
        if (avgA !== avgB) return avgA - avgB;
        return a.title.localeCompare(b.title);
      });
    } else {
      colNodes.sort((a, b) => a.title.localeCompare(b.title));
    }

    maxRows = Math.max(maxRows, colNodes.length);
    colNodes.forEach((node, rowIdx) => {
      rowIndexById.set(node.id, rowIdx);
      const x =
        GRAPH_LAYOUT.PADDING_X +
        colIdx * (GRAPH_LAYOUT.NODE_WIDTH + GRAPH_LAYOUT.COL_GAP);
      const y =
        GRAPH_LAYOUT.PADDING_Y +
        rowIdx * (GRAPH_LAYOUT.NODE_HEIGHT + GRAPH_LAYOUT.ROW_GAP);
      positionedNodes.push({
        ...node,
        col: colIdx,
        row: rowIdx,
        x,
        y,
      });
    });
  }

  const nodeById = new Map(positionedNodes.map((n) => [n.id, n]));
  const positionedEdges = edges
    .map((e) => {
      const source = nodeById.get(e.from);
      const target = nodeById.get(e.to);
      if (!source || !target) return null;
      return {
        ...e,
        fromTitle: source.title,
        toTitle: target.title,
        x1: source.x + GRAPH_LAYOUT.NODE_WIDTH,
        y1: source.y + GRAPH_LAYOUT.NODE_HEIGHT / 2,
        x2: target.x,
        y2: target.y + GRAPH_LAYOUT.NODE_HEIGHT / 2,
      };
    })
    .filter(Boolean);

  const canvasWidth =
    sortedLevels.length > 0
      ? GRAPH_LAYOUT.PADDING_X * 2 +
        sortedLevels.length * GRAPH_LAYOUT.NODE_WIDTH +
        Math.max(0, sortedLevels.length - 1) * GRAPH_LAYOUT.COL_GAP
      : 0;
  const canvasHeight =
    maxRows > 0
      ? GRAPH_LAYOUT.PADDING_Y * 2 +
        maxRows * GRAPH_LAYOUT.NODE_HEIGHT +
        Math.max(0, maxRows - 1) * GRAPH_LAYOUT.ROW_GAP
      : 0;

  // Fallback 3 kolom status resmi ketika belum ada relasi prasyarat
  const statusColumns = OFFICIAL_STATUS_COLUMNS.map((col) => ({
    ...col,
    nodes: uniqueTasks
      .filter((t) => (t.status || 'todo') === col.id)
      .map((t) => makeNodeData(t)),
  }));

  return {
    root: {
      name: project?.name || 'Semua Proyek',
      totalTasks,
      doneCount,
      progressPercent,
      relationCount: positionedEdges.length,
    },
    nodes: positionedNodes,
    edges: positionedEdges,
    independentNodes: independentTasks.map((t) => makeNodeData(t)),
    statusColumns,
    canvasWidth,
    canvasHeight,
    layerCount: sortedLevels.length,
  };
}
