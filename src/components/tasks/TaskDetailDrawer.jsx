import { useEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  ArrowRightLeft,
  Calendar,
  CheckCircle2,
  Download,
  ExternalLink,
  Eye,
  FileArchive,
  FileSpreadsheet,
  FileText,
  Image as ImageIcon,
  Link2,
  ListChecks,
  Lock,
  MessageSquare,
  Paperclip,
  Pencil,
  Play,
  Plus,
  RotateCcw,
  Send,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../../store/WorkspaceContext.jsx';
import {
  ATTACHMENT_ACCEPT_ATTR,
  formatFileSize,
  getAttachmentBlob,
  getAttachmentCategory,
  isImageAttachment,
  isPdfAttachment,
} from '../../utils/attachments.js';
import { formatDateID, formatDateTimeID, isOverdue } from '../../utils/format.js';
import { validateMaxLength } from '../../utils/inputLimits.js';
import { playSfx } from '../../utils/soundFx.js';
import { spawnCompletionBurst } from '../../utils/particleBurst.js';
import {
  canReopenTask,
  getSubtaskContributors,
  getTaskPrimaryAction,
  getUnmetDependencies,
  validateDependencies,
  validateTaskDueDateAgainstProject,
} from '../../utils/taskGuards.js';
import { getTaskStatusLabel, TASK_STATUS } from '../../utils/taskStatus.js';
import {
  Avatar,
  BlockedBadge,
  Button,
  CharLimitHint,
  OverdueBadge,
  ProgressBar,
  ProjectDot,
  RoleNoticeBanner,
  StatusBadge,
  WaitingPrerequisiteBadge,
} from '../ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../ui/Modal.jsx';
import { PluginSlot } from '../ui/PluginSlot.jsx';
import { ReassignTaskModal } from './ReassignTaskModal.jsx';

export function TaskDetailDrawer() {
  const {
    tasks,
    projects,
    members,
    activeUser,
    isLead,
    canManageTask,
    selectedTaskId,
    selectedTaskFocus,
    openTaskDetail,
    closeTaskDetail,
    requestTaskStatusChange,
    updateTaskInfo,
    updateTaskBlocker,
    updateTaskDependencies,
    addComment,
    addSubtask,
    toggleSubtask,
    deleteSubtask,
    addTaskAttachmentFile,
    addTaskAttachmentLink,
    removeTaskAttachment,
    deleteTask,
    notify,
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

  const fileInputRef = useRef(null);
  const [isUploadingFile, setIsUploadingFile] = useState(false);
  const [isDragOverFile, setIsDragOverFile] = useState(false);
  const [attachmentError, setAttachmentError] = useState('');
  const [showLinkForm, setShowLinkForm] = useState(false);
  const [linkUrl, setLinkUrl] = useState('');
  const [linkLabel, setLinkLabel] = useState('');
  const [linkError, setLinkError] = useState('');
  const [previewImage, setPreviewImage] = useState(null);
  const [deleteAttachmentTarget, setDeleteAttachmentTarget] = useState(null);
  const blockerInputRef = useRef(null);
  const blockerSectionRef = useRef(null);
  const dependenciesSectionRef = useRef(null);
  const [blockerReasonDraft, setBlockerReasonDraft] = useState('');
  const [blockerDraftOpen, setBlockerDraftOpen] = useState(false);
  const [blockerError, setBlockerError] = useState('');
  const [depError, setDepError] = useState('');

  const hasUnsavedDrawerDraft = Boolean(
    task &&
      (commentText.trim().length > 0 ||
        subtaskText.trim().length > 0 ||
        (showLinkForm && (linkUrl.trim().length > 0 || linkLabel.trim().length > 0)) ||
        (blockerDraftOpen &&
          blockerReasonDraft.trim() !== String(task.blockerReason || '').trim()) ||
        (isEditing &&
          (editTitle !== task.title ||
            editDesc !== (task.description || '') ||
            editProjectId !== task.projectId ||
            editDueDate !== task.dueDate)))
  );
  useUnsavedDraft('task-detail-drawer', hasUnsavedDrawerDraft);

  useEffect(() => {
    setCommentText('');
    setCommentError('');
    setSubtaskText('');
    setSubtaskError('');
    setDeleteConfirmOpen(false);
    setReassignModalOpen(false);
    setDeleteAttachmentTarget(null);
    setIsEditing(false);
    setEditError('');
    setAttachmentError('');
    setShowLinkForm(false);
    setLinkUrl('');
    setLinkLabel('');
    setLinkError('');
    setPreviewImage((prev) => {
      if (prev?.url) URL.revokeObjectURL(prev.url);
      return null;
    });
    setBlockerDraftOpen(false);
    setBlockerError('');
    setDepError('');
  }, [selectedTaskId]);

  useEffect(() => {
    setCommentText('');
    setCommentError('');
    setSubtaskText('');
    setSubtaskError('');
    setIsEditing(false);
    setEditError('');
    setReassignModalOpen(false);
    setDeleteConfirmOpen(false);
    setDeleteAttachmentTarget(null);
    setBlockerDraftOpen(false);
    setBlockerReasonDraft(task?.blockerReason || '');
    setBlockerError('');
    setDepError('');
    setShowLinkForm(false);
    setLinkUrl('');
    setLinkLabel('');
    setLinkError('');
    setAttachmentError('');
  }, [activeUser?.id, isLead]);

  useEffect(() => {
    if (!selectedTaskId || !selectedTaskFocus?.section) return;
    const targetRef =
      selectedTaskFocus.section === 'blocker'
        ? blockerSectionRef
        : selectedTaskFocus.section === 'dependencies'
          ? dependenciesSectionRef
          : null;
    if (!targetRef) return;
    const timer = window.setTimeout(() => {
      targetRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }, 120);
    return () => window.clearTimeout(timer);
  }, [selectedTaskId, selectedTaskFocus?.seq, selectedTaskFocus?.section]);

  useEffect(() => {
    setBlockerReasonDraft(task?.blockerReason || '');
    if (task?.blocked) {
      setBlockerDraftOpen(false);
    }
  }, [selectedTaskId, task?.blockerReason, task?.blocked]);

  useEffect(() => {
    return () => {
      if (previewImage?.url) {
        URL.revokeObjectURL(previewImage.url);
      }
    };
  }, [previewImage]);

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
  const isDone = task.status === TASK_STATUS.DONE;
  const isTodo = task.status === TASK_STATUS.TODO;
  const unmetDeps = getUnmetDependencies(task, tasks);
  const reopenGuard = isDone ? canReopenTask(task.id, tasks) : { allowed: true, dependentTaskIds: [], dependentTaskTitles: [] };
  const canWork = canManageTask(task);
  const primaryAction = getTaskPrimaryAction(task, tasks, canWork);
  const subtasks = Array.isArray(task.subtasks) ? task.subtasks : [];
  const subtasksDone = subtasks.filter((s) => s.done).length;
  const subtaskPercent =
    subtasks.length === 0 ? 0 : Math.round((subtasksDone / subtasks.length) * 100);
  const attachments = Array.isArray(task.attachments) ? task.attachments : [];

  const handleUploadSelectedFile = async (file) => {
    if (!file || isUploadingFile) return;
    setAttachmentError('');
    setIsUploadingFile(true);
    try {
      const res = await addTaskAttachmentFile(task.id, file);
      if (!res.ok) {
        setAttachmentError(res.error || 'Gagal mengunggah file.');
      }
    } catch {
      setAttachmentError('Terjadi kendala saat menyimpan file di browser.');
    } finally {
      setIsUploadingFile(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleAddLinkAttachment = (e) => {
    e.preventDefault();
    const res = addTaskAttachmentLink(task.id, { label: linkLabel, url: linkUrl });
    if (!res.ok) {
      setLinkError(res.error || 'Tautan tidak valid.');
      return;
    }
    setLinkUrl('');
    setLinkLabel('');
    setLinkError('');
    setShowLinkForm(false);
  };

  const triggerBlobDownload = (blob, fileName) => {
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 15000);
  };

  const handleDownloadAttachment = async (att) => {
    setAttachmentError('');
    const blob = await getAttachmentBlob(att);
    if (!blob) {
      setAttachmentError(`Isi file "${att.name}" tidak tersedia di penyimpanan browser saat ini.`);
      return;
    }
    triggerBlobDownload(blob, att.name);
  };

  const handleOpenPdfAttachment = async (att) => {
    setAttachmentError('');
    const blob = await getAttachmentBlob(att);
    if (!blob) {
      setAttachmentError(`Isi file "${att.name}" tidak tersedia di penyimpanan browser saat ini.`);
      return;
    }
    const url = URL.createObjectURL(blob);
    try {
      window.open(url, '_blank', 'noopener,noreferrer');
      setTimeout(() => URL.revokeObjectURL(url), 60000);
    } catch {
      URL.revokeObjectURL(url);
      triggerBlobDownload(blob, att.name);
      notify('Gagal membuka pratinjau tab baru; PDF langsung diunduh.', 'info');
    }
  };

  const handlePreviewImageAttachment = async (att) => {
    setAttachmentError('');
    if (previewImage?.id === att.id) {
      setPreviewImage(null);
      return;
    }
    const blob = await getAttachmentBlob(att);
    if (!blob) {
      setAttachmentError(`Pratinjau "${att.name}" tidak tersedia di penyimpanan browser saat ini.`);
      return;
    }
    const url = URL.createObjectURL(blob);
    setPreviewImage({ id: att.id, name: att.name, url });
  };

  const handleRemoveAttachment = (attId) => {
    if (previewImage?.id === attId) {
      setPreviewImage(null);
    }
    removeTaskAttachment(task.id, attId);
  };

  const renderAttachmentIcon = (att) => {
    const category = getAttachmentCategory(att);
    if (category === 'link') return <Link2 className="h-4 w-4 text-neutral-600 dark:text-neutral-300" aria-hidden="true" />;
    if (category === 'image') return <ImageIcon className="h-4 w-4 text-neutral-600 dark:text-neutral-300" aria-hidden="true" />;
    if (category === 'sheet') return <FileSpreadsheet className="h-4 w-4 text-neutral-600 dark:text-neutral-300" aria-hidden="true" />;
    if (category === 'archive') return <FileArchive className="h-4 w-4 text-neutral-600 dark:text-neutral-300" aria-hidden="true" />;
    return <FileText className="h-4 w-4 text-neutral-600 dark:text-neutral-300" aria-hidden="true" />;
  };

  const formatAttachmentMeta = (att) => {
    const uploader = members.find((m) => m.id === att.uploadedById);
    const uploaderName = uploader?.name?.split(' ')[0] || 'Anggota';
    if (att.kind === 'link') {
      let host = 'Tautan';
      try {
        host = new URL(att.url).hostname.replace(/^www\./i, '');
      } catch {
        host = 'Tautan';
      }
      return `Tautan (${host}) · ${uploaderName} · ${formatDateTimeID(att.uploadedAt)}`;
    }
    const dotIdx = att.name.lastIndexOf('.');
    const extLabel = dotIdx !== -1 ? att.name.slice(dotIdx + 1).toUpperCase() : 'FILE';
    return `${extLabel} · ${formatFileSize(att.size)} · ${uploaderName} · ${formatDateTimeID(
      att.uploadedAt
    )}`;
  };

  const handleToggleSubtask = (item) => {
    if (!canWork) return;
    toggleSubtask(task.id, item.id);
    playSfx(item.done ? 'tick' : 'complete');
  };

  const handleTaskStatusChange = (nextStatus, event = null) => {
    if (!canWork) return;
    const res = requestTaskStatusChange(task.id, nextStatus);
    if (res?.ok && !res?.pendingConfirmation) {
      playSfx(nextStatus === TASK_STATUS.DONE ? 'complete' : 'tick');
      if (nextStatus === TASK_STATUS.DONE) {
        spawnCompletionBurst(event);
      }
    }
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
    const titleMax = validateMaxLength(editTitle, 'TASK_TITLE', { existingValue: task.title });
    if (!titleMax.ok) {
      setEditError(titleMax.error);
      return;
    }
    const descMax = validateMaxLength(editDesc, 'TASK_DESCRIPTION', {
      existingValue: task.description,
    });
    if (!descMax.ok) {
      setEditError(descMax.error);
      return;
    }
    if (!editDueDate) {
      setEditError('Tenggat waktu wajib diisi.');
      return;
    }
    const targetProject = projects.find((p) => p.id === editProjectId);
    const dueGuard = validateTaskDueDateAgainstProject(editDueDate, targetProject?.deadline);
    if (dueGuard.isExceeding) {
      setEditError(dueGuard.message || 'Tenggat tugas melewati tenggat proyek.');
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
    } else if (res.error) {
      setEditError(res.error);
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
          {/* Catatan peran saat Member membuka tugas rekan lain */}
          {!canWork && (
            <RoleNoticeBanner>
              Tugas milik <strong>{assignee?.name || 'rekan tim'}</strong>. Anda dapat memantau progres, mengunduh lampiran, dan berkomentar.
            </RoleNoticeBanner>
          )}

          {/* Status & Tenggat */}
          <div className="flex flex-wrap items-center gap-2">
            {project && (
              <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-[#F6F7ED] px-2.5 py-0.5 text-xs font-medium text-[#1F1F1F] dark:border-neutral-800 dark:bg-[#242422] dark:text-[#F6F7ED]">
                <ProjectDot projectId={task.projectId} />
                <span className="truncate max-w-[180px]">{project.name}</span>
              </span>
            )}
            <StatusBadge status={task.status} />
            {!isDone && task.blocked && <BlockedBadge reason={task.blockerReason} />}
            {!isDone && unmetDeps.waiting && (
              <WaitingPrerequisiteBadge count={unmetDeps.blockingTaskIds.length} />
            )}
            {overdue ? (
              <OverdueBadge />
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-[#F4F4F4] px-2.5 py-0.5 font-mono text-xs font-medium tabular-nums text-neutral-700 dark:bg-[#242422] dark:text-neutral-200">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{formatDateID(task.dueDate)}</span>
              </span>
            )}
          </div>

          {/* Ringkasan Cepat Hambatan / Prasyarat Belum Terpenuhi */}
          {!isDone && (task.blocked || unmetDeps.waiting) && (
            <div
              role="status"
              className="space-y-1.5 rounded-xl border border-amber-200 bg-amber-50/90 p-3 text-xs text-amber-950 dark:border-amber-900/60 dark:bg-amber-950/35 dark:text-amber-200"
            >
              {task.blocked && (
                <div className="flex items-start justify-between gap-2">
                  <div className="flex min-w-0 items-start gap-2">
                    <AlertTriangle
                      className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                      aria-hidden="true"
                    />
                    <p className="leading-snug">
                      <strong className="font-semibold">Tugas terhambat:</strong>{' '}
                      {task.blockerReason || 'Kendala belum dirinci.'} Cabut hambatan terlebih dahulu sebelum menyelesaikan tugas.
                    </p>
                  </div>
                  {canWork && (
                    <button
                      type="button"
                      onClick={() => updateTaskBlocker(task.id, false, '')}
                      className="shrink-0 rounded-lg border border-amber-300 bg-white px-2 py-1 text-[11px] font-semibold text-amber-900 transition hover:bg-amber-100/70 dark:border-amber-800 dark:bg-[#191918] dark:text-amber-200 dark:hover:bg-amber-950/60 cursor-pointer"
                    >
                      Cabut Hambatan
                    </button>
                  )}
                </div>
              )}
              {unmetDeps.waiting && (
                <div className="flex items-start gap-2">
                  <AlertTriangle
                    className="mt-0.5 h-4 w-4 shrink-0 text-amber-600 dark:text-amber-400"
                    aria-hidden="true"
                  />
                  <p className="leading-snug">
                    <strong className="font-semibold">Menunggu prasyarat selesai:</strong>{' '}
                    {unmetDeps.blockingTaskIds.map((blockingId, idx) => (
                      <span key={blockingId}>
                        {idx > 0 ? ', ' : ''}
                        <button
                          type="button"
                          onClick={() => openTaskDetail(blockingId)}
                          className="font-semibold underline decoration-amber-600/70 underline-offset-2 hover:opacity-80 cursor-pointer"
                        >
                          {unmetDeps.blockingTaskTitles[idx]}
                        </button>
                      </span>
                    ))}
                    . Selesaikan prasyarat tersebut sebelum memulai atau menyelesaikan tugas ini.
                  </p>
                </div>
              )}
            </div>
          )}

          {/* Mode Edit atau Tampilan Deskripsi */}
          {isLead && isEditing ? (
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
                <CharLimitHint value={editTitle} limitKey="TASK_TITLE" />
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
                    onChange={(e) => {
                      setEditProjectId(e.target.value);
                      if (editError) setEditError('');
                    }}
                    className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-2.5 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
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
                    className="mt-1 h-10 w-full rounded-xl border border-neutral-200 bg-white px-2.5 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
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
                  onChange={(e) => {
                    setEditDesc(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="mt-1 w-full rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                />
                <CharLimitHint value={editDesc} limitKey="TASK_DESCRIPTION" />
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
            <p className="[overflow-wrap:anywhere] text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              {task.description || 'Belum ada deskripsi untuk tugas ini.'}
            </p>
          )}

          {/* Penanggung Jawab */}
          <div className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex min-w-0 items-center gap-2.5">
                <Avatar name={assignee?.name} highlight={assignee?.id === activeUser?.id} />
                <div className="min-w-0">
                  <p className="text-[11px] font-medium uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
                    Penanggung Jawab
                  </p>
                  <p className="[overflow-wrap:anywhere] text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {assignee?.name || '-'}
                    {assignee?.id === activeUser?.id && (
                      <span className="ml-1.5 rounded-md bg-[#F6F7ED] px-1.5 py-0.5 text-[10px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                        Anda
                      </span>
                    )}
                  </p>
                </div>
              </div>

              {isLead ? (
                <div className="flex flex-col items-end gap-1">
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => setReassignModalOpen(true)}
                    disabled={isDone || members.length <= 1}
                    title={
                      isDone
                        ? 'Tugas yang sudah selesai harus dibuka kembali sebelum dapat dialihkan.'
                        : undefined
                    }
                  >
                    <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Alihkan Tugas</span>
                  </Button>
                  {isDone && (
                    <p className="text-right text-[11px] text-neutral-500 dark:text-neutral-400">
                      Tugas yang sudah selesai harus dibuka kembali sebelum dapat dialihkan.
                    </p>
                  )}
                </div>
              ) : (
                canWork && (
                  <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                    Perlu pengalihan tugas? Sampaikan di kolom komentar agar diatur oleh Lead.
                  </p>
                )
              )}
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

            {(() => {
              const contributors = getSubtaskContributors(subtasks, members);
              if (contributors.length < 2) return null;
              return (
                <details className="mt-2.5 rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/60 px-3 py-2 text-xs dark:border-neutral-800 dark:bg-[#141413]">
                  <summary className="cursor-pointer select-none font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    Kontribusi Pekerjaan ({contributors.length} kontributor)
                  </summary>
                  <ul className="mt-2 space-y-1 border-t border-neutral-200/70 pt-2 dark:border-neutral-800">
                    {contributors.map((c, idx) => (
                      <li
                        key={c.memberId || `legacy-${idx}`}
                        className="flex items-center justify-between gap-2 text-neutral-700 dark:text-neutral-300"
                      >
                        <span className="truncate font-medium">{c.name}</span>
                        <span className="shrink-0 tabular-nums text-neutral-500 dark:text-neutral-400">
                          {c.completedCount} sub-tugas selesai
                        </span>
                      </li>
                    ))}
                  </ul>
                </details>
              );
            })()}

            <div className="mt-3 space-y-1.5">
              {subtasks.length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Belum ada langkah sub-tugas. Tambahkan poin kecil agar progres lebih mudah dipantau.
                </p>
              ) : (
                subtasks.map((item) => {
                  const completerName = item.done
                    ? item.completedById
                      ? members.find((m) => m.id === item.completedById)?.name ||
                        'Anggota sebelumnya'
                      : null
                    : null;
                  const completedTooltip = item.done
                    ? completerName
                      ? item.completedAt
                        ? `Diselesaikan oleh ${completerName} pada ${formatDateTimeID(item.completedAt)}`
                        : `Diselesaikan oleh ${completerName}`
                      : 'Diselesaikan sebelum pencatatan kontributor aktif'
                    : undefined;

                  return (
                    <div
                      key={item.id}
                      className="flex items-center justify-between gap-2 rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/60 px-3 py-2 dark:border-neutral-800 dark:bg-[#141413]"
                    >
                      <label
                        className={`flex min-w-0 flex-1 items-start gap-2.5 ${
                          canWork ? 'cursor-pointer' : 'cursor-default'
                        }`}
                      >
                        <input
                          id={`v2-subtask-check-${item.id}`}
                          name={`subtask-${item.id}`}
                          type="checkbox"
                          checked={item.done}
                          disabled={!canWork}
                          onChange={() => handleToggleSubtask(item)}
                          className="mt-0.5 h-4 w-4 shrink-0 rounded accent-[#1F1F1F] disabled:cursor-default dark:accent-[#F6F7ED] cursor-pointer"
                        />
                        <span className="min-w-0 flex-1">
                          <span
                            className={`block text-xs leading-snug transition-[color,opacity] duration-200 ${
                              item.done
                                ? 'text-neutral-500 line-through decoration-neutral-400/80 opacity-75 dark:text-neutral-400'
                                : 'font-medium text-[#1F1F1F] dark:text-[#F4F4F0]'
                            }`}
                          >
                            {item.text}
                          </span>
                          {item.done && (
                            <span
                              title={completedTooltip}
                              className="mt-0.5 block text-[10.5px] text-neutral-500 dark:text-neutral-400"
                            >
                              {completerName
                                ? `Diselesaikan oleh ${completerName}`
                                : 'Selesai (data lama)'}
                            </span>
                          )}
                        </span>
                      </label>
                      {canWork && (
                        <button
                          type="button"
                          onClick={() => deleteSubtask(task.id, item.id)}
                          className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#FFF1F2] hover:text-[#BE123C] dark:text-neutral-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                          aria-label={`Hapus sub-tugas ${item.text}`}
                          title="Hapus langkah"
                        >
                          <X className="h-3.5 w-3.5" aria-hidden="true" />
                        </button>
                      )}
                    </div>
                  );
                })
              )}
            </div>

            {canWork &&
              subtasks.length > 0 &&
              subtasksDone === subtasks.length &&
              !isDone &&
              !task.blocked &&
              !unmetDeps.waiting && (
              <div className="mt-2.5 flex items-center justify-between gap-2 rounded-xl bg-[#F0FDF4] px-3 py-2 text-xs text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300">
                <span>Semua langkah selesai. Tandai tugas ini Selesai?</span>
                <button
                  type="button"
                  onClick={(e) => handleTaskStatusChange('done', e)}
                  className="shrink-0 font-semibold underline hover:opacity-80 cursor-pointer"
                >
                  Tandai Selesai
                </button>
              </div>
            )}

            {canWork && (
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
                <CharLimitHint value={subtaskText} limitKey="SUBTASK_TEXT" />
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
            )}
          </section>

          {/* Lampiran & Hasil Tugas */}
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                <Paperclip className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="tabular-nums">Lampiran &amp; Hasil Tugas ({attachments.length})</span>
              </h3>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Maks 5 MB/file
              </span>
            </div>

            {previewImage && (
              <div className="mt-3 rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 p-3 dark:border-neutral-700 dark:bg-[#141413]">
                <div className="mb-2 flex items-center justify-between gap-2">
                  <p className="truncate text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    Pratinjau: {previewImage.name}
                  </p>
                  <button
                    type="button"
                    onClick={() => setPreviewImage(null)}
                    className="inline-flex min-h-8 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-[#1F1F1F] hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-neutral-800 cursor-pointer"
                  >
                    <X className="h-3 w-3" aria-hidden="true" />
                    <span>Tutup</span>
                  </button>
                </div>
                <img
                  src={previewImage.url}
                  alt={previewImage.name}
                  className="max-h-64 w-full rounded-lg border border-neutral-200/80 bg-white object-contain dark:border-neutral-800 dark:bg-[#191918]"
                />
              </div>
            )}

            <div className="mt-3 space-y-2">
              {attachments.length === 0 ? (
                <p className="text-xs text-neutral-500 dark:text-neutral-400">
                  Belum ada file atau tautan hasil kerja. Opsional — unggah PDF, dokumen, gambar, atau tautan kerja.
                </p>
              ) : (
                attachments.map((att) => {
                  const isImg = isImageAttachment(att);
                  const isPdf = isPdfAttachment(att);
                  return (
                    <div
                      key={att.id}
                      className="flex flex-col gap-2 rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/60 p-2.5 sm:flex-row sm:items-center sm:justify-between dark:border-neutral-800 dark:bg-[#141413]"
                    >
                      <div className="flex min-w-0 items-start gap-2.5">
                        <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-neutral-200 bg-white dark:border-neutral-700 dark:bg-[#191918]">
                          {renderAttachmentIcon(att)}
                        </span>
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                            {att.name}
                          </p>
                          <p className="mt-0.5 truncate text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                            {formatAttachmentMeta(att)}
                          </p>
                        </div>
                      </div>

                      <div className="flex shrink-0 flex-wrap items-center gap-1.5 pl-10 sm:pl-0">
                        {att.kind === 'link' ? (
                          <a
                            href={att.url}
                            target="_blank"
                            rel="noopener noreferrer"
                            aria-label={`Buka tautan ${att.name} di tab baru`}
                            className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-[#1F1F1F] transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422]"
                          >
                            <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                            <span>Buka</span>
                          </a>
                        ) : (
                          <>
                            {isImg && (
                              <button
                                type="button"
                                onClick={() => handlePreviewImageAttachment(att)}
                                aria-label={`Pratinjau gambar ${att.name}`}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-[#1F1F1F] transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422] cursor-pointer"
                              >
                                <Eye className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>{previewImage?.id === att.id ? 'Tutup' : 'Lihat'}</span>
                              </button>
                            )}
                            {isPdf && (
                              <button
                                type="button"
                                onClick={() => handleOpenPdfAttachment(att)}
                                aria-label={`Buka PDF ${att.name} di tab baru`}
                                className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-[#1F1F1F] transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422] cursor-pointer"
                              >
                                <ExternalLink className="h-3.5 w-3.5" aria-hidden="true" />
                                <span>Buka</span>
                              </button>
                            )}
                            <button
                              type="button"
                              onClick={() => handleDownloadAttachment(att)}
                              aria-label={`Unduh file ${att.name}`}
                              className="inline-flex min-h-9 items-center gap-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-[#1F1F1F] transition hover:bg-neutral-100 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422] cursor-pointer"
                            >
                              <Download className="h-3.5 w-3.5" aria-hidden="true" />
                              <span>Unduh</span>
                            </button>
                          </>
                        )}

                        {canWork && (
                          <button
                            type="button"
                            onClick={() => setDeleteAttachmentTarget(att)}
                            aria-label={`Hapus lampiran ${att.name}`}
                            title="Hapus lampiran"
                            className="inline-flex min-h-9 min-w-9 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#FFF1F2] hover:text-[#BE123C] dark:text-neutral-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" aria-hidden="true" />
                          </button>
                        )}
                      </div>
                    </div>
                  );
                })
              )}
            </div>

            {/* Area Unggah File & Tambah Tautan */}
            {canWork && (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                if (!isDragOverFile) setIsDragOverFile(true);
              }}
              onDragLeave={() => setIsDragOverFile(false)}
              onDrop={(e) => {
                e.preventDefault();
                setIsDragOverFile(false);
                const droppedFile = e.dataTransfer?.files?.[0];
                if (droppedFile) handleUploadSelectedFile(droppedFile);
              }}
              className={`mt-3 rounded-xl border border-dashed p-3 transition ${
                isDragOverFile
                  ? 'border-[#1F1F1F] bg-[#F6F7ED] dark:border-[#F6F7ED] dark:bg-[#242422]'
                  : 'border-neutral-300 bg-[#F4F4F4]/40 dark:border-neutral-700 dark:bg-[#141413]/70'
              }`}
            >
              <input
                ref={fileInputRef}
                id="v2-attachment-file-input"
                type="file"
                accept={ATTACHMENT_ACCEPT_ATTR}
                onChange={(e) => handleUploadSelectedFile(e.target.files?.[0])}
                className="sr-only"
              />
              <div className="flex flex-wrap items-center justify-between gap-2">
                <p className="text-[11px] text-neutral-600 dark:text-neutral-300">
                  Seret file ke sini atau pilih PDF, Office, Gambar, TXT/CSV, atau ZIP.
                </p>
                <div className="flex flex-wrap items-center gap-2">
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled={isUploadingFile}
                    onClick={() => fileInputRef.current?.click()}
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{isUploadingFile ? 'Mengunggah...' : 'Unggah File'}</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="ghost"
                    onClick={() => {
                      setShowLinkForm((prev) => !prev);
                      setLinkError('');
                    }}
                  >
                    <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>{showLinkForm ? 'Tutup Tautan' : 'Tambah Tautan'}</span>
                  </Button>
                </div>
              </div>

              {attachmentError && (
                <p
                  role="alert"
                  className="mt-2 text-xs font-medium text-[#BE123C] dark:text-rose-400"
                >
                  {attachmentError}
                </p>
              )}

              {showLinkForm && (
                <form
                  onSubmit={handleAddLinkAttachment}
                  noValidate
                  className="mt-3 space-y-2.5 border-t border-neutral-200/80 pt-3 dark:border-neutral-800"
                >
                  <div>
                    <label
                      htmlFor="v2-attachment-url"
                      className="block text-[11px] font-medium text-neutral-700 dark:text-neutral-200"
                    >
                      Alamat Tautan (URL) *
                    </label>
                    <input
                      id="v2-attachment-url"
                      type="url"
                      value={linkUrl}
                      aria-invalid={Boolean(linkError)}
                      aria-describedby={linkError ? 'v2-attachment-link-error' : undefined}
                      onChange={(e) => {
                        setLinkUrl(e.target.value);
                        if (linkError) setLinkError('');
                      }}
                      placeholder="https://docs.google.com/..."
                      className="mt-1 min-h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                    />
                  </div>
                  <div>
                    <label
                      htmlFor="v2-attachment-label"
                      className="block text-[11px] font-medium text-neutral-700 dark:text-neutral-200"
                    >
                      Label Lampiran (opsional)
                    </label>
                    <input
                      id="v2-attachment-label"
                      type="text"
                      value={linkLabel}
                      onChange={(e) => setLinkLabel(e.target.value)}
                      placeholder="Contoh: Dokumen Proposal Final"
                      className="mt-1 min-h-10 w-full rounded-xl border border-neutral-200 bg-white px-3 text-xs text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                    />
                  </div>
                  {linkError && (
                    <p
                      id="v2-attachment-link-error"
                      role="alert"
                      className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
                    >
                      {linkError}
                    </p>
                  )}
                  <div className="flex justify-end gap-2">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        setShowLinkForm(false);
                        setLinkError('');
                      }}
                    >
                      Batal
                    </Button>
                    <Button size="sm" type="submit">
                      Simpan Tautan
                    </Button>
                  </div>
                </form>
              )}
            </div>
            )}
          </section>

          {/* Aksi Status & Pengelolaan Tugas */}
          {canWork && (
          <section className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              Status &amp; Pengelolaan
            </h3>

            <div className="mt-3 flex flex-wrap items-center gap-2">
              {isDone ? (
                reopenGuard.allowed ? (
                  <Button size="sm" onClick={() => handleTaskStatusChange(TASK_STATUS.IN_PROGRESS)}>
                    <RotateCcw className="h-4 w-4" aria-hidden="true" />
                    <span>Buka Kembali</span>
                  </Button>
                ) : (
                  <Button
                    size="sm"
                    variant="secondary"
                    disabled
                    title={reopenGuard.reason}
                  >
                    <Lock className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Buka Kembali Terkunci</span>
                  </Button>
                )
              ) : primaryAction.kind === 'view_prerequisites' ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      dependenciesSectionRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      })
                    }
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lihat Prasyarat</span>
                  </Button>
                  {!isTodo && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleTaskStatusChange(TASK_STATUS.TODO)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Belum Dimulai</span>
                    </Button>
                  )}
                </>
              ) : primaryAction.kind === 'view_blocker' ? (
                <>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() =>
                      blockerSectionRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      })
                    }
                  >
                    <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Lihat Hambatan</span>
                  </Button>
                  {!isTodo && (
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleTaskStatusChange(TASK_STATUS.TODO)}
                    >
                      <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Belum Dimulai</span>
                    </Button>
                  )}
                </>
              ) : isTodo ? (
                <>
                  <Button size="sm" onClick={() => handleTaskStatusChange(TASK_STATUS.IN_PROGRESS)}>
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Mulai Kerjakan</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={(e) => handleTaskStatusChange(TASK_STATUS.DONE, e)}
                  >
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Tandai Selesai</span>
                  </Button>
                </>
              ) : (
                <>
                  <Button size="sm" onClick={(e) => handleTaskStatusChange(TASK_STATUS.DONE, e)}>
                    <CheckCircle2 className="h-4 w-4" aria-hidden="true" />
                    <span>Tandai Selesai</span>
                  </Button>
                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => handleTaskStatusChange(TASK_STATUS.TODO)}
                  >
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Belum Dimulai</span>
                  </Button>
                </>
              )}

              {!isDone && !task.blocked && (
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    setBlockerDraftOpen(true);
                    setBlockerError('');
                    window.requestAnimationFrame(() => {
                      blockerInputRef.current?.scrollIntoView({
                        behavior: 'smooth',
                        block: 'center',
                      });
                      blockerInputRef.current?.focus();
                    });
                  }}
                >
                  <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Lapor Hambatan</span>
                </Button>
              )}

              {isLead && !isEditing && (
                <Button size="sm" variant="secondary" onClick={openEditMode}>
                  <Pencil className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Edit Tugas</span>
                </Button>
              )}

              <PluginSlot name="taskDrawer.actions" context={{ task, activeUser }} />

              {isLead && (
                <Button
                  size="sm"
                  variant="ghost"
                  className="ml-auto text-[#BE123C] hover:bg-[#FFF1F2] hover:text-[#9F1239] dark:text-rose-400 dark:hover:bg-rose-950/50"
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  <Trash2 className="h-4 w-4" aria-hidden="true" />
                  <span>Hapus</span>
                </Button>
              )}
            </div>

            {isDone && !reopenGuard.allowed && (
              <div
                role="status"
                className="mt-3 flex items-start gap-2 rounded-xl border border-neutral-200 bg-[#F4F4F4]/80 p-2.5 text-xs text-neutral-700 dark:border-neutral-700 dark:bg-[#141413] dark:text-neutral-300"
              >
                <Lock className="mt-0.5 h-3.5 w-3.5 shrink-0 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                <p className="leading-snug">
                  {reopenGuard.reason}{' '}
                  {reopenGuard.dependentTaskIds.map((depId, idx) => (
                    <span key={depId}>
                      {idx > 0 ? ', ' : ''}
                      <button
                        type="button"
                        onClick={() => openTaskDetail(depId)}
                        className="font-semibold underline hover:opacity-80 cursor-pointer"
                      >
                        Buka {reopenGuard.dependentTaskTitles[idx]}
                      </button>
                    </span>
                  ))}
                </p>
              </div>
            )}
          </section>
          )}

          {/* Hambatan (Blocker) & Prasyarat Tugas */}
          <section
            ref={blockerSectionRef}
            className="border-t border-neutral-200/80 pt-5 dark:border-neutral-800"
          >
            <h3 className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
              <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Hambatan &amp; Prasyarat Tugas</span>
            </h3>

            <div className="mt-3 space-y-3 rounded-xl border border-neutral-200/80 bg-[#FBFBF9] p-3.5 dark:border-neutral-800 dark:bg-[#141413]">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label className="inline-flex cursor-pointer items-center gap-2 text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                  <input
                    id="v2-task-blocked-toggle"
                    name="taskBlocked"
                    type="checkbox"
                    checked={Boolean(task.blocked) || blockerDraftOpen}
                    disabled={!canWork}
                    onChange={(e) => {
                      const nextBlocked = e.target.checked;
                      setBlockerError('');
                      if (!nextBlocked) {
                        setBlockerDraftOpen(false);
                        if (task.blocked) {
                          const res = updateTaskBlocker(task.id, false, '');
                          if (!res.ok) setBlockerError(res.error || 'Gagal membuka hambatan.');
                        }
                        return;
                      }
                      if (blockerReasonDraft.trim().length < 5) {
                        setBlockerDraftOpen(true);
                        setBlockerError('Tuliskan alasan hambatan minimal 5 karakter, lalu klik Simpan Hambatan.');
                        window.requestAnimationFrame(() => blockerInputRef.current?.focus());
                        return;
                      }
                      const res = updateTaskBlocker(task.id, true, blockerReasonDraft);
                      if (!res.ok) {
                        setBlockerDraftOpen(true);
                        setBlockerError(res.error || 'Alasan hambatan wajib diisi minimal 5 karakter.');
                      } else {
                        setBlockerDraftOpen(false);
                      }
                    }}
                    className="h-4 w-4 rounded border-neutral-300 text-[#1F1F1F] dark:border-neutral-600"
                  />
                  <span>Tandai Terhambat (Blocked)</span>
                </label>
                {task.blocked && (
                  <span className="rounded-full bg-[#FFF1F2] px-2 py-0.5 text-[10px] font-semibold text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300">
                    Terhambat
                  </span>
                )}
              </div>

              {canWork ? (
                <div className="space-y-2">
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="v2-task-blocker-reason"
                      name="blockerReason"
                      ref={blockerInputRef}
                      type="text"
                      aria-label="Alasan hambatan tugas"
                      value={blockerReasonDraft}
                      onChange={(e) => {
                        setBlockerReasonDraft(e.target.value);
                        if (blockerError) setBlockerError('');
                      }}
                      placeholder="Tuliskan alasan hambatan (min. 5 karakter)..."
                      className="min-h-9 flex-1 rounded-lg border border-neutral-200 bg-white px-2.5 text-xs text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]"
                    />
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => {
                        const res = updateTaskBlocker(task.id, true, blockerReasonDraft);
                        if (!res.ok) {
                          setBlockerDraftOpen(true);
                          setBlockerError(res.error || 'Alasan hambatan wajib diisi minimal 5 karakter.');
                        } else {
                          setBlockerDraftOpen(false);
                          setBlockerError('');
                        }
                      }}
                    >
                      Simpan Hambatan
                    </Button>
                  </div>
                  <CharLimitHint value={blockerReasonDraft} limitKey="BLOCKER_REASON" />
                  {blockerError && (
                    <p role="alert" className="text-[11px] font-medium text-[#BE123C] dark:text-rose-400">
                      {blockerError}
                    </p>
                  )}
                </div>
              ) : (
                task.blocked && (
                  <p className="text-xs text-[#BE123C] dark:text-rose-300">
                    Alasan: {task.blockerReason || '-'}
                  </p>
                )
              )}

              <div
                ref={dependenciesSectionRef}
                className="border-t border-neutral-200/70 pt-3 dark:border-neutral-800"
              >
                <div className="flex flex-wrap items-center justify-between gap-1">
                  <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                    Prasyarat Proyek yang Harus Selesai Lebih Dulu
                  </p>
                  {!isLead && (
                    <span className="text-[10.5px] text-neutral-500 dark:text-neutral-400">
                      Hanya diatur oleh Lead
                    </span>
                  )}
                </div>
                {(() => {
                  const sameProjectTasks = tasks.filter(
                    (t) => t.projectId === task.projectId && t.id !== task.id
                  );
                  const currentDeps = Array.isArray(task.dependencies) ? task.dependencies : [];
                  if (sameProjectTasks.length === 0) {
                    return (
                      <p className="mt-1.5 text-xs text-neutral-500 dark:text-neutral-400">
                        Belum ada tugas lain di proyek ini.
                      </p>
                    );
                  }
                  return (
                    <div className="mt-2 max-h-36 space-y-1.5 overflow-y-auto pr-1">
                      {sameProjectTasks.map((candidate) => {
                        const checked = currentDeps.includes(candidate.id);
                        const wouldCreateCycle =
                          !checked &&
                          !validateDependencies(
                            task.id,
                            [...currentDeps, candidate.id],
                            tasks,
                            task.projectId
                          ).valid;
                        const isDisabled = !isLead || wouldCreateCycle;
                        return (
                          <label
                            key={candidate.id}
                            className={`flex items-center justify-between gap-2 rounded-lg border border-neutral-200/70 bg-white px-2.5 py-1.5 text-xs dark:border-neutral-800 dark:bg-[#191918] ${
                              wouldCreateCycle
                                ? 'cursor-not-allowed opacity-60'
                                : isLead
                                  ? 'cursor-pointer'
                                  : 'cursor-default opacity-85'
                            }`}
                          >
                            <span className="flex min-w-0 items-center gap-2">
                              <input
                                id={`v2-dep-check-${candidate.id}`}
                                name={`dependency-${candidate.id}`}
                                type="checkbox"
                                checked={checked}
                                disabled={isDisabled}
                                onChange={(e) => {
                                  if (!isLead) return;
                                  if (e.target.checked && wouldCreateCycle) return;
                                  const nextDeps = e.target.checked
                                    ? [...currentDeps, candidate.id]
                                    : currentDeps.filter((id) => id !== candidate.id);
                                  const res = updateTaskDependencies(task.id, nextDeps);
                                  if (!res.ok) {
                                    setDepError(res.error || 'Prasyarat tugas tidak valid.');
                                  } else {
                                    setDepError('');
                                  }
                                }}
                                className="h-3.5 w-3.5 rounded border-neutral-300 disabled:cursor-not-allowed dark:border-neutral-600"
                              />
                              <span className="truncate font-medium text-[#1F1F1F] dark:text-[#F6F7ED]">
                                {candidate.title}
                              </span>
                            </span>
                            <span className="flex shrink-0 items-center gap-1.5">
                              {wouldCreateCycle && (
                                <span className="rounded bg-amber-100 px-1.5 py-0.5 text-[10px] font-medium text-amber-800 dark:bg-amber-900/40 dark:text-amber-300">
                                  Memicu siklus
                                </span>
                              )}
                              <span
                                className={`rounded px-1.5 py-0.5 text-[10px] font-medium ${
                                  candidate.status === 'done'
                                    ? 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300'
                                    : candidate.status === 'in_progress'
                                      ? 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300'
                                      : 'bg-neutral-100 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                                }`}
                              >
                                {getTaskStatusLabel(candidate.status)}
                              </span>
                            </span>
                          </label>
                        );
                      })}
                    </div>
                  );
                })()}
                {depError && (
                  <p role="alert" className="mt-1.5 text-[11px] font-medium text-[#BE123C] dark:text-rose-400">
                    {depError}
                  </p>
                )}
              </div>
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
                        <span className="min-w-0 [overflow-wrap:anywhere] font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                          {author?.name || 'Anggota'}
                        </span>
                        <span className="shrink-0 font-mono text-[11px] tabular-nums text-neutral-600 dark:text-neutral-400">
                          {formatDateTimeID(c.createdAt)}
                        </span>
                      </div>
                      <p className="mt-1 [overflow-wrap:anywhere] leading-relaxed text-neutral-700 dark:text-neutral-200">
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
              <CharLimitHint value={commentText} limitKey="COMMENT_TEXT" />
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

      <ConfirmDialog
        open={Boolean(deleteAttachmentTarget)}
        onClose={() => setDeleteAttachmentTarget(null)}
        onConfirm={() => {
          if (deleteAttachmentTarget) {
            handleRemoveAttachment(deleteAttachmentTarget.id);
          }
        }}
        title="Hapus Lampiran Ini?"
        message={
          deleteAttachmentTarget
            ? deleteAttachmentTarget.kind === 'link'
              ? `Tautan "${deleteAttachmentTarget.name}" akan dihapus permanen dari tugas ini.`
              : `File "${deleteAttachmentTarget.name}" akan dihapus permanen dari tugas ini dan penyimpanan browser.`
            : ''
        }
        confirmLabel="Ya, Hapus Lampiran"
        confirmVariant="danger"
      />

      <ReassignTaskModal
        task={reassignModalOpen ? task : null}
        onClose={() => setReassignModalOpen(false)}
      />
    </>
  );
}
