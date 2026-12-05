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

  const ariaSummary = `${label}: ${safePercent}%${sublabel ? ` (${sublabel})` : ''}`;

  return (
    <div
      role="img"
      aria-label={ariaSummary}
      className="relative mx-auto flex h-[175px] w-full max-w-[230px] flex-col items-center justify-center"
    >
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
          <span className="mt-0.5 text-[11px] tabular-nums text-neutral-400 dark:text-neutral-500">
            {sublabel}
          </span>
        )}
      </div>
    </div>
  );
}

export function WorkloadBarChart({ items = [], title = 'Beban Tim' }) {
  const safeItems = Array.isArray(items) ? items : [];
  const maxRef = Math.max(8, ...safeItems.map((item) => Number(item.maxPoints) || 8));
  const scaleCeiling = maxRef * 1.25;

  const padLeft = 30;
  const padRight = 14;
  const colWidth = 60;
  const barWidth = 15;
  const barGap = 4;
  const chartTop = 22;
  const chartHeight = 112;
  const baselineY = chartTop + chartHeight;
  const svgHeight = baselineY + 26;
  const svgWidth = padLeft + Math.max(safeItems.length, 1) * colWidth + padRight;

  const capLineY = baselineY - (maxRef / scaleCeiling) * chartHeight;

  return (
    <div role="img" aria-label={title} className="w-full">
      <svg
        viewBox={`0 0 ${svgWidth} ${svgHeight}`}
        preserveAspectRatio="xMidYMid meet"
        className="h-[175px] w-full overflow-visible"
      >
        <defs>
          <pattern
            id="selaras-hatch"
            width="6"
            height="6"
            patternUnits="userSpaceOnUse"
            patternTransform="rotate(45)"
          >
            <line
              x1="0"
              y1="0"
              x2="0"
              y2="6"
              strokeWidth="2.5"
              className="stroke-[#C8C9BE] dark:stroke-[#4A4A44]"
            />
          </pattern>
        </defs>

        {/* Garis bantu kapasitas maksimum (8p) */}
        <line
          x1={padLeft}
          y1={capLineY}
          x2={svgWidth - padRight}
          y2={capLineY}
          strokeDasharray="3 3"
          strokeWidth="1"
          className="stroke-neutral-300 dark:stroke-neutral-700"
        />
        <text
          x={padLeft - 6}
          y={capLineY + 3}
          textAnchor="end"
          className="fill-neutral-400 text-[10px] font-medium tabular-nums dark:fill-neutral-500"
        >
          {maxRef}p
        </text>

        {/* Garis bantu dasar (0) */}
        <line
          x1={padLeft}
          y1={baselineY}
          x2={svgWidth - padRight}
          y2={baselineY}
          strokeWidth="1"
          className="stroke-neutral-200 dark:stroke-neutral-800"
        />
        <text
          x={padLeft - 6}
          y={baselineY + 3}
          textAnchor="end"
          className="fill-neutral-400 text-[10px] font-medium tabular-nums dark:fill-neutral-500"
        >
          0
        </text>

        {safeItems.map((item, idx) => {
          const points = Math.max(0, Number(item.points) || 0);
          const maxPoints = Math.max(1, Number(item.maxPoints) || 8);
          const clampedPoints = Math.min(points, maxPoints * 1.2);

          const capH = Math.max(2, (Math.min(maxPoints, scaleCeiling) / scaleCeiling) * chartHeight);
          const actH =
            points === 0
              ? 2
              : Math.max(4, (Math.min(clampedPoints, scaleCeiling) / scaleCeiling) * chartHeight);

          const groupCenterX = padLeft + idx * colWidth + colWidth / 2;
          const pairWidth = barWidth * 2 + barGap;
          const leftX = groupCenterX - pairWidth / 2;
          const rightX = leftX + barWidth + barGap;
          const firstName = String(item.name || '').trim().split(/\s+/)[0] || '-';
          const isOverload = item.status === 'overload';

          return (
            <g key={item.id || `${firstName}-${idx}`}>
              <title>{`${item.name}: ${points}/${maxPoints} poin`}</title>

              {/* Batang Kiri: Kapasitas (Arsir Diagonal) */}
              <rect
                x={leftX}
                y={baselineY - capH}
                width={barWidth}
                height={capH}
                rx="4"
                fill="url(#selaras-hatch)"
                strokeWidth="1"
                style={{ animationDelay: `${idx * 40}ms` }}
                className="animate-bar-grow stroke-[#C8C9BE] dark:stroke-[#4A4A44]"
              />

              {/* Batang Kanan: Beban Aktual */}
              <rect
                x={rightX}
                y={baselineY - actH}
                width={barWidth}
                height={actH}
                rx="4"
                style={{ animationDelay: `${idx * 40 + 60}ms` }}
                className={`animate-bar-grow ${
                  isOverload
                    ? 'fill-[#BE123C] dark:fill-rose-500'
                    : 'fill-[#1F1F1F] dark:fill-[#F6F7ED]'
                }`}
              />

              {/* Label nilai aktual di atas batang kanan */}
              <text
                x={rightX + barWidth / 2}
                y={baselineY - actH - 5}
                textAnchor="middle"
                className={`text-[11px] font-semibold tabular-nums ${
                  isOverload
                    ? 'fill-[#BE123C] dark:fill-rose-400'
                    : 'fill-[#1F1F1F] dark:fill-[#F6F7ED]'
                }`}
              >
                {points}p
              </text>

              <text
                x={groupCenterX}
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
  );
}
