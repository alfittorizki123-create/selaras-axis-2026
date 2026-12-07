import { useEffect, useMemo, useState } from 'react';
import { AlertTriangle, UserCheck } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';
import { offsetDate } from '../../utils/format.js';
import {
  findRecommendedAssignee,
  getMemberLoad,
  simulateMemberLoad,
  WEIGHT_META,
} from '../../utils/workload.js';
import { Button } from '../ui/Primitives.jsx';
import { Modal } from '../ui/Modal.jsx';

export function TaskFormModal({ open, onClose, defaultProjectId = null }) {
  const { projects, members, tasks, createTask } = useWorkspace();

  const [projectId, setProjectId] = useState(defaultProjectId || projects[0]?.id || '');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [weight, setWeight] = useState(2);
  const [assigneeId, setAssigneeId] = useState(members[1]?.id || members[0]?.id || '');
  const [dueDate, setDueDate] = useState(offsetDate(4));
  const [subtasksText, setSubtasksText] = useState('');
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
    setWeight(2);
    setAssigneeId(members[1]?.id || members[0]?.id || '');
    setDueDate(offsetDate(4));
    setSubtasksText('');
    setErrors({});
  }, [open, defaultProjectId, projects, members]);

  const selectedMember = members.find((m) => m.id === assigneeId);

  const projectedLoad = useMemo(() => {
    if (!selectedMember) return null;
    return simulateMemberLoad(selectedMember, tasks, weight);
  }, [selectedMember, tasks, weight]);

  const recommended = useMemo(
    () => findRecommendedAssignee(members, tasks, weight, assigneeId),
    [members, tasks, weight, assigneeId]
  );

  const willOverload = projectedLoad?.level === 'overload';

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
      nextErrors.assigneeId = 'Pilih anggota penerima tugas.';
    }
    if (!dueDate) {
      nextErrors.dueDate = 'Tenggat waktu wajib diisi.';
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    const subtasks = subtasksText
      .split('\n')
      .map((line) => line.trim())
      .filter(Boolean);

    const res = createTask({
      projectId,
      title,
      description,
      weight,
      assigneeId,
      dueDate,
      subtasks,
      forcedOverload: willOverload,
    });

    if (res.ok) onClose();
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Buat Tugas Baru"
      subtitle="Isi detail tugas dan pilih penanggung jawab."
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div>
          <label
            htmlFor="task-title"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Judul Tugas *
          </label>
          <input
            id="task-title"
            type="text"
            value={title}
            onChange={(e) => {
              setTitle(e.target.value);
              if (errors.title) setErrors((prev) => ({ ...prev, title: '' }));
            }}
            placeholder="Contoh: Susun materi presentasi evaluasi bulanan"
            className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          />
          {errors.title && (
            <p className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400">
              {errors.title}
            </p>
          )}
        </div>

        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
          <div>
            <label
              htmlFor="task-project"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Proyek *
            </label>
            <select
              id="task-project"
              value={projectId}
              onChange={(e) => setProjectId(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
            {errors.projectId && (
              <p className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400">
                {errors.projectId}
              </p>
            )}
          </div>

          <div>
            <label
              htmlFor="task-due"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Tenggat Waktu *
            </label>
            <input
              id="task-due"
              type="date"
              value={dueDate}
              onChange={(e) => {
                setDueDate(e.target.value);
                if (errors.dueDate) setErrors((prev) => ({ ...prev, dueDate: '' }));
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            {errors.dueDate && (
              <p className="mt-1 text-xs font-medium text-[#BE123C] dark:text-rose-400">
                {errors.dueDate}
              </p>
            )}
          </div>
        </div>

        {/* Pilihan Bobot Beban (1 / 2 / 3) */}
        <fieldset>
          <legend className="block text-xs font-medium text-neutral-700 dark:text-neutral-200">
            Bobot Beban Tugas *
          </legend>
          <div className="mt-1.5 grid grid-cols-3 gap-2">
            {[1, 2, 3].map((w) => {
              const meta = WEIGHT_META[w];
              const active = weight === w;
              return (
                <button
                  key={w}
                  type="button"
                  onClick={() => setWeight(w)}
                  aria-pressed={active}
                  className={`min-h-11 rounded-xl border px-3 py-2 text-xs transition cursor-pointer ${
                    active
                      ? 'border-[#1F1F1F] bg-[#F6F7ED] font-semibold text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                      : 'border-neutral-200 bg-white font-medium text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#1C1C1B] dark:text-neutral-300'
                  }`}
                >
                  {meta.label} ({meta.points}p)
                </button>
              );
            })}
          </div>
        </fieldset>

        {/* Penerima Tugas + Peringatan Soft Guard Overload Real-Time */}
        <div>
          <label
            htmlFor="task-assignee"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Tugaskan Kepada *
          </label>
          <select
            id="task-assignee"
            value={assigneeId}
            onChange={(e) => setAssigneeId(e.target.value)}
            className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          >
            {members.map((m) => {
              const load = getMemberLoad(m, tasks);
              return (
                <option key={m.id} value={m.id}>
                  {m.name} — Saat ini {load.points}/{load.capacity} poin ({load.label} {load.percent}%)
                </option>
              );
            })}
          </select>

          {willOverload && selectedMember && (
            <div
              role="alert"
              className="mt-2.5 space-y-2.5 rounded-xl border border-rose-200/90 bg-[#FFF1F2] p-3.5 text-xs text-[#9F1239] dark:border-rose-900/70 dark:bg-rose-950/50 dark:text-rose-100"
            >
              <div className="flex items-start gap-2">
                <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-[#BE123C] dark:text-rose-400" />
                <p className="leading-relaxed">
                  <strong className="font-semibold">Beban penerima akan melewati kapasitas:</strong>{' '}
                  <strong className="font-semibold">{selectedMember.name}</strong> akan menjadi{' '}
                  <strong className="font-semibold tabular-nums">
                    {projectedLoad.points}/{projectedLoad.capacity} poin ({projectedLoad.percent}% — Overload)
                  </strong>
                  . Pilih anggota yang lebih longgar di bawah atau tetap simpan jika mendesak.
                </p>
              </div>
              {recommended && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => setAssigneeId(recommended.member.id)}
                >
                  <UserCheck className="h-3.5 w-3.5 text-[#1F1F1F] dark:text-[#F6F7ED]" />
                  <span>
                    Pilih anggota paling longgar: {recommended.member.name} (
                    {recommended.projected.percent}% • {recommended.projected.label})
                  </span>
                </Button>
              )}
            </div>
          )}
        </div>

        <div>
          <label
            htmlFor="task-desc"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Deskripsi Singkat
          </label>
          <textarea
            id="task-desc"
            rows={2}
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            placeholder="Jelaskan hasil yang diharapkan dari tugas ini..."
            className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          />
        </div>

        <div>
          <label
            htmlFor="task-subtasks"
            className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
          >
            Daftar Subtask Awal (Opsional — 1 baris untuk 1 langkah)
          </label>
          <textarea
            id="task-subtasks"
            rows={2}
            value={subtasksText}
            onChange={(e) => setSubtasksText(e.target.value)}
            placeholder={'Kumpulkan bahan utama\nLakukan pengecekan akhir'}
            className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
          />
        </div>

        <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
          <Button variant="secondary" onClick={onClose}>
            Batal
          </Button>
          <Button type="submit" variant={willOverload ? 'warning' : 'primary'}>
            {willOverload ? 'Tetap Simpan (Mendesak)' : 'Simpan Tugas'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}