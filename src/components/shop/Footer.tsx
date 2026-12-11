import { Link } from "@tanstack/react-router";
import {
  Facebook,
  Instagram,
  Twitter,
  Youtube,
  Headphones,
  ShieldCheck,
  Truck,
  RotateCcw,
} from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "./Header";

export function Footer() {
  const [email, setEmail] = useState("");
  return (
    <footer className="relative mt-24 overflow-hidden bg-navy-gradient text-pearl">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] animate-spin-slow rounded-full border border-gold/20" />
      <div className="pointer-events-none absolute -right-20 -top-20 h-[360px] w-[360px] rounded-full border border-gold/10" />
      <div className="relative mx-auto max-w-[1440px] px-4 py-16 md:px-10">
        <div className="grid gap-4 border-b border-pearl/10 pb-10 sm:grid-cols-2 lg:grid-cols-4">
          {[
            [Truck, "Free delivery", "On orders above ₹999"],
            [RotateCcw, "Easy returns", "30-day hassle-free"],
            [ShieldCheck, "Secure payments", "256-bit encryption"],
            [Headphones, "24/7 concierge", "support@nexora.shop"],
          ].map(([I, t, s]) => {
            const Icon = I as typeof Truck;
            return (
              <div key={t as string} className="flex items-center gap-4">
                <span className="grid h-12 w-12 place-items-center rounded-full border border-gold/40 text-gold">
                  <Icon className="h-5 w-5" />
                </span>
                <div>
                  <p className="font-semibold">{t as string}</p>
                  <p className="text-sm text-pearl/60">{s as string}</p>
                </div>
              </div>
            );
          })}
        </div>
        <div className="grid gap-10 py-12 lg:grid-cols-[1.4fr_1fr_1fr_1fr]">
          <div>
            <Logo light />
            <p className="mt-4 max-w-sm text-sm text-pearl/60">
              A global marketplace for premium products from the world's most trusted makers.
            </p>
            <form
              onSubmit={(e) => {
                e.preventDefault();
                if (!/^\S+@\S+\.\S+$/.test(email)) {
                  toast.error("Please enter a valid email");
                  return;
                }
                toast.success("Welcome to the inner circle ✨", {
                  description: "Your 10% code NEXORA10 is on its way.",
                });
                setEmail("");
              }}
              className="mt-6 flex max-w-sm overflow-hidden rounded-full border border-pearl/20 bg-pearl/5"
            >
              <input
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="Your email"
                className="flex-1 bg-transparent px-5 py-3 text-sm outline-none placeholder:text-pearl/40"
              />
              <button className="bg-gold-gradient px-5 text-sm font-semibold text-gold-foreground">
                Subscribe
              </button>
            </form>
            <div className="mt-6 flex gap-3">
              {[Instagram, Facebook, Twitter, Youtube].map((I, i) => (
                <a
                  key={i}
                  href="#"
                  onClick={(e) => {
                    e.preventDefault();
                    toast("Follow us @nexora");
                  }}
                  className="grid h-10 w-10 place-items-center rounded-full border border-pearl/20 transition hover:border-gold hover:text-gold"
                >
                  <I className="h-4 w-4" />
                </a>
              ))}
            </div>
          </div>
          <div>
            <p className="mb-4 font-display text-lg text-gold-soft">Shop</p>
            <ul className="space-y-2 text-sm text-pearl/70">
              <li>
                <Link to="/shop" search={{ cat: "fashion" }}>
                  Fashion
                </Link>
              </li>
              <li>
                <Link to="/shop" search={{ cat: "electronics" }}>
                  Electronics
                </Link>
              </li>
              <li>
                <Link to="/shop" search={{ cat: "home" }}>
                  Home Decor
                </Link>
              </li>
              <li>
                <Link to="/deals">Deals</Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="mb-4 font-display text-lg text-gold-soft">Sell</p>
            <ul className="space-y-2 text-sm text-pearl/70">
              <li>
                <Link to="/seller">Become a Seller</Link>
              </li>
              <li>
                <Link to="/vendor-dashboard">Seller Dashboard</Link>
              </li>
              <li>
                <Link to="/vendors">Our Sellers</Link>
              </li>
              <li>
                <Link to="/admin">Admin Console</Link>
              </li>
            </ul>
          </div>
          <div>
            <p className="mb-4 font-display text-lg text-gold-soft">Help</p>
            <ul className="space-y-2 text-sm text-pearl/70">
              <li>
                <Link to="/account" search={{ tab: "orders" }}>
                  Track order
                </Link>
              </li>
              <li>
                <Link to="/account">My account</Link>
              </li>
              <li>
                <Link to="/cart">Shopping bag</Link>
              </li>
              <li>Privacy · Terms</li>
            </ul>
          </div>
        </div>
        <p className="border-t border-pearl/10 pt-6 text-center text-xs text-pearl/50">
          © 2026 Nexora Marketplace. Demo storefront — no real payments are processed.
        </p>
      </div>
    </footer>
  );
}
