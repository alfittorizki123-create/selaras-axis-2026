import { useMemo } from 'react';
import {
  ArrowRight,
  CalendarClock,
  ListTodo,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../utils/format.js';
import { getMemberTaskStats } from '../utils/summary.js';
import { Button, Card, EmptyState, OverdueBadge } from '../components/ui/Primitives.jsx';
import { ActiveTaskBarChart, TickGauge } from '../components/ui/EditorialCharts.jsx';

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
      members.map((m) => ({
        id: m.id,
        name: m.name,
        count: getMemberTaskStats(m.id, tasks).activeCount,
      })),
    [members, tasks]
  );

  const getProjectName = (id) => projects.find((p) => p.id === id)?.name || 'Proyek';
  const getMemberName = (id) => members.find((m) => m.id === id)?.name || 'Anggota';

  return (
    <div className="space-y-6">
      {/* Header Ringkas + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div className="min-w-0">
          <h1 className="text-xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
            Ringkasan Kerja Tim
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            {stats.active.length} tugas aktif di {projects.length} proyek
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
                  <span className="text-3xl font-bold leading-none tracking-tight tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {stats.active.length}
                  </span>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-neutral-500 transition-transform group-hover:translate-x-1 dark:text-neutral-400"
                    aria-hidden="true"
                  />
                </div>
                <p className="mt-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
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
                  <span className="flex items-center gap-2 text-3xl font-bold leading-none tracking-tight tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                    <span>{stats.overdue.length}</span>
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
                <p className="mt-2 text-xs font-semibold text-neutral-700 dark:text-neutral-300">
                  Lewat Tenggat
                </p>
                <p className="mt-0.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                  Perlu segera ditangani
                </p>
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Baris 2: Tugas Lewat Tenggat + Tugas Saya */}
      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-2">
        {/* Kiri: Tugas Lewat Tenggat */}
        <Card id="ringkasan-overdue" className="scroll-mt-20 p-5">
          <div className="flex items-start justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <CalendarClock className="h-4 w-4 text-[#BE123C] dark:text-rose-400" aria-hidden="true" />
                <span className="tabular-nums">Tugas Lewat Tenggat ({stats.overdue.length})</span>
              </h3>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                Klik tugas untuk membuka detail atau memperbarui tenggatnya.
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
                title="Semua tenggat aman!"
                description="Tidak ada tugas aktif yang melewati batas waktu."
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
                      <span>
                        {getProjectName(task.projectId)} · <strong className="font-medium">{getMemberName(task.assigneeId)}</strong>
                      </span>
                      <span className="tabular-nums text-[#BE123C] dark:text-rose-400">
                        Tenggat: {formatDateID(task.dueDate)}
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
                        <span>{getProjectName(task.projectId)}</span>
                        <span
                          className={`tabular-nums ${
                            overdue ? 'font-medium text-[#BE123C] dark:text-rose-400' : ''
                          }`}
                        >
                          Tenggat: {formatDateID(task.dueDate)}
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
                <p className="shrink-0 pl-4 text-[11px] tabular-nums text-neutral-600 sm:pl-0 dark:text-neutral-400">
                  {formatDateTimeID(act.timestamp)}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Card>
    </div>
  );
}
