import { useEffect, useRef } from "react";

interface Flake {
  x: number;
  y: number;
  r: number;
  vy: number;
  vx: number;
  phase: number;
  alpha: number;
  blur: number;
}

/**
 * Full-screen realistic winter snowfall canvas overlay for public storefront pages.
 */
export function SnowfallOverlay({
  enabled,
  contained = false,
}: {
  enabled: boolean;
  contained?: boolean;
}) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    let rafId = 0;
    let width = window.innerWidth;
    let height = window.innerHeight;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    const resize = () => {
      if (contained && canvas.parentElement) {
        const rect = canvas.parentElement.getBoundingClientRect();
        width = Math.max(200, Math.floor(rect.width));
        height = Math.max(160, Math.floor(rect.height));
      } else {
        width = window.innerWidth;
        height = window.innerHeight;
      }
      canvas.width = Math.floor(width * dpr);
      canvas.height = Math.floor(height * dpr);
      canvas.style.width = `${width}px`;
      canvas.style.height = `${height}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const flakeCount = contained ? 45 : width < 640 ? 55 : 95;
    const makeFlake = (randomY: boolean): Flake => {
      const depth = 0.35 + Math.random() * 0.65;
      return {
        x: Math.random() * width,
        y: randomY ? Math.random() * height : -12 - Math.random() * 40,
        r: 1.4 + depth * 2.8,
        vy: 0.45 + depth * 1.15,
        vx: (Math.random() - 0.5) * 0.35,
        phase: Math.random() * Math.PI * 2,
        alpha: 0.35 + depth * 0.55,
        blur: depth < 0.55 ? 1.5 : 0,
      };
    };

    const flakes: Flake[] = Array.from({ length: flakeCount }, () => makeFlake(true));

    let mouseX = -9999;
    let mouseY = -9999;
    let windTarget = 0;
    let windCurrent = 0;

    const onPointerMove = (e: PointerEvent) => {
      let cx = e.clientX;
      let cy = e.clientY;
      if (contained && canvas.parentElement) {
        const rect = canvas.parentElement.getBoundingClientRect();
        cx = e.clientX - rect.left;
        cy = e.clientY - rect.top;
      }
      const dx = cx - mouseX;
      if (mouseX > -9000) {
        windTarget = Math.max(-1.4, Math.min(1.4, dx * 0.035));
      }
      mouseX = cx;
      mouseY = cy;
    };

    window.addEventListener("resize", resize);
    window.addEventListener("pointermove", onPointerMove, { passive: true });
    const ro =
      contained && canvas.parentElement && typeof ResizeObserver !== "undefined"
        ? new ResizeObserver(() => resize())
        : null;
    if (ro && canvas.parentElement) {
      ro.observe(canvas.parentElement);
    }

    let tick = 0;
    const render = () => {
      tick += 0.016;
      windCurrent += (windTarget - windCurrent) * 0.04;
      windTarget *= 0.96;

      ctx.clearRect(0, 0, width, height);

      for (let i = 0; i < flakes.length; i++) {
        const f = flakes[i]!;
        const sway = Math.sin(tick * 1.3 + f.phase) * 0.42;

        // Subtle local air push near mouse cursor
        let pushX = 0;
        const dx = f.x - mouseX;
        const dy = f.y - mouseY;
        const distSq = dx * dx + dy * dy;
        if (distSq < 9000 && distSq > 1) {
          const dist = Math.sqrt(distSq);
          pushX = (dx / dist) * ((95 - dist) / 95) * 1.4;
        }

        f.x += f.vx + sway + windCurrent * (f.r / 4) + pushX;
        f.y += f.vy;

        if (f.x > width + 10) f.x = -10;
        if (f.x < -10) f.x = width + 10;
        if (f.y > height + 10) {
          flakes[i] = makeFlake(false);
          continue;
        }

        const grad = ctx.createRadialGradient(f.x, f.y, 0, f.x, f.y, f.r * 1.5);
        grad.addColorStop(0, `rgba(255, 255, 255, ${f.alpha})`);
        grad.addColorStop(0.55, `rgba(232, 244, 255, ${f.alpha * 0.65})`);
        grad.addColorStop(1, "rgba(255, 255, 255, 0)");

        ctx.fillStyle = grad;
        ctx.beginPath();
        ctx.arc(f.x, f.y, f.r * 1.5, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("resize", resize);
      window.removeEventListener("pointermove", onPointerMove);
      ro?.disconnect();
    };
  }, [enabled, contained]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className={
        contained
          ? "pointer-events-none absolute inset-0 z-20"
          : "pointer-events-none fixed inset-0 z-40"
      }
    />
  );
}
