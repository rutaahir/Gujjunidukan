import { createFileRoute, Link, useRouter } from "@tanstack/react-router";
import {
  AnimatePresence,
  motion,
  useMotionValue,
  useScroll,
  useSpring,
  useTransform,
} from "framer-motion";
import {
  ArrowRight,
  BadgeCheck,
  ChevronLeft,
  ChevronRight,
  Crown,
  Flame,
  Sparkles,
  Zap,
  CookingPot,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { categories, products, vendors } from "@/lib/data";
import { img, resolveCategoryImg, resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { Reveal, SectionTitle } from "@/components/shop/bits";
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
    <div className="overflow-x-hidden">
      <CategoryRail />
      <Trending />
      <Campaigns />
      <BestSellers />
      <FlashDeals />
      <Recent />
    </div>
  );
}

function CategoryRail() {
  const catalogCategories = useStore((s) => s.catalogCategories);
  const sourceCats = catalogCategories.length > 0 ? catalogCategories : categories;
  const repeated = Array.from({ length: 6 }, () => sourceCats).flat();

  const railRef = useRef<HTMLDivElement>(null);
  const pausedRef = useRef(false);
  const touchingRef = useRef(false);
  const resumeTimerRef = useRef<number | null>(null);

  useEffect(() => {
    const el = railRef.current;
    if (!el) return;

    const half = el.scrollWidth / 2;
    if (half > 0 && el.scrollLeft < 2) {
      el.scrollLeft = half / 2;
    }

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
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
      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (resumeTimerRef.current !== null) {
        window.clearTimeout(resumeTimerRef.current);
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
    if (touchingRef.current) return;
    const el = railRef.current;
    if (!el) return;
    const half = el.scrollWidth / 2;
    if (half <= 0) return;
    if (el.scrollLeft >= half) {
      el.scrollLeft -= half;
    } else if (el.scrollLeft <= 1) {
      el.scrollLeft += half;
    }
  };

  return (
    <div className="relative z-10 w-full pt-24">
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
        className="no-scrollbar flex w-full touch-pan-x items-center gap-2 overflow-x-auto px-4 py-3 md:gap-4 md:px-8"
      >
        {repeated.map((c, i) => (
          <Link
            key={`${c.id}-${i}`}
            to="/shop"
            search={{ cat: c.id }}
            className="group flex min-w-[92px] shrink-0 flex-col items-center gap-2 rounded-2xl px-2 py-2 transition duration-300 hover:-translate-y-1 md:min-w-[112px]"
          >
            <span className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-card shadow-sm ring-1 ring-border/60 transition duration-300 group-hover:scale-105 group-hover:shadow-md">
              <img
                src={resolveCategoryImg(c.id, c.image)}
                alt={c.name}
                draggable={false}
                className="h-full w-full object-contain p-1.5 mix-blend-multiply"
              />
            </span>
            <span className="whitespace-nowrap text-xs font-medium group-hover:font-semibold md:text-sm">
              {c.name}
            </span>
          </Link>
        ))}
      </div>
    </div>
  );
}

function TiltCard({ children, className }: { children: React.ReactNode; className?: string }) {
  const rx = useMotionValue(0),
    ry = useMotionValue(0);
  return (
    <motion.div
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        ry.set(((e.clientX - r.left) / r.width - 0.5) * 8);
        rx.set(-((e.clientY - r.top) / r.height - 0.5) * 8);
      }}
      onMouseLeave={() => {
        rx.set(0);
        ry.set(0);
      }}
      style={{ rotateX: rx, rotateY: ry, transformPerspective: 900 }}
      className={className}
    >
      {children}
    </motion.div>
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
            <TiltCard className="group relative h-48 overflow-hidden rounded-3xl shadow-luxe md:h-52">
              <img
                src={resolveImg(b.image)}
                alt={b.title || "Promotional banner"}
                className="absolute inset-0 h-full w-full object-cover transition duration-1000 group-hover:scale-110"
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
                  "relative flex h-full max-w-[65%] flex-col p-7",
                  hasText ? "justify-center" : "justify-end",
                  b.dark ? "text-pearl" : "text-navy",
                )}
              >
                {b.title && <h3 className="font-display text-3xl leading-tight">{b.title}</h3>}
                {b.subtitle && (
                  <p className="mt-2 text-lg">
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
                        "mt-5 inline-flex w-fit items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-navy transition group-hover:gap-3",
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
                        "mt-5 inline-flex w-fit items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-navy transition group-hover:gap-3",
                        b.dark ? "bg-pearl" : "bg-pearl/90 shadow-sm",
                      )}
                    >
                      {b.ctaText || "Shop Now"} <ArrowRight className="h-4 w-4" />
                    </button>
                  )
                )}
              </div>
            </TiltCard>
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
            Trending Now <Flame className="h-7 w-7 fill-sale text-sale" />
          </span>
        }
        sub="Most popular products loved by millions"
        right={
          <Link
            to="/shop"
            search={{ sort: "popular" }}
            className="flex items-center gap-2 rounded-full border border-border bg-card px-5 py-2.5 text-sm font-semibold shadow-sm transition hover:border-gold"
          >
            View All Products <ArrowRight className="h-4 w-4" />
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
  const catalogProducts = useStore((s) => s.catalogProducts);
  const list = [...catalogProducts]
    .filter((p) => p.stock > 0)
    .sort((a, b) => b.rating - a.rating)
    .slice(0, 10);
  return (
    <section className="mt-24 w-full px-4 md:px-8">
      <SectionTitle
        eyebrow="Best Sellers"
        title="Loved Beyond Measure"
        right={
          <div className="flex gap-2">
            <button
              onClick={() => rail.current?.scrollBy({ left: -600, behavior: "smooth" })}
              aria-label="Scroll left"
              className="grid h-11 w-11 place-items-center rounded-full border border-border bg-card"
            >
              <ChevronLeft className="h-5 w-5" />
            </button>
            <button
              onClick={() => rail.current?.scrollBy({ left: 600, behavior: "smooth" })}
              aria-label="Scroll right"
              className="grid h-11 w-11 place-items-center rounded-full bg-navy text-pearl"
            >
              <ChevronRight className="h-5 w-5" />
            </button>
          </div>
        }
      />
      <div ref={rail} className="no-scrollbar -mx-4 flex snap-x gap-5 overflow-x-auto px-4 pb-4">
        {list.map((p, i) => (
          <div key={p.id} className="w-64 shrink-0 snap-start">
            <ProductCard product={p} index={i} />
          </div>
        ))}
      </div>
    </section>
  );
}

function FlashDeals() {
  const [h, m, s] = useCountdown();
  const catalogProducts = useStore((st) => st.catalogProducts);
  const deals = [...catalogProducts]
    .filter((p) => p.stock > 0)
    .sort((a, b) => a.price / a.mrp - b.price / b.mrp)
    .slice(0, 4);
  return (
    <section className="mt-24 w-full px-4 md:px-8">
      <div className="grid gap-6 rounded-[2.5rem] bg-pearl-gradient p-6 shadow-luxe ring-1 ring-border md:grid-cols-[360px_1fr] md:p-10">
        <Reveal className="flex flex-col justify-center">
          <p className="flex items-center gap-2 text-xs font-bold uppercase tracking-[0.3em] text-sale">
            <Zap className="h-4 w-4 fill-sale" /> Flash Sale
          </p>
          <h2 className="mt-3 font-display text-5xl">
            Exclusive
            <br />
            <i className="text-gold-gradient">Deals</i>
          </h2>
          <p className="mt-3 text-muted-foreground">Ends tonight at midnight.</p>
          <div className="mt-6 flex gap-3">
            {[
              [h, "Hrs"],
              [m, "Min"],
              [s, "Sec"],
            ].map(([v, l]) => (
              <div key={l} className="w-20 rounded-2xl bg-navy py-3 text-center text-pearl">
                <AnimatePresence mode="popLayout">
                  <motion.p
                    key={v}
                    initial={{ y: -20, opacity: 0 }}
                    animate={{ y: 0, opacity: 1 }}
                    exit={{ y: 20, opacity: 0 }}
                    className="font-display text-3xl"
                  >
                    {v}
                  </motion.p>
                </AnimatePresence>
                <p className="text-[10px] uppercase tracking-widest text-gold-soft">{l}</p>
              </div>
            ))}
          </div>
          <Link
            to="/deals"
            className="mt-8 inline-flex w-fit items-center gap-2 rounded-full bg-gold-gradient px-7 py-3.5 font-semibold text-gold-foreground shadow-gold"
          >
            Shop all deals <ArrowRight className="h-4 w-4" />
          </Link>
        </Reveal>
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
          {deals.map((p, i) => (
            <ProductCard key={p.id} product={p} index={i} />
          ))}
        </div>
      </div>
    </section>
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
