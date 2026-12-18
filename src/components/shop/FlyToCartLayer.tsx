import { AnimatePresence, motion } from "framer-motion";
import { Sparkles } from "lucide-react";
import { useEffect, useState } from "react";

type FlightRequest = {
  id: number;
  image: string;
  startX: number;
  startY: number;
  targetX: number;
  targetY: number;
};

type FlightKeyframes = {
  times: number[];
  x: number[];
  y: number[];
  scale: number[];
  rotate: number[];
  opacity: number[];
};

const FLY_EVENT = "gujju:fly-to-cart";
const TOTAL_DURATION = 2.3;
const FLIGHT_START_FRACTION = 0.63; // ~1.45s boutique bag pack & seal -> ~0.85s Bezier flight
const STAGE_SIZE = 112;
let nextFlightId = 1;

function findVisibleCartTarget(): { el: HTMLElement | null; x: number; y: number } {
  const candidates = Array.from(document.querySelectorAll<HTMLElement>("[data-cart-target]"));
  const visible = candidates.find((el) => {
    const r = el.getBoundingClientRect();
    return r.width > 0 && r.height > 0;
  });
  if (visible) {
    const icon = visible.querySelector("svg") ?? visible;
    const r = icon.getBoundingClientRect();
    return { el: visible, x: r.left + r.width * 0.5, y: r.top + r.height * 0.5 };
  }
  return { el: null, x: window.innerWidth - 68, y: 36 };
}

/**
 * Generates smoothly eased quadratic Bezier keyframes so the sealed boutique parcel
 * lifts by its handles and glides in a continuous arc directly into the Cart icon.
 */
function buildFlightKeyframes(dx: number, dy: number): FlightKeyframes {
  const half = STAGE_SIZE * 0.5;
  const cx = dx * 0.36;
  const cy = Math.min(0, dy) - 108;

  const times: number[] = [0, 0.59, FLIGHT_START_FRACTION];
  const x: number[] = [-half, -half, -half];
  const y: number[] = [-half, -half, -half - 7]; // subtle pickup lift before swing flight
  const scale: number[] = [1, 1, 1.04];
  const rotate: number[] = [0, 0, dx >= 0 ? -4 : 4];
  const opacity: number[] = [1, 1, 1];

  const steps = 14;
  for (let i = 1; i <= steps; i++) {
    const u = i / steps;
    const t = u < 0.5 ? 4 * u * u * u : 1 - Math.pow(-2 * u + 2, 3) / 2;
    const inv = 1 - t;

    const px = inv * inv * 0 + 2 * inv * t * cx + t * t * dx;
    const py = inv * inv * -7 + 2 * inv * t * cy + t * t * dy;

    times.push(FLIGHT_START_FRACTION + (1 - FLIGHT_START_FRACTION) * u);
    x.push(px - half);
    y.push(py - half);
    scale.push(1.04 - 0.82 * Math.pow(t, 0.92));
    // Gentle carry-bag pendulum swing along the arc
    rotate.push(Math.sin(t * Math.PI) * (dx >= 0 ? 11 : -11));
    opacity.push(u < 0.88 ? 1 : Math.max(0, 1 - (u - 0.88) / 0.12));
  }

  return { times, x, y, scale, rotate, opacity };
}

/**
 * Triggers the signature Gujju ni Dukan boutique bag packing, gold-wax sealing,
 * and smooth Bezier fly-to-cart animation from a product image to the visible cart icon.
 */
export function triggerFlyToCart(image: string, sourceEl: HTMLElement | null) {
  if (typeof window === "undefined") return;
  if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

  const rect = sourceEl?.getBoundingClientRect();
  const startX = rect ? rect.left + rect.width * 0.5 : window.innerWidth * 0.5;
  const startY = rect ? rect.top + rect.height * 0.5 : window.innerHeight * 0.5;
  const target = findVisibleCartTarget();

  window.dispatchEvent(
    new CustomEvent<FlightRequest>(FLY_EVENT, {
      detail: {
        id: nextFlightId++,
        image,
        startX,
        startY,
        targetX: target.x,
        targetY: target.y,
      },
    }),
  );
}

/**
 * Global viewport overlay rendering the signature luxury boutique bag pack & cart flight.
 */
export function FlyToCartLayer() {
  const [flights, setFlights] = useState<FlightRequest[]>([]);
  const [arrivals, setArrivals] = useState<{ id: number; x: number; y: number }[]>([]);

  useEffect(() => {
    const onFly = (e: Event) => {
      const detail = (e as CustomEvent<FlightRequest>).detail;
      if (!detail) return;
      setFlights((prev) => [...prev, detail]);

      // Bounce Cart icon & trigger champagne-gold sparkles right as the bag lands (~2.21s)
      window.setTimeout(() => {
        const target = findVisibleCartTarget();
        target.el?.animate(
          [
            { transform: "scale(1) rotate(0deg)" },
            { transform: "scale(1.32) rotate(-10deg)" },
            { transform: "scale(0.9) rotate(5deg)" },
            { transform: "scale(1.08) rotate(-2deg)" },
            { transform: "scale(1) rotate(0deg)" },
          ],
          { duration: 520, easing: "cubic-bezier(0.22, 1, 0.36, 1)" },
        );
        setArrivals((prev) => [...prev, { id: detail.id, x: target.x, y: target.y }]);
        window.setTimeout(() => {
          setArrivals((prev) => prev.filter((a) => a.id !== detail.id));
        }, 650);
      }, 2210);

      window.setTimeout(() => {
        setFlights((prev) => prev.filter((f) => f.id !== detail.id));
      }, 2450);
    };

    window.addEventListener(FLY_EVENT, onFly);
    return () => window.removeEventListener(FLY_EVENT, onFly);
  }, []);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-[100] overflow-hidden"
    >
      <AnimatePresence>
        {flights.map((f) => {
          const dx = f.targetX - f.startX;
          const dy = f.targetY - f.startY;
          const kf = buildFlightKeyframes(dx, dy);

          return (
            <motion.div
              key={f.id}
              style={{ left: f.startX, top: f.startY, width: STAGE_SIZE, height: STAGE_SIZE }}
              initial={{
                x: -STAGE_SIZE * 0.5,
                y: -STAGE_SIZE * 0.5,
                scale: 1,
                rotate: 0,
                opacity: 1,
              }}
              animate={{
                x: kf.x,
                y: kf.y,
                scale: kf.scale,
                rotate: kf.rotate,
                opacity: kf.opacity,
              }}
              transition={{
                duration: TOTAL_DURATION,
                times: kf.times,
                ease: "linear",
              }}
              className="absolute"
            >
              {/* Warm ground shadow underneath the front-facing boutique bag */}
              <motion.span
                initial={{ opacity: 0, scale: 0.45 }}
                animate={{
                  opacity: [0, 0.36, 0.32, 0.14, 0],
                  scale: [0.45, 1, 1, 0.65, 0.25],
                }}
                transition={{ duration: TOTAL_DURATION, times: [0, 0.14, 0.61, 0.75, 1] }}
                className="absolute bottom-1 left-1/2 h-3 w-20 -translate-x-1/2 rounded-full bg-[#171e35]/35 blur-sm"
              />

              {/* Boutique Bag Entrance & Cushion Bounce */}
              <motion.div
                initial={{ scale: 0.35, opacity: 0, y: 12 }}
                animate={{
                  scale: [0.35, 1.05, 1, 1, 1],
                  scaleY: [0.35, 1.05, 1, 0.94, 1],
                  opacity: [0, 1, 1, 1, 1],
                  y: [12, 0, 0, 2, 0],
                }}
                transition={{
                  duration: 0.84,
                  times: [0, 0.24, 0.42, 0.75, 1],
                  ease: [0.22, 1, 0.36, 1],
                }}
                className="relative h-full w-full"
              >
                {/* Z-0: Back braided gold cord handle + gold-lined bag interior & fluted tissue paper */}
                <svg
                  width="46"
                  height="26"
                  viewBox="0 0 46 26"
                  fill="none"
                  className="absolute left-1/2 top-[16px] z-0 -translate-x-1/2 opacity-75"
                >
                  <path
                    d="M7 25C7 8 39 8 39 25"
                    stroke="#b5833e"
                    strokeWidth="2.6"
                    strokeLinecap="round"
                  />
                </svg>

                <div className="absolute bottom-[10px] left-[16px] right-[16px] top-[34px] z-0 overflow-hidden rounded-t-md rounded-b-xl border border-[#d4a34e]/50 bg-gradient-to-b from-[#cfa15a] via-[#4f341b] to-[#171e35]">
                  {/* Cream silk tissue paper peeking softly above the open front bag */}
                  <span className="absolute -top-1 left-2 h-5 w-8 rotate-[-8deg] rounded-t-full bg-[#fffaf0]" />
                  <span className="absolute -top-1.5 right-2 h-5 w-9 rotate-[9deg] rounded-t-full bg-[#f7ecdb]" />
                </div>

                {/* Z-10: Product hovers above open bag, then tucks INSIDE behind the front bag wall */}
                <motion.div
                  initial={{ y: -44, scale: 1.06, opacity: 0 }}
                  animate={{
                    y: [-44, -40, 10, 22, 24],
                    scale: [1.06, 1.0, 0.64, 0.46, 0.42],
                    opacity: [0, 1, 1, 1, 0],
                  }}
                  transition={{
                    duration: 0.78,
                    times: [0, 0.18, 0.72, 0.92, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute left-1/2 top-[28px] z-10 h-14 w-14 -translate-x-1/2 rounded-xl bg-white p-1 shadow-md ring-1 ring-[#d4a34e]/40"
                >
                  <img
                    src={f.image}
                    alt=""
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                </motion.div>

                {/* Z-20: Front-facing Midnight Navy Atelier Bag Panel (masks product as it enters) */}
                <div className="absolute bottom-[10px] left-[16px] right-[16px] top-[40px] z-20 overflow-hidden rounded-b-xl border border-[#d4a34e]/55 bg-gradient-to-b from-[#202a49] via-[#171e35] to-[#0f1527] shadow-[0_14px_26px_-6px_rgba(23,30,53,0.52)]">
                  {/* Crisp champagne-gold top cuff */}
                  <span className="absolute inset-x-0 top-0 h-[3px] bg-gradient-to-r from-[#b5833e] via-[#f6dfa8] to-[#b5833e]" />
                  {/* Tailored left & right vertical side-gusset creases for unmistakable front-bag look */}
                  <span className="absolute inset-y-1 left-0 w-[6px] border-r border-[#d4a34e]/20 bg-[#0d1221]/55" />
                  <span className="absolute inset-y-1 right-0 w-[6px] border-l border-[#d4a34e]/20 bg-[#0d1221]/55" />
                  {/* Subtle gold hairline frame & boutique bottom base band */}
                  <span className="absolute inset-x-2.5 bottom-2.5 top-3 rounded-md border border-[#d4a34e]/25" />
                  <span className="absolute inset-x-0 bottom-0 h-[4px] bg-gradient-to-r from-[#9e7032] via-[#e2bc72] to-[#9e7032] opacity-85" />

                  {/* Satin shimmer sweeping across the navy matte front panel */}
                  <motion.span
                    initial={{ x: -85, opacity: 0 }}
                    animate={{ x: 96, opacity: [0, 0.45, 0] }}
                    transition={{ delay: 0.86, duration: 0.44, ease: "easeOut" }}
                    className="pointer-events-none absolute inset-y-0 w-9 -skew-x-12 bg-gradient-to-r from-transparent via-[#fde68a]/55 to-transparent"
                  />
                </div>

                {/* Z-30: Tailored Champagne-Gold & Ivory Envelope Flap folding smoothly over front opening */}
                <motion.div
                  initial={{ scaleY: 0, opacity: 0 }}
                  animate={{ scaleY: 1, opacity: 1 }}
                  transition={{ delay: 0.72, duration: 0.3, ease: [0.22, 1, 0.36, 1] }}
                  style={{ transformOrigin: "top center" }}
                  className="absolute left-[16px] right-[16px] top-[39px] z-30 h-[26px] overflow-hidden rounded-b-2xl border-x border-b border-[#c88e5a] bg-gradient-to-b from-[#fffaf1] via-[#f4e2c6] to-[#e4c291] shadow-[0_6px_12px_rgba(15,21,39,0.35)]"
                >
                  <span className="absolute inset-x-2 bottom-1 top-0.5 rounded-b-xl border-x border-b border-[#c88e5a]/35" />
                  <span className="absolute inset-x-0 top-0 h-[2px] bg-gradient-to-r from-[#c88e5a] via-[#fff6e3] to-[#c88e5a]" />
                </motion.div>

                {/* Z-35: Front braided champagne-gold handle anchored onto the front cuff */}
                <motion.div
                  initial={{ opacity: 0.7, y: 2 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: 0.78, duration: 0.25 }}
                  className="absolute left-1/2 top-[17px] z-35 -translate-x-1/2"
                >
                  <svg width="46" height="27" viewBox="0 0 46 27" fill="none">
                    <path
                      d="M8 24C8 6 38 6 38 24"
                      stroke="url(#gujjuCordGrad)"
                      strokeWidth="3"
                      strokeLinecap="round"
                    />
                    <circle cx="8" cy="24" r="2.2" fill="#f6dfa8" stroke="#522a13" strokeWidth="0.8" />
                    <circle cx="38" cy="24" r="2.2" fill="#f6dfa8" stroke="#522a13" strokeWidth="0.8" />
                    <defs>
                      <linearGradient id="gujjuCordGrad" x1="8" y1="6" x2="38" y2="24" gradientUnits="userSpaceOnUse">
                        <stop offset="0%" stopColor="#c88e5a" />
                        <stop offset="50%" stopColor="#fef0c7" />
                        <stop offset="100%" stopColor="#b57d43" />
                      </linearGradient>
                    </defs>
                  </svg>
                </motion.div>

                {/* Z-40: Signature Gujju ni Dukan gold-rimmed logo crest stamping onto the flap */}
                <motion.div
                  initial={{ scale: 1.9, opacity: 0, rotate: -10 }}
                  animate={{
                    scale: [1.9, 0.9, 1.05, 1],
                    opacity: [0, 1, 1, 1],
                    rotate: [-10, 3, 0, 0],
                  }}
                  transition={{
                    delay: 1.02,
                    duration: 0.34,
                    times: [0, 0.55, 0.8, 1],
                    ease: [0.22, 1, 0.36, 1],
                  }}
                  className="absolute left-1/2 top-[53px] z-40 -translate-x-1/2"
                >
                  {/* Crisp golden impact pulse ring on stamp */}
                  <motion.span
                    initial={{ scale: 0.7, opacity: 0 }}
                    animate={{ scale: [0.7, 1.45], opacity: [0.85, 0] }}
                    transition={{ delay: 1.15, duration: 0.36, ease: "easeOut" }}
                    className="absolute inset-0 rounded-full border border-[#d4a34e]"
                  />
                  <span className="grid h-[23px] w-[64px] place-items-center rounded-full border border-[#d4a34e] bg-gradient-to-b from-[#fffdf8] via-[#faf0de] to-[#efd9b5] px-1.5 shadow-[0_4px_10px_rgba(15,21,39,0.45)] ring-2 ring-[#171e35]/25">
                    <img
                      src="/logo.png"
                      alt="Gujju ni Dukan"
                      className="h-[14px] w-auto max-w-[54px] object-contain"
                    />
                  </span>
                </motion.div>
              </motion.div>
            </motion.div>
          );
        })}

        {/* Cart landing ring pulse + golden sparkle burst */}
        {arrivals.map((a) => (
          <div
            key={`burst-${a.id}`}
            style={{ left: a.x, top: a.y }}
            className="absolute -translate-x-1/2 -translate-y-1/2"
          >
            <motion.span
              initial={{ scale: 0.35, opacity: 0.9 }}
              animate={{ scale: 1.9, opacity: 0 }}
              transition={{ duration: 0.48, ease: "easeOut" }}
              className="absolute left-0 top-0 h-10 w-10 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-[#d4a34e]"
            />
            {[0, 1, 2, 3, 4, 5].map((idx) => {
              const angle = (idx / 6) * Math.PI * 2;
              const tx = Math.cos(angle) * 28;
              const ty = Math.sin(angle) * 28;
              return (
                <motion.span
                  key={idx}
                  initial={{ x: 0, y: 0, scale: 0.5, opacity: 1 }}
                  animate={{ x: tx, y: ty, scale: [0.6, 1.25, 0], opacity: [1, 0.95, 0] }}
                  transition={{ duration: 0.56, ease: "easeOut" }}
                  className="absolute left-0 top-0 -translate-x-1/2 -translate-y-1/2 text-[#c88e5a]"
                >
                  <Sparkles className="h-4 w-4 fill-[#d4a34e]" />
                </motion.span>
              );
            })}
          </div>
        ))}
      </AnimatePresence>
    </div>
  );
}
