import { useEffect, useMemo, useState } from 'react';
import { Plus, RotateCcw } from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { isDueSoon, isOverdue, offsetDate } from '../utils/format.js';
import { Button, Card, RoleNoticeBanner } from '../components/ui/Primitives.jsx';
import { TaskCalendarView } from '../components/tasks/TaskCalendarView.jsx';
import { TaskFormModal } from '../components/tasks/TaskFormModal.jsx';

export function KalenderPage() {
  const {
    projects,
    members,
    tasks,
    activeUser,
    isLead,
    canManageTask,
    openTaskDetail,
    requestTaskStatusChange,
  } = useWorkspace();

  const [filterProject, setFilterProject] = useState('all');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterDue, setFilterDue] = useState('all'); // 'all' | 'overdue' | 'soon'
  const [onlyMine, setOnlyMine] = useState(false);
  const [selectedDate, setSelectedDate] = useState(() => offsetDate(0));

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [modalDefaultDueDate, setModalDefaultDueDate] = useState(null);

  useEffect(() => {
    if (!isLead) {
      setTaskModalOpen(false);
      setModalDefaultDueDate(null);
    }
  }, [activeUser?.id, isLead]);

  const validProjectFilter =
    filterProject === 'all' || projects.some((p) => p.id === filterProject) ? filterProject : 'all';

  const validAssigneeFilter =
    filterAssignee === 'all' || members.some((m) => m.id === filterAssignee)
      ? filterAssignee
      : 'all';

  const filteredTasks = useMemo(() => {
    return tasks.filter((t) => {
      if (validProjectFilter !== 'all' && t.projectId !== validProjectFilter) return false;
      if (validAssigneeFilter !== 'all' && t.assigneeId !== validAssigneeFilter) return false;
      if (onlyMine && t.assigneeId !== activeUser?.id) return false;
      if (filterDue === 'overdue' && !isOverdue(t.dueDate, t.status)) return false;
      if (filterDue === 'soon' && !isDueSoon(t.dueDate, t.status, 3)) return false;
      return true;
    });
  }, [tasks, validProjectFilter, validAssigneeFilter, filterDue, onlyMine, activeUser]);

  const hasActiveFilters =
    validProjectFilter !== 'all' || validAssigneeFilter !== 'all' || filterDue !== 'all' || onlyMine;

  const resetFilters = () => {
    setFilterProject('all');
    setFilterAssignee('all');
    setFilterDue('all');
    setOnlyMine(false);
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

  const openNewTaskModal = (isoDate = selectedDate) => {
    setModalDefaultDueDate(isoDate);
    setTaskModalOpen(true);
  };

  return (
    <div className="space-y-5">
      {/* Header + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="editorial-eyebrow text-neutral-500 dark:text-neutral-400">
            Jadwal &amp; Tenggat
          </p>
          <h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
            <span>Kalender</span>
            <span className="font-editorial-serif text-[1.7rem] leading-none font-normal">
              Tenggat
            </span>
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            {isLead
              ? 'Pantau jadwal jatuh tempo tugas tim per tanggal dan jadwalkan tugas baru langsung di kalender.'
              : 'Pantau jadwal jatuh tempo tugas tim per tanggal dan tandai selesai tugas milik Anda.'}
          </p>
        </div>

        {isLead && (
          <Button
            onClick={() => openNewTaskModal(selectedDate)}
            disabled={projects.length === 0}
            className="shrink-0"
          >
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Jadwalkan Tugas</span>
          </Button>
        )}
      </div>

      {!isLead && (
        <RoleNoticeBanner>
          <strong>Mode Anggota:</strong> Anda dapat melihat jadwal tenggat seluruh tim serta mengubah status tugas milik Anda. Penjadwalan tugas baru dilakukan oleh <strong>Lead</strong>.
        </RoleNoticeBanner>
      )}

      {/* Filter Ringkas Kalender */}
      <Card className="p-3.5">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex w-full flex-wrap items-center gap-2 sm:w-auto">
            <label htmlFor="v2-cal-project" className="sr-only">
              Filter proyek kalender
            </label>
            <select
              id="v2-cal-project"
              value={validProjectFilter}
              onChange={(e) => setFilterProject(e.target.value)}
              className="h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] sm:w-auto sm:max-w-[195px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
              onClick={handleToggleOnlyMine}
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
              value={validAssigneeFilter}
              onChange={(e) => handleAssigneeChange(e.target.value)}
              className="h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] sm:w-auto sm:max-w-[195px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
              className="h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] sm:w-auto sm:max-w-[195px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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

          <p className="font-mono text-xs font-medium tabular-nums text-neutral-600 dark:text-neutral-400">
            Menampilkan {filteredTasks.length} tugas
          </p>
        </div>
      </Card>

      <TaskCalendarView
        tasks={filteredTasks}
        allTasks={tasks}
        projects={projects}
        members={members}
        activeUser={activeUser}
        isLead={isLead}
        canManageTask={canManageTask}
        selectedDate={selectedDate}
        onSelectDate={setSelectedDate}
        onOpenTaskDetail={openTaskDetail}
        onToggleStatus={requestTaskStatusChange}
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
