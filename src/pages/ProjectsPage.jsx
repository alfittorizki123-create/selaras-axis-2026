import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Calendar,
  CheckSquare,
  FolderKanban,
  GripVertical,
  LayoutGrid,
  List,
  Lock,
  Plus,
  RotateCcw,
  Search,
  ShieldAlert,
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

  const hasActiveFilters =
    Boolean(search.trim()) ||
    filterAssignee !== 'all' ||
    filterWeight !== 'all' ||
    onlyBlocked ||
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
        className={`group rounded-2xl border bg-white p-3.5 shadow-xs transition dark:bg-slate-800 ${
          task.isBlocked && task.status !== 'done'
            ? 'border-rose-300 dark:border-rose-800'
            : 'border-slate-200/90 hover:border-teal-300 dark:border-slate-700/80 dark:hover:border-teal-700'
        } ${draggedTaskId === task.id ? 'opacity-50' : ''}`}
      >
        {/* Baris atas: badge penting + pegangan drag */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex flex-wrap items-center gap-1.5">
            <WeightBadge weight={task.weight} />
            {isMine && !isLead && (
              <span className="rounded-full bg-teal-50 px-2 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                Tugas Anda
              </span>
            )}
            {task.isBlocked && task.status !== 'done' && (
              <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
                <ShieldAlert className="h-3 w-3" /> Blocker
              </span>
            )}
          </div>
          {editable && (
            <GripVertical
              className="hidden h-4 w-4 shrink-0 text-slate-300 group-hover:text-slate-500 xl:block dark:text-slate-600"
              aria-hidden="true"
            />
          )}
        </div>

        {/* Judul (klik buka Panel Detail Tugas) */}
        <button
          type="button"
          onClick={() => openTaskDetail(task.id)}
          className="mt-2 block w-full text-left text-sm font-bold leading-snug text-slate-900 hover:text-teal-700 dark:text-slate-100 dark:hover:text-teal-400 cursor-pointer"
        >
          {task.title}
        </button>

        {selectedProjectId === 'all' && (
          <p className="mt-1 truncate text-[11px] font-medium text-slate-500 dark:text-slate-400">
            {getProjectName(task.projectId)}
          </p>
        )}

        {/* Info ringkas: subtask + tenggat */}
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 dark:text-slate-400">
          <span className="inline-flex items-center gap-1">
            <CheckSquare className="h-3.5 w-3.5" aria-hidden="true" />
            <span>
              {doneSub}/{task.subtasks.length}
            </span>
          </span>
          <span
            className={`inline-flex items-center gap-1 font-medium ${
              overdue ? 'font-bold text-rose-600 dark:text-rose-400' : ''
            }`}
          >
            <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{formatDateID(task.dueDate)}</span>
          </span>
        </div>

        {/* Baris bawah: Assignee + Pindah Status ramah Keyboard & HP */}
        <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5 dark:border-slate-700/70">
          <div className="flex min-w-0 items-center gap-1.5">
            <Avatar name={owner?.name} role={owner?.role} size="sm" />
            <span className="truncate text-xs font-medium text-slate-700 dark:text-slate-300">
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
                className="min-h-8 rounded-lg border border-slate-200 bg-slate-50 px-2 text-[11px] font-semibold text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
              >
                <option value="todo">Todo</option>
                <option value="in_progress">Dikerjakan</option>
                <option value="in_review">Perlu Review</option>
                {isLead && <option value="done">Selesai</option>}
              </select>
            </div>
          ) : (
            <span className="text-[11px] font-medium text-slate-400 dark:text-slate-500">
              Lihat detail →
            </span>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Baris 1: Pemilih Proyek + Tombol Aksi Utama (1 Primary CTA Teal) */}
      <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
        <div className="flex flex-wrap items-center gap-2" role="tablist" aria-label="Pilih proyek">
          <button
            type="button"
            role="tab"
            aria-selected={selectedProjectId === 'all'}
            onClick={() => setSelectedProjectId('all')}
            className={`min-h-10 rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
              selectedProjectId === 'all'
                ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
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
                className={`min-h-10 rounded-xl px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                  active
                    ? 'bg-teal-700 text-white shadow-xs dark:bg-teal-600'
                    : 'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200'
                }`}
              >
                <span>{proj.name}</span>
                <span
                  className={`ml-1.5 rounded-md px-1.5 py-0.5 text-[10px] ${
                    active
                      ? 'bg-teal-800/70 text-teal-50'
                      : 'bg-slate-100 text-slate-600 dark:bg-slate-700 dark:text-slate-300'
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
            <span className="inline-flex items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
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
                    <span className="rounded-full bg-teal-50 px-2.5 py-0.5 text-[11px] font-bold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300">
                      {activeProject.categoryTag}
                    </span>
                    <span className="text-xs text-slate-500 dark:text-slate-400">
                      Tenggat proyek: {formatDateID(activeProject.deadline)}
                    </span>
                  </div>
                  <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">
                    {activeProject.description || 'Belum ada deskripsi proyek.'}
                  </p>
                </div>

                <div className="flex items-center gap-4 sm:min-w-[230px]">
                  <div className="flex-1">
                    <div className="flex justify-between text-xs font-bold">
                      <span className="text-slate-700 dark:text-slate-200">Progres Proyek</span>
                      <span className="text-teal-700 dark:text-teal-400">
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
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-xl text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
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

      {/* Baris 2: Toolbar Pencarian (/), Filter & Toggle Board ↔ List */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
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
                className="min-h-10 w-full rounded-xl border border-slate-200 bg-slate-50 pr-3 pl-9 text-xs font-medium text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <label htmlFor="filter-assignee" className="sr-only">
              Filter anggota
            </label>
            <select
              id="filter-assignee"
              value={filterAssignee}
              onChange={(e) => setFilterAssignee(e.target.value)}
              className="min-h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
              className="min-h-10 rounded-xl border border-slate-200 bg-white px-2.5 text-xs font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-200"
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
              className={`min-h-10 inline-flex items-center gap-1.5 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                onlyBlocked
                  ? 'border-rose-300 bg-rose-50 text-rose-700 dark:border-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
              }`}
            >
              <ShieldAlert className="h-3.5 w-3.5" />
              <span>Blocker</span>
            </button>

            {!isLead && (
              <button
                type="button"
                aria-pressed={onlyMine}
                onClick={() => setOnlyMine((prev) => !prev)}
                className={`min-h-10 rounded-xl border px-3 text-xs font-semibold transition cursor-pointer ${
                  onlyMine
                    ? 'border-teal-500 bg-teal-50 text-teal-800 dark:border-teal-500 dark:bg-teal-950/70 dark:text-teal-200'
                    : 'border-slate-200 bg-white text-slate-600 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-300'
                }`}
              >
                Tugas Saya
              </button>
            )}

            {hasActiveFilters && (
              <Button size="sm" variant="ghost" onClick={resetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                <span>Reset Filter</span>
              </Button>
            )}
          </div>

          {/* Toggle Board ↔ List */}
          <div
            className="inline-flex self-start rounded-xl border border-slate-200 bg-slate-100 p-1 lg:self-auto dark:border-slate-700 dark:bg-slate-900"
            role="group"
            aria-label="Pilih mode tampilan"
          >
            <button
              type="button"
              onClick={() => setViewMode('board')}
              aria-pressed={viewMode === 'board'}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" />
              <span>Board</span>
            </button>
            <button
              type="button"
              onClick={() => setViewMode('list')}
              aria-pressed={viewMode === 'list'}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white text-teal-800 shadow-xs dark:bg-slate-800 dark:text-teal-300'
                  : 'text-slate-600 hover:text-slate-900 dark:text-slate-400'
              }`}
            >
              <List className="h-3.5 w-3.5" />
              <span>List</span>
            </button>
          </div>
        </div>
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
            className="grid grid-cols-4 gap-1.5 rounded-xl border border-slate-200 bg-white p-1 md:hidden dark:border-slate-700 dark:bg-slate-800"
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
                  className={`min-h-10 rounded-lg px-1.5 py-1.5 text-[11px] font-bold transition cursor-pointer ${
                    active
                      ? 'bg-teal-700 text-white dark:bg-teal-600'
                      : 'text-slate-600 dark:text-slate-300'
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
                      ? 'border-teal-500 bg-teal-50/60 dark:border-teal-400 dark:bg-teal-950/35'
                      : 'border-slate-200/80 bg-slate-100/70 dark:border-slate-800 dark:bg-slate-900/50'
                  }`}
                >
                  <div className="mb-3 flex items-center justify-between px-1">
                    <StatusBadge status={statusId} />
                    <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-slate-600 shadow-2xs dark:bg-slate-800 dark:text-slate-300">
                      {colTasks.length}
                    </span>
                  </div>

                  <div className="flex-1 space-y-2.5">
                    {colTasks.length === 0 ? (
                      <div className="rounded-xl border border-dashed border-slate-300/80 px-3 py-8 text-center text-xs text-slate-400 dark:border-slate-700 dark:text-slate-500">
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
              <thead className="border-b border-slate-200 bg-slate-50 text-xs uppercase text-slate-500 dark:border-slate-700 dark:bg-slate-900/60 dark:text-slate-400">
                <tr>
                  <th className="px-4 py-3 font-bold">Tugas</th>
                  <th className="px-4 py-3 font-bold">Bobot</th>
                  <th className="px-4 py-3 font-bold">Penanggung Jawab</th>
                  <th className="px-4 py-3 font-bold">Tenggat</th>
                  <th className="px-4 py-3 font-bold">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100 dark:divide-slate-700/70">
                {filteredTasks.map((task) => {
                  const owner = getMember(task.assigneeId);
                  const editable = canEditTask(task);
                  const overdue = isOverdue(task.dueDate, task.status);
                  return (
                    <tr
                      key={task.id}
                      className="transition hover:bg-slate-50/80 dark:hover:bg-slate-700/30"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => openTaskDetail(task.id)}
                          className="text-left font-bold text-slate-900 hover:text-teal-700 hover:underline dark:text-slate-100 dark:hover:text-teal-400 cursor-pointer"
                        >
                          {task.title}
                        </button>
                        <div className="mt-1 flex flex-wrap items-center gap-2 text-xs text-slate-500 dark:text-slate-400">
                          <span>{getProjectName(task.projectId)}</span>
                          {task.isBlocked && task.status !== 'done' && (
                            <span className="inline-flex items-center gap-1 rounded-full bg-rose-100 px-2 py-0.5 text-[10px] font-bold text-rose-700 dark:bg-rose-950 dark:text-rose-300">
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
                          <span className="text-xs font-semibold text-slate-700 dark:text-slate-200">
                            {owner?.name || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        <span
                          className={
                            overdue
                              ? 'font-bold text-rose-600 dark:text-rose-400'
                              : 'text-slate-600 dark:text-slate-300'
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
                            className="min-h-9 rounded-lg border border-slate-200 bg-white px-2.5 text-xs font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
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
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="proj-tag"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Bidang / Label
              </label>
              <input
                id="proj-tag"
                type="text"
                value={projTag}
                onChange={(e) => setProjTag(e.target.value)}
                placeholder="Misal: Operasional / Event"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>

            <div>
              <label
                htmlFor="proj-deadline"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Target Tenggat *
              </label>
              <input
                id="proj-deadline"
                type="date"
                value={projDeadline}
                onChange={(e) => setProjDeadline(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="proj-desc"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Deskripsi Singkat
            </label>
            <textarea
              id="proj-desc"
              rows={2}
              value={projDesc}
              onChange={(e) => setProjDesc(e.target.value)}
              placeholder="Tujuan utama dan ruang lingkup proyek..."
              className="mt-1.5 w-full rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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