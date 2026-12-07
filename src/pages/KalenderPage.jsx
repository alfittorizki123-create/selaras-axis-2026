import { useMemo, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { isDueSoon, isOverdue, offsetDate } from '../utils/format.js';
import { Button, Card } from '../components/ui/Primitives.jsx';
import { TaskCalendarView } from '../components/tasks/TaskCalendarView.jsx';
import { TaskFormModal } from '../components/tasks/TaskFormModal.jsx';

export function KalenderPage() {
  const { projects, members, tasks, activeUser, openTaskDetail, setTaskStatus } = useWorkspace();

  const [filterProject, setFilterProject] = useState('all');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterDue, setFilterDue] = useState('all'); // 'all' | 'overdue' | 'soon'
  const [onlyMine, setOnlyMine] = useState(false);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [modalDefaultDueDate, setModalDefaultDueDate] = useState(null);

  const validProjectFilter =
    filterProject === 'all' || projects.some((p) => p.id === filterProject) ? filterProject : 'all';

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (validProjectFilter !== 'all' && t.projectId !== validProjectFilter) return false;
      if (filterAssignee !== 'all' && t.assigneeId !== filterAssignee) return false;
      if (onlyMine && t.assigneeId !== activeUser?.id) return false;
      if (filterDue === 'overdue' && !isOverdue(t.dueDate, t.status)) return false;
      if (filterDue === 'soon' && !isDueSoon(t.dueDate, t.status, 3)) return false;
      return true;
    });
  }, [tasks, validProjectFilter, filterAssignee, filterDue, onlyMine, activeUser]);

  const hasActiveFilters =
    validProjectFilter !== 'all' || filterAssignee !== 'all' || filterDue !== 'all' || onlyMine;

  const resetFilters = () => {
    setFilterProject('all');
    setFilterAssignee('all');
    setFilterDue('all');
    setOnlyMine(false);
  };

  const openNewTaskModal = (isoDate = offsetDate(0)) => {
    setModalDefaultDueDate(isoDate);
    setTaskModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Header + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
            Kalender Tenggat
          </h2>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            Pantau jadwal jatuh tempo tugas tim per tanggal dan jadwalkan tugas baru langsung di kalender.
          </p>
        </div>

        <Button
          onClick={() => openNewTaskModal(offsetDate(0))}
          disabled={projects.length === 0}
          className="shrink-0"
        >
          <Plus className="h-4 w-4" aria-hidden="true" />
          <span>Jadwalkan Tugas</span>
        </Button>
      </div>

      {/* Filter Ringkas Kalender */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="v2-cal-project" className="sr-only">
              Filter proyek kalender
            </label>
            <select
              id="v2-cal-project"
              value={validProjectFilter}
              onChange={(e) => setFilterProject(e.target.value)}
              className="min-h-10 max-w-[195px] rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Proyek</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <button
              type="button"
              aria-pressed={onlyMine}
              onClick={() => setOnlyMine((prev) => !prev)}
              className={`min-h-10 rounded-xl border px-3 text-xs font-medium transition cursor-pointer ${
                onlyMine
                  ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#1C1C1B] dark:text-neutral-300'
              }`}
            >
              Tugas Saya
            </button>

            <label htmlFor="v2-cal-assignee" className="sr-only">
              Filter anggota kalender
            </label>
            <select
              id="v2-cal-assignee"
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="min-h-10 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Anggota</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <label htmlFor="v2-cal-due" className="sr-only">
              Filter status tenggat kalender
            </label>
            <select
              id="v2-cal-due"
              value={filterDue}
              onChange={(e) => setFilterDue(e.target.value)}
              className="min-h-10 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Tenggat</option>
              <option value="overdue">Lewat Tenggat</option>
              <option value="soon">Tenggat Dekat (≤ 3 hari)</option>
            </select>

            {hasActiveFilters && (
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset</span>
              </Button>
            )}
          </div>

          <p className="text-xs font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
            Menampilkan {filteredTasks.length} tugas
          </p>
        </div>
      </Card>

      <TaskCalendarView
        tasks={filteredTasks}
        projects={projects}
        members={members}
        activeUser={activeUser}
        onOpenTaskDetail={openTaskDetail}
        onToggleStatus={setTaskStatus}
        onCreateTaskForDate={(isoDate) => openNewTaskModal(isoDate)}
      />

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => {
          setTaskModalOpen(false);
          setModalDefaultDueDate(null);
        }}
        defaultProjectId={validProjectFilter}
        defaultDueDate={modalDefaultDueDate}
      />
    </div>
  );
}
