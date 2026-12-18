import {
  motion,
  useMotionTemplate,
  useMotionValue,
  useReducedMotion,
  useScroll,
  useSpring,
  type HTMLMotionProps,
} from "framer-motion";
import { Star } from "lucide-react";
import { useEffect, useState } from "react";
import { cn } from "@/lib/utils";

/**
 * Top golden scroll-progress indicator synchronized with page scroll.
 */
export function ScrollProgressBar() {
  const { scrollYProgress } = useScroll();
  const scaleX = useSpring(scrollYProgress, {
    stiffness: 180,
    damping: 28,
    restDelta: 0.001,
  });

  return (
    <motion.div
      aria-hidden="true"
      style={{ scaleX }}
      className="pointer-events-none fixed inset-x-0 top-0 z-[60] h-[2.5px] origin-left bg-gradient-to-r from-[#8b5428] via-[#d4a34e] to-[#f0d295] shadow-[0_0_10px_rgba(200,142,90,0.65)]"
    />
  );
}

/**
 * Cinematic blur-dissolve + vertical rise reveal on scroll.
 */
export function Reveal({
  className,
  delay = 0,
  ...rest
}: HTMLMotionProps<"div"> & { delay?: number }) {
  const reduce = useReducedMotion();
  return (
    <motion.div
      initial={reduce ? { opacity: 0 } : { opacity: 0, y: 26, filter: "blur(5px)" }}
      whileInView={reduce ? { opacity: 1 } : { opacity: 1, y: 0, filter: "blur(0px)" }}
      viewport={{ once: true, margin: "-50px" }}
      transition={{ duration: 0.75, delay, ease: [0.22, 1, 0.36, 1] }}
      className={className}
      {...rest}
    />
  );
}

/**
 * Interactive 3D perspective tilt + cursor-tracking warm champagne-gold spotlight.
 * Automatically disables tilt on touch devices and when reduced-motion is requested.
 */
export function SpotlightTilt({
  children,
  className,
  tilt = 4.5,
  spotlight = "rgba(200, 142, 90, 0.14)",
}: {
  children: React.ReactNode;
  className?: string;
  tilt?: number;
  spotlight?: string;
}) {
  const reduce = useReducedMotion();
  const [finePointer, setFinePointer] = useState(false);

  const rx = useSpring(0, { stiffness: 260, damping: 24 });
  const ry = useSpring(0, { stiffness: 260, damping: 24 });
  const mx = useMotionValue(-200);
  const my = useMotionValue(-200);
  const glowOpacity = useSpring(0, { stiffness: 220, damping: 25 });

  useEffect(() => {
    const mq = window.matchMedia("(pointer: fine)");
    const update = () => setFinePointer(mq.matches);
    update();
    mq.addEventListener("change", update);
    return () => mq.removeEventListener("change", update);
  }, []);

  const glowBg = useMotionTemplate`radial-gradient(240px circle at ${mx}px ${my}px, ${spotlight}, transparent 75%)`;
  const enabled = finePointer && !reduce;

  return (
    <motion.div
      {...(enabled
        ? {
            onMouseMove: (e: React.MouseEvent<HTMLDivElement>) => {
              const r = e.currentTarget.getBoundingClientRect();
              const px = e.clientX - r.left;
              const py = e.clientY - r.top;
              mx.set(px);
              my.set(py);
              ry.set(((px / r.width) - 0.5) * (tilt * 2));
              rx.set(-((py / r.height) - 0.5) * (tilt * 2));
              glowOpacity.set(1);
            },
            onMouseLeave: () => {
              rx.set(0);
              ry.set(0);
              glowOpacity.set(0);
            },
            style: { rotateX: rx, rotateY: ry, transformPerspective: 950 },
          }
        : {})}
      className={cn("relative", className)}
    >
      {children}
      {enabled && (
        <motion.span
          aria-hidden="true"
          style={{ background: glowBg, opacity: glowOpacity }}
          className="pointer-events-none absolute inset-0 z-20 rounded-[inherit]"
        />
      )}
    </motion.div>
  );
}

export function Stars({ value, className }: { value: number; className?: string }) {
  return (
    <span
      className={cn("inline-flex items-center gap-0.5", className)}
      aria-label={`${value} out of 5`}
    >
      {[1, 2, 3, 4, 5].map((i) => (
        <Star
          key={i}
          className={cn(
            "h-3.5 w-3.5",
            i <= Math.round(value) ? "fill-gold text-gold" : "text-border",
          )}
        />
      ))}
    </span>
  );
}

export function SectionTitle({
  eyebrow,
  title,
  sub,
  right,
}: {
  eyebrow?: string;
  title: React.ReactNode;
  sub?: string;
  right?: React.ReactNode;
}) {
  const reduce = useReducedMotion();
  return (
    <Reveal className="mb-8 flex flex-wrap items-end justify-between gap-4">
      <div>
        {eyebrow && (
          <div className="mb-2 flex items-center gap-2.5">
            <motion.span
              initial={reduce ? { width: 24 } : { width: 0 }}
              whileInView={{ width: 24 }}
              viewport={{ once: true }}
              transition={{ duration: 0.6, ease: [0.22, 1, 0.36, 1] }}
              className="h-[1.5px] bg-gradient-to-r from-[#a66c3c] to-[#e7be96]"
            />
            <p className="text-xs font-semibold uppercase tracking-[0.3em] text-gold-deep">
              {eyebrow}
            </p>
          </div>
        )}
        <div className="overflow-hidden">
          <motion.h2
            initial={reduce ? { y: 0 } : { y: "35%" }}
            whileInView={{ y: 0 }}
            viewport={{ once: true }}
            transition={{ duration: 0.65, ease: [0.22, 1, 0.36, 1] }}
            className="font-display text-3xl text-foreground md:text-4xl"
          >
            {title}
          </motion.h2>
        </div>
        {sub && <p className="mt-1 text-muted-foreground">{sub}</p>}
      </div>
      {right}
    </Reveal>
  );
}
