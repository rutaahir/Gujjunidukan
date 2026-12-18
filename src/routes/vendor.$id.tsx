import { createFileRoute, notFound } from "@tanstack/react-router";
import { motion, useScroll, useTransform } from "framer-motion";
import { BadgeCheck, Crown, MapPin, Star, Users } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { getVendor, products as seedProducts } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { fetchProductsFn, fetchVendorsFn } from "@/lib/api";
import { ProductCard } from "@/components/shop/ProductCard";

export const Route = createFileRoute("/vendor/$id")({
  loader: async ({ params }) => {
    try {
      const [dbVendors, dbProducts] = await Promise.all([fetchVendorsFn(), fetchProductsFn()]);
      const v = dbVendors.find((x) => x.id === params.id) ?? getVendor(params.id);
      if (!v) throw notFound();
      const list = (dbProducts.length ? dbProducts : seedProducts).filter((p) => p.vendorId === v.id);
      return { vendor: v, products: list, name: v.name, tagline: v.tagline };
    } catch {
      const v = getVendor(params.id);
      if (!v) throw notFound();
      return {
        vendor: v,
        products: seedProducts.filter((p) => p.vendorId === v.id),
        name: v.name,
        tagline: v.tagline,
      };
    }
  },
  head: ({ loaderData }) => ({
    meta: loaderData
      ? [
          { title: `${loaderData.name} Store — Gujju ni Dukan` },
          {
            name: "description",
            content: `${loaderData.tagline}. Shop ${loaderData.name} on Gujju ni Dukan.`,
          },
          { property: "og:title", content: `${loaderData.name} — Gujju ni Dukan` },
          { property: "og:description", content: loaderData.tagline },
          { property: "og:type", content: "website" },
          { name: "twitter:card", content: "summary_large_image" },
        ]
      : [{ title: "Store not found — Gujju ni Dukan" }, { name: "robots", content: "noindex" }],
  }),
  component: VendorStore,
});

function VendorStore() {
  const { vendor: v, products: list } = Route.useLoaderData();
  const [following, setFollowing] = useState(false);
  const { scrollY } = useScroll();
  const y = useTransform(scrollY, [0, 600], [0, 200]);
  return (
    <div>
      <section className="relative h-[520px] overflow-hidden">
        <motion.img
          style={{ y }}
          src={resolveImg(v.cover)}
          alt=""
          className="absolute inset-0 h-full w-full scale-110 object-cover"
        />
        <div className="absolute inset-0 bg-gradient-to-t from-navy via-navy/50 to-transparent" />
        <div className="relative flex h-full w-full items-end px-4 pb-12 text-pearl md:px-8">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            className="flex flex-wrap items-end gap-6"
          >
            <div className="grid h-28 w-28 place-items-center rounded-3xl bg-gold-gradient font-display text-5xl text-navy shadow-gold">
              {v.name[0]}
            </div>
            <div>
              {v.owner && (
                <p className="mb-2 flex items-center gap-1 text-xs font-bold uppercase tracking-widest text-gold-soft">
                  <Crown className="h-3 w-3" /> Official Gujju ni Dukan Store
                </p>
              )}
              <h1 className="flex items-center gap-3 font-display text-5xl md:text-6xl">
                {v.name} {v.verified && <BadgeCheck className="h-8 w-8 text-gold" />}
              </h1>
              <p className="mt-2 text-pearl/80">{v.tagline}</p>
              <div className="mt-3 flex flex-wrap gap-5 text-sm text-pearl/70">
                <span className="flex items-center gap-1">
                  <Star className="h-4 w-4 fill-gold text-gold" />
                  {v.rating}
                </span>
                <span className="flex items-center gap-1">
                  <Users className="h-4 w-4" />
                  {(v.followers + (following ? 1 : 0)).toLocaleString()}
                </span>
                <span className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  {v.city}
                </span>
                <span>Since {v.since}</span>
              </div>
            </div>
            <button
              onClick={() => {
                setFollowing((f) => !f);
                toast(following ? "Unfollowed" : `Following ${v.name}`);
              }}
              className="rounded-full bg-pearl px-7 py-3 font-semibold text-navy"
            >
              {following ? "Following ✓" : "Follow store"}
            </button>
          </motion.div>
        </div>
      </section>
      <div className="w-full px-4 md:px-8">
        <div className="grid gap-10 py-14 md:grid-cols-[1fr_2fr]">
          <h2 className="font-display text-3xl">
            Our <i className="text-gold-gradient">Story</i>
          </h2>
          <p className="text-lg leading-relaxed text-muted-foreground">{v.story}</p>
        </div>
        <h2 className="mb-6 font-display text-3xl">
          Shop the store <span className="text-muted-foreground">({list.length})</span>
        </h2>
        {list.length ? (
          <div className="grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
            {list.map((p, i) => (
              <ProductCard key={p.id} product={p} index={i} />
            ))}
          </div>
        ) : (
          <p className="text-muted-foreground">New collection launching soon.</p>
        )}
      </div>
    </div>
  );
}
