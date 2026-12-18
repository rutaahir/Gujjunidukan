import { createFileRoute, Link } from "@tanstack/react-router";
import { BadgeCheck, Crown } from "lucide-react";
import { vendors as defaultVendors } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { Reveal } from "@/components/shop/bits";
import { fetchVendorsFn } from "@/lib/api";

export const Route = createFileRoute("/vendors")({
  head: () => ({
    meta: [
      { title: "Our Sellers — Gujju ni Dukan" },
      {
        name: "description",
        content: "Meet the verified makers and brands selling on the GUJJU NI DUKAN.",
      },
      { property: "og:title", content: "Our Sellers — Gujju ni Dukan" },
      { property: "og:description", content: "Verified makers and brands on Gujju ni Dukan." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  loader: async () => {
    return await fetchVendorsFn();
  },
  component: Vendors,
});

function Vendors() {
  const loadedVendors = Route.useLoaderData();
  const vendors = loadedVendors && loadedVendors.length ? loadedVendors : defaultVendors;
  return (
    <div className="w-full px-4 pt-24 md:px-8 md:pt-28">
      <Reveal>
        <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-deep">The Makers</p>
        <h1 className="mt-2 font-display text-5xl md:text-6xl">
          Stores worth <i className="text-gold-gradient">following</i>
        </h1>
      </Reveal>
      <div className="mt-12 grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
        {vendors
          .filter((v) => v.status === "approved")
          .map((v, i) => (
            <Reveal key={v.id} delay={(i % 4) * 0.08}>
              <Link
                to="/vendor/$id"
                params={{ id: v.id }}
                className="group block overflow-hidden rounded-3xl border border-border bg-card transition hover:-translate-y-2 hover:shadow-luxe"
              >
                <div className="relative h-44 overflow-hidden">
                  <img
                    src={resolveImg(v.cover)}
                    alt=""
                    className="h-full w-full object-cover transition duration-700 group-hover:scale-110"
                  />
                  {v.owner && (
                    <span className="absolute left-3 top-3 flex items-center gap-1 rounded-full bg-gold-gradient px-3 py-1 text-xs font-bold text-navy">
                      <Crown className="h-3 w-3" /> Official
                    </span>
                  )}
                </div>
                <div className="p-5">
                  <p className="flex items-center gap-1.5 font-display text-xl">
                    {v.name} {v.verified && <BadgeCheck className="h-4 w-4 text-gold-deep" />}
                  </p>
                  <p className="text-sm text-muted-foreground">{v.tagline}</p>
                  <p className="mt-3 text-xs text-muted-foreground">
                    ★ {v.rating} · {v.followers.toLocaleString()} followers · {v.city}
                  </p>
                </div>
              </Link>
            </Reveal>
          ))}
      </div>
    </div>
  );
}
