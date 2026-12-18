import { Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Minus, Plus, ShoppingBag, Trash2, X } from "lucide-react";
import { inr } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { cartTotals, FREE_SHIPPING_MIN } from "@/lib/pricing";
import { useStore } from "@/lib/store";

export function CartDrawer() {
  const open = useStore((s) => s.cartOpen);
  const cart = useStore((s) => s.cart);
  const coupon = useStore((s) => s.coupon);
  const catalogProducts = useStore((s) => s.catalogProducts);
  const findProduct = (id: string) => catalogProducts.find((p) => p.id === id);
  const { setCartOpen, setQty, remove } = useStore.getState();
  const subtotal = cart.reduce((a, c) => a + (findProduct(c.id)?.price ?? 0) * c.qty, 0);
  const t = cartTotals(subtotal, coupon);
  const progress = Math.min(100, (subtotal / FREE_SHIPPING_MIN) * 100);

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[90] bg-navy/40 backdrop-blur-sm"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setCartOpen(false)}
        >
          <motion.aside
            onClick={(e) => e.stopPropagation()}
            initial={{ x: "100%" }}
            animate={{ x: 0 }}
            exit={{ x: "100%" }}
            transition={{ type: "spring", damping: 30, stiffness: 260 }}
            className="absolute right-0 top-0 flex h-full w-full max-w-md flex-col bg-background shadow-luxe"
          >
            <div className="flex items-center justify-between border-b border-border p-6">
              <h2 className="font-display text-2xl">Your Bag</h2>
              <button
                onClick={() => setCartOpen(false)}
                aria-label="Close bag"
                className="grid h-9 w-9 place-items-center rounded-full bg-muted"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="px-6 pt-4">
              <p className="text-xs text-muted-foreground">
                {subtotal >= FREE_SHIPPING_MIN
                  ? "You've unlocked free delivery ✨"
                  : `Add ${inr(FREE_SHIPPING_MIN - subtotal)} more for free delivery`}
              </p>
              <div className="mt-2 h-1.5 overflow-hidden rounded-full bg-muted">
                <motion.div
                  className="h-full bg-gold-gradient"
                  animate={{ width: `${progress}%` }}
                />
              </div>
            </div>
            <div className="flex-1 space-y-4 overflow-y-auto p-6">
              {cart.length === 0 && (
                <div className="grid h-full place-items-center text-center">
                  <div>
                    <ShoppingBag className="mx-auto h-14 w-14 text-gold" />
                    <p className="mt-4 font-display text-xl">Your bag is empty</p>
                    <Link
                      to="/shop"
                      onClick={() => setCartOpen(false)}
                      className="mt-4 inline-block rounded-full bg-navy px-6 py-3 text-sm font-semibold text-pearl"
                    >
                      Start shopping
                    </Link>
                  </div>
                </div>
              )}
              <AnimatePresence>
                {cart.map((c) => {
                  const p = findProduct(c.id);
                  if (!p) return null;
                  return (
                    <motion.div
                      layout
                      key={`${c.id}::${c.variant ?? ""}`}
                      initial={{ opacity: 0, x: 40 }}
                      animate={{ opacity: 1, x: 0 }}
                      exit={{ opacity: 0, x: 60, height: 0 }}
                      className="flex gap-4 rounded-2xl border border-border bg-card p-3"
                    >
                      <Link to="/product/$id" params={{ id: p.id }} onClick={() => setCartOpen(false)}>
                        <img
                          src={resolveImg(p.image)}
                          alt={p.name}
                          className="h-20 w-20 rounded-xl bg-muted object-contain"
                        />
                      </Link>
                      <div className="flex-1">
                        <Link
                          to="/product/$id"
                          params={{ id: p.id }}
                          onClick={() => setCartOpen(false)}
                          className="line-clamp-1 text-sm font-semibold hover:text-gold-deep"
                        >
                          {p.name}
                        </Link>
                        {c.variant && <p className="text-xs text-muted-foreground">{c.variant}</p>}
                        <div className="mt-2 flex items-center justify-between">
                          <div className="flex items-center rounded-full border border-border">
                            <button
                              onClick={() => setQty(c.id, c.qty - 1, c.variant, p.stock)}
                              aria-label="Decrease"
                              className="p-1.5"
                            >
                              <Minus className="h-3 w-3" />
                            </button>
                            <span className="w-6 text-center text-sm">{c.qty}</span>
                            <button
                              onClick={() => setQty(c.id, c.qty + 1, c.variant, p.stock)}
                              disabled={c.qty >= Math.min(10, p.stock)}
                              aria-label="Increase"
                              className="p-1.5 disabled:opacity-40"
                            >
                              <Plus className="h-3 w-3" />
                            </button>
                          </div>
                          <span className="text-sm font-bold">{inr(p.price * c.qty)}</span>
                        </div>
                      </div>
                      <button
                        onClick={() => remove(c.id, c.variant)}
                        aria-label="Remove"
                        className="self-start text-muted-foreground hover:text-sale"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </motion.div>
                  );
                })}
              </AnimatePresence>
            </div>
            {cart.length > 0 && (
              <div className="space-y-3 border-t border-border p-6">
                <div className="flex justify-between text-sm">
                  <span>Subtotal</span>
                  <span>{inr(t.subtotal)}</span>
                </div>
                {t.discount > 0 && (
                  <div className="flex justify-between text-sm text-gold-deep">
                    <span>Coupon</span>
                    <span>-{inr(t.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between text-sm">
                  <span>Delivery</span>
                  <span>{t.shipping ? inr(t.shipping) : "Free"}</span>
                </div>
                <div className="flex justify-between text-lg font-bold">
                  <span>Total</span>
                  <span>{inr(t.total)}</span>
                </div>
                <div className="grid grid-cols-2 gap-3">
                  <Link
                    to="/cart"
                    onClick={() => setCartOpen(false)}
                    className="rounded-full border border-border py-3 text-center text-sm font-semibold"
                  >
                    View bag
                  </Link>
                  <Link
                    to="/checkout"
                    onClick={() => setCartOpen(false)}
                    className="rounded-full bg-gold-gradient py-3 text-center text-sm font-semibold text-gold-foreground shadow-gold"
                  >
                    Checkout
                  </Link>
                </div>
              </div>
            )}
          </motion.aside>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
