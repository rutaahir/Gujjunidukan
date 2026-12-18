import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  Flame,
  Sparkles,
  Zap,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { categories, products, vendors } from "@/lib/data";
import { img, resolveCategoryImg, resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { Reveal, SectionTitle, SpotlightTilt } from "@/components/shop/bits";
import { cn } from "@/lib/utils";
import { useCountdown } from "@/lib/use-countdown";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "Gujju ni Dukan — Dream Bigger, Shop Smarter" },
      {
        name: "description",
        content:
          "Discover premium products from verified sellers, cinematic campaigns and up to 70% off on Gujju ni Dukan.",
      },
      { property: "og:title", content: "Gujju ni Dukan — Dream Bigger, Shop Smarter" },
      { property: "og:description", content: "Premium multi-vendor shopping with up to 70% off." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  return (
    <div className="overflow-x-clip">
      <CategoryRail />
      <Trending />
      <Campaigns />
      <BestSellers />
      <FlashDeals />
      <LuxuryRibbon />
      <Recent />
    </div>
  );
}

function CategoryRail() {
  const catalogCategories = useStore((s) => s.catalogCategories);
  const cartCount = useStore((s) => s.cart.reduce((a, c) => a + c.qty, 0));
  const sourceCats = catalogCategories.length > 0 ? catalogCategories : categories;
  const repeated = Array.from({ length: 6 }, () => sourceCats).flat();

  const railRef = useRef<HTMLDivElement>(null);
  const itemRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const pausedRef = useRef(false);
  const touchingRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);
  const lastCaughtRef = useRef<number>(-1);
  const [catchTick, setCatchTick] = useState(0);
  const [trolleyBump, setTrolleyBump] = useState(false);
  const bumpTimerRef = useRef<number | null>(null);

  const triggerCartCatch = () => {
    setCatchTick((t) => t + 1);
    setTrolleyBump(true);
    if (bumpTimerRef.current !== null) {
      window.clearTimeout(bumpTimerRef.current);
    }
    bumpTimerRef.current = window.setTimeout(() => {
      setTrolleyBump(false);
      bumpTimerRef.current = null;
    }, 180);
  };

  // Arc each category product off the slider edge and drop it straight into the trolley basket
  const updatePortalCurve = (reduceMotion = false) => {
    const rail = railRef.current;
    if (!rail) return;
    const railRect = rail.getBoundingClientRect();
    const isMd = railRect.width >= 768;
    // Exact horizontal center of the trolley basket relative to railRect.left
    const basketCenterOffset = isMd ? 68 : 48;
    const dropSpan = isMd ? 135 : 105;
    const rightZone = 68;

    for (let i = 0; i < itemRefs.current.length; i++) {
      const el = itemRefs.current[i];
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      const center = rect.left + rect.width * 0.5;
      const distFromBasket = center - (railRect.left + basketCenterOffset);
      const distRight = railRect.right - center;

      if (distFromBasket < dropSpan) {
        if (distFromBasket <= 0) {
          el.style.opacity = "0";
          el.style.pointerEvents = "none";
          if (!reduceMotion) {
            el.style.transform = "translate3d(0px, 16px, 0) scale(0.28)";
          }
          continue;
        }
        el.style.pointerEvents = "";
        const raw = Math.max(0, Math.min(1, distFromBasket / dropSpan));
        const p = 1 - raw; // 0 at start of arc, 1 right inside the trolley basket
        const opacity = p < 0.7 ? 1 : Math.max(0, 1 - (p - 0.7) / 0.3);

        if (!reduceMotion && p >= 0.76 && p <= 0.96 && lastCaughtRef.current !== i) {
          lastCaughtRef.current = i;
          triggerCartCatch();
        }

        if (reduceMotion) {
          el.style.opacity = opacity.toFixed(3);
          el.style.transform = "";
        } else {
          const scale = 1 - p * 0.7;
          // Hop gently up over the trolley rim, then drop straight down into the basket
          const arcY = -Math.sin(p * Math.PI) * 20 + p * 18;
          const rotZ = -p * 24;
          el.style.opacity = opacity.toFixed(3);
          el.style.transform = `translate3d(0px, ${arcY.toFixed(1)}px, 0) rotate(${rotZ.toFixed(1)}deg) scale(${scale.toFixed(3)})`;
        }
      } else if (distRight < rightZone) {
        el.style.pointerEvents = "";
        const raw = Math.max(0, Math.min(1, distRight / rightZone));
        const opacity = Math.max(0, Math.min(1, raw * 1.25));
        if (reduceMotion) {
          el.style.opacity = opacity.toFixed(3);
          el.style.transform = "";
        } else {
          const scale = 0.82 + 0.18 * raw;
          el.style.opacity = opacity.toFixed(3);
          el.style.transform = `scale(${scale.toFixed(3)})`;
        }
      } else {
        el.style.pointerEvents = "";
        if (el.style.opacity !== "" || el.style.transform !== "") {
          el.style.opacity = "";
          el.style.transform = "";
        }
      }
    }
  };

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    const half = el.scrollWidth / 2;
    if (half > 0 && el.scrollLeft < 2) {
      el.scrollLeft = half / 2;
    }

    const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    updatePortalCurve(reduceMotion);
    if (reduceMotion) {
      return;
    }

    let rafId = 0;
    let last = performance.now();
    let carry = 0;
    const pxPerSec = 42;

    const tick = (now: number) => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;

      if (!pausedRef.current && !touchingRef.current) {
        carry += pxPerSec * dt;
        const step = Math.trunc(carry);
        if (step >= 1) {
          carry -= step;
          el.scrollLeft += step;
          const currentHalf = el.scrollWidth / 2;
          if (currentHalf > 0) {
            if (el.scrollLeft >= currentHalf) {
              el.scrollLeft -= currentHalf;
            } else if (el.scrollLeft <= 1) {
              el.scrollLeft += currentHalf;
            }
          }
        }
      }
      updatePortalCurve(false);
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
      if (bumpTimerRef.current !== null) {
        window.clearTimeout(bumpTimerRef.current);
      }
    };
  }, [sourceCats.length]);

  const handleTouchStart = () => {
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
      resumeTimerRef.current = null;
    }
    touchingRef.current = true;
    pausedRef.current = true;
  };

  const handleTouchEnd = () => {
    touchingRef.current = false;
    if (resumeTimerRef.current !== null) {
      window.clearTimeout(resumeTimerRef.current);
    }
    resumeTimerRef.current = window.setTimeout(() => {
      pausedRef.current = false;
      resumeTimerRef.current = null;
    }, 1200);
  };

  const handleScroll = () => {
    if (!touchingRef.current) {
      const el = railRef.current;
      if (el) {
        const half = el.scrollWidth / 2;
        if (half > 0) {
          if (el.scrollLeft >= half) {
            el.scrollLeft -= half;
          } else if (el.scrollLeft <= 1) {
            el.scrollLeft += half;
          }
        }
      }
    }
    updatePortalCurve();
  };

  return (
    <div className="relative z-10 w-full pt-20 md:pt-24">
      <div className="relative overflow-hidden border-y border-[#c88e5a]/25 bg-gradient-to-r from-[#fcf8f2]/90 via-[#f9f1e4]/65 to-[#fcf8f2]/90">
        {/* Animated top border shimmer flowing toward the trolley */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] overflow-hidden"
        >
          <span className="animate-border-rtl block h-full w-1/2 bg-gradient-to-r from-transparent via-[#c88e5a] to-transparent opacity-80" />
        </div>

        {/* Animated bottom border shimmer flowing in opposite counterbalance */}
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] overflow-hidden"
        >
          <span className="animate-border-ltr block h-full w-1/2 bg-gradient-to-r from-transparent via-[#d4a34e] to-transparent opacity-80" />
        </div>

        {/* Left-corner animated shopping trolley cart aligned at slider drop level */}
        <button
          type="button"
          onClick={() => useStore.getState().setCartOpen(true)}
          aria-label="Open shopping cart"
          className="group absolute bottom-1.5 left-2 z-30 flex flex-col items-center justify-end focus:outline-none md:bottom-2 md:left-6"
        >
          {/* Soft warm halo underneath trolley */}
          <span
            aria-hidden="true"
            className="pointer-events-none absolute bottom-3 h-4 w-16 rounded-full bg-[#c88e5a]/25 blur-md transition group-hover:bg-[#c88e5a]/40"
          />

          {/* Sparkle pop when each product drops into the trolley basket */}
          <AnimatePresence>
            {catchTick > 0 && (
              <motion.span
                key={catchTick}
                initial={{ opacity: 0.95, y: 2, scale: 0.5 }}
                animate={{ opacity: 0, y: -22, scale: 1.12 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.65, ease: "easeOut" }}
                className="pointer-events-none absolute -top-2 right-0 z-30 flex items-center gap-0.5 rounded-full bg-gradient-to-r from-[#c88e5a] to-[#8d5529] px-1.5 py-0.5 text-[9px] font-bold text-white shadow-sm"
              >
                <Sparkles className="h-2.5 w-2.5" /> +1
              </motion.span>
            )}
          </AnimatePresence>

          {/* Animated SVG trolley cart (faces right toward incoming products) */}
          <motion.div
            animate={
              trolleyBump
                ? { rotate: -5, y: 3, scaleY: 0.91 }
                : { rotate: 0, y: 0, scaleY: 1 }
            }
            transition={{ type: "spring", stiffness: 420, damping: 16 }}
            style={{ transformOrigin: "center bottom" }}
            className="relative grid h-16 w-16 place-items-center transition-transform duration-300 group-hover:scale-105 md:h-[76px] md:w-[76px]"
          >
            <svg
              viewBox="0 0 80 72"
              className="h-full w-full overflow-visible drop-shadow-[0_8px_14px_rgba(139,84,40,0.28)]"
              aria-hidden="true"
            >
              <defs>
                <linearGradient id="trolleyGold" x1="0%" y1="0%" x2="100%" y2="100%">
                  <stop offset="0%" stopColor="#e9c5a2" />
                  <stop offset="45%" stopColor="#c88e5a" />
                  <stop offset="100%" stopColor="#8d5529" />
                </linearGradient>
                <linearGradient id="trolleyBag" x1="0%" y1="0%" x2="0%" y2="100%">
                  <stop offset="0%" stopColor="#fff3e2" />
                  <stop offset="100%" stopColor="#dfb68c" />
                </linearGradient>
              </defs>

              {/* Soft inner parcel peeking inside the trolley */}
              <rect
                x="30"
                y="18"
                width="18"
                height="14"
                rx="3"
                fill="url(#trolleyBag)"
                stroke="#8d5529"
                strokeWidth="1.5"
                transform="rotate(-8 39 25)"
              />
              <circle cx="52" cy="22" r="6" fill="#d4a34e" opacity="0.85" />

              {/* Trolley handle & frame */}
              <path
                d="M8 14 H17 L24 46 H62 L69 22 H21"
                fill="none"
                stroke="url(#trolleyGold)"
                strokeWidth="4.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Trolley basket mesh fill */}
              <path
                d="M21 22 H69 L62 46 H24 Z"
                fill="url(#trolleyGold)"
                fillOpacity="0.22"
              />
              {/* Basket ribs */}
              <path
                d="M32 23 L35 45 M45 23 L45 45 M58 23 L54 45 M22.5 34 H65.5"
                stroke="#9f6435"
                strokeWidth="1.8"
                strokeLinecap="round"
                opacity="0.7"
              />
              {/* Handle grip */}
              <path
                d="M6 14 H15"
                stroke="#522a13"
                strokeWidth="5"
                strokeLinecap="round"
              />

              {/* Spinning rear wheel */}
              <g className="origin-[29px_57px] animate-spin-slow">
                <circle cx="29" cy="57" r="6.5" fill="#522a13" />
                <circle cx="29" cy="57" r="2.6" fill="#e9c5a2" />
                <line x1="29" y1="51.5" x2="29" y2="62.5" stroke="#c88e5a" strokeWidth="1.2" />
              </g>
              {/* Spinning front wheel */}
              <g className="origin-[57px_57px] animate-spin-slow">
                <circle cx="57" cy="57" r="6.5" fill="#522a13" />
                <circle cx="57" cy="57" r="2.6" fill="#e9c5a2" />
                <line x1="57" y1="51.5" x2="57" y2="62.5" stroke="#c88e5a" strokeWidth="1.2" />
              </g>
            </svg>

            {cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 min-w-5 place-items-center rounded-full bg-sale px-1 text-[10px] font-bold text-white shadow-sm">
                {cartCount}
              </span>
            )}
          </motion.div>

          <span className="whitespace-nowrap text-[11px] font-semibold text-[#6d3b1c] transition-colors group-hover:text-[#3d2210] md:text-xs">
            Your Cart
          </span>
        </button>

        {/* Streaming touch-scrollable marquee track running behind the trolley basket */}
        <div
          ref={railRef}
          onMouseEnter={() => {
            pausedRef.current = true;
          }}
          onMouseLeave={() => {
            if (!touchingRef.current) pausedRef.current = false;
          }}
          onTouchStart={handleTouchStart}
          onTouchEnd={handleTouchEnd}
          onTouchCancel={handleTouchEnd}
          onScroll={handleScroll}
          className="no-scrollbar flex w-full touch-pan-x items-center gap-2 overflow-x-auto py-3.5 pl-20 pr-4 md:gap-4 md:py-4 md:pl-28 md:pr-8"
        >
          {repeated.map((c, i) => (
            <Link
              key={`${c.id}-${i}`}
              ref={(el) => {
                itemRefs.current[i] = el;
              }}
              to="/shop"
              search={{ cat: c.id }}
              className="group flex min-w-[90px] shrink-0 flex-col items-center gap-2 rounded-2xl px-2 py-1.5 transition-[color] duration-300 hover:-translate-y-1 md:min-w-[110px]"
            >
              <span className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-card shadow-sm ring-1 ring-border/60 transition duration-300 group-hover:-translate-y-0.5 group-hover:scale-105 group-hover:ring-[#c88e5a] group-hover:shadow-md">
                <img
                  src={resolveCategoryImg(c.id, c.image)}
                  alt={c.name}
                  draggable={false}
                  className="h-full w-full object-contain p-1.5 mix-blend-multiply transition duration-500 group-hover:scale-110"
                />
              </span>
              <span className="whitespace-nowrap text-xs font-medium transition-colors group-hover:font-semibold group-hover:text-[#8b5428] md:text-sm">
                {c.name}
              </span>
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
}

function Campaigns() {
  const router = useRouter();
  const promoBanners = useStore((s) => s.promoBanners);
  const list = promoBanners.filter((b) => b.active);

  if (list.length === 0) return null;

  const gridCols =
    list.length === 1 ? "md:grid-cols-1" : list.length === 2 ? "md:grid-cols-2" : "md:grid-cols-3";

  return (
    <section className={cn("mt-12 grid w-full gap-5 px-4 md:px-8", gridCols)}>
      {list.map((b, i) => {
        const hasText = Boolean(b.title.trim() || b.subtitle.trim());
        const target = b.redirectUrl.trim();
        const isExternal = /^https?:\/\//i.test(target);

        return (
          <Reveal key={b.id} delay={i * 0.12}>
            <SpotlightTilt
              tilt={4.5}
              spotlight="rgba(231, 190, 150, 0.22)"
              className="group relative h-48 overflow-hidden rounded-3xl shadow-luxe md:h-52"
            >
              <img
                src={resolveImg(b.image)}
                alt={b.title || "Promotional banner"}
                className="animate-ken-burns absolute inset-0 h-full w-full object-cover transition duration-1000 group-hover:scale-110"
              />
              <span
                aria-hidden="true"
                className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/25 to-transparent transition-transform duration-1000 ease-out group-hover:translate-x-full"
              />
              {hasText && (
                <div
                  className={cn(
                    "absolute inset-0",
                    b.dark
                      ? "bg-gradient-to-r from-navy via-navy/60 to-transparent"
                      : "bg-gradient-to-r from-gold-soft via-gold-soft/50 to-transparent",
                  )}
                />
              )}
              <div
                className={cn(
                  "relative z-10 flex h-full max-w-[65%] flex-col p-7",
                  hasText ? "justify-center" : "justify-end",
                  b.dark ? "text-pearl" : "text-navy",
                )}
              >
                {b.title && (
                  <h3 className="font-display text-3xl leading-tight transition duration-300 group-hover:translate-x-1">
                    {b.title}
                  </h3>
                )}
                {b.subtitle && (
                  <p className="mt-2 text-lg transition duration-300 group-hover:translate-x-1">
                    {b.subtitle.includes("%") ? (
                      <>
                        Upto{" "}
                        <b className={b.dark ? "text-gold-soft" : ""}>
                          {b.subtitle.replace(/^Upto\s+/i, "")}
                        </b>
                      </>
                    ) : (
                      b.subtitle
                    )}
                  </p>
                )}
                {b.showButton && target && (
                  isExternal ? (
                    <a
                      href={target}
                      target="_blank"
                      rel="noopener noreferrer"
                      className={cn(
                        "mt-5 inline-flex w-fit items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-navy transition group-hover:gap-3 group-hover:shadow-md",
                        b.dark ? "bg-pearl" : "bg-pearl/90 shadow-sm",
                      )}
                    >
                      {b.ctaText || "Shop Now"} <ArrowRight className="h-4 w-4" />
                    </a>
                  ) : (
                    <button
                      type="button"
                      onClick={() => void router.navigate({ href: target })}
                      className={cn(
                        "mt-5 inline-flex w-fit items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-navy transition group-hover:gap-3 group-hover:shadow-md",
                        b.dark ? "bg-pearl" : "bg-pearl/90 shadow-sm",
                      )}
                    >
                      {b.ctaText || "Shop Now"} <ArrowRight className="h-4 w-4" />
                    </button>
                  )
                )}
              </div>
            </SpotlightTilt>
          </Reveal>
        );
      })}
    </section>
  );
}

function Trending() {
  const catalogProducts = useStore((s) => s.catalogProducts);
  const list = [...catalogProducts]
    .filter((p) => {
      const resolved = resolveImg(p.image);
      return (
        p.stock > 0 &&
        resolved !== img.bannerPhone &&
        resolved !== img.bannerFashion &&
        resolved !== img.bannerLiving
      );
    })
    .sort((a, b) => b.reviews - a.reviews)
    .slice(0, 6);
  return (
    <section className="mt-10 w-full px-4 md:mt-12 md:px-8">
      <SectionTitle
        title={
          <span className="flex items-center gap-2">
            Trending Now{" "}
            <motion.span
              animate={{ scale: [1, 1.15, 1], rotate: [-4, 4, -4] }}
              transition={{ duration: 2.2, repeat: Infinity, ease: "easeInOut" }}
              className="inline-flex"
            >
              <Flame className="h-7 w-7 fill-sale text-sale" />
            </motion.span>
          </span>
        }
        sub="Most popular products loved by millions"
        right={
          <Link
            to="/shop"
            search={{ sort: "popular" }}
            className="group flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold shadow-sm transition hover:border-[#c88e5a] hover:shadow-md"
          >
            View All Products{" "}
            <ArrowRight className="h-4 w-4 transition-transform duration-300 group-hover:translate-x-1" />
          </Link>
        }
      />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {list.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </div>
    </section>
  );
}

function BestSellers() {
  const rail = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);
  const catalogProducts = useStore((s) => s.catalogProducts);
  const list = [...catalogProducts]
    .filter((p) => p.stock > 0)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 10);

  const scrollByPage = (dir: -1 | 1, manual = false) => {
    const el = rail.current;
    if (!el) return;
    if (manual) {
      pausedRef.current = true;
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
      resumeTimerRef.current = window.setTimeout(() => {
        pausedRef.current = false;
        resumeTimerRef.current = null;
      }, 4500);
    }
    const max = el.scrollWidth - el.clientWidth;
    if (max <= 4) return;
    if (dir < 0 && el.scrollLeft <= 4) {
      el.scrollTo({ left: max, behavior: "smooth" });
    } else if (dir > 0 && el.scrollLeft >= max - 4) {
      el.scrollTo({ left: 0, behavior: "smooth" });
    } else {
      el.scrollBy({ left: dir * el.clientWidth, behavior: "smooth" });
    }
  };

  useEffect(() => {
    if (list.length <= 1) return;
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      return;
    }

    const id = window.setInterval(() => {
      if (pausedRef.current) return;
      const el = rail.current;
      if (!el) return;
      const max = el.scrollWidth - el.clientWidth;
      if (max <= 4) return;
      if (el.scrollLeft >= max - 4) {
        el.scrollTo({ left: 0, behavior: "smooth" });
      } else {
        el.scrollBy({ left: el.clientWidth, behavior: "smooth" });
      }
    }, 3500);

    return () => {
      window.clearInterval(id);
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
      }
    };
  }, [list.length]);

  return (
    <section className="mt-20 w-full px-4 md:mt-24 md:px-8">
      <SectionTitle eyebrow="Best Sellers" title="Loved Beyond Measure" />
      <div
        className="relative"
        onMouseEnter={() => {
          pausedRef.current = true;
        }}
        onMouseLeave={() => {
          pausedRef.current = false;
        }}
        onTouchStart={() => {
          if (resumeTimerRef.current !== null) {
            window.clearTimeout(resumeTimerRef.current);
            resumeTimerRef.current = null;
          }
          pausedRef.current = true;
        }}
        onTouchEnd={() => {
          if (resumeTimerRef.current !== null) {
            window.clearTimeout(resumeTimerRef.current);
          }
          resumeTimerRef.current = window.setTimeout(() => {
            pausedRef.current = false;
            resumeTimerRef.current = null;
          }, 3000);
        }}
      >
        <button
          type="button"
          onClick={() => scrollByPage(-1, true)}
          aria-label="Scroll left"
          className="absolute -left-2 top-[34%] z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-border/80 bg-card/95 text-navy shadow-luxe backdrop-blur-md transition duration-200 hover:scale-110 hover:border-navy hover:bg-navy hover:text-pearl md:-left-4 md:top-1/2 md:h-11 md:w-11"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div
          ref={rail}
          className="no-scrollbar flex snap-x snap-mandatory gap-3 overflow-x-auto scroll-smooth pb-2 touch-pan-x sm:gap-4 lg:gap-5"
        >
          {list.map((p, i) => (
            <div
              key={p.id}
              className="w-[calc((100%-12px)/2)] shrink-0 snap-start sm:w-[calc((100%-32px)/3)] lg:w-[calc((100%-60px)/4)] xl:w-[calc((100%-80px)/5)]"
            >
              <ProductCard product={p} index={i} />
            </div>
          ))}
        </div>
        <button
          type="button"
          onClick={() => scrollByPage(1, true)}
          aria-label="Scroll right"
          className="absolute -right-2 top-[34%] z-10 grid h-10 w-10 -translate-y-1/2 place-items-center rounded-full border border-border/80 bg-navy/95 text-pearl shadow-luxe backdrop-blur-md transition duration-200 hover:scale-110 hover:border-gold hover:bg-gold hover:text-navy md:-right-4 md:top-1/2 md:h-11 md:w-11"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </div>
    </section>
  );
}

function FlashDeals() {
  const flashSale = useStore((s) => s.flashSale);
  const catalogProducts = useStore((st) => st.catalogProducts);
  const { days, hours, minutes, seconds, hasDays } = useCountdown(flashSale.endsAt);

  if (!flashSale.active) return null;

  const inStock = catalogProducts.filter((p) => p.stock > 0);
  const curated = flashSale.productIds
    .map((id) => inStock.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));

  const deals = (
    curated.length > 0
      ? curated
      : [...inStock].sort((a, b) => a.price / a.mrp - b.price / b.mrp)
  ).slice(0, Math.max(1, flashSale.maxProducts || 4));

  if (deals.length === 0) return null;

  const timerUnits = hasDays
    ? [
        [days, "Days"],
        [hours, "Hrs"],
        [minutes, "Min"],
        [seconds, "Sec"],
      ]
    : [
        [hours, "Hrs"],
        [minutes, "Min"],
        [seconds, "Sec"],
      ];

  return (
    <section className="mt-14 w-full px-4 md:mt-20 md:px-8">
      <div className="grid items-center gap-5 rounded-3xl bg-pearl-gradient p-4 shadow-luxe ring-1 ring-border sm:p-6 lg:grid-cols-[290px_1fr] lg:gap-7 lg:rounded-[2rem] lg:p-7">
        <Reveal className="flex flex-col justify-center">
          <div className="flex flex-wrap items-center justify-between gap-2 lg:block">
            <div>
              <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.25em] text-sale">
                <Zap className="h-3.5 w-3.5 animate-pulse fill-sale" />{" "}
                {flashSale.badgeText || "Flash Sale"}
              </p>
              <h2 className="mt-1.5 font-display text-3xl leading-tight sm:text-4xl">
                {flashSale.title}{" "}
                <i className="text-gold-gradient">{flashSale.highlight}</i>
              </h2>
              {flashSale.subtitle && (
                <p className="mt-1 text-xs text-muted-foreground sm:text-sm">
                  {flashSale.subtitle}
                </p>
              )}
            </div>
            <Link
              to="/deals"
              className="shimmer inline-flex w-fit items-center gap-1.5 rounded-full bg-gold-gradient px-4 py-2 text-xs font-semibold text-gold-foreground shadow-gold transition hover:scale-[1.03] lg:hidden"
            >
              {flashSale.ctaText || "Shop all deals"} <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
          <div className="mt-3.5 flex gap-2 sm:mt-4 sm:gap-2.5" style={{ perspective: 450 }}>
            {timerUnits.map(([v, l]) => (
              <div
                key={l}
                className="min-w-[3.25rem] flex-1 rounded-xl bg-navy px-2 py-2 text-center text-pearl shadow-sm ring-1 ring-gold/20 sm:max-w-[4.25rem] sm:flex-none sm:py-2.5"
              >
                <AnimatePresence mode="popLayout">
                  <motion.p
                    key={v}
                    initial={{ rotateX: -70, y: -8, opacity: 0 }}
                    animate={{ rotateX: 0, y: 0, opacity: 1 }}
                    exit={{ rotateX: 70, y: 8, opacity: 0 }}
                    transition={{ duration: 0.35, ease: [0.22, 1, 0.36, 1] }}
                    className="font-display text-xl leading-none sm:text-2xl"
                  >
                    {v}
                  </motion.p>
                </AnimatePresence>
                <p className="mt-1 text-[9px] uppercase tracking-widest text-gold-soft">{l}</p>
              </div>
            ))}
          </div>
          <Link
            to="/deals"
            className="shimmer mt-5 hidden w-fit items-center gap-2 rounded-full bg-gold-gradient px-6 py-2.5 text-sm font-semibold text-gold-foreground shadow-gold transition hover:scale-[1.03] lg:inline-flex"
          >
            {flashSale.ctaText || "Shop all deals"} <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
          {deals.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </div>
    </section>
  );
}

function LuxuryRibbon() {
  const phrases = [
    "CURATED ATELIERS",
    "VERIFIED ARTISANS",
    "EXPRESS INSURED DELIVERY",
    "30-DAY ASSURANCE",
    "HANDCRAFTED LUXURY",
    "GUJJU NI DUKAN ORIGINALS",
  ];
  const repeated = [...phrases, ...phrases, ...phrases, ...phrases];
  return (
    <div className="mt-16 overflow-hidden border-y border-[#c88e5a]/25 bg-gradient-to-r from-[#f8efe3] via-[#f3e4d0] to-[#f8efe3] py-3.5 md:mt-20">
      <div className="flex w-max animate-marquee-trust items-center gap-8 text-[11px] font-semibold tracking-[0.28em] text-[#6d3b1c]">
        {repeated.map((text, idx) => (
          <span key={idx} className="flex items-center gap-8 whitespace-nowrap">
            <span>{text}</span>
            <Sparkles className="h-3.5 w-3.5 text-[#c88e5a]" />
          </span>
        ))}
      </div>
    </div>
  );
}

function Recent() {
  const recent = useStore((s) => s.recent);
  const catalogProducts = useStore((s) => s.catalogProducts);
  const list = (
    recent.length
      ? recent
          .map((id) => catalogProducts.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => !!p)
      : catalogProducts.slice(6, 12)
  ).slice(0, 6);
  return (
    <section className="mt-24 w-full px-4 md:px-8">
      <SectionTitle
        eyebrow={recent.length ? "Recently Viewed" : "Picked for you"}
        title={recent.length ? "Continue where you left off" : "You might also love"}
      />
      <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-6">
        {list.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </div>
    </section>
  );
}
