import { useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  Clock,
  Link2,
  Mail,
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue } from '../utils/format.js';
import { getMemberTaskStats } from '../utils/summary.js';
import { Avatar, Button, Card, OverdueBadge, RoleBadge, RoleNoticeBanner } from '../components/ui/Primitives.jsx';
import { ConfirmDialog, Modal } from '../components/ui/Modal.jsx';
import { ActiveTaskBarChart } from '../components/ui/EditorialCharts.jsx';
import { ReassignTaskModal } from '../components/tasks/ReassignTaskModal.jsx';

const EMAIL_PATTERN = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function AnggotaTimPage() {
  const {
    members,
    invitations = [],
    projects,
    tasks,
    activeUser,
    isLead,
    getMemberName,
    openTaskDetail,
    updateMember,
    deleteMember,
    inviteMember,
    acceptInvitation,
    cancelInvitation,
    notify,
  } = useWorkspace();

  const [inviteOpen, setInviteOpen] = useState(false);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [email, setEmail] = useState('');
  const [inviteRole, setInviteRole] = useState('member');
  const [formError, setFormError] = useState('');

  const [editingMember, setEditingMember] = useState(null);
  const [editName, setEditName] = useState('');
  const [editTitle, setEditTitle] = useState('');
  const [editEmail, setEditEmail] = useState('');
  const [editRole, setEditRole] = useState('member');
  const [editError, setEditError] = useState('');

  const [deleteTarget, setDeleteTarget] = useState(null);
  const [fallbackAssigneeId, setFallbackAssigneeId] = useState('');
  const [reassignTarget, setReassignTarget] = useState(null);
  const [cancelInviteTarget, setCancelInviteTarget] = useState(null);

  const [copiedInviteId, setCopiedInviteId] = useState(null);
  const [toggledMembers, setToggledMembers] = useState({});

  const memberStats = useMemo(
    () =>
      members.map((member) => ({
        member,
        stat: getMemberTaskStats(member.id, tasks),
      })),
    [members, tasks]
  );

  const totalActive = useMemo(
    () => tasks.filter((t) => t.status === 'active').length,
    [tasks]
  );

  const totalOverdue = useMemo(
    () => tasks.filter((t) => isOverdue(t.dueDate, t.status)).length,
    [tasks]
  );

  const chartItems = useMemo(
    () =>
      memberStats.map(({ member, stat }) => ({
        id: member.id,
        name: member.name,
        count: stat.activeCount,
      })),
    [memberStats]
  );

  const getProjectName = (projectId) =>
    projects.find((p) => p.id === projectId)?.name || 'Proyek';

  const closeInviteModal = () => {
    setInviteOpen(false);
    setFormError('');
    setName('');
    setTitle('');
    setEmail('');
    setInviteRole('member');
  };

  const handleInviteSubmit = (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError('Nama anggota wajib diisi minimal 2 karakter.');
      return;
    }
    if (title.trim().length < 2) {
      setFormError('Jabatan / divisi wajib diisi minimal 2 karakter.');
      return;
    }
    if (!EMAIL_PATTERN.test(email.trim())) {
      setFormError('Masukkan alamat email yang valid (contoh: nama@tim.id).');
      return;
    }

    const res = inviteMember({ name, title, email, role: inviteRole });
    if (!res.ok) {
      setFormError(res.error || 'Gagal membuat undangan.');
      return;
    }
    closeInviteModal();
  };

  const openEditMemberModal = (member) => {
    setEditingMember(member);
    setEditName(member.name);
    setEditTitle(member.title || '');
    setEditEmail(member.email || '');
    setEditRole(member.role === 'lead' ? 'lead' : 'member');
    setEditError('');
  };

  const handleEditMemberSubmit = (e) => {
    e.preventDefault();
    if (!editingMember) return;
    if (editName.trim().length < 2) {
      setEditError('Nama anggota wajib diisi minimal 2 karakter.');
      return;
    }
    if (editTitle.trim().length < 2) {
      setEditError('Jabatan / divisi wajib diisi minimal 2 karakter.');
      return;
    }
    if (editEmail.trim() && !EMAIL_PATTERN.test(editEmail.trim())) {
      setEditError('Format email tidak valid (contoh: nama@tim.id).');
      return;
    }

    const res = updateMember(editingMember.id, {
      name: editName,
      title: editTitle,
      email: editEmail,
      role: editRole,
    });
    if (!res.ok) {
      setEditError(res.error || 'Gagal memperbarui anggota.');
      return;
    }
    setEditingMember(null);
    setEditError('');
  };

  const openDeleteMemberModal = (member) => {
    const others = members.filter((m) => m.id !== member.id);
    if (others.length === 0) return;
    setDeleteTarget(member);
    setFallbackAssigneeId(others[0].id);
  };

  const handleConfirmDeleteMember = () => {
    if (!deleteTarget) return;
    deleteMember(deleteTarget.id, fallbackAssigneeId);
    setDeleteTarget(null);
    setFallbackAssigneeId('');
  };

  const deleteTargetTaskCount = deleteTarget
    ? tasks.filter((t) => t.assigneeId === deleteTarget.id).length
    : 0;
  const fallbackCandidates = deleteTarget
    ? members.filter((m) => m.id !== deleteTarget.id)
    : [];

  const handleCopyInviteLink = async (inv) => {
    const inviteUrl = `${window.location.origin}${window.location.pathname}?invite=${encodeURIComponent(
      inv.token
    )}#/tim`;

    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(inviteUrl);
      } else {
        throw new Error('Clipboard API tidak tersedia');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = inviteUrl;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopiedInviteId(inv.id);
    notify(`Tautan undangan untuk ${inv.name} disalin.`, 'success');
    window.setTimeout(() => {
      setCopiedInviteId((prev) => (prev === inv.id ? null : prev));
    }, 2400);
  };

  return (
    <div className="space-y-6">
      {/* Header + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
            Anggota Tim
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            Lihat jumlah tugas aktif tiap anggota dan alihkan tugas bila perlu.
          </p>
        </div>

        {isLead && (
          <Button onClick={() => setInviteOpen(true)} className="shrink-0">
            <UserPlus className="h-4 w-4" aria-hidden="true" />
            <span>Undang Anggota</span>
          </Button>
        )}
      </div>

      {!isLead && (
        <RoleNoticeBanner>
          <strong>Mode Anggota:</strong> Anda dapat memantau beban kerja seluruh tim. Mengundang, mengubah peran, menghapus anggota, dan mengalihkan tugas antar anggota hanya dapat dilakukan oleh <strong>Lead</strong>.
        </RoleNoticeBanner>
      )}

      {/* Pita Analitik (#F6F7ED): 3 Angka + Grafik Jumlah Tugas Aktif */}
      <section
        aria-label="Ringkasan pembagian tugas anggota"
        className="rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#22221E]"
      >
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="divide-y divide-neutral-200/90 lg:col-span-4 lg:border-r lg:border-neutral-200/80 lg:pr-6 dark:divide-neutral-800 dark:lg:border-neutral-800">
            <div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">Total Anggota</p>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">Aktif di ruang kerja</p>
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {members.length}
              </p>
            </div>

            <div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">Tugas Aktif</p>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">Sedang berjalan</p>
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {totalActive}
              </p>
            </div>

            <div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <div>
                <p
                  className={`flex items-center gap-1.5 text-xs font-semibold ${
                    totalOverdue > 0
                      ? 'text-[#BE123C] dark:text-rose-400'
                      : 'text-[#15803D] dark:text-emerald-400'
                  }`}
                >
                  {totalOverdue > 0 && (
                    <span className="h-2 w-2 rounded-full bg-[#BE123C] animate-pulse-dot" aria-hidden="true" />
                  )}
                  <span>Lewat Tenggat</span>
                </p>
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">Butuh tindak lanjut</p>
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {totalOverdue}
              </p>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Jumlah Tugas Aktif per Anggota
              </span>
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                Hanya menghitung tugas berstatus Aktif
              </span>
            </div>
            <ActiveTaskBarChart items={chartItems} title="Jumlah tugas aktif per anggota tim" />
          </div>
        </div>
      </section>

      {/* Undangan Menunggu Bergabung (Khusus Lead) */}
      {isLead && invitations.length > 0 && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <h3 className="flex items-center gap-2 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <Mail className="h-4 w-4 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                <span>Menunggu Bergabung ({invitations.length})</span>
              </h3>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Salin tautan undangan untuk dibuka di browser, atau simulasikan penerimaan langsung.
              </p>
            </div>
          </div>

          <div className="mt-4 divide-y divide-neutral-200/80 dark:divide-neutral-800">
            {invitations.map((inv) => {
              const isCopied = copiedInviteId === inv.id;
              return (
                <div
                  key={inv.id}
                  className="flex flex-col gap-3 py-3 first:pt-0 last:pb-0 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="flex min-w-0 items-start gap-3">
                    <Avatar name={inv.name} size="md" />
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                          {inv.name}
                        </p>
                        <span className="inline-flex items-center gap-1 rounded-full bg-amber-50 px-2 py-0.5 text-[10px] font-semibold text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                          <Clock className="h-3 w-3" aria-hidden="true" />
                          <span>Menunggu Bergabung</span>
                        </span>
                      </div>
                      <p className="mt-0.5 truncate text-xs text-neutral-600 dark:text-neutral-300">
                        {inv.title} · {inv.email}
                      </p>
                      <p className="mt-0.5 text-[11px] tabular-nums text-neutral-500 dark:text-neutral-400">
                        Diundang oleh {getMemberName(inv.invitedById)} · {formatDateTimeID(inv.createdAt)}
                      </p>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center gap-2 lg:shrink-0">
                    <Button
                      size="sm"
                      variant="secondary"
                      onClick={() => handleCopyInviteLink(inv)}
                    >
                      {isCopied ? (
                        <>
                          <Check className="h-3.5 w-3.5 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
                          <span>Tersalin!</span>
                        </>
                      ) : (
                        <>
                          <Link2 className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salin Tautan</span>
                        </>
                      )}
                    </Button>

                    <Button
                      size="sm"
                      onClick={() => acceptInvitation(inv.id, { switchToMember: false })}
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Terima Undangan</span>
                    </Button>

                    <Button
                      size="sm"
                      variant="ghost"
                      className="text-[#BE123C] hover:bg-[#FFF1F2] hover:text-[#9F1239] dark:text-rose-400 dark:hover:bg-rose-950/50"
                      onClick={() => setCancelInviteTarget(inv)}
                      aria-label={`Batalkan undangan ${inv.name}`}
                    >
                      <X className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Batalkan</span>
                    </Button>
                  </div>
                </div>
              );
            })}
          </div>
        </Card>
      )}

      {/* Grid Kartu Anggota Tim */}
      <section aria-label="Daftar anggota tim" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {memberStats.map(({ member, stat }) => {
          const isExpanded = toggledMembers[member.id] ?? stat.activeTasks.length > 0;
          return (
            <Card key={member.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={member.name} highlight={member.id === activeUser?.id} size="lg" />
                  <div className="min-w-0">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="truncate text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                        {member.name}
                      </h3>
                      <RoleBadge role={member.role} compact />
                      {member.id === activeUser?.id && (
                        <span className="rounded-md bg-[#F6F7ED] px-1.5 py-0.5 text-[10px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="truncate text-xs text-neutral-600 dark:text-neutral-400">
                      {member.title}
                      {member.email ? ` · ${member.email}` : ''}
                    </p>
                  </div>
                </div>

                {isLead && (
                  <div className="flex shrink-0 items-center gap-1">
                    <button
                      type="button"
                      onClick={() => openEditMemberModal(member)}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
                      aria-label={`Edit anggota ${member.name}`}
                      title="Edit Profil & Peran Anggota"
                    >
                      <Pencil className="h-4 w-4" aria-hidden="true" />
                    </button>

                    <button
                      type="button"
                      onClick={() => openDeleteMemberModal(member)}
                      disabled={
                        members.length <= 1 ||
                        (member.role === 'lead' && members.filter((m) => m.role === 'lead').length <= 1)
                      }
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#FFF1F2] hover:text-[#BE123C] disabled:cursor-not-allowed disabled:opacity-35 dark:text-neutral-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
                      aria-label={`Hapus anggota ${member.name}`}
                      title={
                        members.length <= 1
                          ? 'Minimal harus ada 1 anggota aktif'
                          : member.role === 'lead' && members.filter((m) => m.role === 'lead').length <= 1
                            ? 'Minimal harus tersisa 1 Lead aktif'
                            : 'Hapus Anggota dari Tim'
                      }
                    >
                      <Trash2 className="h-4 w-4" aria-hidden="true" />
                    </button>
                  </div>
                )}
              </div>

              <div className="mt-3 flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-neutral-600 dark:text-neutral-400">
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-[#F6F7ED] px-2.5 py-0.5 text-xs font-semibold text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                    {stat.activeCount} tugas aktif
                  </span>
                  <span>{stat.doneCount} selesai</span>
                </div>
                {stat.overdueCount > 0 && (
                  <span className="font-medium text-[#BE123C] dark:text-rose-400">
                    {stat.overdueCount} lewat tenggat
                  </span>
                )}
              </div>

              <div className="mt-3 border-t border-neutral-200/80 pt-3 dark:border-neutral-800">
                {stat.activeTasks.length === 0 ? (
                  <p className="py-1 text-xs text-neutral-500 dark:text-neutral-400">
                    Belum ada tugas aktif yang sedang dipegang.
                  </p>
                ) : (
                  <>
                    <button
                      type="button"
                      aria-expanded={isExpanded}
                      onClick={() =>
                        setToggledMembers((prev) => ({ ...prev, [member.id]: !isExpanded }))
                      }
                      className="flex min-h-9 w-full items-center justify-between rounded-lg px-1 text-xs font-medium text-[#1F1F1F] transition hover:opacity-75 dark:text-[#F6F7ED] cursor-pointer"
                    >
                      <span className="tabular-nums">
                        {isExpanded
                          ? 'Sembunyikan daftar tugas'
                          : `Lihat ${stat.activeTasks.length} tugas aktif`}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {isExpanded && (
                      <div className="mt-2 divide-y divide-neutral-200/80 dark:divide-neutral-800">
                        {stat.activeTasks.map((task) => {
                          const overdue = isOverdue(task.dueDate, task.status);
                          return (
                            <div key={task.id} className="space-y-2 py-3 first:pt-1 last:pb-1">
                              <div className="flex flex-wrap items-start justify-between gap-2">
                                <button
                                  type="button"
                                  onClick={() => openTaskDetail(task.id)}
                                  className="text-left text-xs font-semibold leading-snug text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                                >
                                  {task.title}
                                </button>
                                {overdue && <OverdueBadge />}
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="text-[11px] text-neutral-500 tabular-nums dark:text-neutral-400">
                                  {getProjectName(task.projectId)} · {formatDateID(task.dueDate)}
                                  {Array.isArray(task.subtasks) && task.subtasks.length > 0
                                    ? ` · ${task.subtasks.filter((s) => s.done).length}/${task.subtasks.length} langkah`
                                    : ''}
                                </span>

                                {isLead && (
                                  <button
                                    type="button"
                                    onClick={() => setReassignTarget(task)}
                                    disabled={members.length <= 1}
                                    className="inline-flex min-h-8 items-center gap-1.5 rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-[#1F1F1F] transition hover:bg-[#F4F4F4] disabled:cursor-not-allowed disabled:opacity-45 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0] dark:hover:bg-[#242422] cursor-pointer"
                                    title="Alihkan tugas ke anggota lain disertai alasan serah terima"
                                  >
                                    <ArrowRightLeft className="h-3 w-3 shrink-0" aria-hidden="true" />
                                    <span>Alihkan</span>
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </>
                )}
              </div>
            </Card>
          );
        })}
      </section>

      {/* Modal Undang Anggota */}
      <Modal
        open={inviteOpen}
        onClose={closeInviteModal}
        title="Undang Anggota Tim"
        subtitle="Masukkan nama, jabatan, dan email untuk mengirim tautan bergabung."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleInviteSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="v2-member-name"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Nama Lengkap *
            </label>
            <input
              id="v2-member-name"
              type="text"
              value={name}
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'v2-invite-error' : undefined}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Contoh: Fajar Nugroho"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="v2-member-title"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Jabatan / Divisi *
            </label>
            <input
              id="v2-member-title"
              type="text"
              value={title}
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'v2-invite-error' : undefined}
              onChange={(e) => {
                setTitle(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Contoh: Desain & Publikasi"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="v2-member-email"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Email Undangan *
            </label>
            <input
              id="v2-member-email"
              type="email"
              value={email}
              aria-invalid={Boolean(formError)}
              aria-describedby={formError ? 'v2-invite-error' : undefined}
              onChange={(e) => {
                setEmail(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Contoh: fajar@timselaras.id"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="v2-member-role"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Peran Akses
            </label>
            <select
              id="v2-member-role"
              value={inviteRole}
              onChange={(e) => setInviteRole(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="member">Anggota — Kelola tugas pribadi, sub-tugas, lampiran &amp; komentar</option>
              <option value="lead">Lead — Kelola proyek, anggota tim, &amp; seluruh tugas</option>
            </select>
          </div>

          {formError && (
            <p
              id="v2-invite-error"
              role="alert"
              className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={closeInviteModal}>
              Batal
            </Button>
            <Button type="submit">Kirim Undangan</Button>
          </div>
        </form>
      </Modal>

      {/* Modal Edit Profil Anggota */}
      <Modal
        open={Boolean(editingMember)}
        onClose={() => {
          setEditingMember(null);
          setEditError('');
        }}
        title="Edit Profil Anggota"
        subtitle="Perbarui nama, jabatan/divisi, atau email kontak anggota."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleEditMemberSubmit} noValidate className="space-y-4">
          <div>
            <label
              htmlFor="v2-edit-member-name"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Nama Lengkap *
            </label>
            <input
              id="v2-edit-member-name"
              type="text"
              value={editName}
              aria-invalid={Boolean(editError)}
              aria-describedby={editError ? 'v2-edit-member-error' : undefined}
              onChange={(e) => {
                setEditName(e.target.value);
                if (editError) setEditError('');
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="v2-edit-member-title"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Jabatan / Divisi *
            </label>
            <input
              id="v2-edit-member-title"
              type="text"
              value={editTitle}
              aria-invalid={Boolean(editError)}
              aria-describedby={editError ? 'v2-edit-member-error' : undefined}
              onChange={(e) => {
                setEditTitle(e.target.value);
                if (editError) setEditError('');
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="v2-edit-member-email"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Email (Opsional)
            </label>
            <input
              id="v2-edit-member-email"
              type="email"
              value={editEmail}
              aria-invalid={Boolean(editError)}
              aria-describedby={editError ? 'v2-edit-member-error' : undefined}
              onChange={(e) => {
                setEditEmail(e.target.value);
                if (editError) setEditError('');
              }}
              placeholder="Contoh: nama@timselaras.id"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="v2-edit-member-role"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Peran Akses
            </label>
            <select
              id="v2-edit-member-role"
              value={editRole}
              onChange={(e) => {
                setEditRole(e.target.value);
                if (editError) setEditError('');
              }}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="member">Anggota — Fokus pengerjaan tugas pribadi &amp; diskusi tim</option>
              <option value="lead">Lead — Kelola proyek, anggota tim, &amp; seluruh tugas</option>
            </select>
            <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              Minimal harus tersisa 1 Lead aktif di dalam tim.
            </p>
          </div>

          {editError && (
            <p
              id="v2-edit-member-error"
              role="alert"
              className="text-xs font-medium text-[#BE123C] dark:text-rose-400"
            >
              {editError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button
              variant="secondary"
              onClick={() => {
                setEditingMember(null);
                setEditError('');
              }}
            >
              Batal
            </Button>
            <Button type="submit">Simpan Perubahan</Button>
          </div>
        </form>
      </Modal>

      {/* Modal Hapus Anggota dengan Pengalihan Tugas Aman */}
      <Modal
        open={Boolean(deleteTarget)}
        onClose={() => setDeleteTarget(null)}
        title="Hapus Anggota Tim?"
        subtitle="Pastikan tugas yang sedang dipegang tetap memiliki penanggung jawab."
        maxWidth="max-w-md"
      >
        {deleteTarget && (
          <div className="space-y-4">
            <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">
              Anggota{' '}
              <strong className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                {deleteTarget.name}
              </strong>{' '}
              akan dihapus dari ruang kerja.
              {deleteTargetTaskCount > 0
                ? ` Seluruh ${deleteTargetTaskCount} tugas miliknya akan otomatis dialihkan ke anggota pengganti di bawah.`
                : ' Anggota ini belum memegang tugas apa pun.'}
            </p>

            {deleteTargetTaskCount > 0 && (
              <div>
                <label
                  htmlFor="v2-delete-reassign"
                  className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
                >
                  Alihkan {deleteTargetTaskCount} tugas ke:
                </label>
                <select
                  id="v2-delete-reassign"
                  value={fallbackAssigneeId}
                  onChange={(e) => setFallbackAssigneeId(e.target.value)}
                  className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                >
                  {fallbackCandidates.map((m) => (
                    <option key={m.id} value={m.id}>
                      {m.name} — {m.title}
                    </option>
                  ))}
                </select>
              </div>
            )}

            <div className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setDeleteTarget(null)}>
                Batal
              </Button>
              <Button variant="danger" onClick={handleConfirmDeleteMember}>
                Ya, Hapus Anggota
              </Button>
            </div>
          </div>
        )}
      </Modal>

      <ConfirmDialog
        open={Boolean(cancelInviteTarget)}
        onClose={() => setCancelInviteTarget(null)}
        onConfirm={() => {
          if (cancelInviteTarget) {
            cancelInvitation(cancelInviteTarget.id);
          }
        }}
        title="Batalkan Undangan Ini?"
        message={
          cancelInviteTarget
            ? `Undangan untuk ${cancelInviteTarget.name} (${cancelInviteTarget.email}) akan dibatalkan dan tautan bergabung tidak dapat digunakan lagi.`
            : ''
        }
        confirmLabel="Ya, Batalkan Undangan"
        confirmVariant="danger"
      />

      <ReassignTaskModal
        task={reassignTarget}
        onClose={() => setReassignTarget(null)}
      />
    </div>
  );
}
