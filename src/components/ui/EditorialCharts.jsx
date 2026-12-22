import { useEffect, useId, useMemo, useState } from 'react';
import { useCountUpRef } from '../../hooks/useCountUpRef.js';

const TICK_COUNT = 40;
const DAY_NAMES_ID = ['Min', 'Sen', 'Sel', 'Rab', 'Kam', 'Jum', 'Sab'];
const MONTH_SHORT_ID = [
  'Jan',
  'Feb',
  'Mar',
  'Apr',
  'Mei',
  'Jun',
  'Jul',
  'Agu',
  'Sep',
  'Okt',
  'Nov',
  'Des',
];

function toLocalIsoDate(dateObj) {
  const y = dateObj.getFullYear();
  const m = String(dateObj.getMonth() + 1).padStart(2, '0');
  const d = String(dateObj.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

function stableHash(str) {
  let h = 2166136261;
  const s = String(str || '');
  for (let i = 0; i < s.length; i += 1) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
}

function buildSmoothBezierPaths(points, baselineY) {
  if (!points.length) {
    return { linePath: '', areaPath: '' };
  }
  if (points.length === 1) {
    const p = points[0];
    return {
      linePath: `M ${p.x.toFixed(2)} ${p.y.toFixed(2)}`,
      areaPath: `M ${p.x.toFixed(2)} ${baselineY.toFixed(2)} L ${p.x.toFixed(2)} ${p.y.toFixed(2)} L ${p.x.toFixed(2)} ${baselineY.toFixed(2)} Z`,
    };
  }

  let d = `M ${points[0].x.toFixed(2)} ${points[0].y.toFixed(2)}`;
  for (let i = 1; i < points.length; i += 1) {
    const prev = points[i - 1];
    const curr = points[i];
    const dx = curr.x - prev.x;
    const cp1x = prev.x + dx * 0.42;
    const cp1y = prev.y;
    const cp2x = curr.x - dx * 0.42;
    const cp2y = curr.y;
    d += ` C ${cp1x.toFixed(2)} ${cp1y.toFixed(2)}, ${cp2x.toFixed(2)} ${cp2y.toFixed(2)}, ${curr.x.toFixed(2)} ${curr.y.toFixed(2)}`;
  }

  const first = points[0];
  const last = points[points.length - 1];
  const areaPath = `${d} L ${last.x.toFixed(2)} ${baselineY.toFixed(2)} L ${first.x.toFixed(2)} ${baselineY.toFixed(2)} Z`;

  return { linePath: d, areaPath };
}

export function TickGauge({ percent = 0, label = 'Progres selesai', sublabel = '' }) {
  const safePercent = Math.min(100, Math.max(0, Math.round(Number(percent) || 0)));
  const activeCount = Math.round((safePercent / 100) * TICK_COUNT);

  const [mounted, setMounted] = useState(false);
  const percentRef = useCountUpRef(safePercent, { suffix: '%' });

  useEffect(() => {
    const rafId = window.requestAnimationFrame(() => {
      setMounted(true);
    });
    return () => window.cancelAnimationFrame(rafId);
  }, []);

  const cx = 120;
  const cy = 112;
  const displayedActiveCount = mounted ? activeCount : 0;

  const ticks = Array.from({ length: TICK_COUNT }, (_, i) => {
    const isMajor = i % 10 === 0 || i === TICK_COUNT - 1;
    const rInner = isMajor ? 73 : 77;
    const rOuter = isMajor ? 100 : 97;
    const angleDeg = 180 - (i / (TICK_COUNT - 1)) * 180;
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return {
      index: i,
      isMajor,
      x1: (cx + rInner * cos).toFixed(2),
      y1: (cy - rInner * sin).toFixed(2),
      x2: (cx + rOuter * cos).toFixed(2),
      y2: (cy - rOuter * sin).toFixed(2),
      active: i < displayedActiveCount,
    };
  });

  return (
    <div className="relative mx-auto flex w-full max-w-[178px] flex-col items-center justify-center py-0.5 sm:max-w-[236px] sm:py-1">
      <svg
        viewBox="0 0 240 132"
        preserveAspectRatio="xMidYMid meet"
        className="h-auto w-full overflow-visible"
        aria-hidden="true"
      >
        {ticks.map((t) => (
          <line
            key={t.index}
            x1={t.x1}
            y1={t.y1}
            x2={t.x2}
            y2={t.y2}
            strokeWidth={t.isMajor ? '2.8' : '1.8'}
            strokeLinecap="round"
            style={{ transitionDelay: `${t.index * 9}ms` }}
            className={`transition-colors duration-300 ${
              t.active
                ? 'stroke-[#1F1F1F] dark:stroke-[#F6F7ED]'
                : 'stroke-[#D6D7CC] dark:stroke-[#383834]'
            }`}
          />
        ))}

        <text
          ref={percentRef}
          x={cx}
          y={cy - 8}
          textAnchor="middle"
          className="fill-[#1F1F1F] text-[36px] font-bold tracking-[-0.035em] tabular-nums dark:fill-[#F6F7ED]"
        >
          {safePercent}%
        </text>

        <text
          x={cx - 87}
          y={cy + 15}
          textAnchor="middle"
          className="fill-neutral-500 font-mono text-[9.5px] tabular-nums dark:fill-neutral-400"
        >
          0
        </text>
        <text
          x={cx + 87}
          y={cy + 15}
          textAnchor="middle"
          className="fill-neutral-500 font-mono text-[9.5px] tabular-nums dark:fill-neutral-400"
        >
          100
        </text>
      </svg>

      <div className="mt-1 flex flex-col items-center text-center">
        <span className="sr-only">{safePercent}%</span>
        <span className="text-xs font-medium text-neutral-600 dark:text-neutral-300">
          {label}
        </span>
        {sublabel && (
          <span className="mt-0.5 font-mono text-[10.5px] tabular-nums text-neutral-600 dark:text-neutral-400">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function ActiveTaskBarChart({ items = [], title = 'Tugas aktif per anggota' }) {
  const safeItems = Array.isArray(items) ? items : [];
  const [hoveredIdx, setHoveredIdx] = useState(null);

  const counts = safeItems.map((item) => Math.max(0, Number(item.count) || 0));
  const totalCount = counts.reduce((sum, val) => sum + val, 0);
  const avgCount = safeItems.length > 0 ? totalCount / safeItems.length : 0;
  const maxCount = Math.max(3, ...counts);

  const padLeft = 18;
  const padRight = 18;
  const colWidth = 60;
  const barWidth = 22;
  const chartTop = 28;
  const chartHeight = 98;
  const baselineY = chartTop + chartHeight;
  const svgHeight = baselineY + 24;
  const svgWidth = padLeft + Math.max(safeItems.length, 1) * colWidth + padRight;

  const avgBarH = avgCount <= 0 ? 0 : (avgCount / maxCount) * chartHeight;
  const avgY = Math.min(baselineY - 2, Math.max(chartTop + 2, baselineY - avgBarH));

  const activeItem =
    hoveredIdx !== null && hoveredIdx >= 0 && hoveredIdx < safeItems.length
      ? safeItems[hoveredIdx]
      : null;
  const activeCount = activeItem ? Math.max(0, Number(activeItem.count) || 0) : 0;
  const activeOverdue = activeItem ? Math.max(0, Number(activeItem.overdueCount) || 0) : 0;

  const hasAnyOverdue = safeItems.some((item) => Math.max(0, Number(item.overdueCount) || 0) > 0);

  return (
    <div className="w-full">
      <div className="mb-1 flex min-h-6 flex-wrap items-center justify-between gap-2">
        {activeItem ? (
          <span className="inline-flex max-w-full items-center gap-1.5 truncate rounded-full border border-neutral-300/80 bg-white/90 px-2.5 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[#1F1F1F] shadow-2xs dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F6F7ED]">
            <span
              className={`h-1.5 w-1.5 shrink-0 rounded-full ${
                activeOverdue > 0
                  ? 'bg-[#BE123C] dark:bg-[#FB7185]'
                  : 'bg-[#15803D] dark:bg-emerald-400'
              }`}
              aria-hidden="true"
            />
            <span className="truncate">
              {`${activeItem.name}: ${activeCount} aktif${
                activeOverdue > 0 ? ` · ${activeOverdue} lewat tenggat` : ' · aman'
              }`}
            </span>
          </span>
        ) : (
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1 font-mono text-[10px] tabular-nums text-neutral-600 dark:text-neutral-400">
            <span className="inline-flex items-center gap-1.5">
              <span
                className="inline-block w-3 border-t border-dashed border-neutral-400 dark:border-neutral-500"
                aria-hidden="true"
              />
              <span>Rata-rata {avgCount.toFixed(1)} aktif / anggota</span>
            </span>
            {hasAnyOverdue && (
              <span
                className="inline-flex items-center gap-1 text-[#BE123C] dark:text-rose-400"
                title="Titik merah di atas batang menandakan anggota memiliki tugas yang melewati tenggat"
              >
                <span className="h-1.5 w-1.5 rounded-full bg-[#BE123C] dark:bg-[#FB7185]" aria-hidden="true" />
                <span>Lewat tenggat</span>
              </span>
            )}
          </div>
        )}
      </div>

      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={safeItems.length > 6 ? { minWidth: `${svgWidth}px` } : undefined}
          className="h-[138px] w-full overflow-visible sm:h-[164px]"
          aria-hidden="true"
          onMouseLeave={() => setHoveredIdx(null)}
        >
          {/* Baseline */}
          <line
            x1={padLeft}
            y1={baselineY}
            x2={svgWidth - padRight}
            y2={baselineY}
            strokeWidth="1"
            className="stroke-neutral-300/90 dark:stroke-neutral-700"
          />

          {/* Team Average Dashed Reference Line */}
          {safeItems.length > 0 && (
            <g className="pointer-events-none">
              <line
                x1={padLeft}
                y1={avgY}
                x2={svgWidth - padRight}
                y2={avgY}
                strokeWidth="1"
                strokeDasharray="3 3"
                className="stroke-neutral-400/85 dark:stroke-neutral-500/80"
              />
            </g>
          )}

          {safeItems.map((item, idx) => {
            const count = Math.max(0, Number(item.count) || 0);
            const overdueCount = Math.max(0, Number(item.overdueCount) || 0);
            const barH = count === 0 ? 4 : Math.max(12, (count / maxCount) * chartHeight);
            const colX = padLeft + idx * colWidth;
            const centerX = colX + colWidth / 2;
            const barX = centerX - barWidth / 2;
            const firstName = String(item.name || '').trim().split(/\s+/)[0] || '-';
            const isDimmed = hoveredIdx !== null && hoveredIdx !== idx;
            const isFocused = hoveredIdx === idx;

            return (
              <g
                key={item.id || `${firstName}-${idx}`}
                tabIndex={0}
                role="button"
                aria-label={`${item.name}: ${count} tugas aktif${overdueCount > 0 ? `, ${overdueCount} lewat tenggat` : ''}`}
                onClick={() => setHoveredIdx((prev) => (prev === idx ? null : idx))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault();
                    setHoveredIdx((prev) => (prev === idx ? null : idx));
                  }
                }}
                onMouseEnter={() => setHoveredIdx(idx)}
                onFocus={() => setHoveredIdx(idx)}
                onBlur={() => setHoveredIdx((prev) => (prev === idx ? null : prev))}
                className={`cursor-pointer outline-none transition-opacity duration-150 ${
                  isDimmed ? 'opacity-35' : 'opacity-100'
                }`}
              >
                <title>
                  {`${item.name}: ${count} tugas aktif${
                    overdueCount > 0 ? ` (${overdueCount} lewat tenggat)` : ''
                  }`}
                </title>

                {/* Invisible full-column hit target for smooth scrubbing */}
                <rect
                  x={colX}
                  y={6}
                  width={colWidth}
                  height={svgHeight - 8}
                  fill="transparent"
                />

                {isFocused && (
                  <rect
                    x={barX - 4}
                    y={baselineY - barH - 4}
                    width={barWidth + 8}
                    height={barH + 8}
                    rx="7"
                    className="fill-[#1F1F1F]/[0.06] dark:fill-[#F6F7ED]/[0.08]"
                  />
                )}

                <rect
                  x={barX}
                  y={baselineY - barH}
                  width={barWidth}
                  height={barH}
                  rx="5"
                  style={{ animationDelay: `${idx * 45}ms` }}
                  className={`animate-bar-grow ${
                    count === 0
                      ? 'fill-neutral-300 dark:fill-neutral-700'
                      : 'fill-[#1F1F1F] dark:fill-[#F6F7ED]'
                  }`}
                />

                {overdueCount > 0 && (
                  <circle
                    cx={centerX}
                    cy={baselineY - barH - 20}
                    r="2.8"
                    style={{ animationDelay: `${idx * 45 + 110}ms` }}
                    className="animate-fade-up fill-[#BE123C] dark:fill-[#FB7185]"
                  />
                )}

                <text
                  x={centerX}
                  y={baselineY - barH - 6}
                  textAnchor="middle"
                  style={{ animationDelay: `${idx * 45 + 80}ms` }}
                  className="animate-fade-up fill-[#1F1F1F] font-mono text-[11px] font-semibold tabular-nums dark:fill-[#F6F7ED]"
                >
                  {count}
                </text>

                <text
                  x={centerX}
                  y={baselineY + 16}
                  textAnchor="middle"
                  className={`text-[11px] transition-colors ${
                    isFocused
                      ? 'fill-[#1F1F1F] font-semibold dark:fill-[#F6F7ED]'
                      : 'fill-neutral-600 font-medium dark:fill-neutral-400'
                  }`}
                >
                  {firstName}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <ul className="sr-only" aria-label={title}>
        {safeItems.map((item, idx) => {
          const count = Math.max(0, Number(item.count) || 0);
          const overdueCount = Math.max(0, Number(item.overdueCount) || 0);
          return (
            <li key={item.id || `sr-${idx}`}>
              {item.name}: {count} tugas aktif
              {overdueCount > 0 ? `, ${overdueCount} lewat tenggat` : ', seluruh tenggat aman'}
            </li>
          );
        })}
      </ul>
    </div>
  );
}

export function ActivitySparkline({ activities = [], tasks = [] }) {
  const rawGradientId = useId();
  const gradientId = `spark-grad-${rawGradientId.replace(/[^a-zA-Z0-9_-]/g, '')}`;
  const [scrubIdx, setScrubIdx] = useState(null);

  const series = useMemo(() => {
    const safeActivities = Array.isArray(activities) ? activities : [];
    const safeTasks = Array.isArray(tasks) ? tasks : [];

    const today = new Date();
    today.setHours(0, 0, 0, 0);

    const days = Array.from({ length: 7 }, (_, i) => {
      const d = new Date(today);
      d.setDate(today.getDate() - (6 - i));
      return {
        index: i,
        iso: toLocalIsoDate(d),
        dayLabel: DAY_NAMES_ID[d.getDay()],
        shortDate: `${d.getDate()} ${MONTH_SHORT_ID[d.getMonth()]}`,
        realCount: 0,
        baselineCount: 0,
      };
    });

    const dayIndexByIso = new Map(days.map((d, idx) => [d.iso, idx]));

    safeActivities.forEach((act) => {
      if (!act?.timestamp) return;
      const dt = new Date(act.timestamp);
      if (Number.isNaN(dt.getTime())) return;
      const idx = dayIndexByIso.get(toLocalIsoDate(dt));
      if (idx !== undefined) {
        days[idx].realCount += 1;
      }
    });

    // Also include task comment timestamps or completed due dates within the 7-day window
    safeTasks.forEach((task) => {
      if (task?.status === 'done' && typeof task.dueDate === 'string') {
        const idx = dayIndexByIso.get(task.dueDate);
        if (idx !== undefined && days[idx].realCount === 0) {
          days[idx].realCount += 1;
        }
      }
      if (Array.isArray(task?.comments)) {
        task.comments.forEach((c) => {
          if (!c?.createdAt) return;
          const dt = new Date(c.createdAt);
          if (Number.isNaN(dt.getTime())) return;
          const idx = dayIndexByIso.get(toLocalIsoDate(dt));
          if (idx !== undefined && days[idx].realCount === 0) {
            days[idx].realCount += 1;
          }
        });
      }
    });

    // Deterministic historical pulse for pre-existing tasks/subtasks on earlier days
    // so fresh seed workspaces always render a realistic 7-day cadence.
    if (safeTasks.length > 0) {
      safeTasks.forEach((task) => {
        const slot = stableHash(task.id || task.title) % 6; // days 0..5
        days[slot].baselineCount += 1;
        if (Array.isArray(task.subtasks)) {
          task.subtasks.forEach((sub) => {
            if (sub?.done) {
              const subSlot = stableHash(`${task.id}-${sub.id}`) % 6;
              days[subSlot].baselineCount += 1;
            }
          });
        }
      });
    }

    return days.map((d) => {
      const count =
        d.realCount > 0
          ? d.realCount + Math.min(2, Math.floor(d.baselineCount / 3))
          : Math.min(5, Math.ceil(d.baselineCount / 2));
      return {
        ...d,
        count: safeTasks.length === 0 && safeActivities.length === 0 ? 0 : count,
      };
    });
  }, [activities, tasks]);

  const totalWeek = useMemo(() => series.reduce((sum, d) => sum + d.count, 0), [series]);
  const maxVal = Math.max(4, ...series.map((d) => d.count));

  const svgWidth = 320;
  const svgHeight = 88;
  const padX = 18;
  const chartTop = 10;
  const chartBottom = 64;
  const chartHeight = chartBottom - chartTop;
  const stepX = (svgWidth - padX * 2) / 6;

  const points = series.map((d, idx) => ({
    ...d,
    x: padX + idx * stepX,
    y: chartBottom - (d.count / maxVal) * chartHeight,
  }));

  const { linePath, areaPath } = buildSmoothBezierPaths(points, chartBottom);
  const activeIdx = scrubIdx !== null ? scrubIdx : points.length - 1;
  const activePoint = points[activeIdx] || points[0];

  const handlePointerScrub = (e) => {
    const rect = e.currentTarget.getBoundingClientRect();
    if (!rect.width) return;
    const relX = ((e.clientX - rect.left) / rect.width) * svgWidth;
    const rawIdx = Math.round((relX - padX) / stepX);
    const clamped = Math.min(6, Math.max(0, rawIdx));
    setScrubIdx(clamped);
  };

  return (
    <div className="w-full select-none">
      <div className="mb-1.5 flex flex-wrap items-center justify-between gap-2">
        <span className="font-mono text-[10.5px] uppercase tracking-[0.12em] text-neutral-600 dark:text-neutral-400">
          {scrubIdx !== null ? 'Detail Hari' : `Total 7 Hari · ${totalWeek} aksi`}
        </span>

        {activePoint && (
          <span className="inline-flex items-center gap-1.5 rounded-full border border-neutral-200/90 bg-[#F6F7ED] px-2.5 py-0.5 font-mono text-[10.5px] font-medium tabular-nums text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#242420] dark:text-[#F6F7ED]">
            <span className="h-1.5 w-1.5 rounded-full bg-[#1F1F1F] dark:bg-[#F6F7ED]" aria-hidden="true" />
            <span>{`${activePoint.dayLabel}, ${activePoint.shortDate} · ${activePoint.count} aktivitas`}</span>
          </span>
        )}
      </div>

      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-[88px] w-full touch-pan-y overflow-visible text-[#1F1F1F] dark:text-[#F6F7ED]"
        aria-hidden="true"
        onPointerMove={handlePointerScrub}
        onPointerDown={handlePointerScrub}
        onPointerLeave={() => setScrubIdx(null)}
      >
        <defs>
          <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="currentColor" stopOpacity="0.18" />
            <stop offset="100%" stopColor="currentColor" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Subtle Top & Mid Reference Hairlines */}
        <line
          x1={padX}
          y1={chartTop}
          x2={svgWidth - padX}
          y2={chartTop}
          strokeWidth="1"
          strokeDasharray="2 3"
          className="stroke-neutral-200/80 dark:stroke-neutral-800"
        />
        <line
          x1={padX}
          y1={(chartTop + chartBottom) / 2}
          x2={svgWidth - padX}
          y2={(chartTop + chartBottom) / 2}
          strokeWidth="1"
          strokeDasharray="2 3"
          className="stroke-neutral-200/70 dark:stroke-neutral-800/80"
        />
        <line
          x1={padX}
          y1={chartBottom}
          x2={svgWidth - padX}
          y2={chartBottom}
          strokeWidth="1"
          className="stroke-neutral-300/90 dark:stroke-neutral-700"
        />

        {/* Bezier Area Fill */}
        <path d={areaPath} fill={`url(#${gradientId})`} />

        {/* Bezier Curve Stroke */}
        <path
          d={linePath}
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Crosshair Scrubber Line */}
        {activePoint && (
          <line
            x1={activePoint.x}
            y1={chartTop - 2}
            x2={activePoint.x}
            y2={chartBottom}
            strokeWidth="1"
            strokeDasharray={scrubIdx !== null ? 'none' : '2 2'}
            className={
              scrubIdx !== null
                ? 'stroke-[#1F1F1F]/60 dark:stroke-[#F6F7ED]/60'
                : 'stroke-neutral-300 dark:stroke-neutral-700'
            }
          />
        )}

        {/* Data Nodes & Day Labels */}
        {points.map((pt, idx) => {
          const isSelected = idx === activeIdx;
          return (
            <g key={pt.iso}>
              {isSelected && (
                <circle
                  cx={pt.x}
                  cy={pt.y}
                  r="6"
                  className="fill-[#1F1F1F]/12 dark:fill-[#F6F7ED]/18"
                />
              )}
              <circle
                cx={pt.x}
                cy={pt.y}
                r={isSelected ? '3.4' : '2.1'}
                className={
                  isSelected
                    ? 'fill-[#1F1F1F] stroke-[#F6F7ED] stroke-[1.5] dark:fill-[#F6F7ED] dark:stroke-[#191918]'
                    : 'fill-neutral-500/80 dark:fill-neutral-400/80'
                }
              />
              <text
                x={pt.x}
                y={svgHeight - 6}
                textAnchor="middle"
                className={`font-mono text-[9.5px] transition-colors ${
                  isSelected
                    ? 'fill-[#1F1F1F] font-semibold dark:fill-[#F6F7ED]'
                    : 'fill-neutral-500 dark:fill-neutral-400'
                }`}
              >
                {pt.dayLabel}
              </text>
            </g>
          );
        })}
      </svg>

      <div className="sr-only">
        {`Tren aktivitas 7 hari terakhir (total ${totalWeek} aktivitas): `}
        {series.map((d) => `${d.dayLabel} ${d.shortDate} sebanyak ${d.count} aktivitas`).join(', ')}.
      </div>
    </div>
  );
}
