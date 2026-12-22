import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRightLeft } from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../../store/WorkspaceContext.jsx';
import { offsetDate } from '../../utils/format.js';
import { playSfx } from '../../utils/soundFx.js';
import { getMemberTaskStats } from '../../utils/summary.js';
import { evaluateCapacityGuard } from '../../utils/taskGuards.js';
import { Button } from '../ui/Primitives.jsx';
import { Modal } from '../ui/Modal.jsx';

const REASON_PRESETS = [
  'Beban kerja saat ini sedang menumpuk',
  'Penyesuaian prioritas dan fokus tim',
  'Anggota sebelumnya sedang berhalangan',
];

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
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const prevUserIdRef = useRef(activeUser?.id);

  const taskId = task?.id || null;

  useUnsavedDraft(
    'reassign-task-modal',
    Boolean(taskId) && reason.trim() !== String(initialReason || '').trim()
  );

  useEffect(() => {
    if (prevUserIdRef.current !== activeUser?.id) {
      prevUserIdRef.current = activeUser?.id;
      if (taskId) {
        setReason('');
        setError('');
        onClose?.();
      }
    }
  }, [activeUser?.id, taskId, onClose]);

  useEffect(() => {
    if (!taskId) return;
    const hasInitialTarget =
      Boolean(initialTargetMemberId) && candidates.some((m) => m.id === initialTargetMemberId);
    if (hasInitialTarget) {
      setTargetMemberId(initialTargetMemberId);
    } else {
      // Pilih default anggota lain dengan beban tugas aktif paling ringan
      const sorted = [...candidates].sort(
        (a, b) =>
          getMemberTaskStats(a.id, tasks).activeCount - getMemberTaskStats(b.id, tasks).activeCount
      );
      setTargetMemberId(sorted[0]?.id || '');
    }
    setReason(initialReason || '');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [taskId, initialTargetMemberId, initialReason]);

  if (!task) return null;

  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const doneSubtasks = subtasks.filter((s) => s.done).length;
  const commentCount = Array.isArray(task.comments) ? task.comments.length : 0;
  const hasProgress = doneSubtasks > 0 || commentCount > 0;
  const capacityGuard = targetMemberId
    ? evaluateCapacityGuard(targetMemberId, tasks, offsetDate(0), task.id)
    : null;
  const targetMember = candidates.find((m) => m.id === targetMemberId);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!targetMemberId) {
      setError('Pilih anggota penerima tugas terlebih dahulu.');
      return;
    }
    if (reason.trim().length < 5) {
      setError('Tulis alasan singkat serah terima (minimal 5 karakter) agar jelas bagi tim.');
      return;
    }
    const res = reassignTask(task.id, targetMemberId, reason);
    if (res?.ok) {
      playSfx('complete');
      onClose();
    }
  };

  return (
    <Modal
      open={Boolean(task)}
      onClose={onClose}
      title="Alihkan Penanggung Jawab Tugas"
      subtitle="Sertakan alasan serah terima agar anggota sebelumnya dan penerima baru mendapat konteks yang jelas."
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        {/* Ringkasan tugas yang akan dialihkan */}
        <div className="rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/70 p-3 text-xs dark:border-neutral-800 dark:bg-[#141413]">
          <p className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">{task.title}</p>
          <p className="mt-1 text-neutral-500 dark:text-neutral-400">
            {project?.name || 'Proyek'} · Saat ini dipegang oleh{' '}
            <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              {currentOwner?.name || '-'}
            </strong>
          </p>
        </div>

        {/* Peringatan lembut bila tugas sudah mulai dikerjakan */}
        {hasProgress && (
          <div className="flex items-start gap-2.5 rounded-xl border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
            <p className="leading-relaxed">
              Tugas ini sudah mulai berjalan (
              {doneSubtasks > 0 ? `${doneSubtasks}/${subtasks.length} langkah selesai` : ''}
              {doneSubtasks > 0 && commentCount > 0 ? ', ' : ''}
              {commentCount > 0 ? `${commentCount} komentar tercatat` : ''}). Pastikan catatan serah
              terima di bawah jelas supaya progres {currentOwner?.name?.split(' ')[0] || 'sebelumnya'}{' '}
              bisa langsung dilanjutkan.
            </p>
          </div>
        )}

        {candidates.length === 0 ? (
          <p className="text-xs text-neutral-500 dark:text-neutral-400">
            Belum ada anggota lain yang bisa menerima pengalihan tugas.
          </p>
        ) : (
          <>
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
                {candidates.map((m) => {
                  const activeCount = getMemberTaskStats(m.id, tasks).activeCount;
                  return (
                    <option key={m.id} value={m.id}>
                      {m.name} ({activeCount} tugas aktif)
                    </option>
                  );
                })}
              </select>
              {capacityGuard?.isOverloaded && (
                <div
                  role="status"
                  className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
                >
                  <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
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

            <div>
              <label
                htmlFor="v2-reassign-reason"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Alasan / Catatan Serah Terima *
              </label>

              {/* Pilihan cepat 1 klik */}
              <div className="mt-1.5 flex flex-wrap gap-1.5">
                {REASON_PRESETS.map((preset) => (
                  <button
                    key={preset}
                    type="button"
                    onClick={() => {
                      setReason(preset);
                      if (error) setError('');
                    }}
                    className={`rounded-lg border px-2 py-1 text-[11px] font-medium transition cursor-pointer ${
                      reason === preset
                        ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300'
                    }`}
                  >
                    {preset}
                  </button>
                ))}
              </div>

              <textarea
                id="v2-reassign-reason"
                rows={2}
                value={reason}
                aria-invalid={Boolean(error && targetMemberId)}
                aria-describedby={error ? 'v2-reassign-error' : undefined}
                onChange={(e) => {
                  setReason(e.target.value);
                  if (error) setError('');
                }}
                placeholder="Contoh: Budi sedang fokus persiapan ruangan, tolong lanjutkan poin 2..."
                className="mt-2 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                Catatan ini otomatis masuk ke kolom komentar tugas, linimasa aktivitas, dan notifikasi
                penerima.
              </p>
            </div>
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

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" disabled={candidates.length === 0}>
            <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
            <span>Konfirmasi Alihkan</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
