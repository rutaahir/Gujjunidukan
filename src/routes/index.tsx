import { createFileRoute, Link } from "@tanstack/react-router";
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
  Play,
  ShieldCheck,
  Sparkles,
  X,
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
      { title: "Nexora — Dream Bigger, Shop Smarter" },
      {
        name: "description",
        content:
          "Discover premium products from verified sellers, cinematic campaigns and up to 70% off on Nexora.",
      },
      { property: "og:title", content: "Nexora — Dream Bigger, Shop Smarter" },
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
      <Hero />
      <CategoryRail />
      <Campaigns />
      <Trending />
      <Marquee />
      <Editorial />
      <BestSellers />
      <Spotlight />
      <FlashDeals />
      <Recent />
    </div>
  );
}

function Hero() {
  const ref = useRef<HTMLDivElement>(null);
  const mx = useMotionValue(0),
    my = useMotionValue(0);
  const sx = useSpring(mx, { stiffness: 60, damping: 20 }),
    sy = useSpring(my, { stiffness: 60, damping: 20 });
  const bgX = useTransform(sx, (v) => v * -18),
    bgY = useTransform(sy, (v) => v * -12);
  const cardX = useTransform(sx, (v) => v * 30),
    cardY = useTransform(sy, (v) => v * 20);
  const rotY = useTransform(sx, (v) => -18 + v * 10),
    rotX = useTransform(sy, (v) => 8 - v * 8);
  const { scrollY } = useScroll();
  const scrollBg = useTransform(scrollY, [0, 800], [0, 160]);
  const [video, setVideo] = useState(false);
  const words = ["Dream", "Bigger"];

  return (
    <section
      ref={ref}
      onMouseMove={(e) => {
        const r = e.currentTarget.getBoundingClientRect();
        mx.set((e.clientX - r.left) / r.width - 0.5);
        my.set((e.clientY - r.top) / r.height - 0.5);
      }}
      className="relative min-h-[760px] overflow-hidden md:h-[100vh] md:max-h-[880px]"
    >
      <motion.div style={{ x: bgX, y: scrollBg }} className="absolute -inset-10">
        <motion.img
          style={{ y: bgY }}
          initial={{ scale: 1.15, opacity: 0 }}
          animate={{ scale: 1.05, opacity: 1 }}
          transition={{ duration: 2, ease: [0.22, 1, 0.36, 1] }}
          src={img.hero}
          alt="Woman with luxury shopping bags in front of a pearl and gold mall"
          className="h-full w-full object-cover object-[70%_center]"
        />
      </motion.div>
      <div className="absolute inset-0 bg-gradient-to-r from-pearl/95 via-pearl/55 to-transparent" />
      <div className="absolute inset-x-0 bottom-0 h-48 bg-gradient-to-t from-background to-transparent" />
      {/* gold light sweeps */}
      <svg
        className="pointer-events-none absolute inset-0 h-full w-full"
        viewBox="0 0 1440 880"
        preserveAspectRatio="none"
        aria-hidden
      >
        <motion.path
          d="M-50 700 C 300 520, 600 900, 1500 560"
          stroke="url(#g)"
          strokeWidth="2.5"
          fill="none"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 3, delay: 0.6 }}
        />
        <motion.path
          d="M-50 760 C 400 600, 800 960, 1500 640"
          stroke="url(#g)"
          strokeWidth="1"
          fill="none"
          initial={{ pathLength: 0 }}
          animate={{ pathLength: 1 }}
          transition={{ duration: 3.4, delay: 0.9 }}
        />
        <defs>
          <linearGradient id="g" x1="0" x2="1">
            <stop offset="0" stopColor="var(--gold)" stopOpacity="0" />
            <stop offset=".5" stopColor="var(--gold)" />
            <stop offset="1" stopColor="var(--gold-soft)" stopOpacity="0" />
          </linearGradient>
        </defs>
      </svg>
      {Array.from({ length: 14 }).map((_, i) => (
        <motion.span
          key={i}
          className="absolute h-1.5 w-1.5 rounded-full bg-gold"
          style={{ left: `${(i * 37) % 100}%`, top: `${20 + ((i * 53) % 60)}%` }}
          animate={{ y: [0, -40, 0], opacity: [0, 1, 0] }}
          transition={{ duration: 4 + (i % 4), repeat: Infinity, delay: i * 0.4 }}
        />
      ))}

      <div className="relative mx-auto flex h-full max-w-[1440px] items-center px-4 pt-40 md:px-10 md:pt-28">
        <motion.div
          initial={{ opacity: 0, x: -30 }}
          animate={{ opacity: 1, x: 0 }}
          transition={{ delay: 0.8 }}
          className="glass mr-14 hidden flex-col gap-7 rounded-3xl px-5 py-7 text-center shadow-luxe lg:flex"
        >
          {[
            [Crown, "Premium", "Quality"],
            [Zap, "Fast", "Delivery"],
            [ShieldCheck, "Secure", "Payments"],
          ].map(([I, a, b], i) => {
            const Icon = I as typeof Crown;
            return (
              <motion.div
                key={i}
                whileHover={{ scale: 1.08 }}
                className="flex flex-col items-center"
              >
                <Icon className="mb-1.5 h-7 w-7 fill-navy/90 text-navy" />
                <span className="text-sm font-semibold leading-tight">
                  {a as string}
                  <br />
                  {b as string}
                </span>
              </motion.div>
            );
          })}
        </motion.div>
        <div className="max-w-xl">
          <h1 className="font-display text-6xl leading-[0.95] tracking-tight text-foreground md:text-[86px]">
            <span className="block overflow-hidden">
              {words.map((w, i) => (
                <motion.span
                  key={w}
                  className="mr-4 inline-block"
                  initial={{ y: "110%" }}
                  animate={{ y: 0 }}
                  transition={{ duration: 1, delay: 0.3 + i * 0.12, ease: [0.22, 1, 0.36, 1] }}
                >
                  {w}
                </motion.span>
              ))}
            </span>
            <span className="block overflow-hidden pb-3">
              <motion.span
                className="mr-4 inline-block"
                initial={{ y: "110%" }}
                animate={{ y: 0 }}
                transition={{ duration: 1, delay: 0.55, ease: [0.22, 1, 0.36, 1] }}
              >
                Shop
              </motion.span>
              <motion.span
                className="inline-block italic text-gold-gradient"
                initial={{ y: "110%", rotate: 6 }}
                animate={{ y: 0, rotate: 0 }}
                transition={{ duration: 1.1, delay: 0.7, ease: [0.22, 1, 0.36, 1] }}
              >
                Smarter
              </motion.span>
            </span>
          </h1>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1 }}
            className="mt-6 max-w-md text-lg text-foreground/80"
          >
            Discover premium products, unbeatable deals and a seamless shopping experience.
          </motion.p>
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ delay: 1.15 }}
            className="mt-9 flex items-center gap-6"
          >
            <Link
              to="/shop"
              className="shimmer group flex items-center gap-3 rounded-full bg-gold-gradient px-8 py-4 font-semibold text-gold-foreground shadow-gold transition hover:-translate-y-0.5"
            >
              Shop Now <ArrowRight className="h-4 w-4 transition group-hover:translate-x-1" />
            </Link>
            <button
              onClick={() => setVideo(true)}
              className="group flex items-center gap-3 font-medium"
            >
              <span className="relative grid h-12 w-12 place-items-center rounded-full border-2 border-foreground">
                <span className="absolute inset-0 animate-ping rounded-full border border-gold opacity-60" />
                <Play className="h-4 w-4 fill-foreground" />
              </span>
              Watch Video
            </button>
          </motion.div>
        </div>
      </div>

      {/* 3D floating deal card */}
      <motion.div
        style={{ x: cardX, y: cardY, rotateY: rotY, rotateX: rotX, transformPerspective: 1000 }}
        initial={{ opacity: 0, scale: 0.8 }}
        animate={{ opacity: 1, scale: 1 }}
        transition={{ delay: 1.2, duration: 1 }}
        className="absolute right-[8%] top-[30%] hidden xl:block"
      >
        <div className="animate-floaty">
          <div
            className="relative w-64 rounded-[2rem] bg-navy-gradient p-8 text-pearl shadow-luxe ring-1 ring-gold/40"
            style={{ transform: "rotate(-8deg)" }}
          >
            <Sparkles className="absolute right-8 top-20 h-5 w-5 text-gold-soft" />
            <p className="font-display text-2xl italic">Big Savings</p>
            <p className="font-display text-2xl italic">Up to</p>
            <p className="font-display text-5xl italic">
              70% <span className="text-4xl">OFF</span>
            </p>
            <Link
              to="/deals"
              className="mt-6 inline-flex items-center gap-2 rounded-full bg-gold-gradient px-5 py-2.5 text-sm font-semibold text-navy shadow-gold transition hover:scale-105"
            >
              Grab Deal <ArrowRight className="h-4 w-4" />
            </Link>
          </div>
        </div>
      </motion.div>

      <AnimatePresence>
        {video && (
          <motion.div
            className="fixed inset-0 z-[90] grid place-items-center bg-navy/80 p-4 backdrop-blur"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setVideo(false)}
          >
            <motion.div
              initial={{ scale: 0.9 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0.9 }}
              onClick={(e) => e.stopPropagation()}
              className="relative aspect-video w-full max-w-4xl overflow-hidden rounded-3xl shadow-luxe"
            >
              <motion.img
                src={img.hero}
                alt=""
                className="h-full w-full object-cover"
                animate={{ scale: [1, 1.15] }}
                transition={{ duration: 12, ease: "linear" }}
              />
              <div className="absolute inset-0 grid place-items-center bg-navy/30 text-center text-pearl">
                <div>
                  <p className="font-display text-5xl italic">The Nexora Story</p>
                  <p className="mt-3 text-pearl/80">
                    Shop beyond limits — 1,200+ verified sellers, 40 countries.
                  </p>
                </div>
              </div>
              <button
                onClick={() => setVideo(false)}
                aria-label="Close video"
                className="absolute right-4 top-4 grid h-10 w-10 place-items-center rounded-full bg-pearl text-navy"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </section>
  );
}

function CategoryRail() {
  const [active, setActive] = useState(4);
  const rail = useRef<HTMLDivElement>(null);
  const items = [
    ...categories.slice(0, 6).map((c) => ({ ...c, icon: null as null | typeof CookingPot })),
    { id: "home" as const, name: "Kitchen", image: "", icon: CookingPot, blurb: "", subs: [] },
    ...categories.slice(6).map((c) => ({ ...c, icon: null })),
  ];
  const scroll = (d: number) => {
    setActive((a) => (a + d + items.length) % items.length);
    rail.current?.scrollBy({ left: d * 160, behavior: "smooth" });
  };
  return (
    <div className="relative z-10 mx-auto -mt-28 max-w-[1440px] px-4 md:px-10">
      <motion.div
        initial={{ opacity: 0, y: 60 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 1.3, duration: 0.9, ease: [0.22, 1, 0.36, 1] }}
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
  const list = [
    {
      title: "Phone 17 Pro",
      sub: "Bigger. Brighter. Bolder.",
      cta: "Shop Now",
      image: img.bannerPhone,
      dark: true,
      to: "nexora-phone-17",
    },
    {
      title: "Fashion Collection",
      sub: "Upto 60% OFF",
      cta: "Explore Collection",
      image: img.bannerFashion,
      dark: false,
      cat: "fashion",
    },
    {
      title: "Smart Living Made Easy",
      sub: "Upto 50% OFF",
      cta: "Shop Smart",
      image: img.bannerLiving,
      dark: true,
      to: "nexora-living-trio",
    },
  ];
  return (
    <section className="mx-auto mt-12 grid max-w-[1440px] gap-5 px-4 md:grid-cols-3 md:px-10">
      {list.map((b, i) => (
        <Reveal key={b.title} delay={i * 0.12}>
          <TiltCard className="group relative h-48 overflow-hidden rounded-3xl shadow-luxe md:h-52">
            <img
              src={b.image}
              alt={b.title}
              className="absolute inset-0 h-full w-full object-cover transition duration-1000 group-hover:scale-110"
            />
            <div
              className={cn(
                "absolute inset-0",
                b.dark
                  ? "bg-gradient-to-r from-navy via-navy/60 to-transparent"
                  : "bg-gradient-to-r from-gold-soft via-gold-soft/50 to-transparent",
              )}
            />
            <div
              className={cn(
                "relative flex h-full max-w-[60%] flex-col justify-center p-7",
                b.dark ? "text-pearl" : "text-navy",
              )}
            >
              <h3 className="font-display text-3xl leading-tight">{b.title}</h3>
              <p className="mt-2 text-lg">
                {b.sub.includes("%") ? (
                  <>
                    Upto{" "}
                    <b className={b.dark ? "text-gold-soft" : ""}>{b.sub.replace("Upto ", "")}</b>
                  </>
                ) : (
                  b.sub
                )}
              </p>
              {b.to ? (
                <Link
                  to="/product/$id"
                  params={{ id: b.to }}
                  className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-pearl px-5 py-2 text-sm font-semibold text-navy transition group-hover:gap-3"
                >
                  {b.cta} <ArrowRight className="h-4 w-4" />
                </Link>
              ) : (
                <Link
                  to="/shop"
                  search={{ cat: b.cat }}
                  className="mt-5 inline-flex w-fit items-center gap-2 rounded-full bg-pearl/80 px-5 py-2 text-sm font-semibold text-navy transition group-hover:gap-3"
                >
                  {b.cta} <ArrowRight className="h-4 w-4" />
                </Link>
              )}
            </div>
          </TiltCard>
        </Reveal>
      ))}
    </section>
  );
}

function Trending() {
  const list = [...products]
    .sort((a, b) => b.reviews - a.reviews)
    .filter(
      (p) =>
        p.image !== img.bannerPhone &&
        p.image !== img.bannerFashion &&
        p.image !== img.bannerLiving,
    )
    .slice(0, 6);
  return (
    <section className="mx-auto mt-20 max-w-[1440px] px-4 md:px-10">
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

function Marquee() {
  const brands = [
    "AURUM",
    "MAISON ELLE",
    "CASA LUXE",
    "GLOW LAB",
    "STRIDE & CO.",
    "INKWELL",
    "LUMEN",
    "NOVA",
    "KIDVERSE",
  ];
  return (
    <div className="mt-24 overflow-hidden border-y border-border bg-card py-6">
      <div className="flex w-max animate-marquee gap-16">
        {[...brands, ...brands].map((b, i) => (
          <span
            key={i}
            className="flex items-center gap-16 font-display text-2xl tracking-[0.25em] text-muted-foreground"
          >
            {b}
            <Sparkles className="h-4 w-4 text-gold" />
          </span>
        ))}
      </div>
    </div>
  );
}

function Editorial() {
  const ref = useRef<HTMLDivElement>(null);
  const { scrollYProgress } = useScroll({ target: ref, offset: ["start end", "end start"] });
  const y1 = useTransform(scrollYProgress, [0, 1], [80, -80]);
  const y2 = useTransform(scrollYProgress, [0, 1], [-40, 60]);
  return (
    <section ref={ref} className="mx-auto mt-24 max-w-[1440px] px-4 md:px-10">
      <SectionTitle
        eyebrow="Featured Collections"
        title={
          <>
            The Autumn <i className="text-gold-gradient">Atelier</i>
          </>
        }
        sub="Campaign stories from our finest houses"
      />
      <div className="grid gap-5 md:grid-cols-12 md:grid-rows-2">
        <Link
          to="/shop"
          search={{ cat: "fashion" }}
          className="group relative h-[420px] overflow-hidden rounded-[2rem] md:col-span-7 md:row-span-2 md:h-[640px]"
        >
          <motion.img
            style={{ y: y1 }}
            src={img.bannerFashion}
            alt="Fashion atelier"
            className="absolute -inset-y-20 h-[calc(100%+160px)] w-full object-cover"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-navy/80 via-transparent" />
          <div className="absolute bottom-0 p-10 text-pearl">
            <p className="text-xs uppercase tracking-[0.3em] text-gold-soft">
              Maison Elle × Nexora
            </p>
            <h3 className="mt-3 font-display text-5xl">Quiet Luxury</h3>
            <p className="mt-2 max-w-sm text-pearl/80">
              Camel, ivory and noir — the season's essential palette.
            </p>
            <span className="mt-5 inline-flex items-center gap-2 border-b border-gold pb-1 text-sm font-semibold transition group-hover:gap-4">
              Discover the edit <ArrowRight className="h-4 w-4" />
            </span>
          </div>
        </Link>
        <Link
          to="/shop"
          search={{ cat: "electronics" }}
          className="group relative h-72 overflow-hidden rounded-[2rem] bg-navy md:col-span-5 md:h-auto"
        >
          <motion.img
            style={{ y: y2 }}
            src={img.bannerLiving}
            alt="Smart living"
            className="absolute inset-0 h-full w-full scale-110 object-cover transition duration-700 group-hover:scale-125"
          />
          <div className="absolute left-8 top-8 text-pearl">
            <p className="text-xs uppercase tracking-[0.3em] text-gold-soft">Sound Studio</p>
            <h3 className="mt-2 font-display text-3xl">Hear every detail</h3>
          </div>
        </Link>
        <div className="grid grid-cols-2 gap-5 md:col-span-5">
          <Link
            to="/shop"
            search={{ cat: "home" }}
            className="group relative overflow-hidden rounded-[2rem] bg-gold-soft p-6"
          >
            <img
              src={img.lamp}
              alt=""
              className="absolute -bottom-6 -right-6 h-44 mix-blend-multiply transition duration-700 group-hover:-translate-y-3 group-hover:rotate-6"
            />
            <h3 className="relative font-display text-2xl">
              Golden
              <br />
              Hour
            </h3>
            <p className="relative text-sm">Home Decor</p>
          </Link>
          <Link
            to="/shop"
            search={{ cat: "beauty" }}
            className="group relative h-56 overflow-hidden rounded-[2rem] bg-card p-6 shadow-sm md:h-auto"
          >
            <img
              src={img.beauty}
              alt=""
              className="absolute -bottom-4 -right-4 h-40 mix-blend-multiply transition duration-700 group-hover:scale-110"
            />
            <h3 className="relative font-display text-2xl">
              Rouge
              <br />
              Ritual
            </h3>
            <p className="relative text-sm text-muted-foreground">Beauty</p>
          </Link>
        </div>
      </div>
    </section>
  );
}

function BestSellers() {
  const rail = useRef<HTMLDivElement>(null);
  const list = [...products].sort((a, b) => b.rating - a.rating).slice(0, 10);
  return (
    <section className="mx-auto mt-24 max-w-[1440px] px-4 md:px-10">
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

function Counter({ to, suffix = "" }: { to: number; suffix?: string }) {
  const [n, setN] = useState(0);
  const ref = useRef<HTMLSpanElement>(null);
  useEffect(() => {
    const el = ref.current;
    if (!el) return;
    const ob = new IntersectionObserver(([e]) => {
      if (!e?.isIntersecting) return;
      ob.disconnect();
      const s = performance.now();
      const tick = (t: number) => {
        const k = Math.min(1, (t - s) / 1600);
        setN(Math.round(to * (1 - Math.pow(1 - k, 3))));
        if (k < 1) requestAnimationFrame(tick);
      };
      requestAnimationFrame(tick);
    });
    ob.observe(el);
    return () => ob.disconnect();
  }, [to]);
  return (
    <span ref={ref}>
      {n.toLocaleString()}
      {suffix}
    </span>
  );
}

function Spotlight() {
  const vs = vendors.filter((v) => v.status === "approved").slice(0, 4);
  return (
    <section className="relative mt-24 overflow-hidden bg-navy-gradient py-20 text-pearl">
      <div className="pointer-events-none absolute -left-40 top-10 h-96 w-96 rounded-full bg-gold/20 blur-3xl" />
      <div className="relative mx-auto max-w-[1440px] px-4 md:px-10">
        <div className="mb-12 grid gap-8 md:grid-cols-[1fr_auto] md:items-end">
          <Reveal>
            <p className="text-xs uppercase tracking-[0.3em] text-gold-soft">
              Marketplace Spotlight
            </p>
            <h2 className="mt-2 font-display text-4xl md:text-5xl">
              Meet the <i className="text-gold-gradient">Makers</i>
            </h2>
          </Reveal>
          <div className="flex gap-10">
            {[
              [1200, "+", "Verified sellers"],
              [40, "", "Countries"],
              [2.4, "M", "Happy customers"],
            ].map(([n, s, l]) => (
              <div key={l as string}>
                <p className="font-display text-4xl text-gold-soft">
                  <Counter
                    to={Number(n) < 10 ? 24 : (n as number)}
                    suffix={Number(n) < 10 ? "L+" : (s as string)}
                  />
                </p>
                <p className="text-sm text-pearl/60">{l as string}</p>
              </div>
            ))}
          </div>
        </div>
        <div className="grid gap-5 md:grid-cols-4">
          {vs.map((v, i) => (
            <Reveal key={v.id} delay={i * 0.1}>
              <Link
                to="/vendor/$id"
                params={{ id: v.id }}
                className="group block overflow-hidden rounded-3xl border border-pearl/10 bg-pearl/5 backdrop-blur transition hover:-translate-y-2 hover:border-gold/50"
              >
                <div className="h-40 overflow-hidden">
                  <img
                    src={v.cover}
                    alt=""
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                  />
                </div>
                <div className="p-5">
                  <p className="flex items-center gap-1.5 font-display text-xl">
                    {v.name} {v.verified && <BadgeCheck className="h-4 w-4 text-gold" />}
                  </p>
                  <p className="text-xs text-gold-soft">
                    {v.tagline} · {v.city}
                  </p>
                  <p className="mt-3 line-clamp-2 text-sm text-pearl/70">{v.story}</p>
                  <p className="mt-4 text-sm font-semibold text-gold-soft">Visit store →</p>
                </div>
              </Link>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
}

function FlashDeals() {
  const [h, m, s] = useCountdown();
  const deals = [...products].sort((a, b) => a.price / a.mrp - b.price / b.mrp).slice(0, 4);
  return (
    <section className="mx-auto mt-24 max-w-[1440px] px-4 md:px-10">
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
  const list = (
    recent.length
      ? recent
          .map((id) => products.find((p) => p.id === id))
          .filter((p): p is NonNullable<typeof p> => !!p)
      : products.slice(6, 12)
  ).slice(0, 6);
  return (
    <section className="mx-auto mt-24 max-w-[1440px] px-4 md:px-10">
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
