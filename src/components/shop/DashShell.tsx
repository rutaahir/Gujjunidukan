import { Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import { Menu, X, type LucideIcon } from "lucide-react";
import { useState } from "react";
import { cn } from "@/lib/utils";

export function DashShell<K extends string>({
  title,
  role,
  items,
  active,
  onChange,
  hideHeaderTitle = false,
  children,
}: {
  title: string;
  role: string;
  items: readonly (readonly [K, LucideIcon, string])[];
  active: K;
  onChange: (k: K) => void;
  hideHeaderTitle?: boolean;
  children: React.ReactNode;
}) {
  const [open, setOpen] = useState(false);
  const label = items.find((i) => i[0] === active)?.[2];
  const side = (
    <aside className="flex h-full w-64 flex-col bg-sidebar p-5 text-sidebar-foreground">
      <Link to="/" className="flex items-center gap-2.5">
        <span className="h-10 w-10 shrink-0 overflow-hidden rounded-full">
          <img
            src="/favicon.jpg"
            alt="Gujju ni Dukan"
            className="h-full w-full scale-110 object-cover"
          />
        </span>
        <span>
          <span className="block font-display text-lg leading-tight">Gujju ni Dukan</span>
          <span className="block text-[10px] uppercase tracking-widest text-gold-soft">{role}</span>
        </span>
      </Link>
      <nav className="no-scrollbar mt-8 flex-1 space-y-0.5 overflow-y-auto">
        {items.map(([k, I, l]) => (
          <button
            key={k}
            onClick={() => {
              onChange(k);
              setOpen(false);
            }}
            className={cn(
              "relative flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm",
              active === k
                ? "text-sidebar-primary-foreground"
                : "text-sidebar-foreground/70 hover:bg-sidebar-accent",
            )}
          >
            {active === k && (
              <motion.span
                layoutId={`dash-${role}`}
                className="absolute inset-0 rounded-xl bg-gold-gradient"
              />
            )}
            <I className="relative h-4 w-4" />
            <span className="relative font-medium">{l}</span>
          </button>
        ))}
      </nav>
      <Link
        to="/"
        className="mt-4 rounded-xl border border-sidebar-border px-3 py-2.5 text-center text-xs"
      >
        ← Back to store
      </Link>
    </aside>
  );
  return (
    <div className="flex min-h-screen bg-background">
      <div className="sticky top-0 hidden h-screen lg:block">{side}</div>
      {open && (
        <div className="fixed inset-0 z-50 bg-navy/50 lg:hidden" onClick={() => setOpen(false)}>
          <div onClick={(e) => e.stopPropagation()} className="h-full w-64">
            {side}
          </div>
        </div>
      )}
      <div className="min-w-0 flex-1">
        {hideHeaderTitle ? (
          <div className="flex items-center justify-between px-6 pt-4 lg:hidden">
            <button onClick={() => setOpen(true)} aria-label="Menu">
              {open ? <X /> : <Menu />}
            </button>
            <div className="grid h-9 w-9 place-items-center rounded-full bg-navy font-display text-sm text-gold-soft">
              SH
            </div>
          </div>
        ) : (
          <header className="sticky top-0 z-30 flex items-center gap-4 border-b border-border bg-background/80 px-6 py-4 backdrop-blur">
            <button className="lg:hidden" onClick={() => setOpen(true)} aria-label="Menu">
              {open ? <X /> : <Menu />}
            </button>
            <div>
              <p className="text-xs text-muted-foreground">{title}</p>
              <h1 className="font-display text-2xl">{label}</h1>
            </div>
            <div className="ml-auto grid h-10 w-10 place-items-center rounded-full bg-navy font-display text-gold-soft">
              SH
            </div>
          </header>
        )}
        <motion.div
          key={active}
          initial={{ opacity: 0, y: 14 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
          className="p-6"
        >
          {children}
        </motion.div>
      </div>
    </div>
  );
}

export function Stat({
  label,
  value,
  delta,
  icon: I,
}: {
  label: string;
  value: string;
  delta?: string;
  icon: LucideIcon;
}) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      className="relative overflow-hidden rounded-3xl border border-border bg-card p-6"
    >
      <div className="absolute -right-6 -top-6 h-24 w-24 rounded-full bg-gold/10" />
      <I className="h-5 w-5 text-gold-deep" />
      <p className="mt-4 text-sm text-muted-foreground">{label}</p>
      <p className="mt-1 font-display text-3xl">{value}</p>
      {delta && <p className="mt-1 text-xs font-semibold text-gold-deep">{delta}</p>}
    </motion.div>
  );
}

export function Panel({
  title,
  children,
  action,
  className,
}: {
  title: string;
  children: React.ReactNode;
  action?: React.ReactNode;
  className?: string;
}) {
  return (
    <div className={cn("rounded-3xl border border-border bg-card p-6", className)}>
      <div className="mb-4 flex items-center justify-between">
        <h3 className="font-display text-xl">{title}</h3>
        {action}
      </div>
      {children}
    </div>
  );
}

export const tableCls =
  "w-full text-left text-sm [&_th]:pb-3 [&_th]:text-xs [&_th]:font-semibold [&_th]:uppercase [&_th]:tracking-wider [&_th]:text-muted-foreground [&_td]:border-t [&_td]:border-border [&_td]:py-3";
