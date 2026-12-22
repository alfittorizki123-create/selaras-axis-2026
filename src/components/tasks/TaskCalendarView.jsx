import { useMemo, useState } from 'react';
import {
  AlertTriangle,
  CalendarDays,
  CheckCircle2,
  ChevronLeft,
  ChevronRight,
  ListChecks,
  Lock,
  Paperclip,
  Play,
  Plus,
  RotateCcw,
} from 'lucide-react';
import {
  formatDateID,
  formatMonthYearID,
  isOverdue,
  offsetDate,
} from '../../utils/format.js';
import { playSfx } from '../../utils/soundFx.js';
import { getTaskPrimaryAction, getUnmetDependencies } from '../../utils/taskGuards.js';
import { TASK_STATUS } from '../../utils/taskStatus.js';
import {
  Avatar,
  BlockedBadge,
  Button,
  Card,
  EmptyState,
  OverdueBadge,
  ProjectDot,
  StatusBadge,
  WaitingPrerequisiteBadge,
} from '../ui/Primitives.jsx';

const WEEKDAYS_ID = ['Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab', 'Min'];

function toIsoDate(year, monthIndex, day) {
  const d = new Date(year, monthIndex, day);
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const dt = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${dt}`;
}

function buildMonthGrid(year, monthIndex) {
  const firstDay = new Date(year, monthIndex, 1);
  // Senin = 0 .. Minggu = 6
  const startOffset = (firstDay.getDay() + 6) % 7;
  const daysInMonth = new Date(year, monthIndex + 1, 0).getDate();
  const totalCells = Math.ceil((startOffset + daysInMonth) / 7) * 7;

  return Array.from({ length: totalCells }, (_, idx) => {
    const dayNum = idx - startOffset + 1;
    const cellDate = new Date(year, monthIndex, dayNum);
    return {
      iso: toIsoDate(cellDate.getFullYear(), cellDate.getMonth(), cellDate.getDate()),
      day: cellDate.getDate(),
      year: cellDate.getFullYear(),
      month: cellDate.getMonth(),
      inCurrentMonth: cellDate.getMonth() === monthIndex,
    };
  });
}

export function TaskCalendarView({
  tasks,
  allTasks,
  projects,
  members,
  activeUser,
  isLead = true,
  canManageTask = () => true,
  onOpenTaskDetail,
  onToggleStatus,
  onCreateTaskForDate,
  selectedDate: controlledSelectedDate,
  onSelectDate,
}) {
  const todayIso = offsetDate(0);
  const [internalSelectedDate, setInternalSelectedDate] = useState(() => offsetDate(0));
  const selectedDate = controlledSelectedDate ?? internalSelectedDate;
  const setSelectedDate = (nextDate) => {
    if (onSelectDate) {
      onSelectDate(nextDate);
    } else {
      setInternalSelectedDate(nextDate);
    }
  };
  const [viewMonth, setViewMonth] = useState(() => {
    const now = new Date();
    return { year: now.getFullYear(), month: now.getMonth() };
  });

  const projectMap = useMemo(() => new Map(projects.map((p) => [p.id, p.name])), [projects]);
  const memberMap = useMemo(() => new Map(members.map((m) => [m.id, m])), [members]);

  const tasksByDate = useMemo(() => {
    const map = new Map();
    tasks.forEach((task) => {
      if (!task.dueDate) return;
      const bucket = map.get(task.dueDate);
      if (bucket) {
        bucket.push(task);
      } else {
        map.set(task.dueDate, [task]);
      }
    });
    return map;
  }, [tasks]);

  const gridCells = useMemo(
    () => buildMonthGrid(viewMonth.year, viewMonth.month),
    [viewMonth.year, viewMonth.month]
  );

  const monthTaskDates = useMemo(() => {
    const prefix = `${viewMonth.year}-${String(viewMonth.month + 1).padStart(2, '0')}-`;
    return Array.from(tasksByDate.entries())
      .filter(([iso]) => iso.startsWith(prefix))
      .sort(([a], [b]) => a.localeCompare(b));
  }, [tasksByDate, viewMonth.year, viewMonth.month]);

  const selectedTasks = tasksByDate.get(selectedDate) || [];

  const nextDeadlineInfo = useMemo(() => {
    if (selectedTasks.length > 0) return null;
    const sortedDates = Array.from(tasksByDate.keys()).sort((a, b) => a.localeCompare(b));
    if (sortedDates.length === 0) return null;
    const upcomingDate = sortedDates.find((iso) => iso > selectedDate) || null;
    const targetIso = upcomingDate || sortedDates[sortedDates.length - 1];
    const items = tasksByDate.get(targetIso) || [];
    if (items.length === 0) return null;
    return {
      iso: targetIso,
      isUpcoming: Boolean(upcomingDate),
      count: items.length,
      previewTitles: items.slice(0, 2).map((t) => t.title),
    };
  }, [selectedTasks.length, tasksByDate, selectedDate]);

  const jumpToIsoDate = (iso) => {
    if (!iso) return;
    const [y, m] = iso.split('-').map(Number);
    playSfx('tick');
    setSelectedDate(iso);
    if (Number.isFinite(y) && Number.isFinite(m)) {
      setViewMonth({ year: y, month: m - 1 });
    }
  };

  const shiftMonth = (delta) => {
    playSfx('tick');
    setViewMonth((prev) => {
      const next = new Date(prev.year, prev.month + delta, 1);
      return { year: next.getFullYear(), month: next.getMonth() };
    });
  };

  const jumpToToday = () => {
    playSfx('tick');
    const now = new Date();
    const freshToday = offsetDate(0);
    setViewMonth({ year: now.getFullYear(), month: now.getMonth() });
    setSelectedDate(freshToday);
  };

  const handleSelectCell = (cell) => {
    playSfx('tick');
    setSelectedDate(cell.iso);
    if (!cell.inCurrentMonth) {
      setViewMonth({ year: cell.year, month: cell.month });
    }
  };

  return (
    <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-12">
      {/* Kiri: Grid Kalender Bulanan */}
      <Card className="p-2.5 sm:p-5 lg:col-span-8">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-2 sm:mb-4">
          <div className="flex items-center gap-2">
            <CalendarDays
              className="h-4 w-4 text-[#1F1F1F] dark:text-[#F6F7ED]"
              aria-hidden="true"
            />
            <h2 className="text-sm font-semibold text-[#1F1F1F] sm:text-base dark:text-[#F6F7ED]">
              {formatMonthYearID(viewMonth.year, viewMonth.month)}
            </h2>
          </div>

          <div className="flex items-center gap-1.5">
            <Button size="sm" variant="secondary" onClick={jumpToToday} className="min-h-11 sm:min-h-9">
              Hari Ini
            </Button>
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              aria-label="Bulan sebelumnya"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 transition hover:bg-[#F4F4F4] sm:min-h-10 sm:min-w-10 dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-200 dark:hover:bg-[#242422] cursor-pointer"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            </button>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              aria-label="Bulan berikutnya"
              className="inline-flex min-h-11 min-w-11 items-center justify-center rounded-xl border border-neutral-200 bg-white text-neutral-700 transition hover:bg-[#F4F4F4] sm:min-h-10 sm:min-w-10 dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-200 dark:hover:bg-[#242422] cursor-pointer"
            >
              <ChevronRight className="h-4 w-4" aria-hidden="true" />
            </button>
          </div>
        </div>

        <div className="grid grid-cols-7 gap-0.5 text-center text-[10px] font-semibold uppercase tracking-wide text-neutral-600 sm:gap-1 sm:text-[11px] dark:text-neutral-400">
          {WEEKDAYS_ID.map((day) => (
            <div key={day} className="py-1.5">
              {day}
            </div>
          ))}
        </div>

        <div className="mt-1 grid grid-cols-7 gap-0.5 sm:gap-1.5">
          {gridCells.map((cell) => {
            const cellTasks = tasksByDate.get(cell.iso) || [];
            const isSelected = cell.iso === selectedDate;
            const isToday = cell.iso === todayIso;
            const hasOverdue = cellTasks.some((t) => isOverdue(t.dueDate, t.status));

            return (
              <button
                key={cell.iso}
                type="button"
                onClick={() => handleSelectCell(cell)}
                aria-label={`${formatDateID(cell.iso)}${
                  cellTasks.length > 0 ? `, ${cellTasks.length} tugas` : ''
                }`}
                aria-pressed={isSelected}
                className={`flex min-h-12 min-w-0 flex-col justify-between rounded-lg border p-1 text-left transition sm:min-h-24 sm:rounded-xl sm:p-2 cursor-pointer ${
                  isSelected
                    ? 'border-[#1F1F1F] bg-[#F6F7ED] ring-1 ring-[#1F1F1F] dark:border-[#F6F7ED] dark:bg-[#262620] dark:ring-[#F6F7ED]'
                    : cell.inCurrentMonth
                      ? 'border-neutral-200/80 bg-white hover:border-neutral-400 dark:border-neutral-800 dark:bg-[#191918] dark:hover:border-neutral-600'
                      : 'border-neutral-200/40 bg-[#F4F4F4]/50 text-neutral-600 hover:border-neutral-300 dark:border-neutral-800/50 dark:bg-[#141413]/60 dark:text-neutral-400'
                }`}
              >
                <div className="flex w-full items-center justify-between gap-0.5">
                  <span
                    className={`inline-flex h-5 min-w-5 items-center justify-center rounded-full px-0.5 font-mono text-[11px] font-semibold tabular-nums sm:h-6 sm:min-w-6 sm:px-1 sm:text-xs ${
                      isToday
                        ? 'bg-[#1F1F1F] text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                        : cell.inCurrentMonth
                          ? 'text-[#1F1F1F] dark:text-[#F4F4F0]'
                          : 'text-neutral-600 dark:text-neutral-400'
                    }`}
                  >
                    {cell.day}
                  </span>

                  {hasOverdue && (
                    <span
                      className="h-1.5 w-1.5 shrink-0 rounded-full bg-[#BE123C] sm:h-2 sm:w-2 dark:bg-rose-400"
                      title="Ada tugas lewat tenggat"
                    />
                  )}
                </div>

                {cellTasks.length > 0 && (
                  <>
                    {/* Tampilan mobile: titik ringkas */}
                    <div className="mt-1 flex flex-wrap gap-1 sm:hidden">
                      {cellTasks.slice(0, 3).map((t) => (
                        <span
                          key={t.id}
                          className={`h-1.5 w-1.5 rounded-full ${
                            isOverdue(t.dueDate, t.status)
                              ? 'bg-[#BE123C]'
                              : t.status === 'done'
                                ? 'bg-emerald-500'
                                : 'bg-[#1F1F1F] dark:bg-[#F6F7ED]'
                          }`}
                        />
                      ))}
                    </div>

                    {/* Tampilan tablet/desktop: pill judul singkat */}
                    <div className="mt-1 hidden w-full space-y-1 sm:block">
                      {cellTasks.slice(0, 2).map((t) => {
                        const overdue = isOverdue(t.dueDate, t.status);
                        const done = t.status === 'done';
                        return (
                          <div
                            key={t.id}
                            className={`flex min-w-0 items-center gap-1 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${
                              overdue
                                ? 'bg-[#FFF1F2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300'
                                : done
                                  ? 'bg-[#F0FDF4] text-[#15803D] line-through dark:bg-emerald-950/50 dark:text-emerald-300'
                                  : 'bg-[#F4F4F4] text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F4F4F0]'
                            }`}
                          >
                            <ProjectDot projectId={t.projectId} className="h-1.5 w-1.5" />
                            <span className="truncate">{t.title}</span>
                          </div>
                        );
                      })}
                      {cellTasks.length > 2 && (
                        <p className="px-1 font-mono text-[10px] font-medium tabular-nums text-neutral-600 dark:text-neutral-400">
                          +{cellTasks.length - 2} lainnya
                        </p>
                      )}
                    </div>
                  </>
                )}
              </button>
            );
          })}
        </div>

        {/* Legenda & Pintasan Tanggal yang Ada Tugas */}
        <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-neutral-200/80 pt-3 text-[11px] text-neutral-600 dark:border-neutral-800 dark:text-neutral-400">
          <div className="flex flex-wrap items-center gap-3">
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#BE123C]" />
              <span>Lewat tenggat</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-[#1F1F1F] dark:bg-[#F6F7ED]" />
              <span>Aktif</span>
            </span>
            <span className="inline-flex items-center gap-1.5">
              <span className="h-2 w-2 rounded-full bg-emerald-500" />
              <span>Selesai</span>
            </span>
          </div>

          {monthTaskDates.length > 0 && (
            <span className="font-mono tabular-nums">
              {monthTaskDates.length} tanggal memiliki tenggat di bulan ini
            </span>
          )}
        </div>
      </Card>

      {/* Kanan: Daftar Tugas pada Tanggal Terpilih */}
      <Card className="p-4 sm:p-5 lg:col-span-4">
        <div className="flex items-start justify-between gap-2 border-b border-neutral-200/80 pb-3 dark:border-neutral-800">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
              Agenda Tenggat
            </p>
            <h2 className="mt-0.5 text-base font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              {formatDateID(selectedDate)}
              {selectedDate === todayIso && (
                <span className="ml-2 rounded-full bg-[#F6F7ED] px-2 py-0.5 text-[10px] font-semibold text-[#1F1F1F] dark:bg-[#242422] dark:text-[#F6F7ED]">
                  Hari Ini
                </span>
              )}
            </h2>
          </div>

          {isLead && selectedTasks.length > 0 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onCreateTaskForDate(selectedDate)}
              disabled={projects.length === 0}
            >
              <Plus className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tambah</span>
            </Button>
          )}
        </div>

        <div className="mt-4">
          {selectedTasks.length === 0 ? (
            <div className="space-y-3">
              <EmptyState
                title="Tidak ada agenda pada tanggal ini"
                description={`Belum ada tugas yang jatuh tempo pada ${formatDateID(selectedDate)}.`}
                action={
                  isLead && projects.length > 0 ? (
                    <Button size="sm" onClick={() => onCreateTaskForDate(selectedDate)}>
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Jadwalkan Tugas</span>
                    </Button>
                  ) : null
                }
              />

              {nextDeadlineInfo && (
                <div className="rounded-xl border border-neutral-200/90 bg-[#F6F7ED]/90 p-3.5 dark:border-neutral-800 dark:bg-[#22221E]">
                  <p className="text-[10.5px] font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
                    {nextDeadlineInfo.isUpcoming
                      ? 'Tenggat Terdekat Berikutnya'
                      : 'Tenggat Terakhir pada Filter Ini'}
                  </p>
                  <p className="mt-1 text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                    {formatDateID(nextDeadlineInfo.iso)} ·{' '}
                    <span className="font-mono tabular-nums">{nextDeadlineInfo.count} tugas</span>
                  </p>
                  <p className="mt-0.5 line-clamp-2 [overflow-wrap:anywhere] text-[11px] text-neutral-600 dark:text-neutral-300">
                    {nextDeadlineInfo.previewTitles.join(' · ')}
                    {nextDeadlineInfo.count > 2 ? ` (+${nextDeadlineInfo.count - 2} lainnya)` : ''}
                  </p>
                  <button
                    type="button"
                    onClick={() => jumpToIsoDate(nextDeadlineInfo.iso)}
                    className="mt-2.5 inline-flex items-center gap-1 text-xs font-semibold text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                  >
                    <span>Lihat {formatDateID(nextDeadlineInfo.iso)}</span>
                    <ChevronRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              {selectedTasks.map((task) => {
                const owner = memberMap.get(task.assigneeId);
                const overdue = isOverdue(task.dueDate, task.status);
                const isDone = task.status === TASK_STATUS.DONE;
                const refTasks = allTasks || tasks;
                const unmetDeps = getUnmetDependencies(task, refTasks);
                const primaryAction = getTaskPrimaryAction(task, refTasks, canManageTask(task));

                return (
                  <div
                    key={task.id}
                    className="rounded-xl border border-neutral-200/80 bg-[#F4F4F4]/50 p-3 dark:border-neutral-800 dark:bg-[#141413]"
                  >
                    <div className="mb-1.5 flex flex-wrap items-center gap-1.5">
                      <StatusBadge status={task.status} />
                      {!isDone && task.blocked && <BlockedBadge reason={task.blockerReason} />}
                      {!isDone && unmetDeps.waiting && (
                        <WaitingPrerequisiteBadge count={unmetDeps.blockingTaskIds.length} />
                      )}
                      {overdue && <OverdueBadge />}
                    </div>

                    <button
                      type="button"
                      onClick={() => onOpenTaskDetail(task.id)}
                      className="block w-full [overflow-wrap:anywhere] text-left text-sm font-semibold leading-snug text-[#1F1F1F] hover:underline dark:text-[#F6F7ED] cursor-pointer"
                    >
                      {task.title}
                    </button>

                    <p className="mt-0.5 flex min-w-0 items-center gap-1.5 text-[11px] text-neutral-600 dark:text-neutral-400">
                      <ProjectDot projectId={task.projectId} className="h-1.5 w-1.5" />
                      <span className="min-w-0 truncate">{projectMap.get(task.projectId) || 'Proyek'}</span>
                      {Array.isArray(task.subtasks) && task.subtasks.length > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 font-mono tabular-nums">
                          · <ListChecks className="h-3 w-3" aria-hidden="true" />
                          {task.subtasks.filter((s) => s.done).length}/{task.subtasks.length}
                        </span>
                      )}
                      {Array.isArray(task.attachments) && task.attachments.length > 0 && (
                        <span className="inline-flex shrink-0 items-center gap-1 tabular-nums">
                          · <Paperclip className="h-3 w-3" aria-hidden="true" />
                          {task.attachments.length}
                        </span>
                      )}
                    </p>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-neutral-200/70 pt-2.5 dark:border-neutral-800">
                      <div className="flex min-w-0 items-center gap-2">
                        <Avatar
                          name={owner?.name}
                          highlight={owner?.id === activeUser?.id}
                          size="sm"
                        />
                        <span className="truncate text-xs font-medium text-neutral-700 dark:text-neutral-200">
                          {owner?.name || '-'}
                        </span>
                      </div>

                      {primaryAction.kind !== 'detail' ? (
                        <button
                          type="button"
                          title={primaryAction.reason || undefined}
                          onClick={() => {
                            if (primaryAction.targetStatus) {
                              const res = onToggleStatus(task.id, primaryAction.targetStatus);
                              if (res?.ok && !res?.pendingConfirmation) {
                                playSfx(
                                  primaryAction.targetStatus === TASK_STATUS.DONE
                                    ? 'complete'
                                    : 'tick'
                                );
                              }
                            } else {
                              onOpenTaskDetail(task.id, {
                                focusSection: primaryAction.focusSection,
                              });
                            }
                          }}
                          className={`inline-flex min-h-8 shrink-0 items-center gap-1 rounded-lg border px-2 text-[11px] font-medium transition cursor-pointer ${
                            primaryAction.kind === 'view_blocker' ||
                            primaryAction.kind === 'view_prerequisites'
                              ? 'border-amber-200 bg-amber-50/90 text-amber-900 hover:bg-amber-100/80 dark:border-amber-900/60 dark:bg-amber-950/40 dark:text-amber-200'
                              : primaryAction.kind === 'reopen_locked'
                                ? 'border-neutral-200 bg-neutral-100/90 text-neutral-600 hover:bg-neutral-200/70 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-300'
                                : 'border-neutral-200 bg-white text-[#1F1F1F] hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F6F7ED]'
                          }`}
                        >
                          {primaryAction.kind === 'reopen' ? (
                            <>
                              <RotateCcw className="h-3 w-3" aria-hidden="true" />
                              <span>{primaryAction.label}</span>
                            </>
                          ) : primaryAction.kind === 'start' ? (
                            <>
                              <Play className="h-3 w-3" aria-hidden="true" />
                              <span>{primaryAction.label}</span>
                            </>
                          ) : primaryAction.kind === 'complete' ? (
                            <>
                              <CheckCircle2 className="h-3 w-3" aria-hidden="true" />
                              <span>{primaryAction.label}</span>
                            </>
                          ) : primaryAction.kind === 'reopen_locked' ? (
                            <>
                              <Lock className="h-3 w-3" aria-hidden="true" />
                              <span>{primaryAction.label}</span>
                            </>
                          ) : (
                            <>
                              <AlertTriangle className="h-3 w-3" aria-hidden="true" />
                              <span>{primaryAction.label}</span>
                            </>
                          )}
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => onOpenTaskDetail(task.id)}
                          className="inline-flex min-h-8 shrink-0 items-center rounded-lg border border-neutral-200 bg-white px-2.5 text-[11px] font-medium text-neutral-600 transition hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-neutral-300 cursor-pointer"
                        >
                          Detail
                        </button>
                      )}
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </Card>
    </div>
  );
}
