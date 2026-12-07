import { useMemo, useState } from 'react';
import {
  ArrowRight,
  ArrowRightLeft,
  CheckCircle2,
  ChevronDown,
  Lock,
  ShieldAlert,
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
import { WorkloadBarChart } from '../components/ui/EditorialCharts.jsx';

const CAPACITY_PRESETS = [
  { points: 6, label: 'Paruh Waktu', desc: 'Magang / part-time' },
  { points: 8, label: 'Standar', desc: 'Staf penuh waktu' },
  { points: 10, label: 'Tinggi', desc: 'Senior / PIC utama' },
];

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
  const [toggledMembers, setToggledMembers] = useState({});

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

  const chartItems = useMemo(
    () =>
      memberLoads.map(({ member, load }) => ({
        id: member.id,
        name: member.name,
        points: load.points,
        maxPoints: load.capacity,
        status: load.level,
      })),
    [memberLoads]
  );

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
      {/* Header Ringkas + Secondary CTA (Tambah Anggota) */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-lg font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
            Pemantauan Beban &amp; Penyeimbangan Tim
          </h2>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            Bobot tugas: <strong>Ringan (1p)</strong>, <strong>Sedang (2p)</strong>,{' '}
            <strong>Berat (3p)</strong> terhadap kapasitas tiap anggota.
          </p>
        </div>

        {isLead ? (
          <Button variant="secondary" onClick={() => setAddOpen(true)} className="shrink-0">
            <UserPlus className="h-4 w-4" />
            <span>Tambah Anggota</span>
          </Button>
        ) : (
          <div className="inline-flex items-center gap-2 rounded-xl border border-neutral-200 bg-white px-3 py-2 text-xs font-medium text-neutral-600 dark:border-neutral-800 dark:bg-[#1A1A19] dark:text-neutral-300">
            <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
            <span>Kelola anggota &amp; penyeimbangan khusus Team Lead</span>
          </div>
        )}
      </div>

      {/* Pita Analitik Editorial (#F6F7ED): 3 Ringkasan Status + Grafik Beban */}
      <section
        aria-label="Ringkasan kapasitas dan grafik beban tim"
        className="rounded-2xl border border-neutral-200/90 bg-[#F6F7ED] p-5 sm:p-6 dark:border-neutral-800 dark:bg-[#22221E]"
      >
        <div className="grid grid-cols-1 items-center gap-6 lg:grid-cols-12">
          <div className="divide-y divide-neutral-200/90 lg:col-span-5 lg:border-r lg:border-neutral-200/80 lg:pr-6 dark:divide-neutral-800 dark:lg:border-neutral-800">
            <div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-xs font-semibold text-[#15803D] dark:text-emerald-400">Aman</p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">≤ 62% kapasitas</p>
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {safeCount}
              </p>
            </div>

            <div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <div>
                <p className="text-xs font-semibold text-[#B45309] dark:text-amber-400">Padat</p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">63% – 100%</p>
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {busyCount}
              </p>
            </div>

            <div className="flex items-center justify-between py-3 first:pt-0 last:pb-0">
              <div>
                <p className="flex items-center gap-1.5 text-xs font-semibold text-[#BE123C] dark:text-rose-400">
                  {overloadedCount > 0 && (
                    <span
                      className="h-2 w-2 rounded-full bg-[#BE123C] animate-pulse-dot"
                      aria-hidden="true"
                    />
                  )}
                  <span>Overload</span>
                </p>
                <p className="text-[11px] text-neutral-500 dark:text-neutral-400">&gt; 100% kapasitas</p>
              </div>
              <p className="text-2xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {overloadedCount}
              </p>
            </div>
          </div>

          <div className="lg:col-span-7">
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2 text-xs">
              <span className="font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Perbandingan Kapasitas vs Beban Aktual
              </span>
              <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                Arsir = Kapasitas · Solid = Beban Aktif
              </span>
            </div>
            <WorkloadBarChart items={chartItems} title="Grafik beban kerja seluruh anggota tim" />
          </div>
        </div>
      </section>

      {/* KARTU UNGGULAN: Pita Rekomendasi Penyeimbangan Beban */}
      {suggestion ? (
        <section
          aria-label="Rekomendasi Penyeimbangan Beban"
          className="rounded-2xl border border-[#1F1F1F] bg-[#1F1F1F] p-5 text-white dark:border-neutral-600 dark:bg-[#282825]"
        >
          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
            <div className="min-w-0 flex-1 space-y-2.5">
              <h3 className="flex items-center gap-2 text-sm font-semibold text-white">
                <span
                  className="h-2 w-2 shrink-0 rounded-full bg-rose-400 animate-pulse-dot"
                  aria-hidden="true"
                />
                <span>Rekomendasi Penyeimbangan Beban</span>
              </h3>

              <p className="text-sm leading-relaxed text-neutral-200">
                <strong className="font-semibold text-white">{suggestion.fromMember.name}</strong> saat ini{' '}
                <strong className="font-semibold tabular-nums text-rose-300">
                  Overload ({suggestion.beforeFrom.points}/{suggestion.beforeFrom.capacity} poin ·{' '}
                  {suggestion.beforeFrom.percent}%)
                </strong>
                . Alihkan{' '}
                <button
                  type="button"
                  onClick={() => openTaskDetail(suggestion.task.id)}
                  className="font-semibold text-[#F6F7ED] underline decoration-neutral-500 underline-offset-2 hover:text-white cursor-pointer"
                >
                  &ldquo;{suggestion.task.title}&rdquo;
                </button>{' '}
                ({suggestion.task.weight}p) ke{' '}
                <strong className="font-semibold text-white">{suggestion.toMember.name}</strong>.
              </p>

              {/* Perbandingan Datar Sebelum -> Sesudah */}
              <div className="flex flex-wrap items-center gap-x-5 gap-y-2 border-t border-neutral-700/90 pt-3 text-xs tabular-nums">
                <div className="inline-flex items-center gap-1.5">
                  <span className="font-semibold text-white">
                    {suggestion.fromMember.name}:
                  </span>
                  <span className="font-medium text-rose-300">
                    {suggestion.beforeFrom.percent}%
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                  <span className="font-semibold text-emerald-300">
                    {suggestion.afterFrom.percent}% ({suggestion.afterFrom.label})
                  </span>
                </div>

                <span className="hidden h-3.5 w-px bg-neutral-700 sm:inline-block" aria-hidden="true" />

                <div className="inline-flex items-center gap-1.5">
                  <span className="font-semibold text-white">
                    {suggestion.toMember.name}:
                  </span>
                  <span className="font-medium text-neutral-300">
                    {suggestion.beforeTo.percent}%
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 text-neutral-500" aria-hidden="true" />
                  <span className="font-semibold text-emerald-300">
                    {suggestion.afterTo.percent}% ({suggestion.afterTo.label})
                  </span>
                </div>
              </div>
            </div>

            <div className="flex shrink-0 flex-col gap-2 sm:flex-row lg:flex-col">
              {isLead ? (
                <Button variant="inverted" onClick={applySmartRebalance}>
                  <ArrowRightLeft className="h-4 w-4" aria-hidden="true" />
                  <span>Terapkan Saran</span>
                </Button>
              ) : (
                leadUser && (
                  <button
                    type="button"
                    onClick={() => switchUser(leadUser.id)}
                    className="inline-flex min-h-11 items-center justify-center gap-2 rounded-xl border border-neutral-600 bg-[#2C2C2A] px-4 py-2 text-sm font-medium text-white transition-all duration-150 hover:bg-[#383835] cursor-pointer"
                  >
                    <Lock className="h-4 w-4" aria-hidden="true" />
                    <span>Beralih ke Team Lead</span>
                  </button>
                )
              )}
            </div>
          </div>
        </section>
      ) : (
        <section
          aria-label="Status keseimbangan beban tim"
          className="flex items-center gap-3 rounded-2xl border border-emerald-200/80 bg-[#F0FDF4] p-4 text-sm text-[#15803D] dark:border-emerald-900/70 dark:bg-emerald-950/35 dark:text-emerald-200"
        >
          <CheckCircle2 className="h-5 w-5 shrink-0 text-[#15803D] dark:text-emerald-400" />
          <p className="font-medium">
            Beban kerja seluruh anggota tim saat ini <strong>seimbang</strong>! Tidak ada anggota
            yang melebihi kapasitas (Overload).
          </p>
        </section>
      )}

      {/* Grid Kartu Kapasitas Seluruh Anggota */}
      <section aria-label="Daftar beban kerja tiap anggota" className="grid grid-cols-1 gap-4 md:grid-cols-2">
        {memberLoads.map(({ member, load }) => {
          const isExpanded = toggledMembers[member.id] ?? load.level === 'overload';
          return (
            <Card key={member.id} className="flex flex-col p-5">
              <div className="flex items-start justify-between gap-3">
                <div className="flex min-w-0 items-center gap-3">
                  <Avatar name={member.name} role={member.role} size="lg" />
                  <div className="min-w-0">
                    <h3 className="truncate text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {member.name}
                    </h3>
                    <p className="truncate text-xs text-neutral-500 dark:text-neutral-400">
                      {member.title}
                    </p>
                  </div>
                </div>
                <LoadBadge level={load.level} label={load.label} percent={load.percent} />
              </div>

              <div className="mt-4 space-y-1.5">
                <div className="flex items-center justify-between text-xs font-medium tabular-nums">
                  <span className="text-neutral-600 dark:text-neutral-300">
                    Beban aktif: {load.points} / {load.capacity} poin
                  </span>
                  <span className="text-neutral-500 dark:text-neutral-400">
                    {load.activeTasks.length} tugas aktif
                  </span>
                </div>
                <ProgressBar
                  percent={load.percent}
                  tone={load.level}
                  label={`Kapasitas beban ${member.name}`}
                />
              </div>

              {/* Daftar Tugas Aktif Anggota (Collapsible; default terbuka khusus Overload) */}
              <div className="mt-4 border-t border-neutral-200/80 pt-3 dark:border-neutral-800">
                {load.activeTasks.length === 0 ? (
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
                          ? 'Sembunyikan tugas'
                          : `Lihat ${load.activeTasks.length} tugas aktif`}
                      </span>
                      <ChevronDown
                        className={`h-4 w-4 transition-transform ${isExpanded ? 'rotate-180' : ''}`}
                        aria-hidden="true"
                      />
                    </button>

                    {isExpanded && (
                      <div className="mt-2 divide-y divide-neutral-200/80 dark:divide-neutral-800">
                        {load.activeTasks.map((task) => (
                          <div key={task.id} className="space-y-2 py-3 first:pt-1 last:pb-1">
                            <div className="flex items-start justify-between gap-2">
                              <button
                                type="button"
                                onClick={() => openTaskDetail(task.id)}
                                className="text-left text-xs font-semibold leading-snug text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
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
                                    className="h-3.5 w-3.5 text-neutral-400"
                                    aria-hidden="true"
                                  />
                                  <label htmlFor={`reassign-${task.id}`} className="sr-only">
                                    Alihkan tugas {task.title}
                                  </label>
                                  <select
                                    id={`reassign-${task.id}`}
                                    value={task.assigneeId}
                                    onChange={(e) => reassignTask(task.id, e.target.value, false)}
                                    className="min-h-8 max-w-[155px] rounded-lg border border-neutral-200 bg-white px-2 text-[11px] font-medium text-neutral-700 dark:border-neutral-700 dark:bg-[#141413] dark:text-neutral-200"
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

                            <p className="text-[11px] text-neutral-500 dark:text-neutral-400">
                              Proyek: {getProjectName(task.projectId)}
                            </p>
                          </div>
                        ))}
                      </div>
                    )}
                  </>
                )}
              </div>
            </Card>
          );
        })}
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
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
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
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="member-title"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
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
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label
              htmlFor="member-role"
              className="block text-xs font-medium text-neutral-700 dark:text-neutral-200"
            >
              Peran Akses
            </label>
            <select
              id="member-role"
              value={role}
              onChange={(e) => setRole(e.target.value)}
              className="mt-1.5 min-h-11 w-full rounded-xl border border-neutral-200 bg-white px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="member">Anggota Tim — kerjakan tugas &amp; ajukan review</option>
              <option value="lead">Team Lead (Co-Lead) — kelola proyek, beban &amp; persetujuan</option>
            </select>
          </div>

          <fieldset>
            <legend className="block text-xs font-medium text-neutral-700 dark:text-neutral-200">
              Batas Beban Kerja *
            </legend>
            <div className="mt-1.5 grid grid-cols-3 gap-2">
              {CAPACITY_PRESETS.map((preset) => {
                const active = Number(capacityPoints) === preset.points;
                return (
                  <button
                    key={preset.points}
                    type="button"
                    aria-pressed={active}
                    onClick={() => setCapacityPoints(preset.points)}
                    className={`flex min-h-14 flex-col items-start justify-center rounded-xl border px-2.5 py-2 text-left transition cursor-pointer ${
                      active
                        ? 'border-[#1F1F1F] bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#242422] dark:text-[#F6F7ED]'
                        : 'border-neutral-200 bg-white text-neutral-600 hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#1C1C1B] dark:text-neutral-300'
                    }`}
                  >
                    <span className="flex w-full items-center justify-between gap-1 text-xs font-semibold">
                      <span>{preset.label}</span>
                      <span className="tabular-nums text-[11px] opacity-75">{preset.points}p</span>
                    </span>
                    <span className="mt-0.5 text-[10px] leading-tight text-neutral-500 dark:text-neutral-400">
                      {preset.desc}
                    </span>
                  </button>
                );
              })}
            </div>
            <p className="mt-1.5 text-[11px] leading-relaxed text-neutral-500 dark:text-neutral-400">
              Batas poin tugas aktif sebelum status Overload (Ringan 1p · Sedang 2p · Berat 3p).
            </p>
          </fieldset>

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