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
  const [h, m, s] = useCountdown();
  const catalogProducts = useStore((st) => st.catalogProducts);
  const list = [...catalogProducts]
    .filter((p) => p.stock > 0)
    .sort((a, b) => discount(b) - discount(a));
  return (
    <div className="mx-auto max-w-[1440px] px-4 pt-36 md:px-10 md:pt-44">
      <section className="relative overflow-hidden rounded-[2.5rem] bg-navy-gradient p-10 text-pearl md:p-16">
        <motion.img
          initial={{ scale: 1.2, opacity: 0 }}
          animate={{ scale: 1, opacity: 0.5 }}
          transition={{ duration: 1.5 }}
          src={img.bannerLiving}
          alt=""
          className="absolute inset-0 h-full w-full object-cover"
        />
        <div className="relative">
          <p className="flex items-center gap-2 text-sm font-bold uppercase tracking-[0.3em] text-gold-soft">
            <Zap className="h-4 w-4 fill-gold" /> Flash Sale
          </p>
          <h1 className="mt-4 font-display text-6xl md:text-7xl">
            Up to <i className="text-gold-gradient">70% off</i>
          </h1>
          <div className="mt-8 flex gap-3">
            {[
              [h, "Hours"],
              [m, "Minutes"],
              [s, "Seconds"],
            ].map(([v, l]) => (
              <div key={l} className="glass rounded-2xl px-5 py-3 text-center text-navy">
                <p className="font-display text-4xl">{v}</p>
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
