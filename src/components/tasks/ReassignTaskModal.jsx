import { useEffect, useMemo, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  Calendar,
  Info,
  ListChecks,
  MessageSquare,
  Paperclip,
} from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../../store/WorkspaceContext.jsx';
import { formatDateID, isOverdue, offsetDate } from '../../utils/format.js';
import { playSfx } from '../../utils/soundFx.js';
import { getMemberTaskStats } from '../../utils/summary.js';
import {
  evaluateCapacityGuard,
  GENERIC_HANDOVER_REASONS,
  requiresHandoverNote,
  validateHandoverReason,
} from '../../utils/taskGuards.js';
import { isActiveTaskStatus } from '../../utils/taskStatus.js';
import {
  BlockedBadge,
  Button,
  CharLimitHint,
  OverdueBadge,
  ProjectDot,
  StatusBadge,
} from '../ui/Primitives.jsx';
import { Modal } from '../ui/Modal.jsx';

export const HANDOVER_REASON_OPTIONS = [
  'Beban kerja menumpuk',
  'Penyesuaian prioritas',
  'Anggota berhalangan',
  'Alasan lainnya',
];

const OTHER_REASON_OPTION = 'Alasan lainnya';

export function composeHandoverReason(selectedReason = '', note = '') {
  const cleanReason = String(selectedReason || '').trim();
  const cleanNote = String(note || '').trim();

  if (cleanReason && cleanReason !== OTHER_REASON_OPTION) {
    return cleanNote ? `${cleanReason} — ${cleanNote}` : cleanReason;
  }
  return cleanNote;
}

export function simulateReassignWorkload(task, targetMemberId, tasks = []) {
  if (!task || !targetMemberId || !task.assigneeId) return null;
  const ownerBefore = getMemberTaskStats(task.assigneeId, tasks).activeCount;
  const targetBefore = getMemberTaskStats(targetMemberId, tasks).activeCount;
  const delta = isActiveTaskStatus(task.status) ? 1 : 0;

  return {
    ownerBefore,
    ownerAfter: Math.max(0, ownerBefore - delta),
    targetBefore,
    targetAfter: targetBefore + delta,
    isTaskActive: delta === 1,
  };
}

export function ReassignTaskModal({
  task,
  onClose,
  initialTargetMemberId = '',
  initialReason = '',
}) {
  const { members, tasks, projects, activeUser, reassignTask } = useWorkspace();

  const candidates = useMemo(
    () => (task ? members.filter((m) => m.id !== task.assigneeId) : []),
    [members, task]
  );

  const currentOwner = useMemo(
    () => (task ? members.find((m) => m.id === task.assigneeId) : null),
    [members, task]
  );

  const project = useMemo(
    () => (task ? projects.find((p) => p.id === task.projectId) : null),
    [projects, task]
  );

  const [targetMemberId, setTargetMemberId] = useState('');
  const [selectedReason, setSelectedReason] = useState('');
  const [handoverNote, setHandoverNote] = useState('');
  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const submittingRef = useRef(false);
  const prevUserIdRef = useRef(activeUser?.id);

  const taskId = task?.id || null;
  const combinedReason = composeHandoverReason(selectedReason, handoverNote);

  useUnsavedDraft(
    'reassign-task-modal',
    Boolean(taskId) &&
      (combinedReason !== String(initialReason || '').trim() ||
        targetMemberId !== (candidates.some((m) => m.id === initialTargetMemberId) ? initialTargetMemberId : ''))
  );

  useEffect(() => {
    if (prevUserIdRef.current !== activeUser?.id) {
      prevUserIdRef.current = activeUser?.id;
      if (taskId) {
        setSelectedReason('');
        setHandoverNote('');
        setError('');
        setSubmitting(false);
        submittingRef.current = false;
        onClose?.();
      }
    }
  }, [activeUser?.id, taskId, onClose]);

  useEffect(() => {
    if (!taskId) {
      setSubmitting(false);
      submittingRef.current = false;
      return;
    }
    const hasInitialTarget =
      Boolean(initialTargetMemberId) && candidates.some((m) => m.id === initialTargetMemberId);
    setTargetMemberId(hasInitialTarget ? initialTargetMemberId : '');

    const trimmedInitialReason = String(initialReason || '').trim();
    const taskNeedsNote = requiresHandoverNote(task);
    if (HANDOVER_REASON_OPTIONS.includes(trimmedInitialReason)) {
      setSelectedReason(trimmedInitialReason);
      setHandoverNote('');
    } else if (trimmedInitialReason) {
      if (taskNeedsNote && GENERIC_HANDOVER_REASONS.has(trimmedInitialReason.toLowerCase())) {
        setSelectedReason('Beban kerja menumpuk');
        setHandoverNote('');
      } else {
        setSelectedReason(OTHER_REASON_OPTION);
        setHandoverNote(trimmedInitialReason);
      }
    } else {
      setSelectedReason('');
      setHandoverNote('');
    }
    setError('');
    setSubmitting(false);
    submittingRef.current = false;
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, initialTargetMemberId, initialReason]);

  if (!task) return null;

  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const doneSubtasks = subtasks.filter((s) => s.done).length;
  const commentCount = Array.isArray(task.comments) ? task.comments.length : 0;
  const attachmentCount = Array.isArray(task.attachments) ? task.attachments.length : 0;
  const overdue = isOverdue(task.dueDate, task.status);
  const targetMember = candidates.find((m) => m.id === targetMemberId) || null;

  const workloadSim = targetMemberId
    ? simulateReassignWorkload(task, targetMemberId, tasks)
    : null;
  const capacityGuard = targetMemberId
    ? evaluateCapacityGuard(targetMemberId, tasks, offsetDate(0), task.id)
    : null;

  const needsContextualNote = requiresHandoverNote(task);
  const reasonCheck = validateHandoverReason(task, combinedReason, {
    handoverNote: needsContextualNote ? handoverNote : undefined,
  });
  const isFormValid =
    candidates.length > 0 && Boolean(targetMemberId) && reasonCheck.valid;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (submittingRef.current) return;
    if (!targetMemberId) {
      setError('Pilih anggota penerima tugas terlebih dahulu.');
      return;
    }
    if (!reasonCheck.valid) {
      setError(reasonCheck.error);
      return;
    }
    submittingRef.current = true;
    setSubmitting(true);
    const res = reassignTask(task.id, targetMemberId, combinedReason, {
      handoverNote: needsContextualNote ? handoverNote : undefined,
    });
    if (res?.ok) {
      playSfx('complete');
      onClose();
    } else {
      submittingRef.current = false;
      setSubmitting(false);
      if (res?.error) setError(res.error);
    }
  };

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title="Alihkan Penanggung Jawab Tugas"
      subtitle="Serah terima tugas ke anggota lain beserta konteks pengerjaannya."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-3.5">
        {/* HANDOVER-01: Ringkasan informasi tugas aktual */}
        <div className="rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/70 p-3 text-xs dark:border-neutral-800 dark:bg-[#141413]">
          <p className="[overflow-wrap:anywhere] text-sm font-semibold leading-snug text-[#1F1F1F] dark:text-[#F6F7ED]">
            {task.title}
          </p>
          <div className="mt-1.5 flex flex-wrap items-center gap-x-2 gap-y-1 text-neutral-600 dark:text-neutral-400">
            <span className="inline-flex min-w-0 items-center gap-1.5">
              <ProjectDot projectId={task.projectId} />
              <span className="truncate font-medium">{project?.name || 'Proyek'}</span>
            </span>
            <span aria-hidden="true">·</span>
            <span>
              Dipegang{' '}
              <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                {currentOwner?.name || '-'}
              </strong>
            </span>
          </div>

          <div className="mt-2 flex flex-wrap items-center gap-1.5">
            <StatusBadge status={task.status} />
            <span
              className={`inline-flex items-center gap-1 rounded-md px-1.5 py-0.5 text-[11px] font-medium ${
                overdue
                  ? 'bg-rose-100/80 text-[#BE123C] dark:bg-rose-950/50 dark:text-rose-300'
                  : 'bg-white/90 text-neutral-600 dark:bg-[#1F1F1E] dark:text-neutral-300'
              }`}
            >
              <Calendar className="h-3 w-3 shrink-0" aria-hidden="true" />
              <span>{formatDateID(task.dueDate)}</span>
            </span>
            {overdue && <OverdueBadge />}
            {isActiveTaskStatus(task.status) && task.blocked && (
              <BlockedBadge reason={task.blockerReason} />
            )}
          </div>

          {(subtasks.length > 0 || commentCount > 0 || attachmentCount > 0) && (
            <div className="mt-2 flex flex-wrap items-center gap-x-3 gap-y-1 border-t border-neutral-200/70 pt-2 text-[11px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
              {subtasks.length > 0 && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <ListChecks className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {doneSubtasks}/{subtasks.length} sub-tugas
                  </span>
                </span>
              )}
              {commentCount > 0 && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <MessageSquare className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{commentCount} komentar</span>
                </span>
              )}
              {attachmentCount > 0 && (
                <span className="inline-flex items-center gap-1 tabular-nums">
                  <Paperclip className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{attachmentCount} lampiran</span>
                </span>
              )}
            </div>
          )}

          {isActiveTaskStatus(task.status) && task.blocked && task.blockerReason && (
            <p className="mt-2 rounded-lg border border-amber-200/90 bg-amber-50/90 px-2.5 py-1.5 text-[11px] leading-snug text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
              <strong className="font-semibold">Hambatan aktif:</strong> {task.blockerReason}
            </p>
          )}
        </div>

        {candidates.length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Belum ada anggota lain yang bisa menerima pengalihan tugas.
          </p>
        ) : (
          <>
            {/* HANDOVER-02: Pemilihan penerima */}
            <div>
              <label
                htmlFor="v2-reassign-target"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Alihkan Kepada *
              </label>
              <select
                id="v2-reassign-target"
                value={targetMemberId}
                aria-invalid={Boolean(error && !targetMemberId)}
                aria-describedby={error ? 'v2-reassign-error' : undefined}
                onChange={(e) => {
                  setTargetMemberId(e.target.value);
                  if (error) setError('');
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              >
                <option value="">Pilih Anggota</option>
                {candidates.map((m) => {
                  const activeCount = getMemberTaskStats(m.id, tasks).activeCount;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} ({activeCount} tugas aktif)
                    </option>
                  );
                })}
              </select>

              {/* HANDOVER-03: Simulasi beban kerja ringkas */}
              {workloadSim && targetMember && (
                <div
                  aria-label="Simulasi perubahan beban kerja"
                  className="mt-2 rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/60 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-[#141413]"
                >
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Simulasi Beban Kerja
                  </p>
                  <div className="mt-1.5 space-y-1">
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate text-neutral-700 dark:text-neutral-300">
                        {currentOwner?.name || 'Pemilik saat ini'}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-medium tabular-nums text-neutral-700 dark:text-neutral-200">
                        <span>{workloadSim.ownerBefore}</span>
                        <ArrowRight className="h-3 w-3 text-neutral-400" aria-hidden="true" />
                        <span className="font-semibold text-emerald-700 dark:text-emerald-400">
                          {workloadSim.ownerAfter}
                        </span>
                        <span className="font-normal text-neutral-500 dark:text-neutral-400">
                          tugas aktif
                        </span>
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="truncate font-medium text-[#1F1F1F] dark:text-[#F6F7ED]">
                        {targetMember.name}
                      </span>
                      <span className="inline-flex shrink-0 items-center gap-1 font-medium tabular-nums text-neutral-700 dark:text-neutral-200">
                        <span>{workloadSim.targetBefore}</span>
                        <ArrowRight className="h-3 w-3 text-neutral-400" aria-hidden="true" />
                        <span
                          className={`font-semibold ${
                            capacityGuard?.isOverloaded
                              ? 'text-amber-700 dark:text-amber-400'
                              : 'text-[#1F1F1F] dark:text-[#F6F7ED]'
                          }`}
                        >
                          {workloadSim.targetAfter}
                        </span>
                        <span className="font-normal text-neutral-500 dark:text-neutral-400">
                          tugas aktif
                        </span>
                      </span>
                    </div>
                  </div>
                </div>
              )}

              {capacityGuard?.isOverloaded && (
                <div
                  role="status"
                  className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <div className="space-y-1 leading-snug">
                    <p className="font-semibold">
                      Peringatan Kapasitas ({targetMember?.name || 'Penerima'}):
                    </p>
                    <ul className="list-disc space-y-0.5 pl-4">
                      {capacityGuard.warnings.map((w, idx) => (
                        <li key={w.code || idx}>{typeof w === 'string' ? w : w.message}</li>
                      ))}
                    </ul>
                  </div>
                </div>
              )}
            </div>

            {/* HANDOVER-04: Pemisahan visual Alasan Pengalihan & Catatan Serah Terima */}
            <fieldset>
              <legend className="block text-xs font-medium text-neutral-700 dark:text-neutral-200">
                Alasan Pengalihan *
              </legend>
              <div className="mt-1.5 grid grid-cols-1 gap-1.5 sm:grid-cols-2">
                {HANDOVER_REASON_OPTIONS.map((option) => {
                  const active = selectedReason === option;
                  return (
                    <button
                      key={option}
                      type="button"
                      aria-pressed={active}
                      onClick={() => {
                        setSelectedReason(active ? '' : option);
                        if (error) setError('');
                      }}
                      className={`rounded-xl border px-3 py-2 text-left text-xs font-medium transition cursor-pointer ${
                        active
                          ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                          : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300 dark:hover:bg-[#20201E]'
                      }`}
                    >
                      {option}
                    </button>
                  );
                })}
              </div>
            </fieldset>

            <div>
              <label
                htmlFor="v2-reassign-reason"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Catatan Serah Terima{' '}
                {needsContextualNote ? (
                  <span className="font-normal text-amber-700 dark:text-amber-400">
                    * (wajib min. 5 karakter)
                  </span>
                ) : (
                  <span className="font-normal text-neutral-500 dark:text-neutral-400">
                    {selectedReason && selectedReason !== OTHER_REASON_OPTION
                      ? '(opsional)'
                      : '(wajib min. 5 karakter)'}
                  </span>
                )}
              </label>
              <textarea
                id="v2-reassign-reason"
                rows={2}
                value={handoverNote}
                aria-invalid={Boolean(error && targetMemberId && !reasonCheck.valid)}
                aria-describedby={error ? 'v2-reassign-error' : undefined}
                onChange={(e) => {
                  setHandoverNote(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Jelaskan pekerjaan yang sudah selesai, lokasi hasil pekerjaan, dan langkah yang perlu dilanjutkan."
                className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
              <CharLimitHint value={handoverNote} limitKey="HANDOVER_NOTE" />
              {!reasonCheck.valid && reasonCheck.error && (handoverNote.trim().length > 0 || needsContextualNote) && (
                <p
                  role="alert"
                  className={`mt-1 text-[11px] ${
                    handoverNote.trim().length > 2000
                      ? 'font-medium text-[#BE123C] dark:text-rose-400'
                      : 'text-amber-700 dark:text-amber-400'
                  }`}
                >
                  {handoverNote.trim().length > 2000
                    ? reasonCheck.error
                    : 'Catatan serah terima minimal 5 karakter wajib diisi karena tugas sudah berjalan, memiliki progres sub-tugas, atau sedang terhambat. Tombol pengalihan akan aktif setelah catatan terisi.'}
                </p>
              )}
            </div>

            {/* HANDOVER-05: Kejelasan konsekuensi */}
            <p className="flex items-start gap-2 rounded-xl border border-neutral-200/70 bg-neutral-50/80 px-3 py-2 text-[11px] leading-snug text-neutral-600 dark:border-neutral-800 dark:bg-[#141413] dark:text-neutral-400">
              <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
              <span>
                Progres, sub-tugas, lampiran, komentar, dan tenggat tetap dipertahankan setelah
                pengalihan.
              </span>
            </p>
          </>
        )}

        {error && (
          <p
            id="v2-reassign-error"
            role="alert"
            className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
          >
            {error}
          </p>
        )}

        {/* HANDOVER-06 & 07: Sticky footer dengan tombol dinamis */}
        <div className="sticky bottom-0 -mx-4 -mb-4 flex flex-col-reverse gap-2 border-t border-neutral-200/80 bg-white/95 px-4 pt-3 pb-[max(0.75rem,env(safe-area-inset-bottom))] backdrop-blur-sm sm:-mx-5 sm:-mb-5 sm:flex-row sm:justify-end sm:px-5 sm:pb-4 dark:border-neutral-800 dark:bg-[#191918]/95">
          <Button type="button" variant="secondary" onClick={onClose} disabled={submitting}>
            Batal
          </Button>
          <Button type="submit" disabled={!isFormValid || submitting}>
            <ArrowRightLeft className="h-4 w-4 shrink-0" aria-hidden="true" />
            <span className="truncate">
              {targetMember ? `Alihkan ke ${targetMember.name}` : 'Alihkan Tugas'}
            </span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
