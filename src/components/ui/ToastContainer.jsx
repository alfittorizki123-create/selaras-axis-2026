import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useWorkspace } from '../../store/WorkspaceContext.jsx';

export function ToastContainer() {
  const { toasts, dismissToast } = useWorkspace();

  if (toasts.length === 0) return null;

  const toneStyle = {
    success: {
      cls: 'border-emerald-200 bg-emerald-50 text-emerald-900 dark:border-emerald-800 dark:bg-emerald-950/90 dark:text-emerald-100',
      Icon: CheckCircle2,
    },
    warning: {
      cls: 'border-amber-200 bg-amber-50 text-amber-950 dark:border-amber-800 dark:bg-amber-950/90 dark:text-amber-100',
      Icon: AlertTriangle,
    },
    info: {
      cls: 'border-neutral-200 bg-white text-[#1F1F1F] dark:border-neutral-700 dark:bg-[#191918] dark:text-[#F4F4F0]',
      Icon: Info,
    },
  };

  return (
    <div
      className="pointer-events-none fixed right-4 bottom-20 z-50 flex w-[calc(100vw-2rem)] max-w-sm flex-col gap-2 lg:bottom-5 print:hidden"
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const cfg = toneStyle[toast.tone] || toneStyle.info;
        const Icon = cfg.Icon;
        return (
          <div
            key={toast.id}
            className={`pointer-events-auto flex items-start gap-2.5 rounded-xl border px-3.5 py-3 text-sm shadow-lg ${cfg.cls}`}
          >
            <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
            <p className="flex-1 text-xs font-medium leading-relaxed sm:text-sm">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="rounded-lg p-1 opacity-70 transition hover:opacity-100 cursor-pointer"
              aria-label="Tutup notifikasi"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        );
      })}
    </div>
  );
}