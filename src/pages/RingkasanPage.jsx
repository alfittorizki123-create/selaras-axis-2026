import { useMemo, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  FolderKanban,
  Info,
  ListChecks,
  ListTodo,
  Paperclip,
  Play,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../utils/format.js';
import { getMemberTaskStats, getProjectProgress } from '../utils/summary.js';
import { getTaskPrimaryAction, getUnmetDependencies } from '../utils/taskGuards.js';
import { isActiveTaskStatus, TASK_STATUS } from '../utils/taskStatus.js';
import { useCountUpRef } from '../hooks/useCountUpRef.js';
import {
  BlockedBadge,
  Button,
  Card,
  EmptyState,
  OverdueBadge,
  ProjectDot,
  ProjectStatusBadge,
  RoleBadge,
  StatusBadge,
  WaitingPrerequisiteBadge,
} from '../components/ui/Primitives.jsx';
import {
  ActiveTaskBarChart,
  ActivitySparkline,
  TickGauge,
} from '../components/ui/EditorialCharts.jsx';

const ONBOARDING_DISMISSED_KEY = 'selaras_v2_onboarding_dismissed';

function readOnboardingDismissed() {
  try {
    return window.localStorage.getItem(ONBOARDING_DISMISSED_KEY) === 'true';
  } catch {
    return false;
  }
}

export function RingkasanPage({ onNavigate }) {
  const {
    projects,
    members,
    tasks,
    activities,
    activeUser,
    isLead,
    openTaskDetail,
    requestTaskStatusChange,
  } = useWorkspace();

  const [onboardingDismissed, setOnboardingDismissed] = useState(readOnboardingDismissed);

  const handleDismissOnboarding = () => {
    setOnboardingDismissed(true);
    try {
      window.localStorage.setItem(ONBOARDING_DISMISSED_KEY, 'true');
    } catch {
      // Abaikan jika penyimpanan dibatasi
    }
  };

  const handleOpenUserSwitcher = () => {
    window.dispatchEvent(new CustomEvent('selaras:open-user-switcher'));
  };

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === TASK_STATUS.DONE).length;
    const active = tasks.filter((t) => isActiveTaskStatus(t.status));
    const overdue = active.filter((t) => isOverdue(t.dueDate, t.status));
    const blocked = active.filter((t) => t.blocked === true);
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    return { total, done, active, overdue, blocked, percent };
  }, [tasks]);

  const projectSummary = useMemo(() => {
    let activeCount = 0;
    let completedCount = 0;
    for (const p of projects) {
      const prog = getProjectProgress(p.id, tasks);
      if (prog.isCompleted) completedCount += 1;
      else activeCount += 1;
    }
    return { activeCount, completedCount };
  }, [projects, tasks]);

  const myTasksStats = useMemo(() => {
    const mine = tasks.filter((t) => t.assigneeId === activeUser?.id);
    const active = mine
      .filter((t) => isActiveTaskStatus(t.status))
      .sort((a, b) => {
        const aOver = isOverdue(a.dueDate, a.status) ? 0 : 1;
        const bOver = isOverdue(b.dueDate, b.status) ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
      });
    const overdue = active.filter((t) => isOverdue(t.dueDate, t.status));
    const doneCount = mine.filter((t) => t.status === TASK_STATUS.DONE).length;
    const total = mine.length;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
    return { active, overdue, doneCount, total, percent };
  }, [tasks, activeUser]);

  const myActiveTasks = myTasksStats.active;
  const firstName = activeUser?.name?.split(' ')[0] || 'Saya';

  const chartItems = useMemo(
    () =>
      members.map((m) => {
        const memberStats = getMemberTaskStats(m.id, tasks);
        return {
          id: m.id,
          name: m.name,
          count: memberStats.activeCount,
          overdueCount: memberStats.overdueCount,
        };
      }),
    [members, tasks]
  );

  const activeCountRef = useCountUpRef(stats.active.length);
  const overdueCountRef = useCountUpRef(stats.overdue.length);
  const myActiveCountRef = useCountUpRef(myActiveTasks.length);
  const myOverdueCountRef = useCountUpRef(myTasksStats.overdue.length);
  const myDoneCountRef = useCountUpRef(myTasksStats.doneCount);

  const getProjectName = (id) => projects.find((p) => p.id === id)?.name || 'Proyek';
  const getMemberName = (id) => members.find((m) => m.id === id)?.name || 'Anggota';

  const primaryCta = isLead
    ? projects.length === 0
      ? {
          label: 'Buat Proyek Pertama',
          Icon: FolderKanban,
          onClick: () => onNavigate('proyek', { openCreateProject: true }),
        }
      : {
          label: 'Buka Proyek',
          Icon: FolderKanban,
          onClick: () => onNavigate('proyek'),
        }
    : myActiveTasks.length > 0
      ? {
          label: 'Buka Tugas Saya',
          Icon: ListTodo,
          onClick: () => onNavigate('tugas', { scope: 'mine' }),
        }
      : {
          label: 'Lihat Proyek Tim',
          Icon: FolderKanban,
          onClick: () => onNavigate('proyek'),
        };
  const PrimaryCtaIcon = primaryCta.Icon;

  const teamAnalyticsBlock = (
    <div>
      <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
        {/* Zona Kiri: Jumlah Tugas Aktif per Anggota */}
        <div className="lg:col-span-5">
          <div className="mb-2 flex items-center justify-between gap-2 text-xs">
            <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              Tugas Aktif per Anggota
            </span>
            <button
              type="button"
              onClick={() => onNavigate('tim')}
              className="group inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:text-[#F6F7ED] cursor-pointer"
            >
              <span>Lihat tim</span>
              <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
          </div>
          <ActiveTaskBarChart items={chartItems} title="Jumlah tugas aktif per anggota" />
        </div>

        {/* Zona Tengah: TickGauge Progres Selesai */}
        <div className="flex flex-col items-center justify-center border-y border-neutral-200/80 py-5 lg:col-span-3 lg:border-x lg:border-y-0 lg:px-4 lg:py-0 dark:border-neutral-800">
          <TickGauge
            percent={stats.percent}
            label="Progres selesai"
            sublabel={`${stats.done} dari ${stats.total} tugas`}
          />
        </div>

        {/* Zona Kanan: 2 Open KPI */}
        <div className="flex flex-col justify-between gap-4 lg:col-span-4">
          <div className="flex items-center justify-between border-b border-neutral-200/80 pb-2.5 text-xs text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
            <button
              type="button"
              onClick={() => onNavigate('proyek')}
              className="font-medium tabular-nums hover:text-[#1F1F1F] hover:underline dark:hover:text-[#F6F7ED] cursor-pointer"
            >
              {projectSummary.activeCount} proyek aktif
              {projectSummary.completedCount > 0
                ? ` · ${projectSummary.completedCount} selesai`
                : ''}
            </button>
            <span>Total {stats.total} tugas</span>
          </div>

          <div className="grid grid-cols-2 gap-4">
            <button
              type="button"
              onClick={() =>
                onNavigate('tugas', {
                  scope: isLead ? 'all' : 'mine',
                  filterDue: 'all',
                  filterStatus: 'all',
                })
              }
              title={
                isLead
                  ? 'Buka daftar semua tugas tim'
                  : 'Buka daftar tugas Anda'
              }
              className="group flex flex-col justify-between rounded-xl py-1 text-left transition-colors cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span
                  ref={activeCountRef}
                  className="text-[36px] font-bold leading-none tracking-[-0.035em] tabular-nums text-[#1F1F1F] sm:text-[40px] dark:text-[#F6F7ED]"
                >
                  {stats.active.length}
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-1 dark:text-neutral-400"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Tugas Aktif
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                Sedang dikerjakan tim
              </p>
            </button>

            <button
              type="button"
              onClick={() =>
                onNavigate('tugas', {
                  scope: isLead ? 'all' : 'mine',
                  filterDue: 'overdue',
                  filterStatus: 'all',
                })
              }
              title={
                stats.overdue.length > 0
                  ? 'Titik merah menandakan ada tugas melewati tenggat — klik untuk memfilter daftar tugas terlambat'
                  : 'Buka daftar tugas dengan filter lewat tenggat'
              }
              aria-label={`Lewat Tenggat: ${stats.overdue.length} tugas. Klik untuk membuka daftar tugas terlambat.`}
              className="group flex flex-col justify-between border-l border-neutral-200/80 py-1 pl-4 text-left transition-colors dark:border-neutral-800 cursor-pointer"
            >
              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-2 text-[36px] font-bold leading-none tracking-[-0.035em] tabular-nums text-[#1F1F1F] sm:text-[40px] dark:text-[#F6F7ED]">
                  <span ref={overdueCountRef}>{stats.overdue.length}</span>
                  {stats.overdue.length > 0 && (
                    <span
                      title="Ada tugas aktif yang melewati tenggat"
                      className="h-2 w-2 rounded-full bg-[#BE123C] animate-pulse-dot"
                      aria-hidden="true"
                    />
                  )}
                </span>
                <ArrowRight
                  className="h-4 w-4 shrink-0 text-neutral-600 transition-transform group-hover:translate-x-1 dark:text-neutral-400"
                  aria-hidden="true"
                />
              </div>
              <p className="mt-2.5 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                Lewat Tenggat
              </p>
              <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                {stats.blocked.length > 0
                  ? `${stats.blocked.length} terhambat · cek prioritas`
                  : 'Perlu segera ditangani'}
              </p>
            </button>
          </div>
        </div>
      </div>

      {/* Sub-Pita Ritme Aktivitas 7 Hari (Ringkas untuk Lead; disembunyikan di blok tim Member agar ringkas) */}
      {isLead && (
        <div className="mt-4 border-t border-neutral-200/80 pt-3.5 dark:border-neutral-800">
          <div className="grid grid-cols-1 items-center gap-3 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
                Ritme Mingguan
              </p>
              <h2 className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <Activity className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" aria-hidden="true" />
                <span>Denyut Aktivitas 7 Hari</span>
              </h2>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                Arahkan kursor atau ketuk grafik untuk melihat aktivitas harian tim.
              </p>
            </div>
            <div className="lg:col-span-8">
              <ActivitySparkline activities={activities} tasks={tasks} />
            </div>
          </div>
        </div>
      )}
    </div>
  );

  const personalTasksBlock = !isLead ? (
    <div
      aria-label={`Fokus kerja pribadi ${activeUser?.name || ''}`}
      className="grid grid-cols-1 gap-6 lg:grid-cols-12"
    >
      {/* Kiri: Progres Pribadi Ringkas Tanpa Ruang Kosong Berlebih */}
      <div className="flex flex-col justify-center gap-3 border-b border-neutral-200/80 pb-4 lg:col-span-4 lg:border-r lg:border-b-0 lg:pr-6 lg:pb-0 dark:border-neutral-800">
        <div className="flex items-center justify-between gap-3">
          <div>
            <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
              Fokus Anggota
            </p>
            <h2 className="mt-0.5 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              Progres {firstName}
            </h2>
          </div>
          {myTasksStats.overdue.length > 0 && (
            <button
              type="button"
              onClick={() =>
                onNavigate('tugas', { scope: 'mine', filterDue: 'overdue', filterStatus: 'all' })
              }
              className="inline-flex items-center gap-1.5 rounded-full bg-[#FFF1F2] px-2.5 py-1 font-mono text-[11px] font-semibold tabular-nums text-[#BE123C] transition hover:bg-rose-100 dark:bg-rose-950/60 dark:text-rose-300 cursor-pointer"
            >
              <span className="h-1.5 w-1.5 rounded-full bg-[#BE123C]" aria-hidden="true" />
              <span>{myTasksStats.overdue.length} lewat tenggat</span>
            </button>
          )}
        </div>

        <TickGauge
          percent={myTasksStats.percent}
          label="Tugas selesai"
          sublabel={`${myTasksStats.doneCount} dari ${myTasksStats.total} tugas`}
        />

        <div className="grid grid-cols-3 gap-2 border-t border-neutral-200/80 pt-3 text-center dark:border-neutral-800">
          <div>
            <p
              ref={myActiveCountRef}
              className="text-xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]"
            >
              {myActiveTasks.length}
            </p>
            <p className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
              Aktif
            </p>
          </div>
          <div>
            <p
              ref={myOverdueCountRef}
              className={`text-xl font-bold tabular-nums ${
                myTasksStats.overdue.length > 0
                  ? 'text-[#BE123C] dark:text-rose-400'
                  : 'text-[#1F1F1F] dark:text-[#F6F7ED]'
              }`}
            >
              {myTasksStats.overdue.length}
            </p>
            <p className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
              Terlambat
            </p>
          </div>
          <div>
            <p
              ref={myDoneCountRef}
              className="text-xl font-bold tabular-nums text-[#15803D] dark:text-emerald-400"
            >
              {myTasksStats.doneCount}
            </p>
            <p className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
              Selesai
            </p>
          </div>
        </div>
      </div>

      {/* Kanan: Antrean Tugas Pribadi dengan Aksi Cepat */}
      <div className="lg:col-span-8">
        <div className="mb-3 flex items-center justify-between gap-2">
          <h2 className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
            Antrean Tugas Anda ({myActiveTasks.length})
          </h2>
          <button
            type="button"
            onClick={() => onNavigate('kalender')}
            className="group inline-flex items-center gap-1 text-xs font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
          >
            <span>Cek kalender</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </div>

        {myActiveTasks.length === 0 ? (
          <EmptyState
            tone="positive"
            title="Belum ada tugas aktif untuk Anda."
            description="Sambil menunggu penugasan, Anda dapat melihat perkembangan proyek tim."
            action={
              <Button size="sm" variant="secondary" onClick={() => onNavigate('proyek')}>
                Lihat Proyek Tim
              </Button>
            }
          />
        ) : (
          <div className="space-y-2.5">
            {myActiveTasks.map((task) => {
              const overdue = isOverdue(task.dueDate, task.status);
              const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
              const subDone = subs.filter((s) => s.done).length;
              const attCount = Array.isArray(task.attachments) ? task.attachments.length : 0;
              const unmetDeps = getUnmetDependencies(task, tasks);
              const primaryAction = getTaskPrimaryAction(task, tasks, true);

              const handlePrimaryAction = () => {
                if (primaryAction.targetStatus) {
                  requestTaskStatusChange(task.id, primaryAction.targetStatus);
                } else {
                  openTaskDetail(task.id, { focusSection: primaryAction.focusSection });
                }
              };

              return (
                <div
                  key={task.id}
                  className="flex flex-col gap-2.5 rounded-xl border border-neutral-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-[#191918]"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <button
                        type="button"
                        onClick={() => openTaskDetail(task.id)}
                        className="min-w-0 [overflow-wrap:anywhere] text-left text-sm font-semibold text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                      >
                        {task.title}
                      </button>
                      <StatusBadge status={task.status} />
                      {task.blocked && <BlockedBadge reason={task.blockerReason} />}
                      {unmetDeps.waiting && (
                        <WaitingPrerequisiteBadge
                          count={unmetDeps.blockingTaskIds.length}
                        />
                      )}
                      {overdue && <OverdueBadge />}
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-neutral-600 dark:text-neutral-400">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <ProjectDot projectId={task.projectId} />
                        <span className="[overflow-wrap:anywhere]">{getProjectName(task.projectId)}</span>
                      </span>
                      <span
                        className={`font-mono text-[10.5px] ${
                          overdue ? 'font-semibold text-[#BE123C] dark:text-rose-400' : ''
                        }`}
                      >
                        · Tenggat {formatDateID(task.dueDate)}
                      </span>
                      {subs.length > 0 && (
                        <span className="inline-flex items-center gap-1">
                          · <ListChecks className="h-3 w-3" aria-hidden="true" />
                          {subDone}/{subs.length}
                        </span>
                      )}
                      {attCount > 0 && (
                        <span className="inline-flex items-center gap-1">
                          · <Paperclip className="h-3 w-3" aria-hidden="true" />
                          {attCount}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => openTaskDetail(task.id)}
                    >
                      Detail &amp; Lampiran
                    </Button>
                    <Button
                      size="sm"
                      variant={primaryAction.targetStatus ? 'primary' : 'secondary'}
                      title={primaryAction.reason || undefined}
                      onClick={handlePrimaryAction}
                    >
                      {primaryAction.kind === 'start' ? (
                        <>
                          <Play className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{primaryAction.label}</span>
                        </>
                      ) : primaryAction.kind === 'complete' ? (
                        <>
                          <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{primaryAction.label}</span>
                        </>
                      ) : (
                        <>
                          <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>{primaryAction.label}</span>
                        </>
                      )}
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  ) : (
    <div>
      <div>
        <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
          <ListTodo className="h-4 w-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
          <span className="tabular-nums">
            Tugas {firstName} ({myActiveTasks.length})
          </span>
        </h3>
        <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
          Daftar tugas aktif milik Anda sebagai Lead ruang kerja.
        </p>
      </div>

      <div className="mt-4">
        {myActiveTasks.length === 0 ? (
          <EmptyState
            tone="positive"
            title="Tidak ada tugas aktif"
            description={`Seluruh tugas milik ${activeUser?.name || 'pengguna ini'} sudah selesai.`}
          />
        ) : (
          <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
            {myActiveTasks.map((task) => {
              const overdue = isOverdue(task.dueDate, task.status);
              return (
                <button
                  key={task.id}
                  type="button"
                  onClick={() => openTaskDetail(task.id)}
                  className="flex w-full flex-col gap-1.5 px-2 py-3 text-left transition-colors first:pt-1.5 last:pb-1.5 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422] cursor-pointer"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="min-w-0 [overflow-wrap:anywhere] text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {task.title}
                    </span>
                    <div className="flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={task.status} />
                      {task.blocked && <BlockedBadge reason={task.blockerReason} />}
                      {overdue && <OverdueBadge />}
                    </div>
                  </div>
                  <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400">
                    <span className="inline-flex min-w-0 items-center gap-1.5">
                      <ProjectDot projectId={task.projectId} />
                      <span className="[overflow-wrap:anywhere]">{getProjectName(task.projectId)}</span>
                    </span>
                    <span
                      className={`rounded-md px-1.5 py-0.5 font-mono text-[10.5px] tabular-nums ${
                        overdue
                          ? 'bg-[#FFF1F2] font-medium text-[#BE123C] dark:bg-rose-950/50 dark:text-rose-300'
                          : 'bg-[#F4F4F4] text-neutral-600 dark:bg-[#242422] dark:text-neutral-300'
                      }`}
                    >
                      {formatDateID(task.dueDate)}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );

  return (
    <div className="space-y-4 sm:space-y-6">
      {/* Banner Onboarding Singkat Pengguna Pertama (Dapat Ditutup) */}
      {!onboardingDismissed && (
        <section
          aria-label="Informasi mode demo lokal"
          className="flex flex-col gap-2.5 rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] px-3.5 py-2.5 text-xs text-neutral-700 sm:flex-row sm:items-center sm:justify-between sm:gap-3 sm:px-4 sm:py-3.5 dark:border-neutral-800 dark:bg-[#22221E] dark:text-neutral-200"
        >
          <div className="flex min-w-0 items-start gap-2">
            <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#1F1F1F] dark:text-[#F6F7ED]" aria-hidden="true" />
            <p className="leading-snug sm:leading-relaxed">
              <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Mode Demo Lokal:
              </strong>{' '}
              Masuk sebagai{' '}
              <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                {activeUser?.name || 'Pengguna'} ({isLead ? 'Lead' : 'Anggota'})
              </strong>
              . Data tersimpan lokal di browser ini
              <span className="hidden sm:inline">
                {' '}
                (tanpa sinkronisasi antarperangkat), dan Anda dapat mencoba peran Lead maupun Anggota lewat pengalih akun
              </span>
              .
            </p>
          </div>
          <div className="flex shrink-0 items-center gap-2">
            <Button size="sm" variant="secondary" onClick={handleOpenUserSwitcher} className="flex-1 sm:flex-none">
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Pilih Akun</span>
            </Button>
            <Button size="sm" onClick={handleDismissOnboarding} className="flex-1 sm:flex-none">
              Mengerti
            </Button>
          </div>
        </section>
      )}

      {/* Header Ringkas + 1 Primary CTA Kontekstual */}
      <div className="flex flex-col gap-2.5 sm:flex-row sm:items-end sm:justify-between sm:gap-3">
        <div className="min-w-0">
          <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
            {isLead ? 'Ikhtisar Ruang Kerja' : 'Fokus Harian'}
          </p>
          <div className="mt-0.5 flex flex-wrap items-center gap-2 sm:mt-1 sm:gap-2.5">
            <h1 className="text-xl font-semibold tracking-tight text-[#1F1F1F] sm:text-[26px] dark:text-[#F6F7ED]">
              {isLead ? (
                <>
                  Ringkasan{' '}
                  <span className="font-editorial-serif text-[1.08em] font-normal">Kerja Tim</span>
                </>
              ) : (
                <>
                  Fokus{' '}
                  <span className="font-editorial-serif text-[1.08em] font-normal">Pekerjaan Saya</span>
                </>
              )}
            </h1>
            <RoleBadge role={activeUser?.role} />
          </div>
          <p className="mt-0.5 hidden text-sm text-neutral-600 sm:block dark:text-neutral-400">
            {isLead
              ? 'Pantau distribusi pekerjaan tim, progres proyek, dan tugas yang membutuhkan perhatian.'
              : `Halo ${firstName}, tugas terlambat dan tenggat terdekat diprioritaskan di bagian paling atas.`}
          </p>
        </div>

        <Button onClick={primaryCta.onClick} className="w-full shrink-0 sm:w-auto">
          <PrimaryCtaIcon className="h-4 w-4" aria-hidden="true" />
          <span>{primaryCta.label}</span>
        </Button>
      </div>

      {/* Kartu Utama Gabungan Adaptif: Lead (Tim atas, Pribadi bawah) | Member (Pribadi atas, Tim bawah) */}
      <section
        aria-label="Ringkasan progres, tugas tim, dan tugas sendiri"
        className="rounded-2xl border border-neutral-200/90 bg-white p-4 sm:p-6 dark:border-neutral-800 dark:bg-[#191918]"
      >
        {isLead ? teamAnalyticsBlock : personalTasksBlock}
        <div className="mt-4 border-t border-neutral-200/80 pt-4 sm:mt-5 sm:pt-5 dark:border-neutral-800">
          {isLead ? personalTasksBlock : teamAnalyticsBlock}
        </div>
      </section>

      {/* Pita Hambatan Aktif (jika ada) */}
      {stats.blocked.length > 0 && (
        <Card className="border-amber-300/80 bg-amber-50/40 p-4 sm:p-5 dark:border-amber-800/70 dark:bg-amber-950/20">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-sm font-semibold text-amber-900 dark:text-amber-200">
              <AlertTriangle className="h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <span className="tabular-nums">Tugas Terhambat ({stats.blocked.length})</span>
            </h3>
            <span className="text-[11px] text-amber-800/90 dark:text-amber-300/90">
              {isLead
                ? 'Tinjau hambatan dan alihkan tugas jika diperlukan.'
                : 'Tinjau hambatan dan sampaikan perkembangan kepada Lead.'}
            </span>
          </div>
          <div className="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-2">
            {stats.blocked.map((task) => (
              <button
                key={task.id}
                type="button"
                onClick={() => openTaskDetail(task.id)}
                className="flex flex-col gap-1 rounded-xl border border-amber-200/90 bg-white/90 p-3 text-left transition hover:border-amber-400 dark:border-amber-900/60 dark:bg-[#191918] cursor-pointer"
              >
                <div className="flex flex-wrap items-center justify-between gap-1.5">
                  <span className="min-w-0 [overflow-wrap:anywhere] text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {task.title}
                  </span>
                  <BlockedBadge reason={task.blockerReason} />
                </div>
                <p className="line-clamp-1 [overflow-wrap:anywhere] text-[11px] text-amber-900 dark:text-amber-200">
                  Kendala: {task.blockerReason || 'Dilaporkan terhambat'}
                </p>
                <p className="[overflow-wrap:anywhere] text-[11px] text-neutral-600 dark:text-neutral-400">
                  {getProjectName(task.projectId)} · {getMemberName(task.assigneeId)}
                </p>
              </button>
            ))}
          </div>
        </Card>
      )}

      {/* Baris 2: Tugas Lewat Tenggat (+ Ringkasan Proyek untuk Member) */}
      <div className={`grid grid-cols-1 items-start gap-5 ${!isLead ? 'lg:grid-cols-2' : ''}`}>
        {/* Kiri: Prioritas Mendesak (Tugas Lewat Tenggat) */}
        <Card id="ringkasan-overdue" className="scroll-mt-20 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
            <h3 className="flex min-w-0 items-center gap-1.5 text-sm font-semibold text-[#1F1F1F] xl:text-base dark:text-[#F6F7ED]">
              <CalendarClock className="h-4 w-4 shrink-0 text-[#BE123C] dark:text-rose-400" aria-hidden="true" />
              <span className="truncate tabular-nums">Prioritas Mendesak ({stats.overdue.length})</span>
            </h3>

            <button
              type="button"
              onClick={() => onNavigate('kalender')}
              className="group inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg px-1 text-[11px] font-medium text-[#1F1F1F] hover:underline xl:text-xs dark:text-[#F6F7ED] cursor-pointer"
            >
              <span>Lihat kalender</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
          </div>
          <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
            Tugas lewat tenggat — klik judul untuk membuka detail atau memperbarui jadwalnya.
          </p>

          <div className="mt-4">
            {stats.overdue.length === 0 ? (
              <EmptyState
                tone="positive"
                title="Semua tenggat aman!"
                description="Tidak ada tugas aktif yang melewati batas waktu. Ritme kerja tim terjaga rapi."
              />
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {stats.overdue.map((task) => (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => openTaskDetail(task.id)}
                    className="flex w-full flex-col gap-1.5 px-2 py-3 text-left transition-colors first:pt-1.5 last:pb-1.5 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422] cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="flex min-w-0 items-center gap-2 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[#BE123C] animate-pulse-dot"
                          aria-hidden="true"
                        />
                        <span className="[overflow-wrap:anywhere]">{task.title}</span>
                      </span>
                      <OverdueBadge />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400">
                      <span className="inline-flex min-w-0 items-center gap-1.5">
                        <ProjectDot projectId={task.projectId} />
                        <span className="[overflow-wrap:anywhere]">
                          {getProjectName(task.projectId)} ·{' '}
                          <strong className="font-medium text-neutral-800 dark:text-neutral-200">
                            {getMemberName(task.assigneeId)}
                          </strong>
                        </span>
                      </span>
                      <span className="rounded-md bg-[#FFF1F2] px-1.5 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[#BE123C] dark:bg-rose-950/50 dark:text-rose-300">
                        {formatDateID(task.dueDate)}
                      </span>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        </Card>

        {/* Kanan: Ringkasan Proyek (Khusus Member) */}
        {!isLead && (
          <Card className="p-5">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <ListTodo className="h-4 w-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                <span className="tabular-nums">
                  Progres Proyek Tim ({projects.length})
                </span>
              </h3>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                Ringkasan ketercapaian proyek yang sedang berjalan di tim.
              </p>
            </div>

            <div className="mt-4">
              {projects.length === 0 ? (
                <EmptyState title="Belum ada proyek" description="Lead belum menambahkan proyek." />
              ) : (
                <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                  {projects.map((proj) => {
                    const prog = getProjectProgress(proj.id, tasks);
                    return (
                      <button
                        key={proj.id}
                        type="button"
                        onClick={() => onNavigate('proyek')}
                        className="flex w-full items-center justify-between gap-3 px-2 py-3 text-left transition-colors first:pt-1.5 last:pb-1.5 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422] cursor-pointer"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <ProjectDot projectId={proj.id} />
                            <span className="truncate text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                              {proj.name}
                            </span>
                            <ProjectStatusBadge isCompleted={prog.isCompleted} />
                          </div>
                          <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                            {proj.categoryTag} · Tenggat{' '}
                            <span className="font-mono tabular-nums">
                              {formatDateID(proj.deadline)}
                            </span>
                          </p>
                        </div>
                        <span className="shrink-0 rounded-full bg-[#F6F7ED] px-2.5 py-0.5 font-mono text-xs font-semibold tabular-nums text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                          {prog.done}/{prog.total} ({prog.percent}%)
                        </span>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          </Card>
        )}
      </div>

      {/* Baris 3: 5 Aktivitas Terbaru */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
            Aktivitas Terbaru
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('aktivitas', { tab: 'linimasa' })}
            className="group inline-flex items-center gap-1 text-xs font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
          >
            <span>Lihat semua</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
          </button>
        </div>

        {activities.length === 0 ? (
          <p className="mt-3 text-xs text-neutral-600 dark:text-neutral-400">
            Belum ada aktivitas tercatat.
          </p>
        ) : (
          <ol className="relative mt-4 space-y-4 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-neutral-200 dark:before:bg-neutral-800">
            {activities.slice(0, 5).map((act, idx) => {
              const isLatest = idx === 0;
              return (
                <li
                  key={act.id}
                  className="relative flex flex-col gap-1 pl-6 sm:flex-row sm:items-baseline sm:justify-between sm:gap-4"
                >
                  <span
                    aria-hidden="true"
                    className={
                      isLatest
                        ? 'absolute top-1 left-0 h-[11px] w-[11px] rounded-full bg-[#1F1F1F] ring-[3px] ring-[#1F1F1F]/15 dark:bg-[#F6F7ED] dark:ring-[#F6F7ED]/20'
                        : 'absolute top-1.5 left-[1px] h-[9px] w-[9px] rounded-full border border-neutral-400 bg-white dark:border-neutral-600 dark:bg-[#191918]'
                    }
                  />
                  <div className="flex min-w-0 items-center gap-2">
                    {act.projectId && <ProjectDot projectId={act.projectId} />}
                    <p className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-200">
                      {act.message}
                    </p>
                  </div>
                  <p className="shrink-0 font-mono text-[10.5px] tabular-nums text-neutral-500 dark:text-neutral-400">
                    {formatDateTimeID(act.timestamp)}
                  </p>
                </li>
              );
            })}
          </ol>
        )}
      </Card>
    </div>
  );
}
