import { useEffect, useMemo, useRef, useState } from 'react';
import {
  FolderKanban,
  LayoutGrid,
  List,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, isOverdue, offsetDate } from '../utils/format.js';
import { getProjectProgress, STATUS_META, STATUS_ORDER } from '../utils/workload.js';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  ProgressBar,
  StatusBadge,
  WeightBadge,
} from '../components/ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../components/ui/Modal.jsx';
import { TaskFormModal } from '../components/tasks/TaskFormModal.jsx';

const COLUMN_DOT_CLASS = {
  todo: 'bg-neutral-400 dark:bg-neutral-500',
  in_progress: 'bg-sky-500 dark:bg-sky-400',
  in_review: 'bg-amber-500 dark:bg-amber-400',
  done: 'bg-emerald-500 dark:bg-emerald-400',
};

export function ProjectsPage() {
  const {
    projects,
    members,
    tasks,
    activeUser,
    isLead,
    canEditTask,
    openTaskDetail,
    moveTaskStatus,
    createProject,
    deleteProject,
  } = useWorkspace();

  const [selectedProjectId, setSelectedProjectId] = useState('all');
  const [viewMode, setViewMode] = useState('board'); // 'board' | 'list'
  const [mobileColumn, setMobileColumn] = useState('todo');
  const [search, setSearch] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterWeight, setFilterWeight] = useState('all');
  const [onlyBlocked, setOnlyBlocked] = useState(false);
  const [onlyMine, setOnlyMine] = useState(false);
  const [filtersOpen, setFiltersOpen] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);

  const [taskModalOpen, setTaskModalOpen] = useState(false);
  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [deleteProjOpen, setDeleteProjOpen] = useState(false);

  // Form Buat Proyek
  const [projName, setProjName] = useState('');
  const [projTag, setProjTag] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projDeadline, setProjDeadline] = useState(offsetDate(14));
  const [projError, setProjError] = useState('');

  const searchRef = useRef(null);

  // Shortcut keyboard "/" untuk fokus langsung ke pencarian
  useEffect(() => {
    const onKeyDown = (e) => {
      const tag = document.activeElement?.tagName;
      if (
        e.key === '/' &&
        tag !== 'INPUT' &&
        tag !== 'TEXTAREA' &&
        tag !== 'SELECT'
      ) {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // Reset pilihan proyek jika proyek yang dipilih terhapus
  useEffect(() => {
    if (
      selectedProjectId !== 'all' &&
      !projects.some((p) => p.id === selectedProjectId)
    ) {
      setSelectedProjectId('all');
    }
  }, [projects, selectedProjectId]);

  const activeProject =
    selectedProjectId === 'all'
      ? null
      : projects.find((p) => p.id === selectedProjectId) || null;

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (selectedProjectId !== 'all' && t.projectId !== selectedProjectId) return false;
      if (filterAssignee !== 'all' && t.assigneeId !== filterAssignee) return false;
      if (filterWeight !== 'all' && String(t.weight) !== filterWeight) return false;
      if (onlyBlocked && (!t.isBlocked || t.status === 'done')) return false;
      if (onlyMine && t.assigneeId !== activeUser?.id) return false;
      if (q) {
        const hay = `${t.title} ${t.description || ''} ${t.blockerReason || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [
    tasks,
    selectedProjectId,
    filterAssignee,
    filterWeight,
    onlyBlocked,
    onlyMine,
    search,
    activeUser,
  ]);

  const advancedFilterCount =
    (filterAssignee !== 'all' ? 1 : 0) +
    (filterWeight !== 'all' ? 1 : 0) +
    (onlyBlocked ? 1 : 0);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    advancedFilterCount > 0 ||
    onlyMine;

  const resetFilters = () => {
    setSearch('');
    setFilterAssignee('all');
    setFilterWeight('all');
    setOnlyBlocked(false);
    setOnlyMine(false);
  };

  const getMember = (id) => members.find((m) => m.id === id);
  const getProjectName = (id) => projects.find((p) => p.id === id)?.name || 'Proyek';

  const handleCreateProject = (e) => {
    e.preventDefault();
    if (projName.trim().length < 3) {
      setProjError('Nama proyek wajib diisi minimal 3 karakter.');
      return;
    }
    if (!projDeadline) {
      setProjError('Target tenggat proyek wajib diisi.');
      return;
    }
    const res = createProject({
      name: projName,
      categoryTag: projTag || 'Umum',
      description: projDesc,
      deadline: projDeadline,
    });
    if (res.ok) {
      setSelectedProjectId(res.project.id);
      setProjectModalOpen(false);
      setProjName('');
      setProjTag('');
      setProjDesc('');
      setProjDeadline(offsetDate(14));
      setProjError('');
    }
  };

  const handleDropOnColumn = (e, statusId) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDragOverCol(null);
    setDraggedTaskId(null);
    if (id) moveTaskStatus(id, statusId);
  };

  const renderTaskCard = (task) => {
    const owner = getMember(task.assigneeId);
    const editable = canEditTask(task);
    const overdue = isOverdue(task.dueDate, task.status);
    const doneSub = task.subtasks.filter((s) => s.done).length;
    const isMine = task.assigneeId === activeUser?.id;
    const isActiveBlocked = task.isBlocked && task.status !== 'done';
    const isDone = task.status === 'done';

    const cardSurfaceClass = isActiveBlocked
      ? 'border-[#1F1F1F] bg-[#1F1F1F] text-white hover:border-neutral-500 dark:border-neutral-600 dark:bg-[#282825] dark:hover:border-neutral-400'
      : isDone
        ? 'border-neutral-200/90 bg-white/60 hover:bg-white/90 hover:border-neutral-400 dark:border-neutral-800 dark:bg-[#191918]/55 dark:hover:bg-[#191918]/85 dark:hover:border-neutral-600'
        : 'border-neutral-200/80 bg-white hover:border-neutral-400 dark:border-neutral-800 dark:bg-[#191918] dark:hover:border-neutral-600';

    return (
      <article
        key={task.id}
        draggable={editable}
        onDragStart={(e) => {
          setDraggedTaskId(task.id);
          e.dataTransfer.setData('text/plain', task.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setDragOverCol(null);
        }}
        className={`group rounded-2xl border p-3.5 transition-all duration-150 hover:-translate-y-0.5 ${cardSurfaceClass} ${
          draggedTaskId === task.id ? 'opacity-50' : ''
        }`}
      >
        {/* Baris atas: badge penting */}
        <div className="flex flex-wrap items-center gap-1.5">
          <WeightBadge weight={task.weight} inverted={isActiveBlocked} />
          {isMine && !isLead && (
            <span
              className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                isActiveBlocked
                  ? 'bg-white/15 text-white'
                  : 'bg-[#F6F7ED] text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]'
              }`}
            >
              Tugas Anda
            </span>
          )}
          {isActiveBlocked && (
            <span className="inline-flex items-center gap-1.5 rounded-full bg-rose-500/20 px-2 py-0.5 text-[10px] font-medium text-rose-200">
              <span
                className="h-1.5 w-1.5 rounded-full bg-rose-400 animate-pulse-dot"
                aria-hidden="true"
              />
              <span>Blocker</span>
            </span>
          )}
        </div>

        {/* Judul (klik buka Panel Detail Tugas) */}
        <button
          type="button"
          onClick={() => openTaskDetail(task.id)}
          className={`mt-2 block w-full text-left text-sm font-semibold leading-snug hover:underline cursor-pointer ${
            isActiveBlocked ? 'text-white' : 'text-[#1F1F1F] dark:text-[#F6F7ED]'
          }`}
        >
          {task.title}
        </button>

        {selectedProjectId === 'all' && (
          <p
            className={`mt-1 truncate text-[11px] font-medium ${
              isActiveBlocked
                ? 'text-neutral-300'
                : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {getProjectName(task.projectId)}
          </p>
        )}

        {/* Metadata ringkas: subtask · tenggat */}
        <div
          className={`mt-2.5 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums ${
            isActiveBlocked
              ? 'text-neutral-300'
              : 'text-neutral-500 dark:text-neutral-400'
          }`}
        >
          <span>
            Subtask {doneSub}/{task.subtasks.length}
          </span>
          <span
            className={
              overdue
                ? isActiveBlocked
                  ? 'font-semibold text-rose-300'
                  : 'font-semibold text-rose-600 dark:text-rose-400'
                : 'font-medium'
            }
          >
            {formatDateID(task.dueDate)}
          </span>
        </div>

        {/* Baris bawah: Assignee + Pindah Status ramah Keyboard & HP */}
        <div
          className={`mt-3 flex items-center justify-between gap-2 border-t pt-2.5 ${
            isActiveBlocked
              ? 'border-neutral-700'
              : 'border-neutral-200/70 dark:border-neutral-800'
          }`}
        >
          <div className="flex min-w-0 items-center gap-1.5">
            <Avatar name={owner?.name} role={owner?.role} size="sm" />
            <span
              className={`truncate text-xs font-medium ${
                isActiveBlocked
                  ? 'text-neutral-200'
                  : 'text-neutral-700 dark:text-neutral-300'
              }`}
            >
              {owner?.name?.split(' ')[0] || '-'}
            </span>
          </div>

          {editable ? (
            <div>
              <label htmlFor={`move-${task.id}`} className="sr-only">
                Ubah status {task.title}
              </label>
              <select
                id={`move-${task.id}`}
                value={task.status}
                onChange={(e) => moveTaskStatus(task.id, e.target.value)}
                className={`min-h-8 rounded-lg border px-2 text-[11px] font-medium ${
                  isActiveBlocked
                    ? 'border-neutral-600 bg-[#2C2C2A] text-white'
                    : 'border-neutral-200 bg-neutral-50 text-neutral-700 dark:border-neutral-700 dark:bg-[#141413] dark:text-neutral-200'
                }`}
              >
                <option value="todo">Todo</option>
                <option value="in_progress">Dikerjakan</option>
                <option value="in_review">Perlu Review</option>
                {isLead && <option value="done">Selesai</option>}
              </select>
            </div>
          ) : (
            <span
              className={`text-[11px] font-medium ${
                isActiveBlocked
                  ? 'text-neutral-300'
                  : 'text-neutral-400 dark:text-neutral-500'
              }`}
            >
              Lihat detail →
            </span>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Baris 1: Pemilih Proyek (1 baris horizontal rapi) + Tombol Aksi Utama */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div
          className="flex min-w-0 flex-1 items-center gap-2 overflow-x-auto pb-1"
          role="tablist"
          aria-label="Pilih proyek"
        >
          <button
            type="button"
            role="tab"
            aria-selected={selectedProjectId === 'all'}
            onClick={() => setSelectedProjectId('all')}
            className={`min-h-10 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs transition cursor-pointer ${
              selectedProjectId === 'all'
                ? 'border-[#1F1F1F] bg-white font-semibold text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                : 'border-neutral-200/90 bg-white/70 font-medium text-neutral-600 hover:bg-white dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300'
            }`}
          >
            Semua Proyek ({tasks.length})
          </button>

          {projects.map((proj) => {
            const prog = getProjectProgress(proj.id, tasks);
            const active = selectedProjectId === proj.id;
            return (
              <button
                key={proj.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setSelectedProjectId(proj.id)}
                className={`min-h-10 shrink-0 whitespace-nowrap rounded-xl border px-3.5 py-1.5 text-xs transition cursor-pointer ${
                  active
                    ? 'border-[#1F1F1F] bg-white font-semibold text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                    : 'border-neutral-200/90 bg-white/70 font-medium text-neutral-600 hover:bg-white dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300'
                }`}
              >
                <span>{proj.name}</span>
                <span
                  className={`ml-1.5 rounded-md px-1.5 py-0.5 text-[10px] tabular-nums ${
                    active
                      ? 'bg-[#1F1F1F]/10 text-[#1F1F1F] dark:bg-[#F6F7ED]/15 dark:text-[#F6F7ED]'
                      : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-300'
                  }`}
                >
                  {prog.percent}%
                </span>
              </button>
            );
          })}
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {isLead ? (
            <>
              <Button variant="secondary" size="sm" onClick={() => setProjectModalOpen(true)}>
                <FolderKanban className="h-4 w-4" />
                <span>Proyek Baru</span>
              </Button>
              <Button onClick={() => setTaskModalOpen(true)} disabled={projects.length === 0}>
                <Plus className="h-4 w-4" />
                <span>Tugas Baru</span>
              </Button>
            </>
          ) : (
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-600 dark:border-neutral-800 dark:bg-[#191918] dark:text-neutral-300">
              <Lock className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah proyek/tugas khusus Team Lead</span>
            </span>
          )}
        </div>
      </div>

      {/* Info Ringkas Proyek Aktif (jika 1 proyek spesifik dipilih) */}
      {activeProject && (
        <Card className="p-4">
          {(() => {
            const prog = getProjectProgress(activeProject.id, tasks);
            return (
              <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="rounded-full bg-[#F6F7ED] px-2.5 py-0.5 text-[11px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                      {activeProject.categoryTag}
                    </span>
                    <span className="text-xs text-neutral-500 dark:text-neutral-400">
                      Tenggat proyek: {formatDateID(activeProject.deadline)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-neutral-600 dark:text-neutral-300">
                    {activeProject.description || 'Belum ada deskripsi proyek.'}
                  </p>
                </div>

                <div className="flex items-center gap-4 sm:min-w-[230px]">
                  <div className="flex-1">
                    <div className="flex justify-between text-xs font-semibold">
                      <span className="text-neutral-700 dark:text-neutral-200">Progres Proyek</span>
                      <span className="text-[#1F1F1F] tabular-nums dark:text-[#F6F7ED]">
                        {prog.done}/{prog.total} ({prog.percent}%)
                      </span>
                    </div>
                    <div className="mt-1.5">
                      <ProgressBar percent={prog.percent} tone="safe" label="Progres proyek" />
                    </div>
                  </div>
                  {isLead && (
                    <button
                      type="button"
                      onClick={() => setDeleteProjOpen(true)}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-neutral-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                      aria-label={`Hapus proyek ${activeProject.name}`}
                      title="Hapus Proyek"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </div>
            );
          })()}
        </Card>
      )}

      {/* Baris 2: Toolbar Pencarian (/), Filter Lipat & Toggle Board ↔ List */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <label htmlFor="task-search" className="sr-only">
                Cari tugas
              </label>
              <input
                ref={searchRef}
                id="task-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tugas... (tekan /)"
                className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/80 pr-3 pl-9 text-xs font-medium text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>

            {!isLead && (
              <button
                type="button"
                aria-pressed={onlyMine}
                onClick={() => setOnlyMine((prev) => !prev)}
                className={`min-h-10 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                  onlyMine
                    ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                    : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#1C1C1B] dark:text-neutral-300'
                }`}
              >
                Tugas Saya
              </button>
            )}

            <button
              type="button"
              aria-expanded={filtersOpen}
              onClick={() => setFiltersOpen((prev) => !prev)}
              className={`min-h-10 inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                filtersOpen || advancedFilterCount > 0
                  ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#1C1C1B] dark:text-neutral-300'
              }`}
            >
              <SlidersHorizontal className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Filter{advancedFilterCount > 0 ? ` (${advancedFilterCount})` : ''}</span>
            </button>
          </div>

          {/* Toggle Board ↔ List */}
          <div
            className="inline-flex self-start rounded-xl border border-neutral-200 bg-[#F4F4F4] p-1 sm:self-auto dark:border-neutral-800 dark:bg-[#141413]"
            role="group"
            aria-label="Pilih mode tampilan"
          >
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-pressed={viewMode === 'board'}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs transition cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white font-semibold text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]'
                  : 'font-medium text-neutral-500 hover:text-[#1F1F1F] dark:text-neutral-400'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white font-semibold text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]'
                  : 'font-medium text-neutral-500 hover:text-[#1F1F1F] dark:text-neutral-400'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>

        {/* Panel Filter Lanjutan (Collapsible) */}
        {filtersOpen && (
          <div className="mt-3 flex flex-wrap items-center gap-2 border-t border-neutral-200/80 pt-3 dark:border-neutral-800">
            <label htmlFor="filter-assignee" className="sr-only">
              Filter anggota
            </label>
            <select
              id="filter-assignee"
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

            <label htmlFor="filter-weight" className="sr-only">
              Filter bobot tugas
            </label>
            <select
              id="filter-weight"
              value={filterWeight}
              onChange={(e) => setFilterWeight(e.target.value)}
              className="min-h-10 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Bobot</option>
              <option value="1">Ringan (1p)</option>
              <option value="2">Sedang (2p)</option>
              <option value="3">Berat (3p)</option>
            </select>

            <button
              type="button"
              aria-pressed={onlyBlocked}
              onClick={() => setOnlyBlocked((prev) => !prev)}
              className={`min-h-10 inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-medium transition cursor-pointer ${
                onlyBlocked
                  ? 'border-rose-300 bg-[#FFF1F2] text-[#BE123C] dark:border-rose-800 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#141413] dark:text-neutral-300'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Blocker</span>
            </button>

            {hasActiveFilters && (
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filter</span>
              </Button>
            )}
          </div>
        )}
      </Card>

      {/* Konten Utama: Empty State / Board Kanban / List */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          title="Tidak ada tugas yang cocok"
          description="Coba ubah kata kunci pencarian atau reset filter untuk melihat seluruh tugas."
          action={
            hasActiveFilters ? (
              <Button size="sm" variant="secondary" onClick={resetFilters}>
                Reset Filter
              </Button>
            ) : null
          }
        />
      ) : viewMode === 'board' ? (
        <div className="space-y-4">
          {/* Tab Status Khusus HP (< md) agar 0% horizontal scroll bocor! */}
          <div
            className="grid grid-cols-4 gap-1.5 rounded-xl border border-neutral-200 bg-white p-1 md:hidden dark:border-neutral-800 dark:bg-[#191918]"
            role="tablist"
            aria-label="Pilih kolom status di seluler"
          >
            {STATUS_ORDER.map((statusId) => {
              const count = filteredTasks.filter((t) => t.status === statusId).length;
              const active = mobileColumn === statusId;
              return (
                <button
                  key={statusId}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMobileColumn(statusId)}
                  className={`min-h-10 rounded-lg px-1.5 py-1.5 text-[11px] transition cursor-pointer ${
                    active
                      ? 'bg-[#1F1F1F] font-semibold text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                      : 'font-medium text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {STATUS_META[statusId].shortLabel} ({count})
                </button>
              );
            })}
          </div>

          {/* 4 Kolom Board (HP: 1 kolom terpilih | Tablet: 2 kolom | Desktop: 4 kolom) */}
          <div className="grid grid-cols-1 gap-4 md:grid-cols-2 xl:grid-cols-4">
            {STATUS_ORDER.map((statusId) => {
              const colTasks = filteredTasks.filter((t) => t.status === statusId);
              const isDropTarget = dragOverCol === statusId;
              return (
                <section
                  key={statusId}
                  aria-label={`Kolom ${STATUS_META[statusId].label}`}
                  onDragOver={(e) => {
                    e.preventDefault();
                    setDragOverCol(statusId);
                  }}
                  onDragLeave={() => setDragOverCol(null)}
                  onDrop={(e) => handleDropOnColumn(e, statusId)}
                  className={`flex flex-col rounded-2xl border p-3 transition ${
                    mobileColumn !== statusId ? 'hidden md:flex' : 'flex'
                  } ${
                    isDropTarget
                      ? 'border-[#1F1F1F] bg-[#F6F7ED] dark:border-[#F6F7ED] dark:bg-[#22221E]'
                      : 'border-neutral-200/90 bg-[#EBEBEA]/65 dark:border-neutral-800 dark:bg-[#151514]'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <span
                        className={`h-2 w-2 rounded-full ${COLUMN_DOT_CLASS[statusId] || COLUMN_DOT_CLASS.todo}`}
                        aria-hidden="true"
                      />
                      <h3 className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F4F4F0]">
                        {STATUS_META[statusId].label}
                      </h3>
                    </div>
                    <span className="rounded-md border border-neutral-200 bg-white px-2 py-0.5 text-xs font-semibold tabular-nums text-neutral-700 dark:border-neutral-700 dark:bg-[#1A1A19] dark:text-neutral-200">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2.5">
                    {colTasks.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-neutral-300/80 px-3 py-8 text-center text-xs text-neutral-400 dark:border-neutral-700 dark:text-neutral-500">
                        Kosong — seret kartu ke sini atau ubah status dari kartu lain.
                      </div>
                    ) : (
                      colTasks.map(renderTaskCard)
                    )}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
      ) : (
        /* Tampilan List / Tabel (Tabel di Desktop, Kartu vertikal di HP) */
        <Card className="overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-[#F4F4F4] text-xs uppercase text-neutral-500 dark:border-neutral-800 dark:bg-[#141413] dark:text-neutral-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tugas</th>
                  <th className="px-4 py-3 font-semibold">Bobot</th>
                  <th className="px-4 py-3 font-semibold">Penanggung Jawab</th>
                  <th className="px-4 py-3 font-semibold">Tenggat</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800">
                {filteredTasks.map((task) => {
                  const owner = getMember(task.assigneeId);
                  const editable = canEditTask(task);
                  const overdue = isOverdue(task.dueDate, task.status);
                  return (
                    <tr
                      key={task.id}
                      className="transition-colors hover:bg-[#F4F4F4]/70 dark:hover:bg-[#242422]"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openTaskDetail(task.id)}
                          className="text-left font-semibold text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                        >
                          {task.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                          <span>{getProjectName(task.projectId)}</span>
                          {task.isBlocked && task.status !== 'done' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-medium text-[#BE123C] dark:bg-rose-950/70 dark:text-rose-300">
                              <ShieldAlert className="h-3 w-3" /> Blocker
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <WeightBadge weight={task.weight} />
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={owner?.name} role={owner?.role} size="sm" />
                          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-200">
                            {owner?.name || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <span
                          className={
                            overdue
                              ? 'font-semibold text-rose-600 dark:text-rose-400'
                              : 'text-neutral-600 dark:text-neutral-300'
                          }
                        >
                          {formatDateID(task.dueDate)}
                        </span>
                      </td>
                      <td className="px-4 py-3">
                        {editable ? (
                          <select
                            aria-label={`Status tugas ${task.title}`}
                            value={task.status}
                            onChange={(e) => moveTaskStatus(task.id, e.target.value)}
                            className="min-h-9 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                          >
                            <option value="todo">Todo</option>
                            <option value="in_progress">Dikerjakan</option>
                            <option value="in_review">Perlu Review</option>
                            {isLead && <option value="done">Selesai</option>}
                          </select>
                        ) : (
                          <StatusBadge status={task.status} />
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Versi HP untuk Mode List */}
          <div className="space-y-3 p-3 md:hidden">
            {filteredTasks.map(renderTaskCard)}
          </div>
        </Card>
      )}

      {/* Modal Tambah Tugas (+ Soft Guard Overload) */}
      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        defaultProjectId={selectedProjectId}
      />

      {/* Modal Tambah Proyek Baru */}
      <Modal
        open={projectModalOpen}
        onClose={() => {
          setProjectModalOpen(false);
          setProjError('');
        }}
        title="Buat Proyek Baru"
        subtitle="Tambahkan proyek lintas bidang baru ke ruang kerja SELARAS."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleCreateProject} className="space-y-4">
          <div>
            <label
              htmlFor="proj-name"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Nama Proyek *
            </label>
            <input
              id="proj-name"
              type="text"
              value={projName}
              onChange={(e) => {
                setProjName(e.target.value);
                if (projError) setProjError('');
              }}
              placeholder="Contoh: Kampanye Peluncuran Aplikasi Mobile"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="proj-tag"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Bidang / Label
              </label>
              <input
                id="proj-tag"
                type="text"
                value={projTag}
                onChange={(e) => setProjTag(e.target.value)}
                placeholder="Misal: Operasional / Event"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>

            <div>
              <label
                htmlFor="proj-deadline"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Target Tenggat *
              </label>
              <input
                id="proj-deadline"
                type="date"
                value={projDeadline}
                onChange={(e) => setProjDeadline(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="proj-desc"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Deskripsi Singkat
            </label>
            <textarea
              id="proj-desc"
              rows={2}
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              placeholder="Tujuan utama dan ruang lingkup proyek..."
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          {projError && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{projError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setProjectModalOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Proyek</Button>
          </div>
        </form>
      </Modal>

      {/* Dialog Konfirmasi Hapus Proyek */}
      <ConfirmDialog
        open={deleteProjOpen}
        onClose={() => setDeleteProjOpen(false)}
        onConfirm={() => activeProject && deleteProject(activeProject.id)}
        title="Hapus Proyek Ini?"
        message={`Proyek "${activeProject?.name || ''}" beserta seluruh tugas di dalamnya akan dihapus permanen.`}
        confirmLabel="Ya, Hapus Proyek"
        confirmVariant="danger"
      />
    </div>
  );
}