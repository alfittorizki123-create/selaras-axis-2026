import { useEffect, useRef } from 'react';
import { ArrowRightLeft, CheckCircle2, RotateCcw, X } from 'lucide-react';
import { Button } from '../ui/Primitives.jsx';

/**
 * Floating Glass Toolbar dengan pratinjau Multi-Selection Stacking
 * saat pengguna memilih satu atau lebih tugas pada halaman Semua Tugas.
 */
export function TaskFloatingToolbar({
  selectedTasks = [],
  members = [],
  isLead = false,
  onBatchComplete,
  onBatchActivate,
  onBatchReassign,
  onClear,
}) {
  const count = selectedTasks.length;
  const barRef = useRef(null);

  useEffect(() => {
    if (typeof document === 'undefined' || count === 0) return undefined;
    const syncOffset = () => {
      const el = barRef.current;
      if (el) {
        // Gunakan offsetHeight agar bebas dari transform translateY saat animasi masuk
        const barHeight = Math.ceil(el.offsetHeight || el.getBoundingClientRect().height);
        const offsetPx = Math.max(104, barHeight + 28);
        document.documentElement.style.setProperty(
          '--selaras-floating-toolbar-offset',
          `${offsetPx}px`
        );
      }
      document.documentElement.dataset.floatingToolbar = 'true';
      window.dispatchEvent(new Event('selaras:overlay-change'));
    };

    syncOffset();
    const rafId = window.requestAnimationFrame(syncOffset);
    let ro = null;
    if (typeof ResizeObserver === 'function' && barRef.current) {
      ro = new ResizeObserver(syncOffset);
      ro.observe(barRef.current);
    }
    window.addEventListener('resize', syncOffset);
    return () => {
      window.cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.removeEventListener('resize', syncOffset);
      delete document.documentElement.dataset.floatingToolbar;
      document.documentElement.style.removeProperty('--selaras-floating-toolbar-offset');
      window.dispatchEvent(new Event('selaras:overlay-change'));
    };
  }, [count > 0]);

  if (count === 0) return null;

  const hasActive = selectedTasks.some((t) => t.status !== 'done');
  const hasDone = selectedTasks.some((t) => t.status === 'done');
  const stackCards = selectedTasks.slice(0, 3);

  return (
    <div
      role="region"
      data-floating-toolbar="true"
      aria-label="Toolbar aksi massal tugas terpilih"
      className="pointer-events-none fixed inset-x-0 bottom-[calc(1rem+env(safe-area-inset-bottom))] z-40 flex justify-center px-4 sm:bottom-5 print:hidden"
    >
      <div
        ref={barRef}
        className="animate-toolbar-in pointer-events-auto flex max-w-full flex-wrap items-center gap-2.5 rounded-2xl border border-neutral-200/90 bg-white/92 px-3.5 py-2.5 shadow-[0_18px_40px_-14px_rgba(31,31,31,0.28)] backdrop-blur-md dark:border-neutral-700/80 dark:bg-[#191918]/92 dark:shadow-[0_18px_44px_-12px_rgba(0,0,0,0.75)]"
      >
        {/* Multi-Selection Stacked Card Preview */}
        <div className="flex items-center gap-2.5 pr-1">
          <div className="relative flex h-8 w-9 items-center justify-center" aria-hidden="true">
            {stackCards.map((item, idx) => {
              const rotations =
                stackCards.length === 1
                  ? ['0deg']
                  : stackCards.length === 2
                    ? ['-6deg', '4deg']
                    : ['-9deg', '0deg', '8deg'];
              const offsets =
                stackCards.length === 1
                  ? [0]
                  : stackCards.length === 2
                    ? [-2, 2]
                    : [-4, 0, 4];
              return (
                <span
                  key={item.id}
                  style={{
                    transform: `translateX(${offsets[idx]}px) rotate(${rotations[idx]})`,
                    zIndex: idx + 1,
                  }}
                  className="absolute h-6 w-5 rounded-md border border-[#1F1F1F]/20 bg-[#F6F7ED] shadow-xs transition-transform duration-200 ease-[var(--ease-out)] dark:border-[#F6F7ED]/25 dark:bg-[#252620]"
                />
              );
            })}
            <span className="relative z-10 inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-[#1F1F1F] px-1.5 font-mono text-[10px] font-bold text-[#E9F9A2] tabular-nums dark:bg-[#E9F9A2] dark:text-[#1F1F1F]">
              {count}
            </span>
          </div>

          <div className="leading-tight">
            <p className="text-xs font-semibold text-[#1F1F1F] dark:text-[#F6F7ED]">
              {count} tugas dipilih
            </p>
            <p className="hidden text-[10.5px] text-neutral-500 sm:block dark:text-neutral-400">
              Tekan Esc untuk batal
            </p>
          </div>
        </div>

        <span
          aria-hidden="true"
          className="hidden h-6 w-px bg-neutral-200 sm:inline-block dark:bg-neutral-700"
        />

        {/* Aksi Massal */}
        <div className="flex flex-wrap items-center gap-1.5">
          {hasActive && (
            <Button
              size="sm"
              variant="primary"
              onClick={(e) => onBatchComplete(e)}
            >
              <CheckCircle2 className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Tandai Selesai</span>
            </Button>
          )}

          {hasDone && (
            <Button
              size="sm"
              variant="secondary"
              onClick={onBatchActivate}
            >
              <RotateCcw className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Buka Kembali</span>
            </Button>
          )}

          {isLead && hasActive && members.length > 1 && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() => onBatchReassign?.()}
              aria-label="Alihkan semua tugas terpilih ke anggota"
            >
              <ArrowRightLeft className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Alihkan...</span>
            </Button>
          )}

          <button
            type="button"
            onClick={onClear}
            aria-label="Batalkan semua pilihan tugas"
            title="Batal pilih (Esc)"
            className="inline-flex h-9 w-9 items-center justify-center rounded-xl text-neutral-500 transition hover:bg-[#F4F4F4] hover:text-[#1F1F1F] dark:text-neutral-400 dark:hover:bg-[#242422] dark:hover:text-[#F6F7ED] cursor-pointer"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
}
