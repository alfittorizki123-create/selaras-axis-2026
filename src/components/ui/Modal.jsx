import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { usePresence } from '../../hooks/usePresence.js';
import { lockBodyScroll, unlockBodyScroll } from '../../utils/scrollLock.js';
import { Button } from './Primitives.jsx';

const openModalStack = [];
const FOCUSABLE_SELECTOR =
  'a[href], button:not([disabled]), textarea:not([disabled]), input:not([disabled]), select:not([disabled]), [tabindex]:not([tabindex="-1"])';

export function Modal({
  open,
  onClose,
  title,
  subtitle = '',
  variant = 'center', // 'center' | 'drawer'
  maxWidth = 'max-w-lg',
  children,
}) {
  const isDrawer = variant === 'drawer';
  const { mounted, state } = usePresence(open, isDrawer ? 210 : 160);
  const titleId = useId();
  const panelRef = useRef(null);
  const onCloseRef = useRef(onClose);

  useEffect(() => {
    onCloseRef.current = onClose;
  }, [onClose]);

  useEffect(() => {
    if (!open) return undefined;
    const token = Symbol('modal');
    openModalStack.push(token);
    if (typeof document !== 'undefined') {
      document.documentElement.dataset.openDialog = 'true';
      window.dispatchEvent(new Event('selaras:overlay-change'));
    }

    const prevFocus = document.activeElement;
    panelRef.current?.focus();

    const handleKeyDown = (e) => {
      if (openModalStack[openModalStack.length - 1] !== token) return;

      if (e.key === 'Escape') {
        e.preventDefault();
        e.stopPropagation();
        onCloseRef.current?.();
        return;
      }

      if (e.key === 'Tab') {
        const panel = panelRef.current;
        if (!panel) return;
        const focusables = Array.from(panel.querySelectorAll(FOCUSABLE_SELECTOR)).filter(
          (el) => !el.hasAttribute('hidden') && el.getClientRects().length > 0
        );

        if (focusables.length === 0) {
          e.preventDefault();
          panel.focus();
          return;
        }

        const first = focusables[0];
        const last = focusables[focusables.length - 1];
        const active = document.activeElement;

        if (e.shiftKey) {
          if (!panel.contains(active) || active === first || active === panel) {
            e.preventDefault();
            last.focus();
          }
        } else if (!panel.contains(active) || active === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    lockBodyScroll();

    return () => {
      const idx = openModalStack.lastIndexOf(token);
      if (idx !== -1) openModalStack.splice(idx, 1);
      if (typeof document !== 'undefined') {
        if (openModalStack.length === 0) {
          delete document.documentElement.dataset.openDialog;
        }
        window.dispatchEvent(new Event('selaras:overlay-change'));
      }

      document.removeEventListener('keydown', handleKeyDown);
      unlockBodyScroll();
      if (prevFocus && prevFocus.isConnected && typeof prevFocus.focus === 'function') {
        prevFocus.focus();
      } else {
        const fallback = document.querySelector('main h1, main');
        if (fallback && typeof fallback.focus === 'function') {
          if (!fallback.hasAttribute('tabindex')) {
            fallback.setAttribute('tabindex', '-1');
          }
          fallback.focus();
        }
      }
    };
  }, [open]);

  if (!mounted) return null;

  const isOpenState = state === 'open';
  const backdropMotionClass = isDrawer
    ? `transition-opacity duration-[210ms] ease-[var(--ease-out)] ${isOpenState ? 'opacity-100' : 'opacity-0'}`
    : `transition-opacity duration-[160ms] ease-[var(--ease-out)] ${isOpenState ? 'opacity-100' : 'opacity-0'}`;

  const panelMotionClass = isDrawer
    ? `transition-transform duration-[210ms] ease-[var(--ease-drawer)] ${
        isOpenState
          ? 'translate-y-0 sm:translate-x-0'
          : 'translate-y-full sm:translate-y-0 sm:translate-x-full'
      }`
    : `transition-[transform,opacity] duration-[160ms] ease-[var(--ease-out)] ${
        isOpenState
          ? 'opacity-100 scale-100 translate-y-0'
          : 'opacity-0 scale-[0.96] translate-y-1.5'
      }`;

  const modalNode = (
    <div
      className={`fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[2px] print:hidden ${
        isDrawer ? 'items-end justify-end sm:items-stretch' : 'items-end justify-center sm:items-center sm:p-4'
      } ${backdropMotionClass} ${!open ? 'pointer-events-none' : ''}`}
      onMouseDown={(e) => {
        if (open && e.target === e.currentTarget) onClose();
      }}
      role="dialog"
      aria-modal="true"
      aria-labelledby={titleId}
    >
      <div
        ref={panelRef}
        tabIndex={-1}
        className={`flex w-full flex-col bg-white text-[#1F1F1F] shadow-2xl outline-none dark:bg-[#191918] dark:text-[#F4F4F0] ${
          isDrawer
            ? 'max-h-[92dvh] rounded-t-2xl sm:h-full sm:max-h-full sm:max-w-xl sm:rounded-none sm:rounded-l-2xl'
            : `max-h-[90dvh] rounded-t-2xl sm:rounded-2xl ${maxWidth}`
        } ${panelMotionClass}`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200/80 px-4 py-3.5 sm:px-5 sm:py-4 dark:border-neutral-800">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="[overflow-wrap:anywhere] text-base font-semibold leading-snug text-[#1F1F1F] dark:text-[#F6F7ED]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 [overflow-wrap:anywhere] text-xs text-neutral-600 dark:text-neutral-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-11 min-w-11 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition-[background-color,color,transform] duration-150 hover:bg-[#F4F4F4] hover:text-[#1F1F1F] active:scale-[0.96] dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
            aria-label="Tutup panel"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div
          className="flex-1 overflow-y-auto overscroll-contain scroll-pb-24 px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-5 sm:pb-5"
          onFocusCapture={(e) => {
            const tag = e.target?.tagName;
            if (tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT') {
              window.setTimeout(() => {
                e.target?.scrollIntoView?.({ behavior: 'smooth', block: 'nearest' });
              }, 120);
            }
          }}
        >
          {children}
        </div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

const HOLD_CONFIRM_MS = 1100;

function HoldToConfirmButton({ variant = 'danger', label, onComplete }) {
  const [holding, setHolding] = useState(false);
  const timerRef = useRef(null);
  const completedRef = useRef(false);

  const cancelHold = () => {
    if (timerRef.current) {
      window.clearTimeout(timerRef.current);
      timerRef.current = null;
    }
    setHolding(false);
  };

  useEffect(() => () => cancelHold(), []);

  const startHold = () => {
    if (completedRef.current) return;
    if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) {
      completedRef.current = true;
      onComplete();
      return;
    }
    cancelHold();
    setHolding(true);
    timerRef.current = window.setTimeout(() => {
      timerRef.current = null;
      completedRef.current = true;
      setHolding(false);
      onComplete();
    }, HOLD_CONFIRM_MS);
  };

  const isDanger = variant === 'danger';
  const baseClass = isDanger
    ? 'bg-[#BE123C]/90 text-white hover:bg-[#9F1239] dark:bg-rose-600/90 dark:hover:bg-rose-500'
    : 'bg-[#1F1F1F]/90 text-white hover:bg-[#333333] dark:bg-[#F6F7ED]/90 dark:text-[#1F1F1F] dark:hover:bg-[#E5E6DA]';
  const fillClass = isDanger
    ? 'bg-[#881337] dark:bg-rose-400/45'
    : 'bg-black/35 dark:bg-black/20';

  return (
    <button
      type="button"
      onPointerDown={(e) => {
        if (e.button !== 0) return;
        startHold();
      }}
      onPointerUp={cancelHold}
      onPointerLeave={cancelHold}
      onPointerCancel={cancelHold}
      onKeyDown={(e) => {
        if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) {
          e.preventDefault();
          startHold();
        }
      }}
      onKeyUp={(e) => {
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          cancelHold();
        }
      }}
      onBlur={cancelHold}
      aria-label={`Tahan 1 detik untuk ${label}`}
      className={`relative inline-flex min-h-11 select-none items-center justify-center overflow-hidden rounded-xl px-4 py-2 text-sm font-medium transition-transform duration-150 active:scale-[0.985] cursor-pointer ${baseClass}`}
    >
      <span
        aria-hidden="true"
        className={`pointer-events-none absolute inset-0 origin-left ${fillClass}`}
        style={{
          transform: holding ? 'scaleX(1)' : 'scaleX(0)',
          transition: holding
            ? `transform ${HOLD_CONFIRM_MS}ms linear`
            : 'transform 200ms var(--ease-out)',
        }}
      />
      <span className="relative z-10 flex items-center gap-2">
        <span>{holding ? 'Tahan terus...' : `Tahan · ${label}`}</span>
      </span>
    </button>
  );
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  children,
  cancelLabel = 'Batal',
  confirmLabel = 'Ya, Lanjutkan',
  confirmVariant = 'primary',
  holdToConfirm = confirmVariant === 'danger',
}) {
  const handleConfirmed = () => {
    onConfirm();
    onClose();
  };

  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      {message && (
        <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{message}</p>
      )}
      {children}
      {holdToConfirm && (
        <p className="mt-2.5 text-[11px] text-neutral-500 dark:text-neutral-400">
          Tekan dan tahan tombol konfirmasi (atau tahan Enter/Spasi) selama 1 detik untuk mencegah klik tidak sengaja.
        </p>
      )}
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          {cancelLabel}
        </Button>
        {holdToConfirm ? (
          <HoldToConfirmButton
            key={open ? 'open' : 'closed'}
            variant={confirmVariant}
            label={confirmLabel}
            onComplete={handleConfirmed}
          />
        ) : (
          <Button variant={confirmVariant} onClick={handleConfirmed}>
            {confirmLabel}
          </Button>
        )}
      </div>
    </Modal>
  );
}
