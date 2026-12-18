import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { BadgeCheck, Minus, Plus, Tag, Trash2 } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { inr } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { validateCouponFn } from "@/lib/api";
import { COUPONS, cartTotals } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useCartGroups } from "@/lib/use-cart";

export const Route = createFileRoute("/cart")({
  head: () => ({
    meta: [
      { title: "Shopping Bag — Gujju ni Dukan" },
      {
        name: "description",
        content: "Review your Gujju ni Dukan shopping bag, apply coupons and check out.",
      },
      { property: "og:title", content: "Shopping Bag — Gujju ni Dukan" },
      { property: "og:description", content: "your Gujju ni Dukan shopping bag." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Cart,
});

function Cart() {
  const { cart, groups, subtotal, findProduct } = useCartGroups();
  const catalogVendors = useStore((s) => s.catalogVendors);
  const findVendor = (id: string) => catalogVendors.find((v) => v.id === id);
  const saved = useStore((s) => s.saved);
  const coupon = useStore((s) => s.coupon);
  const [code, setCode] = useState("");
  const { setQty, remove, saveForLater, moveToCart, setCoupon } = useStore.getState();
  const t = cartTotals(subtotal, coupon);
  const apply = async () => {
    const clean = code.trim().toUpperCase();
    if (!clean) return;
    try {
      const res = await validateCouponFn({ data: { code: clean, subtotal } });
      if (!res.valid) {
        toast.error(res.label || "Invalid coupon", { description: "Try NEXORA10 or LUXE20" });
        return;
      }
      setCoupon(res.code);
      toast.success("Coupon applied", { description: res.label });
    } catch {
      const c = COUPONS[clean];
      if (!c) {
        toast.error("Invalid coupon", { description: "Try NEXORA10 or LUXE20" });
        return;
      }
      if (subtotal < c.min) {
        toast.error(`Needs a subtotal of ${inr(c.min)}`);
        return;
      }
      setCoupon(clean);
      toast.success("Coupon applied", { description: c.label });
    }
  };

  return (
    <div className="w-full px-4 pt-24 md:px-8 md:pt-28">
      <h1 className="font-display text-5xl">
        Your <i className="text-gold-gradient">Bag</i>
      </h1>
      {cart.length === 0 ? (
        <div className="mt-10 rounded-3xl border border-dashed border-border p-16 text-center">
          <p className="font-display text-2xl">Your bag is empty</p>
          <Link
            to="/shop"
            className="mt-4 inline-block rounded-full bg-navy px-6 py-3 text-sm text-pearl"
          >
            Discover products
          </Link>
        </div>
      ) : (
        <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
          <div className="space-y-6">
            {Object.entries(groups).map(([vid, items]) => {
              const v = findVendor(vid);
              return (
                <div key={vid} className="overflow-hidden rounded-3xl border border-border bg-card">
                  <div className="flex items-center gap-2 border-b border-border bg-muted/50 px-6 py-3 text-sm font-semibold">
                    Sold by {v?.name}{" "}
                    {v?.verified && <BadgeCheck className="h-4 w-4 text-gold-deep" />}
                    <span className="ml-auto text-xs font-normal text-muted-foreground">
                      Ships separately
                    </span>
                  </div>
                  <AnimatePresence>
                    {items.map((c) => {
                      const p = findProduct(c.id);
                      if (!p) return null;
                      return (
                        <motion.div
                          layout
                          key={`${c.id}::${c.variant ?? ""}`}
                          exit={{ opacity: 0, x: -50 }}
                          className="flex gap-5 border-b border-border p-6 last:border-0"
                        >
                          <Link to="/product/$id" params={{ id: p.id }}>
                            <img
                              src={resolveImg(p.image)}
                              alt=""
                              className="h-28 w-28 rounded-2xl bg-muted object-contain"
                            />
                          </Link>
                          <div className="flex-1">
                            <Link
                              to="/product/$id"
                              params={{ id: p.id }}
                              className="font-semibold hover:text-gold-deep"
                            >
                              {p.name}
                            </Link>
                            {c.variant && (
                              <p className="text-sm text-muted-foreground">{c.variant}</p>
                            )}
                            <div className="mt-3 flex flex-wrap items-center gap-4">
                              <div className="flex items-center rounded-full border border-border">
                                <button
                                  onClick={() => setQty(c.id, c.qty - 1, c.variant, p.stock)}
                                  aria-label="Decrease"
                                  className="p-2"
                                >
                                  <Minus className="h-3.5 w-3.5" />
                                </button>
                                <span className="w-7 text-center text-sm">{c.qty}</span>
                                <button
                                  onClick={() => setQty(c.id, c.qty + 1, c.variant, p.stock)}
                                  disabled={c.qty >= Math.min(10, p.stock)}
                                  aria-label="Increase"
                                  className="p-2 disabled:opacity-40"
                                >
                                  <Plus className="h-3.5 w-3.5" />
                                </button>
                              </div>
                              <button
                                onClick={() => {
                                  saveForLater(c.id, c.variant);
                                  toast("Saved for later");
                                }}
                                className="text-sm underline"
                              >
                                Save for later
                              </button>
                              <button
                                onClick={() => remove(c.id, c.variant)}
                                className="flex items-center gap-1 text-sm text-sale"
                              >
                                <Trash2 className="h-4 w-4" /> Remove
                              </button>
                            </div>
                          </div>
                          <div className="text-right">
                            <p className="font-bold">{inr(p.price * c.qty)}</p>
                            <p className="text-xs text-muted-foreground line-through">
                              {inr(p.mrp * c.qty)}
                            </p>
                          </div>
                        </motion.div>
                      );
                    })}
                  </AnimatePresence>
                </div>
              );
            })}
            {saved.length > 0 && (
              <div>
                <h2 className="mb-4 font-display text-2xl">Saved for later</h2>
                <div className="grid gap-3 sm:grid-cols-2">
                  {saved.map((c) => {
                    const p = findProduct(c.id);
                    if (!p) return null;
                    return (
                      <div
                        key={`${c.id}::${c.variant ?? ""}`}
                        className="flex items-center gap-3 rounded-2xl border border-border bg-card p-3"
                      >
                        <img
                          src={resolveImg(p.image)}
                          alt=""
                          className="h-16 w-16 rounded-xl bg-muted object-contain"
                        />
                        <div className="flex-1">
                          <p className="line-clamp-1 text-sm font-semibold">{p.name}</p>
                          <p className="text-sm">{inr(p.price)}</p>
                        </div>
                        <button
                          onClick={() => moveToCart(c.id, c.variant)}
                          disabled={p.stock <= 0}
                          className="rounded-full bg-navy px-4 py-2 text-xs text-pearl disabled:opacity-40"
                        >
                          {p.stock <= 0 ? "Out of stock" : "Move to bag"}
                        </button>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>
          <Summary
            t={t}
            coupon={coupon}
            code={code}
            setCode={setCode}
            apply={apply}
            clear={() => setCoupon(null)}
          />
        </div>
      )}
    </div>
  );
}

function Summary({
  t,
  coupon,
  code,
  setCode,
  apply,
  clear,
}: {
  t: ReturnType<typeof cartTotals>;
  coupon: string | null;
  code: string;
  setCode: (s: string) => void;
  apply: () => void;
  clear: () => void;
}) {
  return (
    <aside className="h-fit space-y-4 rounded-3xl bg-navy-gradient p-8 text-pearl shadow-luxe lg:sticky lg:top-40">
      <h2 className="font-display text-2xl">Order summary</h2>
      {coupon ? (
        <div className="flex items-center justify-between rounded-2xl border border-gold/40 bg-gold/10 px-4 py-3 text-sm">
          <span className="flex items-center gap-2">
            <Tag className="h-4 w-4 text-gold" />
            {coupon}
          </span>
          <button onClick={clear} className="text-xs underline">
            Remove
          </button>
        </div>
      ) : (
        <form
          onSubmit={(e) => {
            e.preventDefault();
            void apply();
          }}
          className="flex gap-2"
        >
          <input
            value={code}
            onChange={(e) => setCode(e.target.value)}
            placeholder="Coupon code"
            className="flex-1 rounded-full border border-pearl/20 bg-pearl/5 px-4 py-2.5 text-sm outline-none placeholder:text-pearl/40"
          />
          <button
            type="submit"
            className="rounded-full bg-pearl px-5 text-sm font-semibold text-navy"
          >
            Apply
          </button>
        </form>
      )}
      <p className="text-xs text-pearl/50">Try NEXORA10 or LUXE20</p>
      <div className="space-y-2 border-t border-pearl/10 pt-4 text-sm">
        <div className="flex justify-between">
          <span>Subtotal</span>
          <span>{inr(t.subtotal)}</span>
        </div>
        {t.discount > 0 && (
          <div className="flex justify-between text-gold-soft">
            <span>Discount</span>
            <span>-{inr(t.discount)}</span>
          </div>
        )}
        <div className="flex justify-between">
          <span>Delivery</span>
          <span>{t.shipping ? inr(t.shipping) : "Free"}</span>
        </div>
      </div>
      <div className="flex justify-between border-t border-pearl/10 pt-4 text-xl font-bold">
        <span>Total</span>
        <span>{inr(t.total)}</span>
      </div>
      <Link
        to="/checkout"
        className="shimmer block rounded-full bg-gold-gradient py-4 text-center font-semibold text-navy shadow-gold"
      >
        Proceed to checkout
      </Link>
    </aside>
  );
}
