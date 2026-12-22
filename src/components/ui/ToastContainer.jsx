import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToasts } from '../../store/WorkspaceContext.jsx';

export function ToastContainer() {
  const { toasts, dismissToast } = useToasts();

  if (toasts.length === 0) return null;

  const toneStyle = {
    success: {
      cls: 'border-emerald-200/90 bg-[#F0FDF4] text-[#15803D] dark:border-emerald-900/70 dark:bg-emerald-950/90 dark:text-emerald-200',
      barCls: 'bg-emerald-600/55 dark:bg-emerald-400/60',
      Icon: CheckCircle2,
    },
    warning: {
      cls: 'border-amber-200/90 bg-[#FFFBEB] text-[#B45309] dark:border-amber-900/70 dark:bg-amber-950/90 dark:text-amber-200',
      barCls: 'bg-amber-600/55 dark:bg-amber-400/60',
      Icon: AlertTriangle,
    },
    info: {
      cls: 'border-neutral-200 bg-white text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]',
      barCls: 'bg-[#1F1F1F]/35 dark:bg-[#F6F7ED]/45',
      Icon: Info,
    },
  };

  return (
    <div
      className="pointer-events-none fixed inset-x-3 top-[calc(4.25rem+env(safe-area-inset-top))] z-[60] flex max-w-sm flex-col gap-2 sm:inset-x-auto sm:top-auto sm:right-4 sm:bottom-5 print:hidden"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const cfg = toneStyle[toast.tone] || toneStyle.info;
        const Icon = cfg.Icon;
        return (
          <div
            key={toast.id}
            className={`toast-card pointer-events-auto relative flex items-start gap-2.5 overflow-hidden rounded-xl border px-3.5 py-3 text-sm shadow-[var(--shadow-editorial)] ${cfg.cls}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="min-w-0 flex-1 [overflow-wrap:anywhere] text-xs font-medium leading-relaxed sm:text-sm">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-lg opacity-70 transition-opacity duration-150 hover:opacity-100 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>

            <span
              aria-hidden="true"
              className={`toast-progress-bar pointer-events-none absolute inset-x-0 bottom-0 h-[2.5px] ${cfg.barCls}`}
            />
          </div>
        );
      })}
    </div>
  );
}
