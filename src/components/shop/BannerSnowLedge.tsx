import { useEffect, useRef } from "react";

interface FallingBall {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  rot: number;
}

interface PuffParticle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  r: number;
  alpha: number;
}

interface LedgeFlake {
  x: number;
  y: number;
  r: number;
  vy: number;
  phase: number;
}

/**
 * Interactive snow accumulation ledge along the top border of the category mini banner.
 * Follows the exact 32px (2rem) rounded top corners, grows an unclipped rolling snowball
 * as you hover/drag across the snow, and drops it off either side with a realistic snow burst.
 */
export function BannerSnowLedge({ enabled }: { enabled: boolean }) {
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (!enabled) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const PAD_X = 48; // Extra space on left & right so falling snowballs never clip
    const LEDGE_Y = 58; // Top border Y inside canvas (room above for large snowballs)
    const CANVAS_H = 260; // Room below for snowballs falling down the side of the banner
    const COL_W = 3;
    const MAX_SNOW = 16;

    let bannerW = canvas.parentElement?.clientWidth || 640;
    let cornerR = bannerW < 460 ? 16 : 32; // Matches rounded-2xl on mobile, rounded-[2rem] on sm+
    let canvasW = bannerW + PAD_X * 2;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    let cols = Math.max(40, Math.floor(bannerW / COL_W));
    let heights = new Float32Array(cols);

    const seedInitialDrift = (arr: Float32Array) => {
      for (let i = 0; i < arr.length; i++) {
        const edgeFade = Math.min(1, i / 8, (arr.length - 1 - i) / 8);
        arr[i] = (4.5 + Math.sin(i * 0.14) * 1.8 + Math.cos(i * 0.05) * 1.2) * edgeFade;
      }
    };
    seedInitialDrift(heights);

    // Exact Y coordinate of the banner's curved top border at banner-local x (0..bannerW)
    const bannerTopAt = (bx: number) => {
      if (bx < cornerR) {
        const dx = cornerR - bx;
        return LEDGE_Y + cornerR - Math.sqrt(Math.max(0, cornerR * cornerR - dx * dx));
      }
      if (bx > bannerW - cornerR) {
        const dx = bx - (bannerW - cornerR);
        return LEDGE_Y + cornerR - Math.sqrt(Math.max(0, cornerR * cornerR - dx * dx));
      }
      return LEDGE_Y;
    };

    const resize = () => {
      const nextBannerW = canvas.parentElement?.clientWidth || 640;
      bannerW = nextBannerW;
      cornerR = bannerW < 460 ? 16 : 32;
      canvasW = bannerW + PAD_X * 2;
      const nextCols = Math.max(40, Math.floor(bannerW / COL_W));
      const nextHeights = new Float32Array(nextCols);
      for (let i = 0; i < nextCols; i++) {
        const oldIdx = Math.min(cols - 1, Math.floor((i / nextCols) * cols));
        nextHeights[i] = heights[oldIdx] ?? 2.5;
      }
      cols = nextCols;
      heights = nextHeights;
      canvas.width = Math.floor(canvasW * dpr);
      canvas.height = Math.floor(CANVAS_H * dpr);
      canvas.style.width = `${canvasW}px`;
      canvas.style.height = `${CANVAS_H}px`;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    };
    resize();

    const ledgeFlakes: LedgeFlake[] = Array.from({ length: 30 }, () => ({
      x: Math.random() * bannerW,
      y: Math.random() * LEDGE_Y,
      r: 1.2 + Math.random() * 1.8,
      vy: 0.4 + Math.random() * 0.65,
      phase: Math.random() * Math.PI * 2,
    }));

    const fallingBalls: FallingBall[] = [];
    const puffs: PuffParticle[] = [];

    const activeBall = {
      visible: false,
      bx: 0, // Banner-local X (0..bannerW)
      r: 5,
      rot: 0,
      lastBx: -1,
      vx: 0,
    };

    const spawnBurst = (cx: number, cy: number, baseR: number) => {
      const count = Math.min(36, Math.max(16, Math.floor(baseR * 1.8)));
      for (let i = 0; i < count; i++) {
        const angle = -Math.PI + Math.random() * Math.PI * 2;
        const speed = 1.1 + Math.random() * 3.8;
        puffs.push({
          x: cx,
          y: cy,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed * 0.7 - 0.9,
          r: 1.6 + Math.random() * 3.2,
          alpha: 0.95,
        });
      }
    };

    const launchFallingBall = (bx: number, vx: number, r: number) => {
      const clampedBx = Math.max(-10, Math.min(bannerW + 10, bx));
      fallingBalls.push({
        x: PAD_X + clampedBx,
        y: bannerTopAt(Math.max(0, Math.min(bannerW, clampedBx))) - r * 0.55,
        vx: vx !== 0 ? vx : clampedBx < bannerW * 0.5 ? -2.4 : 2.4,
        vy: -0.5,
        r,
        rot: activeBall.rot,
      });
      activeBall.visible = false;
      activeBall.r = 5;
      activeBall.lastBx = -1;
    };

    const handleMoveCoords = (clientX: number, clientY: number) => {
      const rect = canvas.getBoundingClientRect();
      const cx = clientX - rect.left;
      const cy = clientY - rect.top;
      const bx = cx - PAD_X;

      if (bx < -8 || bx > bannerW + 8 || cy < 6 || cy > LEDGE_Y + 34) {
        if (activeBall.visible && activeBall.r > 6) {
          launchFallingBall(activeBall.bx, activeBall.vx * 0.75, activeBall.r);
        } else {
          activeBall.visible = false;
          activeBall.lastBx = -1;
        }
        return;
      }

      if (activeBall.lastBx < 0) {
        activeBall.lastBx = bx;
      }
      const dx = bx - activeBall.lastBx;
      activeBall.lastBx = bx;
      activeBall.vx = Math.max(-6, Math.min(6, dx * 0.45));
      activeBall.bx = Math.max(0, Math.min(bannerW, bx));
      activeBall.visible = true;
      activeBall.rot += dx * 0.08;

      // Scoop accumulated snow around cursor; area-based growth so snowball visibly keeps growing
      const colCenter = Math.floor(activeBall.bx / COL_W);
      const scoopRadiusCols = Math.max(4, Math.min(9, Math.floor(activeBall.r * 0.45)));
      let scooped = 0;
      for (let c = colCenter - scoopRadiusCols; c <= colCenter + scoopRadiusCols; c++) {
        if (c >= 0 && c < cols && heights[c]! > 0.5) {
          const take = Math.min(heights[c]! - 0.25, 0.75);
          if (take > 0) {
            heights[c]! -= take;
            scooped += take;
          }
        }
      }
      if (scooped > 0) {
        const maxBallR = bannerW < 460 ? 18 : 28;
        activeBall.r = Math.min(
          maxBallR,
          Math.sqrt(activeBall.r * activeBall.r + scooped * 3.4),
        );
      }

      // Drop off the side when dragged to the curved left or right edge
      if (activeBall.bx <= 18 || activeBall.bx >= bannerW - 18) {
        const edgeDir = activeBall.bx <= 18 ? -2.8 : 2.8;
        launchFallingBall(activeBall.bx, edgeDir, Math.max(6, activeBall.r));
      }
    };

    const onPointerLeave = () => {
      if (activeBall.visible && activeBall.r > 6) {
        launchFallingBall(activeBall.bx, activeBall.vx * 0.75, activeBall.r);
      } else {
        activeBall.visible = false;
        activeBall.lastBx = -1;
      }
    };

    const onPointerMove = (e: PointerEvent) => handleMoveCoords(e.clientX, e.clientY);
    const onTouchMove = (e: TouchEvent) => {
      const t = e.touches[0];
      if (t) handleMoveCoords(t.clientX, t.clientY);
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    window.addEventListener("touchmove", onTouchMove, { passive: true });
    window.addEventListener("touchend", onPointerLeave, { passive: true });
    window.addEventListener("resize", resize);
    const ro =
      typeof ResizeObserver !== "undefined" && canvas.parentElement
        ? new ResizeObserver(() => resize())
        : null;
    if (ro && canvas.parentElement) ro.observe(canvas.parentElement);

    let rafId = 0;
    let tick = 0;

    const drawSnowball = (cx: number, cy: number, br: number, rot: number) => {
      // Fast radial drop shadow (avoids expensive GPU shadowBlur on mobile)
      const shadowGrad = ctx.createRadialGradient(cx, cy + br * 0.25, br * 0.5, cx, cy + br * 0.25, br * 1.35);
      shadowGrad.addColorStop(0, "rgba(10, 22, 48, 0.26)");
      shadowGrad.addColorStop(1, "rgba(10, 22, 48, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.arc(cx, cy + br * 0.25, br * 1.35, 0, Math.PI * 2);
      ctx.fill();

      const grad = ctx.createRadialGradient(cx - br * 0.3, cy - br * 0.3, br * 0.1, cx, cy, br);
      grad.addColorStop(0, "#ffffff");
      grad.addColorStop(0.7, "#eef6ff");
      grad.addColorStop(1, "#c5daf0");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(cx, cy, br, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = "rgba(255,255,255,0.75)";
      for (let k = 0; k < 4; k++) {
        const a = rot + k * 1.57;
        ctx.beginPath();
        ctx.arc(cx + Math.cos(a) * br * 0.45, cy + Math.sin(a) * br * 0.45, br * 0.14, 0, Math.PI * 2);
        ctx.fill();
      }
    };

    const render = () => {
      tick += 0.016;
      ctx.clearRect(0, 0, canvasW, CANVAS_H);

      // 1. Falling flakes landing on the curved top border
      for (let i = 0; i < ledgeFlakes.length; i++) {
        const f = ledgeFlakes[i]!;
        f.x += Math.sin(tick * 1.6 + f.phase) * 0.35;
        f.y += f.vy;

        const col = Math.max(0, Math.min(cols - 1, Math.floor(f.x / COL_W)));
        const surfaceY = bannerTopAt(f.x) - (heights[col] ?? 0);
        if (f.y >= surfaceY) {
          const gain = 0.32 + f.r * 0.09;
          heights[col] = Math.min(MAX_SNOW, (heights[col] ?? 0) + gain);
          if (col > 0) heights[col - 1] = Math.min(MAX_SNOW, (heights[col - 1] ?? 0) + gain * 0.45);
          if (col < cols - 1) heights[col + 1] = Math.min(MAX_SNOW, (heights[col + 1] ?? 0) + gain * 0.45);

          f.x = 10 + Math.random() * (bannerW - 20);
          f.y = 4 + Math.random() * 14;
        }

        ctx.fillStyle = "rgba(255, 255, 255, 0.85)";
        ctx.beginPath();
        ctx.arc(PAD_X + f.x, f.y, f.r, 0, Math.PI * 2);
        ctx.fill();
      }

      // 2. Angle-of-repose snow spreading
      for (let pass = 0; pass < 2; pass++) {
        for (let i = 1; i < cols - 1; i++) {
          const h = heights[i]!;
          const left = heights[i - 1]!;
          const right = heights[i + 1]!;
          if (h - left > 0.85) {
            const move = (h - left - 0.85) * 0.25;
            heights[i]! -= move;
            heights[i - 1]! += move;
          }
          if (h - right > 0.85) {
            const move = (h - right - 0.85) * 0.25;
            heights[i]! -= move;
            heights[i + 1]! += move;
          }
        }
      }

      // 3. Draw accumulated snow drift hugging the exact curved top border
      ctx.save();
      ctx.beginPath();
      const startBx = 6;
      const endBx = bannerW - 6;
      ctx.moveTo(PAD_X + startBx, bannerTopAt(startBx) + 1);
      for (let i = 2; i < cols - 2; i++) {
        const bx = i * COL_W;
        const cornerFade = Math.min(1, bx / 18, (bannerW - bx) / 18);
        const y = bannerTopAt(bx) - (heights[i] ?? 0) * cornerFade;
        ctx.lineTo(PAD_X + bx, y);
      }
      for (let bx = endBx; bx >= startBx; bx -= 6) {
        ctx.lineTo(PAD_X + bx, bannerTopAt(bx) + 1);
      }
      ctx.closePath();

      const driftGrad = ctx.createLinearGradient(0, LEDGE_Y - MAX_SNOW, 0, LEDGE_Y + cornerR);
      driftGrad.addColorStop(0, "#ffffff");
      driftGrad.addColorStop(0.65, "#eef6ff");
      driftGrad.addColorStop(1, "rgba(220, 236, 252, 0.92)");
      ctx.fillStyle = driftGrad;
      ctx.fill();
      ctx.restore();

      // 4. Draw active rolled snowball along the curved top border (never clipped!)
      if (activeBall.visible) {
        const col = Math.max(0, Math.min(cols - 1, Math.floor(activeBall.bx / COL_W)));
        const surfY = bannerTopAt(activeBall.bx) - (heights[col] ?? 0);
        drawSnowball(
          PAD_X + activeBall.bx,
          surfY - activeBall.r * 0.72,
          activeBall.r,
          activeBall.rot,
        );
      }

      // 5. Update & draw falling snowballs tumbling off the sides
      for (let i = fallingBalls.length - 1; i >= 0; i--) {
        const b = fallingBalls[i]!;
        b.vy += 0.25;
        b.x += b.vx;
        b.y += b.vy;
        b.rot += b.vx * 0.08;
        drawSnowball(b.x, b.y, b.r, b.rot);

        if (b.y >= CANVAS_H - b.r - 4) {
          spawnBurst(b.x, CANVAS_H - 6, b.r);
          fallingBalls.splice(i, 1);
        }
      }

      // 6. Update & draw snow burst puff particles
      for (let i = puffs.length - 1; i >= 0; i--) {
        const p = puffs[i]!;
        p.vy += 0.1;
        p.x += p.vx;
        p.y += p.vy;
        p.alpha -= 0.022;
        if (p.alpha <= 0) {
          puffs.splice(i, 1);
          continue;
        }
        ctx.fillStyle = `rgba(255, 255, 255, ${p.alpha})`;
        ctx.beginPath();
        ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
        ctx.fill();
      }

      rafId = window.requestAnimationFrame(render);
    };

    rafId = window.requestAnimationFrame(render);
    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener("pointermove", onPointerMove);
      window.removeEventListener("touchmove", onTouchMove);
      window.removeEventListener("touchend", onPointerLeave);
      window.removeEventListener("resize", resize);
      ro?.disconnect();
    };
  }, [enabled]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      aria-hidden="true"
      className="pointer-events-none absolute -left-12 -top-[58px] z-30"
      style={{ height: 260 }}
    />
  );
}
