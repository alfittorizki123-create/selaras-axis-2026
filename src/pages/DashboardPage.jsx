import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CalendarClock,
  Eye,
  FolderKanban,
  ListTodo,
  ShieldAlert,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../utils/format.js';
import { getMemberLoad, getSmartRebalanceSuggestion } from '../utils/workload.js';
import {
  Button,
  Card,
  EmptyState,
  StatusBadge,
  WeightBadge,
} from '../components/ui/Primitives.jsx';
import { TickGauge, WorkloadBarChart } from '../components/ui/EditorialCharts.jsx';

export function DashboardPage({ onNavigate }) {
  const {
    projects,
    members,
    tasks,
    activities,
    activeUser,
    isLead,
    openTaskDetail,
  } = useWorkspace();

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const inReview = tasks.filter((t) => t.status === 'in_review');
    const blocked = tasks.filter((t) => t.isBlocked && t.status !== 'done');
    const overdue = tasks.filter((t) => isOverdue(t.dueDate, t.status));
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    return { total, done, percent, inReview, blocked, overdue };
  }, [tasks]);

  const radarTasks = useMemo(() => {
    const seen = new Set();
    const list = [];
    for (const t of [...stats.blocked, ...stats.overdue]) {
      if (!seen.has(t.id)) {
        seen.add(t.id);
        list.push(t);
      }
    }
    return list;
  }, [stats.blocked, stats.overdue]);

  const myTasks = useMemo(
    () =>
      tasks.filter(
        (t) => t.assigneeId === activeUser?.id && t.status !== 'done'
      ),
    [tasks, activeUser]
  );

  const memberLoads = useMemo(
    () =>
      members.map((member) => ({
        member,
        load: getMemberLoad(member, tasks),
      })),
    [members, tasks]
  );

  const rebalanceSuggestion = useMemo(
    () => getSmartRebalanceSuggestion(members, tasks),
    [members, tasks]
  );

  const chartItems = useMemo(
    () =>
      memberLoads.map(({ member, load }) => ({
        id: member.id,
        name: member.name,
        points: load.points,
        maxPoints: load.capacity,
        status: load.level,
      })),
    [memberLoads]
  );

  const getProjectName = (id) =>
    projects.find((p) => p.id === id)?.name || 'Proyek';
  const getMemberName = (id) =>
    members.find((m) => m.id === id)?.name || 'Anggota';

  return (
    <div className="space-y-6">
      {/* Header Datar Ringkas + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h2 className="text-xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
            {isLead ? 'Ringkasan Tim' : 'Ringkasan Tugas'}
          </h2>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            {isLead
              ? rebalanceSuggestion
                ? `${activeUser?.name} (Team Lead) · ${rebalanceSuggestion.fromMember.name} Overload (${rebalanceSuggestion.beforeFrom.percent}%) dan ${stats.inReview.length} tugas menunggu review.`
                : `${activeUser?.name} (Team Lead) · Beban tim seimbang, ${stats.inReview.length} tugas menunggu review.`
              : `${activeUser?.name} (${activeUser?.title}) · ${myTasks.length} tugas aktif siap dikerjakan.`}
          </p>
        </div>

        <div className="shrink-0">
          {isLead && rebalanceSuggestion ? (
            <Button onClick={() => onNavigate('beban-kerja')}>
              <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
              <span>Seimbangkan Beban Tim</span>
            </Button>
          ) : (
            <Button onClick={() => onNavigate('proyek')}>
              <FolderKanban className="h-4 w-4" aria-hidden="true" />
              <span>Buka Proyek &amp; Tugas</span>
            </Button>
          )}
        </div>
      </div>

      {/* Pita Analitik Editorial (#F6F7ED): 3 Zona */}
      <section
        aria-label="Ringkasan indikator utama"
        className="rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#22221E]"
      >
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          {/* Zona Kiri: Grafik Beban Kerja Tim */}
          <div className="lg:col-span-5">
            <div className="mb-2 flex items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Beban Kerja Tim
              </span>
              <button
                type="button"
                onClick={() => onNavigate('beban-kerja')}
                className="group inline-flex items-center gap-1 text-[11px] font-medium text-neutral-600 hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:text-[#F6F7ED] cursor-pointer"
              >
                <span>Kelola beban</span>
                <ArrowRight className="h-3 w-3 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
              </button>
            </div>
            <WorkloadBarChart items={chartItems} title="Beban Kerja Tim" />
          </div>

          {/* Zona Tengah: TickGauge Progres Selesai */}
          <div className="flex flex-col items-center justify-center border-y border-neutral-200/80 py-5 lg:col-span-3 lg:border-x lg:border-y-0 lg:px-4 lg:py-0 dark:border-neutral-800">
            <TickGauge
              percent={stats.percent}
              label="Progres selesai"
              sublabel={`${stats.done} dari ${stats.total} tugas`}
            />
          </div>

          {/* Zona Kanan: Ringkasan Proyek Aktif + 2 Open KPI Sejajar Horizontal */}
          <div className="flex flex-col justify-between gap-4 lg:col-span-4">
            <div className="flex items-center justify-between border-b border-neutral-200/80 pb-2.5 text-xs text-neutral-500 dark:border-neutral-800 dark:text-neutral-400">
              <span className="font-medium tabular-nums">
                {projects.length} proyek aktif
              </span>
              <span>Lintas bidang kerja</span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => {
                  if (isLead) {
                    document
                      .getElementById('dashboard-review')
                      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
                  } else {
                    onNavigate('proyek');
                  }
                }}
                className="group flex flex-col justify-between rounded-xl py-1 text-left transition-colors cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="text-3xl font-bold leading-none tracking-tight tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {stats.inReview.length}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-1 dark:text-neutral-400"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Perlu Review
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                  Antrean persetujuan
                </p>
              </button>

              <button
                type="button"
                onClick={() =>
                  document
                    .getElementById('dashboard-radar')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="group flex flex-col justify-between border-l border-neutral-200/80 py-1 pl-4 text-left transition-colors dark:border-neutral-800 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-3xl font-bold leading-none tracking-tight tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                    <span>{radarTasks.length}</span>
                    {radarTasks.length > 0 && (
                      <span
                        className="h-2 w-2 rounded-full bg-[#BE123C] animate-pulse-dot"
                        aria-hidden="true"
                      />
                    )}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-1 dark:text-neutral-400"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Radar Kendala
                </p>
                <p className="mt-0.5 text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                  {stats.blocked.length} Blocker · {stats.overdue.length} Telat
                </p>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Baris 2: Radar Blocker/Tenggat + Antrean Review (Lead) / Tugas Saya (Anggota) */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* Kiri: Radar Blocker & Lewat Tenggat */}
        <Card id="dashboard-radar" className="scroll-mt-20 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <AlertTriangle className="h-4 w-4 text-[#BE123C] dark:text-rose-400" aria-hidden="true" />
                <span>Radar Blocker &amp; Lewat Tenggat</span>
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Klik tugas untuk langsung melihat alasan kendala &amp; menindaklanjuti.
              </p>
            </div>
          </div>

          <div className="mt-4">
            {radarTasks.length === 0 ? (
              <EmptyState
                title="Semua jalur kerja lancar!"
                description="Tidak ada tugas yang terhambat (Blocker) maupun melewati tenggat waktu."
              />
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {radarTasks.map((task) => {
                  const overdue = isOverdue(task.dueDate, task.status);
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => openTaskDetail(task.id)}
                      className="flex w-full flex-col gap-1.5 py-3 text-left transition-colors first:pt-1.5 last:pb-1.5 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422] cursor-pointer"
                    >
                      <div className="flex w-full flex-col gap-1.5 px-2">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="flex items-center gap-2 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                            {task.isBlocked && (
                              <span
                                className="h-2 w-2 shrink-0 rounded-full bg-[#BE123C] animate-pulse-dot"
                                aria-hidden="true"
                              />
                            )}
                            <span>{task.title}</span>
                          </span>
                          <div className="flex flex-wrap gap-1.5">
                            {task.isBlocked && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[11px] font-medium text-[#BE123C] dark:bg-rose-950/70 dark:text-rose-200">
                                <ShieldAlert className="h-3 w-3" /> Blocker
                              </span>
                            )}
                            {overdue && (
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#FFFBEB] px-2 py-0.5 text-[11px] font-medium text-[#B45309] dark:bg-amber-950/70 dark:text-amber-200">
                                <CalendarClock className="h-3 w-3" /> Lewat Tenggat
                              </span>
                            )}
                          </div>
                        </div>

                        {task.isBlocked && task.blockerReason && (
                          <p className="text-xs text-[#BE123C] dark:text-rose-300">
                            Kendala: {task.blockerReason}
                          </p>
                        )}

                        <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-500 dark:text-neutral-400">
                          <span>
                            {getProjectName(task.projectId)} · <strong>{getMemberName(task.assigneeId)}</strong>
                          </span>
                          <span className="tabular-nums">Tenggat: {formatDateID(task.dueDate)}</span>
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        </Card>

        {/* Kanan: Antrean Perlu Review (Lead) atau Tugas Saya (Anggota) */}
        <Card id="dashboard-review" className="scroll-mt-20 p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                {isLead ? (
                  <>
                    <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span className="tabular-nums">Antrean Perlu Review ({stats.inReview.length})</span>
                  </>
                ) : (
                  <>
                    <ListTodo className="h-4 w-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                    <span className="tabular-nums">Tugas Saya ({myTasks.length})</span>
                  </>
                )}
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                {isLead
                  ? 'Klik tugas untuk memeriksa subtask lalu Setujui atau Minta Revisi.'
                  : 'Tugas aktif milik Anda. Klik untuk centang subtask atau ajukan review.'}
              </p>
            </div>
          </div>

          <div className="mt-4">
            {(isLead ? stats.inReview : myTasks).length === 0 ? (
              <EmptyState
                title={isLead ? 'Tidak ada antrean review' : 'Semua tugas Anda sudah beres!'}
                description={
                  isLead
                    ? 'Seluruh tugas yang diajukan sudah ditinjau.'
                    : 'Anda tidak memiliki tugas aktif yang tersisa saat ini.'
                }
              />
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {(isLead ? stats.inReview : myTasks).map((task) => {
                  const doneSub = task.subtasks.filter((s) => s.done).length;
                  return (
                    <button
                      key={task.id}
                      type="button"
                      onClick={() => openTaskDetail(task.id)}
                      className="flex w-full flex-col gap-2 rounded-lg px-2 py-3 text-left transition-colors first:pt-1.5 last:pb-1.5 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422] cursor-pointer"
                    >
                      <div className="flex flex-wrap items-start justify-between gap-2">
                        <span className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                          {task.title}
                        </span>
                        {!isLead && <StatusBadge status={task.status} />}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                        <span className="flex flex-wrap items-center gap-2">
                          <WeightBadge weight={task.weight} />
                          <span className="tabular-nums">Subtask {doneSub}/{task.subtasks.length}</span>
                        </span>
                        <span className="font-medium text-neutral-700 tabular-nums dark:text-neutral-300">
                          {isLead ? getMemberName(task.assigneeId) : formatDateID(task.dueDate)}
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

      {/* Baris 3: 5 Aktivitas Terbaru (Penuh & Lega, tanpa duplikasi beban tim) */}
      <Card className="p-5">
        <div className="flex items-center justify-between gap-2">
          <h3 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
            Aktivitas Terbaru
          </h3>
          <button
            type="button"
            onClick={() => onNavigate('aktivitas')}
            className="group inline-flex items-center gap-1 text-xs font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
          >
            <span>Lihat Laporan</span>
            <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" />
          </button>
        </div>

        <ul className="mt-4 divide-y divide-neutral-200/80 dark:divide-neutral-800">
          {activities.slice(0, 5).map((act) => (
            <li
              key={act.id}
              className="flex flex-col gap-1 py-3 first:pt-0 last:pb-0 sm:flex-row sm:items-center sm:justify-between sm:gap-4"
            >
              <div className="flex min-w-0 items-start gap-2.5">
                <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-[#1F1F1F] dark:bg-[#F6F7ED]" />
                <p className="text-xs leading-relaxed text-neutral-700 dark:text-neutral-200">
                  {act.message}
                </p>
              </div>
              <p className="shrink-0 pl-4 text-[11px] tabular-nums text-neutral-400 sm:pl-0 dark:text-neutral-500">
                {formatDateTimeID(act.timestamp)}
              </p>
            </li>
          ))}
        </ul>
      </Card>
    </div>
  );
}