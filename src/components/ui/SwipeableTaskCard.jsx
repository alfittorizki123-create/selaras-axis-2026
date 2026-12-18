import { useRef, useState } from 'react';
import { CheckCircle2, Eye, RotateCcw } from 'lucide-react';

const SWIPE_THRESHOLD = 72;
const MAX_OFFSET = 104;

/**
 * Pembungkus kartu tugas dengan gestur swipe horizontal khusus perangkat sentuh (touch).
 * - Geser kanan (>= 72px): ubah status selesai / aktif (jika canManage)
 * - Geser kiri (<= -72px): buka laci detail tugas
 * Tidak mengintervensi mouse/desktop agar drag-and-drop Kanban tetap 100% mulus.
 */
export function SwipeableTaskCard({
  canManage = false,
  isDone = false,
  onToggleStatus,
  onOpenDetail,
  children,
}) {
  const [offsetX, setOffsetX] = useState(0);
  const [isDragging, setIsDragging] = useState(false);

  const startRef = useRef({ x: 0, y: 0, locked: null, active: false });

  const handleTouchStart = (e) => {
    if (e.touches.length !== 1) return;
    const touch = e.touches[0];
    startRef.current = {
      x: touch.clientX,
      y: touch.clientY,
      locked: null,
      active: true,
    };
  };

  const handleTouchMove = (e) => {
    const state = startRef.current;
    if (!state.active || e.touches.length !== 1) return;
    const touch = e.touches[0];
    const dx = touch.clientX - state.x;
    const dy = touch.clientY - state.y;

    if (state.locked === null) {
      if (Math.abs(dx) < 10 && Math.abs(dy) < 10) return;
      state.locked = Math.abs(dx) > Math.abs(dy) * 1.25 ? 'horizontal' : 'vertical';
    }

    if (state.locked !== 'horizontal') return;

    // Jika tidak punya izin ubah status, redam geser ke kanan
    if (dx > 0 && !canManage) {
      setOffsetX(Math.min(18, dx * 0.2));
      return;
    }

    setIsDragging(true);
    const clamped = Math.max(-MAX_OFFSET, Math.min(MAX_OFFSET, dx));
    setOffsetX(clamped);
  };

  const handleTouchEnd = (e) => {
    const state = startRef.current;
    if (!state.active) return;
    state.active = false;
    setIsDragging(false);

    const finalX = offsetX;
    setOffsetX(0);

    if (state.locked !== 'horizontal') return;

    if (finalX >= SWIPE_THRESHOLD && canManage) {
      const touch = e.changedTouches?.[0];
      onToggleStatus?.(
        touch ? { clientX: touch.clientX, clientY: touch.clientY } : null
      );
    } else if (finalX <= -SWIPE_THRESHOLD) {
      onOpenDetail?.();
    }
  };

  const rightActive = offsetX >= SWIPE_THRESHOLD && canManage;
  const leftActive = offsetX <= -SWIPE_THRESHOLD;
  const showBackdrop = Math.abs(offsetX) > 4;

  return (
    <div
      className="relative overflow-hidden rounded-2xl"
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onTouchCancel={handleTouchEnd}
    >
      {showBackdrop && (
        <div
          aria-hidden="true"
          className={`pointer-events-none absolute inset-0 flex items-center justify-between rounded-2xl px-4 transition-colors duration-150 ${
            offsetX > 0
              ? rightActive
                ? 'bg-[#DCFCE7] text-[#15803D] dark:bg-emerald-950/75 dark:text-emerald-300'
                : 'bg-[#F0FDF4] text-emerald-700/80 dark:bg-emerald-950/40 dark:text-emerald-400/80'
              : leftActive
                ? 'bg-[#1F1F1F] text-[#F6F7ED] dark:bg-[#F6F7ED] dark:text-[#1F1F1F]'
                : 'bg-[#ECECE8] text-neutral-700 dark:bg-[#242422] dark:text-neutral-200'
          }`}
        >
          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-transform duration-150 ${
              offsetX > 0 ? 'opacity-100' : 'opacity-0'
            } ${rightActive ? 'scale-105' : 'scale-95'}`}
          >
            {isDone ? (
              <>
                <RotateCcw className="h-4 w-4" />
                <span>Aktifkan</span>
              </>
            ) : (
              <>
                <CheckCircle2 className="h-4 w-4" />
                <span>Selesai</span>
              </>
            )}
          </span>

          <span
            className={`inline-flex items-center gap-1.5 text-xs font-semibold transition-transform duration-150 ${
              offsetX < 0 ? 'opacity-100' : 'opacity-0'
            } ${leftActive ? 'scale-105' : 'scale-95'}`}
          >
            <span>Detail</span>
            <Eye className="h-4 w-4" />
          </span>
        </div>
      )}

      <div
        style={{
          transform: offsetX !== 0 ? `translate3d(${offsetX}px, 0, 0)` : undefined,
          transition: isDragging ? 'none' : 'transform 220ms var(--ease-out)',
        }}
      >
        {children}
      </div>
    </div>
  );
}
