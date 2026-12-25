import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { ChevronLeft, ChevronRight, Grid3x3, List, SlidersHorizontal, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { categories as seedCategories, inr, products as defaultProducts, vendors } from "@/lib/data";
import { resolveCategoryImg, resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { BannerSnowLedge } from "@/components/shop/BannerSnowLedge";
import { Stars } from "@/components/shop/bits";
import { Slider } from "@/components/ui/slider";
import { Skeleton } from "@/components/ui/skeleton";
import { cn } from "@/lib/utils";
import { fetchCategoryBannersFn, fetchProductsFn } from "@/lib/api";
import type { CategoryBannerRecord } from "@/lib/marketplace.server";

type Search = { q?: string | undefined; cat?: string | undefined; sort?: string | undefined };

export const Route = createFileRoute("/shop")({
  validateSearch: (s: Record<string, unknown>): Search => ({
    q: typeof s["q"] === "string" ? s["q"] : undefined,
    cat: typeof s["cat"] === "string" ? s["cat"] : undefined,
    sort: typeof s["sort"] === "string" ? s["sort"] : undefined,
  }),
  head: () => ({
    meta: [
      { title: "Shop All — Gujju ni Dukan" },
      {
        name: "description",
        content:
          "Browse premium products from verified sellers with filters for price, brand, rating and more.",
      },
      { property: "og:title", content: "Shop All — Gujju ni Dukan" },
      { property: "og:description", content: "Premium products from verified sellers." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async () => {
    return await fetchProductsFn();
  },
  component: Shop,
});

const PAGE = 16;

function Shop() {
  const loadedProducts = Route.useLoaderData();
  const storeProducts = useStore((s) => s.catalogProducts);
  const products =
    loadedProducts && loadedProducts.length
      ? loadedProducts
      : storeProducts.length
        ? storeProducts
        : defaultProducts;
  const maxCatalogPrice = Math.max(
    160000,
    ...products.map((p) => p.price),
  );
  const { q, cat, sort: sortParam } = Route.useSearch();
  const navigate = Route.useNavigate();
  const [price, setPrice] = useState<[number, number]>([0, maxCatalogPrice]);
  const [brands, setBrands] = useState<string[]>([]);
  const [vendorSel, setVendorSel] = useState<string[]>([]);
  const [minRating, setMinRating] = useState(0);
  const [inStock, setInStock] = useState(false);
  const [sort, setSort] = useState(sortParam ?? "featured");
  const [layout, setLayout] = useState<"grid" | "list">("grid");
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [filtersOpen, setFiltersOpen] = useState(false);
  const compare = useStore((s) => s.compare);
  const catalogCategories = useStore((s) => s.catalogCategories);
  const snowEnabled = useStore((s) => s.snowEnabled);
  const [showCompare, setShowCompare] = useState(false);
  const [subCat, setSubCat] = useState<string | null>(null);
  const [catBanners, setCatBanners] = useState<CategoryBannerRecord[]>([]);
  const [bannerIdx, setBannerIdx] = useState(0);
  const [bannerPaused, setBannerPaused] = useState(false);

  useEffect(() => {
    fetchCategoryBannersFn()
      .then((list) => setCatBanners(list.filter((b) => b.isActive)))
      .catch(() => { });
  }, []);

  const displayCategories = useMemo(() => {
    const raw =
      catalogCategories.length > 0
        ? catalogCategories
        : seedCategories.map((c, idx) => ({
          id: c.id,
          name: c.name,
          image: c.image,
          displayOrder: idx,
        }));
    return raw.map((c) => {
      const seed = seedCategories.find(
        (s) => s.id === c.id || s.name.toLowerCase() === c.name.toLowerCase(),
      );
      const count = products.filter(
        (p) =>
          p.category.toLowerCase() === c.id.toLowerCase() ||
          p.category.toLowerCase() === c.name.toLowerCase(),
      ).length;
      return {
        id: c.id,
        name: c.name,
        image: resolveCategoryImg(c.id, c.image),
        blurb: seed?.blurb ?? `Curated selection across ${c.name} — authentic picks crafted to last.`,
        subs: seed?.subs ?? [],
        count,
      };
    });
  }, [catalogCategories, products]);

  const category = displayCategories.find(
    (c) => cat && (c.id.toLowerCase() === cat.toLowerCase() || c.name.toLowerCase() === cat.toLowerCase()),
  );

  useEffect(() => {
    setSort(sortParam ?? "featured");
  }, [sortParam]);

  useEffect(() => {
    setSubCat(null);
  }, [cat]);

  useEffect(() => {
    setPage(1);
  }, [cat, subCat, q, brands, vendorSel, minRating, inStock, price, sort]);

  useEffect(() => {
    setLoading(true);
    const t = setTimeout(() => setLoading(false), 450);
    return () => clearTimeout(t);
  }, [cat, q]);

  const allBrands = [...new Set(products.map((p) => p.brand))];
  const list = useMemo(() => {
    let r = products.filter(
      (p) =>
        (!cat ||
          p.category.toLowerCase() === cat.toLowerCase() ||
          (category && p.category.toLowerCase() === category.name.toLowerCase())) &&
        (!subCat ||
          (
            p.name +
            " " +
            p.description +
            " " +
            (p.tag ?? "") +
            " " +
            Object.values(p.specs).join(" ")
          )
            .toLowerCase()
            .includes(subCat.toLowerCase())) &&
        (!q ||
          (p.name + " " + p.brand + " " + p.category).toLowerCase().includes(q.toLowerCase())) &&
        p.price >= price[0] &&
        p.price <= price[1] &&
        (!brands.length || brands.includes(p.brand)) &&
        (!vendorSel.length || vendorSel.includes(p.vendorId)) &&
        p.rating >= minRating &&
        (!inStock || p.stock > 0),
    );
    if (sort === "low") r = [...r].sort((a, b) => a.price - b.price);
    if (sort === "high") r = [...r].sort((a, b) => b.price - a.price);
    if (sort === "rating") r = [...r].sort((a, b) => b.rating - a.rating);
    if (sort === "popular") r = [...r].sort((a, b) => b.reviews - a.reviews);
    if (sort === "discount") r = [...r].sort((a, b) => a.price / a.mrp - b.price / b.mrp);
    return r;
  }, [cat, category, subCat, q, price, brands, vendorSel, minRating, inStock, sort, products]);

  const toggle = (arr: string[], set: (v: string[]) => void, v: string) =>
    set(arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v]);
  const reset = () => {
    setPrice([0, maxCatalogPrice]);
    setBrands([]);
    setVendorSel([]);
    setMinRating(0);
    setInStock(false);
    setSubCat(null);
  };

  const Filters = (
    <div className="space-y-8">
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Category</p>
        <div className="flex flex-wrap gap-2">
          <button
            onClick={() => navigate({ search: (s) => ({ ...s, cat: undefined }) })}
            className={cn(
              "inline-flex items-center gap-1.5 rounded-full border px-3 py-1.5 text-xs transition",
              !cat ? "border-navy bg-navy text-pearl" : "border-border hover:border-gold",
            )}
          >
            <span>All</span>
            <span className="opacity-65">({products.length})</span>
          </button>
          {displayCategories.map((c) => (
            <button
              key={c.id}
              onClick={() => navigate({ search: (s) => ({ ...s, cat: c.id }) })}
              className={cn(
                "inline-flex items-center gap-1.5 rounded-full border py-1 pl-1.5 pr-3 text-xs transition",
                cat === c.id ? "border-navy bg-navy text-pearl" : "border-border hover:border-gold",
              )}
            >
              <img
                src={c.image}
                alt=""
                className="h-5 w-5 rounded-full bg-pearl object-contain p-0.5"
              />
              <span>{c.name}</span>
              <span className="opacity-65">({c.count})</span>
            </button>
          ))}
        </div>
      </div>
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Price</p>
        <Slider
          min={0}
          max={160000}
          step={500}
          value={price}
          onValueChange={(v) => setPrice([v[0] ?? 0, v[1] ?? 160000])}
        />
        <div className="mt-2 flex justify-between text-xs text-muted-foreground">
          <span>{inr(price[0])}</span>
          <span>{inr(price[1])}</span>
        </div>
      </div>
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Brand</p>
        {allBrands.map((b) => (
          <label key={b} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
            <input
              type="checkbox"
              checked={brands.includes(b)}
              onChange={() => toggle(brands, setBrands, b)}
              className="accent-gold"
            />
            {b}
          </label>
        ))}
      </div>
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Seller</p>
        {vendors.map((v) => (
          <label key={v.id} className="flex cursor-pointer items-center gap-2 py-1 text-sm">
            <input
              type="checkbox"
              checked={vendorSel.includes(v.id)}
              onChange={() => toggle(vendorSel, setVendorSel, v.id)}
              className="accent-gold"
            />
            {v.name}
          </label>
        ))}
      </div>
      <div>
        <p className="mb-3 text-xs font-bold uppercase tracking-widest">Rating</p>
        {[4.5, 4, 0].map((r) => (
          <button
            key={r}
            onClick={() => setMinRating(r)}
            className={cn(
              "flex w-full items-center gap-2 rounded-lg px-2 py-1.5 text-sm",
              minRating === r && "bg-muted font-semibold",
            )}
          >
            {r ? (
              <>
                <Stars value={r} /> {r}+
              </>
            ) : (
              "Any rating"
            )}
          </button>
        ))}
      </div>
      <label className="flex items-center justify-between text-sm font-medium">
        In stock only{" "}
        <input
          type="checkbox"
          checked={inStock}
          onChange={(e) => setInStock(e.target.checked)}
          className="h-4 w-4 accent-gold"
        />
      </label>
      <button
        onClick={reset}
        className="w-full rounded-full border border-border py-2.5 text-sm font-semibold"
      >
        Reset filters
      </button>
    </div>
  );

  const activeCatKey = cat ?? "all";
  const matchingCatBanners = useMemo(
    () => catBanners.filter((b) => b.categoryId === activeCatKey),
    [catBanners, activeCatKey],
  );
  const totalBannerSlides = matchingCatBanners.length;

  useEffect(() => {
    setBannerIdx(0);
  }, [activeCatKey]);

  useEffect(() => {
    if (totalBannerSlides <= 1 || bannerPaused) return;
    const t = setInterval(() => {
      setBannerIdx((i) => (i + 1) % totalBannerSlides);
    }, 4500);
    return () => clearInterval(t);
  }, [totalBannerSlides, bannerPaused]);

  const activeCustomBanner =
    totalBannerSlides > 0 ? matchingCatBanners[bannerIdx % totalBannerSlides] ?? null : null;

  return (
    <div className="w-full px-4 pt-24 md:px-8 md:pt-28">
        <section
          className={cn(
            "relative rounded-3xl bg-navy-gradient px-5 pt-6 pb-5 text-pearl sm:rounded-[2.5rem] sm:px-8 md:px-14 md:pt-10 md:pb-6",
            activeCustomBanner && "lg:mb-28",
          )}
        >
          {category && (
            <div className="pointer-events-none absolute inset-0 overflow-hidden rounded-3xl sm:rounded-[2.5rem]">
              <motion.img
                key={category.id}
                initial={{ opacity: 0, scale: 1.1 }}
                animate={{ opacity: 0.45, scale: 1 }}
                src={resolveImg(category.image)}
                alt=""
                className="animate-ken-burns absolute inset-y-0 right-0 h-full w-1/2 object-cover [mask-image:linear-gradient(to_left,black,transparent)]"
              />
            </div>
          )}

          <div className="relative z-10 flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
            {/* Default Category Hero Content (Left) */}
            <div className="min-w-0 flex-1 pb-2 lg:pb-6">
              <nav className="flex items-center gap-1 text-xs text-pearl/60">
                <Link to="/">Home</Link>
                <ChevronRight className="h-3 w-3" />
                <Link to="/shop">Shop</Link>
                {category && (
                  <>
                    <ChevronRight className="h-3 w-3" />
                    <span className="text-gold-soft">{category.name}</span>
                  </>
                )}
              </nav>
              <motion.h1
                key={"h-" + (cat ?? "all")}
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                className="mt-3 font-display text-3xl sm:mt-4 sm:text-5xl md:text-6xl"
              >
                {q ? (
                  <>
                    Results for <i className="text-gold-gradient">“{q}”</i>
                  </>
                ) : (
                  (category?.name ?? (
                    <>
                      The <i className="text-gold-gradient">Collection</i>
                    </>
                  ))
                )}
              </motion.h1>
              <p className="mt-3 max-w-lg text-pearl/70">
                {category?.blurb ??
                  "Every product, every maker — handpicked across our global marketplace."}
              </p>
              {category && category.subs.length > 0 && (
                <div className="mt-5 flex flex-wrap gap-2">
                  <button
                    type="button"
                    onClick={() => setSubCat(null)}
                    className={cn(
                      "rounded-full border px-3.5 py-1 text-xs font-medium transition",
                      !subCat
                        ? "border-gold bg-gold text-navy"
                        : "border-pearl/25 bg-pearl/10 text-pearl hover:border-gold/60",
                    )}
                  >
                    All {category.name}
                  </button>
                  {category.subs.map((sub) => (
                    <button
                      type="button"
                      key={sub}
                      onClick={() => setSubCat((cur) => (cur === sub ? null : sub))}
                      className={cn(
                        "rounded-full border px-3.5 py-1 text-xs font-medium transition",
                        subCat === sub
                          ? "border-gold bg-gold text-navy"
                          : "border-pearl/25 bg-pearl/10 text-pearl hover:border-gold/60",
                      )}
                    >
                      {sub}
                    </button>
                  ))}
                </div>
              )}
            </div>

            {/* Layered Wide Rotational Category Spotlight Banner (Lower-Right) */}
            {activeCustomBanner && (
              <div
                onMouseEnter={() => setBannerPaused(true)}
                onMouseLeave={() => setBannerPaused(false)}
                className="relative mt-5 w-full shrink-0 rounded-2xl bg-[linear-gradient(135deg,rgba(231,190,150,0.75)_0%,rgba(255,244,228,0.92)_35%,rgba(200,142,90,0.55)_70%,rgba(231,190,150,0.8)_100%)] p-[1px] shadow-[0_22px_50px_-10px_rgba(10,18,36,0.55),0_0_18px_rgba(231,190,150,0.18)] sm:rounded-[2rem] lg:mt-0 lg:w-[65%] lg:translate-y-20"
              >
                <BannerSnowLedge enabled={snowEnabled} />
                <div className="relative overflow-hidden rounded-[calc(1rem-1px)] bg-navy-gradient ring-1 ring-inset ring-white/10 backdrop-blur-md sm:rounded-[calc(2rem-1px)]">
                  <div className="relative h-44 w-full overflow-hidden sm:h-56 lg:h-70">
                  <AnimatePresence mode="wait">
                    <motion.img
                      key={activeCustomBanner.id}
                      initial={{ opacity: 0, scale: 1.05 }}
                      animate={{ opacity: 1, scale: 1 }}
                      exit={{ opacity: 0 }}
                      transition={{ duration: 0.4 }}
                      src={resolveImg(activeCustomBanner.image)}
                      alt={activeCustomBanner.title || category?.name || "Featured Banner"}
                      className="h-full w-full object-cover"
                    />
                  </AnimatePresence>
                  <div className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/35 to-transparent" />

                  <div className="absolute inset-x-0 bottom-0 flex items-end justify-between gap-2 p-3.5">
                    <div className="min-w-0">
                      {activeCustomBanner.title && (
                        <p className="font-display text-lg leading-tight text-pearl line-clamp-1">
                          {activeCustomBanner.title}
                        </p>
                      )}
                      {activeCustomBanner.subtitle && (
                        <p className="mt-0.5 text-[11px] text-pearl/80 line-clamp-1">
                          {activeCustomBanner.subtitle}
                        </p>
                      )}
                    </div>
                    {activeCustomBanner.redirectUrl && (
                      <Link
                        to={activeCustomBanner.redirectUrl}
                        className="shrink-0 rounded-full bg-gold-gradient px-3.5 py-1.5 text-[11px] font-bold text-navy shadow-gold transition hover:opacity-95"
                      >
                        {activeCustomBanner.ctaText || "Explore"} →
                      </Link>
                    )}
                  </div>

                  {totalBannerSlides > 1 && (
                    <>
                      <button
                        type="button"
                        onClick={() =>
                          setBannerIdx((i) => (i - 1 + totalBannerSlides) % totalBannerSlides)
                        }
                        aria-label="Previous spotlight banner"
                        className="absolute left-2 top-2 grid h-7 w-7 place-items-center rounded-full border border-pearl/25 bg-navy/70 text-pearl backdrop-blur-sm transition hover:border-gold hover:bg-navy"
                      >
                        <ChevronLeft className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setBannerIdx((i) => (i + 1) % totalBannerSlides)}
                        aria-label="Next spotlight banner"
                        className="absolute right-2 top-2 grid h-7 w-7 place-items-center rounded-full border border-pearl/25 bg-navy/70 text-pearl backdrop-blur-sm transition hover:border-gold hover:bg-navy"
                      >
                        <ChevronRight className="h-3.5 w-3.5" />
                      </button>
                      <div className="absolute left-1/2 top-3 flex -translate-x-1/2 items-center gap-1">
                        {matchingCatBanners.map((cb, i) => (
                          <button
                            key={cb.id}
                            type="button"
                            onClick={() => setBannerIdx(i)}
                            aria-label={`Spotlight slide ${i + 1}`}
                            className={cn(
                              "h-1.5 rounded-full transition-all",
                              bannerIdx % totalBannerSlides === i
                                ? "w-4 bg-gold"
                                : "w-1.5 bg-pearl/45 hover:bg-pearl/80",
                            )}
                          />
                        ))}
                      </div>
                    </>
                  )}
                  </div>
                </div>
              </div>
            )}
          </div>
        </section>

        <div className="mt-10 grid gap-10 lg:grid-cols-[260px_1fr]">
          <aside className="hidden lg:block">{Filters}</aside>
          <div>
            <div className="mb-6 flex flex-wrap items-center justify-between gap-3">
              <p className="text-sm text-muted-foreground">
                <b className="text-foreground">{list.length}</b> products
              </p>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => setFiltersOpen(true)}
                  className="flex items-center gap-2 rounded-full border border-border px-4 py-2 text-sm lg:hidden"
                >
                  <SlidersHorizontal className="h-4 w-4" /> Filters
                </button>
                <select
                  value={sort}
                  onChange={(e) => setSort(e.target.value)}
                  className="rounded-full border border-border bg-card px-4 py-2 text-sm outline-none"
                  aria-label="Sort"
                >
                  <option value="featured">Featured</option>
                  <option value="popular">Most popular</option>
                  <option value="low">Price: low to high</option>
                  <option value="high">Price: high to low</option>
                  <option value="rating">Top rated</option>
                  <option value="discount">Biggest discount</option>
                </select>
                <div className="flex rounded-full border border-border p-1">
                  <button
                    onClick={() => setLayout("grid")}
                    aria-label="Grid view"
                    className={cn("rounded-full p-1.5", layout === "grid" && "bg-navy text-pearl")}
                  >
                    <Grid3x3 className="h-4 w-4" />
                  </button>
                  <button
                    onClick={() => setLayout("list")}
                    aria-label="List view"
                    className={cn("rounded-full p-1.5", layout === "list" && "bg-navy text-pearl")}
                  >
                    <List className="h-4 w-4" />
                  </button>
                </div>
              </div>
            </div>
            {loading ? (
              <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-4">
                {Array.from({ length: 8 }).map((_, i) => (
                  <div key={i} className="space-y-3">
                    <Skeleton className="aspect-square rounded-2xl" />
                    <Skeleton className="h-4 w-3/4" />
                    <Skeleton className="h-4 w-1/2" />
                  </div>
                ))}
              </div>
            ) : list.length === 0 ? (
              <div className="rounded-3xl border border-dashed border-border p-16 text-center">
                <p className="font-display text-2xl">No products match</p>
                <button
                  onClick={reset}
                  className="mt-4 rounded-full bg-navy px-6 py-2.5 text-sm text-pearl"
                >
                  Clear filters
                </button>
              </div>
            ) : (
              <div
                className={cn(
                  "grid gap-4",
                  layout === "grid" ? "grid-cols-2 md:grid-cols-3 xl:grid-cols-4" : "grid-cols-1",
                )}
              >
                {list
                  .slice(
                    (Math.min(page, Math.max(1, Math.ceil(list.length / PAGE))) - 1) * PAGE,
                    Math.min(page, Math.max(1, Math.ceil(list.length / PAGE))) * PAGE,
                  )
                  .map((p, i) => (
                    <ProductCard key={p.id} product={p} index={i} layout={layout} />
                  ))}
              </div>
            )}
            {!loading && list.length > PAGE && (() => {
              const totalPages = Math.ceil(list.length / PAGE);
              const safePage = Math.min(page, totalPages);
              const startIdx = (safePage - 1) * PAGE + 1;
              const endIdx = Math.min(list.length, safePage * PAGE);
              const goToPage = (next: number) => {
                setPage(next);
                window.scrollTo({ top: 320, behavior: "smooth" });
              };
              const pageNumbers: (number | "dots")[] = [];
              for (let p = 1; p <= totalPages; p++) {
                if (
                  p === 1 ||
                  p === totalPages ||
                  (p >= safePage - 1 && p <= safePage + 1)
                ) {
                  pageNumbers.push(p);
                } else if (pageNumbers[pageNumbers.length - 1] !== "dots") {
                  pageNumbers.push("dots");
                }
              }
              return (
                <div className="mt-10 flex flex-col items-center justify-between gap-4 border-t border-border/70 pt-6 sm:flex-row">
                  <p className="text-xs text-muted-foreground">
                    Showing <b className="text-foreground">{startIdx}–{endIdx}</b> of{" "}
                    <b className="text-foreground">{list.length}</b> products
                  </p>
                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      disabled={safePage <= 1}
                      onClick={() => goToPage(safePage - 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition hover:border-gold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      <ChevronLeft className="h-3.5 w-3.5" />
                      Prev
                    </button>
                    {pageNumbers.map((item, idx) =>
                      item === "dots" ? (
                        <span key={`dots-${idx}`} className="px-1.5 text-xs text-muted-foreground">
                          …
                        </span>
                      ) : (
                        <button
                          key={item}
                          type="button"
                          onClick={() => goToPage(item)}
                          className={cn(
                            "grid h-9 min-w-[36px] place-items-center rounded-full px-2.5 text-xs font-semibold transition",
                            item === safePage
                              ? "bg-navy text-pearl shadow-sm"
                              : "border border-border bg-card text-foreground hover:border-gold",
                          )}
                        >
                          {item}
                        </button>
                      ),
                    )}
                    <button
                      type="button"
                      disabled={safePage >= totalPages}
                      onClick={() => goToPage(safePage + 1)}
                      className="inline-flex h-9 items-center gap-1 rounded-full border border-border bg-card px-3.5 text-xs font-semibold text-foreground transition hover:border-gold disabled:cursor-not-allowed disabled:opacity-40"
                    >
                      Next
                      <ChevronRight className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })()}
          </div>
        </div>

        <AnimatePresence>
          {compare.length > 0 && (
            <motion.div
              initial={{ y: 100 }}
              animate={{ y: 0 }}
              exit={{ y: 100 }}
              className="fixed inset-x-4 bottom-20 z-40 mx-auto flex max-w-2xl items-center gap-3 rounded-full bg-navy p-2 pl-6 text-pearl shadow-luxe md:bottom-6"
            >
              <span className="text-sm">Compare ({compare.length}/3)</span>
              <div className="flex flex-1 gap-2">
                {compare.map((id) => (
                  <img
                    key={id}
                    src={resolveImg(products.find((x) => x.id === id)?.image)}
                    alt=""
                    className="h-10 w-10 rounded-full bg-pearl object-contain"
                  />
                ))}
              </div>
              <button
                onClick={() => useStore.setState({ compare: [] })}
                className="text-xs text-pearl/60"
              >
                Clear
              </button>
              <button
                onClick={() => setShowCompare(true)}
                className="rounded-full bg-gold-gradient px-5 py-2.5 text-sm font-semibold text-navy"
              >
                Compare now
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {showCompare && (
            <motion.div
              className="fixed inset-0 z-[80] grid place-items-center bg-navy/50 p-4 backdrop-blur"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowCompare(false)}
            >
              <motion.div
                initial={{ y: 30, scale: 0.95 }}
                animate={{ y: 0, scale: 1 }}
                onClick={(e) => e.stopPropagation()}
                className="relative w-full max-w-4xl overflow-x-auto rounded-3xl bg-card p-8 shadow-luxe"
              >
                <button
                  onClick={() => setShowCompare(false)}
                  aria-label="Close"
                  className="absolute right-4 top-4"
                >
                  <X />
                </button>
                <h3 className="mb-6 font-display text-3xl">Compare</h3>
                <div
                  className="grid gap-6"
                  style={{ gridTemplateColumns: `repeat(${compare.length}, minmax(180px, 1fr))` }}
                >
                  {compare.map((id) => {
                    const p = products.find((x) => x.id === id);
                    if (!p) return null;
                    return (
                      <div key={id} className="space-y-2 text-sm">
                        <img
                          src={resolveImg(p.image)}
                          alt=""
                          className="h-36 w-full rounded-2xl bg-muted object-contain"
                        />
                        <p className="font-semibold">{p.name}</p>
                        <p className="text-lg font-bold">{inr(p.price)}</p>
                        <Stars value={p.rating} />
                        <p className="text-muted-foreground">
                          {p.brand} · {p.stock > 0 ? "In stock" : "Sold out"}
                        </p>
                        {Object.entries(p.specs).map(([k, v]) => (
                          <p key={k}>
                            <span className="text-muted-foreground">{k}:</span> {v}
                          </p>
                        ))}
                      </div>
                    );
                  })}
                </div>
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>

        <AnimatePresence>
          {filtersOpen && (
            <motion.div
              className="fixed inset-0 z-[80] bg-navy/50 lg:hidden"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setFiltersOpen(false)}
            >
              <motion.div
                initial={{ y: "100%" }}
                animate={{ y: 0 }}
                exit={{ y: "100%" }}
                transition={{ type: "spring", damping: 30 }}
                onClick={(e) => e.stopPropagation()}
                className="absolute inset-x-0 bottom-0 max-h-[85vh] overflow-y-auto rounded-t-3xl bg-background p-6"
              >
                <div className="mb-6 flex justify-between">
                  <p className="font-display text-2xl">Filters</p>
                  <button onClick={() => setFiltersOpen(false)} aria-label="Close">
                    <X />
                  </button>
                </div>
                {Filters}
              </motion.div>
            </motion.div>
          )}
        </AnimatePresence>
    </div>
  );
}
