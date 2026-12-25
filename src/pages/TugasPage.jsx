import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  LayoutGrid,
  List,
  ListChecks,
  Lock,
  Paperclip,
  Play,
  Plus,
  RotateCcw,
  Search,
  SlidersHorizontal,
} from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, isDueSoon, isOverdue, offsetDate } from '../utils/format.js';
import { playSfx } from '../utils/soundFx.js';
import { validateMaxLength } from '../utils/inputLimits.js';
import { spawnCompletionBurst } from '../utils/particleBurst.js';
import { getProjectProgress, STATUS_META, STATUS_ORDER } from '../utils/summary.js';
import {
  getTaskPrimaryAction,
  getUnmetDependencies,
  validateTaskDueDateAgainstProject,
} from '../utils/taskGuards.js';
import { isActiveTaskStatus, TASK_STATUS } from '../utils/taskStatus.js';
import {
  Avatar,
  BlockedBadge,
  Button,
  Card,
  CharLimitHint,
  EmptyState,
  Kbd,
  OverdueBadge,
  ProgressBar,
  ProjectDot,
  ProjectStatusBadge,
  RoleNoticeBanner,
  SegmentedTabs,
  StatusBadge,
  WaitingPrerequisiteBadge,
} from '../components/ui/Primitives.jsx';
import { BatchReassignModal } from '../components/tasks/BatchReassignModal.jsx';
import { ReassignTaskModal } from '../components/tasks/ReassignTaskModal.jsx';
import { TaskFloatingToolbar } from '../components/tasks/TaskFloatingToolbar.jsx';
import { TaskFormModal } from '../components/tasks/TaskFormModal.jsx';
import { Modal } from '../components/ui/Modal.jsx';
import { SwipeableTaskCard } from '../components/ui/SwipeableTaskCard.jsx';

export function getDefaultTaskScope(isLead) {
  return isLead ? 'all' : 'mine';
}

export function getTaskCardActionTone(actionKind, isDone = false) {
  if (actionKind === 'view_blocker' || actionKind === 'view_prerequisites') {
    return 'attention';
  }
  if (actionKind === 'reopen_locked') {
    return 'locked';
  }
  if (isDone || actionKind === 'reopen') {
    return 'done';
  }
  return 'default';
}

export function resolveMobileFilterDecision(applied, draft, decision) {
  if (decision === 'apply' && draft) {
    return {
      projectId: draft.projectId ?? applied.projectId ?? 'all',
      assignee: draft.onlyMine ? 'all' : (draft.assignee ?? applied.assignee ?? 'all'),
      status: draft.status ?? applied.status ?? 'all',
      due: draft.due ?? applied.due ?? 'all',
      onlyMine: Boolean(draft.onlyMine),
    };
  }
  if (decision === 'reset') {
    return {
      projectId: 'all',
      assignee: 'all',
      status: 'all',
      due: 'all',
      onlyMine: false,
    };
  }
  return {
    projectId: applied.projectId ?? 'all',
    assignee: applied.assignee ?? 'all',
    status: applied.status ?? 'all',
    due: applied.due ?? 'all',
    onlyMine: Boolean(applied.onlyMine),
  };
}

export function pickDefaultMobileKanbanColumn(taskList = [], explicitStatusFilter = 'all') {
  if (
    explicitStatusFilter === TASK_STATUS.TODO ||
    explicitStatusFilter === TASK_STATUS.IN_PROGRESS ||
    explicitStatusFilter === TASK_STATUS.DONE
  ) {
    return explicitStatusFilter;
  }
  const safe = Array.isArray(taskList) ? taskList : [];
  if (safe.some((t) => t.status === TASK_STATUS.IN_PROGRESS)) return TASK_STATUS.IN_PROGRESS;
  if (safe.some((t) => t.status === TASK_STATUS.TODO)) return TASK_STATUS.TODO;
  if (safe.some((t) => t.status === TASK_STATUS.DONE)) return TASK_STATUS.DONE;
  return TASK_STATUS.IN_PROGRESS;
}

export function TugasPage({
  selectedProjectId = 'all',
  embeddedProjectId = null,
  scopeRequest = null,
  onSelectProjectId,
  onNavigate,
}) {
  const isEmbedded = Boolean(embeddedProjectId);
  const effectiveProjectId = isEmbedded ? embeddedProjectId : selectedProjectId;
  const {
    projects,
    members,
    tasks,
    activeUser,
    isLead,
    canManageTask,
    createTask,
    openTaskDetail,
    setTaskStatus,
    requestTaskStatusChange,
    requestBatchComplete,
    notify,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState('board'); // 'board' | 'list'
  const [mobileColumn, setMobileColumn] = useState(TASK_STATUS.IN_PROGRESS);
  const mobileColumnManualRef = useRef(false);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mobileFilterDraft, setMobileFilterDraft] = useState(null);
  const [mobileQuickAddOpen, setMobileQuickAddOpen] = useState(false);
  const [taskScope, setTaskScope] = useState(() => getDefaultTaskScope(isLead)); // 'mine' | 'all' (global)
  const [search, setSearch] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterStatus, setFilterStatus] = useState('all'); // 'all' | 'todo' | 'in_progress' | 'done'
  const [filterDue, setFilterDue] = useState('all'); // 'all' | 'overdue' | 'soon'
  const [onlyMine, setOnlyMine] = useState(false); // khusus mode embedded Detail Proyek
  const prevUserIdRef = useRef(activeUser?.id);

  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [reassignTarget, setReassignTarget] = useState(null);
  const [batchReassignOpen, setBatchReassignOpen] = useState(false);
  const [quickTitle, setQuickTitle] = useState('');
  const [quickProjectId, setQuickProjectId] = useState('');
  const [quickError, setQuickError] = useState('');
  const quickSubmittingRef = useRef(false);
  const [selectedTaskIds, setSelectedTaskIds] = useState([]);

  const selectedTasks = useMemo(
    () => tasks.filter((t) => selectedTaskIds.includes(t.id) && canManageTask(t)),
    [tasks, selectedTaskIds, canManageTask]
  );

  useUnsavedDraft(
    isEmbedded ? `tugas-quick-add-${embeddedProjectId}` : 'tugas-quick-add',
    Boolean(quickTitle.trim())
  );

  useEffect(() => {
    setSelectedTaskIds([]);
    if (!isLead) {
      setTaskModalOpen(false);
      setReassignTarget(null);
      setBatchReassignOpen(false);
    }
    if (prevUserIdRef.current !== activeUser?.id) {
      prevUserIdRef.current = activeUser?.id;
      mobileColumnManualRef.current = false;
      setMobileFilterOpen(false);
      setMobileFilterDraft(null);
      setMobileQuickAddOpen(false);
      setTaskModalOpen(false);
      setReassignTarget(null);
      setBatchReassignOpen(false);
      setQuickTitle('');
      setQuickError('');
      setTaskScope(getDefaultTaskScope(isLead));
      setSearch('');
      setFilterAssignee('all');
      setFilterStatus('all');
      setFilterDue('all');
      setOnlyMine(false);
    }
  }, [activeUser?.id, isLead]);

  useEffect(() => {
    if (isEmbedded || !scopeRequest?.key) return;
    mobileColumnManualRef.current = false;
    if (scopeRequest.scope === 'mine' || scopeRequest.scope === 'all') {
      setTaskScope(scopeRequest.scope);
      if (scopeRequest.scope === 'mine') {
        setFilterAssignee('all');
      }
    }
    if (
      scopeRequest.filterDue === 'all' ||
      scopeRequest.filterDue === 'overdue' ||
      scopeRequest.filterDue === 'soon'
    ) {
      setFilterDue(scopeRequest.filterDue);
    }
    if (
      scopeRequest.filterStatus === 'all' ||
      scopeRequest.filterStatus === TASK_STATUS.TODO ||
      scopeRequest.filterStatus === TASK_STATUS.IN_PROGRESS ||
      scopeRequest.filterStatus === TASK_STATUS.DONE
    ) {
      setFilterStatus(scopeRequest.filterStatus);
    }
  }, [
    isEmbedded,
    scopeRequest?.key,
    scopeRequest?.scope,
    scopeRequest?.filterDue,
    scopeRequest?.filterStatus,
  ]);

  useEffect(() => {
    if (effectiveProjectId !== 'all') {
      setQuickProjectId(effectiveProjectId);
      setQuickError('');
    }
  }, [effectiveProjectId]);

  useEffect(() => {
    if (!isEmbedded) return;
    setSelectedTaskIds([]);
    setSearch('');
    setFilterAssignee('all');
    setFilterStatus('all');
    setFilterDue('all');
    setOnlyMine(false);
    setQuickTitle('');
    setQuickError('');
  }, [isEmbedded, embeddedProjectId]);

  useEffect(() => {
    if (selectedTaskIds.length === 0) return;
    const handleEsc = (e) => {
      if (e.key !== 'Escape') return;
      if (e.defaultPrevented) return;
      if (document.querySelector('[role="dialog"], [data-overlay-open="true"]')) return;
      setSelectedTaskIds([]);
    };
    window.addEventListener('keydown', handleEsc);
    return () => window.removeEventListener('keydown', handleEsc);
  }, [selectedTaskIds.length]);

  const toggleTaskSelection = (taskId) => {
    setSelectedTaskIds((prev) =>
      prev.includes(taskId) ? prev.filter((id) => id !== taskId) : [...prev, taskId]
    );
  };

  const handleBatchComplete = (event) => {
    const activeIds = selectedTasks
      .filter((t) => isActiveTaskStatus(t.status))
      .map((t) => t.id);
    if (activeIds.length === 0) return;

    const applyResult = (res) => {
      if (res?.completedIds?.length > 0) {
        playSfx('complete');
        spawnCompletionBurst(event);
      }
      const remainingSet = new Set([
        ...(res?.failedIds || []),
        ...(res?.pendingIds || []),
      ]);
      setSelectedTaskIds((prev) => prev.filter((id) => remainingSet.has(id)));
    };

    const res = requestBatchComplete(activeIds, applyResult);
    if (!res?.pendingConfirmation) {
      applyResult(res);
    }
  };

  const handleBatchActivate = () => {
    const doneTasks = selectedTasks.filter((t) => t.status === TASK_STATUS.DONE);
    if (doneTasks.length === 0) return;
    // Urutkan agar tugas turunan dibuka kembali lebih dulu sebelum prasyaratnya (FLOW-003)
    const doneIds = new Set(doneTasks.map((t) => t.id));
    const orderedDone = [...doneTasks].sort((a, b) => {
      const aDepsInBatch = (Array.isArray(a.dependencies) ? a.dependencies : []).filter((id) =>
        doneIds.has(id)
      ).length;
      const bDepsInBatch = (Array.isArray(b.dependencies) ? b.dependencies : []).filter((id) =>
        doneIds.has(id)
      ).length;
      return bDepsInBatch - aDepsInBatch;
    });

    let simulatedTasks = tasks;
    const failedIds = [];
    let reopened = 0;
    for (const t of orderedDone) {
      const res = setTaskStatus(t.id, TASK_STATUS.IN_PROGRESS, {
        silent: true,
        referenceTasks: simulatedTasks,
      });
      if (res?.ok) {
        reopened += 1;
        simulatedTasks = simulatedTasks.map((item) =>
          item.id === t.id ? { ...item, status: TASK_STATUS.IN_PROGRESS } : item
        );
      } else {
        failedIds.push(t.id);
      }
    }
    if (reopened > 0 && failedIds.length === 0) {
      playSfx('tick');
      notify(`${reopened} tugas dibuka kembali ke Sedang Dikerjakan.`, 'success');
    } else if (reopened > 0 && failedIds.length > 0) {
      playSfx('tick');
      notify(
        `${reopened} tugas dibuka kembali. ${failedIds.length} tugas tetap Selesai karena menjadi prasyarat tugas lain yang berjalan atau sudah selesai.`,
        'warning'
      );
    } else if (failedIds.length > 0) {
      notify(
        `${failedIds.length} tugas tidak dapat dibuka kembali karena menjadi prasyarat tugas lain yang berjalan atau sudah selesai.`,
        'warning'
      );
    }
    setSelectedTaskIds(failedIds);
  };

  const handleBatchReassign = () => {
    setBatchReassignOpen(true);
  };

  const searchRef = useRef(null);

  const scopeTabs = useMemo(
    () => [
      { id: 'mine', label: 'Tugas Saya' },
      { id: 'all', label: 'Semua Tugas' },
    ],
    []
  );

  const viewTabs = useMemo(
    () => [
      {
        id: 'list',
        label: 'Daftar',
        Icon: List,
        tabId: 'tugas-tab-list',
        controlsId: 'tugas-panel-list',
      },
      {
        id: 'board',
        label: 'Kanban',
        Icon: LayoutGrid,
        tabId: 'tugas-tab-board',
        controlsId: 'tugas-panel-board',
      },
    ],
    []
  );

  useEffect(() => {
    const onKeyDown = (e) => {
      if (document.querySelector('[role="dialog"]')) return;
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (!isEmbedded && selectedProjectId !== 'all' && !projects.some((p) => p.id === selectedProjectId)) {
      onSelectProjectId('all');
    }
  }, [isEmbedded, projects, selectedProjectId, onSelectProjectId]);

  const validFilterAssignee = useMemo(() => {
    if (filterAssignee === 'all') return 'all';
    return members.some((m) => m.id === filterAssignee) ? filterAssignee : 'all';
  }, [filterAssignee, members]);

  const activeProject =
    effectiveProjectId === 'all'
      ? null
      : projects.find((p) => p.id === effectiveProjectId) || null;

  const isMyScope = !isEmbedded ? taskScope === 'mine' : onlyMine;

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (effectiveProjectId !== 'all' && t.projectId !== effectiveProjectId) return false;
      if (isMyScope) {
        if (t.assigneeId !== activeUser?.id) return false;
      } else if (validFilterAssignee !== 'all' && t.assigneeId !== validFilterAssignee) {
        return false;
      }
      if (filterStatus !== 'all' && t.status !== filterStatus) return false;
      if (filterDue === 'overdue' && !isOverdue(t.dueDate, t.status)) return false;
      if (filterDue === 'soon' && !isDueSoon(t.dueDate, t.status, 3)) return false;
      if (q) {
        const hay = `${t.title} ${t.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    tasks,
    effectiveProjectId,
    isMyScope,
    validFilterAssignee,
    filterStatus,
    filterDue,
    search,
    activeUser,
  ]);

  const activeFilterCount =
    (!isEmbedded && selectedProjectId !== 'all' ? 1 : 0) +
    (!isMyScope && validFilterAssignee !== 'all' ? 1 : 0) +
    (filterStatus !== 'all' ? 1 : 0) +
    (filterDue !== 'all' ? 1 : 0) +
    (isEmbedded && onlyMine ? 1 : 0);

  const hasActiveFilters = Boolean(search.trim()) || activeFilterCount > 0;

  // Prioritaskan tab Kanban mobile terisi (Sedang Dikerjakan -> Belum Dimulai -> Selesai)
  // tanpa memindahkan tab yang sudah dipilih manual oleh pengguna (MOB-004)
  useEffect(() => {
    if (
      filterStatus === TASK_STATUS.TODO ||
      filterStatus === TASK_STATUS.IN_PROGRESS ||
      filterStatus === TASK_STATUS.DONE
    ) {
      mobileColumnManualRef.current = false;
      setMobileColumn(filterStatus);
      return;
    }
    if (!mobileColumnManualRef.current) {
      setMobileColumn(pickDefaultMobileKanbanColumn(filteredTasks, filterStatus));
    }
  }, [filteredTasks, filterStatus, taskScope, filterDue, effectiveProjectId]);

  const handleScopeChange = (nextScope) => {
    mobileColumnManualRef.current = false;
    setTaskScope(nextScope);
    if (nextScope === 'mine') {
      setFilterAssignee('all');
    }
  };

  const handleToggleOnlyMine = () => {
    setOnlyMine((prev) => {
      const next = !prev;
      if (next) setFilterAssignee('all');
      return next;
    });
  };

  const handleAssigneeChange = (nextAssignee) => {
    setFilterAssignee(nextAssignee);
    if (nextAssignee !== 'all' && nextAssignee !== activeUser?.id) {
      setOnlyMine(false);
    }
  };

  useEffect(() => {
    if (!mobileFilterOpen || typeof window === 'undefined' || typeof window.matchMedia !== 'function') {
      return undefined;
    }
    const mq = window.matchMedia('(min-width: 768px)');
    if (mq.matches) {
      setMobileFilterOpen(false);
      setMobileFilterDraft(null);
      return undefined;
    }
    const handleChange = (e) => {
      if (e.matches) {
        setMobileFilterOpen(false);
        setMobileFilterDraft(null);
      }
    };
    if (typeof mq.addEventListener === 'function') {
      mq.addEventListener('change', handleChange);
    } else if (typeof mq.addListener === 'function') {
      mq.addListener(handleChange);
    }
    return () => {
      if (typeof mq.removeEventListener === 'function') {
        mq.removeEventListener('change', handleChange);
      } else if (typeof mq.removeListener === 'function') {
        mq.removeListener(handleChange);
      }
    };
  }, [mobileFilterOpen]);

  const openMobileFilter = () => {
    setMobileFilterDraft({
      projectId: selectedProjectId,
      assignee: validFilterAssignee,
      status: filterStatus,
      due: filterDue,
      onlyMine,
    });
    setMobileFilterOpen(true);
  };

  const closeMobileFilter = () => {
    setMobileFilterOpen(false);
    setMobileFilterDraft(null);
  };

  const activeMobileDraft = mobileFilterDraft || {
    projectId: selectedProjectId,
    assignee: validFilterAssignee,
    status: filterStatus,
    due: filterDue,
    onlyMine,
  };

  const hasMobileDraftOrAppliedFilters =
    activeFilterCount > 0 ||
    (!isEmbedded && activeMobileDraft.projectId !== 'all') ||
    (!isMyScope && activeMobileDraft.assignee !== 'all') ||
    activeMobileDraft.status !== 'all' ||
    activeMobileDraft.due !== 'all' ||
    (isEmbedded && activeMobileDraft.onlyMine);

  const applyMobileFilter = () => {
    const next = resolveMobileFilterDecision(
      {
        projectId: selectedProjectId,
        assignee: validFilterAssignee,
        status: filterStatus,
        due: filterDue,
        onlyMine,
      },
      activeMobileDraft,
      'apply'
    );
    if (!isEmbedded) onSelectProjectId(next.projectId);
    if (isEmbedded) {
      setOnlyMine(next.onlyMine);
      setFilterAssignee(next.assignee);
    } else if (!isMyScope) {
      setFilterAssignee(next.assignee);
    }
    setFilterStatus(next.status);
    setFilterDue(next.due);
    setMobileFilterOpen(false);
    setMobileFilterDraft(null);
  };

  const resetMobileFilter = () => {
    const next = resolveMobileFilterDecision(activeMobileDraft, null, 'reset');
    if (!isEmbedded) onSelectProjectId(next.projectId);
    setFilterAssignee(next.assignee);
    setFilterStatus(next.status);
    setFilterDue(next.due);
    setOnlyMine(next.onlyMine);
    setMobileFilterDraft(next);
  };

  const resetFilters = () => {
    setSearch('');
    setFilterAssignee('all');
    setFilterStatus('all');
    setFilterDue('all');
    setOnlyMine(false);
    if (!isEmbedded) onSelectProjectId('all');
  };

  const getMember = (id) => members.find((m) => m.id === id);
  const getProjectName = (id) => projects.find((p) => p.id === id)?.name || 'Proyek';

  const handleStatusChange = (taskId, nextStatus, event = null) => {
    const existing = tasks.find((t) => t.id === taskId);
    if (!existing || existing.status === nextStatus || !canManageTask(existing)) return;
    const res = requestTaskStatusChange(taskId, nextStatus);
    if (res?.ok && !res?.pendingConfirmation) {
      playSfx(nextStatus === TASK_STATUS.DONE ? 'complete' : 'tick');
      if (nextStatus === TASK_STATUS.DONE) {
        spawnCompletionBurst(event);
      }
    }
  };

  const handleQuickAddSubmit = (e) => {
    e.preventDefault();
    if (!isLead || quickSubmittingRef.current) return;
    const cleanTitle = quickTitle.trim();
    if (cleanTitle.length < 3) {
      setQuickError('Judul tugas cepat minimal 3 karakter.');
      return;
    }
    const titleMax = validateMaxLength(cleanTitle, 'TASK_TITLE');
    if (!titleMax.ok) {
      setQuickError(titleMax.error);
      return;
    }
    if (projects.length === 0) return;

    const resolvedProjectId =
      effectiveProjectId !== 'all' ? effectiveProjectId : quickProjectId;
    const targetProject = projects.find((p) => p.id === resolvedProjectId);
    if (!targetProject) {
      setQuickError('Pilih proyek tujuan terlebih dahulu sebelum menambahkan tugas.');
      return;
    }

    const targetAssigneeId = activeUser?.id || members[0]?.id;
    if (!targetAssigneeId) {
      setQuickError('Belum ada anggota tim sebagai penanggung jawab.');
      return;
    }

    const todayIso = offsetDate(0);
    const defaultDueDate = offsetDate(3);
    if (targetProject.deadline && targetProject.deadline < todayIso) {
      setQuickError(
        `Tenggat proyek "${targetProject.name}" sudah lewat (${formatDateID(targetProject.deadline)}). Perbarui tenggat proyek atau gunakan formulir Tugas Baru.`
      );
      return;
    }

    const clampedDueDate =
      targetProject.deadline && defaultDueDate > targetProject.deadline
        ? targetProject.deadline
        : defaultDueDate;

    const dueCheck = validateTaskDueDateAgainstProject(clampedDueDate, targetProject.deadline);
    if (dueCheck.isExceeding) {
      setQuickError(dueCheck.message);
      return;
    }

    quickSubmittingRef.current = true;
    try {
      const res = createTask({
        title: cleanTitle,
        description: '',
        projectId: targetProject.id,
        assigneeId: targetAssigneeId,
        dueDate: clampedDueDate,
      });

      if (res?.ok) {
        playSfx('pop');
        setQuickTitle('');
        setQuickError('');
      } else if (res?.error) {
        setQuickError(res.error);
      }
    } finally {
      window.setTimeout(() => {
        quickSubmittingRef.current = false;
      }, 250);
    }
  };

  const handleDropOnColumn = (e, statusId) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDragOverCol(null);
    setDraggedTaskId(null);
    if (id) handleStatusChange(id, statusId, e);
  };

  const renderTaskCard = (task) => {
    const owner = getMember(task.assigneeId);
    const overdue = isOverdue(task.dueDate, task.status);
    const isMine = task.assigneeId === activeUser?.id;
    const canManage = canManageTask(task);
    const isDone = task.status === TASK_STATUS.DONE;
    const isBlocked = !isDone && task.blocked === true;
    const unmetDeps = isDone ? { waiting: false, blockingTaskIds: [] } : getUnmetDependencies(task, tasks);
    const primaryAction = getTaskPrimaryAction(task, tasks, canManage);
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subtasksDone = subtasks.filter((s) => s.done).length;
    const attachments = Array.isArray(task.attachments) ? task.attachments : [];
    const subtaskRatio = subtasks.length > 0 ? subtasksDone / subtasks.length : 0;
    const isSelected = selectedTaskIds.includes(task.id);
    const hasAnySelection = selectedTasks.length > 0;

    const executePrimaryAction = (event = null) => {
      if (primaryAction.targetStatus) {
        handleStatusChange(task.id, primaryAction.targetStatus, event);
        return;
      }
      if (primaryAction.kind === 'reopen_locked' && primaryAction.reason) {
        notify(primaryAction.reason, 'warning');
      }
      openTaskDetail(task.id, { focusSection: primaryAction.focusSection });
    };

    const cardSurfaceClass = isSelected
      ? 'border-[#1F1F1F] ring-2 ring-[#1F1F1F]/15 bg-[#F6F7ED]/65 dark:border-[#F6F7ED] dark:ring-[#F6F7ED]/20 dark:bg-[#23241F]'
      : isBlocked
        ? 'border-amber-300/90 border-l-[3px] border-l-amber-500 bg-amber-50/35 hover:border-amber-400 dark:border-amber-800/70 dark:border-l-amber-400 dark:bg-amber-950/15'
        : overdue
          ? 'border-neutral-200/90 border-l-[3px] border-l-[#BE123C] bg-[#FFFDFD] hover:border-neutral-300 hover:border-l-[#BE123C] dark:border-neutral-800 dark:border-l-rose-400 dark:bg-rose-950/15 dark:hover:border-neutral-700 dark:hover:border-l-rose-400'
          : isDone
            ? 'border-neutral-200/90 bg-white/60 hover:bg-white/90 hover:border-neutral-400 dark:border-neutral-800 dark:bg-[#191918]/55 dark:hover:bg-[#191918]/85 dark:hover:border-neutral-600'
            : 'border-neutral-200/80 bg-white hover:border-neutral-400 dark:border-neutral-800 dark:bg-[#191918] dark:hover:border-neutral-600';

    return (
      <SwipeableTaskCard
        key={task.id}
        canManage={Boolean(primaryAction.targetStatus)}
        isDone={isDone}
        actionKind={primaryAction.kind}
        actionLabel={primaryAction.label}
        onToggleStatus={(pos) => executePrimaryAction(pos)}
        onOpenDetail={() => openTaskDetail(task.id)}
      >
        <article
          draggable={canManage}
          onDragStart={(e) => {
            if (!canManage) {
              e.preventDefault();
              return;
            }
            setDraggedTaskId(task.id);
            e.dataTransfer.setData('text/plain', task.id);
            e.dataTransfer.effectAllowed = 'move';
          }}
          onDragEnd={() => {
            setDraggedTaskId(null);
            setDragOverCol(null);
          }}
          className={`group relative rounded-2xl border p-4 shadow-[var(--shadow-editorial)] transition-all duration-150 hover:-translate-y-0.5 ${cardSurfaceClass} ${
            draggedTaskId === task.id ? 'opacity-45 scale-[0.98]' : ''
          }`}
        >
          {(overdue || isBlocked || unmetDeps.waiting || (!isMyScope && isMine) || canManage) && (
            <div className="mb-2 flex items-center justify-between gap-2">
              <div className="flex flex-wrap items-center gap-1.5">
                {isBlocked && <BlockedBadge reason={task.blockerReason} />}
                {unmetDeps.waiting && (
                  <WaitingPrerequisiteBadge count={unmetDeps.blockingTaskIds.length} />
                )}
                {overdue && <OverdueBadge />}
                {!isMyScope && isMine && (
                  <span className="rounded-full bg-[#F6F7ED] px-2 py-0.5 text-[10px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                    Tugas Anda
                  </span>
                )}
              </div>
              {canManage && (() => {
                const checkboxId = `v2-card-select-${task.id}`;
                return (
                  <label
                    htmlFor={checkboxId}
                    onClick={(e) => e.stopPropagation()}
                    onTouchStart={(e) => e.stopPropagation()}
                    className={`inline-flex -m-2.5 min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg transition-opacity duration-150 cursor-pointer sm:-m-1.5 sm:min-h-8 sm:min-w-8 ${
                      isSelected || hasAnySelection
                        ? 'opacity-100'
                        : 'opacity-100 md:opacity-0 md:group-hover:opacity-100 focus-within:opacity-100'
                    }`}
                  >
                    <input
                      id={checkboxId}
                      type="checkbox"
                      checked={isSelected}
                      aria-label={`Pilih tugas ${task.title}`}
                      onChange={() => toggleTaskSelection(task.id)}
                      className="peer sr-only"
                    />
                    <span
                      aria-hidden="true"
                      className={`inline-flex h-5 w-5 items-center justify-center rounded-md border transition-[transform,background-color,border-color] duration-150 peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-[#1F1F1F] dark:peer-focus-visible:outline-[#F6F7ED] ${
                        isSelected
                          ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#E9F9A2] scale-100 dark:border-[#F6F7ED] dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                          : 'border-neutral-300 bg-white text-transparent hover:border-neutral-500 dark:border-neutral-600 dark:bg-[#191918]'
                      }`}
                    >
                      <Check className="h-3.5 w-3.5 stroke-[2.5]" />
                    </span>
                  </label>
                );
              })()}
            </div>
          )}

        <button
          type="button"
          onClick={() => openTaskDetail(task.id)}
          className={`block w-full [overflow-wrap:anywhere] text-left text-sm font-semibold leading-snug transition-colors hover:underline cursor-pointer ${
            isDone
              ? 'text-neutral-600 line-through decoration-neutral-400/80 dark:text-neutral-400'
              : 'text-[#1F1F1F] dark:text-[#F6F7ED]'
          }`}
        >
          {task.title}
        </button>

        <div className="mt-1.5 flex items-center gap-1.5 text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
          <ProjectDot projectId={task.projectId} />
          <span className="truncate">{getProjectName(task.projectId)}</span>
        </div>

        {(subtasks.length > 0 || attachments.length > 0) && (
          <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
            {subtasks.length > 0 && (
              <span
                className="inline-flex items-center gap-2 rounded-md bg-[#F4F4F4] px-2 py-1 text-[11px] font-medium text-neutral-600 dark:bg-[#242422] dark:text-neutral-300"
                title={`${subtasksDone} dari ${subtasks.length} sub-tugas selesai`}
              >
                <ListChecks className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[10.5px] tabular-nums">
                  {subtasksDone}/{subtasks.length}
                </span>
                <span
                  className="h-1 w-12 overflow-hidden rounded-full bg-neutral-300/80 dark:bg-neutral-700"
                  aria-hidden="true"
                >
                  <span
                    className="block h-full w-full origin-left rounded-full bg-[#1F1F1F] transition-transform duration-300 ease-[var(--ease-out)] dark:bg-[#F6F7ED]"
                    style={{ transform: `scaleX(${subtaskRatio})` }}
                  />
                </span>
              </span>
            )}
            {attachments.length > 0 && (
              <span
                className="inline-flex items-center gap-1 rounded-md bg-[#F4F4F4] px-2 py-1 text-[11px] font-medium text-neutral-600 dark:bg-[#242422] dark:text-neutral-300"
                title={`${attachments.length} lampiran hasil tugas`}
              >
                <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span className="font-mono text-[10.5px] tabular-nums">{attachments.length}</span>
                <span>lampiran</span>
              </span>
            )}
          </div>
        )}

        <div className="mt-3.5 flex items-center justify-between gap-2 border-t border-neutral-200/70 pt-3 dark:border-neutral-800">
          {isMyScope ? (
            <p
              className={`font-mono text-[11px] tabular-nums ${
                overdue
                  ? 'font-semibold text-[#BE123C] dark:text-rose-300'
                  : 'text-neutral-600 dark:text-neutral-400'
              }`}
            >
              Tenggat {formatDateID(task.dueDate)}
            </p>
          ) : (
            <div className="flex min-w-0 items-center gap-2">
              <Avatar name={owner?.name} highlight={isMine} size="sm" />
              <div className="min-w-0">
                <p className="truncate text-xs font-medium text-neutral-700 dark:text-neutral-200">
                  {owner?.name?.split(' ')[0] || '-'}
                </p>
                <p
                  className={`font-mono text-[11px] tabular-nums ${
                    overdue
                      ? 'font-semibold text-[#BE123C] dark:text-rose-300'
                      : 'text-neutral-600 dark:text-neutral-400'
                  }`}
                >
                  {formatDateID(task.dueDate)}
                </p>
              </div>
            </div>
          )}

          <div className="flex shrink-0 items-center gap-1.5 sm:gap-1">
            {isLead && !isDone && members.length > 1 && (
              <button
                type="button"
                onClick={() => setReassignTarget(task)}
                aria-label={`Alihkan tugas ${task.title}`}
                title="Alihkan penanggung jawab"
                className="inline-flex min-h-10 min-w-10 sm:min-h-8 sm:min-w-8 items-center justify-center rounded-lg border border-neutral-200/90 bg-white text-neutral-600 opacity-100 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] focus-visible:opacity-100 md:opacity-0 md:group-hover:opacity-100 dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            )}

            {primaryAction.kind !== 'detail' ? (() => {
              const actionTone = getTaskCardActionTone(primaryAction.kind, isDone);
              const toneClass =
                actionTone === 'attention'
                  ? 'border-amber-200 bg-amber-50/90 text-amber-900 hover:bg-amber-100/80 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                  : actionTone === 'locked'
                    ? 'border-neutral-200 bg-neutral-100/90 text-neutral-600 hover:bg-neutral-200/70 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-300'
                    : actionTone === 'done'
                      ? 'border-neutral-200 bg-white text-neutral-700 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-200'
                      : 'border-neutral-200 bg-[#F4F4F4] text-[#1F1F1F] hover:bg-neutral-200/80 dark:border-neutral-700 dark:bg-[#242422] dark:text-[#F6F7ED]';
              return (
              <button
                type="button"
                title={primaryAction.reason || undefined}
                onClick={(e) => executePrimaryAction(e)}
                className={`inline-flex min-h-10 sm:min-h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition active:scale-[0.98] cursor-pointer ${toneClass}`}
              >
                {primaryAction.kind === 'reopen' ? (
                  <>
                    <RotateCcw className="h-3 w-3" aria-hidden="true" />
                    <span>{primaryAction.label}</span>
                  </>
                ) : primaryAction.kind === 'start' ? (
                  <>
                    <Play className="h-3 w-3" aria-hidden="true" />
                    <span>{primaryAction.label}</span>
                  </>
                ) : primaryAction.kind === 'complete' ? (
                  <>
                    <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                    <span>{primaryAction.label}</span>
                  </>
                ) : primaryAction.kind === 'reopen_locked' ? (
                  <>
                    <Lock className="h-3 w-3" aria-hidden="true" />
                    <span>{primaryAction.label}</span>
                  </>
                ) : (
                  <>
                    <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                    <span>{primaryAction.label}</span>
                  </>
                )}
              </button>
              );
            })() : (
              <button
                type="button"
                onClick={() => openTaskDetail(task.id)}
                className="inline-flex min-h-10 sm:min-h-8 shrink-0 items-center rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-neutral-600 transition hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300 cursor-pointer"
              >
                Detail
              </button>
            )}
          </div>
        </div>
      </article>
      </SwipeableTaskCard>
    );
  };

  return (
    <div className="space-y-3 sm:space-y-5">
      {/* Header + 1 Primary CTA (hanya pada menu Tugas global) */}
      {!isEmbedded && (
        <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
          <div className="flex items-start justify-between gap-2 sm:block">
            <div className="min-w-0">
              <p className="editorial-eyebrow hidden text-neutral-600 sm:block dark:text-neutral-400">
                {activeProject
                  ? `Fokus Proyek · ${activeProject.categoryTag || 'Aktif'}`
                  : taskScope === 'mine'
                    ? 'Fokus Pekerjaan Pribadi'
                    : 'Eksekusi Lintas Proyek'}
              </p>
              <h1 className="flex flex-wrap items-baseline gap-1.5 text-xl font-semibold tracking-tight text-[#1F1F1F] sm:mt-1 sm:gap-2 sm:text-2xl dark:text-[#F6F7ED]">
                {activeProject ? (
                  <>
                    <span className="inline-flex items-center gap-2">
                      <ProjectDot projectId={activeProject.id} className="h-2.5 w-2.5" />
                      <span>{activeProject.name}</span>
                    </span>
                    <span className="font-editorial-serif text-xl font-normal text-neutral-500 sm:text-2xl dark:text-neutral-400">
                      — Papan Tugas
                    </span>
                  </>
                ) : (
                  <>
                    <span>Tugas</span>
                    <span className="font-editorial-serif text-[1.45rem] leading-none font-normal sm:text-[1.7rem]">
                      {taskScope === 'mine' ? 'Saya' : 'Tim'}
                    </span>
                  </>
                )}
              </h1>
              <p className="mt-1 hidden text-sm text-neutral-600 sm:block dark:text-neutral-400">
                {taskScope === 'mine'
                  ? 'Fokus pada daftar tugas yang menjadi tanggung jawab Anda di seluruh proyek.'
                  : isLead
                    ? 'Kelola tugas lintas proyek, seret kartu Kanban, atau tambah cepat di kolom Belum Dimulai.'
                    : 'Pantau seluruh tugas tim lintas proyek dan buka detail untuk berdiskusi di komentar.'}
              </p>
            </div>

            {isLead && (
              <span className="shrink-0 sm:hidden">
                <Button
                  size="sm"
                  onClick={() => setTaskModalOpen(true)}
                  disabled={projects.length === 0}
                  title="Buka formulir lengkap untuk atur deskripsi, penanggung jawab, dan tenggat"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tugas Baru</span>
                </Button>
              </span>
            )}
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <SegmentedTabs
              tabs={scopeTabs}
              activeId={taskScope}
              onChange={handleScopeChange}
              ariaLabel="Pilih cakupan tugas"
              className="w-full justify-center sm:w-auto"
            />
            {isLead && (
              <span className="hidden shrink-0 sm:inline-flex">
                <Button
                  onClick={() => setTaskModalOpen(true)}
                  disabled={projects.length === 0}
                  title="Buka formulir lengkap untuk atur deskripsi, penanggung jawab, dan tenggat"
                >
                  <Plus className="h-4 w-4" aria-hidden="true" />
                  <span>Tugas Baru</span>
                </Button>
              </span>
            )}
          </div>
        </div>
      )}

      {!isEmbedded && !isLead && (
        <RoleNoticeBanner>
          <strong>Mode Anggota:</strong> Kerjakan tugas Anda dan beri komentar. <strong>Lead</strong> mengatur penugasan.
        </RoleNoticeBanner>
      )}

      {/* Info Ringkas Proyek Terpilih (hanya di Semua Tugas global) */}
      {!isEmbedded && activeProject && (
        <Card className="p-4">
          {(() => {
            const prog = getProjectProgress(activeProject.id, tasks);
            return (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <ProjectStatusBadge isCompleted={prog.isCompleted} />
                    <span className="rounded-full bg-[#F6F7ED] px-2.5 py-0.5 text-[11px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                      {activeProject.categoryTag}
                    </span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      Tenggat proyek: {formatDateID(activeProject.deadline)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-300">
                    {activeProject.description || 'Belum ada deskripsi proyek.'}
                  </p>
                </div>

                <div className="flex flex-col gap-2 sm:min-w-[240px]">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-neutral-700 dark:text-neutral-200">Progres Proyek</span>
                    <span className="text-[#1F1F1F] tabular-nums dark:text-[#F6F7ED]">
                      {prog.done}/{prog.total} ({prog.percent}%)
                    </span>
                  </div>
                  <ProgressBar percent={prog.percent} label="Progres proyek" />
                  <button
                    type="button"
                    onClick={() => onSelectProjectId('all')}
                    className="self-end text-[11px] font-medium text-neutral-600 hover:text-[#1F1F1F] hover:underline dark:text-neutral-400 dark:hover:text-[#F6F7ED] cursor-pointer"
                  >
                    Tampilkan semua proyek
                  </button>
                </div>
              </div>
            );
          })()}
        </Card>
      )}

      {/* Toolbar Pencarian, Filter (Ringkas di Mobile, Inline di Desktop) & Toggle Papan ↔ Daftar */}
      <Card className="p-2.5 sm:p-3.5">
        {/* Mobile Bar (< md): Baris 1 pencarian lebar penuh, Baris 2 tombol Filter (kiri) & Daftar/Kanban (kanan) */}
        <div className="flex flex-col gap-2 md:hidden">
          <div className="relative w-full">
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-500 dark:text-neutral-400"
              aria-hidden="true"
            />
            <label htmlFor="v2-task-search-mobile" className="sr-only">
              Cari tugas
            </label>
            <input
              id="v2-task-search-mobile"
              type="search"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari tugas..."
              className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/80 pr-3 pl-9 text-sm font-medium text-[#1F1F1F] placeholder:text-neutral-500 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0] dark:placeholder:text-neutral-400"
            />
          </div>

          <div className="flex items-center justify-between gap-2">
            <button
              type="button"
              onClick={openMobileFilter}
              aria-label={`Buka filter tugas${activeFilterCount > 0 ? ` (${activeFilterCount} aktif)` : ''}`}
              className={`inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition cursor-pointer ${
                activeFilterCount > 0
                  ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                  : 'border-neutral-200 bg-white text-neutral-700 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#1C1C1B] dark:text-neutral-200'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filter</span>
              {activeFilterCount > 0 && (
                <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1F1F1F] px-1.5 font-mono text-[10px] font-bold tabular-nums text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]">
                  {activeFilterCount}
                </span>
              )}
            </button>

            <SegmentedTabs
              tabs={viewTabs.map((t) => ({ ...t, tabId: `${t.tabId}-m` }))}
              activeId={viewMode}
              onChange={setViewMode}
              ariaLabel="Pilih mode tampilan mobile"
              className="shrink-0"
            />
          </div>
        </div>

        {/* Desktop Bar (>= md): seluruh kontrol filter inline existing tidak berubah */}
        <div className="hidden md:flex md:flex-col md:gap-2.5 lg:flex-row lg:items-start lg:justify-between lg:gap-2.5 xl:items-center">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[160px] flex-1 lg:max-w-[210px] xl:max-w-[260px]">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <label htmlFor="v2-task-search" className="sr-only">
                Cari tugas
              </label>
              <input
                ref={searchRef}
                id="v2-task-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tugas..."
                className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/80 pr-9 pl-9 text-xs font-medium text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
              {!search && (
                <span className="pointer-events-none absolute top-1/2 right-2.5 inline-flex -translate-y-1/2">
                  <Kbd>/</Kbd>
                </span>
              )}
            </div>

            {!isEmbedded && (
              <>
                <label htmlFor="v2-filter-project" className="sr-only">
                  Filter proyek
                </label>
                <select
                  id="v2-filter-project"
                  value={selectedProjectId}
                  onChange={(e) => onSelectProjectId(e.target.value)}
                  className="h-10 w-auto max-w-[165px] min-w-0 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] xl:max-w-[190px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                >
                  <option value="all">Semua Proyek</option>
                  {projects.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.name}
                    </option>
                  ))}
                </select>
              </>
            )}

            {isEmbedded && (
              <button
                type="button"
                aria-pressed={onlyMine}
                onClick={handleToggleOnlyMine}
                className={`min-h-10 shrink-0 whitespace-nowrap rounded-xl border px-3 text-xs font-medium transition cursor-pointer ${
                  onlyMine
                    ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#1C1C1B] dark:text-neutral-300'
                }`}
              >
                Tugas Saya
              </button>
            )}

            {!isMyScope && (
              <>
                <label htmlFor="v2-filter-assignee" className="sr-only">
                  Filter anggota
                </label>
                <select
                  id="v2-filter-assignee"
                  value={validFilterAssignee}
                  onChange={(e) => handleAssigneeChange(e.target.value)}
                  className="h-10 w-auto max-w-[165px] min-w-0 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] xl:max-w-[190px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                >
                  <option value="all">Semua Anggota</option>
                  {members.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name}
                    </option>
                  ))}
                </select>
              </>
            )}

            <label htmlFor="v2-filter-status" className="sr-only">
              Filter status tugas
            </label>
            <select
              id="v2-filter-status"
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="h-10 w-auto max-w-[165px] min-w-0 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] xl:max-w-[190px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Status</option>
              {STATUS_ORDER.map((statusId) => (
                <option key={statusId} value={statusId}>
                  {STATUS_META[statusId].label}
                </option>
              ))}
            </select>

            <label htmlFor="v2-filter-due" className="sr-only">
              Filter tenggat waktu
            </label>
            <select
              id="v2-filter-due"
              value={filterDue}
              onChange={(e) => setFilterDue(e.target.value)}
              className="h-10 w-auto max-w-[165px] min-w-0 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] xl:max-w-[190px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Tenggat</option>
              <option value="overdue">Lewat Tenggat</option>
              <option value="soon">Tenggat Dekat (≤ 3 hari)</option>
            </select>

            {hasActiveFilters && (
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset</span>
              </Button>
            )}
          </div>

          <SegmentedTabs
            tabs={viewTabs}
            activeId={viewMode}
            onChange={setViewMode}
            ariaLabel="Pilih mode tampilan"
            className="w-auto shrink-0 self-start xl:self-center"
          />
        </div>
      </Card>

      {/* Konten Utama */}
      {filteredTasks.length === 0 && !(viewMode === 'board' && isLead && projects.length > 0 && !search.trim() && validFilterAssignee === 'all' && filterStatus === 'all' && filterDue === 'all' && !isMyScope) ? (
        <EmptyState
          title={
            !isEmbedded && taskScope === 'mine' && !hasActiveFilters
              ? 'Belum ada tugas untuk Anda'
              : 'Belum ada tugas yang cocok'
          }
          description={
            projects.length === 0
              ? 'Buat proyek terlebih dahulu di menu Proyek sebelum menambahkan tugas.'
              : hasActiveFilters
                ? 'Coba ubah atau reset filter pencarian di atas.'
                : !isEmbedded && taskScope === 'mine'
                  ? 'Anda dapat beralih ke "Semua Tugas" untuk melihat pekerjaan tim atau membuka proyek aktif.'
                  : isLead
                    ? 'Klik tombol "Tugas Baru" untuk menambahkan tugas pertama.'
                    : 'Belum ada tugas yang tercatat pada cakupan ini.'
          }
          action={
            hasActiveFilters ? (
              <Button size="sm" variant="secondary" onClick={resetFilters}>
                Reset Filter
              </Button>
            ) : projects.length === 0 ? (
              <Button size="sm" onClick={() => onNavigate('proyek')}>
                Buka Menu Proyek
              </Button>
            ) : !isEmbedded && taskScope === 'mine' ? (
              <Button size="sm" variant="secondary" onClick={() => handleScopeChange('all')}>
                Lihat Semua Tugas
              </Button>
            ) : isLead ? (
              <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                Buat Tugas Baru
              </Button>
            ) : null
          }
        />
      ) : viewMode === 'board' ? (
        <div
          id="tugas-panel-board"
          role="tabpanel"
          aria-labelledby="tugas-tab-board"
          className="space-y-4"
        >
          <div
            className="grid grid-cols-3 gap-1.5 rounded-xl border border-neutral-200 bg-white p-1 md:hidden dark:border-neutral-800 dark:bg-[#191918]"
            role="tablist"
            aria-label="Pilih kolom status di seluler"
          >
            {STATUS_ORDER.map((statusId) => {
              const count = filteredTasks.filter((t) => t.status === statusId).length;
              const active = mobileColumn === statusId;
              return (
                <button
                  key={statusId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => {
                    mobileColumnManualRef.current = true;
                    setMobileColumn(statusId);
                  }}
                  className={`min-h-11 rounded-lg px-2 py-1.5 text-[11px] leading-tight transition cursor-pointer ${
                    active
                      ? 'bg-[#1F1F1F] font-semibold text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                      : 'font-medium text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {STATUS_META[statusId].label} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-4 md:grid-cols-3">
            {STATUS_ORDER.map((statusId) => {
              const colTasks = filteredTasks.filter((t) => t.status === statusId);
              const isDropTarget = dragOverCol === statusId;
              return (
                <section
                  key={statusId}
                  aria-label={`Kolom ${STATUS_META[statusId].label}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(statusId);
                  }}
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setDragOverCol(null);
                    }
                  }}
                  onDrop={(e) => handleDropOnColumn(e, statusId)}
                  className={`flex flex-col rounded-2xl border p-3.5 transition-colors duration-150 ${
                    mobileColumn !== statusId ? 'hidden md:flex' : 'flex'
                  } ${
                    isDropTarget
                      ? 'border-[#1F1F1F]/55 bg-[#F6F7ED]/90 ring-1 ring-[#1F1F1F]/15 dark:border-[#F6F7ED]/55 dark:bg-[#22221E]/90 dark:ring-[#F6F7ED]/15'
                      : 'border-neutral-200/90 bg-[#EBEBEA]/65 dark:border-neutral-800 dark:bg-[#151514]'
                  }`}
                >
                  <div className="mb-3 hidden items-center justify-between px-1 md:flex">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${
                          statusId === TASK_STATUS.DONE
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : statusId === TASK_STATUS.IN_PROGRESS
                              ? 'bg-sky-500 dark:bg-sky-400'
                              : 'bg-[#1F1F1F] dark:bg-[#F6F7ED]'
                        }`}
                        aria-hidden="true"
                      />
                      <h2 className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F4F4F0]">
                        {STATUS_META[statusId].label}
                      </h2>
                    </div>
                    <span className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 font-mono text-xs font-semibold tabular-nums text-neutral-700 dark:border-neutral-700 dark:bg-[#1A1A19] dark:text-neutral-200">
                      {colTasks.length}
                    </span>
                  </div>

                  {statusId === TASK_STATUS.TODO && isLead && projects.length > 0 && (
                    <div className="mb-2.5">
                      {!mobileQuickAddOpen && (
                        <button
                          type="button"
                          onClick={() => setMobileQuickAddOpen(true)}
                          className="flex min-h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-dashed border-neutral-300 bg-white/80 px-3 text-xs font-medium text-neutral-700 transition hover:bg-white md:hidden dark:border-neutral-700 dark:bg-[#191918]/80 dark:text-neutral-200 cursor-pointer"
                        >
                          <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Tambah tugas cepat</span>
                        </button>
                      )}
                      <form
                        onSubmit={handleQuickAddSubmit}
                        noValidate
                        className={`space-y-1.5 ${mobileQuickAddOpen ? 'block' : 'hidden md:block'}`}
                      >
                      {effectiveProjectId === 'all' ? (
                        <div>
                          <label htmlFor="v2-quick-add-project" className="sr-only">
                            Pilih proyek tujuan tugas cepat
                          </label>
                          <select
                            id="v2-quick-add-project"
                            value={quickProjectId}
                            onChange={(e) => {
                              setQuickProjectId(e.target.value);
                              if (quickError) setQuickError('');
                            }}
                            className="h-9 w-full rounded-xl border border-neutral-200/90 bg-white/95 px-2.5 text-[11px] font-medium text-[#1F1F1F] dark:border-neutral-700/90 dark:bg-[#191918] dark:text-[#F4F4F0]"
                          >
                            <option value="">Pilih proyek tujuan…</option>
                            {projects.map((p) => (
                              <option key={p.id} value={p.id}>
                                Proyek: {p.name}
                              </option>
                            ))}
                          </select>
                        </div>
                      ) : (
                        <p className="px-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                          Tujuan: <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">{activeProject?.name}</strong>
                        </p>
                      )}

                      <label htmlFor="v2-kanban-quick-add" className="sr-only">
                        Tambah tugas cepat di kolom Belum Dimulai
                      </label>
                      <div className="relative flex items-center">
                        <Plus
                          className="pointer-events-none absolute left-3 h-3.5 w-3.5 text-neutral-400"
                          aria-hidden="true"
                        />
                        <input
                          id="v2-kanban-quick-add"
                          type="text"
                          value={quickTitle}
                          onChange={(e) => {
                            setQuickTitle(e.target.value);
                            if (quickError) setQuickError('');
                          }}
                          placeholder="Tambah cepat tugas..."
                          aria-describedby="v2-kanban-quick-add-hint"
                          title="Tambahkan tugas cepat langsung ke kolom Belum Dimulai; default ditugaskan ke Anda."
                          className="min-h-10 w-full rounded-xl border border-neutral-200/90 bg-white/95 pr-14 pl-8 text-xs font-medium text-[#1F1F1F] placeholder:text-neutral-500 transition focus:bg-white dark:border-neutral-700/90 dark:bg-[#191918]/95 dark:text-[#F4F4F0] dark:placeholder:text-neutral-400 dark:focus:bg-[#191918]"
                        />
                        {quickTitle.trim().length > 0 ? (
                          <button
                            type="submit"
                            className="absolute right-1.5 inline-flex min-h-8 items-center rounded-lg bg-[#1F1F1F] px-2.5 font-mono text-[10.5px] font-medium text-white transition hover:bg-[#333333] dark:bg-[#F6F7ED] dark:text-[#1F1F1F] dark:hover:bg-[#E5E6DA] cursor-pointer"
                          >
                            Tambah
                          </button>
                        ) : (
                          <span className="pointer-events-none absolute right-2.5 hidden sm:inline-flex">
                            <Kbd>↵</Kbd>
                          </span>
                        )}
                      </div>
                      <p
                        id="v2-kanban-quick-add-hint"
                        className="px-1 text-[10.5px] text-neutral-600 dark:text-neutral-400"
                      >
                        Default ditugaskan ke Anda.
                      </p>
                      <CharLimitHint value={quickTitle} limitKey="TASK_TITLE" className="px-1" />
                      {quickError && (
                        <p role="alert" className="px-1 text-[11px] font-medium text-[#BE123C] dark:text-rose-400">
                          {quickError}
                        </p>
                      )}
                      </form>
                    </div>
                  )}

                  <div className="flex-1 space-y-2.5">
                    {colTasks.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-neutral-300/80 px-3 py-8 text-center text-xs text-neutral-600 dark:border-neutral-700 dark:text-neutral-400">
                        Kosong — seret tugas ke sini atau klik tombol status pada kartu.
                      </div>
                    ) : (
                      colTasks.map(renderTaskCard)
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        <div id="tugas-panel-list" role="tabpanel" aria-labelledby="tugas-tab-list">
          <Card className="overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-[#F4F4F4] text-xs uppercase text-neutral-600 dark:border-neutral-800 dark:bg-[#141413] dark:text-neutral-400">
                <tr>
                  <th className="w-10 pl-4 pr-1 py-3">
                    {(() => {
                      const manageableVisible = filteredTasks.filter((t) => canManageTask(t));
                      const allSelected =
                        manageableVisible.length > 0 &&
                        manageableVisible.every((t) => selectedTaskIds.includes(t.id));
                      return manageableVisible.length > 0 ? (
                        <button
                          type="button"
                          role="checkbox"
                          aria-checked={allSelected}
                          aria-label={allSelected ? 'Batalkan semua pilihan tugas' : 'Pilih semua tugas yang tampil'}
                          onClick={() =>
                            setSelectedTaskIds(allSelected ? [] : manageableVisible.map((t) => t.id))
                          }
                          className={`inline-flex h-4.5 w-4.5 items-center justify-center rounded border transition-colors cursor-pointer ${
                            allSelected
                              ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#E9F9A2] dark:border-[#F6F7ED] dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                              : 'border-neutral-300 bg-white text-transparent hover:border-neutral-500 dark:border-neutral-600 dark:bg-[#191918]'
                          }`}
                        >
                          <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                        </button>
                      ) : null;
                    })()}
                  </th>
                  <th className="w-auto px-4 py-2.5 font-semibold">Tugas</th>
                  <th className="w-[1%] whitespace-nowrap px-3 py-2.5 font-semibold">Penanggung Jawab</th>
                  <th className="w-[1%] whitespace-nowrap px-3 py-2.5 font-semibold">Tenggat</th>
                  <th className="w-[1%] whitespace-nowrap px-3 py-2.5 font-semibold">Status</th>
                  <th className="w-[1%] whitespace-nowrap py-2.5 pr-4 pl-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800">
                {filteredTasks.map((task) => {
                  const owner = getMember(task.assigneeId);
                  const overdue = isOverdue(task.dueDate, task.status);
                  const isDone = task.status === 'done';
                  const canManage = canManageTask(task);
                  const isSelected = selectedTaskIds.includes(task.id);
                  const rowAction = getTaskPrimaryAction(task, tasks, canManage);
                  return (
                    <tr
                      key={task.id}
                      className={`transition-colors ${
                        isSelected
                          ? 'bg-[#F6F7ED]/70 dark:bg-[#23241F]'
                          : 'hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422]'
                      }`}
                    >
                      <td className="w-10 pl-4 pr-1 py-2.5">
                        {canManage && (
                          <button
                            type="button"
                            role="checkbox"
                            aria-checked={isSelected}
                            aria-label={`Pilih tugas ${task.title}`}
                            onClick={() => toggleTaskSelection(task.id)}
                            className={`inline-flex h-4.5 w-4.5 items-center justify-center rounded border transition-colors cursor-pointer ${
                              isSelected
                                ? 'border-[#1F1F1F] bg-[#1F1F1F] text-[#E9F9A2] dark:border-[#F6F7ED] dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                                : 'border-neutral-300 bg-white text-transparent hover:border-neutral-500 dark:border-neutral-600 dark:bg-[#191918]'
                            }`}
                          >
                            <Check className="h-3 w-3 stroke-[2.5]" aria-hidden="true" />
                          </button>
                        )}
                      </td>
                      <td className="w-auto min-w-[200px] px-4 py-2.5">
                        <button
                          type="button"
                          onClick={() => openTaskDetail(task.id)}
                          className="block w-full [overflow-wrap:anywhere] text-left font-semibold leading-snug text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                        >
                          {task.title}
                        </button>
                        <div className="mt-0.5 flex flex-wrap items-center gap-x-2 gap-y-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                          <span className="inline-flex min-w-0 max-w-full items-center gap-1.5">
                            <ProjectDot projectId={task.projectId} className="shrink-0" />
                            <span className="min-w-0 [overflow-wrap:anywhere]">
                              {getProjectName(task.projectId)}
                            </span>
                          </span>
                          {Array.isArray(task.subtasks) && task.subtasks.length > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-1 font-mono text-[11px] tabular-nums">
                              · <ListChecks className="h-3 w-3" aria-hidden="true" />
                              {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}
                            </span>
                          )}
                          {Array.isArray(task.attachments) && task.attachments.length > 0 && (
                            <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                              · <Paperclip className="h-3 w-3" aria-hidden="true" />
                              {task.attachments.length}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="w-[1%] whitespace-nowrap px-3 py-2.5">
                        <div className="flex items-center gap-2">
                          <Avatar name={owner?.name} highlight={owner?.id === activeUser?.id} size="sm" />
                          <span className="max-w-[140px] truncate text-xs font-medium text-neutral-700 dark:text-neutral-200">
                            {owner?.name || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="w-[1%] whitespace-nowrap px-3 py-2.5 font-mono text-xs tabular-nums">
                        <div className="flex flex-col items-start gap-1">
                          <span
                            className={
                              overdue
                                ? 'font-semibold text-[#BE123C] dark:text-rose-400'
                                : 'text-neutral-600 dark:text-neutral-300'
                            }
                          >
                            {formatDateID(task.dueDate)}
                          </span>
                          {overdue && <OverdueBadge />}
                        </div>
                      </td>
                      <td className="w-[1%] whitespace-nowrap px-3 py-2.5">
                        <div className="flex flex-col items-start gap-1">
                          <StatusBadge status={task.status} />
                          {!isDone && task.blocked && <BlockedBadge reason={task.blockerReason} />}
                          {!isDone && getUnmetDependencies(task, tasks).waiting && (
                            <WaitingPrerequisiteBadge
                              count={getUnmetDependencies(task, tasks).blockingTaskIds.length}
                            />
                          )}
                        </div>
                      </td>
                      <td className="w-[1%] whitespace-nowrap py-2.5 pr-4 pl-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1.5">
                          {isLead && !isDone && members.length > 1 && (
                            <Button
                              size="sm"
                              variant="ghost"
                              onClick={() => setReassignTarget(task)}
                              aria-label={`Alihkan tugas ${task.title}`}
                              title="Alihkan penanggung jawab"
                            >
                              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                            </Button>
                          )}
                          {rowAction.kind !== 'detail' ? (
                            <Button
                              size="sm"
                              variant="secondary"
                              className="whitespace-nowrap"
                              title={rowAction.reason || undefined}
                              onClick={(e) => {
                                if (rowAction.targetStatus) {
                                  handleStatusChange(task.id, rowAction.targetStatus, e);
                                } else {
                                  if (rowAction.kind === 'reopen_locked' && rowAction.reason) {
                                    notify(rowAction.reason, 'warning');
                                  }
                                  openTaskDetail(task.id, { focusSection: rowAction.focusSection });
                                }
                              }}
                            >
                              {rowAction.label}
                            </Button>
                          ) : (
                            <Button
                              size="sm"
                              variant="ghost"
                              className="whitespace-nowrap"
                              onClick={() => openTaskDetail(task.id)}
                            >
                              Detail
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 p-3 md:hidden">{filteredTasks.map(renderTaskCard)}</div>
          </Card>
        </div>
      )}

      <Modal
        open={mobileFilterOpen}
        onClose={closeMobileFilter}
        title="Filter Tugas"
        subtitle="Saring daftar berdasarkan proyek, anggota, status, atau tenggat."
        maxWidth="max-w-md"
      >
        <div className="space-y-3.5">
          {!isEmbedded && (
            <div>
              <label
                htmlFor="v2-mobile-filter-project"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Proyek
              </label>
              <select
                id="v2-mobile-filter-project"
                value={activeMobileDraft.projectId}
                onChange={(e) =>
                  setMobileFilterDraft((prev) => ({
                    ...(prev || activeMobileDraft),
                    projectId: e.target.value,
                  }))
                }
                className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              >
                <option value="all">Semua Proyek</option>
                {projects.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          {isEmbedded && (
            <div className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2.5 dark:border-neutral-700">
              <span className="text-xs font-medium text-[#1F1F1F] dark:text-[#F6F7ED]">
                Hanya tampilkan tugas saya
              </span>
              <button
                type="button"
                aria-pressed={activeMobileDraft.onlyMine}
                onClick={() =>
                  setMobileFilterDraft((prev) => {
                    const base = prev || activeMobileDraft;
                    const nextMine = !base.onlyMine;
                    return {
                      ...base,
                      onlyMine: nextMine,
                      assignee: nextMine ? 'all' : base.assignee,
                    };
                  })
                }
                className={`min-h-9 rounded-lg border px-3 text-xs font-medium transition cursor-pointer ${
                  activeMobileDraft.onlyMine
                    ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                    : 'border-neutral-200 bg-white text-neutral-600 dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300'
                }`}
              >
                {activeMobileDraft.onlyMine ? 'Aktif' : 'Nonaktif'}
              </button>
            </div>
          )}

          {!(isEmbedded ? activeMobileDraft.onlyMine : isMyScope) && (
            <div>
              <label
                htmlFor="v2-mobile-filter-assignee"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Penanggung Jawab
              </label>
              <select
                id="v2-mobile-filter-assignee"
                value={activeMobileDraft.assignee}
                onChange={(e) => {
                  const nextAssignee = e.target.value;
                  setMobileFilterDraft((prev) => {
                    const base = prev || activeMobileDraft;
                    return {
                      ...base,
                      assignee: nextAssignee,
                      onlyMine:
                        nextAssignee !== 'all' && nextAssignee !== activeUser?.id
                          ? false
                          : base.onlyMine,
                    };
                  });
                }}
                className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              >
                <option value="all">Semua Anggota</option>
                {members.map((m) => (
                  <option key={m.id} value={m.id}>
                    {m.name}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div>
            <label
              htmlFor="v2-mobile-filter-status"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Status Tugas
            </label>
            <select
              id="v2-mobile-filter-status"
              value={activeMobileDraft.status}
              onChange={(e) =>
                setMobileFilterDraft((prev) => ({
                  ...(prev || activeMobileDraft),
                  status: e.target.value,
                }))
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Status</option>
              {STATUS_ORDER.map((statusId) => (
                <option key={statusId} value={statusId}>
                  {STATUS_META[statusId].label}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label
              htmlFor="v2-mobile-filter-due"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Tenggat Waktu
            </label>
            <select
              id="v2-mobile-filter-due"
              value={activeMobileDraft.due}
              onChange={(e) =>
                setMobileFilterDraft((prev) => ({
                  ...(prev || activeMobileDraft),
                  due: e.target.value,
                }))
              }
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Tenggat</option>
              <option value="overdue">Lewat Tenggat</option>
              <option value="soon">Tenggat Dekat (≤ 3 hari)</option>
            </select>
          </div>

          <div className="flex flex-col-reverse gap-2 border-t border-neutral-200/80 pt-3 sm:flex-row sm:justify-end dark:border-neutral-800">
            <Button
              variant="secondary"
              onClick={resetMobileFilter}
              disabled={!hasMobileDraftOrAppliedFilters}
            >
              Reset Filter
            </Button>
            <Button onClick={applyMobileFilter}>Terapkan</Button>
          </div>
        </div>
      </Modal>

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        defaultProjectId={effectiveProjectId}
      />

      <ReassignTaskModal
        task={reassignTarget}
        onClose={() => setReassignTarget(null)}
      />

      <BatchReassignModal
        open={batchReassignOpen}
        selectedTasks={selectedTasks}
        onClose={() => setBatchReassignOpen(false)}
        onSuccess={() => setSelectedTaskIds([])}
      />

      <TaskFloatingToolbar
        selectedTasks={selectedTasks}
        members={members}
        isLead={isLead}
        onBatchComplete={handleBatchComplete}
        onBatchActivate={handleBatchActivate}
        onBatchReassign={handleBatchReassign}
        onClear={() => setSelectedTaskIds([])}
      />
    </div>
  );
}
