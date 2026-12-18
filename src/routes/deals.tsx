import { createFileRoute } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Zap } from "lucide-react";
import { discount } from "@/lib/data";
import { img } from "@/lib/images";
import { ProductCard } from "@/components/shop/ProductCard";
import { useCountdown } from "@/lib/use-countdown";
import { useStore } from "@/lib/store";

export const Route = createFileRoute("/deals")({
  head: () => ({
    meta: [
      { title: "Flash Deals up to 70% off — Gujju ni Dukan" },
      {
        name: "description",
        content:
          "Today's exclusive flash deals on premium electronics, fashion and home from verified sellers.",
      },
      { property: "og:title", content: "Flash Deals — Gujju ni Dukan" },
      { property: "og:description", content: "Up to 70% off, ending tonight." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Deals,
});

function Deals() {
  const flashSale = useStore((s) => s.flashSale);
  const { days, hours, minutes, seconds, hasDays } = useCountdown(flashSale.endsAt);
  const catalogProducts = useStore((st) => st.catalogProducts);
  const inStock = catalogProducts.filter((p) => p.stock > 0);
  const pinnedSet = new Set(flashSale.productIds);
  const pinned = flashSale.productIds
    .map((id) => inStock.find((p) => p.id === id))
    .filter((p): p is NonNullable<typeof p> => Boolean(p));
  const rest = [...inStock]
    .filter((p) => !pinnedSet.has(p.id))
    .sort((a, b) => discount(b) - discount(a));
  const list = [...pinned, ...rest];
  const timerUnits = hasDays
    ? [
        [days, "Days"],
        [hours, "Hours"],
        [minutes, "Minutes"],
        [seconds, "Seconds"],
      ]
    : [
        [hours, "Hours"],
        [minutes, "Minutes"],
        [seconds, "Seconds"],
      ];

  return (
    <div className="w-full px-4 pt-24 md:px-8 md:pt-28">
      <section className="relative overflow-hidden rounded-[2.5rem] bg-navy-gradient p-10 text-pearl md:p-16">
        <motion.img
          initial={{ scale: 1.2, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.5 }}
          transition={{ duration: 1.5 }}
          src={img.bannerLiving}
          alt=""
          className="animate-ken-burns absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.3em] text-gold-soft">
            <Zap className="h-4 w-4 fill-gold" /> {flashSale.badgeText || "Flash Sale"}
          </p>
          <h1 className="mt-4 font-display text-5xl md:text-7xl">
            {flashSale.title} <i className="text-gold-gradient">{flashSale.highlight}</i>
          </h1>
          {flashSale.subtitle && (
            <p className="mt-2 text-sm text-pearl/75 md:text-base">{flashSale.subtitle}</p>
          )}
          <div className="mt-6 flex flex-wrap gap-3">
            {timerUnits.map(([v, l]) => (
              <div key={l} className="glass rounded-2xl px-5 py-3 text-center text-navy">
                <p className="font-display text-3xl md:text-4xl">{v}</p>
                <p className="text-[10px] uppercase tracking-widest">{l}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
      <div className="mt-12 grid grid-cols-2 gap-4 md:grid-cols-3 xl:grid-cols-5">
        {list.map((p, i) => (
          <ProductCard key={p.id} product={p} index={i} />
        ))}
      </div>
    </div>
  );
}
