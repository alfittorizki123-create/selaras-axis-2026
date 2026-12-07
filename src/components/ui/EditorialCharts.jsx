const TICK_COUNT = 36;

export function TickGauge({ percent = 0, label = 'Progres selesai', sublabel = '' }) {
  const safePercent = Math.min(100, Math.max(0, Math.round(Number(percent) || 0)));
  const activeCount = Math.round((safePercent / 100) * TICK_COUNT);

  const cx = 120;
  const cy = 114;
  const rInner = 76;
  const rOuter = 98;

  const ticks = Array.from({ length: TICK_COUNT }, (_, i) => {
    const angleDeg = 180 - (i / (TICK_COUNT - 1)) * 180;
    const rad = (angleDeg * Math.PI) / 180;
    const cos = Math.cos(rad);
    const sin = Math.sin(rad);

    return {
      index: i,
      x1: (cx + rInner * cos).toFixed(2),
      y1: (cy - rInner * sin).toFixed(2),
      x2: (cx + rOuter * cos).toFixed(2),
      y2: (cy - rOuter * sin).toFixed(2),
      active: i < activeCount,
    };
  });

  return (
    <div className="relative mx-auto flex h-[175px] w-full max-w-[230px] flex-col items-center justify-center">
      <svg
        viewBox="0 0 240 130"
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
            strokeWidth="2.6"
            strokeLinecap="round"
            style={{ transitionDelay: `${t.index * 8}ms` }}
            className={`transition-colors duration-300 ${
              t.active
                ? 'stroke-[#1F1F1F] dark:stroke-[#F6F7ED]'
                : 'stroke-[#D6D7CC] dark:stroke-[#383834]'
            }`}
          />
        ))}
      </svg>

      <div className="-mt-12 flex flex-col items-center text-center">
        <span className="text-3xl font-bold leading-none tracking-tight tabular-nums text-[#1F1F1F] dark:text-[#F6F7ED]">
          {safePercent}%
        </span>
        <span className="mt-1 text-xs font-medium text-neutral-500 dark:text-neutral-400">
          {label}
        </span>
        {sublabel && (
          <span className="mt-0.5 text-[11px] tabular-nums text-neutral-600 dark:text-neutral-400">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function ActiveTaskBarChart({ items = [], title = 'Tugas aktif per anggota' }) {
  const safeItems = Array.isArray(items) ? items : [];
  const maxCount = Math.max(3, ...safeItems.map((item) => Number(item.count) || 0));

  const padLeft = 24;
  const padRight = 14;
  const colWidth = 60;
  const barWidth = 22;
  const chartTop = 24;
  const chartHeight = 108;
  const baselineY = chartTop + chartHeight;
  const svgHeight = baselineY + 26;
  const svgWidth = padLeft + Math.max(safeItems.length, 1) * colWidth + padRight;

  return (
    <div className="w-full">
      <div className="w-full overflow-x-auto">
        <svg
          viewBox={`0 0 ${svgWidth} ${svgHeight}`}
          preserveAspectRatio="xMidYMid meet"
          style={{ minWidth: `${svgWidth}px` }}
          className="h-[175px] w-full overflow-visible"
          aria-hidden="true"
        >
          <line
            x1={padLeft}
            y1={baselineY}
            x2={svgWidth - padRight}
            y2={baselineY}
            strokeWidth="1"
            className="stroke-neutral-200 dark:stroke-neutral-800"
          />

          {safeItems.map((item, idx) => {
            const count = Math.max(0, Number(item.count) || 0);
            const barH = count === 0 ? 4 : Math.max(12, (count / maxCount) * chartHeight);
            const centerX = padLeft + idx * colWidth + colWidth / 2;
            const barX = centerX - barWidth / 2;
            const firstName = String(item.name || '').trim().split(/\s+/)[0] || '-';

            return (
              <g key={item.id || `${firstName}-${idx}`}>
                <title>{`${item.name}: ${count} tugas aktif`}</title>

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

                <text
                  x={centerX}
                  y={baselineY - barH - 6}
                  textAnchor="middle"
                  className="fill-[#1F1F1F] text-[11px] font-semibold tabular-nums dark:fill-[#F6F7ED]"
                >
                  {count}
                </text>

                <text
                  x={centerX}
                  y={baselineY + 16}
                  textAnchor="middle"
                  className="fill-neutral-600 text-[11px] font-medium dark:fill-neutral-400"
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
          return (
            <li key={item.id || `sr-${idx}`}>
              {item.name}: {count} tugas aktif
            </li>
          );
        })}
      </ul>
    </div>
  );
}
