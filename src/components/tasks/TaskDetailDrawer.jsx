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
            <div className="flex flex-col gap-2.5 rounded-xl border border-neutral-200/90 bg-[#F6F7ED] p-3.5 text-xs text-[#1F1F1F] sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-[#22221E] dark:text-[#F4F4F0]">
              <p className="leading-relaxed">
                Milik <strong className="font-semibold">{assignee.name}</strong> — komentar tetap terbuka, atau beralih akun untuk ubah status.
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
              className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium tabular-nums ${
                overdue
                  ? 'bg-[#FFF1F2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300'
                  : 'bg-[#F4F4F4] text-neutral-700 dark:bg-[#242422] dark:text-neutral-200'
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
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              {task.description}
            </p>
          )}

          {/* Pemilik Tugas & Alihkan cepat (khusus Lead) */}
          <div className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-2.5">
                <Avatar name={assignee?.name} role={assignee?.role} />
                <div>
                  <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Penanggung Jawab
                  </p>
                  <p className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {assignee?.name || '-'}
                    {assignee?.id === activeUser?.id && (
                      <span className="ml-1.5 rounded-md bg-[#F6F7ED] px-1.5 py-0.5 text-[10px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                        Tugas Anda
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {isLead && task.status !== 'done' && (
                <div className="flex items-center gap-2">
                  <ArrowRightLeft className="h-4 w-4 shrink-0 text-neutral-400" aria-hidden="true" />
                  <label htmlFor="drawer-reassign" className="sr-only">
                    Alihkan tugas ke anggota lain
                  </label>
                  <select
                    id="drawer-reassign"
                    value={task.assigneeId}
                    onChange={(e) => reassignTask(task.id, e.target.value, false)}
                    className="min-h-10 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-2.5 py-1.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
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
                      <button
                        type="button"
                        onClick={() => {
                          setRevisionOpen((prev) => !prev);
                          setRevisionError('');
                        }}
                        className="inline-flex min-h-9 items-center justify-center gap-1.5 rounded-xl border border-amber-300/90 bg-[#FFFBEB] px-3 py-1.5 text-xs font-medium text-[#B45309] transition-all duration-150 hover:bg-amber-100/70 dark:border-amber-800/80 dark:bg-amber-950/45 dark:text-amber-300 dark:hover:bg-amber-950/75 cursor-pointer"
                      >
                        <RotateCcw className="h-4 w-4" />
                        <span>Minta Revisi</span>
                      </button>
                    </>
                  ) : (
                    <div className="flex w-full flex-col gap-2 rounded-xl border border-amber-200/90 bg-[#FFFBEB] p-3 text-xs text-[#B45309] sm:flex-row sm:items-center sm:justify-between dark:border-amber-800/70 dark:bg-amber-950/40 dark:text-amber-200">
                      <span className="flex items-center gap-1.5 font-medium">
                        <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        <span>
                          Menunggu keputusan <strong>Team Lead</strong>.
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
                <div className="flex w-full items-center justify-between gap-2 text-xs font-medium text-[#15803D] dark:text-emerald-300">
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
                className="mt-3 space-y-2 rounded-xl border border-amber-200/90 bg-[#FFFBEB] p-3 dark:border-amber-800/70 dark:bg-amber-950/30"
              >
                <label
                  htmlFor="revision-note"
                  className="block text-xs font-medium text-[#B45309] dark:text-amber-200"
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
                  className="w-full rounded-xl border border-amber-300 bg-white px-3 py-2 text-xs text-[#1F1F1F] dark:border-amber-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                />
                {revisionError && (
                  <p className="text-xs font-medium text-[#BE123C] dark:text-rose-400">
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
            <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <ShieldAlert
                    className={`h-4 w-4 ${
                      task.isBlocked ? 'text-[#BE123C] dark:text-rose-400' : 'text-neutral-400'
                    }`}
                    aria-hidden="true"
                  />
                  <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-300">
                    Kendala (Blocker)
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
                    <AlertTriangle className="h-3.5 w-3.5 text-[#BE123C] dark:text-rose-400" />
                    <span>Tandai Blocker</span>
                  </Button>
                )}
              </div>

              {task.isBlocked && (
                <p className="mt-2.5 border-l-2 border-[#BE123C] pl-3 text-xs font-medium leading-relaxed text-[#BE123C] dark:border-rose-400 dark:text-rose-200">
                  Alasan: {task.blockerReason}
                </p>
              )}

              {blockerOpen && !task.isBlocked && (
                <form onSubmit={handleBlockerSubmit} className="mt-3 space-y-2">
                  <label
                    htmlFor="blocker-reason"
                    className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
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
                    className="w-full rounded-xl border border-neutral-300 bg-white px-3 py-2 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                  />
                  {blockerError && (
                    <p className="text-xs font-medium text-[#BE123C] dark:text-rose-400">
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
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <div className="flex items-center justify-between gap-2">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                Subtask ({doneSubtasks}/{totalSubtasks} selesai)
              </h3>
              <span className="text-xs font-semibold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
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
                    className="flex min-h-10 w-full items-center gap-2.5 rounded-xl px-2 py-1.5 text-left text-xs transition hover:bg-[#F4F4F4] disabled:cursor-not-allowed disabled:opacity-75 dark:hover:bg-[#242422] cursor-pointer"
                  >
                    {st.done ? (
                      <CheckSquare className="h-4 w-4 shrink-0 text-[#1F1F1F] dark:text-[#F6F7ED]" />
                    ) : (
                      <Square className="h-4 w-4 shrink-0 text-neutral-400" />
                    )}
                    <span
                      className={
                        st.done
                          ? 'text-neutral-400 line-through dark:text-neutral-500'
                          : 'font-medium text-[#1F1F1F] dark:text-[#F4F4F0]'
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
                  className="min-h-10 flex-1 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-xs text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                />
                <Button size="sm" variant="secondary" type="submit">
                  <Plus className="h-4 w-4" />
                  <span>Tambah</span>
                </Button>
              </form>
            )}
          </section>

          {/* Komentar Kolaborasi (Terbuka untuk Semua Peran) */}
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              <MessageSquare className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Komentar &amp; Catatan ({task.comments.length})</span>
            </h3>

            <div className="mt-3 space-y-2.5">
              {task.comments.length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Belum ada komentar pada tugas ini.
                </p>
              ) : (
                task.comments.map((c) => {
                  const author = members.find((m) => m.id === c.authorId);
                  const style =
                    c.type === 'revision'
                      ? 'border-amber-200/90 bg-[#FFFBEB] dark:border-amber-800/70 dark:bg-amber-950/35'
                      : c.type === 'blocker'
                        ? 'border-rose-200/90 bg-[#FFF1F2] dark:border-rose-800/70 dark:bg-rose-950/35'
                        : 'border-neutral-200/80 bg-[#F4F4F4]/70 dark:border-neutral-800 dark:bg-[#141413]';
                  return (
                    <div key={c.id} className={`rounded-xl border p-3 text-xs ${style}`}>
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                          {author?.name || 'Anggota'}
                        </span>
                        <span className="text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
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
                  className="min-h-10 flex-1 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-xs text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                />
                <Button size="sm" variant="secondary" type="submit">
                  <Send className="h-3.5 w-3.5" />
                  <span>Kirim</span>
                </Button>
              </div>
              {commentError && (
                <p className="text-xs font-medium text-[#BE123C] dark:text-rose-400">
                  {commentError}
                </p>
              )}
            </form>
          </section>

          {/* Hapus Tugas (Khusus Team Lead) */}
          {isLead && (
            <div className="flex justify-end border-t border-neutral-200/80 pt-3 dark:border-neutral-800">
              <Button
                size="sm"
                variant="ghost"
                className="text-[#BE123C] hover:bg-[#FFF1F2] hover:text-[#9F1239] dark:text-rose-400 dark:hover:bg-rose-950/50"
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