import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  Crown,
  Lock,
  ShieldAlert,
  Sparkles,
  UserPlus,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { getMemberLoad, getSmartRebalanceSuggestion } from '../utils/workload.js';
import {
  Avatar,
  Button,
  Card,
  LoadBadge,
  ProgressBar,
  StatusBadge,
  WeightBadge,
} from '../components/ui/Primitives.jsx';
import { Modal } from '../components/ui/Modal.jsx';

export function WorkloadPage() {
  const {
    members,
    projects,
    tasks,
    isLead,
    switchUser,
    openTaskDetail,
    reassignTask,
    applySmartRebalance,
    addMember,
  } = useWorkspace();

  const [addOpen, setAddOpen] = useState(false);
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [role, setRole] = useState('member');
  const [capacityPoints, setCapacityPoints] = useState(8);
  const [formError, setFormError] = useState('');

  const leadUser = members.find((m) => m.role === 'lead');

  const memberLoads = useMemo(
    () =>
      members.map((member) => ({
        member,
        load: getMemberLoad(member, tasks),
      })),
    [members, tasks]
  );

  const suggestion = useMemo(
    () => getSmartRebalanceSuggestion(members, tasks),
    [members, tasks]
  );

  const overloadedCount = memberLoads.filter((x) => x.load.level === 'overload').length;
  const busyCount = memberLoads.filter((x) => x.load.level === 'busy').length;
  const safeCount = memberLoads.filter((x) => x.load.level === 'safe').length;

  const getProjectName = (projectId) =>
    projects.find((p) => p.id === projectId)?.name || 'Proyek';

  const handleAddMemberSubmit = (e) => {
    e.preventDefault();
    if (name.trim().length < 2) {
      setFormError('Nama anggota wajib diisi minimal 2 karakter.');
      return;
    }
    if (title.trim().length < 2) {
      setFormError('Peran / divisi wajib diisi minimal 2 karakter.');
      return;
    }
    const cap = Number(capacityPoints);
    if (Number.isNaN(cap) || cap < 4 || cap > 16) {
      setFormError('Kapasitas poin harus antara 4 sampai 16 poin.');
      return;
    }

    const res = addMember({ name, title, role, capacityPoints: cap });
    if (res.ok) {
      setAddOpen(false);
      setName('');
      setTitle('');
      setRole('member');
      setCapacityPoints(8);
      setFormError('');
    }
  };

  return (
    <div className="space-y-6">
      {/* Header Ringkas + 1 Primary CTA (Tambah Anggota) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-bold text-slate-900 dark:text-slate-100">
            Pemantauan Beban &amp; Penyeimbangan Tim
          </h2>
          <p className="mt-0.5 text-sm text-slate-600 dark:text-slate-300">
            Bobot tugas: <strong>Ringan (1p)</strong>, <strong>Sedang (2p)</strong>,{' '}
            <strong>Berat (3p)</strong> terhadap kapasitas tiap anggota.
          </p>
        </div>

        {isLead ? (
          <Button onClick={() => setAddOpen(true)} className="shrink-0">
            <UserPlus className="h-4 w-4" />
            <span>Tambah Anggota</span>
          </Button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-xl border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-600 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-300">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Kelola anggota &amp; penyeimbangan khusus Team Lead</span>
          </div>
        )}
      </div>

      {/* Ringkasan 3 Status Kapasitas */}
      <div className="grid grid-cols-3 gap-3">
        <Card className="p-3.5 text-center sm:text-left">
          <p className="text-xs font-semibold text-emerald-700 dark:text-emerald-400">Aman</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{safeCount}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">≤ 62% kapasitas</p>
        </Card>
        <Card className="p-3.5 text-center sm:text-left">
          <p className="text-xs font-semibold text-amber-700 dark:text-amber-400">Padat</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">{busyCount}</p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">63% – 100%</p>
        </Card>
        <Card className="p-3.5 text-center sm:text-left">
          <p className="text-xs font-semibold text-rose-700 dark:text-rose-400">Overload</p>
          <p className="mt-1 text-2xl font-bold text-slate-900 dark:text-slate-100">
            {overloadedCount}
          </p>
          <p className="text-[11px] text-slate-500 dark:text-slate-400">&gt; 100% kapasitas</p>
        </Card>
      </div>

      {/* KARTU UNGGULAN: Smart Rebalance 1-Klik */}
      {suggestion ? (
        <section
          aria-label="Saran Penyeimbangan Beban Otomatis"
          className="rounded-2xl border-2 border-amber-300 bg-amber-50/80 p-5 shadow-xs dark:border-amber-700/80 dark:bg-amber-950/35"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="space-y-2.5">
              <div className="inline-flex items-center gap-1.5 rounded-full bg-rose-100 px-3 py-1 text-xs font-bold text-rose-700 dark:bg-rose-900/70 dark:text-rose-200">
                <AlertTriangle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Saran Penyeimbangan Otomatis (Smart Rebalance)</span>
              </div>

              <p className="text-sm leading-relaxed text-slate-800 dark:text-slate-100">
                <strong>{suggestion.fromMember.name}</strong> saat ini berada di status{' '}
                <strong className="text-rose-700 dark:text-rose-300">
                  Overload ({suggestion.beforeFrom.points}/{suggestion.beforeFrom.capacity} poin •{' '}
                  {suggestion.beforeFrom.percent}%)
                </strong>
                . Sistem menyarankan mengalihkan tugas{' '}
                <button
                  type="button"
                  onClick={() => openTaskDetail(suggestion.task.id)}
                  className="font-bold text-teal-800 underline decoration-teal-400 underline-offset-2 hover:text-teal-900 dark:text-teal-300 cursor-pointer"
                >
                  &ldquo;{suggestion.task.title}&rdquo;
                </button>{' '}
                ({suggestion.task.weight} poin) kepada{' '}
                <strong>{suggestion.toMember.name}</strong>.
              </p>

              {/* Preview Sebelum -> Sesudah */}
              <div className="flex flex-wrap gap-2.5 pt-1 text-xs">
                <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 dark:border-amber-800/70 dark:bg-slate-900">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {suggestion.fromMember.name}:
                  </span>
                  <span className="font-semibold text-rose-600 dark:text-rose-400">
                    {suggestion.beforeFrom.percent}%
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span className="font-bold text-emerald-700 dark:text-emerald-400">
                    {suggestion.afterFrom.percent}% ({suggestion.afterFrom.label})
                  </span>
                </div>

                <div className="inline-flex items-center gap-2 rounded-xl border border-amber-200 bg-white px-3 py-2 dark:border-amber-800/70 dark:bg-slate-900">
                  <span className="font-bold text-slate-900 dark:text-slate-100">
                    {suggestion.toMember.name}:
                  </span>
                  <span className="font-semibold text-slate-600 dark:text-slate-300">
                    {suggestion.beforeTo.percent}%
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-slate-400" aria-hidden="true" />
                  <span className="font-bold text-teal-700 dark:text-teal-400">
                    {suggestion.afterTo.percent}% ({suggestion.afterTo.label})
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
              {isLead ? (
                <Button onClick={applySmartRebalance}>
                  <Sparkles className="h-4 w-4" />
                  <span>Terapkan Saran</span>
                </Button>
              ) : (
                leadUser && (
                  <Button variant="secondary" onClick={() => switchUser(leadUser.id)}>
                    <Lock className="h-4 w-4" />
                    <span>Beralih ke Team Lead</span>
                  </Button>
                )
              )}
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-label="Status keseimbangan beban tim"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200 bg-emerald-50/80 p-4 text-sm text-emerald-900 dark:border-emerald-800/70 dark:bg-emerald-950/35 dark:text-emerald-100"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-emerald-600 dark:text-emerald-400" />
          <p className="font-medium">
            Beban kerja seluruh anggota tim saat ini <strong>seimbang</strong>! Tidak ada anggota
            yang melebihi kapasitas (Overload).
          </p>
        </section>
      )}

      {/* Grid Kartu Kapasitas Seluruh Anggota */}
      <section aria-label="Daftar beban kerja tiap anggota" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {memberLoads.map(({ member, load }) => (
          <Card key={member.id} className="flex flex-col p-5">
            <div className="flex items-start justify-between gap-3">
              <div className="flex min-w-0 items-center gap-3">
                <Avatar name={member.name} role={member.role} size="lg" />
                <div className="min-w-0">
                  <h3 className="flex items-center gap-1.5 truncate text-base font-bold text-slate-900 dark:text-slate-100">
                    <span>{member.name}</span>
                    {member.role === 'lead' && (
                      <Crown className="h-4 w-4 shrink-0 text-amber-500" aria-hidden="true" />
                    )}
                  </h3>
                  <p className="truncate text-xs text-slate-500 dark:text-slate-400">
                    {member.title}
                  </p>
                </div>
              </div>
              <LoadBadge level={load.level} label={load.label} percent={load.percent} />
            </div>

            <div className="mt-4 space-y-1.5">
              <div className="flex items-center justify-between text-xs font-semibold">
                <span className="text-slate-600 dark:text-slate-300">
                  Beban aktif: {load.points} / {load.capacity} poin
                </span>
                <span className="text-slate-500 dark:text-slate-400">
                  {load.activeTasks.length} tugas aktif
                </span>
              </div>
              <ProgressBar
                percent={load.percent}
                tone={load.level}
                label={`Kapasitas beban ${member.name}`}
              />
            </div>

            {/* Daftar Tugas Aktif Anggota */}
            <div className="mt-4 flex-1 space-y-2 border-t border-slate-100 pt-3 dark:border-slate-700/70">
              {load.activeTasks.length === 0 ? (
                <p className="py-3 text-center text-xs text-slate-500 dark:text-slate-400">
                  Belum ada tugas aktif yang sedang dipegang.
                </p>
              ) : (
                load.activeTasks.map((task) => (
                  <div
                    key={task.id}
                    className="flex flex-col gap-2 rounded-xl border border-slate-200/80 bg-slate-50/70 p-3 dark:border-slate-700/80 dark:bg-slate-900/40"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <button
                        type="button"
                        onClick={() => openTaskDetail(task.id)}
                        className="text-left text-xs font-bold leading-snug text-slate-900 hover:text-teal-700 hover:underline dark:text-slate-100 dark:hover:text-teal-400 cursor-pointer"
                      >
                        {task.title}
                      </button>
                      {task.isBlocked && (
                        <ShieldAlert
                          className="h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400"
                          aria-label="Tugas berstatus Blocker"
                        />
                      )}
                    </div>

                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-1.5">
                        <StatusBadge status={task.status} />
                        <WeightBadge weight={task.weight} />
                      </div>

                      {/* Alihkan Manual (khusus Lead) */}
                      {isLead && (
                        <div className="flex items-center gap-1.5">
                          <ArrowRightLeft
                            className="h-3.5 w-3.5 text-slate-400"
                            aria-hidden="true"
                          />
                          <label htmlFor={`reassign-${task.id}`} className="sr-only">
                            Alihkan tugas {task.title}
                          </label>
                          <select
                            id={`reassign-${task.id}`}
                            value={task.assigneeId}
                            onChange={(e) => reassignTask(task.id, e.target.value, false)}
                            className="min-h-8 max-w-[155px] rounded-lg border border-slate-200 bg-white px-2 text-[11px] font-medium text-slate-700 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200"
                          >
                            {memberLoads.map((opt) => (
                              <option key={opt.member.id} value={opt.member.id}>
                                {opt.member.name.split(' ')[0]} ({opt.load.percent}%)
                              </option>
                            ))}
                          </select>
                        </div>
                      )}
                    </div>

                    <p className="text-[11px] text-slate-500 dark:text-slate-400">
                      Proyek: {getProjectName(task.projectId)}
                    </p>
                  </div>
                ))
              )}
            </div>
          </Card>
        ))}
      </section>

      {/* Modal Tambah Anggota (Khusus Lead) */}
      <Modal
        open={addOpen}
        onClose={() => {
          setAddOpen(false);
          setFormError('');
        }}
        title="Tambah Anggota Tim Baru"
        subtitle="Anggota baru otomatis tersedia di Role Switcher & perhitungan beban kerja."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAddMemberSubmit} className="space-y-4">
          <div>
            <label
              htmlFor="member-name"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Nama Lengkap *
            </label>
            <input
              id="member-name"
              type="text"
              value={name}
              onChange={(e) => {
                setName(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Contoh: Fajar Nugroho"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div>
            <label
              htmlFor="member-title"
              className="block text-xs font-bold text-slate-700 dark:text-slate-200"
            >
              Jabatan / Divisi *
            </label>
            <input
              id="member-title"
              type="text"
              value={title}
              onChange={(e) => {
                setTitle(e.target.value);
                if (formError) setFormError('');
              }}
              placeholder="Contoh: Analis Data & QA"
              className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label
                htmlFor="member-role"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Peran Akses
              </label>
              <select
                id="member-role"
                value={role}
                onChange={(e) => setRole(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              >
                <option value="member">Anggota Tim</option>
                <option value="lead">Team Lead</option>
              </select>
            </div>

            <div>
              <label
                htmlFor="member-cap"
                className="block text-xs font-bold text-slate-700 dark:text-slate-200"
              >
                Kapasitas (4–16 poin)
              </label>
              <input
                id="member-cap"
                type="number"
                min={4}
                max={16}
                value={capacityPoints}
                onChange={(e) => setCapacityPoints(e.target.value)}
                className="mt-1.5 min-h-11 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-900 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
              />
            </div>
          </div>

          {formError && (
            <p className="text-xs font-semibold text-rose-600 dark:text-rose-400">{formError}</p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <Button variant="secondary" onClick={() => setAddOpen(false)}>
              Batal
            </Button>
            <Button type="submit">Simpan Anggota</Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}