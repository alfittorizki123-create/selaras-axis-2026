import { useEffect, useState } from 'react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { offsetDate } from '../../utils/format.js';
import { Button } from '../ui/Primitives.jsx';
import { Modal } from '../ui/Modal.jsx';

export function TaskFormModal({
  open,
  onClose,
  defaultProjectId = null,
  defaultDueDate = null,
}) {
  const { projects, members, activeUser, createTask } = useWorkspace();

  const [projectId, setProjectId] = useState(defaultProjectId || projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [assigneeId, setAssigneeId] = useState(activeUser?.id || members[0]?.id || '');
  const [dueDate, setDueDate] = useState(defaultDueDate || offsetDate(4));
  const [errors, setErrors] = useState({});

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
  }, [open, defaultProjectId, defaultDueDate, projects, members, activeUser]);

  const handleSubmit = (e) => {
    e.preventDefault();
    const nextErrors = {};
    if (title.trim().length < 3) {
      nextErrors.title = 'Judul tugas wajib diisi minimal 3 karakter.';
    }
    if (!projectId) {
      nextErrors.projectId = 'Pilih proyek terlebih dahulu.';
    }
    if (!assigneeId) {
      nextErrors.assigneeId = 'Pilih penanggung jawab tugas.';
    }
    if (!dueDate) {
      nextErrors.dueDate = 'Tenggat waktu wajib diisi.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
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
            id="v2-task-title"
            type="text"
            value={title}
            aria-invalid={Boolean(errors.title)}
            aria-describedby={errors.title ? 'v2-task-title-error' : undefined}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
            }}
            placeholder="Contoh: Siapkan materi presentasi bulanan"
            className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          />
          {errors.title && (
            <p
              id="v2-task-title-error"
              role="alert"
              className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {errors.title}
            </p>
          )}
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
              id="v2-task-due"
              type="date"
              value={dueDate}
              aria-invalid={Boolean(errors.dueDate)}
              aria-describedby={errors.dueDate ? 'v2-task-due-error' : undefined}
              onChange={(e) => {
                setDueDate(e.target.value);
                if (errors.dueDate) setErrors((prev) => ({ ...prev, dueDate: '' }));
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            {errors.dueDate && (
              <p
                id="v2-task-due-error"
                role="alert"
                className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400"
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
        </div>

        <div>
          <label
            htmlFor="v2-task-desc"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Deskripsi Singkat (Opsional)
          </label>
          <textarea
            id="v2-task-desc"
            rows={3}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan hasil yang diharapkan dari tugas ini..."
            className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          />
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
