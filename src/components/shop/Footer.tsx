import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Facebook, Instagram, Twitter, Youtube, Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { Logo } from "./Header";
import { Reveal } from "./bits";

export function Footer() {
  const [email, setEmail] = useState("");
  return (
    <footer className="relative mt-24 overflow-hidden bg-navy-gradient text-pearl">
      <div className="pointer-events-none absolute -right-40 -top-40 h-[520px] w-[520px] animate-spin-slow rounded-full border border-dashed border-gold/25" />
      <div className="pointer-events-none absolute -right-20 -top-20 h-[360px] w-[360px] animate-spin-reverse rounded-full border border-gold/15" />
      <div className="relative w-full px-4 pt-10 pb-5 md:px-8">
        <div className="grid grid-cols-1 gap-10 pb-8 sm:grid-cols-2 lg:grid-cols-[1.5fr_1fr_1fr_1fr]">
          <Reveal>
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
              <button className="shimmer bg-gold-gradient px-5 text-sm font-semibold text-gold-foreground transition hover:brightness-105">
                Subscribe
              </button>
            </form>
            <div className="mt-6 flex gap-3">
              {[Instagram, Facebook, Twitter, Youtube].map((I, i) => (
                <motion.a
                  key={i}
                  href="#"
                  whileHover={{ y: -3, scale: 1.08 }}
                  whileTap={{ scale: 0.94 }}
                  onClick={(e) => {
                    e.preventDefault();
                    toast("Follow us @gujjunidukan");
                  }}
                  className="grid h-10 w-10 place-items-center rounded-full border border-pearl/20 transition hover:border-gold hover:text-gold"
                >
                  <I className="h-4 w-4" />
                </motion.a>
              ))}
            </div>
          </Reveal>
          <Reveal delay={0.08}>
            <p className="mb-4 font-display text-lg text-gold-soft">Shop</p>
            <ul className="space-y-2 text-sm text-pearl/70">
              <li>
                <Link to="/shop" search={{ cat: "fashion" }} className="transition hover:text-gold-soft">
                  Fashion
                </Link>
              </li>
              <li>
                <Link to="/shop" search={{ cat: "electronics" }} className="transition hover:text-gold-soft">
                  Electronics
                </Link>
              </li>
              <li>
                <Link to="/shop" search={{ cat: "home" }} className="transition hover:text-gold-soft">
                  Home Decor
                </Link>
              </li>
              <li>
                <Link to="/deals" className="transition hover:text-gold-soft">Deals</Link>
              </li>
            </ul>
          </Reveal>
          <Reveal delay={0.14}>
            <p className="mb-4 font-display text-lg text-gold-soft">Sell</p>
            <ul className="space-y-2 text-sm text-pearl/70">
              <li>
                <Link
                  to="/seller"
                  className="shimmer inline-flex items-center gap-2 rounded-full bg-gold-gradient px-4 py-2 text-xs font-bold text-navy shadow-gold transition hover:opacity-90"
                >
                  <Store className="h-3.5 w-3.5" />
                  Become a Seller
                </Link>
              </li>
              <li>
                <Link to="/vendor-dashboard" className="transition hover:text-gold-soft">Seller Dashboard</Link>
              </li>
              <li>
                <Link to="/vendors" className="transition hover:text-gold-soft">Our Sellers</Link>
              </li>
              <li>
                <Link to="/admin" className="transition hover:text-gold-soft">Admin Console</Link>
              </li>
            </ul>
          </Reveal>
          <Reveal delay={0.2}>
            <p className="mb-4 font-display text-lg text-gold-soft">Help</p>
            <ul className="space-y-2 text-sm text-pearl/70">
              <li>
                <Link to="/account" search={{ tab: "orders" }} className="transition hover:text-gold-soft">
                  Track order
                </Link>
              </li>
              <li>
                <Link to="/account" className="transition hover:text-gold-soft">My account</Link>
              </li>
              <li>
                <Link to="/cart" className="transition hover:text-gold-soft">Shopping bag</Link>
              </li>
              <li>Privacy · Terms</li>
            </ul>
          </Reveal>
        </div>
        <div className="flex flex-col items-center justify-center gap-1 border-t border-pearl/10 pt-4 text-center text-xs text-pearl/50">
          <p>© 2026 Gujju ni Dukan. All rights reserved.</p>
          <p>
            Developed and maintained by{" "}
            <a
              href="https://technoadviser.com"
              target="_blank"
              rel="noopener noreferrer"
              className="font-semibold uppercase text-gold-soft underline-offset-2 transition hover:underline"
            >
              TECHNOADVISER.COM
            </a>
          </p>
        </div>
      </div>
    </footer>
  );
}
