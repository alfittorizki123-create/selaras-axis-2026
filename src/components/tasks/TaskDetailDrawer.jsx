import { useEffect, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  CheckSquare,
  Lock,
  MessageSquare,
  Plus,
  RotateCcw,
  Send,
  ShieldAlert,
  Square,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../../utils/format.js';
import { getMemberLoad } from '../../utils/workload.js';
import {
  Avatar,
  Button,
  ProgressBar,
  StatusBadge,
  WeightBadge,
} from '../ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../ui/Modal.jsx';

export function TaskDetailDrawer() {
  const {
    tasks,
    projects,
    members,
    activeUser,
    isLead,
    canEditTask,
    selectedTaskId,
    closeTaskDetail,
    switchUser,
    moveTaskStatus,
    approveTask,
    requestRevision,
    setBlocker,
    resolveBlocker,
    toggleSubtask,
    addSubtask,
    addComment,
    reassignTask,
    deleteTask,
  } = useWorkspace();

  const task = tasks.find((t) => t.id === selectedTaskId) || null;
  const project = task ? projects.find((p) => p.id === task.projectId) : null;
  const assignee = task ? members.find((m) => m.id === task.assigneeId) : null;
  const leadUser = members.find((m) => m.role === 'lead');

  const [newSubtask, setNewSubtask] = useState('');
  const [commentText, setCommentText] = useState('');
  const [commentError, setCommentError] = useState('');

  const [blockerOpen, setBlockerOpen] = useState(false);
  const [blockerReason, setBlockerReason] = useState('');
  const [blockerError, setBlockerError] = useState('');

  const [revisionOpen, setRevisionOpen] = useState(false);
  const [revisionNote, setRevisionNote] = useState('');
  const [revisionError, setRevisionError] = useState('');

  const [reviewConfirmOpen, setReviewConfirmOpen] = useState(false);
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  // Reset form lokal setiap berpindah tugas
  useEffect(() => {
    setNewSubtask('');
    setCommentText('');
    setCommentError('');
    setBlockerOpen(false);
    setBlockerReason('');
    setBlockerError('');
    setRevisionOpen(false);
    setRevisionNote('');
    setRevisionError('');
    setReviewConfirmOpen(false);
    setDeleteConfirmOpen(false);
  }, [selectedTaskId]);

  if (!task) return null;

  const editable = canEditTask(task);
  const overdue = isOverdue(task.dueDate, task.status);
  const doneSubtasks = task.subtasks.filter((st) => st.done).length;
  const totalSubtasks = task.subtasks.length;
  const pendingSubtasks = totalSubtasks - doneSubtasks;
  const subtaskPercent =
    totalSubtasks === 0 ? 0 : Math.round((doneSubtasks / totalSubtasks) * 100);

  const handleSubmitReviewClick = () => {
    if (pendingSubtasks > 0) {
      setReviewConfirmOpen(true);
    } else {
      moveTaskStatus(task.id, 'in_review');
    }
  };

  const handleBlockerSubmit = (e) => {
    e.preventDefault();
    const res = setBlocker(task.id, blockerReason);
    if (!res.ok) {
      setBlockerError(res.error || 'Gagal menyimpan Blocker.');
      return;
    }
    setBlockerOpen(false);
    setBlockerReason('');
    setBlockerError('');
  };

  const handleRevisionSubmit = (e) => {
    e.preventDefault();
    const res = requestRevision(task.id, revisionNote);
    if (!res.ok) {
      setRevisionError(res.error || 'Gagal mengirim revisi.');
      return;
    }
    setRevisionOpen(false);
    setRevisionNote('');
    setRevisionError('');
  };

  const handleAddSubtask = (e) => {
    e.preventDefault();
    if (!newSubtask.trim()) return;
    const res = addSubtask(task.id, newSubtask);
    if (res.ok) setNewSubtask('');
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
          {/* Penutup Celah UX #1: info ramah + pintas 1-klik saat Anggota buka tugas rekan lain */}
          {!editable && assignee && (
            <div className="flex flex-col gap-2.5 rounded-xl border border-sky-200 bg-sky-50/80 p-3.5 text-xs text-sky-900 sm:flex-row sm:items-center sm:justify-between dark:border-sky-800/80 dark:bg-sky-950/40 dark:text-sky-100">
              <p className="leading-relaxed">
                Tugas ini ditugaskan ke <strong>{assignee.name}</strong>. Anda tetap bisa menulis
                komentar, atau beralih akun untuk mengubah statusnya.
              </p>
              <Button
                size="sm"
                variant="secondary"
                className="shrink-0"
                onClick={() => switchUser(assignee.id)}
              >
                <UserCheck className="h-3.5 w-3.5" />
                <span>Beralih ke {assignee.name.split(' ')[0]}</span>
              </Button>
            </div>
          )}

          {/* Badge Status, Bobot, Tenggat */}
          <div className="flex flex-wrap items-center gap-2">
            <StatusBadge status={task.status} />
            <WeightBadge weight={task.weight} />
            <span
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                overdue
                  ? 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-slate-100 text-slate-700 dark:bg-slate-700/70 dark:text-slate-200'
              }`}
            >
              <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
              <span>
                {formatDateID(task.dueDate)}
                {overdue ? ' • Lewat Tenggat' : ''}
              </span>
            </span>
          </div>

          {/* Deskripsi */}
          {task.description && (
            <p className="text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              {task.description}
            </p>
          )}

          {/* Pemilik Tugas & Alihkan cepat (khusus Lead) */}
          <div className="rounded-xl border border-slate-200 bg-slate-50/70 p-3.5 dark:border-slate-700 dark:bg-slate-900/50">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <Avatar name={assignee?.name} role={assignee?.role} />
                <div>
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                    Penanggung Jawab
                  </p>
                  <p className="text-sm font-bold text-slate-900 dark:text-slate-100">
                    {assignee?.name || '-'}
                    {assignee?.id === activeUser?.id && (
                      <span className="ml-1.5 rounded-md bg-teal-100 px-1.5 py-0.5 text-[10px] font-bold text-teal-800 dark:bg-teal-950 dark:text-teal-300">
                        Tugas Anda
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {isLead && task.status !== 'done' && (
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4 shrink-0 text-slate-400" aria-hidden="true" />
                  <label htmlFor="drawer-reassign" className="sr-only">
                    Alihkan tugas ke anggota lain
                  </label>
                  <select
                    id="drawer-reassign"
                    value={task.assigneeId}
                    onChange={(e) => reassignTask(task.id, e.target.value, false)}
                    className="min-h-10 rounded-xl border border-slate-200 bg-white px-2.5 py-1.5 text-xs font-medium text-slate-800 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-100"
                  >
                    {members.map((m) => {
                      const load = getMemberLoad(m, tasks);
                      return (
                        <option key={m.id} value={m.id}>
                          {m.name} ({load.label} {load.percent}%)
                        </option>
                      );
                    })}
                  </select>
                </div>
              )}
            </div>
          </div>

          {/* Panel Aksi Alur Status & Review */}
          <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              Aksi Progres &amp; Review
            </h3>

            <div className="mt-3 flex flex-wrap gap-2">
              {task.status === 'todo' && (
                <Button
                  size="sm"
                  disabled={!editable}
                  onClick={() => moveTaskStatus(task.id, 'in_progress')}
                >
                  Mulai Kerjakan
                </Button>
              )}

              {task.status === 'in_progress' && (
                <>
                  <Button
                    size="sm"
                    disabled={!editable}
                    onClick={handleSubmitReviewClick}
                  >
                    Ajukan Review
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!editable}
                    onClick={() => moveTaskStatus(task.id, 'todo')}
                  >
                    Kembalikan ke Todo
                  </Button>
                </>
              )}

              {task.status === 'in_review' && (
                <>
                  {isLead ? (
                    <>
                      <Button size="sm" onClick={() => approveTask(task.id)}>
                        <CheckCircle2 className="h-4 w-4" />
                        <span>Setujui (→ Selesai)</span>
                      </Button>
                      <Button
                        size="sm"
                        variant="warning"
                        onClick={() => {
                          setRevisionOpen((prev) => !prev);
                          setRevisionError('');
                        }}
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Minta Revisi</span>
                      </Button>
                    </>
                  ) : (
                    <div className="flex w-full flex-col gap-2 rounded-xl border border-amber-200 bg-amber-50/70 p-3 text-xs text-amber-900 sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Menunggu pemeriksaan <strong>Team Lead</strong> (Setujui / Minta Revisi).
                        </span>
                      </span>
                      {leadUser && (
                        <Button
                          size="sm"
                          variant="secondary"
                          className="shrink-0"
                          onClick={() => switchUser(leadUser.id)}
                        >
                          Beralih ke Team Lead
                        </Button>
                      )}
                    </div>
                  )}
                </>
              )}

              {task.status === 'done' && (
                <div className="flex w-full items-center justify-between gap-2 text-xs font-medium text-emerald-700 dark:text-emerald-300">
                  <span className="inline-flex items-center gap-1.5">
                    <CheckCircle2 className="h-4 w-4" />
                    <span>Tugas ini telah disetujui dan berstatus Selesai.</span>
                  </span>
                  {isLead && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => moveTaskStatus(task.id, 'in_progress')}
                    >
                      Buka Kembali
                    </Button>
                  )}
                </div>
              )}
            </div>

            {/* Form Catatan Revisi Wajib (Team Lead) */}
            {revisionOpen && isLead && (
              <form
                onSubmit={handleRevisionSubmit}
                className="mt-3 space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3 dark:border-amber-800/70 dark:bg-amber-950/30"
              >
                <label
                  htmlFor="revision-note"
                  className="block text-xs font-bold text-amber-900 dark:text-amber-200"
                >
                  Catatan Revisi (Wajib, minimal 5 karakter)
                </label>
                <textarea
                  id="revision-note"
                  rows={2}
                  value={revisionNote}
                  onChange={(e) => {
                    setRevisionNote(e.target.value);
                    if (revisionError) setRevisionError('');
                  }}
                  placeholder="Jelaskan bagian yang perlu diperbaiki anggota..."
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-amber-700 dark:bg-slate-900 dark:text-slate-100"
                />
                {revisionError && (
                  <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                    {revisionError}
                  </p>
                )}
                <div className="flex justify-end gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setRevisionOpen(false)}
                  >
                    Batal
                  </Button>
                  <Button size="sm" variant="warning" type="submit">
                    Kirim Permintaan Revisi
                  </Button>
                </div>
              </form>
            )}
          </section>

          {/* Panel Blocker (Kendala) */}
          {task.status !== 'done' && (
            <section
              className={`rounded-xl border p-4 ${
                task.isBlocked
                  ? 'border-rose-200 bg-rose-50/70 dark:border-rose-800/80 dark:bg-rose-950/35'
                  : 'border-slate-200 dark:border-slate-700'
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert
                    className={`h-4 w-4 ${
                      task.isBlocked ? 'text-rose-600 dark:text-rose-400' : 'text-slate-400'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-bold uppercase tracking-wide text-slate-700 dark:text-slate-200">
                    Status Kendala (Blocker)
                  </h3>
                </div>

                {task.isBlocked ? (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!editable}
                    onClick={() => resolveBlocker(task.id)}
                  >
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    <span>Kendala Teratasi</span>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={!editable}
                    onClick={() => {
                      setBlockerOpen((prev) => !prev);
                      setBlockerError('');
                    }}
                  >
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-600 dark:text-rose-400" />
                    <span>Tandai Blocker</span>
                  </Button>
                )}
              </div>

              {task.isBlocked && (
                <p className="mt-2 text-xs font-medium leading-relaxed text-rose-800 dark:text-rose-200">
                  Alasan: {task.blockerReason}
                </p>
              )}

              {blockerOpen && !task.isBlocked && (
                <form onSubmit={handleBlockerSubmit} className="mt-3 space-y-2">
                  <label
                    htmlFor="blocker-reason"
                    className="block text-xs font-semibold text-slate-700 dark:text-slate-200"
                  >
                    Alasan Kendala (Wajib, minimal 5 karakter)
                  </label>
                  <textarea
                    id="blocker-reason"
                    rows={2}
                    value={blockerReason}
                    onChange={(e) => {
                      setBlockerReason(e.target.value);
                      if (blockerError) setBlockerError('');
                    }}
                    placeholder="Contoh: Menunggu persetujuan data anggaran dari divisi keuangan..."
                    className="w-full rounded-xl border border-slate-300 bg-white px-3 py-2 text-xs text-slate-900 dark:border-slate-600 dark:bg-slate-900 dark:text-slate-100"
                  />
                  {blockerError && (
                    <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                      {blockerError}
                    </p>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button size="sm" variant="secondary" onClick={() => setBlockerOpen(false)}>
                      Batal
                    </Button>
                    <Button size="sm" variant="danger" type="submit">
                      Simpan Blocker
                    </Button>
                  </div>
                </form>
              )}
            </section>
          )}

          {/* Checklist Subtask */}
          <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
                Subtask ({doneSubtasks}/{totalSubtasks} selesai)
              </h3>
              <span className="text-xs font-bold text-teal-700 dark:text-teal-400">
                {subtaskPercent}%
              </span>
            </div>
            <div className="mt-2">
              <ProgressBar percent={subtaskPercent} label="Progres subtask" />
            </div>

            <ul className="mt-3 space-y-1.5">
              {task.subtasks.map((st) => (
                <li key={st.id}>
                  <button
                    type="button"
                    disabled={!editable}
                    onClick={() => toggleSubtask(task.id, st.id)}
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-75 dark:hover:bg-slate-700/60 cursor-pointer"
                  >
                    {st.done ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-teal-600 dark:text-teal-400" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-slate-400" />
                    )}
                    <span
                      className={
                        st.done
                          ? 'text-slate-400 line-through dark:text-slate-500'
                          : 'font-medium text-slate-800 dark:text-slate-100'
                      }
                    >
                      {st.title}
                    </span>
                  </button>
                </li>
              ))}
            </ul>

            {editable && task.status !== 'done' && (
              <form onSubmit={handleAddSubtask} className="mt-3 flex gap-2">
                <label htmlFor="new-subtask-input" className="sr-only">
                  Tambah subtask baru
                </label>
                <input
                  id="new-subtask-input"
                  type="text"
                  value={newSubtask}
                  onChange={(e) => setNewSubtask(e.target.value)}
                  placeholder="Tambah langkah kecil (subtask)..."
                  className="min-h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <Button size="sm" variant="secondary" type="submit">
                  <Plus className="h-4 w-4" />
                  <span>Tambah</span>
                </Button>
              </form>
            )}
          </section>

          {/* Komentar Kolaborasi (Terbuka untuk Semua Peran) */}
          <section className="rounded-xl border border-slate-200 p-4 dark:border-slate-700">
            <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-slate-500 dark:text-slate-400">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Komentar &amp; Catatan ({task.comments.length})</span>
            </h3>

            <div className="mt-3 space-y-2.5">
              {task.comments.length === 0 ? (
                <p className="text-xs text-slate-500 dark:text-slate-400">
                  Belum ada komentar. Semua anggota dapat berdiskusi di sini.
                </p>
              ) : (
                task.comments.map((c) => {
                  const author = members.find((m) => m.id === c.authorId);
                  const style =
                    c.type === 'revision'
                      ? 'border-amber-200 bg-amber-50/70 dark:border-amber-800/70 dark:bg-amber-950/35'
                      : c.type === 'blocker'
                        ? 'border-rose-200 bg-rose-50/70 dark:border-rose-800/70 dark:bg-rose-950/35'
                        : 'border-slate-200 bg-slate-50/80 dark:border-slate-700 dark:bg-slate-900/50';
                  return (
                    <div key={c.id} className={`rounded-xl border p-3 text-xs ${style}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-slate-900 dark:text-slate-100">
                          {author?.name || 'Anggota'}
                        </span>
                        <span className="text-[11px] text-slate-500 dark:text-slate-400">
                          {formatDateTimeID(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 leading-relaxed text-slate-700 dark:text-slate-200">
                        {c.text}
                      </p>
                    </div>
                  );
                })
              )}
            </div>

            <form onSubmit={handleAddComment} className="mt-3 space-y-1.5">
              <div className="flex gap-2">
                <label htmlFor="comment-input" className="sr-only">
                  Tulis komentar kolaborasi
                </label>
                <input
                  id="comment-input"
                  type="text"
                  value={commentText}
                  onChange={(e) => {
                    setCommentText(e.target.value);
                    if (commentError) setCommentError('');
                  }}
                  placeholder={`Tulis komentar sebagai ${activeUser?.name}...`}
                  className="min-h-10 flex-1 rounded-xl border border-slate-200 bg-white px-3 text-xs text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
                />
                <Button size="sm" type="submit">
                  <Send className="h-3.5 w-3.5" />
                  <span>Kirim</span>
                </Button>
              </div>
              {commentError && (
                <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">
                  {commentError}
                </p>
              )}
            </form>
          </section>

          {/* Hapus Tugas (Khusus Team Lead) */}
          {isLead && (
            <div className="flex justify-end border-t border-slate-200 pt-3 dark:border-slate-700">
              <Button
                size="sm"
                variant="ghost"
                className="text-rose-600 hover:bg-rose-50 hover:text-rose-700 dark:text-rose-400 dark:hover:bg-rose-950/50"
                onClick={() => setDeleteConfirmOpen(true)}
              >
                <Trash2 className="h-4 w-4" />
                <span>Hapus Tugas</span>
              </Button>
            </div>
          )}
        </div>
      </Modal>

      {/* Konfirmasi Lembut Subtask Belum 100% */}
      <ConfirmDialog
        open={reviewConfirmOpen}
        onClose={() => setReviewConfirmOpen(false)}
        onConfirm={() => moveTaskStatus(task.id, 'in_review')}
        title="Masih Ada Subtask Belum Selesai"
        message={`Masih ada ${pendingSubtasks} dari ${totalSubtasks} subtask yang belum dicentang pada tugas ini. Yakin tetap mengajukannya ke tahap Perlu Review?`}
        confirmLabel="Ya, Tetap Ajukan Review"
      />

      {/* Konfirmasi Hapus Tugas */}
      <ConfirmDialog
        open={deleteConfirmOpen}
        onClose={() => setDeleteConfirmOpen(false)}
        onConfirm={() => deleteTask(task.id)}
        title="Hapus Tugas Ini?"
        message={`Tugas "${task.title}" akan dihapus permanen dari proyek.`}
        confirmLabel="Ya, Hapus Tugas"
        confirmVariant="danger"
      />
    </>
  );
}