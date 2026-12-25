import { useEffect, useMemo, useRef, useState } from 'react';
import { AlertTriangle, ArrowRightLeft } from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../../store/WorkspaceContext.jsx';
import { offsetDate } from '../../utils/format.js';
import { playSfx } from '../../utils/soundFx.js';
import { getMemberTaskStats } from '../../utils/summary.js';
import {
  evaluateBatchCapacityGuard,
  requiresHandoverNote,
  validateHandoverReason,
} from '../../utils/taskGuards.js';
import { isActiveTaskStatus } from '../../utils/taskStatus.js';
import { Button, CharLimitHint } from '../ui/Primitives.jsx';
import { Modal } from '../ui/Modal.jsx';

const REASON_PRESETS = [
  'Penyeimbangan beban kerja tim',
  'Penyesuaian prioritas dan fokus proyek',
  'Penanggung jawab sebelumnya sedang berhalangan',
];

export function BatchReassignModal({ open, selectedTasks = [], onClose, onSuccess }) {
  const { members, tasks, activeUser, batchReassignTasks } = useWorkspace();

  const activeSelectedTasks = useMemo(
    () => selectedTasks.filter((t) => isActiveTaskStatus(t.status)),
    [selectedTasks]
  );
  const activeTaskIds = useMemo(
    () => activeSelectedTasks.map((t) => t.id),
    [activeSelectedTasks]
  );

  const [targetMemberId, setTargetMemberId] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const prevUserIdRef = useRef(activeUser?.id);

  useUnsavedDraft('batch-reassign-modal', open && reason.trim().length > 0);

  useEffect(() => {
    if (prevUserIdRef.current !== activeUser?.id) {
      prevUserIdRef.current = activeUser?.id;
      if (open) {
        setReason('');
        setError('');
        onClose?.();
      }
    }
  }, [activeUser?.id, open, onClose]);

  useEffect(() => {
    if (!open) return;
    const sorted = [...members].sort(
      (a, b) =>
        getMemberTaskStats(a.id, tasks).activeCount - getMemberTaskStats(b.id, tasks).activeCount
    );
    setTargetMemberId(sorted[0]?.id || '');
    setReason('');
    setError('');
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open]);

  if (!open) return null;

  const targetMember = members.find((m) => m.id === targetMemberId);
  const transferableTasks = activeSelectedTasks.filter(
    (t) => t.assigneeId !== targetMemberId
  );
  const transferableCount = transferableTasks.length;
  const needsContextualNote = transferableTasks.some((t) => requiresHandoverNote(t));
  const reasonCheck = validateHandoverReason(transferableTasks, reason);

  const capacityGuard = targetMemberId
    ? evaluateBatchCapacityGuard(targetMemberId, activeSelectedTasks, tasks, offsetDate(0))
    : null;

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!targetMemberId) {
      setError('Pilih anggota penerima terlebih dahulu.');
      return;
    }
    if (transferableCount === 0) {
      setError('Semua tugas aktif yang dipilih sudah dipegang oleh anggota tersebut.');
      return;
    }
    if (!reasonCheck.valid) {
      setError(reasonCheck.error);
      return;
    }

    const res = batchReassignTasks(activeTaskIds, targetMemberId, reason);
    if (res?.ok) {
      playSfx('complete');
      onSuccess?.(res);
      onClose();
    } else if (res?.error) {
      setError(res.error);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Alihkan Tugas Massal"
      subtitle="Sertakan alasan serah terima. Progres, sub-tugas, lampiran, komentar, dan status hambatan tetap dipertahankan."
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div className="rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/70 p-3 text-xs dark:border-neutral-800 dark:bg-[#141413]">
          <p className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
            {activeSelectedTasks.length} tugas aktif dipilih
            {transferableCount !== activeSelectedTasks.length
              ? ` (${transferableCount} akan dialihkan)`
              : ''}
          </p>
          <ul className="mt-1.5 list-disc space-y-0.5 pl-4 text-neutral-600 dark:text-neutral-400">
            {activeSelectedTasks.slice(0, 4).map((t) => (
              <li key={t.id} className="truncate">
                {t.title}
              </li>
            ))}
            {activeSelectedTasks.length > 4 && (
              <li>+{activeSelectedTasks.length - 4} tugas lainnya</li>
            )}
          </ul>
        </div>

        <div>
          <label
            htmlFor="batch-reassign-target"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Alihkan Kepada *
          </label>
          <select
            id="batch-reassign-target"
            value={targetMemberId}
            aria-invalid={Boolean(error && (!targetMemberId || transferableCount === 0))}
            aria-describedby={error ? 'batch-reassign-error' : undefined}
            onChange={(e) => {
              setTargetMemberId(e.target.value);
              if (error) setError('');
            }}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          >
            {members.map((m) => {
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

        <div>
          <label
            htmlFor="batch-reassign-reason"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Alasan / Catatan Serah Terima *
          </label>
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
            id="batch-reassign-reason"
            rows={2}
            value={reason}
            aria-invalid={Boolean(error && targetMemberId && transferableCount > 0)}
            aria-describedby={error ? 'batch-reassign-error' : undefined}
            onChange={(e) => {
              setReason(e.target.value);
              if (error) setError('');
            }}
            placeholder={
              needsContextualNote
                ? 'Jelaskan pekerjaan yang sudah selesai, lokasi hasil pekerjaan, dan langkah yang perlu dilanjutkan.'
                : 'Tulis alasan serah terima minimal 5 karakter...'
            }
            className="mt-2 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          />
          <CharLimitHint value={reason} limitKey="HANDOVER_NOTE" />
          {!reasonCheck.valid && reasonCheck.error && (reason.trim().length > 2000 || needsContextualNote) && (
            <p
              role="alert"
              className={`mt-1 text-[11px] ${
                reason.trim().length > 2000
                  ? 'font-medium text-[#BE123C] dark:text-rose-400'
                  : 'text-amber-700 dark:text-amber-400'
              }`}
            >
              {reason.trim().length > 2000
                ? reasonCheck.error
                : 'Catatan serah terima kontekstual minimal 5 karakter wajib diisi (tidak cukup alasan generik saja) karena sebagian tugas sudah berjalan, memiliki progres sub-tugas, atau terhambat. Tombol konfirmasi akan aktif setelah catatan valid.'}
            </p>
          )}
        </div>

        {error && (
          <p
            id="batch-reassign-error"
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
          <Button
            type="submit"
            disabled={
              activeSelectedTasks.length === 0 ||
              !targetMemberId ||
              transferableCount === 0 ||
              !reasonCheck.valid
            }
          >
            <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
            <span>Konfirmasi Alihkan ({transferableCount})</span>
          </Button>
        </div>
      </form>
    </Modal>
  );
}
