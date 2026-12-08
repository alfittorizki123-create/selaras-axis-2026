import { flushSync } from 'react-dom';

let activePageVtToken = 0;
let activeThemeVtToken = 0;

function prefersReducedMotion() {
  return (
    typeof window !== 'undefined' &&
    typeof window.matchMedia === 'function' &&
    window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
}

/**
 * Orchestrates a zero-Suspense-flash Native View Transition for page navigation.
 *
 * @param {object} options
 * @param {() => Promise<unknown>} [options.preload] Optional lazy-chunk preloader resolved before snapshot.
 * @param {() => void} options.update Synchronous state update callback committed inside flushSync.
 * @param {'nav-down' | 'nav-up' | 'drill-in'} [options.type='nav-down'] Directional transition preset.
 * @returns {Promise<{ usedViewTransition: boolean }>}
 */
export async function runPageTransition({ preload, update, type = 'nav-down' } = {}) {
  if (typeof preload === 'function') {
    try {
      await preload();
    } catch {
      // Allow React lazy/error boundary handling during update() if chunk load fails
    }
  }

  if (typeof update !== 'function') {
    return { usedViewTransition: false };
  }

  const root = typeof document !== 'undefined' ? document.documentElement : null;
  if (
    !root ||
    prefersReducedMotion() ||
    typeof document.startViewTransition !== 'function' ||
    root.getAttribute('data-vt') === 'theme'
  ) {
    update();
    return { usedViewTransition: false };
  }

  const token = ++activePageVtToken;
  root.setAttribute('data-vt-type', type);

  let didRunUpdate = false;
  const runSyncedUpdate = () => {
    didRunUpdate = true;
    flushSync(() => {
      update();
    });
  };

  let vt = null;
  try {
    vt = document.startViewTransition({
      update: runSyncedUpdate,
      types: [type],
    });
  } catch {
    try {
      vt = document.startViewTransition(runSyncedUpdate);
    } catch {
      if (activePageVtToken === token) {
        root.removeAttribute('data-vt-type');
      }
      if (!didRunUpdate) {
        update();
      }
      return { usedViewTransition: false };
    }
  }

  if (vt && vt.finished && typeof vt.finished.finally === 'function') {
    vt.finished
      .catch(() => {})
      .finally(() => {
        if (activePageVtToken === token) {
          root.removeAttribute('data-vt-type');
        }
      });
  } else if (activePageVtToken === token) {
    root.removeAttribute('data-vt-type');
  }

  return { usedViewTransition: true };
}

function resolveRippleOrigin(event) {
  if (
    event &&
    typeof event.clientX === 'number' &&
    typeof event.clientY === 'number' &&
    (event.clientX !== 0 || event.clientY !== 0)
  ) {
    return { x: event.clientX, y: event.clientY };
  }

  const targetEl =
    (event?.currentTarget && typeof event.currentTarget.getBoundingClientRect === 'function'
      ? event.currentTarget
      : null) ||
    (event?.target && typeof event.target.getBoundingClientRect === 'function'
      ? event.target
      : null) ||
    (typeof document !== 'undefined' ? document.querySelector('[data-theme-toggle]') : null);

  if (targetEl) {
    const rect = targetEl.getBoundingClientRect();
    if (rect.width > 0 || rect.height > 0) {
      return {
        x: rect.left + rect.width / 2,
        y: rect.top + rect.height / 2,
      };
    }
  }

  const fallbackX = typeof window !== 'undefined' ? Math.round(window.innerWidth * 0.9) : 960;
  return { x: fallbackX, y: 32 };
}

/**
 * Runs a full-viewport circular clip-path theme ripple from the trigger coordinates.
 *
 * @param {MouseEvent | KeyboardEvent | { clientX?: number, clientY?: number, currentTarget?: HTMLElement } | null} event
 * @param {() => void} toggleFn Theme toggle callback.
 * @returns {{ usedViewTransition: boolean }}
 */
export function runThemeRippleTransition(event, toggleFn) {
  if (typeof toggleFn !== 'function') {
    return { usedViewTransition: false };
  }

  const root = typeof document !== 'undefined' ? document.documentElement : null;
  if (!root) {
    toggleFn();
    return { usedViewTransition: false };
  }

  const { x, y } = resolveRippleOrigin(event);
  root.style.setProperty('--tx', `${Math.round(x)}px`);
  root.style.setProperty('--ty', `${Math.round(y)}px`);

  if (prefersReducedMotion() || typeof document.startViewTransition !== 'function') {
    toggleFn();
    return { usedViewTransition: false };
  }

  const token = ++activeThemeVtToken;
  const wasDark = root.classList.contains('dark');
  root.removeAttribute('data-vt-type');
  root.setAttribute('data-vt', 'theme');

  let didRunToggle = false;
  try {
    const vt = document.startViewTransition(() => {
      didRunToggle = true;
      flushSync(() => {
        toggleFn();
      });
      // Ensure html.dark flips synchronously inside the View Transition callback
      // even when state.theme syncs via passive useEffect.
      if (root.classList.contains('dark') === wasDark) {
        root.classList.toggle('dark', !wasDark);
      }
    });

    if (vt && vt.finished && typeof vt.finished.finally === 'function') {
      vt.finished
        .catch(() => {})
        .finally(() => {
          if (activeThemeVtToken === token) {
            root.removeAttribute('data-vt');
          }
        });
    } else if (activeThemeVtToken === token) {
      root.removeAttribute('data-vt');
    }

    return { usedViewTransition: true };
  } catch {
    if (activeThemeVtToken === token) {
      root.removeAttribute('data-vt');
    }
    if (!didRunToggle) {
      toggleFn();
    }
    return { usedViewTransition: false };
  }
}
