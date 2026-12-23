import { useEffect, useMemo, useRef, useState } from 'react';
import {
  Activity,
  Check,
  Clock,
  Copy,
  Download,
  FileJson,
  FileText,
  RotateCcw,
  Search,
  Upload,
} from 'lucide-react';
import { useWorkspace } from '../store/WorkspaceContext.jsx';
import { formatDateID, formatDateTimeID, isDueSoon, isOverdue, offsetDate } from '../utils/format.js';
import { buildTeamSummary, getProjectProgress } from '../utils/summary.js';
import { getUnmetDependencies } from '../utils/taskGuards.js';
import { parseAndValidateWorkspaceBackup } from '../utils/workspaceBackup.js';
import { ConfirmDialog } from '../components/ui/Modal.jsx';
import {
  Avatar,
  BlockedBadge,
  Button,
  Card,
  EmptyState,
  OverdueBadge,
  ProgressBar,
  ProjectDot,
  ProjectStatusBadge,
  SegmentedTabs,
  SelarasLogoMark,
  StatusBadge,
  WaitingPrerequisiteBadge,
} from '../components/ui/Primitives.jsx';

const MAX_BACKUP_FILE_BYTES = 2 * 1024 * 1024;

export function AktivitasLaporanPage({ initialTab = 'laporan', tabRequestKey = 0 }) {
  const {
    projects,
    members,
    tasks,
    activities,
    isLead,
    openTaskDetail,
    exportWorkspaceData,
    importWorkspaceData,
    notify,
  } = useWorkspace();

  const jsonInputRef = useRef(null);

  const [activeTab, setActiveTab] = useState(initialTab || 'laporan'); // 'laporan' | 'linimasa'
  const [reportScope, setReportScope] = useState('all');
  const [copied, setCopied] = useState(false);
  const [pendingImport, setPendingImport] = useState(null);

  const [searchQuery, setSearchQuery] = useState('');
  const [projectFilter, setProjectFilter] = useState('all');
  const [actorFilter, setActorFilter] = useState('all');

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
  }, [initialTab, tabRequestKey]);

  useEffect(() => {
    if (!isLead) {
      setPendingImport(null);
    }
  }, [isLead]);

  const validReportScope =
    reportScope === 'all' || projects.some((p) => p.id === reportScope) ? reportScope : 'all';

  const validProjectFilter =
    projectFilter === 'all' || projects.some((p) => p.id === projectFilter) ? projectFilter : 'all';

  const validActorFilter =
    actorFilter === 'all' || members.some((m) => m.id === actorFilter) ? actorFilter : 'all';

  const summary = useMemo(
    () =>
      buildTeamSummary({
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

  const localFileAttachmentCount = useMemo(
    () =>
      tasks.reduce(
        (sum, t) =>
          sum +
          (Array.isArray(t.attachments)
            ? t.attachments.filter((a) => a && a.kind === 'file').length
            : 0),
        0
      ),
    [tasks]
  );

  const scopedTasks = useMemo(
    () =>
      validReportScope === 'all'
        ? tasks
        : tasks.filter((t) => t.projectId === validReportScope),
    [tasks, validReportScope]
  );

  const filteredActivities = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return activities.filter((act) => {
      if (validProjectFilter !== 'all' && act.projectId !== validProjectFilter) return false;
      if (validActorFilter !== 'all' && act.actorId !== validActorFilter) return false;
      if (q && !act.message.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [activities, validProjectFilter, validActorFilter, searchQuery]);

  const hasActiveFilter =
    searchQuery.trim() !== '' || validProjectFilter !== 'all' || validActorFilter !== 'all';

  const resetFilters = () => {
    setSearchQuery('');
    setProjectFilter('all');
    setActorFilter('all');
  };

  const reportScopeLabel =
    validReportScope === 'all'
      ? `Semua Proyek (${projects.length})`
      : projectMap.get(validReportScope)?.name || 'Proyek Terpilih';

  const tabs = useMemo(
    () => [
      {
        id: 'laporan',
        tabId: 'aktivitas-tab-laporan',
        controlsId: 'aktivitas-panel-laporan',
        label: 'Laporan Progres',
        Icon: FileText,
      },
      {
        id: 'linimasa',
        tabId: 'aktivitas-tab-linimasa',
        controlsId: 'aktivitas-panel-linimasa',
        label: 'Linimasa Aktivitas',
        Icon: Activity,
        count: activities.length,
      },
    ],
    [activities.length]
  );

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
    notify('Ringkasan tim disalin ke clipboard.', 'success');
    window.setTimeout(() => setCopied(false), 2400);
  };

  const handleDownloadExcel = async () => {
    const { buildLaporanXlsxBytes } = await import('../utils/xlsxExport.js');
    const xlsxBytes = buildLaporanXlsxBytes({
      projects,
      members,
      tasks,
      selectedProjectId: validReportScope,
    });
    const scopeSlug =
      validReportScope === 'all'
        ? 'semua-proyek'
        : (projectMap.get(validReportScope)?.name || 'proyek')
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, '-')
            .replace(/^-|-$/g, '') || 'proyek';

    const blob = new Blob([xlsxBytes], {
      type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `selaras-laporan-${scopeSlug}-${offsetDate(0)}.xlsx`;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    notify('File Excel (.xlsx) bertabel rapi berhasil diunduh.', 'success');
  };

  return (
    <div className="space-y-5">
      {/* Executive Print Header (hanya tampil saat cetak / PDF) */}
      <header className="hidden print:flex flex-col gap-4 border-b border-neutral-300 pb-4 text-[#1F1F1F]">
        <div className="flex items-start justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <SelarasLogoMark className="h-7 w-7 shrink-0" />
            <div>
              <p className="font-mono text-xs font-semibold tracking-[0.2em] uppercase text-[#1F1F1F]">
                SELARAS
              </p>
              <p className="text-[11px] text-neutral-600">
                Laporan Eksekutif Ruang Kerja · {reportScopeLabel}
              </p>
            </div>
          </div>

          <div className="text-right">
            <p className="text-[10px] font-medium uppercase tracking-[0.12em] text-neutral-500">
              Tanggal Cetak
            </p>
            <p className="font-mono text-xs font-semibold tabular-nums text-[#1F1F1F]">
              {formatDateID(offsetDate(0))}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-3 gap-3">
          <div className="rounded-lg border border-neutral-300 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-neutral-500">
              Progres Selesai
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#1F1F1F]">
              {summary.stats.percent}%{' '}
              <span className="text-[11px] font-normal text-neutral-600">
                ({summary.stats.done}/{summary.stats.total})
              </span>
            </p>
          </div>
          <div className="rounded-lg border border-neutral-300 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-neutral-500">
              Tugas Aktif
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#1F1F1F]">
              {summary.stats.active}
            </p>
          </div>
          <div className="rounded-lg border border-neutral-300 px-3 py-2">
            <p className="text-[10px] font-medium uppercase tracking-wider text-neutral-500">
              Lewat Tenggat
            </p>
            <p className="mt-0.5 font-mono text-lg font-bold tabular-nums text-[#1F1F1F]">
              {summary.stats.overdueCount}
            </p>
          </div>
        </div>
      </header>

      {/* Header Halaman + Tab Switcher */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between print:hidden">
        <div>
          <p className="editorial-eyebrow text-neutral-600 dark:text-neutral-400">
            Rekap &amp; Jejak Kerja
          </p>
          <h1 className="mt-1 text-2xl font-semibold tracking-tight text-[#1F1F1F] sm:text-[26px] dark:text-[#F6F7ED]">
            Aktivitas &amp;{' '}
            <span className="font-editorial-serif text-[1.08em] font-normal">Laporan</span>
          </h1>
          <p className="mt-0.5 text-sm text-neutral-600 dark:text-neutral-400">
            Rekap progres otomatis siap bagikan serta catatan seluruh aktivitas tim.
          </p>
        </div>

        <SegmentedTabs
          tabs={tabs}
          activeId={activeTab}
          onChange={setActiveTab}
          ariaLabel="Pilih tampilan Aktivitas dan Laporan"
          className="max-w-full self-start overflow-x-auto sm:self-auto sm:overflow-visible"
        />
      </div>

      {/* Tab 1: Laporan Progres */}
      {activeTab === 'laporan' && (
        <div
          id="aktivitas-panel-laporan"
          role="tabpanel"
          aria-labelledby="aktivitas-tab-laporan"
        >
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-4">
            <div className="w-full max-w-2xl">
              <h2 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Ringkasan Progres Tim
              </h2>
              <p className="mt-1 text-xs text-neutral-600 dark:text-neutral-400">
                Pilih proyek lalu salin ringkasan ke grup rapat atau unduh laporan bertabel sebagai file Excel (.xlsx).
              </p>
            </div>

            <div className="flex flex-col gap-3 2xl:flex-row 2xl:items-center 2xl:justify-between">
              {/* Kelompok 1: Tindakan Laporan (Lead & Anggota) */}
              <div
                aria-label="Tindakan laporan progres"
                className="flex flex-wrap items-center gap-2 sm:flex-nowrap"
              >
                <label htmlFor="v2-report-scope" className="sr-only">
                  Pilih cakupan proyek laporan
                </label>
                <select
                  id="v2-report-scope"
                  value={validReportScope}
                  onChange={(e) => setReportScope(e.target.value)}
                  className="h-11 w-full min-w-0 truncate rounded-xl border border-neutral-200 bg-white px-3 text-sm font-medium text-[#1F1F1F] sm:w-auto sm:min-w-[180px] sm:max-w-[260px] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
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
                  className="flex-1 shrink-0 whitespace-nowrap sm:flex-none"
                >
                  {copied ? (
                    <>
                      <Check className="h-4 w-4 text-[#15803D] dark:text-emerald-400" aria-hidden="true" />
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
                  onClick={handleDownloadExcel}
                  className="flex-1 shrink-0 whitespace-nowrap sm:flex-none"
                >
                  <Download className="h-4 w-4" aria-hidden="true" />
                  <span>Unduh Excel (.xlsx)</span>
                </Button>
              </div>

              {/* Kelompok 2: Pengelolaan Data Workspace (Khusus Lead) */}
              {isLead && (
                <div
                  aria-label="Pengelolaan data ruang kerja khusus Lead"
                  className="flex flex-wrap items-center gap-2 rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/70 px-3 py-2 sm:w-fit sm:flex-nowrap dark:border-neutral-800 dark:bg-[#141413]"
                >
                  <span className="w-full shrink-0 whitespace-nowrap text-[11px] font-semibold uppercase tracking-wide text-neutral-600 sm:w-auto dark:text-neutral-400">
                    Data Workspace (Lead)
                  </span>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => {
                      const res = exportWorkspaceData();
                      if (!res?.ok) return;
                      const blob = new Blob([res.json], { type: 'application/json;charset=utf-8' });
                      const url = URL.createObjectURL(blob);
                      const link = document.createElement('a');
                      link.href = url;
                      link.download = `selaras-backup-${offsetDate(0)}.json`;
                      document.body.appendChild(link);
                      link.click();
                      link.remove();
                      setTimeout(() => URL.revokeObjectURL(url), 1000);
                      notify(
                        localFileAttachmentCount > 0
                          ? `Backup JSON diekspor. Catatan: ${localFileAttachmentCount} file lampiran lokal di browser tidak ikut tersimpan di file JSON.`
                          : 'Backup JSON workspace berhasil diekspor.',
                        'success'
                      );
                    }}
                    className="flex-1 shrink-0 whitespace-nowrap sm:flex-none"
                  >
                    <FileJson className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Ekspor JSON</span>
                  </Button>

                  <Button
                    size="sm"
                    variant="secondary"
                    onClick={() => jsonInputRef.current?.click()}
                    className="flex-1 shrink-0 whitespace-nowrap sm:flex-none"
                  >
                    <Upload className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Impor JSON</span>
                  </Button>
                  <input
                    id="v2-backup-json-input"
                    name="workspaceBackupFile"
                    ref={jsonInputRef}
                    type="file"
                    accept=".json,application/json"
                    className="hidden"
                    aria-label="Pilih file backup JSON SELARAS"
                    onChange={async (e) => {
                      const file = e.target.files?.[0];
                      e.target.value = '';
                      if (!file) return;
                      if (file.size > MAX_BACKUP_FILE_BYTES) {
                        notify('Ukuran file backup melebihi batas maksimal 2 MB.', 'warning');
                        return;
                      }
                      try {
                        const text = await file.text();
                        const parsed = parseAndValidateWorkspaceBackup(text);
                        if (!parsed.valid) {
                          notify(parsed.error || 'File backup tidak valid.', 'warning');
                          return;
                        }
                        setPendingImport({
                          fileName: file.name,
                          data: parsed.data,
                        });
                      } catch {
                        notify('Gagal membaca file backup JSON.', 'warning');
                      }
                    }}
                  />
                </div>
              )}
            </div>
          </div>

          <div className="mt-5 grid grid-cols-2 border-y border-neutral-200/90 dark:border-neutral-800 lg:grid-cols-4 lg:divide-x lg:divide-neutral-200/90 dark:lg:divide-neutral-800">
            <div className="border-r border-b border-neutral-200/90 py-3.5 pr-3 dark:border-neutral-800 lg:border-r-0 lg:border-b-0 lg:pr-4">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Tugas Selesai</p>
              <div className="mt-1 flex items-baseline gap-1.5">
                <span className="text-xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                  {summary.stats.percent}%
                </span>
                <span className="text-xs font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
                  ({summary.stats.done}/{summary.stats.total})
                </span>
              </div>
              <div className="mt-2">
                <ProgressBar percent={summary.stats.percent} label="Persentase selesai" />
              </div>
            </div>

            <div className="border-b border-neutral-200/90 py-3.5 pl-3 dark:border-neutral-800 lg:border-b-0 lg:px-4">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Tugas Aktif</p>
              <p className="mt-1 text-xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                {summary.stats.active}
              </p>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">Sedang berjalan</p>
            </div>

            <div className="border-r border-neutral-200/90 py-3.5 pr-3 dark:border-neutral-800 lg:border-r-0 lg:px-4">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Lewat Tenggat</p>
              <p
                className={`mt-1 text-xl font-bold tabular-nums ${
                  summary.stats.overdueCount > 0
                    ? 'text-[#BE123C] dark:text-rose-400'
                    : 'text-[#15803D] dark:text-emerald-400'
                }`}
              >
                {summary.stats.overdueCount}
              </p>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {summary.stats.overdueCount > 0 ? 'Perlu perhatian' : 'Semua tepat waktu'}
              </p>
            </div>

            <div className="py-3.5 pl-3 lg:pl-4">
              <p className="text-xs font-medium text-neutral-500 dark:text-neutral-400">Cakupan Proyek</p>
              <div className="mt-1 flex items-center gap-2">
                <p className="text-xl font-bold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
                  {summary.stats.projectCount}
                </p>
                {validReportScope !== 'all' && (
                  <ProjectStatusBadge
                    isCompleted={getProjectProgress(validReportScope, tasks).isCompleted}
                  />
                )}
              </div>
              <p className="mt-1 text-[11px] text-neutral-500 dark:text-neutral-400">
                {validReportScope === 'all'
                  ? `${summary.stats.activeProjectCount} aktif · ${summary.stats.completedProjectCount} selesai`
                  : 'Status proyek terpilih'}
              </p>
            </div>
          </div>

          <div className="mt-4 rounded-xl border border-neutral-200/90 bg-[#F6F7ED] p-4 dark:border-neutral-800 dark:bg-[#22221E]">
            <div className="whitespace-pre-line [overflow-wrap:anywhere] text-sm leading-relaxed text-[#1F1F1F] dark:text-[#F4F4F0]">
              {summary.plainText}
            </div>
          </div>

          {/* Tabel Detail Tugas & Progres Sub-tugas */}
          <div className="mt-6">
            <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
              <div>
                <h3 className="text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                  Tabel Detail Tugas ({scopedTasks.length})
                </h3>
                <p className="text-xs text-neutral-600 dark:text-neutral-400">
                  Struktur kolom yang sama juga tersusun rapi saat Anda mengunduh file Excel (.xlsx).
                </p>
              </div>
            </div>

            {scopedTasks.length === 0 ? (
              <EmptyState
                title="Belum ada tugas pada cakupan ini"
                description="Pilih Semua Proyek atau tambahkan tugas baru di menu Semua Tugas."
              />
            ) : (
              <>
                <div className="hidden overflow-x-auto rounded-xl border border-neutral-200/90 md:block dark:border-neutral-800">
                  <table className="w-full text-left text-xs">
                    <thead className="border-b border-neutral-200 bg-[#F4F4F4] text-[11px] uppercase tracking-wide text-neutral-600 dark:border-neutral-800 dark:bg-[#141413] dark:text-neutral-400">
                      <tr>
                        <th className="w-10 px-3 py-2.5 text-center font-semibold">No</th>
                        <th className="px-3 py-2.5 font-semibold">Judul Tugas</th>
                        <th className="px-3 py-2.5 font-semibold">Proyek</th>
                        <th className="px-3 py-2.5 font-semibold">Penanggung Jawab</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Status</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Sub-tugas</th>
                        <th className="px-3 py-2.5 font-semibold">Tenggat</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Lampiran</th>
                        <th className="px-3 py-2.5 text-center font-semibold">Komentar</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-neutral-200/80 bg-white dark:divide-neutral-800 dark:bg-[#191918]">
                      {scopedTasks.map((task, idx) => {
                        const proj = projectMap.get(task.projectId);
                        const owner = memberMap.get(task.assigneeId);
                        const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
                        const subDone = subs.filter((s) => s.done).length;
                        const overdue = isOverdue(task.dueDate, task.status);
                        const soon = isDueSoon(task.dueDate, task.status, 3);
                        const attachmentCount = Array.isArray(task.attachments)
                          ? task.attachments.length
                          : 0;
                        const commentCount = Array.isArray(task.comments) ? task.comments.length : 0;

                        return (
                          <tr
                            key={task.id}
                            className="transition-colors hover:bg-[#F6F7ED]/70 dark:hover:bg-[#242422]"
                          >
                            <td className="px-3 py-2.5 text-center tabular-nums text-neutral-500 dark:text-neutral-400">
                              {idx + 1}
                            </td>
                            <td className="px-3 py-2.5">
                              <button
                                type="button"
                                onClick={() => openTaskDetail(task.id)}
                                className="text-left font-semibold text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                              >
                                {task.title}
                              </button>
                            </td>
                            <td className="px-3 py-2.5 text-neutral-600 dark:text-neutral-300">
                              <span className="inline-flex items-center gap-1.5">
                                {task.projectId && <ProjectDot projectId={task.projectId} />}
                                <span>{proj?.name || '-'}</span>
                              </span>
                            </td>
                            <td className="px-3 py-2.5">
                              <span className="font-medium text-[#1F1F1F] dark:text-[#F4F4F0]">
                                {owner?.name || '-'}
                              </span>
                            </td>
                            <td className="px-3 py-2.5 text-center">
                              <div className="inline-flex flex-wrap items-center justify-center gap-1">
                                <StatusBadge status={task.status} />
                                {task.status !== 'done' && task.blocked && (
                                  <BlockedBadge reason={task.blockerReason} />
                                )}
                                {task.status !== 'done' &&
                                  getUnmetDependencies(task, tasks).waiting && (
                                    <WaitingPrerequisiteBadge
                                      count={getUnmetDependencies(task, tasks).blockingTaskIds.length}
                                    />
                                  )}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-center tabular-nums text-neutral-600 dark:text-neutral-300">
                              {subs.length > 0 ? `${subDone}/${subs.length}` : '-'}
                            </td>
                            <td className="px-3 py-2.5 tabular-nums">
                              <div className="flex flex-wrap items-center gap-1.5">
                                <span
                                  className={
                                    overdue
                                      ? 'font-semibold text-[#BE123C] dark:text-rose-400'
                                      : soon
                                        ? 'font-medium text-amber-700 dark:text-amber-400'
                                        : 'text-neutral-600 dark:text-neutral-300'
                                  }
                                >
                                  {formatDateID(task.dueDate)}
                                </span>
                                {overdue && <OverdueBadge />}
                              </div>
                            </td>
                            <td className="px-3 py-2.5 text-center tabular-nums text-neutral-600 dark:text-neutral-300">
                              {attachmentCount}
                            </td>
                            <td className="px-3 py-2.5 text-center tabular-nums text-neutral-600 dark:text-neutral-300">
                              {commentCount}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>

                {/* Tampilan kartu ringkas untuk layar kecil */}
                <div className="space-y-2.5 md:hidden">
                  {scopedTasks.map((task, idx) => {
                    const proj = projectMap.get(task.projectId);
                    const owner = memberMap.get(task.assigneeId);
                    const subs = Array.isArray(task.subtasks) ? task.subtasks : [];
                    const subDone = subs.filter((s) => s.done).length;
                    const attachmentCount = Array.isArray(task.attachments)
                      ? task.attachments.length
                      : 0;
                    const overdue = isOverdue(task.dueDate, task.status);

                    return (
                      <div
                        key={task.id}
                        className="rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/50 p-3 text-xs dark:border-neutral-800 dark:bg-[#141413]"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <button
                            type="button"
                            onClick={() => openTaskDetail(task.id)}
                            className="text-left font-semibold text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                          >
                            {idx + 1}. {task.title}
                          </button>
                          <div className="flex flex-wrap items-center justify-end gap-1">
                            <StatusBadge status={task.status} />
                            {task.status !== 'done' && task.blocked && (
                              <BlockedBadge reason={task.blockerReason} />
                            )}
                          </div>
                        </div>
                        <p className="mt-1 flex items-center gap-1.5 text-[11px] text-neutral-500 dark:text-neutral-400">
                          {task.projectId && <ProjectDot projectId={task.projectId} />}
                          <span>
                            {proj?.name || '-'} · {owner?.name || '-'}
                          </span>
                        </p>
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 text-[11px] tabular-nums">
                          <span
                            className={
                              overdue
                                ? 'font-semibold text-[#BE123C] dark:text-rose-400'
                                : 'text-neutral-600 dark:text-neutral-300'
                            }
                          >
                            Tenggat: {formatDateID(task.dueDate)}
                          </span>
                          <span className="text-neutral-500 dark:text-neutral-400">
                            Sub-tugas: {subs.length > 0 ? `${subDone}/${subs.length}` : '-'} · Lampiran:{' '}
                            {attachmentCount}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </>
            )}
          </div>
        </Card>
        </div>
      )}

      {/* Tab 2: Linimasa Aktivitas */}
      {activeTab === 'linimasa' && (
        <div
          id="aktivitas-panel-linimasa"
          role="tabpanel"
          aria-labelledby="aktivitas-tab-linimasa"
        >
        <Card className="p-5 sm:p-6">
          <div className="flex flex-col gap-2 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex items-center gap-2">
              <Activity className="h-5 w-5 text-[#1F1F1F] dark:text-[#F6F7ED]" aria-hidden="true" />
              <h3 className="text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                Linimasa Aktivitas Tim
              </h3>
              <span className="rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-xs font-semibold tabular-nums text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                {filteredActivities.length}
              </span>
            </div>

            {hasActiveFilter && (
              <Button variant="ghost" size="sm" onClick={resetFilters} className="self-start">
                <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Reset Filter</span>
              </Button>
            )}
          </div>

          <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            <div className="relative">
              <label htmlFor="v2-act-search" className="sr-only">
                Cari aktivitas
              </label>
              <Search
                className="pointer-events-none absolute top-1/2 left-3 h-4 w-4 -translate-y-1/2 text-neutral-400"
                aria-hidden="true"
              />
              <input
                id="v2-act-search"
                type="search"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari aktivitas atau tugas..."
                className="min-h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 pr-3 pl-9 text-sm text-[#1F1F1F] placeholder:text-neutral-400 dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
              />
            </div>

            <select
              id="v2-activity-project-filter"
              name="activityProjectFilter"
              aria-label="Filter proyek aktivitas"
              value={validProjectFilter}
              onChange={(e) => setProjectFilter(e.target.value)}
              className="h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Proyek</option>
              {projects.map((p) => (
                <option key={p.id} value={p.id}>
                  {p.name}
                </option>
              ))}
            </select>

            <select
              id="v2-activity-actor-filter"
              name="activityActorFilter"
              aria-label="Filter anggota aktivitas"
              value={validActorFilter}
              onChange={(e) => setActorFilter(e.target.value)}
              className="h-10 w-full rounded-xl border border-neutral-200 bg-[#F4F4F4]/70 px-3 text-sm text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#141413] dark:text-[#F4F4F0]"
            >
              <option value="all">Semua Anggota</option>
              {members.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.name}
                </option>
              ))}
            </select>
          </div>

          <div className="mt-5">
            {filteredActivities.length === 0 ? (
              <EmptyState
                title="Belum ada aktivitas yang cocok"
                description="Coba ubah atau reset filter di atas."
                action={
                  hasActiveFilter ? (
                    <Button variant="secondary" size="sm" onClick={resetFilters}>
                      Reset Filter
                    </Button>
                  ) : null
                }
              />
            ) : (
              <ol className="relative space-y-5 before:absolute before:top-2 before:bottom-2 before:left-[5px] before:w-px before:bg-neutral-200 dark:before:bg-neutral-800">
                {filteredActivities.map((act, idx) => {
                  const actor = memberMap.get(act.actorId);
                  const project = act.projectId ? projectMap.get(act.projectId) : null;
                  const canOpenTask = act.taskId && taskIdSet.has(act.taskId);
                  const isLatest = idx === 0;

                  return (
                    <li key={act.id} className="relative pl-6">
                      <span
                        aria-hidden="true"
                        className={
                          isLatest
                            ? 'absolute top-2 left-0 h-[11px] w-[11px] rounded-full bg-[#1F1F1F] ring-[3px] ring-[#1F1F1F]/15 dark:bg-[#F6F7ED] dark:ring-[#F6F7ED]/20'
                            : 'absolute top-2.5 left-[1px] h-[9px] w-[9px] rounded-full border border-neutral-400 bg-white dark:border-neutral-600 dark:bg-[#191918]'
                        }
                      />

                      <div className="flex items-start gap-3">
                        <Avatar name={actor?.name || 'Anggota'} size="sm" />
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            {project && (
                              <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full bg-[#F4F4F4] px-2.5 py-0.5 text-[11px] font-medium text-neutral-700 dark:bg-[#242422] dark:text-neutral-300">
                                <ProjectDot projectId={project.id} />
                                <span className="truncate">{project.name}</span>
                              </span>
                            )}
                            <span className="inline-flex items-center gap-1 font-mono text-[10.5px] font-medium tabular-nums text-neutral-500 dark:text-neutral-400">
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
                              className="mt-1.5 inline-flex items-center gap-1 text-xs font-medium text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                            >
                              <span>Buka detail tugas →</span>
                            </button>
                          )}
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ol>
            )}
          </div>
        </Card>
        </div>
      )}
      {(() => {
        const importedFileMetaCount = pendingImport?.data
          ? pendingImport.data.tasks.reduce(
              (sum, t) =>
                sum +
                (Array.isArray(t.attachments)
                  ? t.attachments.filter((a) => a && a.kind === 'file').length
                  : 0),
              0
            )
          : 0;
        return (
          <ConfirmDialog
            open={Boolean(pendingImport)}
            onClose={() => setPendingImport(null)}
            onConfirm={() => {
              if (pendingImport?.data) {
                importWorkspaceData(pendingImport.data);
              }
              setPendingImport(null);
            }}
            title="Konfirmasi Impor Backup JSON"
            message={
              pendingImport?.data
                ? `File "${pendingImport.fileName}" berisi ${pendingImport.data.projects.length} proyek, ${pendingImport.data.tasks.length} tugas, dan ${pendingImport.data.members.length} anggota. Melanjutkan impor akan menggantikan seluruh data workspace saat ini.`
                : ''
            }
            confirmLabel="Ya, Ganti Data Workspace"
            confirmVariant="danger"
          >
            {pendingImport?.data && (
              <div className="rounded-xl border border-amber-200/90 bg-amber-50/80 p-3 text-xs text-amber-900 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200">
                <p className="font-semibold">Perhatian Lampiran File Lokal (IndexedDB):</p>
                <ul className="mt-1 list-disc space-y-0.5 pl-4 text-[11px]">
                  <li>
                    {localFileAttachmentCount > 0
                      ? `${localFileAttachmentCount} file lampiran lokal di browser saat ini akan ikut terhapus setelah pemulihan berhasil.`
                      : 'Tidak ada file lampiran lokal aktif yang terhapus saat ini.'}
                  </li>
                  <li>
                    File JSON hanya menyimpan metadata &amp; tautan (bukan isi biner file unggahan).
                    {importedFileMetaCount > 0
                      ? ` Backup ini mencatat ${importedFileMetaCount} referensi file yang perlu diunggah ulang jika dibutuhkan.`
                      : ''}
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
