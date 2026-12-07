import { useMemo } from 'react';
import {
  ArrowRight,
  CalendarClock,
  CheckCircle2,
  ListChecks,
  ListTodo,
  Paperclip,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../utils/format.js';
import { getMemberTaskStats } from '../utils/summary.js';
import {
  Button,
  Card,
  EmptyState,
  OverdueBadge,
  RoleBadge,
} from '../components/ui/Primitives.jsx';
import { ActiveTaskBarChart, TickGauge } from '../components/ui/EditorialCharts.jsx';

export function RingkasanPage({ onNavigate }) {
  const {
    projects,
    members,
    tasks,
    activities,
    activeUser,
    isLead,
    openTaskDetail,
    setTaskStatus,
  } = useWorkspace();

  const stats = useMemo(() => {
    const total = tasks.length;
    const done = tasks.filter((t) => t.status === 'done').length;
    const active = tasks.filter((t) => t.status === 'active');
    const overdue = active.filter((t) => isOverdue(t.dueDate, t.status));
    const percent = total === 0 ? 0 : Math.round((done / total) * 100);
    return { total, done, active, overdue, percent };
  }, [tasks]);

  const myTasksStats = useMemo(() => {
    const mine = tasks.filter((t) => t.assigneeId === activeUser?.id);
    const active = mine
      .filter((t) => t.status === 'active')
      .sort((a, b) => {
        const aOver = isOverdue(a.dueDate, a.status) ? 0 : 1;
        const bOver = isOverdue(b.dueDate, b.status) ? 0 : 1;
        if (aOver !== bOver) return aOver - bOver;
        return String(a.dueDate || '').localeCompare(String(b.dueDate || ''));
      });
    const overdue = active.filter((t) => isOverdue(t.dueDate, t.status));
    const doneCount = mine.filter((t) => t.status === 'done').length;
    const total = mine.length;
    const percent = total === 0 ? 0 : Math.round((doneCount / total) * 100);
    return { active, overdue, doneCount, total, percent };
  }, [tasks, activeUser]);

  const myActiveTasks = myTasksStats.active;
  const firstName = activeUser?.name?.split(' ')[0] || 'Saya';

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
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="text-xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
              {isLead ? 'Ringkasan Kerja Tim' : 'Kerja Saya Hari Ini'}
            </h1>
            <RoleBadge role={activeUser?.role} />
          </div>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            {isLead ? (
              <>
                {stats.active.length} tugas aktif di {projects.length} proyek
                {stats.overdue.length > 0
                  ? ` · ${stats.overdue.length} tugas lewat tenggat.`
                  : ' · seluruh tenggat aman.'}
              </>
            ) : (
              <>
                Halo {firstName}, ada {myActiveTasks.length} tugas aktif untuk Anda
                {myTasksStats.overdue.length > 0
                  ? ` · ${myTasksStats.overdue.length} lewat tenggat.`
                  : ' · semua tenggat pribadi aman.'}
              </>
            )}
          </p>
        </div>

        <Button onClick={() => onNavigate('tugas')} className="shrink-0">
          <ListTodo className="h-4 w-4" aria-hidden="true" />
          <span>{isLead ? 'Buka Semua Tugas' : 'Buka Papan Tugas'}</span>
        </Button>
      </div>

      {/* Mode Anggota: Fokus Kerja Pribadi di Atas */}
      {!isLead && (
        <section
          aria-label={`Fokus kerja pribadi ${activeUser?.name || ''}`}
          className="rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#22221E]"
        >
          <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
            {/* Kiri: KPI Pribadi */}
            <div className="flex flex-col justify-between gap-4 border-b border-neutral-200/80 pb-5 lg:col-span-4 lg:border-r lg:border-b-0 lg:pr-6 lg:pb-0 dark:border-neutral-800">
              <div className="flex items-center justify-between gap-4">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Fokus Anggota
                  </p>
                  <h2 className="mt-1 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    Progres Tugas {firstName}
                  </h2>
                  <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                    Selesaikan sub-tugas, unggah lampiran hasil kerja, atau laporkan kendala ke Lead di komentar.
                  </p>
                </div>
                <TickGauge
                  percent={myTasksStats.percent}
                  label="Selesai"
                  sublabel={`${myTasksStats.doneCount}/${myTasksStats.total}`}
                />
              </div>

              <div className="grid grid-cols-3 gap-3 border-t border-neutral-200/80 pt-4 text-left dark:border-neutral-800">
                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {myActiveTasks.length}
                  </p>
                  <p className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                    Tugas Aktif
                  </p>
                </div>
                <div>
                  <p
                    className={`text-2xl font-bold tabular-nums ${
                      myTasksStats.overdue.length > 0
                        ? 'text-[#BE123C] dark:text-rose-400'
                        : 'text-[#1F1F1F] dark:text-[#F6F7ED]'
                    }`}
                  >
                    {myTasksStats.overdue.length}
                  </p>
                  <p className="text-[11px] font-medium text-neutral-600 dark:text-neutral-400">
                    Lewat Tenggat
                  </p>
                </div>
                <div>
                  <p className="text-2xl font-bold tabular-nums text-[#15803D] dark:text-emerald-400">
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
                  title="Semua tugas Anda selesai!"
                  description={`Belum ada tugas aktif untuk ${activeUser?.name || 'Anda'}. Anda tetap bisa berkolaborasi lewat komentar di tugas tim.`}
                />
              ) : (
                <div className="space-y-2.5">
                  {myActiveTasks.map((task) => {
                    const overdue = isOverdue(task.dueDate, task.status);
                    const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
                    const subDone = subs.filter((s) => s.done).length;
                    const attCount = Array.isArray(task.attachments) ? task.attachments.length : 0;

                    return (
                      <div
                        key={task.id}
                        className="flex flex-col gap-2.5 rounded-xl border border-neutral-200/80 bg-white p-3.5 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-[#191918]"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <button
                              type="button"
                              onClick={() => openTaskDetail(task.id)}
                              className="text-left text-sm font-semibold text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                            >
                              {task.title}
                            </button>
                            {overdue && <OverdueBadge />}
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] tabular-nums text-neutral-600 dark:text-neutral-400">
                            <span>{getProjectName(task.projectId)}</span>
                            <span
                              className={
                                overdue ? 'font-semibold text-[#BE123C] dark:text-rose-400' : ''
                              }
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
                            onClick={() => setTaskStatus(task.id, 'done')}
                          >
                            <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Selesai</span>
                          </Button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        </section>
      )}

      {/* Pita Analitik Editorial (#F6F7ED untuk Lead, panel netral untuk Member di bawah): 3 Zona */}
      <section
        aria-label="Ringkasan progres dan tugas tim"
        className={`rounded-2xl border border-neutral-200/90 p-5 sm:p-6 dark:border-neutral-800 ${
          isLead ? 'bg-[#F6F7ED] dark:bg-[#22221E]' : 'bg-white dark:bg-[#191918]'
        }`}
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

        {/* Kanan: Tugas Aktif Pengguna Terpilih (Lead) atau Ringkasan Proyek (Member) */}
        <Card className="p-5">
          <div>
            <h3 className="flex items-center gap-2 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              <ListTodo className="h-4 w-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
              <span className="tabular-nums">
                {isLead
                  ? `Tugas ${firstName} (${myActiveTasks.length})`
                  : `Progres Proyek Tim (${projects.length})`}
              </span>
            </h3>
            <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
              {isLead
                ? 'Daftar tugas aktif milik Anda sebagai Lead ruang kerja.'
                : 'Ringkasan ketercapaian proyek yang sedang berjalan di tim.'}
            </p>
          </div>

          <div className="mt-4">
            {isLead ? (
              myActiveTasks.length === 0 ? (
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
              )
            ) : projects.length === 0 ? (
              <EmptyState title="Belum ada proyek" description="Lead belum menambahkan proyek." />
            ) : (
              <div className="divide-y divide-neutral-200 dark:divide-neutral-800">
                {projects.map((proj) => {
                  const projTasks = tasks.filter((t) => t.projectId === proj.id);
                  const projDone = projTasks.filter((t) => t.status === 'done').length;
                  const pct =
                    projTasks.length === 0 ? 0 : Math.round((projDone / projTasks.length) * 100);
                  return (
                    <button
                      key={proj.id}
                      type="button"
                      onClick={() => onNavigate('proyek')}
                      className="flex w-full items-center justify-between gap-3 px-2 py-3 text-left transition-colors first:pt-1.5 last:pb-1.5 hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422] cursor-pointer"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                          {proj.name}
                        </p>
                        <p className="mt-0.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                          {proj.categoryTag} · Tenggat {formatDateID(proj.deadline)}
                        </p>
                      </div>
                      <span className="shrink-0 rounded-full bg-[#F6F7ED] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                        {projDone}/{projTasks.length} ({pct}%)
                      </span>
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
