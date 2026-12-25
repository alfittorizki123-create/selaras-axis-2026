import { isValidElement, useCallback, useLayoutEffect, useRef, useState } from 'react';
import {
  AlertTriangle,
  CalendarClock,
  CheckCircle2,
  Circle,
  Clock,
  Info,
  Link2,
  ShieldCheck,
  User,
} from 'lucide-react';
import { getInitials } from '../../utils/format.js';
import { getCharCounterMeta } from '../../utils/inputLimits.js';
import { playSfx } from '../../utils/soundFx.js';
import { getTaskStatusLabel, TASK_STATUS } from '../../utils/taskStatus.js';

export function CharLimitHint({ value, limitKey, className = '' }) {
  const meta = getCharCounterMeta(value, limitKey);
  if (!meta.show) return null;
  return (
    <p
      aria-live="polite"
      className={`mt-1 text-right text-[11px] tabular-nums ${
        meta.exceeded
          ? 'font-medium text-[#BE123C] dark:text-rose-400'
          : 'text-neutral-500 dark:text-neutral-400'
      } ${className}`}
    >
      {meta.exceeded ? `Melebihi batas · ${meta.text}` : meta.text}
    </p>
  );
}

const BUTTON_VARIANTS = {
  primary:
    'bg-[#1F1F1F] text-white hover:bg-[#333333] dark:bg-[#F6F7ED] dark:text-[#1F1F1F] dark:hover:bg-[#E5E6DA]',
  secondary:
    'border border-neutral-200 bg-white text-[#1F1F1F] hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422]',
  ghost:
    'text-neutral-600 hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-300 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED]',
  danger:
    'bg-[#BE123C] text-white hover:bg-[#9F1239] dark:bg-rose-600 dark:hover:bg-rose-500',
  inverted:
    'bg-[#F6F7ED] text-[#1F1F1F] hover:bg-[#E5E6DA] dark:bg-[#F6F7ED] dark:text-[#1F1F1F] dark:hover:bg-[#E5E6DA]',
};

const BUTTON_SIZES = {
  sm: 'min-h-10 sm:min-h-9 px-3 py-1.5 text-xs gap-1.5',
  md: 'min-h-11 px-4 py-2 text-sm gap-2',
  icon: 'min-h-11 min-w-11 p-2',
};

export function Button({
  variant = 'primary',
  size = 'md',
  className = '',
  type = 'button',
  children,
  ...props
}) {
  return (
    <button
      type={type}
      className={`inline-flex items-center justify-center rounded-xl font-medium transition-[transform,background-color,color,border-color,box-shadow,opacity] duration-150 active:scale-[0.98] disabled:active:scale-100 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary} ${BUTTON_SIZES[size] || BUTTON_SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({
  className = '',
  spotlight = true,
  onPointerMove,
  children,
  ...props
}) {
  const handlePointerMove = spotlight
    ? (e) => {
        const rect = e.currentTarget.getBoundingClientRect();
        e.currentTarget.style.setProperty('--mx', `${e.clientX - rect.left}px`);
        e.currentTarget.style.setProperty('--my', `${e.clientY - rect.top}px`);
        onPointerMove?.(e);
      }
    : onPointerMove;

  return (
    <div
      onPointerMove={handlePointerMove}
      className={`rounded-2xl border border-neutral-200/80 bg-white shadow-[var(--shadow-editorial)] dark:border-neutral-800/90 dark:bg-[#191918] ${spotlight ? 'card-spotlight' : ''} ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function StatusBadge({ status }) {
  const isDone = status === TASK_STATUS.DONE;
  const isInProgress = status === TASK_STATUS.IN_PROGRESS;
  const Icon = isDone ? CheckCircle2 : isInProgress ? Clock : Circle;
  const cls = isDone
    ? 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300'
    : isInProgress
      ? 'bg-sky-50 text-sky-700 dark:bg-sky-950/50 dark:text-sky-300'
      : 'bg-[#F4F4F4] text-neutral-700 dark:bg-[#242422] dark:text-neutral-200';

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${cls}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{getTaskStatusLabel(status)}</span>
    </span>
  );
}

export function BlockedBadge({ reason = '', inverted = false }) {
  return (
    <span
      title={reason || 'Tugas sedang terhambat'}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
        inverted
          ? 'bg-amber-400/20 text-amber-200'
          : 'bg-amber-50 text-amber-800 ring-1 ring-amber-200/80 dark:bg-amber-950/60 dark:text-amber-200 dark:ring-amber-800/60'
      }`}
    >
      <AlertTriangle className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Terhambat</span>
    </span>
  );
}

export function WaitingPrerequisiteBadge({ count = 0, inverted = false }) {
  const label = count > 1 ? `Menunggu ${count} Prasyarat` : 'Menunggu Prasyarat';
  return (
    <span
      title={label}
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
        inverted
          ? 'bg-indigo-400/20 text-indigo-200'
          : 'bg-indigo-50 text-indigo-700 ring-1 ring-indigo-200/80 dark:bg-indigo-950/50 dark:text-indigo-200 dark:ring-indigo-800/60'
      }`}
    >
      <Link2 className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </span>
  );
}

export function ProjectStatusBadge({ isCompleted = false }) {
  const Icon = isCompleted ? CheckCircle2 : Clock;
  const cls = isCompleted
    ? 'bg-[#F0FDF4] text-[#15803D] ring-1 ring-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:ring-emerald-800/60'
    : 'bg-[#F4F4F4] text-neutral-700 dark:bg-[#242422] dark:text-neutral-200';
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-[11px] font-medium ${cls}`}>
      <Icon className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>{isCompleted ? 'Selesai' : 'Aktif'}</span>
    </span>
  );
}

export function OverdueBadge({ inverted = false }) {
  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[11px] font-medium ${
        inverted
          ? 'bg-rose-500/20 text-rose-200'
          : 'bg-[#FFF1F2] text-[#BE123C] dark:bg-rose-950/60 dark:text-rose-300'
      }`}
    >
      <CalendarClock className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>Lewat Tenggat</span>
    </span>
  );
}

const AVATAR_LOAD_RING = {
  heavy:
    'ring-2 ring-rose-500/80 ring-offset-2 ring-offset-white dark:ring-rose-400/80 dark:ring-offset-[#191918]',
  balanced:
    'ring-2 ring-[#1F1F1F]/65 ring-offset-2 ring-offset-white dark:ring-[#F6F7ED]/65 dark:ring-offset-[#191918]',
  light:
    'ring-2 ring-emerald-500/75 ring-offset-2 ring-offset-white dark:ring-emerald-400/75 dark:ring-offset-[#191918]',
};

export function Avatar({
  name,
  highlight = false,
  size = 'md',
  loadTone = null,
  className = '',
}) {
  const sizeClass =
    size === 'xs'
      ? 'h-5 w-5 text-[10px]'
      : size === 'sm'
        ? 'h-7 w-7 text-[11px]'
        : size === 'lg'
          ? 'h-11 w-11 text-sm'
          : 'h-9 w-9 text-xs';
  const colorClass = highlight
    ? 'bg-[#1F1F1F] text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
    : 'bg-[#ECECE8] text-[#1F1F1F] dark:bg-[#2A2A28] dark:text-[#F4F4F0]';
  const ringClass = (loadTone && AVATAR_LOAD_RING[loadTone]) || '';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizeClass} ${colorClass} ${ringClass} ${className}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}

export function ProgressBar({ percent = 0, label = 'Progres', className = '' }) {
  const clamped = Math.min(100, Math.max(0, percent));
  const isComplete = clamped >= 100;
  return (
    <div
      className={`relative h-2 w-full overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800 ${className}`}
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full w-full origin-left rounded-full transition-[transform,background-color] duration-500 ease-[var(--ease-out)] ${
          isComplete
            ? 'bg-[#15803D] dark:bg-[#E9F9A2]'
            : 'bg-[#1F1F1F] dark:bg-[#F6F7ED]'
        }`}
        style={{ transform: `scaleX(${clamped / 100})` }}
      />
      {isComplete && (
        <span
          aria-hidden="true"
          className="animate-progress-sheen pointer-events-none absolute inset-y-0 left-0 w-1/3 bg-gradient-to-r from-transparent via-white/45 to-transparent dark:via-white/35"
        />
      )}
    </div>
  );
}

function EditorialPositiveSealSvg() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className="h-8 w-8 text-[#1F1F1F] dark:text-[#F6F7ED]"
      aria-hidden="true"
    >
      <circle cx="24" cy="24" r="19" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1.2" />
      <circle
        cx="24"
        cy="24"
        r="14.5"
        stroke="currentColor"
        strokeOpacity="0.55"
        strokeWidth="1.2"
        strokeDasharray="2.5 2.5"
      />
      <line x1="24" y1="2.5" x2="24" y2="6.5" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
      <line x1="24" y1="41.5" x2="24" y2="45.5" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
      <line x1="2.5" y1="24" x2="6.5" y2="24" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
      <line x1="41.5" y1="24" x2="45.5" y2="24" stroke="currentColor" strokeOpacity="0.4" strokeWidth="1.2" />
      <path
        d="M18.2 24.4L22.2 28.4L30.2 19.8"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  );
}

function EditorialNeutralGridSvg() {
  return (
    <svg
      viewBox="0 0 48 48"
      fill="none"
      className="h-8 w-8 text-neutral-700 dark:text-neutral-300"
      aria-hidden="true"
    >
      <rect
        x="7"
        y="9"
        width="34"
        height="30"
        rx="4"
        stroke="currentColor"
        strokeOpacity="0.22"
        strokeWidth="1.2"
      />
      <line x1="7" y1="17" x2="41" y2="17" stroke="currentColor" strokeOpacity="0.2" strokeWidth="1.1" />
      <line x1="17" y1="9" x2="17" y2="39" stroke="currentColor" strokeOpacity="0.16" strokeWidth="1.1" />
      <path
        d="M13 18.5C13 17.3954 13.8954 16.5 15 16.5H20.6C21.23 16.5 21.822 16.7966 22.2 17.3L23.4 18.9C23.778 19.4034 24.37 19.7 25 19.7H33C34.1046 19.7 35 20.5954 35 21.7V31.5C35 32.6046 34.1046 33.5 33 33.5H15C13.8954 33.5 13 32.6046 13 31.5V18.5Z"
        stroke="currentColor"
        strokeWidth="1.45"
        strokeLinejoin="round"
      />
      <line
        x1="18"
        y1="26.5"
        x2="30"
        y2="26.5"
        stroke="currentColor"
        strokeOpacity="0.5"
        strokeWidth="1.25"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function EmptyState({
  title,
  description,
  action = null,
  tone = 'neutral',
  icon: CustomIcon = null,
  className = '',
}) {
  const isPositive = tone === 'positive';

  let illustrationNode;
  if (CustomIcon) {
    if (isValidElement(CustomIcon)) {
      illustrationNode = CustomIcon;
    } else {
      const IconComp = CustomIcon;
      illustrationNode = <IconComp className="h-6 w-6" aria-hidden="true" />;
    }
  } else {
    illustrationNode = isPositive ? <EditorialPositiveSealSvg /> : <EditorialNeutralGridSvg />;
  }

  return (
    <div
      className={`animate-empty-enter flex flex-col items-center justify-center rounded-2xl border border-dashed px-6 py-10 text-center ${
        isPositive
          ? 'border-[#1F1F1F]/20 bg-[#F6F7ED]/65 dark:border-[#F6F7ED]/20 dark:bg-[#1D1E1A]/80'
          : 'border-neutral-300 bg-[#F4F4F4]/70 dark:border-neutral-700 dark:bg-[#151514]/70'
      } ${className}`}
    >
      <div
        className={`animate-empty-float flex h-13 w-13 items-center justify-center rounded-2xl shadow-xs ${
          isPositive
            ? 'border border-[#1F1F1F]/12 bg-[#F6F7ED] text-[#1F1F1F] dark:border-[#F6F7ED]/15 dark:bg-[#252620] dark:text-[#F6F7ED]'
            : 'border border-neutral-200/90 bg-white text-neutral-600 dark:border-neutral-700/80 dark:bg-[#20201E] dark:text-neutral-300'
        }`}
      >
        {illustrationNode}
      </div>
      <h3 className="mt-3.5 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function RoleBadge({ role = 'member', compact = false }) {
  const isLead = role === 'lead';
  const Icon = isLead ? ShieldCheck : User;
  return (
    <span
      className={`inline-flex shrink-0 items-center gap-1 rounded-full font-semibold ${
        compact ? 'px-1.5 py-0.5 text-[10px]' : 'px-2 py-0.5 text-[11px]'
      } ${
        isLead
          ? 'bg-[#1F1F1F] text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
          : 'border border-neutral-200 bg-[#F4F4F4] text-neutral-700 dark:border-neutral-700 dark:bg-[#242422] dark:text-neutral-200'
      }`}
    >
      <Icon className={compact ? 'h-2.5 w-2.5 shrink-0' : 'h-3 w-3 shrink-0'} aria-hidden="true" />
      <span>{isLead ? 'Lead' : 'Anggota'}</span>
    </span>
  );
}

export function RoleNoticeBanner({ children, className = '' }) {
  return (
    <div
      role="note"
      className={`flex items-start gap-2 rounded-xl border border-neutral-200/90 bg-[#F6F7ED] px-3 py-2 text-xs leading-snug text-neutral-700 sm:gap-2.5 sm:px-3.5 sm:py-2.5 sm:leading-relaxed dark:border-neutral-800 dark:bg-[#22221E] dark:text-neutral-200 ${className}`}
    >
      <Info className="mt-0.5 h-3.5 w-3.5 shrink-0 text-[#1F1F1F] sm:h-4 sm:w-4 dark:text-[#F6F7ED]" aria-hidden="true" />
      <div className="min-w-0 flex-1">{children}</div>
    </div>
  );
}

export function Kbd({ children, className = '' }) {
  const displayClass = /\bhidden\b/.test(className) ? '' : 'inline-flex';
  return (
    <kbd
      className={`${displayClass} min-w-[1.35rem] items-center justify-center rounded-md border border-neutral-300/90 bg-[#FAF9F5] px-1.5 py-0.5 font-mono text-[10.5px] font-medium leading-none text-neutral-700 shadow-[0_1.5px_0_rgba(31,31,31,0.14)] dark:border-neutral-700 dark:bg-[#252523] dark:text-neutral-200 dark:shadow-[0_1.5px_0_rgba(0,0,0,0.6)] ${className}`}
    >
      {children}
    </kbd>
  );
}

export function SegmentedTabs({
  tabs = [],
  activeId,
  onChange,
  ariaLabel = 'Pilihan tampilan',
  size = 'md',
  className = '',
}) {
  const containerRef = useRef(null);
  const tabRefs = useRef(new Map());
  const hasMeasuredRef = useRef(false);
  const [pill, setPill] = useState({
    left: 0,
    top: 0,
    width: 0,
    height: 0,
    visible: false,
    animate: false,
  });

  const measure = useCallback(() => {
    const activeBtn = tabRefs.current.get(activeId);
    if (!activeBtn) {
      setPill((prev) => (prev.visible ? { ...prev, visible: false } : prev));
      return;
    }

    const left = activeBtn.offsetLeft;
    const top = activeBtn.offsetTop;
    const width = activeBtn.offsetWidth;
    const height = activeBtn.offsetHeight;

    if (width === 0 && height === 0) return;

    const shouldAnimate = hasMeasuredRef.current;
    hasMeasuredRef.current = true;

    setPill((prev) => {
      if (
        prev.left === left &&
        prev.top === top &&
        prev.width === width &&
        prev.height === height &&
        prev.visible &&
        prev.animate === shouldAnimate
      ) {
        return prev;
      }
      return {
        left,
        top,
        width,
        height,
        visible: true,
        animate: shouldAnimate,
      };
    });
  }, [activeId]);

  useLayoutEffect(() => {
    measure();

    if (typeof ResizeObserver === 'undefined') return undefined;
    const ro = new ResizeObserver(() => {
      measure();
    });

    if (containerRef.current) {
      ro.observe(containerRef.current);
    }
    tabRefs.current.forEach((btn) => {
      if (btn) ro.observe(btn);
    });

    return () => {
      ro.disconnect();
    };
  }, [measure, tabs]);

  const activateTab = (nextTab, focusButton = false) => {
    if (!nextTab) return;
    if (focusButton) {
      tabRefs.current.get(nextTab.id)?.focus();
    }
    if (nextTab.id !== activeId) {
      playSfx('tick');
      onChange?.(nextTab.id);
    }
  };

  const handleKeyDown = (e, index) => {
    if (!tabs.length) return;

    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') {
      e.preventDefault();
      const next = tabs[(index + 1) % tabs.length];
      activateTab(next, true);
    } else if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') {
      e.preventDefault();
      const prev = tabs[(index - 1 + tabs.length) % tabs.length];
      activateTab(prev, true);
    } else if (e.key === 'Home') {
      e.preventDefault();
      activateTab(tabs[0], true);
    } else if (e.key === 'End') {
      e.preventDefault();
      activateTab(tabs[tabs.length - 1], true);
    }
  };

  const tabPaddingClass =
    size === 'sm'
      ? 'min-h-9 sm:min-h-8 px-2.5 py-1 text-xs gap-1.5'
      : 'min-h-10 sm:min-h-9 px-3.5 py-1.5 text-xs sm:text-[13px] gap-1.5';

  return (
    <div
      ref={containerRef}
      role="tablist"
      aria-label={ariaLabel}
      className={`relative inline-flex max-w-full items-center gap-0.5 rounded-xl border border-neutral-200/80 bg-[#F4F4F4] p-1 dark:border-neutral-800 dark:bg-[#141413] ${className}`}
    >
      {pill.visible && (
        <span
          aria-hidden="true"
          className={`pointer-events-none absolute top-0 left-0 rounded-lg bg-white shadow-xs ring-1 ring-black/[0.04] dark:bg-[#242422] dark:ring-white/[0.06] ${
            pill.animate
              ? 'transition-[transform,width,height] duration-200 ease-[var(--ease-out)]'
              : ''
          }`}
          style={{
            width: `${pill.width}px`,
            height: `${pill.height}px`,
            transform: `translate3d(${pill.left}px, ${pill.top}px, 0)`,
          }}
        />
      )}

      {tabs.map((tab, index) => {
        const isActive = tab.id === activeId;
        const TabIcon = tab.Icon || tab.icon || null;

        return (
          <button
            key={tab.id}
            ref={(el) => {
              if (el) {
                tabRefs.current.set(tab.id, el);
              } else {
                tabRefs.current.delete(tab.id);
              }
            }}
            id={tab.tabId}
            type="button"
            role="tab"
            aria-selected={isActive}
            aria-controls={tab.controlsId}
            tabIndex={isActive ? 0 : -1}
            onClick={() => activateTab(tab, false)}
            onKeyDown={(e) => handleKeyDown(e, index)}
            className={`relative z-10 inline-flex shrink-0 items-center justify-center rounded-lg font-medium whitespace-nowrap transition-colors duration-150 cursor-pointer ${tabPaddingClass} ${
              isActive
                ? 'text-[#1F1F1F] dark:text-[#F6F7ED]'
                : 'text-neutral-600 hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:text-[#F4F4F0]'
            }`}
          >
            {TabIcon && <TabIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />}
            <span>{tab.label}</span>
            {typeof tab.count === 'number' && (
              <span
                className={`rounded-full px-1.5 py-0.2 font-mono text-[10.5px] leading-tight tabular-nums ${
                  isActive
                    ? 'bg-[#1F1F1F]/8 text-[#1F1F1F] dark:bg-[#F6F7ED]/14 dark:text-[#F6F7ED]'
                    : 'bg-neutral-200/80 text-neutral-600 dark:bg-neutral-800 dark:text-neutral-400'
                }`}
              >
                {tab.count}
              </span>
            )}
          </button>
        );
      })}
    </div>
  );
}

const EDITORIAL_PROJECT_SWATCHES = {
  'p-1': {
    hex: '#4D7C5B',
    darkHex: '#6EE7B7',
    label: 'Sage',
    dotClass: 'bg-[#4D7C5B] dark:bg-[#6EE7B7]',
    pillClass:
      'border-[#4D7C5B]/25 bg-[#4D7C5B]/10 text-[#365940] dark:border-[#6EE7B7]/25 dark:bg-[#6EE7B7]/12 dark:text-[#A7F3D0]',
  },
  'p-2': {
    hex: '#B4533C',
    darkHex: '#FDA4AF',
    label: 'Terracotta',
    dotClass: 'bg-[#B4533C] dark:bg-[#FDA4AF]',
    pillClass:
      'border-[#B4533C]/25 bg-[#B4533C]/10 text-[#8C3D2B] dark:border-[#FDA4AF]/25 dark:bg-[#FDA4AF]/12 dark:text-[#FECDD3]',
  },
  'p-3': {
    hex: '#475569',
    darkHex: '#93C5FD',
    label: 'Indigo Slate',
    dotClass: 'bg-[#475569] dark:bg-[#93C5FD]',
    pillClass:
      'border-[#475569]/25 bg-[#475569]/10 text-[#334155] dark:border-[#93C5FD]/25 dark:bg-[#93C5FD]/12 dark:text-[#BFDBFE]',
  },
};

const FALLBACK_PROJECT_SWATCHES = [
  {
    hex: '#A16207',
    darkHex: '#FCD34D',
    label: 'Ochre',
    dotClass: 'bg-[#A16207] dark:bg-[#FCD34D]',
    pillClass:
      'border-[#A16207]/25 bg-[#A16207]/10 text-[#854D0E] dark:border-[#FCD34D]/25 dark:bg-[#FCD34D]/12 dark:text-[#FDE68A]',
  },
  {
    hex: '#7E22CE',
    darkHex: '#D8B4FE',
    label: 'Plum',
    dotClass: 'bg-[#7E22CE] dark:bg-[#D8B4FE]',
    pillClass:
      'border-[#7E22CE]/25 bg-[#7E22CE]/10 text-[#6B21A8] dark:border-[#D8B4FE]/25 dark:bg-[#D8B4FE]/12 dark:text-[#E9D5FF]',
  },
  EDITORIAL_PROJECT_SWATCHES['p-1'],
  EDITORIAL_PROJECT_SWATCHES['p-2'],
  EDITORIAL_PROJECT_SWATCHES['p-3'],
];

export function getProjectSwatch(projectId) {
  const key = typeof projectId === 'string' ? projectId.trim() : '';
  if (key && Object.prototype.hasOwnProperty.call(EDITORIAL_PROJECT_SWATCHES, key)) {
    return EDITORIAL_PROJECT_SWATCHES[key];
  }

  let hash = 0;
  for (let i = 0; i < key.length; i += 1) {
    hash = (hash * 31 + key.charCodeAt(i)) >>> 0;
  }
  return FALLBACK_PROJECT_SWATCHES[hash % FALLBACK_PROJECT_SWATCHES.length];
}

export function ProjectDot({ projectId, className = '' }) {
  const swatch = getProjectSwatch(projectId);
  return (
    <span
      className={`inline-block h-2 w-2 shrink-0 rounded-full ${swatch.dotClass} ${className}`}
      aria-hidden="true"
    />
  );
}

export function SelarasLogoMark({ className = 'h-8 w-8' }) {
  return (
    <svg
      viewBox="0 0 64 64"
      fill="none"
      className={`shrink-0 ${className}`}
      aria-hidden="true"
    >
      <rect
        x="3"
        y="2"
        width="33"
        height="27"
        rx="5.5"
        className="fill-[#1F1F1F] dark:fill-[#F6F7ED]"
      />
      <rect
        x="40"
        y="2"
        width="21"
        height="33"
        rx="5.5"
        className="fill-[#1F1F1F] dark:fill-[#F6F7ED]"
      />
      <rect
        x="3"
        y="33"
        width="21"
        height="29"
        rx="5.5"
        className="fill-[#1F1F1F] dark:fill-[#F6F7ED]"
      />
      <rect
        x="28"
        y="39"
        width="33"
        height="23"
        rx="5.5"
        className="fill-[#525252] dark:fill-[#9A9A95]"
      />
    </svg>
  );
}
