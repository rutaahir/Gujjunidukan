import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  ChevronRight,
  Heart,
  MapPin,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Truck,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { discount, getProduct, getVendor, inr, products, reviewsSample } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { SectionTitle, Stars } from "@/components/shop/bits";
import { cn } from "@/lib/utils";
import { fetchProductByIdFn, getProductReviewsFn, submitProductReviewFn, toggleWishlistFn } from "@/lib/api";
import { FREE_SHIPPING_MIN, SHIPPING_FEE } from "@/lib/pricing";
import type { ProductReviewRecord } from "@/lib/marketplace.server";

export const Route = createFileRoute("/product/$id")({
  loader: async ({ params }) => {
    const dbProduct = await fetchProductByIdFn({ data: params.id });
    const p = dbProduct ?? useStore.getState().getProductById(params.id) ?? getProduct(params.id);
    if (!p) throw notFound();
    return { product: p, name: p.name, description: p.description };
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} — Gujju ni Dukan` },
          { name: "description", content: loaderData.description },
          { property: "og:title", content: `${loaderData.name} — Gujju ni Dukan` },
          { property: "og:description", content: loaderData.description },
          { property: "og:type", content: "product" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Product not found — Gujju ni Dukan" }, { name: "robots", content: "noindex" }],
  }),
  component: ProductPage,
});

const swatch: Record<string, string> = {
  Midnight: "bg-navy",
  Gold: "bg-gold",
  Pearl: "bg-pearl",
  Navy: "bg-navy-soft",
  Noir: "bg-foreground",
  Cognac: "bg-gold-deep",
  Rosso: "bg-sale",
  Brass: "bg-gold",
  Champagne: "bg-gold-soft",
  Silver: "bg-muted",
  Titanium: "bg-muted-foreground",
  "Midnight Blue": "bg-navy",
  Camel: "bg-gold-soft",
  Ivory: "bg-pearl",
  Rouge: "bg-sale",
  Nude: "bg-accent",
  Berry: "bg-destructive",
  Honey: "bg-gold",
  Black: "bg-foreground",
  Hardcover: "bg-navy-soft",
};

function ProductPage() {
  const { id } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const p = loaderData?.product ?? getProduct(id)!;
  const catalogProducts = useStore((s) => s.catalogProducts);
  const catalogVendors = useStore((s) => s.catalogVendors);
  const vendor = catalogVendors.find((v) => v.id === p.vendorId) ?? getVendor(p.vendorId);
  const navigate = useNavigate();
  const [view, setView] = useState(0);
  const [color, setColor] = useState(p.colors[0] ?? "");
  const [size, setSize] = useState(p.sizes?.[0]);
  const [qty, setQty] = useState(1);
  const [tab, setTab] = useState<"desc" | "specs" | "reviews" | "qa">("desc");
  const [zoom, setZoom] = useState<{ x: number; y: number } | null>(null);
  const [pin, setPin] = useState("");
  const [pinMsg, setPinMsg] = useState("");
  const wished = useStore((s) => s.wishlist.includes(p.id));
  const user = useStore((s) => s.user);
  const setAuthModalOpen = useStore((s) => s.setAuthModalOpen);
  const [reviews, setReviews] = useState<ProductReviewRecord[]>([]);
  const [newReview, setNewReview] = useState({ rating: 5, title: "", body: "" });
  const [submittingReview, setSubmittingReview] = useState(false);
  const [questions, setQuestions] = useState([
    {
      q: "Does it come with a warranty?",
      a: "Yes — 1 year manufacturer warranty plus Gujju ni Dukan Assurance.",
    },
  ]);
  const [newQ, setNewQ] = useState("");

  useEffect(() => {
    useStore.getState().view(p.id);
    setView(0);
    setColor(p.colors[0] ?? "");
    setSize(p.sizes?.[0]);
    setQty(1);

    // Fetch live product reviews from MySQL
    void getProductReviewsFn({ data: p.id })
      .then((res) => {
        if (Array.isArray(res)) setReviews(res);
      })
      .catch((err) => console.warn("Could not load reviews:", err));
  }, [p.id, p.colors, p.sizes]);

  const views = [
    { cls: "scale-100", bg: "bg-pearl-gradient" },
    { cls: "scale-125 -rotate-6", bg: "bg-gold-soft/40" },
    { cls: "scale-90 rotate-3", bg: "bg-muted" },
    { cls: "scale-150 translate-x-6", bg: "bg-accent" },
  ];
  const variant = [color, size].filter(Boolean).join(" / ");
  const out = p.stock === 0;
  const similarPool = catalogProducts.length ? catalogProducts : products;
  const similar = similarPool
    .filter((x) => x.category === p.category && x.id !== p.id)
    .concat(similarPool.filter((x) => x.category !== p.category))
    .slice(0, 5);

  return (
    <div className="w-full px-4 pt-24 md:px-8 md:pt-28">
      <nav className="flex items-center gap-1 text-xs text-muted-foreground">
        <Link to="/">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link to="/shop" search={{ cat: p.category }} className="capitalize">
          {p.category}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="text-foreground">{p.name}</span>
      </nav>
      <div className="mt-6 grid gap-12 lg:grid-cols-2">
        <div className="flex gap-4 lg:sticky lg:top-40 lg:self-start">
          <div className="flex flex-col gap-3">
            {views.map((v, i) => (
              <button
                key={i}
                onClick={() => setView(i)}
                className={cn(
                  "h-20 w-20 overflow-hidden rounded-2xl border-2 transition",
                  v.bg,
                  view === i ? "border-gold shadow-gold" : "border-transparent",
                )}
              >
                <img
                  src={resolveImg(p.image)}
                  alt=""
                  className={cn("h-full w-full object-contain mix-blend-multiply", v.cls)}
                />
              </button>
            ))}
          </div>
          <div
            className={cn(
              "relative flex-1 cursor-zoom-in overflow-hidden rounded-[2rem] transition-colors duration-700",
              views[view]?.bg,
            )}
            onMouseMove={(e) => {
              const r = e.currentTarget.getBoundingClientRect();
              setZoom({
                x: ((e.clientX - r.left) / r.width) * 100,
                y: ((e.clientY - r.top) / r.height) * 100,
              });
            }}
            onMouseLeave={() => setZoom(null)}
          >
            <div
              className="transition-transform duration-300"
              style={
                zoom
                  ? { transformOrigin: `${zoom.x}% ${zoom.y}%`, transform: "scale(2)" }
                  : undefined
              }
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={view}
                  src={resolveImg(p.image)}
                  alt={p.name}
                  initial={{ opacity: 0, scale: 0.9, rotate: -4 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  exit={{ opacity: 0, scale: 1.05 }}
                  transition={{ duration: 0.5 }}
                  className={cn(
                    "aspect-square w-full object-contain p-8 mix-blend-multiply transition-transform duration-300",
                    views[view]?.cls,
                  )}
                />
              </AnimatePresence>
            </div>
            {discount(p) > 0 && (
              <span className="absolute left-6 top-6 rounded-full bg-sale px-3 py-1 text-sm font-bold text-gold-foreground">
                -{discount(p)}%
              </span>
            )}
          </div>
        </div>

        <div>
          <Link
            to="/vendor/$id"
            params={{ id: p.vendorId }}
            className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.25em] text-gold-deep"
          >
            {vendor?.name} {vendor?.verified && <BadgeCheck className="h-4 w-4" />}
          </Link>
          <h1 className="mt-3 font-display text-4xl leading-tight md:text-5xl">{p.name}</h1>
          <div className="mt-3 flex items-center gap-3 text-sm">
            <Stars value={p.rating} />
            <b>{p.rating}</b>
            <button onClick={() => setTab("reviews")} className="text-muted-foreground underline">
              {p.reviews.toLocaleString()} reviews
            </button>
          </div>
          <div className="mt-6 flex items-baseline gap-4">
            <span className="font-display text-4xl">{inr(p.price)}</span>
            <span className="text-lg text-muted-foreground line-through">{inr(p.mrp)}</span>
            <span className="rounded-full bg-sale/10 px-3 py-1 text-sm font-bold text-sale">
              Save {inr(p.mrp - p.price)}
            </span>
          </div>
          <p className="text-xs text-muted-foreground">
            Inclusive of all taxes · EMI from {inr(p.price / 12)}/mo
          </p>

          <div className="mt-8">
            <p className="mb-3 text-sm font-semibold">
              Colour: <span className="font-normal text-muted-foreground">{color}</span>
            </p>
            <div className="flex gap-3">
              {p.colors.map((c) => (
                <button
                  key={c}
                  onClick={() => setColor(c)}
                  aria-label={c}
                  className={cn(
                    "relative h-10 w-10 rounded-full ring-1 ring-border transition",
                    swatch[c] ?? "bg-muted",
                    color === c && "ring-2 ring-gold ring-offset-2",
                  )}
                >
                  {color === c && (
                    <motion.span
                      layoutId="sw"
                      className="absolute -inset-1.5 rounded-full border-2 border-gold"
                    />
                  )}
                </button>
              ))}
            </div>
          </div>
          {p.sizes && (
            <div className="mt-6">
              <p className="mb-3 text-sm font-semibold">Size</p>
              <div className="flex flex-wrap gap-2">
                {p.sizes.map((s) => (
                  <button
                    key={s}
                    onClick={() => setSize(s)}
                    className={cn(
                      "min-w-14 rounded-xl border px-4 py-2.5 text-sm font-medium transition",
                      size === s
                        ? "border-navy bg-navy text-pearl"
                        : "border-border hover:border-navy",
                    )}
                  >
                    {s}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="mt-8 flex flex-wrap items-center gap-3">
            <div className="flex items-center rounded-full border border-border">
              <button
                onClick={() => setQty((q) => Math.max(1, q - 1))}
                aria-label="Decrease"
                className="p-3.5"
              >
                <Minus className="h-4 w-4" />
              </button>
              <span className="w-8 text-center font-semibold">{qty}</span>
              <button
                onClick={() => setQty((q) => Math.min(Math.min(10, Math.max(1, p.stock)), q + 1))}
                disabled={out || qty >= Math.min(10, p.stock)}
                aria-label="Increase"
                className="p-3.5 disabled:opacity-40"
              >
                <Plus className="h-4 w-4" />
              </button>
            </div>
            <button
              disabled={out}
              onClick={() => {
                useStore.getState().add(p.id, qty, variant, p.stock);
                toast.success("Added to bag", { description: `${p.name} · ${variant}` });
              }}
              className="flex-1 rounded-full bg-navy py-4 font-semibold text-pearl transition hover:bg-navy-soft disabled:opacity-50"
            >
              {out ? "Sold out" : "Add to bag"}
            </button>
            <button
              disabled={out}
              onClick={() => {
                useStore.getState().add(p.id, qty, variant, p.stock);
                navigate({ to: "/checkout" });
              }}
              className="shimmer flex-1 rounded-full bg-gold-gradient py-4 font-semibold text-gold-foreground shadow-gold disabled:opacity-50"
            >
              Buy now
            </button>
            <button
              onClick={() => {
                const on = useStore.getState().toggleWish(p.id);
                if (user?.id && user.id !== "usr_demo_01") {
                  void toggleWishlistFn({ data: { userId: user.id, productId: p.id, add: on } }).catch(
                    () => {},
                  );
                }
                toast(on ? "Saved to wishlist" : "Removed from wishlist");
              }}
              aria-label="Wishlist"
              className="grid h-14 w-14 place-items-center rounded-full border border-border"
            >
              <Heart className={cn("h-5 w-5", wished && "fill-sale text-sale")} />
            </button>
          </div>
          <p
            className={cn(
              "mt-3 text-sm font-medium",
              out ? "text-sale" : p.stock < 10 ? "text-sale" : "text-gold-deep",
            )}
          >
            {out
              ? "Currently unavailable"
              : p.stock < 10
                ? `Hurry — only ${p.stock} left`
                : "In stock, ready to ship"}
          </p>

          <form
            onSubmit={(e) => {
              e.preventDefault();
              if (!/^\d{6}$/.test(pin)) {
                setPinMsg("Enter a valid 6-digit PIN code");
                return;
              }
              const eta = new Date(Date.now() + 2 * 864e5).toLocaleDateString("en-IN", {
                weekday: "short",
                day: "numeric",
                month: "short",
              });
              const shipNote =
                p.price >= FREE_SHIPPING_MIN
                  ? "free delivery"
                  : `${inr(SHIPPING_FEE)} delivery (free over ${inr(FREE_SHIPPING_MIN)})`;
              setPinMsg(`Delivers to ${pin} by ${eta} — ${shipNote}`);
            }}
            className="mt-8 rounded-2xl border border-border bg-card p-5"
          >
            <p className="flex items-center gap-2 text-sm font-semibold">
              <MapPin className="h-4 w-4 text-gold-deep" /> Check delivery
            </p>
            <div className="mt-3 flex gap-2">
              <input
                value={pin}
                onChange={(e) => setPin(e.target.value)}
                placeholder="PIN code e.g. 380015"
                className="flex-1 rounded-full border border-border bg-background px-4 py-2 text-sm"
              />
              <button className="rounded-full bg-navy px-5 text-sm text-pearl">Check</button>
            </div>
            {pinMsg && <p className="mt-2 text-sm text-muted-foreground">{pinMsg}</p>}
          </form>
          <div className="mt-4 grid grid-cols-3 gap-3 text-center text-xs">
            {[
              [Truck, "Free delivery"],
              [RotateCcw, "30-day returns"],
              [ShieldCheck, "Authentic"],
            ].map(([I, t]) => {
              const Icon = I as typeof Truck;
              return (
                <div key={t as string} className="rounded-2xl bg-muted p-4">
                  <Icon className="mx-auto mb-1 h-5 w-5 text-gold-deep" />
                  {t as string}
                </div>
              );
            })}
          </div>

          {vendor && (
            <Link
              to="/vendor/$id"
              params={{ id: vendor.id }}
              className="mt-6 flex items-center gap-4 rounded-2xl bg-navy-gradient p-5 text-pearl"
            >
              <img
                src={resolveImg(vendor.cover)}
                alt=""
                className="h-14 w-14 rounded-full object-cover ring-2 ring-gold"
              />
              <div className="flex-1">
                <p className="flex items-center gap-1 font-semibold">
                  {vendor.name} {vendor.verified && <BadgeCheck className="h-4 w-4 text-gold" />}
                </p>
                <p className="text-xs text-pearl/60">
                  ★ {vendor.rating} · {vendor.followers.toLocaleString()} followers · {vendor.city}
                </p>
              </div>
              <span className="text-sm text-gold-soft">Visit →</span>
            </Link>
          )}
        </div>
      </div>

      <section className="mt-20">
        <div className="flex gap-1 border-b border-border">
          {(
            [
              ["desc", "Description"],
              ["specs", "Specifications"],
              ["reviews", "Reviews"],
              ["qa", "Questions"],
            ] as const
          ).map(([k, l]) => (
            <button
              key={k}
              onClick={() => setTab(k)}
              className={cn(
                "relative px-5 py-3 text-sm font-semibold",
                tab === k ? "text-foreground" : "text-muted-foreground",
              )}
            >
              {l}
              {tab === k && (
                <motion.span
                  layoutId="ptab"
                  className="absolute inset-x-0 -bottom-px h-0.5 bg-gold"
                />
              )}
            </button>
          ))}
        </div>
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="py-8"
          >
            {tab === "desc" && (
              <div className="max-w-3xl space-y-4 text-lg leading-relaxed text-muted-foreground">
                <p>{p.description}</p>
                <p>
                  Crafted for those who notice the details. Every {p.brand} piece is inspected by
                  hand before it leaves the atelier and ships in signature Gujju ni Dukan packaging.
                </p>
              </div>
            )}
            {tab === "specs" && (
              <dl className="grid max-w-3xl gap-px overflow-hidden rounded-2xl border border-border bg-border sm:grid-cols-2">
                {Object.entries({ Brand: p.brand, ...p.specs }).map(([k, v]) => (
                  <div key={k} className="bg-card p-4">
                    <dt className="text-xs uppercase tracking-widest text-muted-foreground">{k}</dt>
                    <dd className="mt-1 font-medium">{v}</dd>
                  </div>
                ))}
              </dl>
            )}
            {tab === "reviews" && (
              <div className="space-y-8">
                {/* Submit Review Card */}
                <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                  <h3 className="font-display text-xl mb-1">Write a Customer Review</h3>
                  <p className="text-xs text-muted-foreground mb-4">
                    Share your experience with other verified buyers across the marketplace.
                  </p>
                  {user ? (
                    <form
                      onSubmit={async (e) => {
                        e.preventDefault();
                        if (!newReview.title.trim() || !newReview.body.trim()) {
                          toast.error("Please provide both title and review comments");
                          return;
                        }
                        setSubmittingReview(true);
                        try {
                          const res = await submitProductReviewFn({
                            data: {
                              productId: p.id,
                              userId: user.id,
                              rating: newReview.rating,
                              title: newReview.title,
                              body: newReview.body,
                            },
                          });
                          if (res.success) {
                            toast.success("Review published to MySQL!");
                            setReviews((prev) => [
                              {
                                id: res.reviewId || Date.now(),
                                productId: p.id,
                                userName: user.fullName,
                                rating: newReview.rating,
                                title: newReview.title,
                                body: newReview.body,
                                isVerified: true,
                                date: new Date().toISOString().slice(0, 10),
                              },
                              ...prev,
                            ]);
                            setNewReview({ rating: 5, title: "", body: "" });
                          } else {
                            toast.error(res.error || "Failed to submit review");
                          }
                        } catch {
                          toast.error("Error submitting review to database");
                        } finally {
                          setSubmittingReview(false);
                        }
                      }}
                      className="space-y-3"
                    >
                      <div className="flex items-center gap-3">
                        <span className="text-xs font-semibold">Your Rating:</span>
                        <div className="flex gap-1">
                          {[1, 2, 3, 4, 5].map((star) => (
                            <button
                              type="button"
                              key={star}
                              onClick={() => setNewReview({ ...newReview, rating: star })}
                              className={cn(
                                "text-lg transition",
                                star <= newReview.rating ? "text-gold" : "text-muted-foreground/30",
                              )}
                            >
                              ★
                            </button>
                          ))}
                        </div>
                      </div>
                      <input
                        type="text"
                        required
                        placeholder="Review headline (e.g. Exceptional finish & battery life)"
                        value={newReview.title}
                        onChange={(e) => setNewReview({ ...newReview, title: e.target.value })}
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                      />
                      <textarea
                        required
                        rows={3}
                        placeholder="What did you like or dislike? How does it fit and feel?"
                        value={newReview.body}
                        onChange={(e) => setNewReview({ ...newReview, body: e.target.value })}
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                      />
                      <button
                        type="submit"
                        disabled={submittingReview}
                        className="rounded-full bg-navy px-6 py-2.5 text-xs font-bold text-pearl shadow-sm hover:bg-navy/90 disabled:opacity-50 transition"
                      >
                        {submittingReview ? "Publishing..." : "Submit Review"}
                      </button>
                    </form>
                  ) : (
                    <div className="flex items-center justify-between rounded-2xl bg-muted/50 p-4">
                      <p className="text-xs text-muted-foreground">
                        Please sign in with your Gujju ni Dukan account to publish a verified buyer review.
                      </p>
                      <button
                        type="button"
                        onClick={() => setAuthModalOpen(true)}
                        className="rounded-full bg-gold-gradient px-4 py-1.5 text-xs font-bold text-navy"
                      >
                        Sign In to Review
                      </button>
                    </div>
                  )}
                </div>

                {/* Rating Distribution and Live Reviews */}
                <div className="grid gap-8 md:grid-cols-[240px_1fr]">
                  <div>
                    <p className="font-display text-6xl">{p.rating}</p>
                    <Stars value={p.rating} />
                    <p className="mt-1 text-sm text-muted-foreground">
                      {(reviews.length > 0 ? Math.max(p.reviews, reviews.length) : p.reviews).toLocaleString()} ratings
                    </p>
                    {[5, 4, 3, 2, 1].map((s, i) => {
                      const pct =
                        reviews.length > 0
                          ? Math.round(
                              (reviews.filter((r) => Math.round(r.rating) === s).length /
                                reviews.length) *
                                100,
                            )
                          : ([74, 16, 6, 3, 1][i] ?? 0);
                      return (
                        <div key={s} className="mt-2 flex items-center gap-2 text-xs">
                          {s}★
                          <div className="h-1.5 flex-1 rounded-full bg-muted">
                            <motion.div
                              initial={{ width: 0 }}
                              animate={{ width: `${pct}%` }}
                              className="h-full rounded-full bg-gold"
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  <div className="space-y-4">
                    {reviews.length ? (
                      reviews.map((r) => (
                        <div key={r.id} className="rounded-2xl border border-border bg-card p-5 shadow-sm">
                          <div className="flex justify-between items-center">
                            <Stars value={r.rating} />
                            <span className="text-xs text-muted-foreground">{r.date}</span>
                          </div>
                          <p className="mt-2 font-semibold text-sm">{r.title}</p>
                          <p className="mt-1 text-sm text-muted-foreground leading-relaxed">{r.body}</p>
                          <p className="mt-3 text-xs font-semibold text-gold-deep flex items-center gap-1">
                            <BadgeCheck className="h-3.5 w-3.5" /> {r.userName} · Verified Buyer
                          </p>
                        </div>
                      ))
                    ) : (
                      reviewsSample.map((r) => (
                        <div key={r.name} className="rounded-2xl border border-border bg-card p-5">
                          <div className="flex justify-between">
                            <Stars value={r.rating} />
                            <span className="text-xs text-muted-foreground">{r.date}</span>
                          </div>
                          <p className="mt-2 font-semibold">{r.title}</p>
                          <p className="mt-1 text-sm text-muted-foreground">{r.body}</p>
                          <p className="mt-3 text-xs font-semibold">{r.name} · Verified buyer</p>
                        </div>
                      ))
                    )}
                  </div>
                </div>
              </div>
            )}
            {tab === "qa" && (
              <div className="max-w-3xl space-y-4">
                {questions.map((x, i) => (
                  <div key={i} className="rounded-2xl border border-border bg-card p-5">
                    <p className="font-semibold">Q: {x.q}</p>
                    <p className="mt-1 text-sm text-muted-foreground">A: {x.a}</p>
                  </div>
                ))}
                <form
                  onSubmit={(e) => {
                    e.preventDefault();
                    if (!newQ.trim()) return;
                    setQuestions((q) => [
                      ...q,
                      { q: newQ, a: "Thanks! The seller usually answers within 24 hours." },
                    ]);
                    setNewQ("");
                    toast.success("Question posted");
                  }}
                  className="flex gap-2"
                >
                  <input
                    value={newQ}
                    onChange={(e) => setNewQ(e.target.value)}
                    placeholder="Ask the seller a question"
                    className="flex-1 rounded-full border border-border bg-card px-5 py-3 text-sm"
                  />
                  <button className="rounded-full bg-navy px-6 text-sm text-pearl">Ask</button>
                </form>
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </section>

      <section className="mt-12">
        <SectionTitle title="You may also like" />
        <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
          {similar.map((x, i) => (
            <ProductCard key={x.id} product={x} index={i} />
          ))}
        </div>
      </section>
    </div>
  );
}
