import { useEffect, useMemo, useState } from 'react';
import {
  ArrowRightLeft,
  Check,
  ChevronDown,
  Clock,
  Copy,
  Mail,
  Pencil,
  Trash2,
  UserCheck,
  UserPlus,
  X,
} from 'lucide-react';
import { useUnsavedDraft, useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isOverdue, offsetDate } from '../utils/format.js';
import { playSfx } from '../utils/soundFx.js';
import { getMemberTaskStats } from '../utils/summary.js';
import { validateMaxLength } from '../utils/inputLimits.js';
import { isActiveTaskStatus } from '../utils/taskStatus.js';
import {
  Avatar,
  Button,
  Card,
  CharLimitHint,
  OverdueBadge,
  ProjectDot,
  RoleBadge,
  RoleNoticeBanner,
} from '../components/ui/Primitives.jsx';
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
    activities = [],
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
  const [cancelInviteTarget, setCancelInviteTarget] = useState(null);
  const [reassignState, setReassignState] = useState({
    task: null,
    initialTargetMemberId: '',
    initialReason: '',
  });

  const [copiedInviteId, setCopiedInviteId] = useState(null);
  const [invitationsOpen, setInvitationsOpen] = useState(false);
  const [toggledMembers, setToggledMembers] = useState({});

  const hasUnsavedInviteDraft =
    inviteOpen && Boolean(name.trim() || title.trim() || email.trim());
  const hasUnsavedEditMemberDraft = Boolean(
    editingMember &&
      (editName !== editingMember.name ||
        editTitle !== (editingMember.title || '') ||
        editEmail !== (editingMember.email || '') ||
        editRole !== (editingMember.role === 'lead' ? 'lead' : 'member'))
  );
  useUnsavedDraft('anggota-invite-modal', hasUnsavedInviteDraft);
  useUnsavedDraft('anggota-edit-modal', hasUnsavedEditMemberDraft);

  useEffect(() => {
    setInviteOpen(false);
    setName('');
    setTitle('');
    setEmail('');
    setInviteRole('member');
    setEditingMember(null);
    setDeleteTarget(null);
    setCancelInviteTarget(null);
    setReassignState({ task: null, initialTargetMemberId: '', initialReason: '' });
    setFormError('');
    setEditError('');
  }, [activeUser?.id, isLead]);

  const openReassignModal = (task, initialTargetMemberId = '', initialReason = '') => {
    setReassignState({ task, initialTargetMemberId, initialReason });
  };

  const closeReassignModal = () => {
    setReassignState({ task: null, initialTargetMemberId: '', initialReason: '' });
  };

  const memberStats = useMemo(
    () =>
      members.map((member) => ({
        member,
        stat: getMemberTaskStats(member.id, tasks),
      })),
    [members, tasks]
  );

  const avgActiveCount = useMemo(() => {
    if (memberStats.length === 0) return 0;
    const sum = memberStats.reduce((acc, item) => acc + item.stat.activeCount, 0);
    return sum / memberStats.length;
  }, [memberStats]);

  const rebalanceSuggestion = useMemo(() => {
    if (memberStats.length < 2) return null;
    const sorted = [...memberStats].sort((a, b) => {
      if (b.stat.activeCount !== a.stat.activeCount) {
        return b.stat.activeCount - a.stat.activeCount;
      }
      return b.stat.overdueCount - a.stat.overdueCount;
    });
    const heaviest = sorted[0];
    const lightest = sorted[sorted.length - 1];
    if (
      heaviest.stat.activeCount < 1 ||
      heaviest.stat.activeCount - lightest.stat.activeCount < 2
    ) {
      return null;
    }

    const candidateTask = [...heaviest.stat.activeTasks].sort((a, b) => {
      const aOverdue = isOverdue(a.dueDate, a.status) ? 0 : 1;
      const bOverdue = isOverdue(b.dueDate, b.status) ? 0 : 1;
      if (aOverdue !== bOverdue) return aOverdue - bOverdue;
      const aDate = a.dueDate || '9999-12-31';
      const bDate = b.dueDate || '9999-12-31';
      return aDate.localeCompare(bDate);
    })[0];

    if (!candidateTask) return null;
    return {
      heaviest,
      lightest,
      candidateTask,
      gap: heaviest.stat.activeCount - lightest.stat.activeCount,
    };
  }, [memberStats]);

  const last7Days = useMemo(
    () => Array.from({ length: 7 }, (_, idx) => offsetDate(idx - 6)),
    []
  );

  const memberActivityByDay = useMemo(() => {
    const daySet = new Set(last7Days);
    const map = new Map();
    const bump = (memberId, iso) => {
      if (!memberId || !iso || !daySet.has(iso)) return;
      let counts = map.get(memberId);
      if (!counts) {
        counts = {};
        map.set(memberId, counts);
      }
      counts[iso] = (counts[iso] || 0) + 1;
    };

    activities.forEach((act) => {
      const iso = typeof act?.createdAt === 'string' ? act.createdAt.slice(0, 10) : '';
      bump(act?.actorId, iso);
    });

    tasks.forEach((t) => {
      bump(t.assigneeId, t.dueDate);
      if (Array.isArray(t.comments)) {
        t.comments.forEach((c) => {
          const iso = typeof c?.createdAt === 'string' ? c.createdAt.slice(0, 10) : '';
          bump(c?.authorId, iso);
        });
      }
    });

    return map;
  }, [activities, tasks, last7Days]);

  const totalActive = useMemo(
    () => tasks.filter((t) => isActiveTaskStatus(t.status)).length,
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
        overdueCount: stat.overdueCount,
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
    const nameMax = validateMaxLength(name, 'MEMBER_NAME');
    if (!nameMax.ok) {
      setFormError(nameMax.error);
      return;
    }
    if (title.trim().length < 2) {
      setFormError('Jabatan / divisi wajib diisi minimal 2 karakter.');
      return;
    }
    const titleMax = validateMaxLength(title, 'MEMBER_TITLE');
    if (!titleMax.ok) {
      setFormError(titleMax.error);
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
    const nameMax = validateMaxLength(editName, 'MEMBER_NAME', {
      existingValue: editingMember.name,
    });
    if (!nameMax.ok) {
      setEditError(nameMax.error);
      return;
    }
    if (editTitle.trim().length < 2) {
      setEditError('Jabatan / divisi wajib diisi minimal 2 karakter.');
      return;
    }
    const titleMax = validateMaxLength(editTitle, 'MEMBER_TITLE', {
      existingValue: editingMember.title,
    });
    if (!titleMax.ok) {
      setEditError(titleMax.error);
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
    playSfx('pop');
    notify(
      `Tautan undangan lokal untuk ${inv.name} disalin — buka di tab baru pada browser yang sama untuk mensimulasikan penerimaan.`,
      'success'
    );
    window.setTimeout(() => {
      setCopiedInviteId((prev) => (prev === inv.id ? null : prev));
    }, 1500);
  };

  return (
    <div className="space-y-6">
      {/* Header + 1 Primary CTA */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
            Kapasitas &amp; Distribusi Tim
          </p>
          <h1 className="mt-1 flex flex-wrap items-baseline gap-2 text-2xl font-semibold tracking-tight text-[#1F1F1F] dark:text-[#F6F7ED]">
            <span>Anggota</span>
            <span className="font-editorial-serif text-[1.7rem] leading-none font-normal">
              Tim
            </span>
          </h1>
          <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
            {isLead
              ? 'Lihat beban kerja tiap anggota, pantau intensitas 7 hari, dan seimbangkan tugas dalam satu klik.'
              : 'Pantau beban kerja tiap anggota dan intensitas aktivitas tim selama 7 hari terakhir.'}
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
          <strong>Mode Anggota:</strong> Pantau beban kerja tim. <strong>Lead</strong> mengelola anggota.
        </RoleNoticeBanner>
      )}

      {/* Smart Workload Rebalance Banner (1-Click, Khusus Lead) */}
      {isLead && rebalanceSuggestion && (
        <section
          aria-label="Saran penyeimbangan beban kerja tim"
          className="flex flex-col gap-3 rounded-2xl border border-neutral-200/90 border-l-[3px] border-l-[#1F1F1F] bg-[#F6F7ED] px-4 py-3.5 sm:flex-row sm:items-center sm:justify-between sm:px-5 dark:border-neutral-800 dark:border-l-[#F6F7ED] dark:bg-[#22221E]"
        >
          <div className="min-w-0">
            <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
              Saran Penyeimbangan Otomatis
            </p>
            <p className="mt-0.5 [overflow-wrap:anywhere] text-sm leading-snug text-[#1F1F1F] dark:text-[#F6F7ED]">
              <strong className="font-semibold">{rebalanceSuggestion.heaviest.member.name}</strong>{' '}
              memegang{' '}
              <span className="font-mono font-semibold tabular-nums">
                {rebalanceSuggestion.heaviest.stat.activeCount}
              </span>{' '}
              tugas aktif, sementara{' '}
              <strong className="font-semibold">{rebalanceSuggestion.lightest.member.name}</strong>{' '}
              baru{' '}
              <span className="font-mono font-semibold tabular-nums">
                {rebalanceSuggestion.lightest.stat.activeCount}
              </span>{' '}
              tugas aktif.
            </p>
            <p className="mt-0.5 truncate text-xs text-neutral-600 dark:text-neutral-400">
              Kandidat terbaik: &ldquo;{rebalanceSuggestion.candidateTask.title}&rdquo;
            </p>
          </div>

          <Button
            size="sm"
            onClick={() => {
              playSfx('tick');
              openReassignModal(
                rebalanceSuggestion.candidateTask,
                rebalanceSuggestion.lightest.member.id,
                'Penyeimbangan beban kerja tim otomatis'
              );
            }}
            className="shrink-0 self-start sm:self-center"
          >
            <span>Tinjau Saran →</span>
          </Button>
        </section>
      )}

      {/* Pita Distribusi Kapasitas Tim (#F6F7ED) */}
      <section
        aria-label="Ringkasan pembagian tugas anggota"
        className="rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#22221E]"
      >
        <div className="grid grid-cols-1 items-center gap-5 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-4 lg:border-r lg:border-neutral-200/80 lg:pr-6 dark:lg:border-neutral-800">
            <div>
              <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
                Kapasitas Ruang Kerja
              </p>
              <p className="mt-1 text-lg font-semibold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {members.length} anggota aktif
              </p>
              <p className="mt-0.5 text-xs text-neutral-600 dark:text-neutral-400">
                Rata-rata{' '}
                <span className="font-mono font-semibold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                  {avgActiveCount.toFixed(1)}
                </span>{' '}
                tugas aktif per anggota ({totalActive} total aktif).
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 border-t border-neutral-200/80 pt-3 text-xs dark:border-neutral-800">
              <span
                className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 font-mono text-[11px] font-semibold tabular-nums ${
                  totalOverdue > 0
                    ? 'bg-[#FFF1F2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300'
                    : 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300'
                }`}
              >
                {totalOverdue > 0 && (
                  <span className="h-1.5 w-1.5 rounded-full bg-[#BE123C]" aria-hidden="true" />
                )}
                <span>
                  {totalOverdue > 0 ? `${totalOverdue} lewat tenggat` : 'Semua tenggat aman'}
                </span>
              </span>
            </div>
          </div>

          <div className="lg:col-span-8">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Distribusi Tugas Aktif per Anggota
              </span>
              <span className="text-[11px] text-neutral-600 dark:text-neutral-400">
                Menghitung tugas Belum Dimulai &amp; Sedang Dikerjakan
              </span>
            </div>
            <ActiveTaskBarChart items={chartItems} title="Jumlah tugas aktif per anggota tim" />
          </div>
        </div>
      </section>

      {/* Undangan Menunggu Bergabung (Khusus Lead, Dapat Dilipat) */}
      {isLead && invitations.length > 0 && (
        <Card className="overflow-hidden">
          <button
            type="button"
            aria-expanded={invitationsOpen}
            onClick={() => setInvitationsOpen((prev) => !prev)}
            className="flex w-full items-center justify-between gap-3 p-4 text-left transition hover:bg-[#F4F4F4]/60 sm:px-5 dark:hover:bg-[#20201E] cursor-pointer"
          >
            <div className="min-w-0">
              <h2 className="flex flex-wrap items-center gap-2 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                <Mail className="h-4 w-4 shrink-0 text-neutral-500 dark:text-neutral-400" aria-hidden="true" />
                <span>Menunggu Bergabung</span>
                <span className="rounded-full bg-amber-50 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-amber-800 dark:bg-amber-950/60 dark:text-amber-300">
                  {invitations.length}
                </span>
              </h2>
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">
                Simulasi kolaborasi lokal: Salin Tautan hanya berfungsi di browser ini (tanpa sinkronisasi antarperangkat), atau gunakan Simulasikan Penerimaan.
              </p>
            </div>
            <span className="inline-flex shrink-0 items-center gap-1 text-xs font-medium text-neutral-600 dark:text-neutral-300">
              <span className="hidden sm:inline">{invitationsOpen ? 'Sembunyikan' : 'Kelola'}</span>
              <ChevronDown
                className={`h-4 w-4 transition-transform duration-200 ${invitationsOpen ? 'rotate-180' : ''}`}
                aria-hidden="true"
              />
            </span>
          </button>

          {invitationsOpen && (
          <div className="divide-y divide-neutral-200/80 border-t border-neutral-200/80 px-4 py-3 sm:px-5 dark:divide-neutral-800 dark:border-neutral-800">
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
                          <Copy className="h-3.5 w-3.5" aria-hidden="true" />
                          <span>Salin Tautan</span>
                        </>
                      )}
                    </Button>

                    <Button
                      size="sm"
                      onClick={() => acceptInvitation(inv.id, { switchToMember: false })}
                    >
                      <UserCheck className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Simulasikan Penerimaan</span>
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
          )}
        </Card>
      )}

      {/* Grid Kartu Anggota Tim */}
      <section aria-label="Daftar anggota tim" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {memberStats.map(({ member, stat }) => {
          const loadTone =
            stat.overdueCount > 0 ||
            stat.activeCount >= 4 ||
            (avgActiveCount > 0 && stat.activeCount >= Math.ceil(avgActiveCount + 1))
              ? 'heavy'
              : stat.activeCount <= 1
                ? 'light'
                : 'balanced';
          const defaultExpanded =
            stat.activeTasks.length > 0 && (loadTone === 'heavy' || stat.overdueCount > 0);
          const isExpanded = toggledMembers[member.id] ?? defaultExpanded;

          const loadMeta =
            loadTone === 'heavy'
              ? {
                  label: 'Padat',
                  badgeClass:
                    'bg-[#FFF1F2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300',
                }
              : loadTone === 'light'
                ? {
                    label: 'Ringan',
                    badgeClass:
                      'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300',
                  }
                : {
                    label: 'Seimbang',
                    badgeClass:
                      'bg-[#F6F7ED] text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]',
                  };

          const totalMemberTasks = stat.activeCount + stat.doneCount;
          const activeOnTrack = Math.max(0, stat.activeCount - stat.overdueCount);
          const activePct = totalMemberTasks > 0 ? (activeOnTrack / totalMemberTasks) * 100 : 0;
          const overduePct =
            totalMemberTasks > 0 ? (stat.overdueCount / totalMemberTasks) * 100 : 0;
          const donePct = totalMemberTasks > 0 ? (stat.doneCount / totalMemberTasks) * 100 : 0;

          const dayCounts = memberActivityByDay.get(member.id) || {};
          const stripCells = last7Days.map((iso) => ({
            iso,
            count: dayCounts[iso] || 0,
          }));
          const totalWeekActivity = stripCells.reduce((acc, item) => acc + item.count, 0);

          return (
            <Card key={member.id} className="group flex min-w-0 flex-col p-4 sm:p-5">
              <div className="flex min-w-0 items-start justify-between gap-2 sm:gap-3">
                <div className="flex min-w-0 flex-1 items-start gap-3">
                  <Avatar
                    name={member.name}
                    highlight={member.id === activeUser?.id}
                    size="lg"
                    loadTone={loadTone}
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <h3 className="min-w-0 [overflow-wrap:anywhere] text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                        {member.name}
                      </h3>
                      <RoleBadge role={member.role} compact />
                      {member.id === activeUser?.id && (
                        <span className="rounded-md bg-[#F6F7ED] px-1.5 py-0.5 text-[10px] font-medium text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                          Aktif
                        </span>
                      )}
                    </div>
                    <p className="mt-0.5 text-xs font-medium text-neutral-700 dark:text-neutral-300">
                      {member.title}
                    </p>
                    {member.email && (
                      <p className="truncate text-[11px] text-neutral-500 dark:text-neutral-400">
                        {member.email}
                      </p>
                    )}
                  </div>
                </div>

                {isLead && (
                  <div className="flex shrink-0 items-center gap-0.5 sm:gap-1 opacity-100 md:opacity-65 transition-opacity group-hover:opacity-100 focus-within:opacity-100">
                    <button
                      type="button"
                      onClick={() => openEditMemberModal(member)}
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] focus-visible:opacity-100 dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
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
                      className="inline-flex min-h-10 min-w-10 items-center justify-center rounded-lg text-neutral-600 transition hover:bg-[#FFF1F2] hover:text-[#BE123C] focus-visible:opacity-100 disabled:cursor-not-allowed disabled:opacity-35 dark:text-neutral-400 dark:hover:bg-rose-950/50 dark:hover:text-rose-400 cursor-pointer"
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

              {/* Editorial Workload Meter */}
              <div className="mt-3.5 space-y-2">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums text-neutral-600 dark:text-neutral-400">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className={`rounded-full px-2 py-0.5 text-[11px] font-semibold ${loadMeta.badgeClass}`}>
                      {loadMeta.label}
                    </span>
                    <span className="font-mono text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {stat.activeCount} aktif
                    </span>
                    <span className="font-mono text-[11px]">{stat.doneCount} selesai</span>
                  </div>
                  {stat.overdueCount > 0 && (
                    <span className="font-mono text-[11px] font-semibold text-[#BE123C] dark:text-rose-400">
                      {stat.overdueCount} lewat tenggat
                    </span>
                  )}
                </div>

                {/* Segmented Proportion Bar */}
                <div
                  className="flex h-1.5 w-full overflow-hidden rounded-full bg-neutral-200/75 dark:bg-neutral-800"
                  role="img"
                  aria-label={`Proporsi beban kerja ${member.name}: ${activeOnTrack} aktif lancar, ${stat.overdueCount} lewat tenggat, ${stat.doneCount} selesai`}
                >
                  {activePct > 0 && (
                    <span
                      className="h-full bg-[#1F1F1F] transition-all duration-300 dark:bg-[#F6F7ED]"
                      style={{ width: `${activePct}%` }}
                    />
                  )}
                  {overduePct > 0 && (
                    <span
                      className="h-full bg-[#BE123C] transition-all duration-300 dark:bg-rose-400"
                      style={{ width: `${overduePct}%` }}
                    />
                  )}
                  {donePct > 0 && (
                    <span
                      className="h-full bg-neutral-300 transition-all duration-300 dark:bg-neutral-600"
                      style={{ width: `${donePct}%` }}
                    />
                  )}
                </div>

                {/* 7-Day Activity Intensity Strip */}
                <div className="flex items-center justify-between gap-3 pt-0.5">
                  <span className="font-mono text-[10px] uppercase tracking-wider text-neutral-500 dark:text-neutral-400">
                    Intensitas 7H
                  </span>
                  <div className="flex flex-1 items-center gap-1" aria-label={`Intensitas aktivitas 7 hari terakhir: ${totalWeekActivity} catatan`}>
                    {stripCells.map((cell) => {
                      const intensityClass =
                        cell.count === 0
                          ? 'bg-neutral-200/70 dark:bg-neutral-800'
                          : cell.count === 1
                            ? 'bg-[#1F1F1F]/30 dark:bg-[#F6F7ED]/30'
                            : cell.count === 2
                              ? 'bg-[#1F1F1F]/65 dark:bg-[#F6F7ED]/65'
                              : 'bg-[#1F1F1F] dark:bg-[#F6F7ED]';
                      return (
                        <span
                          key={cell.iso}
                          title={`${formatDateID(cell.iso)}: ${cell.count} aktivitas`}
                          className={`h-2 flex-1 rounded-[3px] transition-colors ${intensityClass}`}
                        />
                      );
                    })}
                  </div>
                  <span className="font-mono text-[10px] tabular-nums text-neutral-500 dark:text-neutral-400">
                    {totalWeekActivity}
                  </span>
                </div>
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
                                  className="min-w-0 flex-1 [overflow-wrap:anywhere] text-left text-xs font-semibold leading-snug text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                                >
                                  {task.title}
                                </button>
                                {overdue && <OverdueBadge />}
                              </div>

                              <div className="flex flex-wrap items-center justify-between gap-2">
                                <span className="inline-flex min-w-0 flex-1 items-center gap-1.5 text-[11px] text-neutral-600 tabular-nums dark:text-neutral-400">
                                  <ProjectDot projectId={task.projectId} className="h-1.5 w-1.5" />
                                  <span className="min-w-0 [overflow-wrap:anywhere]">
                                    {getProjectName(task.projectId)} ·{' '}
                                    <span className="font-mono">{formatDateID(task.dueDate)}</span>
                                    {Array.isArray(task.subtasks) && task.subtasks.length > 0 ? (
                                      <>
                                        {' · '}
                                        <span className="font-mono">
                                          {task.subtasks.filter((s) => s.done).length}/
                                          {task.subtasks.length}
                                        </span>{' '}
                                        langkah
                                      </>
                                    ) : (
                                      ''
                                    )}
                                  </span>
                                </span>

                                {isLead && (
                                  <button
                                    type="button"
                                    onClick={() => openReassignModal(task)}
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
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            <CharLimitHint value={name} limitKey="MEMBER_NAME" />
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
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            <CharLimitHint value={title} limitKey="MEMBER_TITLE" />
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
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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

          <p className="rounded-xl border border-neutral-200/80 bg-[#F6F7ED]/80 px-3 py-2 text-[11px] leading-relaxed text-neutral-600 dark:border-neutral-800 dark:bg-[#22221E] dark:text-neutral-300">
            Mode demo lokal: undangan tersimpan di browser ini tanpa pengiriman email atau sinkronisasi antarperangkat. Uji lewat Simulasikan Penerimaan atau buka Salin Tautan di tab baru pada browser yang sama.
          </p>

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
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            <CharLimitHint value={editName} limitKey="MEMBER_NAME" />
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
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
            <CharLimitHint value={editTitle} limitKey="MEMBER_TITLE" />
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
              className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          {(() => {
            const isEditingLastLead = Boolean(
              editingMember &&
                editingMember.role === 'lead' &&
                members.filter((m) => m.role === 'lead').length <= 1
            );
            return (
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
                  disabled={isEditingLastLead}
                  onChange={(e) => {
                    setEditRole(e.target.value);
                    if (editError) setEditError('');
                  }}
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] disabled:cursor-not-allowed disabled:opacity-65 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
                >
                  <option value="member">Anggota — Fokus pengerjaan tugas pribadi &amp; diskusi tim</option>
                  <option value="lead">Lead — Kelola proyek, anggota tim, &amp; seluruh tugas</option>
                </select>
                <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                  {isEditingLastLead
                    ? 'Tim harus memiliki minimal satu Lead aktif.'
                    : 'Minimal harus tersisa 1 Lead aktif di dalam tim.'}
                </p>
              </div>
            );
          })()}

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
                  className="mt-1.5 h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
        task={reassignState.task}
        initialTargetMemberId={reassignState.initialTargetMemberId}
        initialReason={reassignState.initialReason}
        onClose={closeReassignModal}
      />
    </div>
  );
}
