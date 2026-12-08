import { useEffect, useRef } from 'react';

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

function formatNumber(val, decimals, prefix, suffix) {
  const numStr = decimals > 0 ? val.toFixed(decimals) : String(Math.round(val));
  return `${prefix}${numStr}${suffix}`;
}

/**
 * Animates a numeric DOM textContent via requestAnimationFrame with zero React setState per frame.
 * Writes final value immediately when prefers-reduced-motion is enabled.
 *
 * @param {number} targetValue
 * @param {{ duration?: number, suffix?: string, prefix?: string }} [options]
 * @returns {import('react').RefObject<HTMLElement | null>}
 */
export function useCountUpRef(targetValue, { duration = 420, suffix = '', prefix = '' } = {}) {
  const nodeRef = useRef(null);
  const currentValueRef = useRef(0);
  const hasMountedRef = useRef(false);

  useEffect(() => {
    const el = nodeRef.current;
    const target = Number.isFinite(Number(targetValue)) ? Number(targetValue) : 0;
    const decimals = Number.isInteger(target) ? 0 : 1;

    if (!el) {
      currentValueRef.current = target;
      hasMountedRef.current = true;
      return undefined;
    }

    if (prefersReducedMotion() || duration <= 0) {
      currentValueRef.current = target;
      hasMountedRef.current = true;
      el.textContent = formatNumber(target, decimals, prefix, suffix);
      return undefined;
    }

    const from = hasMountedRef.current ? currentValueRef.current : 0;
    hasMountedRef.current = true;

    if (Math.abs(target - from) < 0.001) {
      currentValueRef.current = target;
      el.textContent = formatNumber(target, decimals, prefix, suffix);
      return undefined;
    }

    let rafId = 0;
    let startTime = null;

    const tick = (timestamp) => {
      if (startTime === null) startTime = timestamp;
      const elapsed = timestamp - startTime;
      const progress = Math.min(1, elapsed / duration);
      // Quartic ease-out for crisp editorial deceleration
      const eased = 1 - Math.pow(1 - progress, 4);
      const nextVal = from + (target - from) * eased;
      currentValueRef.current = nextVal;

      if (nodeRef.current) {
        nodeRef.current.textContent = formatNumber(nextVal, decimals, prefix, suffix);
      }

      if (progress < 1) {
        rafId = window.requestAnimationFrame(tick);
      } else {
        currentValueRef.current = target;
        if (nodeRef.current) {
          nodeRef.current.textContent = formatNumber(target, decimals, prefix, suffix);
        }
      }
    };

    el.textContent = formatNumber(from, decimals, prefix, suffix);
    rafId = window.requestAnimationFrame(tick);

    return () => {
      if (rafId) window.cancelAnimationFrame(rafId);
    };
  }, [targetValue, duration, suffix, prefix]);

  return nodeRef;
}
