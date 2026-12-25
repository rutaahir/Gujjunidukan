import { Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Heart, ShoppingBag, Eye, GitCompare, BadgeCheck, MessageCircle } from "lucide-react";
import { useId, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { toast } from "sonner";
import { discount, inr, type Product } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { toggleWishlistFn } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { triggerFlyToCart } from "./FlyToCartLayer";
import { SpotlightTilt, Stars } from "./bits";
import { QuickView } from "./QuickView";

export function ProductCard({
  product,
  index = 0,
  layout = "grid",
}: {
  product: Product;
  index?: number;
  layout?: "grid" | "list";
}) {
  const wished = useStore((s) => s.wishlist.includes(product.id));
  const compared = useStore((s) => s.compare.includes(product.id));
  const catalogVendors = useStore((s) => s.catalogVendors);
  const showSantaCap = useStore((s) => s.snowEnabled && s.christmasEnabled);
  const { toggleWish, add, setCartOpen, toggleCompare } = useStore.getState();
  const [quick, setQuick] = useState(false);
  const [burst, setBurst] = useState(0);
  const [packed, setPacked] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const vendor = catalogVendors.find((v) => v.id === product.vendorId);
  const off = discount(product);
  const out = product.stock === 0;
  const isWhatsappOnly = Boolean(
    product.paymentModes?.includes("whatsapp") &&
      !product.paymentModes?.includes("online") &&
      !product.paymentModes?.includes("cod"),
  );

  const wish = () => {
    const on = toggleWish(product.id);
    if (on) setBurst((b) => b + 1);
    const uid = useStore.getState().user?.id;
    if (uid && uid !== "usr_demo_01") {
      void toggleWishlistFn({ data: { userId: uid, productId: product.id, add: on } }).catch(
        () => { },
      );
    }
    toast(on ? "Added to wishlist" : "Removed from wishlist", { description: product.name });
  };
  const addCart = () => {
    if (isWhatsappOnly) return;
    const variant = [product.colors[0], product.sizes?.[0]].filter(Boolean).join(" / ") || undefined;
    triggerFlyToCart(resolveImg(product.image), imgRef.current);
    setPacked(true);
    window.setTimeout(() => setPacked(false), 2300);
    add(product.id, 1, variant, product.stock);
    toast.success("Packed & added to bag", {
      description: product.name,
      action: { label: "View bag", onClick: () => setCartOpen(true) },
    });
  };

  return (
    <SpotlightTilt tilt={3.5} className="relative h-full rounded-2xl">
      {showSantaCap && <SantaCapCorner />}
      <motion.article
        initial={{ opacity: 0, y: 34 }}
        whileInView={{ opacity: 1, y: 0 }}
        viewport={{ once: true, margin: "-40px" }}
        transition={{ duration: 0.6, delay: (index % 6) * 0.06, ease: [0.22, 1, 0.36, 1] }}
        className={cn(
          "group relative flex h-full flex-col overflow-hidden rounded-2xl border border-border/70 bg-card transition-all duration-500 hover:border-[#c88e5a]/50 hover:shadow-luxe",
          layout === "list" && "flex-row",
        )}
      >
        <div
          className={cn(
            "relative overflow-hidden bg-[#faf6ef] dark:bg-[#f4efe6]",
            layout === "list" ? "w-56 shrink-0" : "aspect-[4/3.6]",
          )}
        >
          <Link to="/product/$id" params={{ id: product.id }} aria-label={product.name}>
            <img
              ref={imgRef}
              src={resolveImg(product.image)}
              alt={product.name}
              loading="lazy"
              className="h-full w-full object-contain p-4 mix-blend-multiply transition-transform duration-700 ease-out group-hover:-translate-y-1 group-hover:scale-110 group-hover:-rotate-2"
            />
          </Link>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute inset-0 -translate-x-full bg-gradient-to-r from-transparent via-white/45 to-transparent transition-transform duration-1000 ease-out group-hover:translate-x-full"
          />
          {off > 0 && (
            <span className="absolute left-3 top-3 rounded-md bg-sale px-2 py-0.5 text-xs font-bold text-gold-foreground shadow-sm">
              -{off}%
            </span>
          )}
          {product.tag && (
            <span className="absolute left-3 top-9 rounded-md bg-navy px-2 py-0.5 text-[10px] font-semibold uppercase tracking-wider text-gold-soft">
              {product.tag}
            </span>
          )}
          <button
            onClick={wish}
            aria-label="Toggle wishlist"
            className="absolute right-3 top-3 grid h-9 w-9 place-items-center rounded-full bg-card/90 shadow-sm transition hover:scale-110 active:scale-95"
          >
            <AnimatePresence>
              {burst > 0 && (
                <motion.span
                  key={`ring-${burst}`}
                  initial={{ scale: 0.5, opacity: 0.8 }}
                  animate={{ scale: 2.1, opacity: 0 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.5, ease: "easeOut" }}
                  className="pointer-events-none absolute inset-0 rounded-full border-2 border-sale"
                />
              )}
            </AnimatePresence>
            <motion.span
              key={burst}
              initial={{ scale: burst ? 0.4 : 1 }}
              animate={{ scale: 1 }}
              transition={{ type: "spring", stiffness: 500, damping: 12 }}
            >
              <Heart className={cn("h-4 w-4", wished ? "fill-sale text-sale" : "text-foreground")} />
            </motion.span>
          </button>
          {product.stock > 0 && product.stock < 10 && (
            <span className="absolute bottom-2.5 left-3 rounded-md bg-sale/90 px-2 py-0.5 text-[10px] font-semibold text-white transition-opacity duration-300 group-hover:opacity-0">
              Only {product.stock} left
            </span>
          )}
          <div className="absolute inset-x-3 bottom-3 z-10 flex translate-y-4 gap-2 opacity-0 transition-all duration-500 group-hover:translate-y-0 group-hover:opacity-100">
            {isWhatsappOnly ? (
              <Link
                to="/product/$id"
                params={{ id: product.id }}
                className="flex flex-1 items-center justify-center gap-1.5 rounded-full bg-[#25D366] py-2 text-xs font-semibold text-white transition hover:bg-[#1fb857] active:scale-95"
              >
                <MessageCircle className="h-3.5 w-3.5" /> WhatsApp Only
              </Link>
            ) : (
              <button
                disabled={out}
                onClick={addCart}
                className={cn(
                  "flex flex-1 items-center justify-center gap-1.5 rounded-full py-2 text-xs font-semibold text-pearl transition active:scale-95 disabled:opacity-50",
                  packed ? "bg-[#8d5529]" : "bg-navy hover:bg-[#8b5428]",
                )}
              >
                {packed ? (
                  <>
                    <Check className="h-3.5 w-3.5" /> Packed!
                  </>
                ) : (
                  <>
                    <ShoppingBag className="h-3.5 w-3.5" /> {out ? "Sold out" : "Quick add"}
                  </>
                )}
              </button>
            )}
            <button
              onClick={() => setQuick(true)}
              aria-label="Quick view"
              className="grid h-8 w-8 place-items-center rounded-full bg-card shadow transition hover:scale-110"
            >
              <Eye className="h-4 w-4" />
            </button>
            <button
              onClick={() => {
                toggleCompare(product.id);
                toast(compared ? "Removed from compare" : "Added to compare");
              }}
              aria-label="Compare"
              className={cn(
                "grid h-8 w-8 place-items-center rounded-full shadow transition hover:scale-110",
                compared ? "bg-gold text-gold-foreground" : "bg-card",
              )}
            >
              <GitCompare className="h-4 w-4" />
            </button>
          </div>
        </div>
        <div className="flex flex-1 flex-col p-3 sm:p-4">
          <Link
            to="/vendor/$id"
            params={{ id: product.vendorId }}
            className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-gold-deep hover:underline sm:text-[11px]"
          >
            <span className="truncate">{vendor?.name}</span>{" "}
            {vendor?.verified && <BadgeCheck className="h-3 w-3 shrink-0" />}
          </Link>
          <Link
            to="/product/$id"
            params={{ id: product.id }}
            className="mt-1 line-clamp-1 text-sm font-medium text-foreground transition-colors hover:text-[#8b5428] sm:text-base"
          >
            {product.name}
          </Link>
          <div className="mt-1.5 flex items-center gap-1 whitespace-nowrap text-[11px] text-muted-foreground sm:gap-1.5 sm:text-xs">
            <Stars value={product.rating} /> {product.rating} ({product.reviews.toLocaleString()})
          </div>
          {layout === "list" && (
            <p className="mt-2 text-sm text-muted-foreground">{product.description}</p>
          )}
          <div className="mt-auto flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5 pt-2 sm:gap-x-2">
            <span className="text-base font-bold text-foreground sm:text-lg">{inr(product.price)}</span>
            {product.mrp > product.price && (
              <span className="text-xs text-muted-foreground line-through sm:text-sm">
                {inr(product.mrp)}
              </span>
            )}
          </div>
          {((product.gujjuCashEarn ?? 0) > 0 || (product.gujjuCashPrice ?? 0) > 0) && (
            <div className="mt-1.5 flex flex-wrap items-center gap-1.5 text-[10px] font-bold">
              {(product.gujjuCashEarn ?? 0) > 0 && (
                <span className="rounded-full border border-amber-400/45 bg-amber-500/10 px-2 py-0.5 text-amber-700 dark:text-amber-300">
                  🪙 +{product.gujjuCashEarn?.toLocaleString("en-IN")} Gujju Cash
                </span>
              )}
              {(product.gujjuCashPrice ?? 0) > 0 && (
                <span className="rounded-full border border-gold/50 bg-gold/10 px-2 py-0.5 text-gold-deep dark:text-gold-soft">
                  🪙 Buy: {product.gujjuCashPrice?.toLocaleString("en-IN")} GC
                </span>
              )}
            </div>
          )}
        </div>
      </motion.article>
      {typeof document !== "undefined" &&
        createPortal(
          <AnimatePresence>
            {quick && <QuickView product={product} onClose={() => setQuick(false)} />}
          </AnimatePresence>,
          document.body,
        )}
    </SpotlightTilt>
  );
}

export function SantaCapCorner({ className }: { className?: string } = {}) {
  const uid = useId().replace(/:/g, "");
  const velvetId = `santaVelvet-${uid}`;
  const sheenId = `santaSheen-${uid}`;
  const foldId = `santaFold-${uid}`;
  const furId = `santaFur-${uid}`;
  const pomId = `santaPom-${uid}`;

  return (
    <svg
      viewBox="0 0 84 72"
      aria-hidden="true"
      className={cn(
        "pointer-events-none absolute -right-3 -top-6 z-30 h-14 w-16 rotate-[14deg] drop-shadow-[0_6px_10px_rgba(0,0,0,0.26)] sm:-right-3.5 sm:-top-9 sm:h-[62px] sm:w-[70px]",
        className,
      )}
    >
      <defs>
        <linearGradient id={velvetId} x1="12%" y1="8%" x2="88%" y2="92%">
          <stop offset="0%" stopColor="#ef4444" />
          <stop offset="38%" stopColor="#dc2626" />
          <stop offset="76%" stopColor="#b91c1c" />
          <stop offset="100%" stopColor="#7f1d1d" />
        </linearGradient>
        <linearGradient id={sheenId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#fecaca" stopOpacity="0.55" />
          <stop offset="55%" stopColor="#f87171" stopOpacity="0.18" />
          <stop offset="100%" stopColor="#dc2626" stopOpacity="0" />
        </linearGradient>
        <linearGradient id={foldId} x1="20%" y1="0%" x2="90%" y2="100%">
          <stop offset="0%" stopColor="#450a0a" stopOpacity="0.45" />
          <stop offset="100%" stopColor="#7f1d1d" stopOpacity="0.05" />
        </linearGradient>
        <linearGradient id={furId} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="62%" stopColor="#f8fafc" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </linearGradient>
        <radialGradient id={pomId} cx="35%" cy="30%" r="72%">
          <stop offset="0%" stopColor="#ffffff" />
          <stop offset="58%" stopColor="#f1f5f9" />
          <stop offset="100%" stopColor="#cbd5e1" />
        </radialGradient>
      </defs>

      {/* Main plush velvet cone */}
      <path
        d="M15 44 C17 20, 34 7, 55 11 C65 13, 71 20, 68 28 C64 25, 58 26, 56 32 C55 37, 56 42, 57 46 Z"
        fill={`url(#${velvetId})`}
      />

      {/* Soft velvet highlight along the upper curve */}
      <path
        d="M19 41 C22 22, 36 11, 52 13 C42 15, 31 24, 27 42 Z"
        fill={`url(#${sheenId})`}
      />

      {/* Realistic fabric crease where the tip droops */}
      <path
        d="M45 21 C52 21, 58 24, 62 29 C57 28, 52 31, 50 38 C47 32, 46 26, 45 21 Z"
        fill={`url(#${foldId})`}
      />

      {/* Subtle contact shadow right above the fur brim */}
      <path
        d="M15 43 C27 39, 44 40, 57 44 L56 47 C43 44, 27 43, 15 46 Z"
        fill="#450a0a"
        fillOpacity="0.24"
      />

      {/* Fluffy multi-tufted pom-pom at the drooping tip */}
      <g>
        <circle cx="67.5" cy="28" r="7.2" fill={`url(#${pomId})`} />
        <circle cx="63.5" cy="25.5" r="4.2" fill="#ffffff" fillOpacity="0.85" />
        <circle cx="71" cy="29.5" r="3.8" fill="#e2e8f0" fillOpacity="0.65" />
        <circle cx="66" cy="24" r="2.8" fill="#ffffff" />
      </g>

      {/* Fluffy scalloped white faux-fur brim */}
      <path
        d="M9 46 C8 41, 13 38, 19 39.5 C22 36.5, 29 36.5, 33 39 C37 36, 44 36.5, 48 39.5 C53 37.5, 59 39.5, 61 44 C62.5 47.5, 60 52, 55 52.5 C50 53, 46 51.5, 41 52.5 C36 54, 30 53.5, 25 52 C20 53.5, 14 53, 11 50.5 C9 49, 9.2 47.5, 9 46 Z"
        fill={`url(#${furId})`}
      />

      {/* Soft top-edge fur highlights for extra depth */}
      <path
        d="M13 42.5 C17 40, 22 40.5, 26 41.5 M30 40.5 C35 39, 41 39.5, 45 41 M49 41.5 C53 40.5, 57 42, 58.5 44.5"
        stroke="#ffffff"
        strokeWidth="1.6"
        strokeLinecap="round"
        fill="none"
        opacity="0.9"
      />
    </svg>
  );
}
