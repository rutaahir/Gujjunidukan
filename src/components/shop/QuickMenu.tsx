import { useNavigate } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  Award,
  Flame,
  Mail,
  MessageCircle,
  Phone,
  Send,
  ShoppingCart,
  Sparkles,
  Store,
  X,
  ArrowLeft,
  ArrowUp,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export function QuickMenu() {
  const [open, setOpen] = useState(false);
  const [contactView, setContactView] = useState(false);
  const [message, setMessage] = useState("");
  const [showTop, setShowTop] = useState(false);
  const navigate = useNavigate();
  const cartCount = useStore((s) => s.cart.reduce((a, c) => a + c.qty, 0));
  const setCartOpen = useStore((s) => s.setCartOpen);

  useEffect(() => {
    const onScroll = () => setShowTop(window.scrollY > 250);
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });
    return () => window.removeEventListener("scroll", onScroll);
  }, []);

  useEffect(() => {
    if (!open) {
      setContactView(false);
      return;
    }
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  const links = [
    {
      label: "Cart",
      sub: cartCount > 0 ? `${cartCount} item${cartCount > 1 ? "s" : ""} ready` : "View your bag",
      icon: ShoppingCart,
      badge: cartCount > 0 ? String(cartCount) : undefined,
      accent: "bg-gold/15 text-gold-deep",
      onClick: () => {
        setOpen(false);
        setCartOpen(true);
      },
    },
    {
      label: "Hot Deals",
      sub: "Flash offers & steals",
      icon: Flame,
      badge: "HOT",
      accent: "bg-sale/10 text-sale",
      onClick: () => {
        setOpen(false);
        void navigate({ to: "/deals" });
      },
    },
    {
      label: "Best Sellers",
      sub: "Top-rated customer picks",
      icon: Award,
      accent: "bg-navy/10 text-navy",
      onClick: () => {
        setOpen(false);
        void navigate({ to: "/shop", search: { sort: "rating" } });
      },
    },
    {
      label: "All Products",
      sub: "Browse full catalog",
      icon: Store,
      accent: "bg-emerald-500/10 text-emerald-700",
      onClick: () => {
        setOpen(false);
        void navigate({ to: "/shop" });
      },
    },
    {
      label: "Contact Us",
      sub: "24×7 Gujju ni Dukan support",
      icon: MessageCircle,
      accent: "bg-gold-soft/40 text-navy",
      onClick: () => setContactView(true),
    },
  ];

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setOpen(false)}
            className="fixed inset-0 z-40 bg-navy/15 backdrop-blur-[1px]"
          />
        )}
      </AnimatePresence>

      <div className="fixed bottom-20 right-5 z-50 flex flex-col items-end gap-3 md:bottom-6">
        <AnimatePresence>
          {open && (
            <motion.div
              initial={{ opacity: 0, scale: 0.75, y: 24, rotate: 2 }}
              animate={{ opacity: 1, scale: 1, y: 0, rotate: 0 }}
              exit={{ opacity: 0, scale: 0.8, y: 20, rotate: 2 }}
              transition={{ type: "spring", stiffness: 360, damping: 24 }}
              style={{ transformOrigin: "bottom right" }}
              className="w-72 overflow-hidden rounded-3xl border border-gold/30 bg-card/95 p-3 shadow-luxe backdrop-blur-xl"
            >
              {!contactView ? (
                <div className="space-y-1.5">
                  <div className="flex items-center justify-between px-2.5 pb-1.5 pt-1">
                    <span className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.2em] text-gold-deep">
                      <Sparkles className="h-3.5 w-3.5 text-gold" />
                      Quick Menu
                    </span>
                    <span className="text-[10px] text-muted-foreground">Gujju ni Dukan</span>
                  </div>

                  {links.map((item, idx) => {
                    const Icon = item.icon;
                    return (
                      <motion.button
                        key={item.label}
                        type="button"
                        initial={{ opacity: 0, x: 18 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{
                          delay: 0.04 * idx,
                          type: "spring",
                          stiffness: 400,
                          damping: 26,
                        }}
                        onClick={item.onClick}
                        className="group flex w-full items-center gap-3 rounded-2xl px-3 py-2.5 text-left transition hover:bg-muted/70"
                      >
                        <span
                          className={cn(
                            "grid h-9 w-9 shrink-0 place-items-center rounded-xl transition group-hover:scale-105",
                            item.accent,
                          )}
                        >
                          <Icon className="h-4 w-4" />
                        </span>
                        <span className="min-w-0 flex-1">
                          <span className="block text-sm font-semibold text-foreground">
                            {item.label}
                          </span>
                          <span className="block truncate text-[11px] text-muted-foreground">
                            {item.sub}
                          </span>
                        </span>
                        {item.badge && (
                          <span className="rounded-full bg-gold-gradient px-2 py-0.5 text-[10px] font-bold text-navy">
                            {item.badge}
                          </span>
                        )}
                      </motion.button>
                    );
                  })}
                </div>
              ) : (
                <motion.div
                  initial={{ opacity: 0, x: 16 }}
                  animate={{ opacity: 1, x: 0 }}
                  className="space-y-3 p-1.5"
                >
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => setContactView(false)}
                      className="grid h-7 w-7 place-items-center rounded-full border border-border hover:bg-muted"
                      aria-label="Back to quick menu"
                    >
                      <ArrowLeft className="h-3.5 w-3.5" />
                    </button>
                    <div>
                      <p className="text-sm font-semibold">Contact Us</p>
                      <p className="text-[11px] text-muted-foreground">
                        We reply within 2 minutes
                      </p>
                    </div>
                  </div>

                  <div className="space-y-1.5 rounded-2xl bg-muted/50 p-2.5 text-xs">
                    <a
                      href="tel:+918401020500"
                      className="flex items-center gap-2 text-foreground hover:text-gold-deep"
                    >
                      <Phone className="h-3.5 w-3.5 text-gold-deep" /> +91 84010 20500
                    </a>
                    <a
                      href="mailto:support@gujjunidukan.com"
                      className="flex items-center gap-2 text-foreground hover:text-gold-deep"
                    >
                      <Mail className="h-3.5 w-3.5 text-gold-deep" /> hello@gujjunidukan.com
                    </a>
                  </div>

                  <form
                    onSubmit={(e) => {
                      e.preventDefault();
                      if (!message.trim()) return;
                      toast.success("Message sent to Gujju ni Dukan Concierge!", {
                        description: "Our support team will reach out shortly.",
                      });
                      setMessage("");
                      setOpen(false);
                    }}
                    className="space-y-2"
                  >
                    <textarea
                      rows={2}
                      value={message}
                      onChange={(e) => setMessage(e.target.value)}
                      placeholder="Write your question or order ID..."
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs focus:border-gold focus:outline-none"
                    />
                    <button
                      type="submit"
                      className="flex w-full items-center justify-center gap-1.5 rounded-full bg-gold-gradient py-2 text-xs font-semibold text-navy shadow-gold"
                    >
                      <Send className="h-3.5 w-3.5" /> Send Message
                    </button>
                  </form>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        <div className="flex items-center gap-2.5">
          <AnimatePresence>
            {showTop && !open && (
              <motion.button
                type="button"
                initial={{ opacity: 0, scale: 0.75, y: 10 }}
                animate={{ opacity: 1, scale: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.75, y: 10 }}
                whileTap={{ scale: 0.92 }}
                whileHover={{ scale: 1.06 }}
                onClick={() => window.scrollTo({ top: 0, behavior: "smooth" })}
                aria-label="Back to top"
                title="Back to top"
                className="grid h-12 w-12 place-items-center rounded-full border border-gold/40 bg-card/95 text-navy shadow-luxe backdrop-blur transition hover:bg-gold-gradient hover:text-navy dark:border-gold/60 dark:bg-slate-900/95 dark:text-gold-soft dark:ring-1 dark:ring-gold/25 dark:shadow-[0_8px_24px_rgba(0,0,0,0.65)] dark:hover:text-navy"
              >
                <ArrowUp className="h-5 w-5" />
              </motion.button>
            )}
          </AnimatePresence>

          <motion.button
            type="button"
            whileTap={{ scale: 0.92 }}
            whileHover={{ scale: 1.06 }}
            onClick={() => setOpen((v) => !v)}
            aria-label={open ? "Close quick menu" : "Open quick menu"}
            className={cn(
              "relative grid h-14 w-14 place-items-center rounded-full shadow-luxe ring-2 transition-colors",
              open
                ? "bg-gold-gradient text-navy ring-navy/20"
                : "bg-navy text-pearl ring-gold/40",
            )}
          >
            <motion.span
              animate={{ rotate: open ? 90 : 0 }}
              transition={{ type: "spring", stiffness: 320, damping: 20 }}
              className="grid place-items-center"
            >
              {open ? <X className="h-6 w-6" /> : <MessageCircle className="h-6 w-6" />}
            </motion.span>
            {!open && cartCount > 0 && (
              <span className="absolute -right-0.5 -top-0.5 grid h-5 w-5 place-items-center rounded-full bg-gold text-[10px] font-bold text-navy shadow-sm">
                {cartCount}
              </span>
            )}
          </motion.button>
        </div>
      </div>
    </>
  );
}
