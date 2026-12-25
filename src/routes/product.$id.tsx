import { createFileRoute, Link, notFound, useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  BadgeCheck,
  ChevronRight,
  Heart,
  MapPin,
  MessageCircle,
  Minus,
  Plus,
  RotateCcw,
  ShieldCheck,
  Truck,
  X,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { discount, getProduct, getVendor, inr, products, reviewsSample, type ProductPaymentMode } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { SectionTitle, Stars } from "@/components/shop/bits";
import { cn } from "@/lib/utils";
import { fetchProductByIdFn, getProductReviewsFn, logWhatsappInquiryFn, submitProductReviewFn, toggleWishlistFn } from "@/lib/api";
import { FREE_SHIPPING_MIN, SHIPPING_FEE } from "@/lib/pricing";
import { inferOptionLabel } from "@/lib/category-attributes";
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
  Midnight: "bg-[#171e35]",
  Obsidian: "bg-[#1a1a1d]",
  Black: "bg-[#111111]",
  Noir: "bg-[#141414]",
  Gold: "bg-gradient-to-br from-[#f6e0a2] via-[#d4a34e] to-[#9b6b22]",
  "Rose Gold": "bg-gradient-to-br from-[#f2c6c2] via-[#d4978f] to-[#a96b64]",
  Champagne: "bg-[#e8d2ae]",
  Pearl: "bg-[#faf6ef]",
  Ivory: "bg-[#f8f3e8]",
  White: "bg-[#ffffff]",
  Silver: "bg-gradient-to-br from-[#f1f3f5] via-[#cfd4da] to-[#868e96]",
  Titanium: "bg-[#7f8389]",
  Navy: "bg-[#171e35]",
  "Midnight Blue": "bg-[#1b2a4a]",
  Blue: "bg-[#2563eb]",
  Cognac: "bg-[#9c5221]",
  Brown: "bg-[#6f3f1d]",
  Camel: "bg-[#c8a27a]",
  Rosso: "bg-[#b91c1c]",
  Red: "bg-[#dc2626]",
  Rose: "bg-[#e11d48]",
  Rouge: "bg-[#9f1239]",
  Emerald: "bg-[#059669]",
  Green: "bg-[#15803d]",
  Brass: "bg-[#b58938]",
  Nude: "bg-[#d6b296]",
  Berry: "bg-[#881337]",
  Honey: "bg-[#d97706]",
  Hardcover: "bg-[#232d4f]",
};

function getColorSwatchClass(name: string): string {
  if (swatch[name]) return swatch[name]!;
  const lower = name.toLowerCase();
  const matched = Object.entries(swatch).find(([k]) => k.toLowerCase() === lower);
  return matched ? matched[1] : "bg-muted";
}

function ProductPage() {
  const { id } = Route.useParams();
  const loaderData = Route.useLoaderData();
  const p = loaderData?.product ?? getProduct(id)!;
  const catalogProducts = useStore((s) => s.catalogProducts);
  const catalogVendors = useStore((s) => s.catalogVendors);
  const vendor = catalogVendors.find((v) => v.id === p.vendorId) ?? getVendor(p.vendorId);
  const navigate = useNavigate();
  const firstVar = p.variants?.[0];
  const [view, setView] = useState(0);
  const [color, setColor] = useState(firstVar?.color ?? p.colors[0] ?? "");
  const [size, setSize] = useState(firstVar?.size ?? p.sizes?.[0]);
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
  const [waModalOpen, setWaModalOpen] = useState(false);
  const [waName, setWaName] = useState("");
  const [waPhone, setWaPhone] = useState("");

  const productPaymentModes: ProductPaymentMode[] =
    p.paymentModes && p.paymentModes.length > 0 ? p.paymentModes : ["online", "cod"];
  const allowOnline = productPaymentModes.includes("online");
  const allowCod = productPaymentModes.includes("cod");
  const allowWhatsapp = productPaymentModes.includes("whatsapp");
  const isWhatsappOnly = allowWhatsapp && !allowOnline && !allowCod;

  useEffect(() => {
    useStore.getState().view(p.id);
    const v0 = p.variants?.[0];
    setView(0);
    setColor(v0?.color ?? p.colors[0] ?? "");
    setSize(v0?.size ?? p.sizes?.[0]);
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
  const variantList = p.variants ?? [];
  const activeVariant =
    variantList.length > 0
      ? variantList.find(
          (v) =>
            (!color || (v.color ?? "") === color) &&
            (!size || (v.size ?? "") === size),
        ) ??
        variantList.find((v) => !color || (v.color ?? "") === color) ??
        variantList[0]
      : undefined;

  const activePrice = activeVariant?.price ?? p.price;
  const activeMrp = activeVariant?.mrp ?? p.mrp;
  const activeStock = activeVariant ? activeVariant.stock : p.stock;
  const activeDiscount =
    activeMrp > activePrice ? Math.round(((activeMrp - activePrice) / activeMrp) * 100) : 0;

  // Build real multi-image gallery from selected variant images, falling back to product gallery
  const isCleanUrl = (u?: string) => Boolean(u && !(u.startsWith("data:") && u.length <= 510));
  const rawGallery = Array.from(
    new Set([
      ...(activeVariant?.images ?? []).filter(isCleanUrl),
      ...(activeVariant?.image && isCleanUrl(activeVariant.image) ? [activeVariant.image] : []),
      ...(p.images ?? []).filter(isCleanUrl),
      ...(isCleanUrl(p.image) ? [p.image] : []),
    ]),
  ).map((u) => resolveImg(u));
  const galleryImages = rawGallery.length > 0 ? rawGallery : [resolveImg(p.image)];
  const activeImage = galleryImages[view] ?? galleryImages[0] ?? resolveImg(p.image);
  const useMultiGallery = galleryImages.length > 1;

  // Derive unique display colors from both p.colors and p.variants (case-insensitive)
  const displayColors = Array.from(
    new Map(
      [
        ...p.colors,
        ...variantList.map((v) => v.color ?? "").filter(Boolean),
      ]
        .map((c) => c.trim())
        .filter(Boolean)
        .map((c) => [c.toLowerCase(), c]),
    ).values(),
  );

  // Derive unique display sizes from both p.sizes and p.variants
  const displaySizes = Array.from(
    new Set([
      ...(p.sizes ?? []),
      ...variantList.map((v) => v.size ?? "").filter(Boolean),
    ]),
  );

  const getColorPreview = (c: string) => {
    const match = variantList.find((v) => (v.color ?? "").toLowerCase() === c.toLowerCase());
    return {
      image: match?.image && isCleanUrl(match.image) ? resolveImg(match.image) : undefined,
      price: match?.price,
      outOfStock: match ? match.available === false || match.stock === 0 : false,
    };
  };
  const variant = [color, size].filter(Boolean).join(" / ");
  const out = activeVariant ? activeVariant.available === false || activeStock === 0 : activeStock === 0;
  const similarPool = catalogProducts.length ? catalogProducts : products;
  const similar = similarPool
    .filter((x) => x.category === p.category && x.id !== p.id)
    .concat(similarPool.filter((x) => x.category !== p.category))
    .slice(0, 5);

  const handleSelectColor = (nextColor: string) => {
    setColor(nextColor);
    setView(0);
    if (!variantList.length) return;
    const forColor = variantList.filter(
      (v) => (v.color ?? "").toLowerCase() === nextColor.toLowerCase(),
    );
    if (!forColor.length) return;
    const stillValid = forColor.some((v) => (v.size ?? "") === (size ?? ""));
    if (!stillValid) {
      const preferred =
        forColor.find((v) => v.available !== false && v.stock > 0) ?? forColor[0];
      if (preferred?.size) setSize(preferred.size);
    }
  };

  const handleSelectSize = (nextSize: string) => {
    setSize(nextSize);
    setView(0);
    if (!variantList.length) return;
    const forSize = variantList.filter((v) => (v.size ?? "") === nextSize);
    if (!forSize.length) return;
    const stillValid = forSize.some(
      (v) => (v.color ?? "").toLowerCase() === (color || "").toLowerCase(),
    );
    if (!stillValid) {
      const preferred =
        forSize.find((v) => v.available !== false && v.stock > 0) ?? forSize[0];
      if (preferred?.color) setColor(preferred.color);
    }
  };

  const isSizeInCurrentColor = (s: string) => {
    if (!variantList.length) return true;
    return variantList.some(
      (v) =>
        v.size === s &&
        (!color || !v.color || v.color.toLowerCase() === color.toLowerCase()),
    );
  };

  const isSizeAvailable = (s: string) => {
    if (!variantList.length) return true;
    const matched = variantList.filter(
      (v) =>
        v.size === s &&
        (!color || !v.color || v.color.toLowerCase() === color.toLowerCase()),
    );
    if (!matched.length) {
      // Check if available in another colour
      return variantList.some((v) => v.size === s && v.available !== false && v.stock > 0);
    }
    return matched.some((v) => v.available !== false && v.stock > 0);
  };

  return (
    <div className="mx-auto w-full max-w-[1380px] px-4 pt-24 md:px-8 md:pt-28">
      <nav className="flex flex-wrap items-center gap-1.5 text-xs text-muted-foreground">
        <Link to="/" className="hover:text-foreground">Home</Link>
        <ChevronRight className="h-3 w-3" />
        <Link to="/shop" search={{ cat: p.category }} className="capitalize hover:text-foreground">
          {p.category}
        </Link>
        <ChevronRight className="h-3 w-3" />
        <span className="truncate font-medium text-foreground">{p.name}</span>
      </nav>
      <div className="mt-6 grid gap-8 lg:grid-cols-[minmax(0,1.08fr)_minmax(0,0.92fr)] lg:gap-12">
        <div className="flex flex-col-reverse gap-3 sm:flex-row lg:sticky lg:top-24 lg:self-start">
          {useMultiGallery && (
            <div className="flex gap-2.5 overflow-x-auto pb-1 sm:flex-col sm:overflow-visible sm:pb-0">
              {galleryImages.map((src, i) => (
                <button
                  key={`${src}-${i}`}
                  onClick={() => {
                    setView(i);
                    const matched = (p.variants ?? []).find(
                      (v) =>
                        (v.image && resolveImg(v.image) === src) ||
                        (v.images ?? []).some((u) => resolveImg(u) === src),
                    );
                    if (matched) {
                      if (matched.color) setColor(matched.color);
                      if (matched.size) setSize(matched.size);
                    }
                  }}
                  className={cn(
                    "h-16 w-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-[#faf6ef] p-1.5 transition sm:h-20 sm:w-20",
                    view === i
                      ? "border-gold shadow-gold"
                      : "border-border/60 hover:border-gold/50",
                  )}
                >
                  <img
                    src={src}
                    alt=""
                    className="h-full w-full object-contain mix-blend-multiply"
                  />
                </button>
              ))}
            </div>
          )}
          <div
            className="relative flex max-h-[540px] flex-1 cursor-zoom-in items-center justify-center overflow-hidden rounded-[2rem] border border-border/60 bg-[#faf6ef] shadow-xs"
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
              className="flex h-full w-full items-center justify-center transition-transform duration-300"
              style={
                zoom
                  ? { transformOrigin: `${zoom.x}% ${zoom.y}%`, transform: "scale(2)" }
                  : undefined
              }
            >
              <AnimatePresence mode="wait">
                <motion.img
                  key={`${view}-${activeImage}`}
                  src={activeImage}
                  alt={p.name}
                  initial={{ opacity: 0, scale: 0.96 }}
                  animate={{ opacity: 1, scale: 1 }}
                  exit={{ opacity: 0, scale: 1.02 }}
                  transition={{ duration: 0.35 }}
                  className="aspect-square max-h-[500px] w-full object-contain p-8 mix-blend-multiply sm:p-10"
                />
              </AnimatePresence>
            </div>
            {activeDiscount > 0 && (
              <span className="absolute left-5 top-5 rounded-full bg-sale px-3 py-1 text-xs font-bold text-white shadow-xs">
                -{activeDiscount}% OFF
              </span>
            )}
            <span className="pointer-events-none absolute bottom-4 right-4 rounded-full bg-white/85 px-3 py-1 text-[10px] font-semibold text-navy/80 shadow-xs backdrop-blur-sm">
              Hover to zoom
            </span>
          </div>
        </div>

        <div>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Link
              to="/vendor/$id"
              params={{ id: p.vendorId }}
              className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-[0.22em] text-gold-deep hover:underline"
            >
              {vendor?.name} {vendor?.verified && <BadgeCheck className="h-4 w-4" />}
            </Link>
            <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
              {p.category}
            </span>
          </div>
          <h1 className="mt-2.5 font-display text-3xl leading-tight md:text-4xl">{p.name}</h1>
          <div className="mt-2.5 flex items-center gap-3 text-sm">
            <Stars value={p.rating} />
            <b>{p.rating}</b>
            <button onClick={() => setTab("reviews")} className="text-muted-foreground underline hover:text-foreground">
              {p.reviews.toLocaleString()} reviews
            </button>
          </div>
          <div className="mt-5 rounded-2xl border border-border/70 bg-[#faf6ef]/70 p-4">
            <div className="flex flex-wrap items-baseline gap-3">
              <span className="font-display text-3xl md:text-4xl">{inr(activePrice)}</span>
              {activeMrp > activePrice && (
                <>
                  <span className="text-base text-muted-foreground line-through">
                    {inr(activeMrp)}
                  </span>
                  <span className="rounded-full bg-sale/10 px-3 py-1 text-xs font-bold text-sale">
                    Save {inr(activeMrp - activePrice)}
                  </span>
                </>
              )}
            </div>
            <p className="mt-1 text-xs text-muted-foreground">
              Inclusive of all taxes · EMI from {inr(activePrice / 12)}/mo
              {activeVariant?.skuCode ? ` · SKU: ${activeVariant.skuCode}` : ""}
            </p>
          </div>

          {displayColors.length > 0 && (
            <div className="mt-8">
              <p className="mb-3 text-sm font-semibold">
                Colour:{" "}
                <span className="font-normal text-foreground">{color || displayColors[0]}</span>
              </p>
              <div className="flex flex-wrap gap-2.5">
                {displayColors.map((c) => {
                  const selected = (color || displayColors[0] || "").toLowerCase() === c.toLowerCase();
                  const preview = getColorPreview(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => handleSelectColor(c)}
                      className={cn(
                        "flex items-center gap-2.5 rounded-2xl border-2 px-2.5 py-2 text-left text-xs transition",
                        selected
                          ? "border-gold bg-gold/10 shadow-xs"
                          : "border-border bg-card hover:border-gold/60",
                        preview.outOfStock && "opacity-60",
                      )}
                    >
                      {preview.image ? (
                        <img
                          src={preview.image}
                          alt={c}
                          className="h-9 w-9 shrink-0 rounded-xl border border-border/60 bg-[#faf6ef] object-contain p-0.5 mix-blend-multiply"
                        />
                      ) : (
                        <span
                          className={cn(
                            "h-7 w-7 shrink-0 rounded-full ring-1 ring-border/80",
                            getColorSwatchClass(c),
                          )}
                        />
                      )}
                      <span className="pr-1">
                        <span className="flex items-center gap-1.5 font-semibold text-foreground">
                          <span
                            className={cn(
                              "h-2.5 w-2.5 rounded-full ring-1 ring-black/15",
                              getColorSwatchClass(c),
                            )}
                          />
                          {c}
                        </span>
                        {preview.price !== undefined && (
                          <span className="block text-[10px] text-muted-foreground">
                            {preview.outOfStock ? "Out of stock" : inr(preview.price)}
                          </span>
                        )}
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {displaySizes.length > 0 && (
            <div className="mt-6">
              <p className="mb-3 text-sm font-semibold">
                {inferOptionLabel(p.category, displaySizes)}:{" "}
                <span className="font-normal text-foreground">
                  {size ?? displaySizes[0]}
                </span>
              </p>
              <div className="flex flex-wrap gap-2">
                {displaySizes.map((s) => {
                  const inColor = isSizeInCurrentColor(s);
                  const avail = isSizeAvailable(s);
                  const altColor = !inColor
                    ? variantList.find((v) => v.size === s)?.color
                    : undefined;
                  return (
                    <button
                      key={s}
                      type="button"
                      onClick={() => handleSelectSize(s)}
                      title={
                        altColor
                          ? `Available in ${altColor} (click to switch)`
                          : undefined
                      }
                      className={cn(
                        "relative min-w-16 rounded-xl border-2 px-4 py-2.5 text-sm font-semibold transition",
                        size === s
                          ? "border-navy bg-navy text-pearl shadow-xs"
                          : !avail
                            ? "border-dashed border-border/70 text-muted-foreground/60 line-through"
                            : inColor
                              ? "border-border bg-card hover:border-navy"
                              : "border-dashed border-border/80 bg-card/60 text-muted-foreground hover:border-gold hover:text-foreground",
                      )}
                    >
                      {s}
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="mt-7 space-y-3">
            <div className="flex flex-wrap items-center gap-2.5">
              {!isWhatsappOnly && (
                <>
                  <div className="flex h-12 items-center rounded-full border border-border bg-card">
                    <button
                      onClick={() => setQty((q) => Math.max(1, q - 1))}
                      aria-label="Decrease"
                      className="grid h-12 w-10 place-items-center text-muted-foreground hover:text-foreground"
                    >
                      <Minus className="h-4 w-4" />
                    </button>
                    <span className="w-7 text-center text-sm font-bold">{qty}</span>
                    <button
                      onClick={() =>
                        setQty((q) => Math.min(Math.min(10, Math.max(1, activeStock)), q + 1))
                      }
                      disabled={out || qty >= Math.min(10, activeStock)}
                      aria-label="Increase"
                      className="grid h-12 w-10 place-items-center text-muted-foreground hover:text-foreground disabled:opacity-40"
                    >
                      <Plus className="h-4 w-4" />
                    </button>
                  </div>
                  <button
                    disabled={out}
                    onClick={() => {
                      useStore.getState().add(p.id, qty, variant, activeStock);
                      toast.success("Added to bag", { description: `${p.name} · ${variant}` });
                    }}
                    className="h-12 flex-1 rounded-full bg-navy text-sm font-semibold text-pearl shadow-sm transition hover:bg-navy-soft disabled:opacity-50"
                  >
                    {out ? "Sold out" : "Add to bag"}
                  </button>
                  <button
                    disabled={out}
                    onClick={() => {
                      useStore.getState().add(p.id, qty, variant, activeStock);
                      navigate({ to: "/checkout" });
                    }}
                    className="shimmer h-12 flex-1 rounded-full bg-gold-gradient text-sm font-bold text-gold-foreground shadow-gold disabled:opacity-50"
                  >
                    Buy now
                  </button>
                </>
              )}

              {isWhatsappOnly && (
                <button
                  type="button"
                  onClick={() => {
                    setWaName(user?.fullName || "");
                    setWaModalOpen(true);
                  }}
                  className="inline-flex h-12 flex-1 items-center justify-center gap-2 rounded-full bg-[#25D366] px-6 text-sm font-bold text-white shadow-sm transition hover:bg-[#1fb857]"
                >
                  <MessageCircle className="h-5 w-5" />
                  Inquire on WhatsApp
                </button>
              )}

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
                className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-border bg-card transition hover:border-gold"
              >
                <Heart className={cn("h-5 w-5", wished && "fill-sale text-sale")} />
              </button>
            </div>

            {!isWhatsappOnly && allowWhatsapp && (
              <button
                type="button"
                onClick={() => {
                  setWaName(user?.fullName || "");
                  setWaModalOpen(true);
                }}
                className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-full border border-[#25D366]/60 bg-[#25D366]/10 px-5 text-xs font-bold text-[#128C7E] transition hover:bg-[#25D366]/20"
              >
                <MessageCircle className="h-4 w-4" />
                Inquire on WhatsApp
              </button>
            )}

            <div className="flex flex-wrap items-center gap-2 pt-1 text-[11px] font-semibold">
              {allowOnline && (
                <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-muted-foreground">
                  ✓ Online Payment
                </span>
              )}
              {allowCod && (
                <span className="rounded-full border border-border bg-card px-2.5 py-0.5 text-muted-foreground">
                  ✓ Cash on Delivery (COD)
                </span>
              )}
              {allowWhatsapp && (
                <span className="rounded-full border-[#25D366]/40 border bg-[#25D366]/10 px-2.5 py-0.5 text-[#128C7E]">
                  ✓ WhatsApp Inquiry
                </span>
              )}
              {(p.gujjuCashEarn ?? 0) > 0 && (
                <span className="rounded-full border border-amber-400/50 bg-amber-500/10 px-2.5 py-0.5 text-amber-800 dark:text-amber-300">
                  🪙 Earn +{((p.gujjuCashEarn ?? 0) * qty).toLocaleString("en-IN")} Gujju Cash
                </span>
              )}
            </div>

            {(p.gujjuCashPrice ?? 0) > 0 && !isWhatsappOnly && (() => {
              const neededGc = (p.gujjuCashPrice ?? 0) * qty;
              const hasEnoughGc = Boolean(
                user && user.id !== "usr_demo_01" && (user.gujjuCash ?? 0) >= neededGc,
              );
              return (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-400/50 bg-amber-500/10 px-4 py-3">
                  <div>
                    <p className="text-xs font-bold text-amber-900 dark:text-amber-200">
                      🪙 Buy with {neededGc.toLocaleString("en-IN")} Gujju Cash
                    </p>
                    <p className="text-[11px] text-amber-800/80 dark:text-amber-300/80">
                      Your balance: {(user?.gujjuCash ?? 0).toLocaleString("en-IN")} Gujju Cash
                      {!hasEnoughGc && ` · Need ${(neededGc - (user?.gujjuCash ?? 0)).toLocaleString("en-IN")} more`}
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={out || !hasEnoughGc}
                    onClick={() => {
                      if (!hasEnoughGc || out) return;
                      useStore.getState().add(p.id, qty, variant, activeStock);
                      navigate({ to: "/checkout" });
                    }}
                    className={cn(
                      "rounded-full bg-amber-500 px-4 py-2 text-xs font-bold text-navy shadow-sm transition",
                      out || !hasEnoughGc
                        ? "cursor-not-allowed opacity-45 blur-[0.6px] select-none"
                        : "hover:bg-amber-400",
                    )}
                  >
                    Buy with Gujju Cash
                  </button>
                </div>
              );
            })()}
          </div>
          <p
            className={cn(
              "mt-3 flex items-center gap-1.5 text-xs font-semibold",
              out ? "text-sale" : activeStock < 10 ? "text-sale" : "text-emerald-700",
            )}
          >
            <span
              className={cn(
                "h-2 w-2 rounded-full",
                out ? "bg-sale" : activeStock < 10 ? "bg-amber-500" : "bg-emerald-500",
              )}
            />
            {out
              ? "Currently unavailable"
              : activeStock < 10
                ? `Hurry — only ${activeStock} left in stock`
                : `In stock (${activeStock} available), ready to ship`}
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
      {/* WhatsApp Inquiry Modal */}
      {waModalOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4 backdrop-blur-sm"
          onClick={() => setWaModalOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl border border-border bg-card p-6 shadow-luxe"
          >
            <div className="mb-4 flex items-start justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-display text-2xl">WhatsApp Product Inquiry</h3>
                <p className="mt-0.5 text-xs text-muted-foreground">
                  Connect directly with <b>{vendor?.name || "the Seller"}</b> on WhatsApp
                </p>
              </div>
              <button
                type="button"
                onClick={() => setWaModalOpen(false)}
                aria-label="Close"
                className="grid h-8 w-8 place-items-center rounded-full border border-border hover:border-gold"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="mb-4 flex items-center gap-3 rounded-2xl border border-border bg-background/60 p-3 text-xs">
              <img
                src={resolveImg(galleryImages[0] || p.image)}
                alt={p.name}
                className="h-12 w-12 rounded-xl bg-pearl-gradient object-contain p-1"
              />
              <div className="min-w-0">
                <p className="font-bold text-foreground line-clamp-1">{p.name}</p>
                <p className="text-muted-foreground">
                  {variant ? `${variant} · ` : ""}Qty: {qty} · <b className="text-foreground">{inr(activePrice)}</b>
                </p>
              </div>
            </div>

            <form
              onSubmit={(e) => {
                e.preventDefault();
                const cleanName = waName.trim();
                const cleanPhone = waPhone.replace(/\D/g, "");
                if (!cleanName) {
                  toast.error("Please enter your name");
                  return;
                }
                if (cleanPhone.length < 10) {
                  toast.error("Please enter a valid 10-digit mobile number");
                  return;
                }
                const rawVendorPhone = (p.whatsappNumber || vendor?.phone || "919999999999").replace(
                  /\D/g,
                  "",
                );
                const waDest =
                  rawVendorPhone.length === 10
                    ? `91${rawVendorPhone}`
                    : rawVendorPhone || "919999999999";
                const productUrl = typeof window !== "undefined" ? window.location.href : "";
                const msg = [
                  `Hello ${vendor?.name || "Seller"}, I am interested in this product on Gujju ni Dukan:`,
                  ``,
                  `*Product:* ${p.name}`,
                  ...(variant ? [`*Selected Option:* ${variant}`] : []),
                  `*Price:* ${inr(activePrice)}`,
                  `*Quantity:* ${qty}`,
                  ...(productUrl ? [`*Link:* ${productUrl}`] : []),
                  ``,
                  `*Customer Name:* ${cleanName}`,
                  `*Customer Mobile:* ${cleanPhone}`,
                ].join("\n");

                void logWhatsappInquiryFn({
                  data: {
                    productId: p.id,
                    productName: p.name,
                    vendorId: p.vendorId,
                    vendorName: vendor?.name || p.brand || p.vendorId,
                    ...(variant ? { variant } : {}),
                    quantity: qty,
                    price: activePrice,
                    customerName: cleanName,
                    customerPhone: cleanPhone,
                    vendorWhatsapp: waDest,
                  },
                }).catch(() => {});

                window.open(
                  `https://wa.me/${waDest}?text=${encodeURIComponent(msg)}`,
                  "_blank",
                  "noopener,noreferrer",
                );
                toast.success("Redirecting to vendor's WhatsApp...");
                setWaModalOpen(false);
              }}
              className="space-y-4"
            >
              <label className="block text-xs">
                <span className="mb-1.5 block font-semibold text-muted-foreground">
                  Your Name *
                </span>
                <input
                  value={waName}
                  onChange={(e) => setWaName(e.target.value)}
                  placeholder="Enter your full name"
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-gold"
                />
              </label>

              <label className="block text-xs">
                <span className="mb-1.5 block font-semibold text-muted-foreground">
                  Your Mobile / WhatsApp Number *
                </span>
                <input
                  value={waPhone}
                  onChange={(e) => setWaPhone(e.target.value)}
                  placeholder="10-digit mobile number"
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-sm outline-none focus:border-gold"
                />
              </label>

              <div className="flex items-center justify-end gap-2.5 pt-2">
                <button
                  type="button"
                  onClick={() => setWaModalOpen(false)}
                  className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="inline-flex items-center gap-2 rounded-full bg-[#25D366] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#1fb857]"
                >
                  <MessageCircle className="h-4 w-4" />
                  Continue to WhatsApp
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
