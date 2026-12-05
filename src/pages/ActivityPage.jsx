import { useMemo, useRef, useState } from 'react';
import {
  Activity,
  AlertTriangle,
  ArrowRightLeft,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Download,
  Eye,
  Filter,
  FolderKanban,
  MessageSquare,
  Printer,
  RotateCcw,
  Search,
  Upload,
  UserCheck,
  UserPlus,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateTimeID, offsetDate } from '../utils/format.js';
import { buildExecutiveSummary } from '../utils/workload.js';
import { Avatar, Button, Card, EmptyState, ProgressBar } from '../components/ui/Primitives.jsx';

const ACTIVITY_TYPE_META = {
  assign: {
    label: 'Penugasan',
    cls: 'border border-neutral-200/90 bg-[#F4F4F4] text-neutral-700 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-200',
    Icon: UserCheck,
  },
  rebalance: {
    label: 'Smart Rebalance',
    cls: 'border border-neutral-200/90 bg-[#F4F4F4] text-neutral-700 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-200',
    Icon: ArrowRightLeft,
  },
  review_submit: {
    label: 'Ajukan Review',
    cls: 'bg-[#FFFBEB] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300',
    Icon: Eye,
  },
  approve: {
    label: 'Disetujui',
    cls: 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/60 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  revision: {
    label: 'Revisi',
    cls: 'bg-[#FFFBEB] text-[#B45309] dark:bg-amber-950/60 dark:text-amber-300',
    Icon: RotateCcw,
  },
  blocker: {
    label: 'Blocker',
    cls: 'bg-[#FFF1F2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300',
    Icon: AlertTriangle,
  },
  status: {
    label: 'Progres & Komentar',
    cls: 'border border-neutral-200/90 bg-[#F4F4F4] text-neutral-700 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-200',
    Icon: MessageSquare,
  },
  project: {
    label: 'Proyek',
    cls: 'border border-neutral-200/90 bg-[#F4F4F4] text-neutral-700 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-200',
    Icon: FolderKanban,
  },
  member: {
    label: 'Anggota',
    cls: 'border border-neutral-200/90 bg-[#F4F4F4] text-neutral-700 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-200',
    Icon: UserPlus,
  },
};

export function ActivityPage() {
  const {
    projects,
    members,
    tasks,
    activities,
    openTaskDetail,
    markReportTested,
    exportWorkspaceJSON,
    importWorkspaceJSON,
    notify,
  } = useWorkspace();

  // State Ringkasan Eksekutif
  const [reportScope, setReportScope] = useState('all');
  const [copied, setCopied] = useState(false);

  // State Restore JSON
  const fileInputRef = useRef(null);
  const [importError, setImportError] = useState('');

  // State Filter Linimasa Aktivitas
  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [actorFilter, setActorFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');

  const validReportScope =
    reportScope === 'all' || projects.some((p) => p.id === reportScope) ? reportScope : 'all';

  const summary = useMemo(
    () =>
      buildExecutiveSummary({
        projects,
        members,
        tasks,
        selectedProjectId: validReportScope,
      }),
    [projects, members, tasks, validReportScope]
  );

  const memberMap = useMemo(() => {
    const map = new Map();
    members.forEach((m) => map.set(m.id, m));
    return map;
  }, [members]);

  const projectMap = useMemo(() => {
    const map = new Map();
    projects.forEach((p) => map.set(p.id, p));
    return map;
  }, [projects]);

  const taskIdSet = useMemo(() => new Set(tasks.map((t) => t.id)), [tasks]);

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((act) => {
      if (projectFilter !== 'all' && act.projectId !== projectFilter) return false;
      if (actorFilter !== 'all' && act.actorId !== actorFilter) return false;
      if (typeFilter !== 'all' && act.type !== typeFilter) return false;
      if (q && !act.message.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activities, projectFilter, actorFilter, typeFilter, searchQuery]);

  const hasActiveFilter =
    searchQuery.trim() !== '' ||
    projectFilter !== 'all' ||
    actorFilter !== 'all' ||
    typeFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setProjectFilter('all');
    setActorFilter('all');
    setTypeFilter('all');
  };

  const handleCopySummary = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.writeText) {
        await navigator.clipboard.writeText(summary.plainText);
      } else {
        throw new Error('Clipboard API tidak tersedia');
      }
    } catch {
      const textarea = document.createElement('textarea');
      textarea.value = summary.plainText;
      textarea.setAttribute('readonly', '');
      textarea.style.position = 'fixed';
      textarea.style.opacity = '0';
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand('copy');
      document.body.removeChild(textarea);
    }

    setCopied(true);
    markReportTested();
    notify('Ringkasan eksekutif disalin ke clipboard.', 'success');
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handlePrintReport = () => {
    markReportTested();
    window.print();
  };

  const handleExportJSON = () => {
    const jsonString = exportWorkspaceJSON();
    const blob = new Blob([jsonString], { type: 'application/json;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `selaras-backup-${offsetDate(0)}.json`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    URL.revokeObjectURL(url);
    notify('File backup JSON berhasil diunduh.', 'success');
  };

  const handleImportFile = (e) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setImportError('');
    const reader = new FileReader();
    reader.onload = () => {
      const rawText = typeof reader.result === 'string' ? reader.result : '';
      const res = importWorkspaceJSON(rawText);
      if (!res.ok) {
        setImportError(res.error || 'File JSON tidak valid.');
      } else {
        setImportError('');
      }
    };
    reader.onerror = () => {
      setImportError('Gagal membaca file dari perangkat Anda. Coba pilih ulang file JSON.');
    };
    reader.readAsText(file);
  };

  return (
    <div className="space-y-6">
      {/* Header khusus tampilan cetak / PDF */}
      <div className="hidden border-b border-neutral-300 pb-4 print:block">
        <p className="text-xs font-bold uppercase tracking-wider text-[#1F1F1F]">
          SELARAS — Kerja Tim Satu Ritme
        </p>
        <h2 className="mt-1 text-xl font-bold text-[#1F1F1F]">
          Laporan Eksekutif & Jejak Aktivitas Tim
        </h2>
        <p className="mt-0.5 text-xs text-neutral-600">
          Dicetak langsung dari aplikasi SELARAS · Cakupan: {summary.scopeLabel}
        </p>
      </div>

      {/* Bagian 1: Ringkasan Progres Tim */}
      <Card className="p-5 sm:p-6 print:border-neutral-300 print:shadow-none">
        <div className="flex flex-col gap-4 xl:flex-row xl:items-center xl:justify-between">
          <div className="min-w-0 flex-1">
            <h2 className="text-lg font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              Ringkasan Progres Tim
            </h2>
            <p className="mt-1 text-sm text-neutral-600 dark:text-neutral-400">
              Rekap otomatis dari data proyek, kendala, dan beban kerja — siap disalin atau dicetak PDF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 sm:flex-nowrap xl:shrink-0 print:hidden">
            <label htmlFor="report-scope" className="sr-only">
              Pilih cakupan proyek laporan
            </label>
            <select
              id="report-scope"
              value={validReportScope}
              onChange={(e) => setReportScope(e.target.value)}
              className="min-h-11 w-full truncate rounded-xl border border-neutral-200 bg-white px-3 py-2 text-sm font-medium text-[#1F1F1F] sm:w-[195px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Proyek ({projects.length})</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <Button
              variant="secondary"
              onClick={handleCopySummary}
              className="flex-1 whitespace-nowrap sm:flex-none"
            >
              {copied ? (
                <>
                  <Check className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                  <span>Tersalin!</span>
                </>
              ) : (
                <>
                  <Copy className="h-4 w-4" aria-hidden="true" />
                  <span>Salin Ringkasan</span>
                </>
              )}
            </Button>

            <Button
              onClick={handlePrintReport}
              className="flex-1 whitespace-nowrap sm:flex-none"
            >
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak / Simpan PDF</span>
            </Button>
          </div>
        </div>

        {/* 4 Mini Statistik Ringkasan (Grid Datar Berpemisah Garis Tipis) */}
        <div className="mt-5 grid grid-cols-2 border-y border-neutral-200/90 dark:border-neutral-800 lg:grid-cols-4 lg:divide-x lg:divide-neutral-200/90 dark:lg:divide-neutral-800">
          <div className="border-r border-b border-neutral-200/90 py-3.5 pr-3 dark:border-neutral-800 lg:border-r-0 lg:border-b-0 lg:pr-4">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Tugas Selesai</p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {summary.stats.percent}%
              </span>
              <span className="text-xs font-semibold tabular-nums text-neutral-500 dark:text-neutral-400">
                ({summary.stats.done}/{summary.stats.total})
              </span>
            </div>
            <div className="mt-2">
              <ProgressBar percent={summary.stats.percent} tone="neutral" label="Persentase selesai" />
            </div>
          </div>

          <div className="border-b border-neutral-200/90 py-3.5 pl-3 dark:border-neutral-800 lg:border-b-0 lg:px-4">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Menunggu Review</p>
            <p className="mt-1 text-xl font-bold tabular-nums text-[#B45309] dark:text-amber-300">
              {summary.stats.inReview}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              Perlu keputusan Team Lead
            </p>
          </div>

          <div className="border-r border-neutral-200/90 py-3.5 pr-3 dark:border-neutral-800 lg:border-r-0 lg:px-4">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">
              Blocker & Terlambat
            </p>
            <p
              className={`mt-1 text-xl font-bold tabular-nums ${
                summary.stats.blockedCount + summary.stats.overdueCount > 0
                  ? 'text-[#BE123C] dark:text-rose-400'
                  : 'text-[#15803D] dark:text-emerald-400'
              }`}
            >
              {summary.stats.blockedCount} / {summary.stats.overdueCount}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              Blocker / lewat tenggat
            </p>
          </div>

          <div className="py-3.5 pl-3 lg:pl-4">
            <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Anggota Overload</p>
            <p
              className={`mt-1 text-xl font-bold tabular-nums ${
                summary.stats.overloadedCount > 0
                  ? 'text-[#BE123C] dark:text-rose-400'
                  : 'text-[#15803D] dark:text-emerald-400'
              }`}
            >
              {summary.stats.overloadedCount}
            </p>
            <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
              {summary.stats.overloadedCount > 0 ? 'Disarankan Smart Rebalance' : 'Seluruh tim seimbang'}
            </p>
          </div>
        </div>

        {/* Pratinjau Narasi Siap Salin / Cetak */}
        <div className="mt-4 rounded-xl border border-neutral-200/90 bg-[#F6F7ED] p-4 dark:border-neutral-800 dark:bg-[#22221E] print:border-neutral-300 print:bg-white">
          <div className="whitespace-pre-line text-sm leading-relaxed text-[#1F1F1F] dark:text-[#F4F4F0]">
            {summary.plainText}
          </div>
        </div>
      </Card>

      {/* Bagian 2: Backup & Restore JSON (Portabilitas Data) */}
      <Card className="p-5 print:hidden">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              Cadangkan &amp; Pulihkan Data (JSON)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
              Ekspor seluruh data workspace ke file JSON atau pulihkan kembali kapan saja.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <Button variant="secondary" onClick={handleExportJSON}>
              <Download className="h-4 w-4" aria-hidden="true" />
              <span>Ekspor Backup JSON</span>
            </Button>

            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              onChange={handleImportFile}
              className="sr-only"
              aria-label="Pilih file backup JSON untuk dipulihkan"
            />
            <Button variant="secondary" onClick={() => fileInputRef.current?.click()}>
              <Upload className="h-4 w-4" aria-hidden="true" />
              <span>Pulihkan JSON</span>
            </Button>
          </div>
        </div>

        {importError && (
          <div
            role="alert"
            className="mt-4 flex items-start justify-between gap-3 rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs text-rose-800 dark:border-rose-900/70 dark:bg-rose-950/60 dark:text-rose-200"
          >
            <div className="flex items-start gap-2">
              <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0 text-rose-600 dark:text-rose-400" aria-hidden="true" />
              <p className="font-semibold">{importError}</p>
            </div>
            <button
              type="button"
              onClick={() => setImportError('')}
              className="shrink-0 font-bold underline hover:no-underline cursor-pointer"
            >
              Tutup
            </button>
          </div>
        )}
      </Card>

      {/* Bagian 3: Linimasa Aktivitas Kronologis Terfilter */}
      <Card className="p-5 sm:p-6 print:border-neutral-300 print:shadow-none">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-[#1F1F1F] dark:text-[#F6F7ED]" aria-hidden="true" />
            <h2 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              Linimasa Aktivitas Tim
            </h2>
            <span className="rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
              {filteredActivities.length}
            </span>
          </div>

          {hasActiveFilter && (
            <Button variant="ghost" size="sm" onClick={resetFilters} className="self-start print:hidden">
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Reset Filter</span>
            </Button>
          )}
        </div>

        {/* Baris Filter Aktivitas */}
        <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-2 lg:grid-cols-4 print:hidden">
          <div className="relative">
            <label htmlFor="activity-search" className="sr-only">
              Cari aktivitas
            </label>
            <Search
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
              aria-hidden="true"
            />
            <input
              id="activity-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari aktivitas atau nama tugas..."
              className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 pr-3 pl-9 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            />
          </div>

          <div>
            <label htmlFor="activity-project-filter" className="sr-only">
              Filter berdasarkan proyek
            </label>
            <select
              id="activity-project-filter"
              value={projectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Proyek</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="activity-actor-filter" className="sr-only">
              Filter berdasarkan anggota
            </label>
            <select
              id="activity-actor-filter"
              value={actorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Anggota</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="activity-type-filter" className="sr-only">
              Filter berdasarkan jenis aktivitas
            </label>
            <div className="relative">
              <Filter
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <select
                id="activity-type-filter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 pr-3 pl-9 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              >
                <option value="all">Semua Jenis Kejadian</option>
                {Object.entries(ACTIVITY_TYPE_META).map(([key, meta]) => (
                  <option key={key} value={key}>
                    {meta.label}
                  </option>
                ))}
              </select>
            </div>
          </div>
        </div>

        {/* Daftar Aktivitas */}
        <div className="mt-5">
          {filteredActivities.length === 0 ? (
            <EmptyState
              title="Belum ada aktivitas yang cocok"
              description="Coba ubah atau reset filter di atas untuk melihat seluruh riwayat kerja tim."
              action={
                hasActiveFilter ? (
                  <Button variant="secondary" size="sm" onClick={resetFilters}>
                    <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Reset Filter</span>
                  </Button>
                ) : null
              }
            />
          ) : (
            <ol className="divide-y divide-neutral-200/80 dark:divide-neutral-800">
              {filteredActivities.map((act) => {
                const actor = memberMap.get(act.actorId);
                const project = act.projectId ? projectMap.get(act.projectId) : null;
                const meta = ACTIVITY_TYPE_META[act.type] || ACTIVITY_TYPE_META.status;
                const TypeIcon = meta.Icon;
                const canOpenTask = act.taskId && taskIdSet.has(act.taskId);

                return (
                  <li key={act.id} className="flex items-start gap-3 py-3.5 first:pt-1 last:pb-1">
                    <Avatar
                      name={actor?.name || 'Anggota'}
                      role={actor?.role || 'member'}
                      size="sm"
                    />
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${meta.cls}`}
                        >
                          <TypeIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>

                        {project && (
                          <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-[11px] font-medium text-neutral-600 dark:bg-[#242422] dark:text-neutral-300">
                            <FolderKanban className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{project.name}</span>
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 text-[11px] font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{formatDateTimeID(act.timestamp)}</span>
                        </span>
                      </div>

                      <p className="mt-1.5 text-sm leading-relaxed text-neutral-800 dark:text-neutral-200">
                        {act.message}
                      </p>

                      {canOpenTask && (
                        <button
                          type="button"
                          onClick={() => openTaskDetail(act.taskId)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer print:hidden"
                        >
                          <span>Buka detail tugas →</span>
                        </button>
                      )}
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </div>
      </Card>
    </div>
  );
}