import { useMemo, useState } from 'react';
import { FolderGit2, Minus, Plus, RotateCcw } from 'lucide-react';
import { formatDateID } from '../../utils/format.js';
import { Avatar, Button, Card, ProgressBar } from '../../components/ui/Primitives.jsx';
import { buildProcessTree, clampZoom } from './treeLogic.js';

const COLOR_STYLES = {
  green: {
    label: 'Selesai',
    dot: 'bg-emerald-500',
    card: 'border-emerald-300/80 bg-emerald-50/60 hover:border-emerald-400 dark:border-emerald-800/70 dark:bg-emerald-950/25',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
  },
  red: {
    label: 'Lewat Tenggat / Terhambat',
    dot: 'bg-rose-500',
    card: 'border-rose-300/80 bg-rose-50/60 hover:border-rose-400 dark:border-rose-800/70 dark:bg-rose-950/25',
    badge: 'bg-rose-100 text-rose-800 dark:bg-rose-900/50 dark:text-rose-300',
  },
  yellow: {
    label: 'Tenggat ≤ 2 Hari',
    dot: 'bg-amber-500',
    card: 'border-amber-300/80 bg-amber-50/60 hover:border-amber-400 dark:border-amber-800/70 dark:bg-amber-950/25',
    badge: 'bg-amber-100 text-amber-800 dark:bg-amber-900/50 dark:text-amber-300',
  },
  blue: {
    label: 'Sedang Dikerjakan',
    dot: 'bg-sky-500',
    card: 'border-sky-300/80 bg-sky-50/60 hover:border-sky-400 dark:border-sky-800/70 dark:bg-sky-950/25',
    badge: 'bg-sky-100 text-sky-800 dark:bg-sky-900/50 dark:text-sky-300',
  },
  gray: {
    label: 'Belum Mulai',
    dot: 'bg-neutral-400',
    card: 'border-neutral-200/90 bg-white hover:border-neutral-300 dark:border-neutral-800 dark:bg-[#191918]',
    badge: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  },
};

const LEGEND_ORDER = ['green', 'red', 'yellow', 'blue', 'gray'];

export function ProcessTreeView({ context }) {
  const tasks = context?.tasks || [];
  const project = context?.project || null;
  const members = context?.members || [];
  const onSelectTask = context?.onSelectTask;

  const [zoom, setZoom] = useState(100);

  const memberMap = useMemo(
    () => new Map(members.map((m) => [m.id, m])),
    [members]
  );

  const tree = useMemo(
    () => buildProcessTree(tasks, project),
    [tasks, project]
  );

  const scale = zoom / 100;

  return (
    <Card className="overflow-hidden p-4 sm:p-5">
      {/* Toolbar Legend & Kontrol Zoom */}
      <div className="flex flex-col gap-3 border-b border-neutral-200/80 pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-neutral-800">
        <div className="flex flex-wrap items-center gap-2.5" aria-label="Legenda status proses">
          {LEGEND_ORDER.map((token) => {
            const style = COLOR_STYLES[token];
            return (
              <span
                key={token}
                className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200/80 bg-[#FBFBF9] px-2.5 py-1 text-[11px] font-medium text-neutral-700 dark:border-neutral-800 dark:bg-[#1E1E1C] dark:text-neutral-300"
              >
                <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden="true" />
                <span>{style.label}</span>
              </span>
            );
          })}
        </div>

        <div className="flex items-center gap-1.5 self-start lg:self-auto" role="group" aria-label="Kontrol zoom peta proses">
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setZoom((z) => clampZoom(z - 10))}
            disabled={zoom <= 50}
            aria-label="Perkecil kanvas"
          >
            <Minus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <span className="min-w-[3.25rem] text-center font-mono text-xs font-semibold tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
            {zoom}%
          </span>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setZoom((z) => clampZoom(z + 10))}
            disabled={zoom >= 150}
            aria-label="Perbesar kanvas"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom(100)}
            disabled={zoom === 100}
            aria-label="Reset zoom ke 100%"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      {/* Kanvas Pohon 4-Stage Horizontal */}
      <div className="mt-4 overflow-x-auto pb-2">
        <div
          className="origin-top-left transition-transform duration-150"
          style={{
            transform: `scale(${scale})`,
            width: `${100 / scale}%`,
          }}
        >
          {/* Root Node Proyek */}
          <div className="flex flex-col items-center">
            <div className="w-full max-w-md rounded-2xl border border-neutral-300/90 bg-[#F6F7ED] p-4 shadow-xs dark:border-neutral-700 dark:bg-[#22221E]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1F1F1F] text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]">
                    <FolderGit2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                      Root Proyek
                    </p>
                    <h3 className="truncate text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {tree.root.name}
                    </h3>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#1F1F1F] dark:bg-[#191918] dark:text-[#F6F7ED]">
                  {tree.root.progressPercent}%
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                <ProgressBar value={tree.root.progressPercent} />
                <p className="text-[11px] text-neutral-600 dark:text-neutral-400">
                  {tree.root.doneCount} dari {tree.root.totalTasks} tugas selesai
                </p>
              </div>
            </div>

            {/* Garis Konektor Vertikal + Horizontal ke 4 Stage */}
            <div className="h-5 w-px bg-neutral-300 dark:bg-neutral-700" aria-hidden="true" />
            <div className="hidden h-px w-[75%] bg-neutral-300 md:block dark:bg-neutral-700" aria-hidden="true" />
          </div>

          {/* 4 Lapisan Stage Horizontal */}
          <div className="grid min-w-[720px] grid-cols-4 gap-3 pt-0 md:pt-4">
            {tree.stages.map((stage) => (
              <div key={stage.id} className="relative flex flex-col">
                <div
                  className="mx-auto mb-2 hidden h-4 w-px -mt-4 bg-neutral-300 md:block dark:bg-neutral-700"
                  aria-hidden="true"
                />
                <div className="flex flex-1 flex-col rounded-xl border border-neutral-200/80 bg-[#FBFBF9] p-3 dark:border-neutral-800 dark:bg-[#161615]">
                  <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-neutral-200/70 pb-2 dark:border-neutral-800">
                    <span className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {stage.label}
                    </span>
                    <span className="rounded-full bg-neutral-200/80 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                      {stage.nodes.length}
                    </span>
                  </div>

                  <div className="space-y-2">
                    {stage.nodes.length === 0 ? (
                      <p className="rounded-lg border border-dashed border-neutral-200 px-2.5 py-4 text-center text-[11px] text-neutral-400 dark:border-neutral-800 dark:text-neutral-500">
                        Tidak ada tugas
                      </p>
                    ) : (
                      stage.nodes.map((node) => {
                        const style = COLOR_STYLES[node.colorToken] || COLOR_STYLES.gray;
                        const owner = memberMap.get(node.assigneeId);

                        return (
                          <button
                            key={node.id}
                            type="button"
                            onClick={() => onSelectTask?.(node.id)}
                            className={`w-full cursor-pointer rounded-xl border p-2.5 text-left transition ${style.card}`}
                          >
                            <div className="flex items-start justify-between gap-2">
                              <p className="line-clamp-2 text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                                {node.title}
                              </p>
                              <span
                                className={`mt-1 h-2 w-2 shrink-0 rounded-full ${style.dot}`}
                                title={style.label}
                              />
                            </div>

                            <div className="mt-2 flex items-center justify-between gap-2">
                              {owner ? (
                                <span className="inline-flex min-w-0 items-center gap-1.5">
                                  <Avatar name={owner.name} size="xs" />
                                  <span className="truncate text-[11px] text-neutral-600 dark:text-neutral-400">
                                    {owner.name.split(' ')[0]}
                                  </span>
                                </span>
                              ) : (
                                <span className="text-[11px] text-neutral-400">-</span>
                              )}

                              <span className={`shrink-0 rounded-md px-1.5 py-0.5 text-[10px] font-medium ${style.badge}`}>
                                {node.dueDate ? formatDateID(node.dueDate) : 'Tanpa tenggat'}
                              </span>
                            </div>

                            {node.subtasksTotal > 0 && (
                              <p className="mt-1.5 font-mono text-[10px] tabular-nums text-neutral-500 dark:text-neutral-400">
                                Sub-tugas: {node.subtasksDone}/{node.subtasksTotal}
                              </p>
                            )}
                          </button>
                        );
                      })
                    )}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </div>
      </div>
    </Card>
  );
}
