import { Link } from "@tanstack/react-router";
import { motion, AnimatePresence } from "framer-motion";
import { Check, Heart, ShoppingBag, Eye, GitCompare, BadgeCheck } from "lucide-react";
import { useRef, useState } from "react";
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
  const { toggleWish, add, setCartOpen, toggleCompare } = useStore.getState();
  const [quick, setQuick] = useState(false);
  const [burst, setBurst] = useState(0);
  const [packed, setPacked] = useState(false);
  const imgRef = useRef<HTMLImageElement>(null);
  const vendor = catalogVendors.find((v) => v.id === product.vendorId);
  const off = discount(product);
  const out = product.stock === 0;

  const wish = () => {
    const on = toggleWish(product.id);
    if (on) setBurst((b) => b + 1);
    const uid = useStore.getState().user?.id;
    if (uid && uid !== "usr_demo_01") {
      void toggleWishlistFn({ data: { userId: uid, productId: product.id, add: on } }).catch(
        () => {},
      );
    }
    toast(on ? "Added to wishlist" : "Removed from wishlist", { description: product.name });
  };
  const addCart = () => {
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
    <SpotlightTilt tilt={3.5} className="h-full rounded-2xl">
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
            "relative overflow-hidden bg-pearl-gradient",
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
            <span className="text-xs text-muted-foreground line-through sm:text-sm">
              {inr(product.mrp)}
            </span>
          </div>
        </div>
        <AnimatePresence>
          {quick && <QuickView product={product} onClose={() => setQuick(false)} />}
        </AnimatePresence>
      </motion.article>
    </SpotlightTilt>
  );
}
