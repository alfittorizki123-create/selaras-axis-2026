import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  Clock,
  Eye,
  FolderKanban,
  ListTodo,
  ShieldAlert,
  Sparkles,
  Users,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../utils/format.js';
import { getMemberLoad, getSmartRebalanceSuggestion } from '../utils/workload.js';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  LoadBadge,
  ProgressBar,
  StatusBadge,
  WeightBadge,
} from '../components/ui/Primitives.jsx';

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

  const getProjectName = (id) =>
    projects.find((p) => p.id === id)?.name || 'Proyek';
  const getMemberName = (id) =>
    members.find((m) => m.id === id)?.name || 'Anggota';

  return (
    <div className="space-y-6">
      {/* Banner Sambutan + 1 Primary CTA sesuai prinsip UX Anti-Ribet */}
      <Card className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <p className="text-xs font-semibold uppercase tracking-wide text-teal-700 dark:text-teal-400">
            {isLead ? 'Sudut Pandang Team Lead' : `Sudut Pandang Anggota • ${activeUser?.title}`}
          </p>
          <h2 className="mt-1 text-xl font-bold text-slate-900 dark:text-slate-100">
            Halo, {activeUser?.name}
          </h2>
          <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
            {isLead
              ? rebalanceSuggestion
                ? `${rebalanceSuggestion.fromMember.name} sedang Overload (${rebalanceSuggestion.beforeFrom.percent}%) dan ada ${stats.inReview.length} tugas menunggu review Anda.`
                : `Beban tim seimbang. Terdapat ${stats.inReview.length} tugas menunggu review dan ${radarTasks.length} item di Radar Kendala.`
              : `Anda memiliki ${myTasks.length} tugas aktif yang perlu dikerjakan. Klik tugas di bawah untuk memperbarui progres.`}
          </p>
        </div>

        <div className="shrink-0">
          {isLead && rebalanceSuggestion ? (
            <Button onClick={() => onNavigate('beban-kerja')}>
              <Sparkles className="h-4 w-4" />
              <span>Seimbangkan Beban Tim</span>
            </Button>
          ) : (
            <Button onClick={() => onNavigate('proyek')}>
              <FolderKanban className="h-4 w-4" />
              <span>Buka Proyek &amp; Tugas</span>
            </Button>
          )}
        </div>
      </Card>

      {/* 4 Kartu KPI */}
      <section aria-label="Ringkasan indikator utama" className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Proyek Aktif
            </span>
            <FolderKanban className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {projects.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Lintas bidang kerja
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Progres Selesai
            </span>
            <CheckCircle2 className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {stats.percent}%
          </p>
          <div className="mt-2">
            <ProgressBar percent={stats.percent} tone="safe" label="Progres selesai keseluruhan" />
          </div>
          <p className="mt-1.5 text-[11px] text-slate-500 dark:text-slate-400">
            {stats.done} dari {stats.total} tugas selesai
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Perlu Review
            </span>
            <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {stats.inReview.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            Menunggu keputusan Lead
          </p>
        </Card>

        <Card className="p-4">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
              Radar Kendala
            </span>
            <ShieldAlert className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
          </div>
          <p className="mt-2 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {radarTasks.length}
          </p>
          <p className="mt-1 text-xs text-slate-500 dark:text-slate-400">
            {stats.blocked.length} Blocker • {stats.overdue.length} Lewat tenggat
          </p>
        </Card>
      </section>

      {/* Baris 2: Radar Blocker/Tenggat + Antrean Review (Lead) / Tugas Saya (Anggota) */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        {/* Kiri: Radar Blocker & Lewat Tenggat */}
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
                <AlertTriangle className="h-4 w-4 text-rose-600 dark:text-rose-400" aria-hidden="true" />
                <span>Radar Blocker &amp; Lewat Tenggat</span>
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                Klik tugas untuk langsung melihat alasan kendala &amp; menindaklanjuti.
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
            {radarTasks.length === 0 ? (
              <EmptyState
                title="Semua jalur kerja lancar!"
                description="Tidak ada tugas yang terhambat (Blocker) maupun melewati tenggat waktu."
              />
            ) : (
              radarTasks.map((task) => {
                const overdue = isOverdue(task.dueDate, task.status);
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => openTaskDetail(task.id)}
                    className="flex w-full flex-col gap-2 rounded-xl border border-rose-200/80 bg-rose-50/40 p-3.5 text-left transition hover:border-rose-300 hover:bg-rose-50/80 dark:border-rose-900/70 dark:bg-rose-950/25 dark:hover:bg-rose-950/45 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {task.title}
                      </span>
                      <div className="flex flex-wrap gap-1.5">
                        {task.isBlocked && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[11px] font-bold text-rose-700 dark:bg-rose-900/70 dark:text-rose-200">
                            <ShieldAlert className="h-3 w-3" /> Blocker
                          </span>
                        )}
                        {overdue && (
                          <span className="inline-flex items-center gap-1 rounded-full bg-amber-100 px-2 py-0.5 text-[11px] font-bold text-amber-800 dark:bg-amber-900/70 dark:text-amber-200">
                            <CalendarClock className="h-3 w-3" /> Lewat Tenggat
                          </span>
                        )}
                      </div>
                    </div>

                    {task.isBlocked && task.blockerReason && (
                      <p className="text-xs text-rose-800 dark:text-rose-200">
                        Kendala: {task.blockerReason}
                      </p>
                    )}

                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-600 dark:text-slate-400">
                      <span>
                        {getProjectName(task.projectId)} • <strong>{getMemberName(task.assigneeId)}</strong>
                      </span>
                      <span>Tenggat: {formatDateID(task.dueDate)}</span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>

        {/* Kanan: Antrean Perlu Review (Lead) atau Tugas Saya (Anggota) */}
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
                {isLead ? (
                  <>
                    <Eye className="h-4 w-4 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                    <span>Antrean Perlu Review ({stats.inReview.length})</span>
                  </>
                ) : (
                  <>
                    <ListTodo className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
                    <span>Tugas Saya ({myTasks.length})</span>
                  </>
                )}
              </h3>
              <p className="mt-0.5 text-xs text-slate-500 dark:text-slate-400">
                {isLead
                  ? 'Klik tugas untuk memeriksa subtask lalu Setujui atau Minta Revisi.'
                  : 'Tugas aktif milik Anda. Klik untuk centang subtask atau ajukan review.'}
              </p>
            </div>
          </div>

          <div className="mt-4 space-y-2.5">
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
              (isLead ? stats.inReview : myTasks).map((task) => {
                const doneSub = task.subtasks.filter((s) => s.done).length;
                return (
                  <button
                    key={task.id}
                    type="button"
                    onClick={() => openTaskDetail(task.id)}
                    className="flex w-full flex-col gap-2 rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 text-left transition hover:border-teal-300 hover:bg-teal-50/40 dark:border-slate-700 dark:bg-slate-900/40 dark:hover:border-teal-700 cursor-pointer"
                  >
                    <div className="flex flex-wrap items-start justify-between gap-2">
                      <span className="text-sm font-bold text-slate-900 dark:text-slate-100">
                        {task.title}
                      </span>
                      <StatusBadge status={task.status} />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-500 dark:text-slate-400">
                      <span className="flex flex-wrap items-center gap-2">
                        <WeightBadge weight={task.weight} />
                        <span>Subtask {doneSub}/{task.subtasks.length}</span>
                      </span>
                      <span>
                        {isLead ? getMemberName(task.assigneeId) : formatDateID(task.dueDate)}
                      </span>
                    </div>
                  </button>
                );
              })
            )}
          </div>
        </Card>
      </div>

      {/* Baris 3: Ringkasan Beban Tim Mini + 5 Aktivitas Terbaru */}
      <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Users className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>Kesehatan Beban Kerja Tim</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('beban-kerja')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
            >
              <span>Kelola</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="mt-4 space-y-3">
            {memberLoads.map(({ member, load }) => (
              <div key={member.id} className="space-y-1.5">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex min-w-0 items-center gap-2">
                    <Avatar name={member.name} role={member.role} size="sm" />
                    <div className="min-w-0">
                      <p className="truncate text-xs font-bold text-slate-900 dark:text-slate-100">
                        {member.name}
                      </p>
                      <p className="text-[11px] text-slate-500 dark:text-slate-400">
                        {load.points}/{load.capacity} poin • {load.activeTasks.length} tugas aktif
                      </p>
                    </div>
                  </div>
                  <LoadBadge level={load.level} label={load.label} percent={load.percent} />
                </div>
                <ProgressBar
                  percent={load.percent}
                  tone={load.level}
                  label={`Beban kerja ${member.name}`}
                />
              </div>
            ))}
          </div>
        </Card>

        <Card className="p-5">
          <div className="flex items-center justify-between gap-2">
            <h3 className="flex items-center gap-2 text-base font-bold text-slate-900 dark:text-slate-100">
              <Clock className="h-4 w-4 text-teal-600 dark:text-teal-400" aria-hidden="true" />
              <span>Aktivitas Terbaru</span>
            </h3>
            <button
              type="button"
              onClick={() => onNavigate('aktivitas')}
              className="inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:underline dark:text-teal-400 cursor-pointer"
            >
              <span>Lihat Laporan</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <ul className="mt-4 space-y-3">
            {activities.slice(0, 5).map((act) => (
              <li
                key={act.id}
                className="flex items-start gap-2.5 border-b border-slate-100 pb-3 last:border-0 last:pb-0 dark:border-slate-700/70"
              >
                <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-teal-600 dark:bg-teal-400" />
                <div className="min-w-0 flex-1">
                  <p className="text-xs leading-relaxed text-slate-700 dark:text-slate-200">
                    {act.message}
                  </p>
                  <p className="mt-0.5 text-[11px] text-slate-400 dark:text-slate-500">
                    {formatDateTimeID(act.timestamp)}
                  </p>
                </div>
              </li>
            ))}
          </ul>
        </Card>
      </div>
    </div>
  );
}