import { Link, useNavigate, useRouterState } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  ChevronDown,
  Grid2x2,
  Heart,
  MapPin,
  Menu,
  Search,
  ShoppingCart,
  Store,
  TrendingUp,
  User,
  X,
  Home,
  LayoutGrid,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { categories, products, inr } from "@/lib/data";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

const cities = ["Ahmedabad", "Mumbai", "Delhi", "Bengaluru", "Dubai", "London", "New York"];
const nav: { label: string; cat?: string; hot?: boolean; to?: "/" | "/deals" }[] = [
  { label: "Home", to: "/" },
  { label: "Deals", to: "/deals", hot: true },
  { label: "Fashion", cat: "fashion" },
  { label: "Electronics", cat: "electronics" },
  { label: "Home & Living", cat: "home" },
  { label: "Beauty", cat: "beauty" },
  { label: "Sports", cat: "sports" },
];

export function Logo({ light = false }: { light?: boolean }) {
  return (
    <Link to="/" className="flex items-center gap-2.5">
      <span className="font-display text-5xl leading-none text-gold-gradient">N</span>
      <span className="leading-tight">
        <span
          className={cn("block font-display text-2xl", light ? "text-pearl" : "text-foreground")}
        >
          Nexora
        </span>
        <span
          className={cn(
            "block text-[11px] tracking-wide",
            light ? "text-pearl/70" : "text-muted-foreground",
          )}
        >
          Shop Beyond Limits
        </span>
      </span>
    </Link>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(false);
  const [more, setMore] = useState(false);
  const [locOpen, setLocOpen] = useState(false);
  const [mobile, setMobile] = useState(false);
  const [q, setQ] = useState("");
  const [focus, setFocus] = useState(false);
  const cartCount = useStore((s) => s.cart.reduce((a, c) => a + c.qty, 0));
  const wishCount = useStore((s) => s.wishlist.length);
  const location = useStore((s) => s.location);
  const user = useStore((s) => s.user);
  const logout = useStore((s) => s.logout);
  const setAuthModalOpen = useStore((s) => s.setAuthModalOpen);
  const [accountMenuOpen, setAccountMenuOpen] = useState(false);
  const navigate = useNavigate();
  const path = useRouterState({ select: (s) => s.location.pathname });
  const isHome = path === "/";

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 40);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    setMobile(false);
    setMega(false);
  }, [path]);

  const suggestions = useMemo(
    () =>
      q.trim()
        ? products
            .filter((p) => (p.name + p.brand + p.category).toLowerCase().includes(q.toLowerCase()))
            .slice(0, 5)
        : [],
    [q],
  );
  const submit = (term = q) => {
    setFocus(false);
    navigate({ to: "/shop", search: { q: term || undefined } });
  };

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-500",
          scrolled || !isHome
            ? "glass shadow-[0_10px_40px_-20px] shadow-navy/20"
            : "bg-transparent",
        )}
      >
        <div className="mx-auto max-w-[1440px] px-4 md:px-10">
          <div
            className={cn(
              "flex items-center gap-4 border-b border-border/50 transition-all duration-500",
              scrolled ? "py-2" : "py-4",
            )}
          >
            <button className="lg:hidden" onClick={() => setMobile(true)} aria-label="Menu">
              <Menu />
            </button>
            <Logo />
            <div className="relative hidden md:block">
              <button
                onClick={() => setLocOpen((o) => !o)}
                className="ml-6 flex items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-semibold shadow-sm transition hover:border-gold"
              >
                <MapPin className="h-4 w-4 text-gold-deep" /> {location}{" "}
                <ChevronDown className="h-4 w-4" />
              </button>
              <AnimatePresence>
                {locOpen && (
                  <motion.div
                    initial={{ opacity: 0, y: -8 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    className="absolute left-6 top-12 w-56 rounded-2xl border border-border bg-card p-2 shadow-luxe"
                  >
                    <p className="px-3 py-2 text-xs uppercase tracking-widest text-muted-foreground">
                      Deliver to
                    </p>
                    {cities.map((c) => (
                      <button
                        key={c}
                        onClick={() => {
                          useStore.getState().setLocation(c);
                          setLocOpen(false);
                        }}
                        className={cn(
                          "block w-full rounded-lg px-3 py-2 text-left text-sm hover:bg-muted",
                          c === location && "font-semibold text-gold-deep",
                        )}
                      >
                        {c}
                      </button>
                    ))}
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              className="relative mx-auto hidden max-w-xl flex-1 md:block"
            >
              <Search className="absolute left-4 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onFocus={() => setFocus(true)}
                onBlur={() => setTimeout(() => setFocus(false), 150)}
                placeholder="Search for products, brands and more..."
                className="w-full rounded-full border border-border bg-card py-3 pl-11 pr-14 text-sm shadow-sm outline-none transition focus:border-gold focus:ring-4 focus:ring-gold/15"
              />
              <button
                aria-label="Search"
                className="absolute right-1.5 top-1/2 grid h-9 w-9 -translate-y-1/2 place-items-center rounded-full bg-navy text-pearl transition hover:scale-105"
              >
                <Search className="h-4 w-4" />
              </button>
              <AnimatePresence>
                {focus && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute inset-x-0 top-14 rounded-2xl border border-border bg-card p-3 shadow-luxe"
                  >
                    {suggestions.length ? (
                      suggestions.map((p) => (
                        <button
                          type="button"
                          key={p.id}
                          onMouseDown={() => navigate({ to: "/product/$id", params: { id: p.id } })}
                          className="flex w-full items-center gap-3 rounded-xl p-2 text-left hover:bg-muted"
                        >
                          <img
                            src={p.image}
                            alt=""
                            className="h-10 w-10 rounded-lg bg-muted object-contain"
                          />
                          <span className="flex-1 text-sm">{p.name}</span>
                          <span className="text-sm font-semibold">{inr(p.price)}</span>
                        </button>
                      ))
                    ) : (
                      <div>
                        <p className="mb-2 flex items-center gap-1 px-2 text-xs uppercase tracking-widest text-muted-foreground">
                          <TrendingUp className="h-3 w-3" /> Trending searches
                        </p>
                        <div className="flex flex-wrap gap-2 px-2">
                          {[
                            "Smartwatch",
                            "Leather tote",
                            "Headphones",
                            "Sneaker",
                            "Lamp",
                            "Phone 17",
                          ].map((t) => (
                            <button
                              type="button"
                              key={t}
                              onMouseDown={() => submit(t)}
                              className="rounded-full bg-muted px-3 py-1.5 text-xs hover:bg-accent"
                            >
                              {t}
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>
            <div className="ml-auto flex items-center gap-2 md:gap-4">
              <Link
                to="/seller"
                className="hidden items-center gap-2 rounded-full border border-border bg-card/80 px-4 py-2 text-sm font-semibold shadow-sm transition hover:border-gold xl:flex"
              >
                <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-soft">
                  <Store className="h-3.5 w-3.5 text-gold-deep" />
                </span>
                Become a Seller
              </Link>
              {user ? (
                <div className="relative hidden sm:block">
                  <button
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    className="flex items-center gap-1.5 rounded-full border border-border/80 bg-card/60 py-1 pl-1.5 pr-2.5 text-xs font-semibold hover:border-gold"
                  >
                    <span className="grid h-6 w-6 place-items-center rounded-full bg-gold-gradient text-[11px] font-bold text-navy">
                      {user.fullName[0]?.toUpperCase() || "U"}
                    </span>
                    <span className="max-w-[80px] truncate">{user.fullName.split(" ")[0]}</span>
                    <ChevronDown className="h-3 w-3 text-muted-foreground" />
                  </button>

                  <AnimatePresence>
                    {accountMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 top-10 z-50 w-52 rounded-2xl border border-border bg-card p-2 shadow-luxe"
                      >
                        <div className="border-b border-border/60 px-3 py-2">
                          <p className="truncate text-xs font-bold text-foreground">{user.fullName}</p>
                          <p className="truncate text-[11px] text-muted-foreground">{user.email}</p>
                          <span className="mt-1 inline-block rounded-full bg-gold/15 px-2 py-0.5 text-[9px] font-semibold uppercase tracking-wider text-gold-deep">
                            {user.role} • {user.tier}
                          </span>
                        </div>
                        <div className="py-1 text-xs">
                          <Link
                            to="/account"
                            onClick={() => setAccountMenuOpen(false)}
                            className="block rounded-lg px-3 py-2 hover:bg-muted font-medium text-foreground"
                          >
                            My Profile & Orders
                          </Link>
                          {user.role === "admin" && (
                            <Link
                              to="/admin"
                              onClick={() => setAccountMenuOpen(false)}
                              className="block rounded-lg px-3 py-2 font-medium text-amber-600 hover:bg-muted dark:text-amber-400"
                            >
                              Admin Console
                            </Link>
                          )}
                          {(user.role === "vendor" || user.role === "admin") && (
                            <Link
                              to="/vendor-dashboard"
                              onClick={() => setAccountMenuOpen(false)}
                              className="block rounded-lg px-3 py-2 font-medium text-emerald-600 hover:bg-muted dark:text-emerald-400"
                            >
                              Seller Dashboard
                            </Link>
                          )}
                          <button
                            type="button"
                            onClick={() => {
                              logout();
                              setAccountMenuOpen(false);
                            }}
                            className="w-full text-left rounded-lg px-3 py-2 text-rose-500 hover:bg-rose-50 dark:hover:bg-rose-950/20 font-medium"
                          >
                            Sign Out
                          </button>
                        </div>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthModalOpen(true)}
                  aria-label="Sign In"
                  className="hidden items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold text-foreground transition hover:border-gold hover:text-gold-deep sm:flex"
                >
                  <User className="h-4 w-4" />
                  Sign In
                </button>
              )}
              <Link
                to="/account"
                search={{ tab: "wishlist" }}
                aria-label="Wishlist"
                className="relative p-1.5 transition hover:text-gold-deep"
              >
                <Heart className="h-6 w-6" />
                {wishCount > 0 && <Badge n={wishCount} />}
              </Link>
              <button
                onClick={() => useStore.getState().setCartOpen(true)}
                aria-label="Cart"
                className="relative p-1.5 transition hover:text-gold-deep"
              >
                <ShoppingCart className="h-6 w-6" />
                {cartCount > 0 && <Badge n={cartCount} />}
              </button>
            </div>
          </div>
          <nav
            className={cn(
              "hidden items-center gap-1 transition-all duration-500 lg:flex",
              scrolled ? "py-1.5" : "py-3",
            )}
            onMouseLeave={() => {
              setMega(false);
              setMore(false);
            }}
          >
            <button
              onMouseEnter={() => setMega(true)}
              onClick={() => setMega((m) => !m)}
              className="mr-5 flex items-center gap-3 rounded-full bg-navy px-5 py-2.5 text-sm font-semibold text-pearl shadow-lg"
            >
              <Grid2x2 className="h-4 w-4" /> All Categories{" "}
              <ChevronDown className={cn("h-4 w-4 transition", mega && "rotate-180")} />
            </button>
            {nav.map((n) => {
              const active = n.to ? path === n.to : false;
              const cls = cn(
                "relative rounded-full px-4 py-2 text-[15px] font-medium transition hover:text-gold-deep",
                active && "bg-card font-semibold shadow-sm",
              );
              const inner = (
                <>
                  {n.label}
                  {n.hot && (
                    <span className="absolute -right-1 -top-1 rounded-full bg-sale px-1.5 text-[9px] font-bold text-gold-foreground">
                      Hot
                    </span>
                  )}
                  {active && (
                    <motion.span
                      layoutId="navline"
                      className="absolute inset-x-4 -bottom-0.5 h-0.5 rounded bg-navy"
                    />
                  )}
                </>
              );
              return n.to ? (
                <Link key={n.label} to={n.to} className={cls}>
                  {inner}
                </Link>
              ) : (
                <Link key={n.label} to="/shop" search={{ cat: n.cat }} className={cls}>
                  {inner}
                </Link>
              );
            })}
            <div className="relative" onMouseEnter={() => setMore(true)}>
              <button className="flex items-center gap-1 px-4 py-2 text-[15px] font-medium">
                More <ChevronDown className="h-4 w-4" />
              </button>
              <AnimatePresence>
                {more && (
                  <motion.div
                    initial={{ opacity: 0, y: -6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute left-0 top-10 w-52 rounded-2xl border border-border bg-card p-2 shadow-luxe"
                  >
                    <Link
                      to="/vendors"
                      className="block rounded-lg px-3 py-2 text-sm hover:bg-muted"
                    >
                      All Sellers
                    </Link>
                    <Link
                      to="/vendor-dashboard"
                      className="block rounded-lg px-3 py-2 text-sm hover:bg-muted"
                    >
                      Seller Dashboard
                    </Link>
                    <Link to="/admin" className="block rounded-lg px-3 py-2 text-sm hover:bg-muted">
                      Admin Console
                    </Link>
                    <Link
                      to="/account"
                      className="block rounded-lg px-3 py-2 text-sm hover:bg-muted"
                    >
                      My Account
                    </Link>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
            <AnimatePresence>
              {mega && (
                <motion.div
                  onMouseEnter={() => setMega(true)}
                  initial={{ opacity: 0, y: -10, scale: 0.98 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -10 }}
                  transition={{ duration: 0.3 }}
                  className="absolute inset-x-10 top-full mt-1 grid grid-cols-[1fr_320px] gap-6 rounded-3xl border border-border bg-card p-6 shadow-luxe"
                >
                  <div className="grid grid-cols-4 gap-4">
                    {categories.map((c, i) => (
                      <motion.div
                        key={c.id}
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        transition={{ delay: i * 0.03 }}
                      >
                        <Link
                          to="/shop"
                          search={{ cat: c.id }}
                          className="group flex items-center gap-3 rounded-2xl p-2 hover:bg-muted"
                        >
                          <img
                            src={c.image}
                            alt=""
                            className="h-14 w-14 rounded-xl bg-pearl object-cover transition group-hover:scale-105"
                          />
                          <div>
                            <p className="font-semibold">{c.name}</p>
                            <p className="text-xs text-muted-foreground">
                              {c.subs.slice(0, 3).join(" · ")}
                            </p>
                          </div>
                        </Link>
                      </motion.div>
                    ))}
                    <div className="col-span-4 mt-2 flex items-center gap-3 border-t border-border pt-4 text-xs text-muted-foreground">
                      Featured brands:{" "}
                      {["Aurum", "Maison Elle", "Casa Luxe", "Glow Lab", "Stride"].map((b) => (
                        <span
                          key={b}
                          className="rounded-full border border-border px-3 py-1 font-semibold text-foreground"
                        >
                          {b}
                        </span>
                      ))}
                    </div>
                  </div>
                  <Link
                    to="/deals"
                    className="relative overflow-hidden rounded-2xl bg-navy-gradient p-6 text-pearl"
                  >
                    <img
                      src={categories[4]?.image}
                      alt=""
                      className="absolute inset-0 h-full w-full object-cover opacity-60"
                    />
                    <div className="relative">
                      <p className="text-xs uppercase tracking-widest text-gold-soft">
                        Festive edit
                      </p>
                      <p className="mt-2 font-display text-3xl">Up to 70% off</p>
                      <p className="mt-6 inline-block rounded-full bg-pearl px-4 py-2 text-xs font-semibold text-navy">
                        Explore deals →
                      </p>
                    </div>
                  </Link>
                </motion.div>
              )}
            </AnimatePresence>
          </nav>
        </div>
      </header>

      <AnimatePresence>
        {mobile && (
          <motion.div
            className="fixed inset-0 z-[70] bg-navy/50 lg:hidden"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setMobile(false)}
          >
            <motion.aside
              onClick={(e) => e.stopPropagation()}
              initial={{ x: "-100%" }}
              animate={{ x: 0 }}
              exit={{ x: "-100%" }}
              transition={{ type: "spring", damping: 28 }}
              className="h-full w-80 overflow-y-auto bg-background p-6"
            >
              <div className="flex items-center justify-between">
                <Logo />
                <button onClick={() => setMobile(false)} aria-label="Close">
                  <X />
                </button>
              </div>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  submit();
                }}
                className="mt-6"
              >
                <input
                  value={q}
                  onChange={(e) => setQ(e.target.value)}
                  placeholder="Search..."
                  className="w-full rounded-full border border-border bg-card px-4 py-3 text-sm"
                />
              </form>
              <div className="mt-6 grid grid-cols-2 gap-3">
                {categories.map((c) => (
                  <Link
                    key={c.id}
                    to="/shop"
                    search={{ cat: c.id }}
                    className="rounded-2xl bg-card p-3 text-center text-sm font-medium shadow-sm"
                  >
                    <img
                      src={c.image}
                      alt=""
                      className="mx-auto mb-2 h-14 w-14 rounded-xl object-cover"
                    />
                    {c.name}
                  </Link>
                ))}
              </div>
              <div className="mt-6 space-y-1 text-sm font-medium">
                <Link to="/deals" className="block rounded-lg px-3 py-2 hover:bg-muted">
                  Deals
                </Link>
                <Link to="/vendors" className="block rounded-lg px-3 py-2 hover:bg-muted">
                  Sellers
                </Link>
                <Link to="/seller" className="block rounded-lg px-3 py-2 hover:bg-muted">
                  Become a Seller
                </Link>
                <Link to="/vendor-dashboard" className="block rounded-lg px-3 py-2 hover:bg-muted">
                  Seller Dashboard
                </Link>
                <Link to="/admin" className="block rounded-lg px-3 py-2 hover:bg-muted">
                  Admin Console
                </Link>
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <nav className="fixed inset-x-3 bottom-3 z-50 flex justify-around rounded-full border border-border bg-card/95 py-2 shadow-luxe backdrop-blur md:hidden">
        <Link to="/" className="flex flex-col items-center text-[10px]">
          <Home className="h-5 w-5" />
          Home
        </Link>
        <Link to="/shop" className="flex flex-col items-center text-[10px]">
          <LayoutGrid className="h-5 w-5" />
          Shop
        </Link>
        <Link
          to="/account"
          search={{ tab: "wishlist" }}
          className="flex flex-col items-center text-[10px]"
        >
          <Heart className="h-5 w-5" />
          Wishlist
        </Link>
        <button
          onClick={() => useStore.getState().setCartOpen(true)}
          className="relative flex flex-col items-center text-[10px]"
        >
          <ShoppingCart className="h-5 w-5" />
          Bag{cartCount > 0 && <Badge n={cartCount} />}
        </button>
        {user ? (
          <Link to="/account" className="flex flex-col items-center text-[10px]">
            <User className="h-5 w-5 text-gold-deep" />
            Me
          </Link>
        ) : (
          <button
            onClick={() => setAuthModalOpen(true)}
            className="flex flex-col items-center text-[10px]"
          >
            <User className="h-5 w-5" />
            Sign In
          </button>
        )}
      </nav>
    </>
  );
}

function Badge({ n }: { n: number }) {
  return (
    <motion.span
      key={n}
      initial={{ scale: 0.3 }}
      animate={{ scale: 1 }}
      transition={{ type: "spring", stiffness: 500, damping: 14 }}
      className="absolute -right-1 -top-1 grid h-5 min-w-5 place-items-center rounded-full bg-gold-gradient px-1 text-[10px] font-bold text-gold-foreground"
    >
      {n}
    </motion.span>
  );
}
