import { useEffect, useRef, useState } from 'react';
import { AlertTriangle } from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../../store/WorkspaceContext.jsx';
import { offsetDate } from '../../utils/format.js';
import { validateMaxLength } from '../../utils/inputLimits.js';
import { evaluateCapacityGuard, validateTaskDueDateAgainstProject } from '../../utils/taskGuards.js';
import { Button, CharLimitHint } from '../ui/Primitives.jsx';
import { Modal } from '../ui/Modal.jsx';

export function TaskFormModal({
  open,
  onClose,
  defaultProjectId = null,
  defaultDueDate = null,
}) {
  const { projects, members, tasks, activeUser, createTask } = useWorkspace();

  const [projectId, setProjectId] = useState(defaultProjectId || projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState(activeUser?.id || members[0]?.id || '');
  const [dueDate, setDueDate] = useState(defaultDueDate || offsetDate(4));
  const [errors, setErrors] = useState({});
  const [isShaking, setIsShaking] = useState(false);
  const prevUserIdRef = useRef(activeUser?.id);
  const titleInputRef = useRef(null);
  const dueInputRef = useRef(null);
  const descInputRef = useRef(null);

  useUnsavedDraft(
    'task-form-modal',
    open && Boolean(title.trim().length > 0 || description.trim().length > 0)
  );

  useEffect(() => {
    if (prevUserIdRef.current !== activeUser?.id) {
      prevUserIdRef.current = activeUser?.id;
      if (open) {
        setTitle('');
        setDescription('');
        setErrors({});
        onClose?.();
      }
    }
  }, [activeUser?.id, open, onClose]);

  useEffect(() => {
    if (!open) return;
    setProjectId(
      defaultProjectId && defaultProjectId !== 'all'
        ? defaultProjectId
        : projects[0]?.id || ''
    );
    setTitle('');
    setDescription('');
    setAssigneeId(activeUser?.id || members[0]?.id || '');
    setDueDate(defaultDueDate || offsetDate(4));
    setErrors({});
    setIsShaking(false);
  }, [open, defaultProjectId, defaultDueDate, projects, members, activeUser]);

  useEffect(() => {
    if (!open) return undefined;
    const rafId = window.requestAnimationFrame(() => {
      titleInputRef.current?.focus();
    });
    return () => window.cancelAnimationFrame(rafId);
  }, [open]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (title.trim().length < 3) {
      nextErrors.title = 'Judul tugas wajib diisi minimal 3 karakter.';
    } else {
      const titleMax = validateMaxLength(title, 'TASK_TITLE');
      if (!titleMax.ok) nextErrors.title = titleMax.error;
    }
    const descMax = validateMaxLength(description, 'TASK_DESCRIPTION');
    if (!descMax.ok) {
      nextErrors.description = descMax.error;
    }
    if (!projectId) {
      nextErrors.projectId = 'Pilih proyek terlebih dahulu.';
    }
    if (!assigneeId) {
      nextErrors.assigneeId = 'Pilih penanggung jawab tugas.';
    }
    if (!dueDate) {
      nextErrors.dueDate = 'Tenggat waktu wajib diisi.';
    } else {
      const selectedProject = projects.find((p) => p.id === projectId);
      const dateCheck = validateTaskDueDateAgainstProject(dueDate, selectedProject?.deadline);
      if (dateCheck.isExceeding) {
        nextErrors.dueDate = dateCheck.message;
      }
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      setIsShaking(true);
      if (nextErrors.title) {
        titleInputRef.current?.focus();
      } else if (nextErrors.dueDate) {
        dueInputRef.current?.focus();
      } else if (nextErrors.description) {
        descInputRef.current?.focus();
      }
      return;
    }

    const res = createTask({
      projectId,
      title,
      description,
      assigneeId,
      dueDate,
    });

    if (res.ok) onClose();
  };

  const capacityGuard = assigneeId
    ? evaluateCapacityGuard(assigneeId, tasks, offsetDate(0))
    : null;
  const selectedMember = members.find((m) => m.id === assigneeId);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Buat Tugas Baru"
      subtitle="Tambahkan tugas baru lalu pilih anggota penanggung jawabnya."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} noValidate className="space-y-4">
        <div>
          <label
            htmlFor="v2-task-title"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Judul Tugas *
          </label>
          <input
            ref={titleInputRef}
            id="v2-task-title"
            type="text"
            value={title}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'v2-task-title-error' : undefined}
            onAnimationEnd={() => setIsShaking(false)}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
            }}
            placeholder="Contoh: Siapkan materi presentasi bulanan"
            className={`mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm text-[#1F1F1F] placeholder:text-neutral-400 transition-colors dark:bg-[#141413] dark:text-[#F4F4F0] ${
              errors.title
                ? `${isShaking ? 'animate-input-shake ' : ''}border-[#BE123C] dark:border-rose-500`
                : 'border-neutral-200 dark:border-neutral-700'
            }`}
          />
          {errors.title && (
            <p
              id="v2-task-title-error"
              role="alert"
              className="animate-error-in mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {errors.title}
            </p>
          )}
          <CharLimitHint value={title} limitKey="TASK_TITLE" />
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="v2-task-project"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Proyek *
            </label>
            <select
              id="v2-task-project"
              value={projectId}
              aria-invalid={Boolean(errors.projectId)}
              aria-describedby={errors.projectId ? 'v2-task-project-error' : undefined}
              onChange={(e) => {
                setProjectId(e.target.value);
                if (errors.projectId) setErrors((prev) => ({ ...prev, projectId: '' }));
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {errors.projectId && (
              <p
                id="v2-task-project-error"
                role="alert"
                className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400"
              >
                {errors.projectId}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="v2-task-due"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Tenggat Waktu *
            </label>
            <input
              ref={dueInputRef}
              id="v2-task-due"
              type="date"
              value={dueDate}
              aria-invalid={Boolean(errors.dueDate)}
              aria-describedby={errors.dueDate ? 'v2-task-due-error' : undefined}
              onAnimationEnd={() => setIsShaking(false)}
              onChange={(e) => {
                setDueDate(e.target.value);
                if (errors.dueDate) setErrors((prev) => ({ ...prev, dueDate: '' }));
              }}
              className={`mt-1.5 min-h-11 w-full rounded-xl border bg-white px-3 text-sm text-[#1F1F1F] transition-colors dark:bg-[#141413] dark:text-[#F4F4F0] ${
                errors.dueDate
                  ? `${isShaking ? 'animate-input-shake ' : ''}border-[#BE123C] dark:border-rose-500`
                  : 'border-neutral-200 dark:border-neutral-700'
              }`}
            />
            {errors.dueDate && (
              <p
                id="v2-task-due-error"
                role="alert"
                className="animate-error-in mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400"
              >
                {errors.dueDate}
              </p>
            )}
          </div>
        </div>

        <div>
          <label
            htmlFor="v2-task-assignee"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Tugaskan Kepada *
          </label>
          <select
            id="v2-task-assignee"
            value={assigneeId}
            aria-invalid={Boolean(errors.assigneeId)}
            aria-describedby={errors.assigneeId ? 'v2-task-assignee-error' : undefined}
            onChange={(e) => {
              setAssigneeId(e.target.value);
              if (errors.assigneeId) setErrors((prev) => ({ ...prev, assigneeId: '' }));
            }}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          >
            {members.map((m) => (
              <option key={m.id} value={m.id}>
                {m.name} — {m.title}
              </option>
            ))}
          </select>
          {errors.assigneeId && (
            <p
              id="v2-task-assignee-error"
              role="alert"
              className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {errors.assigneeId}
            </p>
          )}
          {capacityGuard?.isOverloaded && (
            <div
              role="status"
              className="mt-2 flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50/90 p-2.5 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200"
            >
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400" aria-hidden="true" />
              <div className="space-y-1 leading-snug">
                <p className="font-semibold">
                  Peringatan Kapasitas ({selectedMember?.name || 'Anggota ini'}):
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
            htmlFor="v2-task-desc"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Deskripsi Singkat (Opsional)
          </label>
          <textarea
            ref={descInputRef}
            id="v2-task-desc"
            rows={3}
            value={description}
            aria-invalid={Boolean(errors.description)}
            aria-describedby={errors.description ? 'v2-task-desc-error' : undefined}
            onChange={(e) => {
              setDescription(e.target.value);
              if (errors.description) setErrors((prev) => ({ ...prev, description: '' }));
            }}
            placeholder="Jelaskan hasil yang diharapkan dari tugas ini..."
            className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          />
          {errors.description && (
            <p
              id="v2-task-desc-error"
              role="alert"
              className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {errors.description}
            </p>
          )}
          <CharLimitHint value={description} limitKey="TASK_DESCRIPTION" />
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit">Simpan Tugas</Button>
        </div>
      </form>
    </Modal>
  );
}
