import { useEffect, useMemo, useRef, useState } from 'react';
import {
  CheckCircle2,
  LayoutGrid,
  List,
  ListChecks,
  Paperclip,
  Plus,
  RotateCcw,
  Search,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, isDueSoon, isOverdue } from '../utils/format.js';
import { getProjectProgress, STATUS_META, STATUS_ORDER } from '../utils/summary.js';
import {
  Avatar,
  Button,
  Card,
  EmptyState,
  OverdueBadge,
  ProgressBar,
  RoleNoticeBanner,
  StatusBadge,
} from '../components/ui/Primitives.jsx';
import { TaskFormModal } from '../components/tasks/TaskFormModal.jsx';

export function TugasPage({ selectedProjectId = 'all', onSelectProjectId, onNavigate }) {
  const {
    projects,
    members,
    tasks,
    activeUser,
    isLead,
    canManageTask,
    openTaskDetail,
    setTaskStatus,
  } = useWorkspace();

  const [viewMode, setViewMode] = useState('board'); // 'board' | 'list'
  const [mobileColumn, setMobileColumn] = useState('active');
  const [search, setSearch] = useState('');
  const [filterAssignee, setFilterAssignee] = useState('all');
  const [filterDue, setFilterDue] = useState('all'); // 'all' | 'overdue' | 'soon'
  const [onlyMine, setOnlyMine] = useState(false);

  const [draggedTaskId, setDraggedTaskId] = useState(null);
  const [dragOverCol, setDragOverCol] = useState(null);
  const [taskModalOpen, setTaskModalOpen] = useState(false);

  const searchRef = useRef(null);
  const viewTabRefs = useRef({});

  useEffect(() => {
    const onKeyDown = (e) => {
      if (document.querySelector('[role="dialog"]')) return;
      const tag = document.activeElement?.tagName;
      if (e.key === '/' && tag !== 'INPUT' && tag !== 'TEXTAREA' && tag !== 'SELECT') {
        e.preventDefault();
        searchRef.current?.focus();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  useEffect(() => {
    if (selectedProjectId !== 'all' && !projects.some((p) => p.id === selectedProjectId)) {
      onSelectProjectId('all');
    }
  }, [projects, selectedProjectId, onSelectProjectId]);

  const validFilterAssignee = useMemo(() => {
    if (filterAssignee === 'all') return 'all';
    return members.some((m) => m.id === filterAssignee) ? filterAssignee : 'all';
  }, [filterAssignee, members]);

  const activeProject =
    selectedProjectId === 'all'
      ? null
      : projects.find((p) => p.id === selectedProjectId) || null;

  const filteredTasks = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tasks.filter((t) => {
      if (selectedProjectId !== 'all' && t.projectId !== selectedProjectId) return false;
      if (validFilterAssignee !== 'all' && t.assigneeId !== validFilterAssignee) return false;
      if (onlyMine && t.assigneeId !== activeUser?.id) return false;
      if (filterDue === 'overdue' && !isOverdue(t.dueDate, t.status)) return false;
      if (filterDue === 'soon' && !isDueSoon(t.dueDate, t.status, 3)) return false;
      if (q) {
        const hay = `${t.title} ${t.description || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [tasks, selectedProjectId, validFilterAssignee, filterDue, onlyMine, search, activeUser]);

  const hasActiveFilters =
    Boolean(search.trim()) ||
    validFilterAssignee !== 'all' ||
    filterDue !== 'all' ||
    onlyMine ||
    selectedProjectId !== 'all';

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

  const handleViewTabKeyDown = (e) => {
    if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
    e.preventDefault();
    const nextMode = viewMode === 'board' ? 'list' : 'board';
    setViewMode(nextMode);
    viewTabRefs.current[nextMode]?.focus();
  };

  const resetFilters = () => {
    setSearch('');
    setFilterAssignee('all');
    setFilterDue('all');
    setOnlyMine(false);
    onSelectProjectId('all');
  };

  const getMember = (id) => members.find((m) => m.id === id);
  const getProjectName = (id) => projects.find((p) => p.id === id)?.name || 'Proyek';

  const handleDropOnColumn = (e, statusId) => {
    e.preventDefault();
    const id = e.dataTransfer.getData('text/plain') || draggedTaskId;
    setDragOverCol(null);
    setDraggedTaskId(null);
    if (id) setTaskStatus(id, statusId);
  };

  const renderTaskCard = (task) => {
    const owner = getMember(task.assigneeId);
    const overdue = isOverdue(task.dueDate, task.status);
    const isMine = task.assigneeId === activeUser?.id;
    const canManage = canManageTask(task);
    const isDone = task.status === 'done';
    const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
    const subtasksDone = subtasks.filter((s) => s.done).length;
    const attachments = Array.isArray(task.attachments) ? task.attachments : [];

    const cardSurfaceClass = overdue
      ? 'border-[#1F1F1F] bg-[#1F1F1F] text-white hover:border-neutral-500 dark:border-neutral-600 dark:bg-[#282825] dark:hover:border-neutral-400'
      : isDone
        ? 'border-neutral-200/90 bg-white/60 hover:bg-white/90 hover:border-neutral-400 dark:border-neutral-800 dark:bg-[#191918]/55 dark:hover:bg-[#191918]/85 dark:hover:border-neutral-600'
        : 'border-neutral-200/80 bg-white hover:border-neutral-400 dark:border-neutral-800 dark:bg-[#191918] dark:hover:border-neutral-600';

    return (
      <article
        key={task.id}
        draggable={canManage}
        onDragStart={(e) => {
          if (!canManage) {
            e.preventDefault();
            return;
          }
          setDraggedTaskId(task.id);
          e.dataTransfer.setData('text/plain', task.id);
          e.dataTransfer.effectAllowed = 'move';
        }}
        onDragEnd={() => {
          setDraggedTaskId(null);
          setDragOverCol(null);
        }}
        className={`group rounded-2xl border p-4 transition-all duration-150 hover:-translate-y-0.5 ${cardSurfaceClass} ${
          draggedTaskId === task.id ? 'opacity-50' : ''
        }`}
      >
        {(overdue || isMine) && (
          <div className="mb-2 flex flex-wrap items-center gap-1.5">
            {overdue && <OverdueBadge inverted />}
            {isMine && (
              <span
                className={`rounded-full px-2 py-0.5 text-[10px] font-medium ${
                  overdue
                    ? 'bg-white/15 text-white'
                    : 'bg-[#F6F7ED] text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]'
                }`}
              >
                Tugas Anda
              </span>
            )}
          </div>
        )}

        <button
          type="button"
          onClick={() => openTaskDetail(task.id)}
          className={`block w-full text-left text-sm font-semibold leading-snug hover:underline cursor-pointer ${
            overdue ? 'text-white' : 'text-[#1F1F1F] dark:text-[#F6F7ED]'
          }`}
        >
          {task.title}
        </button>

        {selectedProjectId === 'all' && (
          <p
            className={`mt-1 truncate text-[11px] font-medium ${
              overdue ? 'text-neutral-300' : 'text-neutral-500 dark:text-neutral-400'
            }`}
          >
            {getProjectName(task.projectId)}
          </p>
        )}

        {(subtasks.length > 0 || attachments.length > 0) && (
          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            {subtasks.length > 0 && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                  overdue
                    ? 'bg-white/10 text-neutral-200'
                    : 'bg-[#F4F4F4] text-neutral-600 dark:bg-[#242422] dark:text-neutral-300'
                }`}
                title={`${subtasksDone} dari ${subtasks.length} sub-tugas selesai`}
              >
                <ListChecks className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>
                  {subtasksDone}/{subtasks.length} langkah
                </span>
              </span>
            )}
            {attachments.length > 0 && (
              <span
                className={`inline-flex items-center gap-1 rounded-md px-2 py-0.5 text-[11px] font-medium tabular-nums ${
                  overdue
                    ? 'bg-white/10 text-neutral-200'
                    : 'bg-[#F4F4F4] text-neutral-600 dark:bg-[#242422] dark:text-neutral-300'
                }`}
                title={`${attachments.length} lampiran hasil tugas`}
              >
                <Paperclip className="h-3 w-3 shrink-0" aria-hidden="true" />
                <span>{attachments.length} lampiran</span>
              </span>
            )}
          </div>
        )}

        <div
          className={`mt-3.5 flex items-center justify-between gap-2 border-t pt-3 ${
            overdue ? 'border-neutral-700' : 'border-neutral-200/70 dark:border-neutral-800'
          }`}
        >
          <div className="flex min-w-0 items-center gap-2">
            <Avatar name={owner?.name} highlight={isMine} size="sm" />
            <div className="min-w-0">
              <p
                className={`truncate text-xs font-medium ${
                  overdue ? 'text-neutral-200' : 'text-neutral-700 dark:text-neutral-200'
                }`}
              >
                {owner?.name?.split(' ')[0] || '-'}
              </p>
              <p
                className={`text-[11px] tabular-nums ${
                  overdue ? 'text-rose-300' : 'text-neutral-500 dark:text-neutral-400'
                }`}
              >
                {formatDateID(task.dueDate)}
              </p>
            </div>
          </div>

          {canManage ? (
            <button
              type="button"
              onClick={() => setTaskStatus(task.id, isDone ? 'active' : 'done')}
              className={`inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition cursor-pointer ${
                overdue
                  ? 'border-neutral-600 bg-[#2C2C2A] text-white hover:bg-[#383835]'
                  : isDone
                    ? 'border-neutral-200 bg-white text-neutral-700 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-200'
                    : 'border-neutral-200 bg-[#F4F4F4] text-[#1F1F1F] hover:bg-neutral-200/80 dark:border-neutral-700 dark:bg-[#242422] dark:text-[#F6F7ED]'
              }`}
            >
              {isDone ? (
                <>
                  <RotateCcw className="h-3 w-3" aria-hidden="true" />
                  <span>Aktifkan</span>
                </>
              ) : (
                <>
                  <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                  <span>Selesai</span>
                </>
              )}
            </button>
          ) : (
            <button
              type="button"
              onClick={() => openTaskDetail(task.id)}
              className={`inline-flex min-h-8 shrink-0 items-center rounded-lg border px-2.5 text-[11px] font-medium transition cursor-pointer ${
                overdue
                  ? 'border-neutral-600 bg-[#2C2C2A] text-neutral-200 hover:bg-[#383835]'
                  : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300'
              }`}
            >
              Detail
            </button>
          )}
        </div>
      </article>
    );
  };

  return (
    <div className="space-y-5">
      {/* Header + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
            {activeProject ? activeProject.name : 'Semua Tugas'}
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            {isLead
              ? 'Seret kartu atau klik tombol untuk memindahkan tugas antara Aktif dan Selesai.'
              : 'Kelola tugas milik Anda atau buka tugas rekan lain untuk berdiskusi di komentar.'}
          </p>
        </div>

        {isLead && (
          <Button onClick={() => setTaskModalOpen(true)} disabled={projects.length === 0} className="shrink-0">
            <Plus className="h-4 w-4" aria-hidden="true" />
            <span>Tugas Baru</span>
          </Button>
        )}
      </div>

      {!isLead && (
        <RoleNoticeBanner>
          <strong>Mode Anggota:</strong> Anda dapat mengubah status, mengisi sub-tugas, dan mengunggah lampiran pada tugas milik Anda sendiri. Pengalihan tugas diatur oleh <strong>Lead</strong> (bila berhalangan, tulis di komentar), dan tugas rekan lain tetap bisa dibaca serta dikomentari.
        </RoleNoticeBanner>
      )}

      {/* Info Ringkas Proyek Terpilih */}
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

                <div className="flex flex-col gap-2 sm:min-w-[240px]">
                  <div className="flex justify-between text-xs font-semibold">
                    <span className="text-neutral-700 dark:text-neutral-200">Progres Proyek</span>
                    <span className="text-[#1F1F1F] tabular-nums dark:text-[#F6F7ED]">
                      {prog.done}/{prog.total} ({prog.percent}%)
                    </span>
                  </div>
                  <ProgressBar percent={prog.percent} label="Progres proyek" />
                  <button
                    type="button"
                    onClick={() => onSelectProjectId('all')}
                    className="self-end text-[11px] font-medium text-neutral-600 hover:text-[#1F1F1F] hover:underline dark:text-neutral-400 dark:hover:text-[#F6F7ED] cursor-pointer"
                  >
                    Tampilkan semua proyek
                  </button>
                </div>
              </div>
            );
          })()}
        </Card>
      )}

      {/* Toolbar Pencarian, Filter & Toggle Papan ↔ Daftar */}
      <Card className="p-3.5">
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-1 flex-wrap items-center gap-2">
            <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <label htmlFor="v2-task-search" className="sr-only">
                Cari tugas
              </label>
              <input
                ref={searchRef}
                id="v2-task-search"
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari tugas... (tekan /)"
                className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/80 pr-3 pl-9 text-xs font-medium text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>

            <label htmlFor="v2-filter-project" className="sr-only">
              Filter proyek
            </label>
            <select
              id="v2-filter-project"
              value={selectedProjectId}
              onChange={(e) => onSelectProjectId(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] sm:w-auto sm:max-w-[190px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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

            <label htmlFor="v2-filter-assignee" className="sr-only">
              Filter anggota
            </label>
            <select
              id="v2-filter-assignee"
              value={validFilterAssignee}
              onChange={(e) => handleAssigneeChange(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] sm:w-auto sm:max-w-[190px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Anggota</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>

            <label htmlFor="v2-filter-due" className="sr-only">
              Filter tenggat waktu
            </label>
            <select
              id="v2-filter-due"
              value={filterDue}
              onChange={(e) => setFilterDue(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 text-xs font-medium text-[#1F1F1F] sm:w-auto sm:max-w-[190px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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

          <div
            className="inline-flex self-start rounded-xl border border-neutral-200 bg-[#F4F4F4] p-1 lg:self-auto dark:border-neutral-800 dark:bg-[#141413]"
            role="tablist"
            aria-label="Pilih mode tampilan"
          >
            <button
              ref={(el) => {
                viewTabRefs.current.board = el;
              }}
              id="tugas-tab-board"
              type="button"
              role="tab"
              aria-selected={viewMode === 'board'}
              aria-controls="tugas-panel-board"
              tabIndex={viewMode === 'board' ? 0 : -1}
              onClick={() => setViewMode('board')}
              onKeyDown={handleViewTabKeyDown}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs transition cursor-pointer ${
                viewMode === 'board'
                  ? 'bg-white font-semibold text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]'
                  : 'font-medium text-neutral-600 hover:text-[#1F1F1F] dark:text-neutral-400'
              }`}
            >
              <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Papan</span>
            </button>
            <button
              ref={(el) => {
                viewTabRefs.current.list = el;
              }}
              id="tugas-tab-list"
              type="button"
              role="tab"
              aria-selected={viewMode === 'list'}
              aria-controls="tugas-panel-list"
              tabIndex={viewMode === 'list' ? 0 : -1}
              onClick={() => setViewMode('list')}
              onKeyDown={handleViewTabKeyDown}
              className={`inline-flex min-h-9 items-center gap-1.5 rounded-lg px-3 text-xs transition cursor-pointer ${
                viewMode === 'list'
                  ? 'bg-white font-semibold text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]'
                  : 'font-medium text-neutral-600 hover:text-[#1F1F1F] dark:text-neutral-400'
              }`}
            >
              <List className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Daftar</span>
            </button>
          </div>
        </div>
      </Card>

      {/* Konten Utama */}
      {filteredTasks.length === 0 ? (
        <EmptyState
          title="Belum ada tugas yang cocok"
          description={
            projects.length === 0
              ? 'Buat proyek terlebih dahulu di menu Proyek sebelum menambahkan tugas.'
              : hasActiveFilters
                ? 'Coba ubah atau reset filter pencarian di atas.'
                : 'Klik tombol "Tugas Baru" untuk menambahkan tugas pertama.'
          }
          action={
            hasActiveFilters ? (
              <Button size="sm" variant="secondary" onClick={resetFilters}>
                Reset Filter
              </Button>
            ) : projects.length === 0 ? (
              <Button size="sm" onClick={() => onNavigate('proyek')}>
                Buka Menu Proyek
              </Button>
            ) : (
              <Button size="sm" onClick={() => setTaskModalOpen(true)}>
                Buat Tugas Baru
              </Button>
            )
          }
        />
      ) : viewMode === 'board' ? (
        <div
          id="tugas-panel-board"
          role="tabpanel"
          aria-labelledby="tugas-tab-board"
          className="space-y-4"
        >
          <div
            className="grid grid-cols-2 gap-1.5 rounded-xl border border-neutral-200 bg-white p-1 md:hidden dark:border-neutral-800 dark:bg-[#191918]"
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
                  className={`min-h-10 rounded-lg px-2 py-1.5 text-xs transition cursor-pointer ${
                    active
                      ? 'bg-[#1F1F1F] font-semibold text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                      : 'font-medium text-neutral-600 dark:text-neutral-300'
                  }`}
                >
                  {STATUS_META[statusId].label} ({count})
                </button>
              );
            })}
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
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
                  onDragLeave={(e) => {
                    if (!e.currentTarget.contains(e.relatedTarget)) {
                      setDragOverCol(null);
                    }
                  }}
                  onDrop={(e) => handleDropOnColumn(e, statusId)}
                  className={`flex flex-col rounded-2xl border p-3.5 transition ${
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
                        className={`h-2 w-2 rounded-full ${
                          statusId === 'done'
                            ? 'bg-emerald-500 dark:bg-emerald-400'
                            : 'bg-[#1F1F1F] dark:bg-[#F6F7ED]'
                        }`}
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
                      <div className="rounded-xl border border-dashed border-neutral-300/80 px-3 py-8 text-center text-xs text-neutral-600 dark:border-neutral-700 dark:text-neutral-400">
                        Kosong — seret tugas ke sini atau klik tombol status pada kartu.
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
        <div id="tugas-panel-list" role="tabpanel" aria-labelledby="tugas-tab-list">
          <Card className="overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-neutral-200 bg-[#F4F4F4] text-xs uppercase text-neutral-600 dark:border-neutral-800 dark:bg-[#141413] dark:text-neutral-400">
                <tr>
                  <th className="px-4 py-3 font-semibold">Tugas</th>
                  <th className="px-4 py-3 font-semibold">Penanggung Jawab</th>
                  <th className="px-4 py-3 font-semibold">Tenggat</th>
                  <th className="px-4 py-3 font-semibold">Status</th>
                  <th className="px-4 py-3 text-right font-semibold">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-neutral-200/70 dark:divide-neutral-800">
                {filteredTasks.map((task) => {
                  const owner = getMember(task.assigneeId);
                  const overdue = isOverdue(task.dueDate, task.status);
                  const isDone = task.status === 'done';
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
                        <div className="mt-0.5 flex flex-wrap items-center gap-2 text-xs text-neutral-500 dark:text-neutral-400">
                          <span>{getProjectName(task.projectId)}</span>
                          {Array.isArray(task.subtasks) && task.subtasks.length > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              · <ListChecks className="h-3 w-3" aria-hidden="true" />
                              {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}
                            </span>
                          )}
                          {Array.isArray(task.attachments) && task.attachments.length > 0 && (
                            <span className="inline-flex items-center gap-1 tabular-nums">
                              · <Paperclip className="h-3 w-3" aria-hidden="true" />
                              {task.attachments.length}
                            </span>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Avatar name={owner?.name} highlight={owner?.id === activeUser?.id} size="sm" />
                          <span className="text-xs font-medium text-neutral-700 dark:text-neutral-200">
                            {owner?.name || '-'}
                          </span>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums">
                        <div className="flex flex-wrap items-center gap-2">
                          <span
                            className={
                              overdue
                                ? 'font-semibold text-[#BE123C] dark:text-rose-400'
                                : 'text-neutral-600 dark:text-neutral-300'
                            }
                          >
                            {formatDateID(task.dueDate)}
                          </span>
                          {overdue && <OverdueBadge />}
                        </div>
                      </td>
                      <td className="px-4 py-3">
                        <StatusBadge status={task.status} />
                      </td>
                      <td className="px-4 py-3 text-right">
                        {canManageTask(task) ? (
                          <Button
                            size="sm"
                            variant="secondary"
                            onClick={() => setTaskStatus(task.id, isDone ? 'active' : 'done')}
                          >
                            {isDone ? 'Aktifkan' : 'Tandai Selesai'}
                          </Button>
                        ) : (
                          <Button
                            size="sm"
                            variant="ghost"
                            onClick={() => openTaskDetail(task.id)}
                          >
                            Detail
                          </Button>
                        )}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          <div className="space-y-3 p-3 md:hidden">{filteredTasks.map(renderTaskCard)}</div>
          </Card>
        </div>
      )}

      <TaskFormModal
        open={taskModalOpen}
        onClose={() => setTaskModalOpen(false)}
        defaultProjectId={selectedProjectId}
      />
    </div>
  );
}
