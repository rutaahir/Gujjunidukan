import { Link } from "@tanstack/react-router";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useReducedMotion,
  useSpring,
  useTransform,
  useVelocity,
} from "framer-motion";
import { useCallback, useEffect, useId, useRef, useState } from "react";
import { cn } from "@/lib/utils";

export type MercuryNavItem = {
  key: string;
  label: string;
  to: "/" | "/deals" | "/shop";
  search?: Record<string, string | undefined>;
  active?: boolean;
  badge?: string;
};

type BlobRect = {
  x: number;
  width: number;
};

/**
 * Reusable desktop navigation bar replicating the liquid-mercury gooey
 * split/merge and concentric ripple animation in a warm light-brown & white
 * palette tailored to Gujju ni Dukan.
 */
export function MercuryNavbar({
  items,
  className,
}: {
  items: MercuryNavItem[];
  className?: string;
}) {
  const rawId = useId();
  const filterId = `mercury-goo-${rawId.replace(/[^a-zA-Z0-9_-]/g, "")}`;
  const prefersReducedMotion = useReducedMotion();

  const containerRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<Map<string, HTMLAnchorElement>>(new Map());
  const hasInitializedRef = useRef(false);

  const activeItem = items.find((item) => item.active);
  const activeKey = activeItem?.key ?? null;

  const [hoveredKey, setHoveredKey] = useState<string | null>(null);
  const [pendingKey, setPendingKey] = useState<string | null>(null);
  const [rippleKey, setRippleKey] = useState(0);
  const [pulsing, setPulsing] = useState(false);
  const [isCoarsePointer, setIsCoarsePointer] = useState(false);
  const [hasRect, setHasRect] = useState(false);

  useEffect(() => {
    if (!pendingKey) return;
    if (activeKey === pendingKey) {
      setPendingKey(null);
      return;
    }
    const timer = window.setTimeout(() => setPendingKey(null), 900);
    return () => window.clearTimeout(timer);
  }, [activeKey, pendingKey]);

  const targetKey = hoveredKey ?? pendingKey ?? activeKey;
  const targetKeyRef = useRef<string | null>(targetKey);
  targetKeyRef.current = targetKey;

  // Primary liquid mercury pill (smooth viscous glide)
  const mainX = useSpring(0, { stiffness: 170, damping: 21, mass: 1.0 });
  const mainW = useSpring(0, { stiffness: 170, damping: 21, mass: 1.0 });

  // Secondary full-bodied trailing oval drop (splits cleanly on wide jumps, merges back smoothly)
  const trailX = useSpring(0, { stiffness: 102, damping: 16, mass: 1.25 });
  const trailW = useSpring(0, { stiffness: 102, damping: 16, mass: 1.25 });

  // Velocity-driven organic stretch on the main pill
  const mainVx = useVelocity(mainX);
  const mainStretchX = useTransform(mainVx, [-650, 0, 650], [1.22, 1, 1.22]);
  const mainSquashY = useTransform(mainVx, [-650, 0, 650], [0.85, 1, 0.85]);

  // Trailing drop sits behind the main pill's direction of travel & swells when separated
  const wakeOffset = useTransform(mainVx, [-500, 0, 500], [18, 0, -18]);
  const mainCenter = useTransform([mainX, mainW], ([x = 0, w = 0]: number[]) => x + w * 0.5);
  const trailCenter = useTransform([trailX, trailW], ([x = 0, w = 0]: number[]) => x + w * 0.5);
  const dropW = useTransform(trailW, (w: number) => Math.max(32, Math.min(58, w * 0.5)));
  const dropX = useTransform(
    [trailCenter, dropW, wakeOffset],
    ([c = 0, dw = 40, s = 0]: number[]) => c + s - dw * 0.5,
  );

  const separation = useTransform(
    [mainCenter, trailCenter, wakeOffset],
    ([mc = 0, tc = 0, s = 0]: number[]) => Math.abs(mc - (tc + s)),
  );
  const dropScale = useTransform(separation, [0, 14, 55], [0.75, 0.96, 1.06]);

  const trailVx = useVelocity(trailX);
  const dropStretchX = useTransform(trailVx, [-500, 0, 500], [1.26, 1, 1.26]);
  const dropSquashY = useTransform(trailVx, [-500, 0, 500], [0.82, 1, 0.82]);

  // Fallback pill values for reduced motion / touch devices
  const fallbackX = useMotionValue(0);
  const fallbackW = useMotionValue(0);

  useEffect(() => {
    const mq = window.matchMedia("(pointer: coarse)");
    const update = () => setIsCoarsePointer(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const measureKey = useCallback((key: string | null): BlobRect | null => {
    if (!key) return null;
    const container = containerRef.current;
    const el = itemRefs.current.get(key);
    if (!container || !el) return null;
    const cRect = container.getBoundingClientRect();
    const eRect = el.getBoundingClientRect();
    return {
      x: eRect.left - cRect.left,
      width: eRect.width,
    };
  }, []);

  const syncToTarget = useCallback(
    (key: string | null, immediate = false) => {
      const rect = measureKey(key);
      if (!rect) {
        setHasRect(false);
        return;
      }
      setHasRect(true);
      fallbackX.set(rect.x);
      fallbackW.set(rect.width);

      if (immediate || !hasInitializedRef.current) {
        mainX.jump(rect.x);
        mainW.jump(rect.width);
        trailX.jump(rect.x);
        trailW.jump(rect.width);
        hasInitializedRef.current = true;
      } else {
        mainX.set(rect.x);
        mainW.set(rect.width);
        trailX.set(rect.x);
        trailW.set(rect.width);
      }
    },
    [fallbackW, fallbackX, mainW, mainX, measureKey, trailW, trailX],
  );

  // Move springs & trigger soft liquid ripple whenever target link changes
  useEffect(() => {
    syncToTarget(targetKey, false);
    if (targetKey && hasInitializedRef.current) {
      setRippleKey((k) => k + 1);
    }
  }, [targetKey, syncToTarget]);

  useEffect(() => {
    let firstObserve = true;
    const handleResize = () => {
      if (firstObserve) {
        firstObserve = false;
        return;
      }
      syncToTarget(targetKeyRef.current, true);
    };

    const container = containerRef.current;
    const observer =
      typeof ResizeObserver !== "undefined" && container
        ? new ResizeObserver(handleResize)
        : null;
    if (observer && container) {
      observer.observe(container);
    }

    const onWinResize = () => syncToTarget(targetKeyRef.current, true);
    window.addEventListener("resize", onWinResize);

    let cancelled = false;
    void document.fonts?.ready.then(() => {
      if (!cancelled) syncToTarget(targetKeyRef.current, true);
    });

    return () => {
      cancelled = true;
      observer?.disconnect();
      window.removeEventListener("resize", onWinResize);
    };
  }, [syncToTarget]);

  const useSimpleFallback = Boolean(prefersReducedMotion || isCoarsePointer);

  // Warm champagne-bronze liquid chrome gradient tailored to Gujju ni Dukan
  const mainMercuryStyle = {
    background:
      "radial-gradient(ellipse at 30% 22%, #edd2b5 0%, #c88e5a 36%, #9f6333 74%, #7e4920 100%)",
    boxShadow:
      "inset 0 1.5px 2px rgba(255, 248, 238, 0.78), inset 0 -2px 3px rgba(82, 42, 19, 0.3)",
  } as const;

  const trailDropStyle = {
    background:
      "radial-gradient(ellipse at 32% 24%, #eed3b7 0%, #c88e5a 40%, #9b5e2e 78%, #7c471e 100%)",
  } as const;

  const triggerClickRipple = () => {
    setRippleKey((k) => k + 1);
    setPulsing(true);
    window.setTimeout(() => setPulsing(false), 320);
  };

  return (
    <nav
      aria-label="Main navigation"
      className={cn("hidden min-w-0 flex-1 items-center justify-center xl:flex", className)}
    >
      {/* Hidden inline SVG gooey metaball filter (applied ONLY to background blob layer) */}
      {!useSimpleFallback && (
        <svg
          className="pointer-events-none absolute h-0 w-0 overflow-hidden"
          aria-hidden="true"
        >
          <defs>
            <filter
              id={filterId}
              x="-35%"
              y="-100%"
              width="170%"
              height="300%"
              colorInterpolationFilters="sRGB"
            >
              <feGaussianBlur in="SourceGraphic" stdDeviation="8" result="blur" />
              <feColorMatrix
                in="blur"
                mode="matrix"
                values="1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 23 -9"
                result="goo"
              />
              <feComposite in="SourceGraphic" in2="goo" operator="atop" />
            </filter>
          </defs>
        </svg>
      )}

      <div
        ref={containerRef}
        onMouseLeave={() => setHoveredKey(null)}
        className="relative flex h-11 items-center rounded-full border border-[#c88e5a]/30 bg-[#fffcf7]/92 p-1.5 shadow-[0_4px_20px_-6px_rgba(82,42,19,0.12),inset_0_1px_0_rgba(255,255,255,0.95)] backdrop-blur-xl"
      >
        {/* Background Liquid Mercury Blob Layer */}
        {useSimpleFallback ? (
          <motion.div
            aria-hidden="true"
            className="pointer-events-none absolute inset-y-1.5 left-0 rounded-full transition-opacity duration-200"
            style={{
              x: fallbackX,
              width: fallbackW,
              opacity: hasRect ? 1 : 0,
              ...mainMercuryStyle,
            }}
          />
        ) : (
          <div
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 overflow-visible drop-shadow-[0_6px_14px_rgba(126,73,32,0.28)] transition-opacity duration-200"
            style={{ opacity: hasRect ? 1 : 0 }}
          >
            <div
              className="relative h-full w-full"
              style={{ filter: `url(#${filterId})` }}
            >
              {/* Full-bodied trailing oval drop (splits cleanly on wide sweeps & merges back in) */}
              <motion.div
                className="absolute top-1/2 left-0 h-[72%] -translate-y-1/2 rounded-full"
                style={{
                  x: dropX,
                  width: dropW,
                  scale: dropScale,
                  scaleX: dropStretchX,
                  scaleY: dropSquashY,
                  transformOrigin: "center center",
                  ...trailDropStyle,
                }}
              />

              {/* Primary light-brown liquid pill */}
              <motion.div
                className="absolute inset-y-1.5 left-0 rounded-full"
                style={{
                  x: mainX,
                  width: mainW,
                  scaleX: mainStretchX,
                  scaleY: mainSquashY,
                  transformOrigin: "center center",
                }}
              >
                <motion.div
                  animate={pulsing ? { scaleX: 1.11, scaleY: 0.87 } : { scaleX: 1, scaleY: 1 }}
                  transition={{ type: "spring", stiffness: 380, damping: 17 }}
                  className="relative h-full w-full overflow-hidden rounded-full"
                  style={mainMercuryStyle}
                >
                  {/* Top curved liquid sheen */}
                  <span
                    className="pointer-events-none absolute inset-x-3 top-0.5 h-[36%] rounded-full opacity-55"
                    style={{
                      background:
                        "linear-gradient(180deg, rgba(255, 248, 240, 0.9) 0%, transparent 100%)",
                    }}
                  />
                  {/* Concentric liquid surface ripple waves on settle/click */}
                  <AnimatePresence>
                    {rippleKey > 0 && (
                      <motion.span
                        key={rippleKey}
                        initial={{ scale: 0.2, opacity: 0.55 }}
                        animate={{ scale: 2.2, opacity: 0 }}
                        exit={{ opacity: 0 }}
                        transition={{ duration: 0.75, ease: [0.22, 1, 0.36, 1] }}
                        className="pointer-events-none absolute left-1/2 top-1/2 h-9 w-9 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#fff3e2]/65 bg-[#fff3e2]/15 shadow-[0_0_0_6px_rgba(120,66,26,0.14)]"
                      />
                    )}
                  </AnimatePresence>
                </motion.div>
              </motion.div>
            </div>
          </div>
        )}

        {/* Foreground Crisp Text Layer */}
        {items.map((item) => {
          const isCovered = targetKey === item.key;
          return (
            <Link
              key={item.key}
              ref={(el) => {
                if (el) {
                  itemRefs.current.set(item.key, el);
                } else {
                  itemRefs.current.delete(item.key);
                }
              }}
              to={item.to}
              {...(item.search ? { search: item.search } : {})}
              onMouseEnter={() => setHoveredKey(item.key)}
              onFocus={() => setHoveredKey(item.key)}
              onBlur={() => setHoveredKey((prev) => (prev === item.key ? null : prev))}
              onClick={() => {
                setPendingKey(item.key);
                setHoveredKey(null);
                triggerClickRipple();
              }}
              className={cn(
                "relative z-10 inline-flex items-center gap-1.5 whitespace-nowrap rounded-full px-3.5 py-1.5 text-[13.5px] font-medium tracking-[0.005em] transition-colors duration-300 2xl:px-4",
                isCovered
                  ? "text-white drop-shadow-[0_1px_2px_rgba(72,34,14,0.35)]"
                  : "text-[#5c3921]/85 hover:text-[#3d2210]",
              )}
            >
              <span>{item.label}</span>
              {item.badge && (
                <span
                  className={cn(
                    "inline-flex items-center rounded-full px-1.5 py-[2px] text-[9px] font-bold uppercase leading-none tracking-wider transition-colors duration-300",
                    isCovered
                      ? "bg-[#fffaf2] text-[#8b5428] shadow-xs"
                      : "bg-sale text-white shadow-xs",
                  )}
                >
                  {item.badge}
                </span>
              )}
            </Link>
          );
        })}
      </div>
    </nav>
  );
}
