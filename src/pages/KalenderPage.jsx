import { useEffect, useMemo, useState } from 'react';
import { Plus, RotateCcw, SlidersHorizontal } from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { isDueSoon, isOverdue, offsetDate } from '../utils/format.js';
import { Button, Card, RoleNoticeBanner } from '../components/ui/Primitives.jsx';
import { Modal } from '../components/ui/Modal.jsx';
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
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mobileFilterDraft, setMobileFilterDraft] = useState(null);

  useEffect(() => {
    setTaskModalOpen(false);
    setModalDefaultDueDate(null);
    setMobileFilterOpen(false);
    setMobileFilterDraft(null);
  }, [activeUser?.id, isLead]);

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

  const activeFilterCount =
    (validProjectFilter !== 'all' ? 1 : 0) +
    (validAssigneeFilter !== 'all' ? 1 : 0) +
    (filterDue !== 'all' ? 1 : 0) +
    (onlyMine ? 1 : 0);

  const hasActiveFilters = activeFilterCount > 0;

  const resetFilters = () => {
    setFilterProject('all');
    setFilterAssignee('all');
    setFilterDue('all');
    setOnlyMine(false);
  };

  const openMobileFilter = () => {
    setMobileFilterDraft({
      project: validProjectFilter,
      assignee: validAssigneeFilter,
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
    project: validProjectFilter,
    assignee: validAssigneeFilter,
    due: filterDue,
    onlyMine,
  };

  const hasMobileDraftOrAppliedFilters =
    hasActiveFilters ||
    activeMobileDraft.project !== 'all' ||
    (!activeMobileDraft.onlyMine && activeMobileDraft.assignee !== 'all') ||
    activeMobileDraft.due !== 'all' ||
    activeMobileDraft.onlyMine;

  const applyMobileFilter = () => {
    const draft = activeMobileDraft;
    setFilterProject(draft.project);
    setOnlyMine(draft.onlyMine);
    setFilterAssignee(draft.onlyMine ? 'all' : draft.assignee);
    setFilterDue(draft.due);
    setMobileFilterOpen(false);
    setMobileFilterDraft(null);
  };

  const resetMobileFilter = () => {
    resetFilters();
    setMobileFilterDraft({
      project: 'all',
      assignee: 'all',
      due: 'all',
      onlyMine: false,
    });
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
          <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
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
          <strong>Mode Anggota:</strong> Anda dapat memantau jadwal tim dan memperbarui tugas milik Anda; penjadwalan baru diatur oleh <strong>Lead</strong>.
        </RoleNoticeBanner>
      )}

      {/* Filter Ringkas Kalender (1 Tombol Panel di Mobile, Inline di Desktop) */}
      <Card className="p-2.5 sm:p-3.5">
        {/* Mobile Bar (< md) */}
        <div className="flex items-center justify-between gap-2 md:hidden">
          <button
            type="button"
            onClick={openMobileFilter}
            aria-label={`Buka filter kalender${activeFilterCount > 0 ? ` (${activeFilterCount} aktif)` : ''}`}
            className={`inline-flex min-h-11 items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition cursor-pointer ${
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

          <p className="font-mono text-xs font-medium tabular-nums text-neutral-600 dark:text-neutral-400">
            {filteredTasks.length} tugas
          </p>
        </div>

        {/* Desktop Bar (>= md) */}
        <div className="hidden md:flex md:flex-wrap md:items-center md:justify-between md:gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <label htmlFor="v2-cal-project" className="sr-only">
              Filter proyek kalender
            </label>
            <select
              id="v2-cal-project"
              value={validProjectFilter}
              onChange={(e) => setFilterProject(e.target.value)}
              className="h-10 w-auto max-w-[195px] rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
              className="h-10 w-auto max-w-[195px] rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
              className="h-10 w-auto max-w-[195px] rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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

      <Modal
        open={mobileFilterOpen}
        onClose={closeMobileFilter}
        title="Filter Kalender"
        subtitle="Saring jadwal tenggat berdasarkan proyek, anggota, atau kondisi tenggat."
        maxWidth="max-w-md"
      >
        <div className="space-y-3.5">
          <div>
            <label
              htmlFor="v2-mobile-cal-project"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Proyek
            </label>
            <select
              id="v2-mobile-cal-project"
              value={activeMobileDraft.project}
              onChange={(e) =>
                setMobileFilterDraft((prev) => ({
                  ...(prev || activeMobileDraft),
                  project: e.target.value,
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

          <div className="flex items-center justify-between rounded-xl border border-neutral-200 px-3 py-2.5 dark:border-neutral-700">
            <span className="text-xs font-medium text-[#1F1F1F] dark:text-[#F6F7ED]">
              Hanya tugas saya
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

          {!activeMobileDraft.onlyMine && (
            <div>
              <label
                htmlFor="v2-mobile-cal-assignee"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Penanggung Jawab
              </label>
              <select
                id="v2-mobile-cal-assignee"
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
              htmlFor="v2-mobile-cal-due"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Status Tenggat
            </label>
            <select
              id="v2-mobile-cal-due"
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
