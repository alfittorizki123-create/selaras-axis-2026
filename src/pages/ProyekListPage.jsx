import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRight,
  Calendar,
  FolderPlus,
  Pencil,
  RotateCcw,
  Search,
  Trash2,
} from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, isOverdue, offsetDate } from '../utils/format.js';
import { validateMaxLength } from '../utils/inputLimits.js';
import { getProjectDeletionSummary, getProjectProgress } from '../utils/summary.js';
import {
  Button,
  Card,
  CharLimitHint,
  EmptyState,
  ProgressBar,
  ProjectDot,
  ProjectStatusBadge,
  RoleNoticeBanner,
  getProjectSwatch,
} from '../components/ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../components/ui/Modal.jsx';

export function ProyekListPage({
  onOpenProjectTasks,
  filterState = null,
  onFilterStateChange = null,
  openCreateRequestKey = 0,
}) {
  const { projects, tasks, activeUser, isLead, createProject, updateProject, deleteProject } =
    useWorkspace();

  const [projectModalOpen, setProjectModalOpen] = useState(false);
  const [editingProject, setEditingProject] = useState(null);
  const [deleteTarget, setDeleteTarget] = useState(null);

  const [internalSearch, setInternalSearch] = useState('');
  const [internalSortBy, setInternalSortBy] = useState('deadline-asc');
  const search = filterState ? filterState.search : internalSearch;
  const sortBy = filterState ? filterState.sortBy : internalSortBy;
  const setSearch = (next) => {
    if (onFilterStateChange) {
      onFilterStateChange((prev) => ({ ...prev, search: next }));
    } else {
      setInternalSearch(next);
    }
  };
  const setSortBy = (next) => {
    if (onFilterStateChange) {
      onFilterStateChange((prev) => ({ ...prev, sortBy: next }));
    } else {
      setInternalSortBy(next);
    }
  };

  const [projName, setProjName] = useState('');
  const [projTag, setProjTag] = useState('');
  const [projDesc, setProjDesc] = useState('');
  const [projDeadline, setProjDeadline] = useState(offsetDate(14));
  const [projError, setProjError] = useState('');

  const hasUnsavedProjectDraft =
    projectModalOpen &&
    (editingProject
      ? projName !== editingProject.name ||
        projTag !== (editingProject.categoryTag || '') ||
        projDesc !== (editingProject.description || '') ||
        projDeadline !== (editingProject.deadline || '')
      : Boolean(projName.trim() || projTag.trim() || projDesc.trim()));

  useUnsavedDraft('proyek-list-form-modal', hasUnsavedProjectDraft);

  useEffect(() => {
    setProjectModalOpen(false);
    setEditingProject(null);
    setDeleteTarget(null);
    setProjName('');
    setProjTag('');
    setProjDesc('');
    setProjError('');
  }, [activeUser?.id, isLead]);

  useEffect(() => {
    if (!openCreateRequestKey || !isLead) return;
    setEditingProject(null);
    setProjName('');
    setProjTag('');
    setProjDesc('');
    setProjDeadline(offsetDate(14));
    setProjError('');
    setProjectModalOpen(true);
  }, [openCreateRequestKey, isLead]);

  const openCreateModal = () => {
    setEditingProject(null);
    setProjName('');
    setProjTag('');
    setProjDesc('');
    setProjDeadline(offsetDate(14));
    setProjError('');
    setProjectModalOpen(true);
  };

  const openEditModal = (project) => {
    setEditingProject(project);
    setProjName(project.name);
    setProjTag(project.categoryTag || '');
    setProjDesc(project.description || '');
    setProjDeadline(project.deadline || offsetDate(14));
    setProjError('');
    setProjectModalOpen(true);
  };

  const closeProjectModal = () => {
    setProjectModalOpen(false);
    setEditingProject(null);
    setProjError('');
  };

  const handleSaveProject = (e) => {
    e.preventDefault();
    if (projName.trim().length < 3) {
      setProjError('Nama proyek wajib diisi minimal 3 karakter.');
      return;
    }
    const nameMax = validateMaxLength(projName, 'PROJECT_NAME', {
      existingValue: editingProject?.name,
    });
    if (!nameMax.ok) {
      setProjError(nameMax.error);
      return;
    }
    const descMax = validateMaxLength(projDesc, 'PROJECT_DESCRIPTION', {
      existingValue: editingProject?.description,
    });
    if (!descMax.ok) {
      setProjError(descMax.error);
      return;
    }
    if (!projDeadline) {
      setProjError('Target tenggat proyek wajib diisi.');
      return;
    }

    const payload = {
      name: projName,
      categoryTag: projTag || 'Umum',
      description: projDesc,
      deadline: projDeadline,
    };

    const res = editingProject
      ? updateProject(editingProject.id, payload)
      : createProject(payload);

    if (res.ok) {
      closeProjectModal();
    } else if (res.error) {
      setProjError(res.error);
    }
  };

  const visibleProjects = useMemo(() => {
    const q = search.trim().toLowerCase();
    const enriched = projects
      .filter((proj) => {
        if (!q) return true;
        const hay = `${proj.name} ${proj.categoryTag || ''} ${proj.description || ''}`.toLowerCase();
        return hay.includes(q);
      })
      .map((proj) => ({
        proj,
        prog: getProjectProgress(proj.id, tasks),
      }));

    enriched.sort((a, b) => {
      switch (sortBy) {
        case 'progress-asc':
          return a.prog.percent - b.prog.percent;
        case 'progress-desc':
          return b.prog.percent - a.prog.percent;
        case 'name-asc':
          return a.proj.name.localeCompare(b.proj.name, 'id');
        case 'deadline-asc':
        default:
          return String(a.proj.deadline || '').localeCompare(String(b.proj.deadline || ''));
      }
    });

    return enriched;
  }, [projects, tasks, search, sortBy]);

  return (
    <div className="space-y-6">
      {/* Header + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
            Portofolio &amp; Inisiatif
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-[26px] dark:text-[#F6F7ED]">
            Daftar{' '}
            <span className="font-editorial-serif text-[1.08em] font-normal">Proyek</span>
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            {isLead
              ? 'Pilih proyek untuk mengelola tugasnya, atau ubah detail & target tenggat proyek.'
              : 'Pilih proyek untuk melihat daftar tugas dan progres kolaborasi tim.'}
          </p>
        </div>

        {isLead && (
          <Button onClick={openCreateModal} className="shrink-0">
            <FolderPlus className="h-4 w-4" aria-hidden="true" />
            <span>Proyek Baru</span>
          </Button>
        )}
      </div>

      {!isLead && (
        <RoleNoticeBanner>
          <strong>Mode Anggota:</strong> Pantau progres proyek. <strong>Lead</strong> mengelola proyek.
        </RoleNoticeBanner>
      )}

      {/* Toolbar Cari & Urutkan Proyek */}
      {projects.length > 0 && (
        <Card className="p-3.5">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-1 flex-wrap items-center gap-2">
              <div className="relative min-w-[200px] flex-1 sm:max-w-xs">
                <Search
                  className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
                  aria-hidden="true"
                />
                <label htmlFor="v2-project-search" className="sr-only">
                  Cari proyek
                </label>
                <input
                  id="v2-project-search"
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Cari nama, label, atau deskripsi..."
                  className="h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/80 pr-3 pl-9 text-xs font-medium text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                />
              </div>

              <label htmlFor="v2-project-sort" className="sr-only">
                Urutkan proyek
              </label>
              <select
                id="v2-project-sort"
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="h-10 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-xs font-medium text-[#1F1F1F] cursor-pointer dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              >
                <option value="deadline-asc">Urutkan: Tenggat Terdekat</option>
                <option value="progress-asc">Urutkan: Progres Terendah</option>
                <option value="progress-desc">Urutkan: Progres Tertinggi</option>
                <option value="name-asc">Urutkan: Nama (A–Z)</option>
              </select>

              {search.trim() !== '' && (
                <Button size="sm" variant="ghost" onClick={() => setSearch('')}>
                  <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Reset</span>
                </Button>
              )}
            </div>

            <p className="text-xs font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
              {visibleProjects.length} dari {projects.length} proyek
            </p>
          </div>
        </Card>
      )}

      {projects.length === 0 ? (
        <EmptyState
          title="Belum ada proyek"
          description={
            isLead
              ? 'Buat proyek pertama Anda untuk mulai membagi tugas ke anggota tim.'
              : 'Belum ada proyek yang dibuat oleh Lead ruang kerja.'
          }
          action={
            isLead ? (
              <Button onClick={openCreateModal}>
                <FolderPlus className="h-4 w-4" aria-hidden="true" />
                <span>Buat Proyek Baru</span>
              </Button>
            ) : null
          }
        />
      ) : visibleProjects.length === 0 ? (
        <EmptyState
          title="Proyek tidak ditemukan"
          description="Coba ubah kata kunci pencarian proyek di atas."
          action={
            <Button size="sm" variant="secondary" onClick={() => setSearch('')}>
              Reset Pencarian
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-3">
          {visibleProjects.map(({ proj, prog }) => {
            const swatch = getProjectSwatch(proj.id);
            const overdueInProj = tasks.filter(
              (t) => t.projectId === proj.id && isOverdue(t.dueDate, t.status)
            ).length;

            return (
              <Card
                key={proj.id}
                className="group flex flex-col justify-between p-5 transition-all duration-150 hover:-translate-y-0.5 hover:border-neutral-400 dark:hover:border-neutral-600"
              >
                <div>
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span
                        className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-[11px] font-medium ${swatch.pillClass}`}
                      >
                        <ProjectDot projectId={proj.id} />
                        <span>{proj.categoryTag}</span>
                      </span>
                      <ProjectStatusBadge isCompleted={prog.isCompleted} />
                    </div>

                    {isLead && (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => openEditModal(proj)}
                          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
                          aria-label={`Edit proyek ${proj.name}`}
                          title="Edit Proyek"
                        >
                          <Pencil className="h-4 w-4" aria-hidden="true" />
                        </button>

                        <button
                          type="button"
                          onClick={() => setDeleteTarget(proj)}
                          className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#FFF1F2] hover:text-[#BE123C] dark:text-neutral-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                          aria-label={`Hapus proyek ${proj.name}`}
                          title="Hapus Proyek"
                        >
                          <Trash2 className="h-4 w-4" aria-hidden="true" />
                        </button>
                      </div>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={() => onOpenProjectTasks(proj.id)}
                    className="mt-3 block w-full [overflow-wrap:anywhere] text-left text-base font-semibold leading-snug text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                  >
                    {proj.name}
                  </button>

                  <p className="mt-1.5 line-clamp-2 [overflow-wrap:anywhere] text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
                    {proj.description || 'Belum ada deskripsi proyek.'}
                  </p>
                </div>

                <div className="mt-5 space-y-3 border-t border-neutral-200/80 pt-3.5 dark:border-neutral-800">
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between text-xs tabular-nums">
                      <span className="font-medium text-neutral-600 dark:text-neutral-300">
                        Progres{' '}
                        <span className="font-mono text-[11px] text-neutral-500 dark:text-neutral-400">
                          ({prog.done}/{prog.total})
                        </span>
                      </span>
                      <span className="font-mono text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                        {prog.percent}%
                      </span>
                    </div>
                    <ProgressBar percent={prog.percent} label={`Progres ${proj.name}`} />
                  </div>

                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-mono text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                      <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{formatDateID(proj.deadline)}</span>
                      {overdueInProj > 0 && (
                        <span className="font-medium text-[#BE123C] dark:text-rose-400">
                          · {overdueInProj} telat
                        </span>
                      )}
                    </span>

                    <button
                      type="button"
                      onClick={() => onOpenProjectTasks(proj.id)}
                      className="inline-flex items-center gap-1 font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                    >
                      <span>Buka proyek</span>
                      <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5" aria-hidden="true" />
                    </button>
                  </div>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Modal
        open={projectModalOpen}
        onClose={closeProjectModal}
        title={editingProject ? 'Edit Proyek' : 'Buat Proyek Baru'}
        subtitle={
          editingProject
            ? 'Perbarui nama, label, deskripsi, atau target tenggat proyek.'
            : 'Tambahkan proyek baru untuk mengelompokkan tugas tim.'
        }
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSaveProject} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="v2-proj-name"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Nama Proyek *
            </label>
            <input
              id="v2-proj-name"
              type="text"
              value={projName}
              aria-invalid={Boolean(projError)}
              aria-describedby={projError ? 'v2-proj-error' : undefined}
              onChange={(e) => {
                setProjName(e.target.value);
                if (projError) setProjError('');
              }}
              placeholder="Contoh: Kampanye Peluncuran Aplikasi"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            <CharLimitHint value={projName} limitKey="PROJECT_NAME" />
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div>
              <label
                htmlFor="v2-proj-tag"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Bidang / Label
              </label>
              <input
                id="v2-proj-tag"
                type="text"
                value={projTag}
                onChange={(e) => setProjTag(e.target.value)}
                placeholder="Misal: Operasional"
                className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>

            <div>
              <label
                htmlFor="v2-proj-deadline"
                className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
              >
                Target Tenggat *
              </label>
              <input
                id="v2-proj-deadline"
                type="date"
                value={projDeadline}
                aria-invalid={Boolean(projError && !projDeadline)}
                aria-describedby={projError ? 'v2-proj-error' : undefined}
                onChange={(e) => {
                  setProjDeadline(e.target.value);
                  if (projError) setProjError('');
                }}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>
          </div>

          <div>
            <label
              htmlFor="v2-proj-desc"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Deskripsi Singkat
            </label>
            <textarea
              id="v2-proj-desc"
              rows={2}
              value={projDesc}
              onChange={(e) => {
                setProjDesc(e.target.value);
                if (projError) setProjError('');
              }}
              placeholder="Tujuan utama proyek..."
              className="mt-1.5 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            <CharLimitHint value={projDesc} limitKey="PROJECT_DESCRIPTION" />
          </div>

          {projError && (
            <p
              id="v2-proj-error"
              role="alert"
              className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {projError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={closeProjectModal}>
              Batal
            </Button>
            <Button type="submit">{editingProject ? 'Simpan Perubahan' : 'Simpan Proyek'}</Button>
          </div>
        </form>
      </Modal>

      {(() => {
        const delSummary = deleteTarget
          ? getProjectDeletionSummary(deleteTarget, tasks)
          : null;
        return (
          <ConfirmDialog
            open={Boolean(deleteTarget)}
            onClose={() => setDeleteTarget(null)}
            onConfirm={() => deleteTarget && deleteProject(deleteTarget.id)}
            title="Hapus Proyek Secara Permanen?"
            message={
              delSummary
                ? `Proyek "${delSummary.projectName}" akan dihapus permanen beserta seluruh data terkait dan tidak dapat dibatalkan.`
                : ''
            }
            confirmLabel="Ya, Hapus Proyek"
            confirmVariant="danger"
            holdToConfirm
          >
            {delSummary && (
              <div className="rounded-xl border border-rose-200/80 bg-[#FFF1F2]/70 p-3 text-xs text-neutral-700 dark:border-rose-900/60 dark:bg-rose-950/30 dark:text-neutral-200">
                <p className="font-semibold text-[#BE123C] dark:text-rose-300">
                  Dampak Penghapusan ({delSummary.projectName}):
                </p>
                <ul className="mt-1.5 space-y-1 font-mono text-[11px] tabular-nums">
                  <li>• Total tugas: {delSummary.totalTasks} tugas</li>
                  <li>
                    • Rincian status: {delSummary.activeTasks} tugas aktif, {delSummary.doneTasks}{' '}
                    tugas selesai
                  </li>
                  <li>
                    • Lampiran ikut terhapus: {delSummary.attachmentCount} lampiran (
                    {delSummary.fileAttachmentCount} file lokal)
                  </li>
                </ul>
              </div>
            )}
          </ConfirmDialog>
        );
      })()}
    </div>
  );
}
