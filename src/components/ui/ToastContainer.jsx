import { useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, Info, X } from 'lucide-react';
import { useToasts } from '../../store/WorkspaceContext.jsx';

export function resolveMobileToastPlacement({
  hasFloatingToolbar = false,
  hasOpenDialog = false,
} = {}) {
  if (hasOpenDialog) return 'top-compact';
  if (hasFloatingToolbar) return 'bottom-above-toolbar';
  return 'bottom-compact';
}

function readOverlayFlags() {
  if (typeof document === 'undefined') {
    return { hasFloatingToolbar: false, hasOpenDialog: false };
  }
  const ds = document.documentElement.dataset;
  return {
    hasFloatingToolbar: ds.floatingToolbar === 'true',
    hasOpenDialog: ds.openDialog === 'true',
  };
}

export function ToastContainer() {
  const { toasts, dismissToast } = useToasts();
  const [overlayFlags, setOverlayFlags] = useState(readOverlayFlags);

  useEffect(() => {
    const syncFlags = () => setOverlayFlags(readOverlayFlags());
    syncFlags();
    window.addEventListener('selaras:overlay-change', syncFlags);
    return () => window.removeEventListener('selaras:overlay-change', syncFlags);
  }, [toasts.length]);

  if (toasts.length === 0) return null;

  const mobilePlacement = resolveMobileToastPlacement(overlayFlags);
  const mobilePositionClass =
    mobilePlacement === 'top-compact'
      ? 'top-[calc(0.5rem+env(safe-area-inset-top))] bottom-auto'
      : mobilePlacement === 'bottom-above-toolbar'
        ? 'bottom-[var(--selaras-floating-toolbar-offset,8.5rem)] top-auto'
        : 'bottom-[calc(0.75rem+env(safe-area-inset-bottom))] top-auto';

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
      data-toast-placement={mobilePlacement}
      className={`pointer-events-none fixed inset-x-3 z-[60] flex max-w-sm flex-col gap-2 sm:inset-x-auto sm:top-auto sm:right-4 sm:bottom-5 print:hidden ${mobilePositionClass}`}
      role="status"
      aria-live="polite"
    >
      {toasts.map((toast) => {
        const cfg = toneStyle[toast.tone] || toneStyle.info;
        const Icon = cfg.Icon;
        return (
          <div
            key={toast.id}
            className={`toast-card pointer-events-auto relative flex items-center gap-2 overflow-hidden rounded-xl border px-3 py-2 text-sm shadow-[var(--shadow-editorial)] sm:items-start sm:gap-2.5 sm:px-3.5 sm:py-3 ${cfg.cls}`}
          >
            <Icon className="h-4 w-4 shrink-0 sm:mt-0.5" aria-hidden="true" />
            <p className="min-w-0 flex-1 [overflow-wrap:anywhere] text-xs font-medium leading-snug sm:text-sm sm:leading-relaxed">
              {toast.message}
            </p>
            <button
              type="button"
              onClick={() => dismissToast(toast.id)}
              className="flex min-h-9 min-w-9 shrink-0 items-center justify-center rounded-lg opacity-70 transition-opacity duration-150 hover:opacity-100 sm:min-h-10 sm:min-w-10 cursor-pointer"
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
