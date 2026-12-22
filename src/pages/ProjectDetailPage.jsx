import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowLeft,
  Calendar,
  CalendarClock,
  Clock,
  GitBranch,
  LayoutDashboard,
  ListTodo,
  MoreHorizontal,
  Pencil,
  Plus,
  Trash2,
  Users,
} from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue, offsetDate } from '../utils/format.js';
import { getProjectDeletionSummary, getProjectProgress } from '../utils/summary.js';
import { isActiveTaskStatus, TASK_STATUS } from '../utils/taskStatus.js';
import {
  Avatar,
  BlockedBadge,
  Button,
  Card,
  EmptyState,
  OverdueBadge,
  ProgressBar,
  ProjectDot,
  ProjectStatusBadge,
  RoleBadge,
  RoleNoticeBanner,
  SegmentedTabs,
  StatusBadge,
  getProjectSwatch,
} from '../components/ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../components/ui/Modal.jsx';
import { PluginSlot } from '../components/ui/PluginSlot.jsx';
import { TaskFormModal } from '../components/tasks/TaskFormModal.jsx';
import { TugasPage } from './TugasPage.jsx';

export const PROJECT_DETAIL_TABS = ['ringkasan', 'tugas', 'proses', 'aktivitas'];

export function getProjectRelatedActivities(activities = [], projectId, projectTasks = []) {
  if (!projectId) return [];
  const safeActivities = Array.isArray(activities) ? activities : [];
  const projectTaskIds = new Set(
    (Array.isArray(projectTasks) ? projectTasks : []).map((t) => t?.id).filter(Boolean)
  );
  return safeActivities.filter((act) => {
    if (!act) return false;
    if (act.projectId) return act.projectId === projectId;
    if (act.taskId && projectTaskIds.has(act.taskId)) return true;
    return false;
  });
}

export function getInvolvedProjectMembers(projectTasks = [], members = []) {
  const safeTasks = Array.isArray(projectTasks) ? projectTasks : [];
  const memberMap = new Map((Array.isArray(members) ? members : []).map((m) => [m.id, m]));
  const statsByMember = new Map();

  for (const task of safeTasks) {
    if (!task || !task.assigneeId) continue;
    const member = memberMap.get(task.assigneeId);
    if (!member) continue;
    let entry = statsByMember.get(member.id);
    if (!entry) {
      entry = { member, total: 0, active: 0, done: 0, blocked: 0 };
      statsByMember.set(member.id, entry);
    }
    entry.total += 1;
    if (task.status === TASK_STATUS.DONE) {
      entry.done += 1;
    } else {
      entry.active += 1;
      if (task.blocked === true) entry.blocked += 1;
    }
  }

  return Array.from(statsByMember.values()).sort((a, b) => {
    if (b.active !== a.active) return b.active - a.active;
    if (b.total !== a.total) return b.total - a.total;
    return a.member.name.localeCompare(b.member.name, 'id');
  });
}

export function ProjectDetailPage({
  projectId,
  activeTab = 'ringkasan',
  onTabChange,
  onBackToProjects,
  onProjectDeleted,
  onNavigate,
}) {
  const {
    projects,
    members,
    tasks,
    activities,
    activeUser,
    isLead,
    openTaskDetail,
    updateProject,
    deleteProject,
  } = useWorkspace();

  const project = useMemo(
    () => projects.find((p) => p.id === projectId) || null,
    [projects, projectId]
  );

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [editModalOpen, setEditModalOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [actionMenuOpen, setActionMenuOpen] = useState(false);

  const [projName, setProjName] = useState('');
  const [projTag, setProjTag] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projDeadline, setProjDeadline] = useState('');
  const [projError, setProjError] = useState('');

  const actionMenuRef = useRef(null);
  const actionMenuBtnRef = useRef(null);
  const tabsWrapRef = useRef(null);

  // Reset modal/menu state saat berganti proyek atau kehilangan hak Lead (ROLE-003)
  useEffect(() => {
    setTaskModalOpen(false);
    setEditModalOpen(false);
    setDeleteConfirmOpen(false);
    setActionMenuOpen(false);
    setProjError('');
  }, [projectId]);

  const hasUnsavedProjectEdit = Boolean(
    editModalOpen &&
      project &&
      (projName !== project.name ||
        projTag !== (project.categoryTag || '') ||
        projDesc !== (project.description || '') ||
        projDeadline !== (project.deadline || ''))
  );
  useUnsavedDraft('project-detail-edit-modal', hasUnsavedProjectEdit);

  useEffect(() => {
    setTaskModalOpen(false);
    setEditModalOpen(false);
    setDeleteConfirmOpen(false);
    setActionMenuOpen(false);
    setProjError('');
  }, [activeUser?.id, isLead]);

  useEffect(() => {
    if (!actionMenuOpen) return undefined;
    const handleOutside = (e) => {
      if (actionMenuRef.current && !actionMenuRef.current.contains(e.target)) {
        setActionMenuOpen(false);
      }
    };
    const handleEsc = (e) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        setActionMenuOpen(false);
        actionMenuBtnRef.current?.focus();
      }
    };
    document.addEventListener('mousedown', handleOutside);
    document.addEventListener('keydown', handleEsc, true);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      document.removeEventListener('keydown', handleEsc, true);
    };
  }, [actionMenuOpen]);

  const projectTasks = useMemo(
    () => tasks.filter((t) => t.projectId === projectId),
    [tasks, projectId]
  );

  const progress = useMemo(
    () => getProjectProgress(projectId, tasks),
    [projectId, tasks]
  );

  const projectStats = useMemo(() => {
    const activeTasks = projectTasks.filter((t) => isActiveTaskStatus(t.status));
    const blockedTasks = activeTasks.filter((t) => t.blocked === true);
    const overdueTasks = activeTasks.filter((t) => isOverdue(t.dueDate, t.status));
    return {
      total: progress.total,
      done: progress.done,
      active: activeTasks.length,
      blocked: blockedTasks.length,
      overdue: overdueTasks.length,
      blockedTasks,
      overdueTasks,
    };
  }, [projectTasks, progress]);

  const involvedMembers = useMemo(
    () => getInvolvedProjectMembers(projectTasks, members),
    [projectTasks, members]
  );

  const projectActivities = useMemo(
    () => getProjectRelatedActivities(activities, projectId, projectTasks),
    [activities, projectId, projectTasks]
  );

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const taskIdSet = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks]);

  const safeTab = PROJECT_DETAIL_TABS.includes(activeTab) ? activeTab : 'ringkasan';

  // Auto-scroll tab aktif agar mudah dijangkau pada horizontal tab bar mobile (MOB-005)
  useEffect(() => {
    const container = tabsWrapRef.current;
    if (!container) return;
    const activeBtn = container.querySelector('[role="tab"][aria-selected="true"]');
    if (activeBtn && typeof activeBtn.scrollIntoView === 'function') {
      activeBtn.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [safeTab, projectId]);

  const tabs = useMemo(
    () => [
      {
        id: 'ringkasan',
        tabId: 'project-tab-ringkasan',
        controlsId: 'project-panel-ringkasan',
        label: 'Ringkasan',
        Icon: LayoutDashboard,
      },
      {
        id: 'tugas',
        tabId: 'project-tab-tugas',
        controlsId: 'project-panel-tugas',
        label: 'Tugas',
        Icon: ListTodo,
        count: projectStats.total,
      },
      {
        id: 'proses',
        tabId: 'project-tab-proses',
        controlsId: 'project-panel-proses',
        label: 'Peta Proses',
        Icon: GitBranch,
      },
      {
        id: 'aktivitas',
        tabId: 'project-tab-aktivitas',
        controlsId: 'project-panel-aktivitas',
        label: 'Aktivitas',
        Icon: Activity,
        count: projectActivities.length,
      },
    ],
    [projectStats.total, projectActivities.length]
  );

  if (!project) return null;

  const swatch = getProjectSwatch(project.id);
  const delSummary = getProjectDeletionSummary(project, tasks);
  const isCompactHeader = safeTab !== 'ringkasan';
  const todoInProject = projectTasks.filter((t) => t.status === TASK_STATUS.TODO).length;
  const inProgressInProject = projectTasks.filter(
    (t) => t.status === TASK_STATUS.IN_PROGRESS
  ).length;

  const openEditModal = () => {
    setProjName(project.name);
    setProjTag(project.categoryTag || '');
    setProjDesc(project.description || '');
    setProjDeadline(project.deadline || offsetDate(14));
    setProjError('');
    setActionMenuOpen(false);
    setEditModalOpen(true);
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (projName.trim().length < 3) {
      setProjError('Nama proyek wajib diisi minimal 3 karakter.');
      return;
    }
    if (!projDeadline) {
      setProjError('Target tenggat proyek wajib diisi.');
      return;
    }
    const res = updateProject(project.id, {
      name: projName,
      categoryTag: projTag || 'Umum',
      description: projDesc,
      deadline: projDeadline,
    });
    if (res?.ok) {
      setEditModalOpen(false);
      setProjError('');
    } else if (res?.error) {
      setProjError(res.error);
    }
  };

  const handleConfirmDelete = () => {
    const res = deleteProject(project.id);
    setDeleteConfirmOpen(false);
    if (res?.ok) {
      onProjectDeleted?.();
    }
  };

  return (
    <div className="space-y-4 sm:space-y-5">
      {/* Baris Kembali ke Daftar Proyek (tanpa duplikasi breadcrumb di mobile) */}
      <div className="flex items-center justify-between gap-2">
        <button
          type="button"
          onClick={onBackToProjects}
          className="inline-flex min-h-10 items-center gap-1.5 rounded-xl px-2 text-xs font-medium text-neutral-600 transition hover:bg-white hover:text-[#1F1F1F] dark:text-neutral-300 dark:hover:bg-[#191918] dark:hover:text-[#F6F7ED] cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>Kembali ke Daftar Proyek</span>
        </button>
      </div>

      {/* Header Detail Proyek (Penuh pada Tab Ringkasan, Ringkas pada Tab Tugas/Peta Proses/Aktivitas) */}
      <Card className={isCompactHeader ? 'p-3.5 sm:p-4' : 'p-4 sm:p-6'}>
        <div className="flex flex-col gap-3 lg:flex-row lg:items-start lg:justify-between">
          <div className={`min-w-0 flex-1 ${isCompactHeader ? 'space-y-1.5' : 'space-y-2.5'}`}>
            <div className="flex flex-wrap items-center gap-2">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${swatch.pillClass}`}
              >
                <ProjectDot projectId={project.id} />
                <span>{project.categoryTag || 'Umum'}</span>
              </span>
              <ProjectStatusBadge isCompleted={progress.isCompleted} />
              <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F4F4F4] px-2.5 py-0.5 font-mono text-[11px] font-medium tabular-nums text-neutral-600 dark:bg-[#242422] dark:text-neutral-300">
                <Calendar className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>Tenggat {formatDateID(project.deadline)}</span>
              </span>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2">
              <h1
                className={`min-w-0 [overflow-wrap:anywhere] font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED] ${
                  isCompactHeader ? 'text-lg sm:text-xl' : 'text-xl sm:text-2xl'
                }`}
              >
                {project.name}
              </h1>
              {isCompactHeader && (
                <div className="flex items-center gap-2.5 sm:min-w-[190px]">
                  <div className="w-24 shrink-0 sm:w-28">
                    <ProgressBar percent={progress.percent} label={`Progres ${project.name}`} />
                  </div>
                  <span className="shrink-0 font-mono text-[11px] font-semibold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {progress.done}/{progress.total} ({progress.percent}%)
                  </span>
                </div>
              )}
            </div>

            {!isCompactHeader && (
              <p className="max-w-3xl [overflow-wrap:anywhere] text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
                {project.description || 'Belum ada deskripsi untuk proyek ini.'}
              </p>
            )}
          </div>

          {/* Aksi Khusus Lead — 1 baris rapi agar tombol tiga titik tidak turun sendiri di mobile */}
          {isLead && (
            <div className="flex shrink-0 flex-nowrap items-center gap-1.5 sm:gap-2">
              <Button
                size={isCompactHeader ? 'sm' : 'md'}
                onClick={() => setTaskModalOpen(true)}
                className="flex-1 whitespace-nowrap sm:flex-none"
              >
                <Plus className="h-4 w-4" aria-hidden="true" />
                <span>Tugas Baru</span>
              </Button>

              <Button
                size={isCompactHeader ? 'sm' : 'md'}
                variant="secondary"
                onClick={openEditModal}
                className="shrink-0 whitespace-nowrap"
              >
                <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="sm:hidden">Edit</span>
                <span className="hidden sm:inline">Edit Proyek</span>
              </Button>

              <div className="relative" ref={actionMenuRef}>
                <Button
                  ref={actionMenuBtnRef}
                  variant="secondary"
                  size="icon"
                  aria-expanded={actionMenuOpen}
                  aria-haspopup="menu"
                  aria-label="Tindakan lainnya untuk proyek"
                  title="Tindakan lainnya"
                  onClick={() => setActionMenuOpen((prev) => !prev)}
                >
                  <MoreHorizontal className="h-4 w-4" aria-hidden="true" />
                </Button>

                {actionMenuOpen && (
                  <div
                    role="menu"
                    data-overlay-open="true"
                    aria-label="Menu tindakan proyek"
                    className="popover-enter absolute right-0 z-30 mt-2 w-48 rounded-xl border border-neutral-200 bg-white p-1.5 shadow-xl dark:border-neutral-800 dark:bg-[#191918]"
                  >
                    <button
                      type="button"
                      role="menuitem"
                      onClick={() => {
                        setActionMenuOpen(false);
                        setDeleteConfirmOpen(true);
                      }}
                      className="flex w-full items-center gap-2 rounded-lg px-3 py-2 text-left text-xs font-medium text-[#BE123C] transition hover:bg-[#FFF1F2] dark:text-rose-400 dark:hover:bg-rose-950/50 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>Hapus Proyek</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Progress Proyek Penuh (hanya di Tab Ringkasan agar tab kerja lebih lapang) */}
        {!isCompactHeader && (
          <div className="mt-5 border-t border-neutral-200/80 pt-4 dark:border-neutral-800">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-medium text-neutral-600 dark:text-neutral-300">
                Progres Penyelesaian Proyek
              </span>
              <span className="font-mono font-semibold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {progress.done} dari {progress.total} tugas selesai ({progress.percent}%)
              </span>
            </div>
            <ProgressBar percent={progress.percent} label={`Progres ${project.name}`} />
          </div>
        )}
      </Card>

      {!isLead && (
        <RoleNoticeBanner>
          <strong>Mode Anggota:</strong> Anda dapat memantau proyek, mengerjakan tugas milik Anda, dan berdiskusi; pengelolaan proyek diatur oleh <strong>Lead</strong>.
        </RoleNoticeBanner>
      )}

      {/* 4 Tab Navigasi Internal Proyek (auto-scroll + indikator tepi di mobile) */}
      <div className="relative">
        <div ref={tabsWrapRef} className="overflow-x-auto pb-1">
          <SegmentedTabs
            tabs={tabs}
            activeId={safeTab}
            onChange={(nextTab) => onTabChange?.(nextTab)}
            ariaLabel="Tab halaman detail proyek"
            className="w-max min-w-full sm:w-auto sm:min-w-0"
          />
        </div>
        <span
          aria-hidden="true"
          className="pointer-events-none absolute top-0 right-0 bottom-1 w-6 bg-gradient-to-l from-[#F4F4F4] to-transparent sm:hidden dark:from-[#111110]"
        />
      </div>

      {/* TAB 1: RINGKASAN PROYEK */}
      {safeTab === 'ringkasan' && (
        <div
          id="project-panel-ringkasan"
          role="tabpanel"
          aria-labelledby="project-tab-ringkasan"
          className="space-y-5"
        >
          {/* Strip Statistik Tugas Proyek */}
          <Card className="p-4 sm:p-5">
            <div className="grid grid-cols-2 lg:grid-cols-4 lg:divide-x lg:divide-neutral-200/90 dark:lg:divide-neutral-800">
              <div className="border-r border-b border-neutral-200/90 py-3 pr-3 dark:border-neutral-800 lg:border-r-0 lg:border-b-0 lg:pr-4">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Belum Dimulai
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                  {todoInProject}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Siap atau menunggu prasyarat
                </p>
              </div>

              <div className="border-b border-neutral-200/90 py-3 pl-3 dark:border-neutral-800 lg:border-b-0 lg:px-4">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Sedang Dikerjakan
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                  {inProgressInProject}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  {projectStats.overdue > 0 ? (
                    <span className="font-medium text-[#BE123C] dark:text-rose-400">
                      {projectStats.overdue} lewat tenggat
                    </span>
                  ) : (
                    'Semua tenggat aman'
                  )}
                </p>
              </div>

              <div className="border-r border-neutral-200/90 py-3 pr-3 dark:border-neutral-800 lg:border-r-0 lg:px-4">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Selesai
                </p>
                <p className="mt-1 text-2xl font-bold tabular-nums text-[#15803D] dark:text-emerald-400">
                  {projectStats.done}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  {involvedMembers.length} anggota berkontribusi
                </p>
              </div>

              <div className="py-3 pl-3 lg:pl-4">
                <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
                  Tugas Terhambat
                </p>
                <p
                  className={`mt-1 text-2xl font-bold tabular-nums ${
                    projectStats.blocked > 0
                      ? 'text-amber-700 dark:text-amber-400'
                      : 'text-[#1F1F1F] dark:text-[#F6F7ED]'
                  }`}
                >
                  {projectStats.blocked}
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  {projectStats.blocked > 0 ? 'Perlu tindak lanjut' : 'Tidak ada kendala'}
                </p>
              </div>
            </div>
          </Card>

          {projectTasks.length === 0 ? (
            <EmptyState
              title="Proyek ini belum memiliki tugas"
              description={
                isLead
                  ? 'Tambahkan tugas pertama agar progres, anggota terlibat, dan Peta Proses mulai terisi.'
                  : 'Lead belum menambahkan daftar pekerjaan pada proyek ini.'
              }
              action={
                isLead ? (
                  <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                    <Plus className="h-4 w-4" aria-hidden="true" />
                    <span>Buat Tugas Pertama</span>
                  </Button>
                ) : null
              }
            />
          ) : (
            <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
              {/* Anggota Terlibat (dinamis dari penugasan tugas proyek) */}
              <Card className="p-5">
                <div className="flex items-center justify-between gap-2">
                  <h2 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    <Users className="h-4 w-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                    <span className="tabular-nums">
                      Anggota Terlibat ({involvedMembers.length})
                    </span>
                  </h2>
                </div>
                <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                  Dihitung otomatis berdasarkan penugasan pekerjaan pada proyek ini.
                </p>

                <div className="mt-4 divide-y divide-neutral-200/80 dark:divide-neutral-800">
                  {involvedMembers.map(({ member, active, done, blocked }) => (
                    <div
                      key={member.id}
                      className="flex items-center justify-between gap-3 py-3 first:pt-1 last:pb-1"
                    >
                      <div className="flex min-w-0 items-center gap-2.5">
                        <Avatar
                          name={member.name}
                          highlight={member.id === activeUser?.id}
                          size="sm"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <p className="truncate text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                              {member.name}
                            </p>
                            <RoleBadge role={member.role} compact />
                          </div>
                          <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                            {member.title}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5 font-mono text-[11px] tabular-nums">
                        <span className="rounded-full bg-[#F4F4F4] px-2 py-0.5 font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                          {active} aktif
                        </span>
                        <span className="rounded-full bg-[#F0FDF4] px-2 py-0.5 font-medium text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300">
                          {done} selesai
                        </span>
                        {blocked > 0 && (
                          <span className="rounded-full bg-amber-50 px-2 py-0.5 font-medium text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                            {blocked} kendala
                          </span>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </Card>

              {/* Hambatan & Tenggat Proyek */}
              <Card className="p-5">
                <h2 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                  <AlertTriangle
                    className="h-4 w-4 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <span className="tabular-nums">
                    Hambatan &amp; Tenggat ({projectStats.blocked + projectStats.overdue})
                  </span>
                </h2>
                <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                  Klik item tugas untuk membuka detail dan menindaklanjuti kendala.
                </p>

                <div className="mt-4 space-y-3">
                  {projectStats.blockedTasks.length === 0 &&
                  projectStats.overdueTasks.length === 0 ? (
                    <EmptyState
                      tone="positive"
                      title="Tidak ada hambatan atau keterlambatan"
                      description="Seluruh pekerjaan aktif pada proyek ini berjalan lancar sesuai jadwal."
                    />
                  ) : (
                    <div className="divide-y divide-neutral-200/80 dark:divide-neutral-800">
                      {[
                        ...projectStats.blockedTasks,
                        ...projectStats.overdueTasks.filter((t) => !t.blocked),
                      ].map((task) => {
                        const owner = memberMap.get(task.assigneeId);
                        const overdue = isOverdue(task.dueDate, task.status);
                        return (
                          <button
                            key={task.id}
                            type="button"
                            onClick={() => openTaskDetail(task.id)}
                            className="flex w-full flex-col gap-1.5 px-2 py-3 text-left transition-colors first:pt-1 last:pb-1 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422] cursor-pointer"
                          >
                            <div className="flex flex-wrap items-center justify-between gap-1.5">
                              <span className="min-w-0 [overflow-wrap:anywhere] text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                                {task.title}
                              </span>
                              <div className="flex flex-wrap items-center gap-1">
                                <StatusBadge status={task.status} />
                                {task.blocked && <BlockedBadge reason={task.blockerReason} />}
                                {overdue && <OverdueBadge />}
                              </div>
                            </div>
                            {task.blocked && (
                              <p className="line-clamp-1 [overflow-wrap:anywhere] text-[11px] text-amber-900 dark:text-amber-200">
                                Kendala: {task.blockerReason || 'Dilaporkan terhambat'}
                              </p>
                            )}
                            <div className="flex items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400">
                              <span className="min-w-0 truncate">{owner?.name || '-'}</span>
                              <span className="inline-flex items-center gap-1 font-mono tabular-nums">
                                <CalendarClock className="h-3 w-3" aria-hidden="true" />
                                {formatDateID(task.dueDate)}
                              </span>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </Card>
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TUGAS PROYEK (Reuse TugasPage dalam mode embeddedProjectId) */}
      {safeTab === 'tugas' && (
        <div
          id="project-panel-tugas"
          role="tabpanel"
          aria-labelledby="project-tab-tugas"
        >
          <TugasPage
            embeddedProjectId={project.id}
            selectedProjectId={project.id}
            onSelectProjectId={() => {}}
            onNavigate={onNavigate}
          />
        </div>
      )}

      {/* TAB 3: PETA PROSES PROYEK (Reuse PluginSlot + ProcessTreeView) */}
      {safeTab === 'proses' && (
        <div
          id="project-panel-proses"
          role="tabpanel"
          aria-labelledby="project-tab-proses"
        >
          <PluginSlot
            name="tugas.view.processTree"
            context={{
              tasks: projectTasks,
              project,
              members,
              onSelectTask: openTaskDetail,
            }}
          />
        </div>
      )}

      {/* TAB 4: AKTIVITAS PROYEK */}
      {safeTab === 'aktivitas' && (
        <div
          id="project-panel-aktivitas"
          role="tabpanel"
          aria-labelledby="project-tab-aktivitas"
        >
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <Activity className="h-4 w-4 text-[#1F1F1F] dark:text-[#F6F7ED]" aria-hidden="true" />
              <h2 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Riwayat Aktivitas Proyek
              </h2>
              <span className="rounded-full bg-[#F4F4F4] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                {projectActivities.length}
              </span>
            </div>

            <div className="mt-5">
              {projectActivities.length === 0 ? (
                <EmptyState
                  title="Belum ada aktivitas pada proyek ini"
                  description="Pembuatan tugas, perubahan status, pengalihan, hambatan, dan penyelesaian tugas proyek ini akan tercatat di sini."
                />
              ) : (
                <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-neutral-200 dark:before:bg-neutral-800">
                  {projectActivities.map((act, idx) => {
                    const actor = memberMap.get(act.actorId);
                    const canOpenTask = Boolean(act.taskId) && taskIdSet.has(act.taskId);
                    const isLatest = idx === 0;

                    return (
                      <li key={act.id} className="relative pl-6">
                        <span
                          aria-hidden="true"
                          className={
                            isLatest
                              ? 'absolute top-2 left-0 h-[11px] w-[11px] rounded-full bg-[#1F1F1F] ring-[3px] ring-[#1F1F1F]/15 dark:bg-[#F6F7ED] dark:ring-[#F6F7ED]/20'
                              : 'absolute top-2.5 left-[1px] h-[9px] w-[9px] rounded-full border border-neutral-400 bg-white dark:border-neutral-600 dark:bg-[#191918]'
                          }
                        />

                        <div className="flex items-start gap-3">
                          <Avatar name={actor?.name || 'Anggota'} size="sm" />
                          <div className="min-w-0 flex-1">
                            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
                              <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                              <span>{formatDateTimeID(act.timestamp)}</span>
                            </span>

                            <p className="mt-1 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                              {act.message}
                            </p>

                            {canOpenTask && (
                              <button
                                type="button"
                                onClick={() => openTaskDetail(act.taskId)}
                                className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                              >
                                <span>Buka detail tugas →</span>
                              </button>
                            )}
                          </div>
                        </div>
                      </li>
                    );
                  })}
                </ol>
              )}
            </div>
          </Card>
        </div>
      )}

      {/* Modal Tambah Tugas Terikat Proyek Aktif */}
      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        defaultProjectId={project.id}
      />

      {/* Modal Edit Proyek */}
      <Modal
        open={editModalOpen}
        onClose={() => {
          setEditModalOpen(false);
          setProjError('');
        }}
        title="Edit Proyek"
        subtitle="Perbarui nama, label, deskripsi, atau target tenggat proyek."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveEdit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="detail-proj-name"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Nama Proyek *
            </label>
            <input
              id="detail-proj-name"
              type="text"
              value={projName}
              aria-invalid={Boolean(projError)}
              aria-describedby={projError ? 'detail-proj-error' : undefined}
              onChange={(e) => {
                setProjName(e.target.value);
                if (projError) setProjError('');
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="detail-proj-tag"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Bidang / Label
              </label>
              <input
                id="detail-proj-tag"
                type="text"
                value={projTag}
                onChange={(e) => setProjTag(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>

            <div>
              <label
                htmlFor="detail-proj-deadline"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Target Tenggat *
              </label>
              <input
                id="detail-proj-deadline"
                type="date"
                value={projDeadline}
                aria-invalid={Boolean(projError)}
                aria-describedby={projError ? 'detail-proj-error' : undefined}
                onChange={(e) => {
                  setProjDeadline(e.target.value);
                  if (projError) setProjError('');
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="detail-proj-desc"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Deskripsi Singkat
            </label>
            <textarea
              id="detail-proj-desc"
              rows={2}
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          {projError && (
            <p
              id="detail-proj-error"
              role="alert"
              className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {projError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setEditModalOpen(false);
                setProjError('');
              }}
            >
              Batal
            </Button>
            <Button type="submit">Simpan Perubahan</Button>
          </div>
        </form>
      </Modal>

      {/* Dialog Konfirmasi Hapus Proyek Dinamis + Hold-to-Confirm */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={handleConfirmDelete}
        title="Hapus Proyek Secara Permanen?"
        message={`Proyek "${delSummary.projectName}" akan dihapus permanen beserta seluruh data terkait dan tidak dapat dibatalkan.`}
        confirmLabel="Ya, Hapus Proyek"
        confirmVariant="danger"
        holdToConfirm
      >
        <div className="rounded-xl border border-rose-200/80 bg-[#FFF1F2]/70 p-3 text-xs text-neutral-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-neutral-200">
          <p className="font-semibold text-[#BE123C] dark:text-rose-300">
            Dampak Penghapusan ({delSummary.projectName}):
          </p>
          <ul className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
            <li>• Total tugas: {delSummary.totalTasks} tugas</li>
            <li>
              • Rincian status: {delSummary.activeTasks} tugas aktif, {delSummary.doneTasks}{' '}
              tugas selesai
            </li>
            <li>
              • Lampiran ikut terhapus: {delSummary.attachmentCount} lampiran (
              {delSummary.fileAttachmentCount} file lokal)
            </li>
          </ul>
        </div>
      </ConfirmDialog>
    </div>
  );
}
