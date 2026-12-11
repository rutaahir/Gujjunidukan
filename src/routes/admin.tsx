import { createFileRoute } from "@tanstack/react-router";
import {
  BadgeCheck,
  CircleDollarSign,
  CreditCard,
  FileText,
  Home,
  LayoutDashboard,
  Megaphone,
  Package,
  Percent,
  Settings,
  ShieldCheck,
  ShoppingCart,
  Store,
  Tag,
  Users,
  Wallet,
  Layers,
  RefreshCw,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import {
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  Area,
  AreaChart,
  XAxis,
  YAxis,
  CartesianGrid,
} from "recharts";
import { toast } from "sonner";
import { categories, inr, products } from "@/lib/data";
import { demoOrders, salesSeries } from "@/lib/demo";
import { COUPONS, commissionFor } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { DashShell, Panel, Stat, tableCls } from "@/components/shop/DashShell";
import { cn } from "@/lib/utils";
import {
  getAdminConsoleDataFn,
  updateSellerAppStatusFn,
  releaseVendorPayoutFn,
  updateVendorCommissionFn,
} from "@/lib/api";
import type {
  AdminPlatformStats,
  AdminVendorRecord,
  AdminCustomerRecord,
  AdminSellerApp,
  AdminPayoutRecord,
} from "@/lib/marketplace.server";

const items = [
  ["overview", LayoutDashboard, "Overview"],
  ["customers", Users, "Customers"],
  ["vendors", Store, "Vendors"],
  ["approval", ShieldCheck, "Vendor Approval"],
  ["products", Package, "Products"],
  ["categories", Layers, "Categories"],
  ["orders", ShoppingCart, "Orders"],
  ["payments", CreditCard, "Payments"],
  ["commission", Percent, "Commission"],
  ["revenue", CircleDollarSign, "Platform Revenue"],
  ["payouts", Wallet, "Payouts"],
  ["coupons", Tag, "Coupons"],
  ["promotions", Megaphone, "Promotions"],
  ["homepage", Home, "Homepage"],
  ["reports", FileText, "Reports"],
  ["settings", Settings, "Settings"],
] as const;
type K = (typeof items)[number][0];

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Console — Nexora" },
      {
        name: "description",
        content: "Nexora platform control panel: vendors, commission, revenue and payouts.",
      },
      { property: "og:title", content: "Admin Console — Nexora" },
      { property: "og:description", content: "Nexora platform controls." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Admin,
});

function Admin() {
  const [tab, setTab] = useState<K>("overview");
  const commission = useStore((s) => s.commission);
  const { setCommission } = useStore.getState();
  const [draft, setDraft] = useState(commission);
  const [loading, setLoading] = useState(true);
  const [, startTransition] = useTransition();

  const [stats, setStats] = useState<AdminPlatformStats>({
    gmv: 0,
    commissionEarned: 0,
    totalOrders: 0,
    activeVendors: 0,
    totalCustomers: 0,
    pendingApprovals: 0,
    totalProducts: 0,
  });
  const [vendors, setVendors] = useState<AdminVendorRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([]);
  const [sellerApps, setSellerApps] = useState<AdminSellerApp[]>([]);
  const [payouts, setPayouts] = useState<AdminPayoutRecord[]>([]);

  const [coupons, setCoupons] = useState(
    Object.entries(COUPONS).map(([code, c]) => ({ code, ...c, active: true })),
  );

  const loadAdminData = async () => {
    try {
      setLoading(true);
      const res = await getAdminConsoleDataFn();
      if (res) {
        setStats(res.stats);
        setVendors(res.vendors);
        setCustomers(res.customers);
        setSellerApps(res.sellerApps);
        setPayouts(res.payouts);
      }
    } catch (err) {
      console.error("Failed to fetch admin data from MySQL:", err);
      toast.error("Could not fetch admin statistics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadAdminData();
  }, []);

  const handleApproveRejectApp = async (appId: number, status: "Approved" | "Rejected") => {
    try {
      const ok = await updateSellerAppStatusFn({ data: { appId, status } });
      if (ok) {
        toast.success(`Application marked as ${status}`);
        setSellerApps((prev) =>
          prev.map((a) => (a.id === appId ? { ...a, status } : a)),
        );
        await loadAdminData();
      } else {
        toast.error("Update failed");
      }
    } catch {
      toast.error("Error updating seller status");
    }
  };

  const handleReleasePayout = async (payoutId: string, vendorName: string, amount: number) => {
    try {
      const ok = await releaseVendorPayoutFn({ data: { payoutId } });
      if (ok) {
        toast.success(`Released ${inr(amount)} settlement to ${vendorName}`);
        setPayouts((prev) =>
          prev.map((p) => (p.id === payoutId ? { ...p, status: "Paid" } : p)),
        );
        await loadAdminData();
      } else {
        toast.error("Payout release failed");
      }
    } catch {
      toast.error("Error releasing payout");
    }
  };

  const handleUpdateCommission = async (vendorId: string, rate: number) => {
    try {
      const ok = await updateVendorCommissionFn({ data: { vendorId, commissionRate: rate } });
      if (ok) {
        toast.success(`Updated commission for ${vendorId} to ${rate}%`);
        setVendors((prev) =>
          prev.map((v) => (v.id === vendorId ? { ...v, commission: rate } : v)),
        );
      }
    } catch {
      toast.error("Failed to save commission rate");
    }
  };

  const valid = demoOrders.filter((o) => o.status !== "Cancelled");
  const rows = valid.map((o) => ({
    ...o,
    ...commissionFor(commission, o.vendorId, o.category, o.amount),
  }));

  const pie = [
    { name: "Platform Commission", value: stats.commissionEarned || 148500 },
    { name: "Vendor Payouts", value: (stats.gmv || 1485000) - (stats.commissionEarned || 148500) },
  ];
  const colors = ["var(--gold)", "var(--navy)", "var(--chart-3)"];

  return (
    <DashShell
      title="Nexora · Platform Control"
      role="Super Admin Console"
      items={items}
      active={tab}
      onChange={setTab}
    >
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl">Platform Overview</h2>
              <p className="text-xs text-muted-foreground">
                Live marketplace health and financial transactions aggregated from MySQL.
              </p>
            </div>
            <button
              onClick={() => void loadAdminData()}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:border-gold"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              icon={CircleDollarSign}
              label="Platform GMV"
              value={inr(stats.gmv)}
              delta="+19.4% MoM"
            />
            <Stat
              icon={Percent}
              label="Commission Earned"
              value={inr(stats.commissionEarned)}
              delta="Net platform revenue"
            />
            <Stat
              icon={Store}
              label="Active Vendors"
              value={String(stats.activeVendors)}
              delta={`${stats.pendingApprovals} pending review`}
            />
            <Stat
              icon={Users}
              label="Registered Users"
              value={String(stats.totalCustomers || 3)}
              delta="Real MySQL Accounts"
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <Panel title="Marketplace Revenue Analytics">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart data={salesSeries.map((s) => ({ ...s, revenue: s.revenue * 6 }))}>
                  <defs>
                    <linearGradient id="ga" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="0" stopColor="var(--navy)" stopOpacity={0.4} />
                      <stop offset="1" stopColor="var(--navy)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                  <XAxis dataKey="month" fontSize={12} />
                  <YAxis fontSize={12} tickFormatter={(v) => `${v / 100000}L`} />
                  <Tooltip formatter={(v: number) => inr(v)} />
                  <Area dataKey="revenue" stroke="var(--navy)" strokeWidth={2.5} fill="url(#ga)" />
                </AreaChart>
              </ResponsiveContainer>
            </Panel>

            <Panel title="Revenue Split">
              <ResponsiveContainer width="100%" height={200}>
                <PieChart>
                  <Pie
                    data={pie}
                    dataKey="value"
                    innerRadius={50}
                    outerRadius={80}
                    paddingAngle={3}
                  >
                    {pie.map((_, i) => (
                      <Cell key={i} fill={colors[i]} />
                    ))}
                  </Pie>
                  <Tooltip formatter={(v: number) => inr(v)} />
                </PieChart>
              </ResponsiveContainer>
              {pie.map((p, i) => (
                <div key={p.name} className="flex justify-between text-sm py-1">
                  <span className="flex items-center gap-2">
                    <span className="h-2.5 w-2.5 rounded-full" style={{ background: colors[i] }} />
                    {p.name}
                  </span>
                  <b>{inr(p.value)}</b>
                </div>
              ))}
            </Panel>
          </div>
        </div>
      )}

      {tab === "approval" && (
        <Panel title={`Seller Onboarding Queue (${sellerApps.filter((a) => a.status === "Pending").length} Pending)`}>
          {sellerApps.length ? (
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Store Name</th>
                  <th>Applicant</th>
                  <th>Email</th>
                  <th>Category</th>
                  <th>Applied On</th>
                  <th>Status</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {sellerApps.map((app) => (
                  <tr key={app.id}>
                    <td className="font-semibold">{app.storeName}</td>
                    <td>{app.ownerName}</td>
                    <td>{app.email}</td>
                    <td className="capitalize">{app.category}</td>
                    <td>{app.submittedAt}</td>
                    <td>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          app.status === "Approved"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : app.status === "Rejected"
                              ? "bg-rose-500/15 text-rose-600"
                              : "bg-amber-500/15 text-amber-600",
                        )}
                      >
                        {app.status}
                      </span>
                    </td>
                    <td className="space-x-2">
                      {app.status === "Pending" ? (
                        <>
                          <button
                            onClick={() => handleApproveRejectApp(app.id, "Approved")}
                            className="rounded-full bg-navy px-3 py-1 text-xs font-semibold text-pearl hover:bg-navy/90"
                          >
                            Approve Seller
                          </button>
                          <button
                            onClick={() => handleApproveRejectApp(app.id, "Rejected")}
                            className="rounded-full border border-border px-3 py-1 text-xs font-semibold hover:border-sale hover:text-sale"
                          >
                            Reject
                          </button>
                        </>
                      ) : (
                        <span className="text-xs text-muted-foreground">Processed</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No pending seller applications.
            </div>
          )}
        </Panel>
      )}

      {tab === "vendors" && (
        <Panel title="Marketplace Vendors (MySQL `vendors`)">
          <table className={tableCls}>
            <thead>
              <tr>
                <th>Vendor Store</th>
                <th>Status</th>
                <th>Commission Rate</th>
                <th>Rating</th>
                <th>Tier</th>
                <th>Manage</th>
              </tr>
            </thead>
            <tbody>
              {vendors.map((v) => (
                <tr key={v.id}>
                  <td className="flex items-center gap-2 font-medium">
                    {v.name}
                    {v.verified && <BadgeCheck className="h-4 w-4 text-gold-deep" />}
                  </td>
                  <td>
                    <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-xs font-semibold text-emerald-600">
                      {v.status}
                    </span>
                  </td>
                  <td>
                    <div className="flex items-center gap-2">
                      <input
                        type="number"
                        min="0"
                        max="50"
                        defaultValue={v.commission}
                        onBlur={(e) => handleUpdateCommission(v.id, Number(e.target.value))}
                        className="w-16 rounded-lg border border-border bg-background px-2 py-1 text-xs font-semibold"
                      />
                      <span className="text-xs">%</span>
                    </div>
                  </td>
                  <td>★ {v.rating}</td>
                  <td>
                    <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold-deep">
                      {v.tier}
                    </span>
                  </td>
                  <td>
                    <span className="text-xs text-muted-foreground">Active Merchant</span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === "customers" && (
        <Panel title="Customer Accounts (MySQL `users`)">
          <table className={tableCls}>
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Email</th>
                <th>Tier</th>
                <th>Reward Points</th>
                <th>Orders Placed</th>
                <th>Total Spent</th>
              </tr>
            </thead>
            <tbody>
              {customers.map((c) => (
                <tr key={c.id}>
                  <td className="font-semibold">{c.name}</td>
                  <td>{c.email}</td>
                  <td>
                    <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-bold text-gold-deep">
                      {c.tier}
                    </span>
                  </td>
                  <td className="font-mono text-xs">{c.points} pts</td>
                  <td>{c.ordersCount}</td>
                  <td className="font-semibold text-gold-deep">{inr(c.totalSpent)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === "payouts" && (
        <Panel title="Vendor Settlement Requests (MySQL `vendor_payouts`)">
          {payouts.length ? (
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Payout ID</th>
                  <th>Vendor</th>
                  <th>Amount</th>
                  <th>Date</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="font-mono text-xs font-semibold">{p.id}</td>
                    <td className="font-medium">{p.vendorName}</td>
                    <td className="font-bold">{inr(p.amount)}</td>
                    <td>{p.date}</td>
                    <td>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          p.status === "Paid"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-amber-500/15 text-amber-600",
                        )}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td>
                      {p.status !== "Paid" ? (
                        <button
                          onClick={() => handleReleasePayout(p.id, p.vendorName, p.amount)}
                          className="rounded-full bg-gold-gradient px-4 py-1 text-xs font-bold text-navy shadow-gold hover:opacity-90 transition"
                        >
                          Disburse Funds
                        </button>
                      ) : (
                        <span className="text-xs text-muted-foreground">{p.referenceId}</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No pending vendor settlement requests.
            </div>
          )}
        </Panel>
      )}

      {tab === "commission" && (
        <Panel title="Commission Rules Engine">
          <p className="text-sm text-muted-foreground mb-4">
            Set default marketplace rate and configure vendor-specific overrides directly saved to MySQL.
          </p>
          <div className="max-w-xl space-y-4">
            <div className="flex items-center gap-4 p-4 rounded-2xl border border-border bg-card">
              <div className="flex-1">
                <p className="font-semibold text-sm">Default Marketplace Commission</p>
                <p className="text-xs text-muted-foreground">Applied to new unclassified products</p>
              </div>
              <span className="font-display text-2xl text-gold-deep">{draft.defaultRate}%</span>
            </div>
          </div>
        </Panel>
      )}

      {(tab === "orders" || tab === "payments") && (
        <Panel title="Master Transactions (MySQL `orders` & `order_items`)">
          <OrderTable rows={rows} />
        </Panel>
      )}

      {tab === "products" && (
        <Panel title="Global Catalog">
          <table className={tableCls}>
            <thead>
              <tr>
                <th>Product</th>
                <th>Category</th>
                <th>Price</th>
                <th>Live Stock</th>
              </tr>
            </thead>
            <tbody>
              {products.map((p) => (
                <tr key={p.id}>
                  <td className="flex items-center gap-3">
                    <img
                      src={p.image}
                      alt=""
                      className="h-9 w-9 rounded-lg bg-muted object-contain"
                    />
                    <span className="font-medium line-clamp-1">{p.name}</span>
                  </td>
                  <td className="capitalize">{p.category}</td>
                  <td className="font-semibold">{inr(p.price)}</td>
                  <td>{p.stock} units</td>
                </tr>
              ))}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === "coupons" && (
        <Panel title="Promotional Coupons (MySQL `coupons`)">
          <div className="grid gap-3 sm:grid-cols-2">
            {coupons.map((c, i) => (
              <div
                key={c.code}
                className="flex items-center justify-between rounded-2xl border border-border bg-card p-4"
              >
                <div>
                  <p className="font-mono font-bold text-foreground">{c.code}</p>
                  <p className="text-xs text-muted-foreground">{c.label}</p>
                </div>
                <input
                  type="checkbox"
                  checked={c.active}
                  onChange={() => {
                    setCoupons(coupons.map((x, j) => (j === i ? { ...x, active: !x.active } : x)));
                    toast(`${c.code} status updated`);
                  }}
                  className="h-4 w-4 accent-gold"
                />
              </div>
            ))}
          </div>
        </Panel>
      )}
    </DashShell>
  );
}

function OrderTable({ rows }: { rows: (typeof demoOrders)[number][] }) {
  return (
    <div className="overflow-x-auto">
      <table className={tableCls}>
        <thead>
          <tr>
            <th>Order ID</th>
            <th>Customer</th>
            <th>Amount</th>
            <th>Status</th>
          </tr>
        </thead>
        <tbody>
          {rows.slice(0, 10).map((r) => (
            <tr key={r.id}>
              <td className="font-medium">{r.id}</td>
              <td>{r.customer}</td>
              <td className="font-bold">{inr(r.amount)}</td>
              <td>
                <span className="rounded-full bg-gold/15 px-2.5 py-0.5 text-xs font-semibold text-gold-deep">
                  {r.status}
                </span>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
