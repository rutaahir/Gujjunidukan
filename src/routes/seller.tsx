import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Check, Globe, Percent, Wallet } from "lucide-react";
import { useState } from "react";
import { img } from "@/lib/images";
import { useStore } from "@/lib/store";
import { Reveal } from "@/components/shop/bits";
import { submitSellerAppFn } from "@/lib/api";

export const Route = createFileRoute("/seller")({
  head: () => ({
    meta: [
      { title: "Become a Seller — Gujju ni Dukan" },
      {
        name: "description",
        content: "Open your premium store on Gujju ni Dukan and reach millions of customers worldwide.",
      },
      { property: "og:title", content: "Become a Seller — Gujju ni Dukan" },
      { property: "og:description", content: "Sell on Gujju ni Dukan's global marketplace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Seller,
});

function Seller() {
  const rate = useStore((s) => s.commission.defaultRate);
  const [form, setForm] = useState({ store: "", owner: "", email: "", category: "Fashion" });
  const [sent, setSent] = useState(false);
  return (
    <div>
      <section className="relative overflow-hidden bg-navy-gradient pb-20 pt-44 text-pearl">
        <img
          src={img.bannerFashion}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-25"
        />
        <div className="relative mx-auto grid max-w-[1440px] gap-12 px-4 md:px-10 lg:grid-cols-2">
          <Reveal>
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-soft">
              Partner with Gujju ni Dukan
            </p>
            <h1 className="mt-4 font-display text-6xl leading-tight">
              Your brand,
              <br />
              <i className="text-gold-gradient">beyond limits</i>
            </h1>
            <p className="mt-6 max-w-md text-pearl/70">
              Join 1,200+ verified sellers. Simple onboarding, transparent {rate}% commission and
              weekly payouts.
            </p>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-4">
              {[
                [Globe, "40 countries"],
                [Percent, `${rate}% commission`],
                [Wallet, "Weekly payouts"],
              ].map(([I, t]) => {
                const Icon = I as typeof Globe;
                return (
                  <div
                    key={t as string}
                    className="rounded-2xl border border-pearl/10 bg-pearl/5 p-4 text-center text-sm"
                  >
                    <Icon className="mx-auto mb-2 h-5 w-5 text-gold" />
                    {t as string}
                  </div>
                );
              })}
            </div>
          </Reveal>
          <motion.form
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={(e) => {
              e.preventDefault();
              if (form.store && form.email) {
                setSent(true);
                void submitSellerAppFn({
                  data: {
                    storeName: form.store,
                    ownerName: form.owner,
                    email: form.email,
                    category: form.category,
                  },
                }).catch((err) =>
                  console.warn("[MySQL] Seller application sync skipped:", err),
                );
              }
            }}
            className="rounded-[2rem] bg-card p-8 text-foreground shadow-luxe"
          >
            {sent ? (
              <div className="py-10 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold-gradient">
                  <Check className="h-8 w-8 text-navy" />
                </div>
                <h2 className="mt-4 font-display text-3xl">Application received</h2>
                <p className="mt-2 text-muted-foreground">
                  {form.store} is now pending approval by our team.
                </p>
                <Link
                  to="/vendor-dashboard"
                  className="mt-6 inline-block rounded-full bg-navy px-6 py-3 text-sm text-pearl"
                >
                  Preview seller dashboard
                </Link>
              </div>
            ) : (
              <>
                <h2 className="font-display text-3xl">Start selling</h2>
                {(["store", "owner", "email"] as const).map((k) => (
                  <label key={k} className="mt-4 block text-sm">
                    <span className="mb-1 block capitalize text-muted-foreground">
                      {k === "store" ? "Store name" : k}
                    </span>
                    <input
                      required
                      value={form[k]}
                      onChange={(e) => setForm({ ...form, [k]: e.target.value })}
                      type={k === "email" ? "email" : "text"}
                      className="w-full rounded-xl border border-border bg-background px-4 py-3"
                    />
                  </label>
                ))}
                <label className="mt-4 block text-sm">
                  <span className="mb-1 block text-muted-foreground">Primary category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-3"
                  >
                    {[
                      "Fashion",
                      "Electronics",
                      "Home Decor",
                      "Beauty",
                      "Sports",
                      "Toys",
                      "Books",
                    ].map((c) => (
                      <option key={c}>{c}</option>
                    ))}
                  </select>
                </label>
                <button className="shimmer mt-6 w-full rounded-full bg-gold-gradient py-4 font-semibold text-navy shadow-gold">
                  Submit application
                </button>
              </>
            )}
          </motion.form>
        </div>
      </section>
    </div>
  );
}
