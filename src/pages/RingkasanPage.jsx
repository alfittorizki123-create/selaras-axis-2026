import { useMemo } from 'react';
import {
  Activity,
  ArrowRight,
  CalendarClock,
  ListTodo,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../utils/format.js';
import { getMemberTaskStats } from '../utils/summary.js';
import { useCountUpRef } from '../hooks/useCountUpRef.js';
import {
  Button,
  Card,
  EmptyState,
  OverdueBadge,
  ProjectDot,
} from '../components/ui/Primitives.jsx';
import {
  ActiveTaskBarChart,
  ActivitySparkline,
  TickGauge,
} from '../components/ui/EditorialCharts.jsx';

export function RingkasanPage({ onNavigate }) {
  const {
    projects,
    members,
    tasks,
    activities,
    activeUser,
    openTaskDetail,
  } = useWorkspace();

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const active = tasks.filter((t) => t.status === 'active');
    const overdue = active.filter((t) => isOverdue(t.dueDate, t.status));
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    return { total, done, active, overdue, percent };
  }, [tasks]);

  const myActiveTasks = useMemo(
    () => tasks.filter((t) => t.assigneeId === activeUser?.id && t.status === 'active'),
    [tasks, activeUser]
  );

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

  const getProjectName = (id) => projects.find((p) => p.id === id)?.name || 'Proyek';
  const getMemberName = (id) => members.find((m) => m.id === id)?.name || 'Anggota';

  return (
    <div className="space-y-6">
      {/* Header Ringkas + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div className="min-w-0">
          <p className="editorial-eyebrow text-neutral-500 dark:text-neutral-400">
            Ikhtisar Ruang Kerja
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-[26px] dark:text-[#F6F7ED]">
            Ringkasan{' '}
            <span className="font-editorial-serif text-[1.08em] font-normal">Kerja Tim</span>
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            <span className="font-mono tabular-nums">{stats.active.length}</span> tugas aktif di{' '}
            <span className="font-mono tabular-nums">{projects.length}</span> proyek
            {stats.overdue.length > 0
              ? ` · ${stats.overdue.length} tugas lewat tenggat.`
              : ' · seluruh tenggat aman.'}
          </p>
        </div>

        <Button onClick={() => onNavigate('tugas')} className="shrink-0">
          <ListTodo className="h-4 w-4" aria-hidden="true" />
          <span>Buka Semua Tugas</span>
        </Button>
      </div>

      {/* Pita Analitik Editorial (#F6F7ED): 3 Zona */}
      <section
        aria-label="Ringkasan progres dan tugas tim"
        className="rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#22221E]"
      >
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
                {projects.length} proyek aktif
              </button>
              <span>Total {stats.total} tugas</span>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <button
                type="button"
                onClick={() => onNavigate('tugas')}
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
                  document
                    .getElementById('ringkasan-overdue')
                    ?.scrollIntoView({ behavior: 'smooth', block: 'start' })
                }
                className="group flex flex-col justify-between border-l border-neutral-200/80 py-1 pl-4 text-left transition-colors dark:border-neutral-800 cursor-pointer"
              >
                <div className="flex items-center justify-between gap-2">
                  <span className="flex items-center gap-2 text-[36px] font-bold leading-none tracking-[-0.035em] tabular-nums text-[#1F1F1F] sm:text-[40px] dark:text-[#F6F7ED]">
                    <span ref={overdueCountRef}>{stats.overdue.length}</span>
                    {stats.overdue.length > 0 && (
                      <span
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
                  Perlu segera ditangani
                </p>
              </button>
            </div>
          </div>
        </div>

        {/* Sub-Pita Ritme Aktivitas 7 Hari */}
        <div className="mt-5 border-t border-neutral-200/80 pt-4 dark:border-neutral-800">
          <div className="grid grid-cols-1 items-center gap-4 lg:grid-cols-12">
            <div className="lg:col-span-4">
              <p className="editorial-eyebrow text-neutral-500 dark:text-neutral-400">
                Ritme Mingguan
              </p>
              <h2 className="mt-0.5 flex items-center gap-1.5 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <Activity className="h-3.5 w-3.5 text-neutral-600 dark:text-neutral-400" aria-hidden="true" />
                <span>Denyut Aktivitas 7 Hari</span>
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                Geser kursor di sepanjang kurva untuk memeriksa kepadatan aksi tim harian.
              </p>
            </div>
            <div className="lg:col-span-8">
              <ActivitySparkline activities={activities} tasks={tasks} />
            </div>
          </div>
        </div>
      </section>

      {/* Baris 2: Tugas Lewat Tenggat + Tugas Saya */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* Kiri: Prioritas Mendesak (Tugas Lewat Tenggat) */}
        <Card id="ringkasan-overdue" className="scroll-mt-20 p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <CalendarClock className="h-4 w-4 text-[#BE123C] dark:text-rose-400" aria-hidden="true" />
                <span className="tabular-nums">Prioritas Mendesak ({stats.overdue.length})</span>
              </h3>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                Tugas lewat tenggat — klik judul untuk membuka detail atau memperbarui jadwalnya.
              </p>
            </div>

            <button
              type="button"
              onClick={() => onNavigate('kalender')}
              className="group inline-flex shrink-0 items-center gap-1 text-xs font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
            >
              <span>Lihat kalender</span>
              <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
            </button>
          </div>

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
                      <span className="flex items-center gap-2 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                        <span
                          className="h-2 w-2 shrink-0 rounded-full bg-[#BE123C] animate-pulse-dot"
                          aria-hidden="true"
                        />
                        <span>{task.title}</span>
                      </span>
                      <OverdueBadge />
                    </div>
                    <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400">
                      <span className="inline-flex items-center gap-1.5">
                        <ProjectDot projectId={task.projectId} />
                        <span>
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

        {/* Kanan: Tugas Aktif Pengguna Terpilih */}
        <Card className="p-5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              <ListTodo className="h-4 w-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
              <span className="tabular-nums">
                Tugas {activeUser?.name?.split(' ')[0] || 'Saya'} ({myActiveTasks.length})
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
              Daftar tugas aktif milik pengguna yang sedang terpilih di pojok kanan atas.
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
                        <span className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                          {task.title}
                        </span>
                        {overdue && <OverdueBadge />}
                      </div>
                      <div className="flex flex-wrap items-center justify-between gap-2 text-[11px] text-neutral-600 dark:text-neutral-400">
                        <span className="inline-flex items-center gap-1.5">
                          <ProjectDot projectId={task.projectId} />
                          <span>{getProjectName(task.projectId)}</span>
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
        </Card>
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
