import { useMemo, useState } from 'react';
import { ArrowRight, FolderGit2, GitBranch, Minus, Plus, RotateCcw } from 'lucide-react';
import { formatDateID } from '../../utils/format.js';
import {
  Avatar,
  BlockedBadge,
  Button,
  Card,
  ProgressBar,
  StatusBadge,
  WaitingPrerequisiteBadge,
} from '../../components/ui/Primitives.jsx';
import {
  buildDependencyGraph,
  clampZoom,
  GRAPH_LAYOUT,
} from './treeLogic.js';

const COLOR_STYLES = {
  green: {
    label: 'Selesai',
    dot: 'bg-emerald-500',
    card: 'border-emerald-300/80 bg-emerald-50/60 hover:border-emerald-400 dark:border-emerald-800/70 dark:bg-emerald-950/25',
    badge: 'bg-emerald-100 text-emerald-800 dark:bg-emerald-900/50 dark:text-emerald-300',
  },
  red: {
    label: 'Terhambat / Lewat Tenggat',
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
    label: 'Belum Dimulai',
    dot: 'bg-neutral-400',
    card: 'border-neutral-200/90 bg-white hover:border-neutral-300 dark:border-neutral-800 dark:bg-[#191918]',
    badge: 'bg-neutral-100 text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300',
  },
};

const LEGEND_ORDER = ['green', 'red', 'yellow', 'blue', 'gray'];

function NodeCard({ node, owner, onSelectTask, fixedHeight = false }) {
  const style = COLOR_STYLES[node.colorToken] || COLOR_STYLES.gray;

  const relationText =
    node.depTitles.length > 0
      ? `Prasyarat: ${node.depTitles.slice(0, 2).join(', ')}${node.depTitles.length > 2 ? ` +${node.depTitles.length - 2}` : ''}`
      : node.childTitles.length > 0
        ? `Membuka: ${node.childTitles.slice(0, 2).join(', ')}${node.childTitles.length > 2 ? ` +${node.childTitles.length - 2}` : ''}`
        : 'Tanpa prasyarat';

  return (
    <button
      type="button"
      onClick={() => onSelectTask?.(node.id)}
      style={
        fixedHeight
          ? { width: GRAPH_LAYOUT.NODE_WIDTH, height: GRAPH_LAYOUT.NODE_HEIGHT }
          : undefined
      }
      className={`flex w-full cursor-pointer flex-col justify-between rounded-xl border p-3 text-left transition focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F1F1F] dark:focus-visible:ring-[#F6F7ED] ${style.card}`}
    >
      <div className="space-y-1.5">
        <div className="flex flex-wrap items-center gap-1">
          <StatusBadge status={node.status} />
          {node.blocked && <BlockedBadge reason={node.blockerReason} />}
          {node.unmetDepCount > 0 && node.status !== 'done' && (
            <WaitingPrerequisiteBadge count={node.unmetDepCount} />
          )}
        </div>

        <p className="line-clamp-2 [overflow-wrap:anywhere] text-xs font-semibold leading-snug text-[#1F1F1F] dark:text-[#F6F7ED]">
          {node.title}
        </p>

        <p className="truncate text-[10px] text-neutral-600 dark:text-neutral-400" title={relationText}>
          <ArrowRight className="mr-1 inline h-2.5 w-2.5 shrink-0" aria-hidden="true" />
          {relationText}
        </p>
      </div>

      <div className="mt-2 flex items-center justify-between gap-2 border-t border-neutral-200/60 pt-2 dark:border-neutral-800/70">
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
    </button>
  );
}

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

  const graph = useMemo(
    () => buildDependencyGraph(tasks, project),
    [tasks, project]
  );

  const scale = zoom / 100;
  const hasDependencies = graph.edges.length > 0;

  return (
    <Card className="p-3.5 sm:p-5">
      {/* Toolbar Legend & Kontrol Zoom */}
      <div className="flex flex-col gap-2.5 border-b border-neutral-200/80 pb-3 sm:gap-3 sm:pb-4 lg:flex-row lg:items-center lg:justify-between dark:border-neutral-800">
        <div
          className="flex items-center gap-1.5 overflow-x-auto pb-0.5 sm:flex-wrap sm:overflow-visible sm:pb-0"
          aria-label="Legenda status proses"
        >
          {LEGEND_ORDER.map((token) => {
            const style = COLOR_STYLES[token];
            return (
              <span
                key={token}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-neutral-200/80 bg-[#FBFBF9] px-2 py-0.5 text-[10.5px] font-medium whitespace-nowrap text-neutral-700 sm:px-2.5 sm:py-1 sm:text-[11px] dark:border-neutral-800 dark:bg-[#1E1E1C] dark:text-neutral-300"
              >
                <span className={`h-2 w-2 rounded-full ${style.dot}`} aria-hidden="true" />
                <span>{style.label}</span>
              </span>
            );
          })}
        </div>

        <div
          className="flex items-center gap-1.5 self-start lg:self-auto"
          role="group"
          aria-label="Kontrol zoom peta proses"
        >
          <Button
            size="sm"
            variant="secondary"
            onClick={() => setZoom((z) => clampZoom(z - 10))}
            disabled={zoom <= 50}
            aria-label="Perkecil kanvas"
            className="min-h-10 min-w-10 px-2.5 sm:min-h-9 sm:min-w-0"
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
            className="min-h-10 min-w-10 px-2.5 sm:min-h-9 sm:min-w-0"
          >
            <Plus className="h-3.5 w-3.5" aria-hidden="true" />
          </Button>
          <Button
            size="sm"
            variant="ghost"
            onClick={() => setZoom(100)}
            disabled={zoom === 100}
            aria-label="Reset zoom ke 100%"
            className="min-h-10 sm:min-h-9"
          >
            <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Reset</span>
          </Button>
        </div>
      </div>

      {/* Empty state */}
      {graph.root.totalTasks === 0 ? (
        <div className="mt-6 flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-200 px-6 py-12 text-center dark:border-neutral-800">
          <GitBranch className="h-7 w-7 text-neutral-400" aria-hidden="true" />
          <p className="mt-3 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
            Belum ada tugas pada cakupan ini
          </p>
          <p className="mt-1 max-w-md text-xs text-neutral-500 dark:text-neutral-400">
            Tambahkan tugas atau ubah filter proyek agar urutan ketergantungan proses tampil di sini.
          </p>
        </div>
      ) : (
        <div className="mt-4 space-y-5">
          {/* Root Node Proyek */}
          <div className="flex flex-col items-center">
            <div className="w-full max-w-md rounded-2xl border border-neutral-300/90 bg-[#F6F7ED] p-3 shadow-xs sm:p-4 dark:border-neutral-700 dark:bg-[#22221E]">
              <div className="flex items-center justify-between gap-3">
                <div className="flex min-w-0 items-center gap-2.5">
                  <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-[#1F1F1F] text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]">
                    <FolderGit2 className="h-4 w-4" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <p className="text-[11px] font-semibold uppercase tracking-wide text-neutral-600 dark:text-neutral-400">
                      Root Proyek
                    </p>
                    <h2 className="truncate text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                      {graph.root.name}
                    </h2>
                  </div>
                </div>
                <span className="shrink-0 rounded-full bg-white px-2.5 py-1 font-mono text-xs font-semibold tabular-nums text-[#1F1F1F] dark:bg-[#191918] dark:text-[#F6F7ED]">
                  {graph.root.progressPercent}%
                </span>
              </div>

              <div className="mt-3 space-y-1.5">
                <ProgressBar percent={graph.root.progressPercent} label="Progres proyek" />
                <div className="flex items-center justify-between text-[11px] text-neutral-600 dark:text-neutral-400">
                  <span>
                    {graph.root.doneCount} dari {graph.root.totalTasks} tugas selesai
                  </span>
                  <span className="font-mono tabular-nums">
                    {graph.root.relationCount} relasi prasyarat
                  </span>
                </div>
              </div>
            </div>

            {hasDependencies && (
              <p className="mt-2 text-center text-[11px] text-neutral-600 dark:text-neutral-400">
                Panah mengarah dari <strong>tugas prasyarat</strong> → <strong>tugas yang menunggu</strong>. Klik kartu untuk membuka detail.
              </p>
            )}
          </div>

          {hasDependencies ? (
            <>
              {/* Graf Dependensi Berarah (SVG Bezier + Zoom Presisi) */}
              <div
                className="max-h-[62dvh] overflow-auto overscroll-contain touch-pan-x touch-pan-y rounded-2xl border border-neutral-200/80 bg-[#FBFBF9] sm:max-h-none dark:border-neutral-800 dark:bg-[#141413]"
                aria-label="Kanvas graf ketergantungan tugas"
              >
                <div
                  style={{
                    width: Math.max(320, Math.round(graph.canvasWidth * scale)),
                    height: Math.max(200, Math.round(graph.canvasHeight * scale)),
                  }}
                  className="relative"
                >
                  <div
                    style={{
                      width: graph.canvasWidth,
                      height: graph.canvasHeight,
                      transform: `scale(${scale})`,
                      transformOrigin: 'top left',
                    }}
                    className="relative"
                  >
                    {/* Layer Konektor SVG */}
                    <svg
                      width={graph.canvasWidth}
                      height={graph.canvasHeight}
                      className="pointer-events-none absolute inset-0"
                      aria-hidden="true"
                    >
                      <defs>
                        <marker
                          id="selaras-arrow-done"
                          viewBox="0 0 10 10"
                          refX="9"
                          refY="5"
                          markerWidth="6"
                          markerHeight="6"
                          orient="auto-start-reverse"
                        >
                          <path d="M 0 1 L 10 5 L 0 9 z" fill="#10B981" />
                        </marker>
                        <marker
                          id="selaras-arrow-pending"
                          viewBox="0 0 10 10"
                          refX="9"
                          refY="5"
                          markerWidth="6"
                          markerHeight="6"
                          orient="auto-start-reverse"
                        >
                          <path d="M 0 1 L 10 5 L 0 9 z" fill="#737373" />
                        </marker>
                      </defs>

                      {graph.edges.map((edge) => {
                        const dx = Math.max(28, (edge.x2 - edge.x1) * 0.5);
                        const d = `M ${edge.x1} ${edge.y1} C ${edge.x1 + dx} ${edge.y1}, ${edge.x2 - dx} ${edge.y2}, ${edge.x2} ${edge.y2}`;
                        return (
                          <path
                            key={edge.id}
                            d={d}
                            fill="none"
                            stroke={edge.satisfied ? '#10B981' : '#737373'}
                            strokeWidth={edge.satisfied ? 2 : 1.75}
                            strokeDasharray={edge.satisfied ? undefined : '5 4'}
                            markerEnd={
                              edge.satisfied
                                ? 'url(#selaras-arrow-done)'
                                : 'url(#selaras-arrow-pending)'
                            }
                          />
                        );
                      })}
                    </svg>

                    {/* Layer Node Tugas */}
                    {graph.nodes.map((node) => (
                      <div
                        key={node.id}
                        style={{
                          position: 'absolute',
                          left: node.x,
                          top: node.y,
                          width: GRAPH_LAYOUT.NODE_WIDTH,
                          height: GRAPH_LAYOUT.NODE_HEIGHT,
                        }}
                      >
                        <NodeCard
                          node={node}
                          owner={memberMap.get(node.assigneeId)}
                          onSelectTask={onSelectTask}
                          fixedHeight
                        />
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              {/* Tugas Independen (tanpa relasi prasyarat) */}
              {graph.independentNodes.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex items-center justify-between">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
                      Tugas Independen ({graph.independentNodes.length})
                    </h4>
                    <span className="text-[11px] text-neutral-500 dark:text-neutral-400">
                      Dapat dikerjakan paralel tanpa prasyarat
                    </span>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
                    {graph.independentNodes.map((node) => (
                      <NodeCard
                        key={node.id}
                        node={node}
                        owner={memberMap.get(node.assigneeId)}
                        onSelectTask={onSelectTask}
                      />
                    ))}
                  </div>
                </div>
              )}
            </>
          ) : (
            /* Fallback 3 Status Resmi saat belum ada relasi prasyarat (dengan konektor pohon menyambung rapi) */
            <div className="overflow-auto pb-2">
              <div
                style={{
                  transform: `scale(${scale})`,
                  transformOrigin: 'top center',
                }}
                className="min-w-[680px]"
              >
                <div className="flex flex-col items-center">
                  <div className="h-4 w-px bg-neutral-300 dark:bg-neutral-700" aria-hidden="true" />
                  <div className="h-px w-[66.7%] bg-neutral-300 dark:bg-neutral-700" aria-hidden="true" />
                </div>

                <div className="grid grid-cols-3 gap-3">
                  {graph.statusColumns.map((col) => (
                    <div key={col.id} className="flex flex-col">
                      <div
                        className="mx-auto h-4 w-px bg-neutral-300 dark:bg-neutral-700"
                        aria-hidden="true"
                      />
                      <div className="flex flex-1 flex-col rounded-xl border border-neutral-200/80 bg-[#FBFBF9] p-3 dark:border-neutral-800 dark:bg-[#161615]">
                        <div className="mb-2.5 flex items-center justify-between gap-2 border-b border-neutral-200/70 pb-2 dark:border-neutral-800">
                          <span className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
                            {col.label}
                          </span>
                          <span className="rounded-full bg-neutral-200/80 px-2 py-0.5 font-mono text-[11px] font-semibold tabular-nums text-neutral-700 dark:bg-neutral-800 dark:text-neutral-300">
                            {col.nodes.length}
                          </span>
                        </div>

                        <div className="space-y-2">
                          {col.nodes.length === 0 ? (
                            <p className="rounded-lg border border-dashed border-neutral-200 px-2.5 py-4 text-center text-[11px] text-neutral-400 dark:border-neutral-800 dark:text-neutral-500">
                              Tidak ada tugas
                            </p>
                          ) : (
                            col.nodes.map((node) => (
                              <NodeCard
                                key={node.id}
                                node={node}
                                owner={memberMap.get(node.assigneeId)}
                                onSelectTask={onSelectTask}
                              />
                            ))
                          )}
                        </div>
                      </div>
                    </div>
                  ))}
                </div>

                <p className="mt-3 text-center text-[11px] text-neutral-500 dark:text-neutral-400">
                  Belum ada relasi prasyarat pada cakupan ini. Lead dapat menautkan prasyarat di panel detail tugas agar graf ketergantungan berarah tampil.
                </p>
              </div>
            </div>
          )}
        </div>
      )}
    </Card>
  );
}
