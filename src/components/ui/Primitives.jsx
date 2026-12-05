import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  Inbox,
  PlayCircle,
} from 'lucide-react';
import { getInitials } from '../../utils/format.js';
import { WEIGHT_META } from '../../utils/workload.js';

const BUTTON_VARIANTS = {
  primary:
    'bg-[#1F1F1F] text-white hover:bg-[#333333] active:scale-[0.99] dark:bg-[#F6F7ED] dark:text-[#1F1F1F] dark:hover:bg-[#E5E6DA]',
  secondary:
    'border border-neutral-200 bg-white text-[#1F1F1F] hover:bg-[#F4F4F4] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0] dark:hover:bg-[#242422]',
  ghost:
    'text-neutral-600 hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-300 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED]',
  danger:
    'bg-[#BE123C] text-white hover:bg-[#9F1239] active:scale-[0.99] dark:bg-rose-600 dark:hover:bg-rose-500',
  warning:
    'bg-[#B45309] text-white hover:bg-[#92400E] active:scale-[0.99] dark:bg-amber-500 dark:text-[#1F1F1F] dark:hover:bg-amber-400',
  inverted:
    'bg-[#F6F7ED] text-[#1F1F1F] hover:bg-[#E5E6DA] active:scale-[0.99] dark:bg-[#F6F7ED] dark:text-[#1F1F1F] dark:hover:bg-[#E5E6DA]',
};

const BUTTON_SIZES = {
  sm: 'min-h-9 px-3 py-1.5 text-xs gap-1.5',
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
      className={`inline-flex items-center justify-center rounded-xl font-medium transition-all duration-150 cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary} ${BUTTON_SIZES[size] || BUTTON_SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-neutral-200/80 bg-white dark:border-neutral-800 dark:bg-[#191918] ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function LoadBadge({ level, label, percent }) {
  const styles = {
    safe: {
      cls: 'bg-[#F0FDF4] text-[#15803D] border-emerald-200/80 dark:bg-emerald-950/50 dark:text-emerald-300 dark:border-emerald-900/70',
      Icon: CheckCircle2,
    },
    busy: {
      cls: 'bg-[#FFFBEB] text-[#B45309] border-amber-200/80 dark:bg-amber-950/50 dark:text-amber-300 dark:border-amber-900/70',
      Icon: Clock,
    },
    overload: {
      cls: 'bg-[#FFF1F2] text-[#BE123C] border-rose-200/80 dark:bg-rose-950/50 dark:text-rose-300 dark:border-rose-900/70',
      Icon: AlertTriangle,
    },
  };
  const cfg = styles[level] || styles.safe;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}
    >
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>
        {label}
        {typeof percent === 'number' ? ` • ${percent}%` : ''}
      </span>
    </span>
  );
}

export function StatusBadge({ status }) {
  const map = {
    todo: {
      label: 'Todo',
      cls: 'bg-[#F4F4F4] text-neutral-700 dark:bg-[#242422] dark:text-neutral-200',
      Icon: Circle,
    },
    in_progress: {
      label: 'Dikerjakan',
      cls: 'bg-sky-50/90 text-sky-800 dark:bg-sky-950/50 dark:text-sky-300',
      Icon: PlayCircle,
    },
    in_review: {
      label: 'Perlu Review',
      cls: 'bg-[#FFFBEB] text-[#B45309] dark:bg-amber-950/50 dark:text-amber-300',
      Icon: Eye,
    },
    done: {
      label: 'Selesai',
      cls: 'bg-[#F0FDF4] text-[#15803D] dark:bg-emerald-950/50 dark:text-emerald-300',
      Icon: CheckCircle2,
    },
  };
  const cfg = map[status] || map.todo;
  const Icon = cfg.Icon;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-medium ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function WeightBadge({ weight, inverted = false }) {
  const meta = WEIGHT_META[weight] || WEIGHT_META[2];
  const toneClass = inverted
    ? 'border-white/15 bg-white/10 text-neutral-200'
    : 'border-neutral-200/90 bg-neutral-100 text-neutral-700 dark:border-neutral-700 dark:bg-neutral-800 dark:text-neutral-300';

  return (
    <span
      className={`inline-flex items-center rounded-full border px-2.5 py-0.5 text-xs font-medium tabular-nums ${toneClass}`}
    >
      {meta.label} · {meta.points}p
    </span>
  );
}

export function Avatar({ name, role = 'member', size = 'md' }) {
  const sizeClass =
    size === 'sm' ? 'h-7 w-7 text-[11px]' : size === 'lg' ? 'h-11 w-11 text-sm' : 'h-9 w-9 text-xs';
  const colorClass =
    role === 'lead'
      ? 'bg-[#1F1F1F] text-white dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
      : 'bg-[#ECECE8] text-[#1F1F1F] dark:bg-[#2A2A28] dark:text-[#F4F4F0]';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-semibold ${sizeClass} ${colorClass}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}

export function ProgressBar({ percent = 0, tone = 'neutral', label = 'Progres' }) {
  const clamped = Math.min(100, Math.max(0, percent));
  const fill = {
    neutral: 'bg-[#1F1F1F] dark:bg-[#F6F7ED]',
    teal: 'bg-[#1F1F1F] dark:bg-[#F6F7ED]',
    safe: 'bg-[#1F1F1F] dark:bg-[#F6F7ED]',
    busy: 'bg-[#B45309]/85 dark:bg-amber-400/90',
    overload: 'bg-[#BE123C] dark:bg-rose-500',
  };
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-neutral-200/80 dark:bg-neutral-800"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-[width] duration-500 ease-out ${fill[tone] || fill.neutral}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function EmptyState({ title, description, action = null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-neutral-300 bg-[#F4F4F4]/70 px-6 py-10 text-center dark:border-neutral-700 dark:bg-[#151514]/70">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-neutral-200/70 text-neutral-500 dark:bg-[#242422] dark:text-neutral-300">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-neutral-600 dark:text-neutral-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}