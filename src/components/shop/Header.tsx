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
  Moon,
  Sun,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { inr } from "@/lib/data";
import { resolveCategoryImg, resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";
import { MercuryNavbar, type MercuryNavItem } from "./MercuryNavbar";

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
    <Link to="/" className="flex items-center gap-2 shrink-0">
      <div
        className={cn(
          "flex items-center",
          light && "rounded-2xl bg-pearl/95 px-3 py-1.5 shadow-sm",
          !light && "dark:rounded-2xl dark:bg-pearl/95 dark:px-2.5 dark:py-1",
        )}
      >
        <img
          src="/logo.png"
          alt="Gujju ni Dukan"
          className="h-10 w-auto max-w-[180px] object-contain sm:h-11 sm:max-w-[200px]"
        />
      </div>
    </Link>
  );
}

export function Header() {
  const [scrolled, setScrolled] = useState(false);
  const [mega, setMega] = useState(false);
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
  const searchCat = useRouterState({
    select: (s) => {
      const search = s.location.search as Record<string, unknown> | undefined;
      if (typeof search?.["cat"] === "string") return search["cat"];
      return new URLSearchParams(s.location.searchStr).get("cat") ?? undefined;
    },
  });
  const isHome = path === "/";

  const mercuryItems: MercuryNavItem[] = useMemo(
    () =>
      nav.map((n) => ({
        key: n.label,
        label: n.label,
        to: n.to ?? "/shop",
        ...(n.cat ? { search: { cat: n.cat } } : {}),
        active: n.to ? path === n.to : path === "/shop" && searchCat === n.cat,
        ...(n.hot ? { badge: "Hot" } : {}),
      })),
    [path, searchCat],
  );

  useEffect(() => {
    const on = () => setScrolled(window.scrollY > 10);
    on();
    window.addEventListener("scroll", on, { passive: true });
    return () => window.removeEventListener("scroll", on);
  }, []);
  useEffect(() => {
    setMobile(false);
    setMega(false);
  }, [path]);

  const catalogProducts = useStore((s) => s.catalogProducts);
  const catalogCategories = useStore((s) => s.catalogCategories);
  const theme = useStore((s) => s.theme);
  const toggleTheme = useStore((s) => s.toggleTheme);
  const matchedCategories = useMemo(() => {
    const term = q.trim().toLowerCase();
    return term
      ? catalogCategories.filter((c) => c.name.toLowerCase().includes(term))
      : catalogCategories;
  }, [q, catalogCategories]);
  const suggestions = useMemo(
    () =>
      q.trim()
        ? catalogProducts
          .filter((p) => (p.name + p.brand + p.category).toLowerCase().includes(q.toLowerCase()))
          .slice(0, 5)
        : [],
    [q, catalogProducts],
  );
  const submit = (term = q) => {
    setFocus(false);
    navigate({ to: "/shop", search: { q: term || undefined } });
  };

  return (
    <>
      <header
        className={cn(
          "fixed inset-x-0 top-0 z-50 transition-all duration-300",
          scrolled
            ? "border-b border-[#c88e5a]/25 bg-[#fbf7f0]/95 shadow-[0_6px_24px_-10px_rgba(82,42,19,0.14)] backdrop-blur-xl dark:border-border dark:bg-card/95"
            : "border-b border-[#c88e5a]/15 bg-[#fbf7f0]/88 backdrop-blur-md dark:border-border/80 dark:bg-background/90",
        )}
      >
        <div className="w-full px-4 md:px-6 xl:px-8">
          <div
            className={cn(
              "relative z-30 flex items-center gap-2.5 transition-all duration-300 lg:gap-4",
              scrolled ? "py-2" : "py-3",
            )}
          >
            <button
              type="button"
              className="grid h-10 w-10 place-items-center rounded-full text-[#522a13] transition hover:bg-[#f3e6d3]/60 dark:text-foreground dark:hover:bg-muted xl:hidden"
              onClick={() => setMobile(true)}
              aria-label="Menu"
            >
              <Menu className="h-5 w-5" />
            </button>
            <Logo />
            <div className="flex-1 xl:hidden" />

            <MercuryNavbar items={mercuryItems} />

            <form
              onSubmit={(e) => {
                e.preventDefault();
                submit();
              }}
              className="relative hidden w-48 md:block xl:w-52 2xl:w-64"
            >
              <Search className="pointer-events-none absolute left-3.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-[#8b5428]/70" />
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                onFocus={() => setFocus(true)}
                onBlur={() => setTimeout(() => setFocus(false), 180)}
                placeholder="Search products..."
                className="h-10 w-full rounded-full border border-[#c88e5a]/25 bg-[#fffcf7]/92 pl-9 pr-11 text-xs text-[#3d2210] placeholder:text-[#7c5c43]/70 shadow-[0_2px_10px_-4px_rgba(82,42,19,0.08)] outline-none transition focus:border-[#c88e5a] focus:ring-2 focus:ring-[#c88e5a]/20"
              />
              <button
                aria-label="Search"
                className="absolute right-1 top-1/2 grid h-8 w-8 -translate-y-1/2 place-items-center rounded-full bg-navy text-pearl shadow-xs transition hover:scale-105 hover:bg-[#232d4f]"
              >
                <Search className="h-3.5 w-3.5" />
              </button>
              <AnimatePresence>
                {focus && (
                  <motion.div
                    initial={{ opacity: 0, y: 6 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0 }}
                    className="absolute right-0 top-11 z-50 max-h-[70vh] w-80 overflow-y-auto rounded-2xl border border-border bg-card p-3 shadow-luxe"
                  >
                    {matchedCategories.length > 0 && (
                      <div className="mb-2">
                        <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                          Categories
                        </p>
                        <div className="grid grid-cols-2 gap-1">
                          {matchedCategories.map((c) => (
                            <button
                              type="button"
                              key={c.id}
                              onMouseDown={() => {
                                setFocus(false);
                                navigate({ to: "/shop", search: { cat: c.id } });
                              }}
                              className="flex items-center gap-2 rounded-xl p-1.5 text-left text-xs hover:bg-muted"
                            >
                              <img
                                src={resolveCategoryImg(c.id, c.image)}
                                alt=""
                                className="h-7 w-7 rounded-lg bg-[#faf6ef] object-contain p-0.5 mix-blend-multiply dark:bg-[#f4efe6]"
                              />
                              <span className="truncate font-medium">{c.name}</span>
                            </button>
                          ))}
                        </div>
                      </div>
                    )}

                    {suggestions.length > 0 && (
                      <div className="border-t border-border/60 pt-2">
                        <p className="mb-1.5 px-2 text-[10px] font-semibold uppercase tracking-widest text-muted-foreground">
                          Products
                        </p>
                        {suggestions.map((p) => (
                          <button
                            type="button"
                            key={p.id}
                            onMouseDown={() => {
                              setFocus(false);
                              navigate({ to: "/product/$id", params: { id: p.id } });
                            }}
                            className="flex w-full items-center gap-2.5 rounded-xl p-1.5 text-left hover:bg-muted"
                          >
                            <img
                              src={resolveImg(p.image)}
                              alt=""
                              className="h-9 w-9 rounded-lg bg-muted object-contain"
                            />
                            <span className="flex-1 truncate text-xs font-medium">{p.name}</span>
                            <span className="text-xs font-bold">{inr(p.price)}</span>
                          </button>
                        ))}
                      </div>
                    )}

                    {q.trim() && matchedCategories.length === 0 && suggestions.length === 0 && (
                      <p className="py-3 text-center text-xs text-muted-foreground">
                        No matching categories or products
                      </p>
                    )}
                  </motion.div>
                )}
              </AnimatePresence>
            </form>

            <div className="flex items-center gap-1.5 md:gap-2">
              <div className="relative hidden md:block">
                <button
                  onClick={() => setLocOpen((o) => !o)}
                  className="flex h-10 items-center gap-1.5 rounded-full border border-[#c88e5a]/25 bg-[#fffcf7]/92 px-3.5 text-xs font-semibold text-[#522a13] shadow-[0_2px_10px_-4px_rgba(82,42,19,0.08)] transition hover:border-[#c88e5a] hover:bg-[#faf2e6]/70 dark:border-border dark:bg-card dark:text-foreground dark:hover:bg-muted"
                >
                  <MapPin className="h-3.5 w-3.5 text-[#b5733b]" />
                  <span>{location}</span>
                  <ChevronDown className="h-3.5 w-3.5 opacity-65" />
                </button>
                <AnimatePresence>
                  {locOpen && (
                    <motion.div
                      initial={{ opacity: 0, y: -8 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -8 }}
                      className="absolute right-0 top-11 z-50 w-52 rounded-2xl border border-border bg-card p-2 shadow-luxe"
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

              <button
                type="button"
                onClick={toggleTheme}
                aria-label={theme === "dark" ? "Switch to light theme" : "Switch to dark theme"}
                title={theme === "dark" ? "Light mode" : "Dark mode"}
                className="grid h-10 w-10 place-items-center rounded-full border border-[#c88e5a]/20 bg-[#fffcf7]/80 text-[#522a13] transition hover:border-[#c88e5a] hover:bg-[#faf2e6] hover:text-[#8b5428] dark:border-border dark:bg-card dark:text-gold-soft dark:hover:bg-muted"
              >
                {theme === "dark" ? (
                  <Sun className="h-[18px] w-[18px]" />
                ) : (
                  <Moon className="h-[18px] w-[18px]" />
                )}
              </button>

              <Link
                to="/account"
                search={{ tab: "wishlist" }}
                aria-label="Wishlist"
                className="relative grid h-10 w-10 place-items-center rounded-full border border-transparent text-[#522a13] transition hover:border-[#c88e5a]/25 hover:bg-[#faf2e6]/75 hover:text-[#8b5428] dark:text-foreground dark:hover:bg-muted"
              >
                <Heart className="h-[18px] w-[18px]" />
                {wishCount > 0 && <Badge n={wishCount} />}
              </Link>
              <button
                data-cart-target="desktop"
                onClick={() => useStore.getState().setCartOpen(true)}
                aria-label="Cart"
                className="relative grid h-10 w-10 place-items-center rounded-full border border-transparent text-[#522a13] transition hover:border-[#c88e5a]/25 hover:bg-[#faf2e6]/75 hover:text-[#8b5428] dark:text-foreground dark:hover:bg-muted"
              >
                <ShoppingCart className="h-[18px] w-[18px]" />
                {cartCount > 0 && <Badge n={cartCount} />}
              </button>

              {user ? (
                <div className="relative hidden sm:block">
                  <button
                    type="button"
                    onClick={() => setAccountMenuOpen((prev) => !prev)}
                    aria-label="Account menu"
                    title={user.fullName}
                    className="ml-0.5 grid h-10 w-10 place-items-center rounded-full bg-gold-gradient text-sm font-bold text-navy shadow-sm ring-2 ring-[#c88e5a]/35 transition hover:scale-105"
                  >
                    {user.fullName[0]?.toUpperCase() || "U"}
                  </button>

                  <AnimatePresence>
                    {accountMenuOpen && (
                      <motion.div
                        initial={{ opacity: 0, y: 8, scale: 0.95 }}
                        animate={{ opacity: 1, y: 0, scale: 1 }}
                        exit={{ opacity: 0, y: 4, scale: 0.95 }}
                        transition={{ duration: 0.15 }}
                        className="absolute right-0 top-12 z-50 w-52 rounded-2xl border border-border bg-card p-2 shadow-luxe"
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
                  title="Sign In"
                  className="ml-0.5 grid h-10 w-10 place-items-center rounded-full border border-[#c88e5a]/30 bg-[#fffcf7]/92 text-[#522a13] shadow-xs transition hover:border-[#c88e5a] hover:bg-[#faf2e6]"
                >
                  <User className="h-[18px] w-[18px]" />
                </button>
              )}
            </div>
          </div>
        </div>
      </header>

      <AnimatePresence>
        {mobile && (
          <motion.div
            className="fixed inset-0 z-[70] bg-navy/50 xl:hidden"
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
                <div className="flex-1 xl:hidden" />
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
                {catalogCategories.map((c) => (
                  <Link
                    key={c.id}
                    to="/shop"
                    search={{ cat: c.id }}
                    className="rounded-2xl bg-card p-3 text-center text-sm font-medium shadow-sm"
                  >
                    <img
                      src={resolveCategoryImg(c.id, c.image)}
                      alt={c.name}
                      className="mx-auto mb-2 h-14 w-14 rounded-xl bg-[#faf6ef] object-contain p-1 mix-blend-multiply dark:bg-[#f4efe6]"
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
                {(user?.role === "vendor" || user?.role === "admin") && (
                  <Link to="/vendor-dashboard" className="block rounded-lg px-3 py-2 hover:bg-muted">
                    Seller Dashboard
                  </Link>
                )}
                {user?.role === "admin" && (
                  <Link to="/admin" className="block rounded-lg px-3 py-2 hover:bg-muted">
                    Admin Console
                  </Link>
                )}
              </div>
            </motion.aside>
          </motion.div>
        )}
      </AnimatePresence>

      <nav className="fixed inset-x-3 bottom-3 z-50 flex justify-around rounded-full border border-[#c88e5a]/25 bg-[#fffcf7]/95 py-2 shadow-luxe backdrop-blur-md md:hidden">
        <Link
          to="/"
          className={cn(
            "flex flex-col items-center text-[10px] transition-colors",
            path === "/" ? "font-semibold text-[#8b5428]" : "text-[#522a13]/75",
          )}
        >
          <Home className="h-5 w-5" />
          Home
        </Link>
        <Link
          to="/shop"
          className={cn(
            "flex flex-col items-center text-[10px] transition-colors",
            path === "/shop" ? "font-semibold text-[#8b5428]" : "text-[#522a13]/75",
          )}
        >
          <LayoutGrid className="h-5 w-5" />
          Shop
        </Link>
        <Link
          to="/account"
          search={{ tab: "wishlist" }}
          className="flex flex-col items-center text-[10px] text-[#522a13]/75 transition-colors"
        >
          <Heart className="h-5 w-5" />
          Wishlist
        </Link>
        <button
          data-cart-target="mobile"
          onClick={() => useStore.getState().setCartOpen(true)}
          className="relative flex flex-col items-center text-[10px] text-[#522a13]/75 transition-colors"
        >
          <ShoppingCart className="h-5 w-5" />
          Bag{cartCount > 0 && <Badge n={cartCount} />}
        </button>
        {user ? (
          <Link
            to="/account"
            className={cn(
              "flex flex-col items-center text-[10px] transition-colors",
              path === "/account" ? "font-semibold text-[#8b5428]" : "text-[#522a13]/75",
            )}
          >
            <User className="h-5 w-5 text-gold-deep" />
            Me
          </Link>
        ) : (
          <button
            onClick={() => setAuthModalOpen(true)}
            className="flex flex-col items-center text-[10px] text-[#522a13]/75"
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
      className="absolute -right-0.5 -top-0.5 grid h-[18px] min-w-[18px] place-items-center rounded-full bg-gold-gradient px-1 text-[10px] font-bold text-gold-foreground ring-2 ring-[#fbf7f0]"
    >
      {n}
    </motion.span>
  );
}
