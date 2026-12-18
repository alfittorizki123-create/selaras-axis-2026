/**
 * Editorial micro-particle burst saat tugas selesai atau progres mencapai 100%.
 * Menggunakan single transient <canvas> 60fps, zero dependency, dan otomatis nonaktif
 * saat pengguna mengaktifkan prefers-reduced-motion.
 */
export function spawnCompletionBurst(origin = null) {
  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches) return;

  let originX = window.innerWidth * 0.5;
  let originY = window.innerHeight * 0.32;

  if (origin && typeof origin.clientX === 'number' && typeof origin.clientY === 'number') {
    originX = origin.clientX;
    originY = origin.clientY;
  } else if (origin?.currentTarget && typeof origin.currentTarget.getBoundingClientRect === 'function') {
    const rect = origin.currentTarget.getBoundingClientRect();
    originX = rect.left + rect.width / 2;
    originY = rect.top + rect.height / 2;
  }

  const isDark = document.documentElement.classList.contains('dark');
  const palette = isDark
    ? ['#E9F9A2', '#F6F7ED', '#4ADE80', '#A3E635']
    : ['#1F1F1F', '#E9F9A2', '#16A34A', '#65A30D'];

  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const canvas = document.createElement('canvas');
  canvas.width = Math.floor(window.innerWidth * dpr);
  canvas.height = Math.floor(window.innerHeight * dpr);
  canvas.style.cssText =
    'position:fixed;inset:0;width:100vw;height:100vh;pointer-events:none;z-index:9998;';
  canvas.setAttribute('aria-hidden', 'true');
  document.body.appendChild(canvas);

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    canvas.remove();
    return;
  }
  ctx.scale(dpr, dpr);

  const COUNT = 18;
  const particles = Array.from({ length: COUNT }, (_, i) => {
    const angle = (Math.PI * 2 * i) / COUNT + (Math.random() - 0.5) * 0.45;
    const speed = 2.4 + Math.random() * 4.2;
    return {
      x: originX,
      y: originY,
      vx: Math.cos(angle) * speed,
      vy: Math.sin(angle) * speed - 1.8,
      size: 2.5 + Math.random() * 3,
      shape: i % 3 === 0 ? 'pill' : 'dot',
      rotation: Math.random() * Math.PI,
      vr: (Math.random() - 0.5) * 0.16,
      color: palette[i % palette.length],
    };
  });

  const DURATION_MS = 640;
  const startTime = performance.now();

  const tick = (now) => {
    const elapsed = now - startTime;
    const progress = Math.min(1, elapsed / DURATION_MS);

    ctx.clearRect(0, 0, window.innerWidth, window.innerHeight);

    const alpha = progress < 0.25 ? 1 : 1 - (progress - 0.25) / 0.75;
    for (const p of particles) {
      p.vx *= 0.965;
      p.vy = p.vy * 0.965 + 0.14;
      p.x += p.vx;
      p.y += p.vy;
      p.rotation += p.vr;

      ctx.save();
      ctx.globalAlpha = Math.max(0, alpha);
      ctx.translate(p.x, p.y);
      ctx.rotate(p.rotation);
      ctx.fillStyle = p.color;

      if (p.shape === 'pill') {
        ctx.beginPath();
        ctx.roundRect(-p.size * 1.1, -p.size * 0.42, p.size * 2.2, p.size * 0.84, p.size * 0.42);
        ctx.fill();
      } else {
        ctx.beginPath();
        ctx.arc(0, 0, p.size * 0.58, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    if (progress < 1) {
      window.requestAnimationFrame(tick);
    } else {
      canvas.remove();
    }
  };

  window.requestAnimationFrame(tick);
}
