import { useEffect, useState } from 'react';
import {
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  ListChecks,
  MessageSquare,
  Pencil,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  X,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../../utils/format.js';
import { playSfx } from '../../utils/soundFx.js';
import {
  Avatar,
  Button,
  OverdueBadge,
  ProgressBar,
  ProjectDot,
  StatusBadge,
} from '../ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../ui/Modal.jsx';
import { ReassignTaskModal } from './ReassignTaskModal.jsx';

export function TaskDetailDrawer() {
  const {
    tasks,
    projects,
    members,
    activeUser,
    selectedTaskId,
    closeTaskDetail,
    setTaskStatus,
    updateTaskInfo,
    addComment,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    deleteTask,
  } = useWorkspace();

  const task = tasks.find((t) => t.id === selectedTaskId) || null;
  const project = task ? projects.find((p) => p.id === task.projectId) : null;
  const assignee = task ? members.find((m) => m.id === task.assigneeId) : null;

  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');
  const [subtaskText, setSubtaskText] = useState('');
  const [subtaskError, setSubtaskError] = useState('');
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [reassignModalOpen, setReassignModalOpen] = useState(false);

  const [isEditing, setIsEditing] = useState(false);
  const [editTitle, setEditTitle] = useState('');
  const [editDesc, setEditDesc] = useState('');
  const [editProjectId, setEditProjectId] = useState('');
  const [editDueDate, setEditDueDate] = useState('');
  const [editError, setEditError] = useState('');

  useEffect(() => {
    setCommentText('');
    setCommentError('');
    setSubtaskText('');
    setSubtaskError('');
    setDeleteConfirmOpen(false);
    setReassignModalOpen(false);
    setIsEditing(false);
    setEditError('');
  }, [selectedTaskId]);

  if (!task) return null;

  const openEditMode = () => {
    setEditTitle(task.title);
    setEditDesc(task.description || '');
    setEditProjectId(task.projectId);
    setEditDueDate(task.dueDate);
    setEditError('');
    setIsEditing(true);
  };

  const overdue = isOverdue(task.dueDate, task.status);
  const isDone = task.status === 'done';
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const subtasksDone = subtasks.filter((s) => s.done).length;
  const subtaskPercent =
    subtasks.length === 0 ? 0 : Math.round((subtasksDone / subtasks.length) * 100);

  const handleToggleSubtask = (item) => {
    toggleSubtask(task.id, item.id);
    playSfx(item.done ? 'tick' : 'complete');
  };

  const handleTaskStatusChange = (nextStatus) => {
    setTaskStatus(task.id, nextStatus);
    playSfx(nextStatus === 'done' ? 'complete' : 'tick');
  };

  const handleAddSubtask = (e) => {
    e.preventDefault();
    const res = addSubtask(task.id, subtaskText);
    if (!res.ok) {
      setSubtaskError(res.error || 'Langkah sub-tugas terlalu singkat.');
      return;
    }
    setSubtaskText('');
    setSubtaskError('');
  };

  const handleAddComment = (e) => {
    e.preventDefault();
    const res = addComment(task.id, commentText);
    if (!res.ok) {
      setCommentError(res.error || 'Komentar terlalu singkat.');
      return;
    }
    setCommentText('');
    setCommentError('');
  };

  const handleSaveEdit = (e) => {
    e.preventDefault();
    if (editTitle.trim().length < 3) {
      setEditError('Judul tugas minimal 3 karakter.');
      return;
    }
    if (!editDueDate) {
      setEditError('Tenggat waktu wajib diisi.');
      return;
    }
    const res = updateTaskInfo(task.id, {
      projectId: editProjectId,
      title: editTitle,
      description: editDesc,
      assigneeId: task.assigneeId,
      dueDate: editDueDate,
    });
    if (res.ok) {
      setIsEditing(false);
      setEditError('');
    }
  };

  return (
    <>
      <Modal
        open={Boolean(task)}
        onClose={closeTaskDetail}
        title={task.title}
        subtitle={project ? `${project.name} • ${project.categoryTag}` : 'Detail Tugas'}
        variant="drawer"
      >
        <div className="space-y-5">
          {/* Status & Tenggat */}
          <div className="flex flex-wrap items-center gap-2">
            {project && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-[#F6F7ED] px-2.5 py-0.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#242422] dark:text-[#F6F7ED]">
                <ProjectDot projectId={task.projectId} />
                <span className="truncate max-w-[180px]">{project.name}</span>
              </span>
            )}
            <StatusBadge status={task.status} />
            {overdue ? (
              <OverdueBadge />
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F4] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-neutral-700 dark:bg-[#242422] dark:text-neutral-200">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{formatDateID(task.dueDate)}</span>
              </span>
            )}
          </div>

          {/* Mode Edit atau Tampilan Deskripsi */}
          {isEditing ? (
            <form
              onSubmit={handleSaveEdit}
              noValidate
              className="space-y-3 rounded-xl border border-neutral-200 bg-[#F4F4F4]/60 p-3.5 dark:border-neutral-800 dark:bg-[#141413]"
            >
              <div>
                <label
                  htmlFor="edit-task-title"
                  className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
                >
                  Judul Tugas *
                </label>
                <input
                  id="edit-task-title"
                  type="text"
                  value={editTitle}
                  aria-invalid={Boolean(editError)}
                  aria-describedby={editError ? 'edit-task-error' : undefined}
                  onChange={(e) => {
                    setEditTitle(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="mt-1 min-h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                />
              </div>

              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="edit-task-proj"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
                  >
                    Proyek
                  </label>
                  <select
                    id="edit-task-proj"
                    value={editProjectId}
                    onChange={(e) => setEditProjectId(e.target.value)}
                    className="mt-1 min-h-10 w-full rounded-xl border border-neutral-200 bg-white px-2.5 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                  >
                    {projects.map((p) => (
                      <option key={p.id} value={p.id}>
                        {p.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label
                    htmlFor="edit-task-due"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
                  >
                    Tenggat
                  </label>
                  <input
                    id="edit-task-due"
                    type="date"
                    value={editDueDate}
                    aria-invalid={Boolean(editError && !editDueDate)}
                    aria-describedby={editError ? 'edit-task-error' : undefined}
                    onChange={(e) => {
                      setEditDueDate(e.target.value);
                      if (editError) setEditError('');
                    }}
                    className="mt-1 min-h-10 w-full rounded-xl border border-neutral-200 bg-white px-2.5 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                  />
                </div>
              </div>

              <div>
                <label
                  htmlFor="edit-task-desc"
                  className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
                >
                  Deskripsi
                </label>
                <textarea
                  id="edit-task-desc"
                  rows={2}
                  value={editDesc}
                  onChange={(e) => setEditDesc(e.target.value)}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                />
              </div>

              {editError && (
                <p
                  id="edit-task-error"
                  role="alert"
                  className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
                >
                  {editError}
                </p>
              )}

              <div className="flex justify-end gap-2">
                <Button size="sm" variant="secondary" onClick={() => setIsEditing(false)}>
                  Batal
                </Button>
                <Button size="sm" type="submit">
                  Simpan Perubahan
                </Button>
              </div>
            </form>
          ) : (
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              {task.description || 'Belum ada deskripsi untuk tugas ini.'}
            </p>
          )}

          {/* Penanggung Jawab */}
          <div className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <Avatar name={assignee?.name} highlight={assignee?.id === activeUser?.id} />
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Penanggung Jawab
                  </p>
                  <p className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {assignee?.name || '-'}
                    {assignee?.id === activeUser?.id && (
                      <span className="ml-1.5 rounded-md bg-[#F6F7ED] px-1.5 py-0.5 text-[10px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                        Anda
                      </span>
                    )}
                  </p>
                </div>
              </div>

              <Button
                size="sm"
                variant="secondary"
                onClick={() => setReassignModalOpen(true)}
                disabled={members.length <= 1}
              >
                <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Alihkan Tugas</span>
              </Button>
            </div>
          </div>

          {/* Checklist Sub-tugas */}
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                <ListChecks className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Langkah Sub-tugas</span>
                <span className="font-mono tabular-nums">
                  ({subtasksDone}/{subtasks.length})
                </span>
              </h3>
              {subtasks.length > 0 && (
                <span className="font-mono text-xs font-semibold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                  {subtaskPercent}%
                </span>
              )}
            </div>

            {subtasks.length > 0 && (
              <div className="mt-2.5">
                <ProgressBar percent={subtaskPercent} label="Progres sub-tugas" />
              </div>
            )}

            <div className="mt-3 space-y-1.5">
              {subtasks.length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Belum ada langkah sub-tugas. Tambahkan poin kecil agar progres lebih mudah dipantau.
                </p>
              ) : (
                subtasks.map((item) => (
                  <div
                    key={item.id}
                    className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/60 px-3 py-2 dark:border-neutral-800 dark:bg-[#141413]"
                  >
                    <label className="flex min-w-0 flex-1 items-center gap-2.5 cursor-pointer">
                      <input
                        type="checkbox"
                        checked={item.done}
                        onChange={() => handleToggleSubtask(item)}
                        className="h-4 w-4 shrink-0 rounded accent-[#1F1F1F] dark:accent-[#F6F7ED] cursor-pointer"
                      />
                      <span
                        className={`text-xs leading-snug transition-[color,opacity] duration-200 ${
                          item.done
                            ? 'text-neutral-500 line-through decoration-neutral-400/80 opacity-75 dark:text-neutral-400'
                            : 'font-medium text-[#1F1F1F] dark:text-[#F4F4F0]'
                        }`}
                      >
                        {item.text}
                      </span>
                    </label>
                    <button
                      type="button"
                      onClick={() => deleteSubtask(task.id, item.id)}
                      className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#FFF1F2] hover:text-[#BE123C] dark:text-neutral-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                      aria-label={`Hapus sub-tugas ${item.text}`}
                      title="Hapus langkah"
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                ))
              )}
            </div>

            {subtasks.length > 0 && subtasksDone === subtasks.length && !isDone && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#F0FDF4] px-3 py-2 text-xs text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300">
                <span>Semua langkah selesai. Tandai tugas ini Selesai?</span>
                <button
                  type="button"
                  onClick={() => handleTaskStatusChange('done')}
                  className="shrink-0 font-semibold underline hover:opacity-80 cursor-pointer"
                >
                  Tandai Selesai
                </button>
              </div>
            )}

            <form onSubmit={handleAddSubtask} noValidate className="mt-3 space-y-1.5">
              <div className="flex gap-2">
                <label htmlFor="v2-subtask-input" className="sr-only">
                  Tambah langkah sub-tugas
                </label>
                <input
                  id="v2-subtask-input"
                  type="text"
                  value={subtaskText}
                  aria-invalid={Boolean(subtaskError)}
                  aria-describedby={subtaskError ? 'v2-subtask-error' : undefined}
                  onChange={(e) => {
                    setSubtaskText(e.target.value);
                    if (subtaskError) setSubtaskError('');
                  }}
                  placeholder="Tambah langkah kerja baru..."
                  className="min-h-10 flex-1 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-xs text-[#1F1F1F] placeholder:text-neutral-600 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0] dark:placeholder:text-neutral-400"
                />
                <Button size="sm" variant="secondary" type="submit">
                  <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Tambah</span>
                </Button>
              </div>
              {subtaskError && (
                <p
                  id="v2-subtask-error"
                  role="alert"
                  className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
                >
                  {subtaskError}
                </p>
              )}
            </form>
          </section>

          {/* Aksi Status & Pengelolaan Tugas */}
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              Status &amp; Pengelolaan
            </h3>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isDone ? (
                <Button size="sm" onClick={() => handleTaskStatusChange('active')}>
                  <RotateCcw className="h-4 w-4" aria-hidden="true" />
                  <span>Aktifkan Kembali</span>
                </Button>
              ) : (
                <Button size="sm" onClick={() => handleTaskStatusChange('done')}>
                  <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                  <span>Tandai Selesai</span>
                </Button>
              )}

              {!isEditing && (
                <Button size="sm" variant="secondary" onClick={openEditMode}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit Tugas</span>
                </Button>
              )}

              <Button
                size="sm"
                variant="ghost"
                className="ml-auto text-[#BE123C] hover:bg-[#FFF1F2] hover:text-[#9F1239] dark:text-rose-400 dark:hover:bg-rose-950/50"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4" aria-hidden="true" />
                <span>Hapus</span>
              </Button>
            </div>
          </section>

          {/* Komentar Tim */}
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Komentar Tim</span>
              <span className="font-mono tabular-nums">({task.comments.length})</span>
            </h3>

            <div className="mt-3 space-y-2.5">
              {task.comments.length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Belum ada komentar pada tugas ini.
                </p>
              ) : (
                task.comments.map((c) => {
                  const author = members.find((m) => m.id === c.authorId);
                  return (
                    <div
                      key={c.id}
                      className="rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/70 p-3 text-xs dark:border-neutral-800 dark:bg-[#141413]"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                          {author?.name || 'Anggota'}
                        </span>
                        <span className="font-mono text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                          {formatDateTimeID(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed text-neutral-700 dark:text-neutral-200">
                        {c.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddComment} noValidate className="mt-3 space-y-1.5">
              <div className="flex gap-2">
                <label htmlFor="v2-comment-input" className="sr-only">
                  Tulis komentar
                </label>
                <input
                  id="v2-comment-input"
                  type="text"
                  value={commentText}
                  aria-invalid={Boolean(commentError)}
                  aria-describedby={commentError ? 'v2-comment-error' : undefined}
                  onChange={(e) => {
                    setCommentText(e.target.value);
                    if (commentError) setCommentError('');
                  }}
                  placeholder={`Tulis komentar sebagai ${activeUser?.name}...`}
                  className="min-h-10 flex-1 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-xs text-[#1F1F1F] placeholder:text-neutral-600 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0] dark:placeholder:text-neutral-400"
                />
                <Button size="sm" variant="secondary" type="submit">
                  <Send className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Kirim</span>
                </Button>
              </div>
              {commentError && (
                <p
                  id="v2-comment-error"
                  role="alert"
                  className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
                >
                  {commentError}
                </p>
              )}
            </form>
          </section>
        </div>
      </Modal>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteTask(task.id)}
        title="Hapus Tugas Ini?"
        message={`Tugas "${task.title}" akan dihapus permanen dari proyek.`}
        confirmLabel="Ya, Hapus Tugas"
        confirmVariant="danger"
      />

      <ReassignTaskModal
        task={reassignModalOpen ? task : null}
        onClose={() => setReassignModalOpen(false)}
      />
    </>
  );
}
