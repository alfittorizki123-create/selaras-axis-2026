import {
  AlertTriangle,
  CheckCircle2,
  Circle,
  Clock,
  Eye,
  Flame,
  Inbox,
  PlayCircle,
} from 'lucide-react';
import { getInitials } from '../../utils/format.js';
import { WEIGHT_META } from '../../utils/workload.js';

const BUTTON_VARIANTS = {
  primary:
    'bg-teal-700 text-white hover:bg-teal-800 active:bg-teal-900 dark:bg-teal-600 dark:hover:bg-teal-500 shadow-xs',
  secondary:
    'border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 dark:border-slate-700 dark:bg-slate-800 dark:text-slate-200 dark:hover:bg-slate-700/80',
  ghost:
    'text-slate-600 hover:bg-slate-100 hover:text-slate-900 dark:text-slate-300 dark:hover:bg-slate-800 dark:hover:text-slate-100',
  danger:
    'bg-rose-600 text-white hover:bg-rose-700 dark:bg-rose-600 dark:hover:bg-rose-500 shadow-xs',
  warning:
    'bg-amber-600 text-white hover:bg-amber-700 dark:bg-amber-500 dark:text-slate-950 dark:hover:bg-amber-400 shadow-xs',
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
      className={`inline-flex items-center justify-center rounded-xl font-semibold transition cursor-pointer disabled:cursor-not-allowed disabled:opacity-55 ${BUTTON_VARIANTS[variant] || BUTTON_VARIANTS.primary} ${BUTTON_SIZES[size] || BUTTON_SIZES.md} ${className}`}
      {...props}
    >
      {children}
    </button>
  );
}

export function Card({ className = '', children, ...props }) {
  return (
    <div
      className={`rounded-2xl border border-slate-200/90 bg-white shadow-xs dark:border-slate-700/80 dark:bg-slate-800 ${className}`}
      {...props}
    >
      {children}
    </div>
  );
}

export function LoadBadge({ level, label, percent }) {
  const styles = {
    safe: {
      cls: 'bg-emerald-50 text-emerald-700 border-emerald-200 dark:bg-emerald-950/60 dark:text-emerald-300 dark:border-emerald-800/70',
      Icon: CheckCircle2,
    },
    busy: {
      cls: 'bg-amber-50 text-amber-800 border-amber-200 dark:bg-amber-950/60 dark:text-amber-300 dark:border-amber-800/70',
      Icon: Clock,
    },
    overload: {
      cls: 'bg-rose-50 text-rose-700 border-rose-200 dark:bg-rose-950/60 dark:text-rose-300 dark:border-rose-800/70',
      Icon: AlertTriangle,
    },
  };
  const cfg = styles[level] || styles.safe;
  const Icon = cfg.Icon;

  return (
    <span
      className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}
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
      cls: 'bg-slate-100 text-slate-700 dark:bg-slate-700/70 dark:text-slate-200',
      Icon: Circle,
    },
    in_progress: {
      label: 'Dikerjakan',
      cls: 'bg-sky-50 text-sky-700 dark:bg-sky-950/60 dark:text-sky-300',
      Icon: PlayCircle,
    },
    in_review: {
      label: 'Perlu Review',
      cls: 'bg-amber-50 text-amber-800 dark:bg-amber-950/60 dark:text-amber-300',
      Icon: Eye,
    },
    done: {
      label: 'Selesai',
      cls: 'bg-emerald-50 text-emerald-700 dark:bg-emerald-950/60 dark:text-emerald-300',
      Icon: CheckCircle2,
    },
  };
  const cfg = map[status] || map.todo;
  const Icon = cfg.Icon;

  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ${cfg.cls}`}>
      <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{cfg.label}</span>
    </span>
  );
}

export function WeightBadge({ weight }) {
  const meta = WEIGHT_META[weight] || WEIGHT_META[2];
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-xs font-medium ${meta.badgeClass}`}>
      <Flame className="h-3 w-3 shrink-0" aria-hidden="true" />
      <span>
        {meta.label} ({meta.points}p)
      </span>
    </span>
  );
}

export function Avatar({ name, role = 'member', size = 'md' }) {
  const sizeClass =
    size === 'sm' ? 'h-7 w-7 text-[11px]' : size === 'lg' ? 'h-11 w-11 text-sm' : 'h-9 w-9 text-xs';
  const colorClass =
    role === 'lead'
      ? 'bg-teal-700 text-white dark:bg-teal-600'
      : 'bg-slate-200 text-slate-700 dark:bg-slate-700 dark:text-slate-100';

  return (
    <span
      className={`inline-flex shrink-0 items-center justify-center rounded-full font-bold ${sizeClass} ${colorClass}`}
      aria-hidden="true"
    >
      {getInitials(name)}
    </span>
  );
}

export function ProgressBar({ percent = 0, tone = 'teal', label = 'Progres' }) {
  const clamped = Math.min(100, Math.max(0, percent));
  const fill = {
    teal: 'bg-teal-600 dark:bg-teal-400',
    safe: 'bg-emerald-600 dark:bg-emerald-400',
    busy: 'bg-amber-500 dark:bg-amber-400',
    overload: 'bg-rose-600 dark:bg-rose-500',
  };
  return (
    <div
      className="h-2 w-full overflow-hidden rounded-full bg-slate-200/80 dark:bg-slate-700"
      role="progressbar"
      aria-label={label}
      aria-valuenow={Math.round(percent)}
      aria-valuemin={0}
      aria-valuemax={100}
    >
      <div
        className={`h-full rounded-full transition-all duration-300 ${fill[tone] || fill.teal}`}
        style={{ width: `${clamped}%` }}
      />
    </div>
  );
}

export function EmptyState({ title, description, action = null }) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-slate-300 bg-slate-50/70 px-6 py-10 text-center dark:border-slate-700 dark:bg-slate-800/40">
      <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-slate-200/70 text-slate-500 dark:bg-slate-700 dark:text-slate-300">
        <Inbox className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="mt-3 text-sm font-semibold text-slate-900 dark:text-slate-100">{title}</h3>
      {description && (
        <p className="mt-1 max-w-sm text-xs leading-relaxed text-slate-600 dark:text-slate-400">
          {description}
        </p>
      )}
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}