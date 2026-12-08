import { useEffect, useState } from 'react';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Manages mount + CSS enter/exit state machine for modals, drawers, and popovers.
 * Rapid open -> close -> open interruptions cleanly cancel pending unmount timers.
 *
 * @param {boolean} open
 * @param {number} [exitDurationMs=200]
 * @returns {{ mounted: boolean, state: 'open' | 'closed' }}
 */
export function usePresence(open, exitDurationMs = 200) {
  const [isPresent, setIsPresent] = useState(Boolean(open));
  const [isEntered, setIsEntered] = useState(() => Boolean(open) && prefersReducedMotion());

  if (open && !isPresent) {
    setIsPresent(true);
  }

  useEffect(() => {
    const reduced = prefersReducedMotion();

    if (open) {
      if (reduced) {
        setIsEntered(true);
        return undefined;
      }

      let raf2 = 0;
      const raf1 = window.requestAnimationFrame(() => {
        raf2 = window.requestAnimationFrame(() => {
          setIsEntered(true);
        });
      });

      return () => {
        window.cancelAnimationFrame(raf1);
        if (raf2) window.cancelAnimationFrame(raf2);
      };
    }

    setIsEntered(false);

    if (reduced || exitDurationMs <= 0) {
      setIsPresent(false);
      return undefined;
    }

    const timerId = window.setTimeout(() => {
      setIsPresent(false);
    }, exitDurationMs);

    return () => {
      window.clearTimeout(timerId);
    };
  }, [open, exitDurationMs]);

  const reduced = prefersReducedMotion();
  const mounted = Boolean(open || isPresent);
  const state = open && (isEntered || reduced) ? 'open' : 'closed';

  return { mounted, state };
}
