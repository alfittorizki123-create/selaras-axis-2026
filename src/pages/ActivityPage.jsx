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
  Sparkles,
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
    cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
    Icon: UserCheck,
  },
  rebalance: {
    label: 'Smart Rebalance',
    cls: 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
    Icon: ArrowRightLeft,
  },
  review_submit: {
    label: 'Ajukan Review',
    cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
    Icon: Eye,
  },
  approve: {
    label: 'Disetujui',
    cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
    Icon: CheckCircle2,
  },
  revision: {
    label: 'Revisi',
    cls: 'bg-orange-50 text-orange-700 dark:bg-orange-950/60 dark:text-orange-300',
    Icon: RotateCcw,
  },
  blocker: {
    label: 'Blocker',
    cls: 'bg-rose-50 text-rose-700 dark:bg-rose-950/60 dark:text-rose-300',
    Icon: AlertTriangle,
  },
  status: {
    label: 'Progres & Komentar',
    cls: 'bg-slate-100 text-slate-700 dark:bg-slate-700/70 dark:text-slate-200',
    Icon: MessageSquare,
  },
  project: {
    label: 'Proyek',
    cls: 'bg-indigo-50 text-indigo-700 dark:bg-indigo-950/60 dark:text-indigo-300',
    Icon: FolderKanban,
  },
  member: {
    label: 'Anggota',
    cls: 'bg-teal-50 text-teal-800 dark:bg-teal-950/60 dark:text-teal-300',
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
      <div className="hidden border-b border-slate-300 pb-4 print:block">
        <p className="text-xs font-bold uppercase tracking-wider text-teal-800">
          SELARAS — Kerja Tim Satu Ritme
        </p>
        <h2 className="mt-1 text-xl font-bold text-slate-900">
          Laporan Eksekutif & Jejak Aktivitas Tim
        </h2>
        <p className="mt-0.5 text-xs text-slate-600">
          Dicetak langsung dari aplikasi SELARAS • Cakupan: {summary.scopeLabel}
        </p>
      </div>

      {/* Bagian 1: Ringkasan Eksekutif Naratif Otomatis */}
      <Card className="p-5 sm:p-6 print:border-slate-300 print:shadow-none">
        <div className="flex flex-col gap-4 lg:flex-row lg:items-start lg:justify-between">
          <div className="min-w-0">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-teal-50 px-2.5 py-1 text-xs font-bold text-teal-800 dark:bg-teal-950/70 dark:text-teal-300 print:hidden">
              <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
              Ringkasan Eksekutif Otomatis
            </span>
            <h2 className="mt-2 text-lg font-bold text-slate-900 dark:text-slate-100">
              Rekap Progres & Kesehatan Tim
            </h2>
            <p className="mt-1 text-sm text-slate-600 dark:text-slate-300">
              Narasi rekap disusun otomatis dari data proyek, kendala, dan beban kerja terbaru — siap
              disalin ke chat rapat atau dicetak ke PDF.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 print:hidden">
            <label htmlFor="report-scope" className="sr-only">
              Pilih cakupan proyek laporan
            </label>
            <select
              id="report-scope"
              value={validReportScope}
              onChange={(e) => setReportScope(e.target.value)}
              className="min-h-11 rounded-xl border border-slate-200 bg-white px-3 py-2 text-sm font-semibold text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
            >
              <option value="all">Semua Proyek ({projects.length})</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <Button variant="secondary" onClick={handleCopySummary}>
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

            <Button onClick={handlePrintReport}>
              <Printer className="h-4 w-4" aria-hidden="true" />
              <span>Cetak / Simpan PDF</span>
            </Button>
          </div>
        </div>

        {/* 4 Mini Statistik Ringkasan */}
        <div className="mt-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-900/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Tugas Selesai</p>
            <div className="mt-1 flex items-baseline gap-1.5">
              <span className="text-xl font-bold text-slate-900 dark:text-slate-100">
                {summary.stats.percent}%
              </span>
              <span className="text-xs font-semibold text-slate-500 dark:text-slate-400">
                ({summary.stats.done}/{summary.stats.total})
              </span>
            </div>
            <div className="mt-2">
              <ProgressBar percent={summary.stats.percent} tone="teal" label="Persentase selesai" />
            </div>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-900/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Menunggu Review</p>
            <p className="mt-1 text-xl font-bold text-amber-700 dark:text-amber-300">
              {summary.stats.inReview}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Perlu keputusan Team Lead
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-900/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">
              Blocker & Terlambat
            </p>
            <p
              className={`mt-1 text-xl font-bold ${
                summary.stats.blockedCount + summary.stats.overdueCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {summary.stats.blockedCount} / {summary.stats.overdueCount}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              Blocker / lewat tenggat
            </p>
          </div>

          <div className="rounded-xl border border-slate-200/90 bg-slate-50/80 p-3.5 dark:border-slate-700/80 dark:bg-slate-900/60">
            <p className="text-xs font-medium text-slate-500 dark:text-slate-400">Anggota Overload</p>
            <p
              className={`mt-1 text-xl font-bold ${
                summary.stats.overloadedCount > 0
                  ? 'text-rose-600 dark:text-rose-400'
                  : 'text-emerald-700 dark:text-emerald-400'
              }`}
            >
              {summary.stats.overloadedCount}
            </p>
            <p className="mt-1 text-[11px] text-slate-500 dark:text-slate-400">
              {summary.stats.overloadedCount > 0 ? 'Disarankan Smart Rebalance' : 'Seluruh tim seimbang'}
            </p>
          </div>
        </div>

        {/* Pratinjau Narasi Siap Salin / Cetak */}
        <div className="mt-4 rounded-xl border border-teal-200/80 bg-teal-50/40 p-4 dark:border-teal-900/70 dark:bg-slate-900/80 print:border-slate-300 print:bg-white">
          <div className="whitespace-pre-line text-sm leading-relaxed text-slate-800 dark:text-slate-200">
            {summary.plainText}
          </div>
        </div>
      </Card>

      {/* Bagian 2: Backup & Restore JSON (Portabilitas Data) */}
      <Card className="p-5 print:hidden">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="min-w-0">
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Backup & Pulihkan Data Workspace (JSON)
            </h2>
            <p className="mt-1 text-xs leading-relaxed text-slate-600 dark:text-slate-300">
              Simpan cadangan seluruh proyek, anggota, tugas, dan jejak aktivitas ke perangkat Anda
              atau pulihkan file cadangan SELARAS sebelumnya.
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
      <Card className="p-5 sm:p-6 print:border-slate-300 print:shadow-none">
        <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-2">
            <Activity className="h-5 w-5 text-teal-700 dark:text-teal-400" aria-hidden="true" />
            <h2 className="text-base font-bold text-slate-900 dark:text-slate-100">
              Linimasa Aktivitas Tim
            </h2>
            <span className="rounded-full bg-slate-100 px-2.5 py-0.5 text-xs font-bold text-slate-700 dark:bg-slate-700 dark:text-slate-200">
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
              className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            />
            <input
              id="activity-search"
              type="search"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Cari aktivitas atau nama tugas..."
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-900 placeholder:text-slate-400 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
              className="min-h-10 w-full rounded-xl border border-slate-200 bg-white px-3 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-slate-400"
                aria-hidden="true"
              />
              <select
                id="activity-type-filter"
                value={typeFilter}
                onChange={(e) => setTypeFilter(e.target.value)}
                className="min-h-10 w-full rounded-xl border border-slate-200 bg-white pr-3 pl-9 text-sm text-slate-800 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100"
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
            <ol className="divide-y divide-slate-200/80 dark:divide-slate-700/70">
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
                          className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
                        >
                          <TypeIcon className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{meta.label}</span>
                        </span>

                        {project && (
                          <span className="inline-flex max-w-full items-center gap-1 truncate rounded-full bg-slate-100 px-2.5 py-0.5 text-[11px] font-medium text-slate-600 dark:bg-slate-700/70 dark:text-slate-300">
                            <FolderKanban className="h-3 w-3 shrink-0" aria-hidden="true" />
                            <span className="truncate">{project.name}</span>
                          </span>
                        )}

                        <span className="inline-flex items-center gap-1 text-[11px] font-medium text-slate-500 dark:text-slate-400">
                          <Clock className="h-3 w-3 shrink-0" aria-hidden="true" />
                          <span>{formatDateTimeID(act.timestamp)}</span>
                        </span>
                      </div>

                      <p className="mt-1.5 text-sm leading-relaxed text-slate-800 dark:text-slate-200">
                        {act.message}
                      </p>

                      {canOpenTask && (
                        <button
                          type="button"
                          onClick={() => openTaskDetail(act.taskId)}
                          className="mt-1.5 inline-flex items-center gap-1 text-xs font-semibold text-teal-700 hover:text-teal-800 hover:underline dark:text-teal-400 dark:hover:text-teal-300 cursor-pointer print:hidden"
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