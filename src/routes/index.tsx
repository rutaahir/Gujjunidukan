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
  LayoutGrid,
  Sparkles,
  Zap,
  CookingPot,
} from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { categories, products, vendors } from "@/lib/data";
import { img } from "@/lib/images";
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
      <Campaigns />
      <Trending />
      <BestSellers />
      <FlashDeals />
      <Recent />
    </div>
  );
}

function CategoryRail() {
  const [active, setActive] = useState(4);
  const rail = useRef<HTMLDivElement>(null);
  const items = categories.map((c) => ({ ...c, icon: null as null | typeof CookingPot }));
  const scroll = (d: number) => {
    setActive((a) => (a + d + items.length) % items.length);
    rail.current?.scrollBy({ left: d * 160, behavior: "smooth" });
  };
  return (
    <div className="relative z-10 w-full px-4 pt-24 md:px-8 md:pt-28">
      <motion.div
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
        className="glass flex items-center gap-2 rounded-[2.5rem] px-3 py-3 shadow-luxe md:px-6"
      >
        <button
          onClick={() => scroll(-1)}
          aria-label="Previous"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card shadow"
        >
          <ChevronLeft className="h-5 w-5" />
        </button>
        <div
          ref={rail}
          className="no-scrollbar flex flex-1 items-center justify-between gap-1 overflow-x-auto py-4"
        >
          {items.map((c, i) => (
            <Link
              key={c.name}
              to="/shop"
              search={{ cat: c.id }}
              onMouseEnter={() => setActive(i)}
              className="relative flex min-w-[110px] flex-col items-center gap-2 px-2 py-2"
            >
              {active === i && (
                <motion.span
                  layoutId="catActive"
                  className="absolute -inset-y-5 inset-x-0 rounded-[1.75rem] bg-card shadow-luxe"
                  transition={{ type: "spring", stiffness: 300, damping: 28 }}
                />
              )}
              <motion.span
                animate={{ scale: active === i ? 1.18 : 1, y: active === i ? -6 : 0 }}
                className="relative grid h-16 w-16 place-items-center overflow-hidden rounded-full bg-pearl-gradient"
              >
                {c.icon ? (
                  <c.icon className="h-8 w-8 text-navy" />
                ) : (
                  <img
                    src={c.image}
                    alt=""
                    className={cn(
                      "h-full w-full mix-blend-multiply",
                      c.id === "mobiles"
                        ? "scale-[2.2] object-cover object-[78%_40%]"
                        : "object-contain",
                    )}
                  />
                )}
              </motion.span>
              <span className={cn("relative text-sm", active === i ? "font-bold" : "font-medium")}>
                {c.name}
              </span>
            </Link>
          ))}
          <Link to="/shop" className="flex min-w-[90px] flex-col items-center gap-2 py-2">
            <span className="grid h-16 w-16 place-items-center rounded-full bg-muted">
              <LayoutGrid className="h-7 w-7 text-navy" />
            </span>
            <span className="text-sm font-medium">More</span>
          </Link>
        </div>
        <button
          onClick={() => scroll(1)}
          aria-label="Next"
          className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-card shadow"
        >
          <ChevronRight className="h-5 w-5" />
        </button>
      </motion.div>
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
                src={b.image}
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
    .filter(
      (p) =>
        p.stock > 0 &&
        p.image !== img.bannerPhone &&
        p.image !== img.bannerFashion &&
        p.image !== img.bannerLiving,
    )
    .sort((a, b) => b.reviews - a.reviews)
    .slice(0, 6);
  return (
    <section className="mt-20 w-full px-4 md:px-8">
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
