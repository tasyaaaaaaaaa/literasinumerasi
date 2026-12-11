import { useEffect, useRef } from 'react';

interface ConfettiBurstProps {
  active: boolean;
}

interface ConfettiPiece {
  x: number;
  y: number;
  vx: number;
  vy: number;
  w: number;
  h: number;
  rot: number;
  vrot: number;
  tilt: number;
  vtilt: number;
  color: string;
  alpha: number;
}

const COLORS = ['#FBBF24', '#EF4444', '#3B82F6', '#10B981', '#FDE68A', '#FFFFFF', '#FB923C'];
const COUNT = 110;

/**
 * Full-viewport non-interactive Canvas2D confetti burst with pooled particles.
 * Respects prefers-reduced-motion automatically.
 */
export function ConfettiBurst({ active }: ConfettiBurstProps) {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!active) return;
    if (
      typeof window !== 'undefined' &&
      window.matchMedia?.('(prefers-reduced-motion: reduce)').matches
    ) {
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let w = window.innerWidth;
    let h = window.innerHeight;
    canvas.width = Math.floor(w * dpr);
    canvas.height = Math.floor(h * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const onResize = () => {
      w = window.innerWidth;
      h = window.innerHeight;
      canvas.width = Math.floor(w * dpr);
      canvas.height = Math.floor(h * dpr);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    window.addEventListener('resize', onResize);

    // Pre-allocate dual side-cannon + top-shower confetti burst
    const pieces: ConfettiPiece[] = Array.from({ length: COUNT }, (_, i) => {
      const mode = i % 3;
      if (mode === 0) {
        // Left cannon
        return {
          x: w * 0.14,
          y: h * 0.68,
          vx: 190 + Math.random() * 340,
          vy: -(380 + Math.random() * 360),
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          tilt: Math.random() * Math.PI,
          vtilt: 5 + Math.random() * 7,
          color: COLORS[i % COLORS.length],
          alpha: 1,
        };
      }
      if (mode === 1) {
        // Right cannon
        return {
          x: w * 0.86,
          y: h * 0.68,
          vx: -(190 + Math.random() * 340),
          vy: -(380 + Math.random() * 360),
          w: 7 + Math.random() * 6,
          h: 4 + Math.random() * 4,
          rot: Math.random() * Math.PI * 2,
          vrot: (Math.random() - 0.5) * 10,
          tilt: Math.random() * Math.PI,
          vtilt: 5 + Math.random() * 7,
          color: COLORS[i % COLORS.length],
          alpha: 1,
        };
      }
      // Gentle upper crown shower
      return {
        x: w * (0.2 + Math.random() * 0.6),
        y: -20 - Math.random() * 140,
        vx: (Math.random() - 0.5) * 120,
        vy: 80 + Math.random() * 150,
        w: 7 + Math.random() * 6,
        h: 4 + Math.random() * 4,
        rot: Math.random() * Math.PI * 2,
        vrot: (Math.random() - 0.5) * 8,
        tilt: Math.random() * Math.PI,
        vtilt: 4 + Math.random() * 6,
        color: COLORS[i % COLORS.length],
        alpha: 1,
      };
    });

    let rafId = 0;
    let elapsed = 0;
    let lastTs = performance.now();

    const frame = (ts: number) => {
      const dt = Math.min(Math.max((ts - lastTs) / 1000, 0), 0.05);
      lastTs = ts;
      elapsed += dt;

      ctx.clearRect(0, 0, w, h);

      let alive = false;
      for (const p of pieces) {
        p.vy += 520 * dt;
        p.vx *= 0.992;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vrot * dt;
        p.tilt += p.vtilt * dt;

        if (elapsed > 2.8) {
          p.alpha = Math.max(0, p.alpha - dt * 0.75);
        }

        if (p.alpha > 0.02 && p.y < h + 40) {
          alive = true;
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot);
          ctx.scale(1, Math.cos(p.tilt));
          ctx.fillStyle = p.color;
          ctx.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
          ctx.restore();
        }
      }

      if (alive && elapsed < 5.2) {
        rafId = requestAnimationFrame(frame);
      } else {
        ctx.clearRect(0, 0, w, h);
      }
    };

    rafId = requestAnimationFrame(frame);
    return () => {
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', onResize);
    };
  }, [active]);

  if (!active) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="fixed inset-0 z-[60] pointer-events-none"
    />
  );
}
