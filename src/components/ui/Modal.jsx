import { useEffect, useId, useRef } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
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

    const prevFocus = document.activeElement;
    panelRef.current?.focus();

    const handleKeyDown = (e) => {
      if (openModalStack[openModalStack.length - 1] !== token) return;

      if (e.key === 'Escape') {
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
    document.body.style.overflow = 'hidden';

    return () => {
      const idx = openModalStack.lastIndexOf(token);
      if (idx !== -1) openModalStack.splice(idx, 1);

      document.removeEventListener('keydown', handleKeyDown);
      if (openModalStack.length === 0) {
        document.body.style.overflow = '';
      }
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

  if (!open) return null;

  const isDrawer = variant === 'drawer';

  const modalNode = (
    <div
      className={`fixed inset-0 z-50 flex bg-black/50 backdrop-blur-[2px] print:hidden ${
        isDrawer ? 'items-end justify-end sm:items-stretch' : 'items-end justify-center sm:items-center sm:p-4'
      }`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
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
        }`}
      >
        <div className="flex items-start justify-between gap-3 border-b border-neutral-200/80 px-5 py-4 dark:border-neutral-800">
          <div className="min-w-0">
            <h2
              id={titleId}
              className="text-base font-semibold leading-snug text-[#1F1F1F] dark:text-[#F6F7ED]"
            >
              {title}
            </h2>
            {subtitle && (
              <p className="mt-0.5 text-xs text-neutral-500 dark:text-neutral-400">{subtitle}</p>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex min-h-10 min-w-10 shrink-0 items-center justify-center rounded-xl text-neutral-500 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
            aria-label="Tutup panel"
          >
            <X className="h-5 w-5" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-5 py-4">{children}</div>
      </div>
    </div>
  );

  return typeof document !== 'undefined' ? createPortal(modalNode, document.body) : modalNode;
}

export function ConfirmDialog({
  open,
  onClose,
  onConfirm,
  title,
  message,
  confirmLabel = 'Ya, Lanjutkan',
  confirmVariant = 'primary',
}) {
  return (
    <Modal open={open} onClose={onClose} title={title} maxWidth="max-w-md">
      <p className="text-sm leading-relaxed text-neutral-600 dark:text-neutral-300">{message}</p>
      <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <Button variant="secondary" onClick={onClose}>
          Batal
        </Button>
        <Button
          variant={confirmVariant}
          onClick={() => {
            onConfirm();
            onClose();
          }}
        >
          {confirmLabel}
        </Button>
      </div>
    </Modal>
  );
}
