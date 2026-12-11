import { Link, createFileRoute } from "@tanstack/react-router";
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
  Plus,
  X,
  Upload,
  Sparkles,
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
import { categories, inr, products as seedProducts, type CategoryId, type Product } from "@/lib/data";
import { img } from "@/lib/images";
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
  toggleCouponFn,
  createVendorProductFn,
  fetchProductsFn,
  updateVendorStatusFn,
  updateAdminOrderStatusFn,
} from "@/lib/api";
import type {
  AdminPlatformStats,
  AdminVendorRecord,
  AdminCustomerRecord,
  AdminSellerApp,
  AdminPayoutRecord,
  AdminOrderRecord,
  AdminProductRecord,
  AdminCouponRecord,
} from "@/lib/marketplace.server";

const items = [
  ["overview", LayoutDashboard, "Overview"],
  ["customers", Users, "Customers"],
  ["vendors", Store, "Vendors"],
  ["approval", ShieldCheck, "Vendor Approval"],
  ["products", Package, "Products"],
  ["orders", ShoppingCart, "Orders"],
  ["payments", CreditCard, "Payments"],
  ["commission", Percent, "Commission"],
  ["payouts", Wallet, "Payouts"],
  ["coupons", Tag, "Coupons"],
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
  const user = useStore((s) => s.user);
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
  const [dbOrders, setDbOrders] = useState<AdminOrderRecord[]>([]);
  const [dbProducts, setDbProducts] = useState<AdminProductRecord[]>([]);
  const catalogProducts = useStore((s) => s.catalogProducts);
  const catalogVendors = useStore((s) => s.catalogVendors);

  const [addOpen, setAddOpen] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [prodForm, setProdForm] = useState({
    vendorId: "nexora",
    name: "",
    brand: "Nexora Originals",
    category: "electronics" as CategoryId,
    description: "",
    price: "",
    mrp: "",
    stock: "25",
    image: img.watch,
    tag: "",
    status: "Active" as "Active" | "Draft",
    colors: ["Obsidian", "Silver"] as string[],
    sizes: [] as string[],
  });
  const [customColor, setCustomColor] = useState("");
  const [customSize, setCustomSize] = useState("");

  const [coupons, setCoupons] = useState<AdminCouponRecord[]>(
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
        if (res.orders.length > 0) setDbOrders(res.orders);
        if (res.products.length > 0) setDbProducts(res.products);
        if (res.coupons.length > 0) setCoupons(res.coupons);
      }
    } catch (err) {
      console.error("Failed to fetch admin data from MySQL:", err);
      toast.error("Could not fetch admin statistics");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (user?.role === "admin") {
      void loadAdminData();
    }
  }, [user?.role]);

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

  const handleAdminCreateProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(prodForm.price);
    const mrpNum = Number(prodForm.mrp) || priceNum;
    const stockNum = Math.max(0, Math.floor(Number(prodForm.stock) || 0));

    if (!prodForm.name.trim() || !priceNum || priceNum <= 0) {
      toast.error("Please enter a product name and a valid selling price");
      return;
    }
    if (mrpNum < priceNum) {
      toast.error("MRP cannot be less than the selling price");
      return;
    }

    setSavingProduct(true);
    const slug = prodForm.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    let createdId = `${slug || "prod"}-${Math.floor(1000 + Math.random() * 9000)}`;
    let savedToDb = false;
    const finalImage = prodForm.image.trim() || img.watch;

    try {
      const res = await createVendorProductFn({
        data: {
          vendorId: prodForm.vendorId,
          name: prodForm.name.trim(),
          description: prodForm.description.trim() || prodForm.name.trim(),
          category: prodForm.category,
          price: priceNum,
          mrp: mrpNum,
          stock: stockNum,
          brand: prodForm.brand.trim() || "Nexora Originals",
          image: finalImage,
          colors: prodForm.colors,
          sizes: prodForm.sizes,
          ...(prodForm.tag.trim() ? { tag: prodForm.tag.trim() } : {}),
          status: prodForm.status,
        },
      });
      if (res.success && res.productId) {
        createdId = res.productId;
        savedToDb = true;
      }
    } catch {
      // Fallback to live client catalog below
    }

    const newProduct: Product = {
      id: createdId,
      name: prodForm.name.trim(),
      brand: prodForm.brand.trim() || "Nexora Originals",
      vendorId: prodForm.vendorId,
      category: prodForm.category,
      price: priceNum,
      mrp: mrpNum,
      image: finalImage,
      rating: 5.0,
      reviews: 0,
      description: prodForm.description.trim() || prodForm.name.trim(),
      stock: stockNum,
      colors: prodForm.colors.length ? prodForm.colors : ["Obsidian"],
      ...(prodForm.sizes.length ? { sizes: prodForm.sizes } : {}),
      specs: {
        Brand: prodForm.brand.trim() || "Nexora Originals",
        Category: prodForm.category,
      },
      ...(prodForm.tag.trim() ? { tag: prodForm.tag.trim() } : {}),
    };

    if (savedToDb) {
      const fresh = await fetchProductsFn().catch(() => []);
      useStore
        .getState()
        .setCatalog(fresh.length ? fresh : [newProduct, ...useStore.getState().catalogProducts]);
      await loadAdminData();
      toast.success("Product added to MySQL & Global Catalog!", { description: prodForm.name });
    } else {
      useStore.getState().setCatalog([newProduct, ...useStore.getState().catalogProducts]);
      if (dbProducts.length > 0) {
        const vName =
          (vendors.length ? vendors : catalogVendors).find((v) => v.id === prodForm.vendorId)
            ?.name ?? prodForm.vendorId;
        setDbProducts((prev) => [
          {
            id: createdId,
            name: newProduct.name,
            vendorName: vName,
            category: newProduct.category,
            price: newProduct.price,
            stock: newProduct.stock,
            status: prodForm.status,
            image: finalImage,
          },
          ...prev,
        ]);
      }
      toast.success("Product added to Global Catalog!", {
        description: `${prodForm.name} is now live in Shop & Search (local session mode)`,
      });
    }

    setProdForm({
      vendorId: "nexora",
      name: "",
      brand: "Nexora Originals",
      category: "electronics",
      description: "",
      price: "",
      mrp: "",
      stock: "25",
      image: img.watch,
      tag: "",
      status: "Active",
      colors: ["Obsidian", "Silver"],
      sizes: [],
    });
    setSavingProduct(false);
    setAddOpen(false);
  };

  const valid = demoOrders.filter((o) => o.status !== "Cancelled");
  const rows =
    dbOrders.length > 0
      ? dbOrders.map((o) => ({
          id: o.id,
          customer: o.customer,
          vendorId: o.vendorId,
          category: o.category,
          amount: o.total,
          status: o.status,
          date: o.date,
          commission: o.commission,
          payout: o.total - o.commission,
          rate: o.total > 0 ? Math.round((o.commission / o.total) * 100) : 10,
        }))
      : valid.map((o) => ({
          ...o,
          ...commissionFor(commission, o.vendorId, o.category, o.amount),
        }));

  const pie = [
    { name: "Platform Commission", value: stats.commissionEarned },
    { name: "Vendor Payouts", value: Math.max(0, stats.gmv - stats.commissionEarned) },
  ];
  const colors = ["var(--gold)", "var(--navy)", "var(--chart-3)"];

  if (!user || user.role !== "admin") {
    return (
      <div className="mx-auto grid min-h-screen max-w-lg place-items-center px-4 text-center">
        <div className="w-full rounded-[2rem] border border-border bg-card p-10 shadow-luxe">
          <ShieldCheck className="mx-auto h-12 w-12 text-gold-deep" />
          <h1 className="mt-4 font-display text-3xl">Admin Access Restricted</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Sign in with a Super Admin account (`admin@nexora.com`) to manage vendors, payouts, and
            platform orders.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => useStore.getState().setAuthModalOpen(true)}
              className="rounded-full bg-gold-gradient px-6 py-2.5 text-sm font-bold text-navy shadow-gold"
            >
              Sign In as Admin
            </button>
            <Link
              to="/"
              className="rounded-full border border-border px-6 py-2.5 text-sm font-semibold"
            >
              Back to Store
            </Link>
          </div>
        </div>
      </div>
    );
  }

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
              value={String(stats.totalCustomers)}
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
                    <span
                      className={cn(
                        "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                        v.status === "Active"
                          ? "bg-emerald-500/15 text-emerald-600"
                          : v.status === "Pending"
                            ? "bg-amber-500/15 text-amber-600"
                            : "bg-sale/15 text-sale",
                      )}
                    >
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
                    <select
                      value={v.status === "Active" ? "approved" : v.status === "Suspended" ? "suspended" : "pending"}
                      onChange={async (e) => {
                        const next = e.target.value as "approved" | "pending" | "suspended";
                        const ok = await updateVendorStatusFn({
                          data: { vendorId: v.id, status: next },
                        });
                        if (ok) {
                          const mapped: AdminVendorRecord["status"] =
                            next === "approved"
                              ? "Active"
                              : next === "suspended"
                                ? "Suspended"
                                : "Pending";
                          setVendors((prev) =>
                            prev.map((x) => (x.id === v.id ? { ...x, status: mapped } : x)),
                          );
                          toast.success(`${v.name} marked as ${mapped}`);
                        } else {
                          toast.error("Could not update vendor status in MySQL");
                        }
                      }}
                      className="rounded-lg border border-border bg-background px-2 py-1 text-xs font-medium"
                    >
                      <option value="approved">Approved</option>
                      <option value="pending">Pending</option>
                      <option value="suspended">Suspended</option>
                    </select>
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
            Set default marketplace rate. Configure per-vendor overrides in the Vendors tab.
          </p>
          <div className="max-w-xl space-y-4">
            <div className="flex flex-wrap items-center gap-4 p-4 rounded-2xl border border-border bg-card">
              <div className="flex-1">
                <p className="font-semibold text-sm">Default Marketplace Commission</p>
                <p className="text-xs text-muted-foreground">Applied to new unclassified products</p>
              </div>
              <div className="flex items-center gap-2">
                <input
                  type="number"
                  min={0}
                  max={50}
                  value={draft.defaultRate}
                  onChange={(e) =>
                    setDraft({ ...draft, defaultRate: Math.max(0, Math.min(50, Number(e.target.value))) })
                  }
                  className="w-20 rounded-xl border border-border bg-background px-3 py-2 text-sm font-bold"
                />
                <span className="text-sm font-semibold">%</span>
                <button
                  onClick={() => {
                    setCommission(draft);
                    toast.success(`Default commission updated to ${draft.defaultRate}%`);
                  }}
                  className="rounded-full bg-navy px-4 py-2 text-xs font-semibold text-pearl"
                >
                  Save
                </button>
              </div>
            </div>
          </div>
        </Panel>
      )}

      {(tab === "orders" || tab === "payments") && (
        <Panel title="Master Transactions (MySQL `orders` & `order_items`)">
          <OrderTable
            rows={rows}
            onStatusChange={async (orderId, status) => {
              const ok = await updateAdminOrderStatusFn({ data: { orderId, status } });
              if (ok) {
                setDbOrders((prev) =>
                  prev.map((o) => (o.id === orderId ? { ...o, status } : o)),
                );
                toast.success(`Order ${orderId} updated to ${status}`);
              } else {
                toast.info(`Order ${orderId} status updated locally`);
              }
            }}
          />
        </Panel>
      )}

      {tab === "products" && (
        <Panel title="Global Catalog">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs text-muted-foreground">
              Showing {(dbProducts.length > 0 ? dbProducts : catalogProducts.length > 0 ? catalogProducts : seedProducts).length} products across all vendors
            </p>
            <button
              type="button"
              onClick={() => setAddOpen(true)}
              className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-5 py-2.5 text-xs font-bold text-navy shadow-gold transition hover:opacity-90"
            >
              <Plus className="h-4 w-4" />
              Add Product
            </button>
          </div>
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
              {(dbProducts.length > 0
                ? dbProducts
                : catalogProducts.length > 0
                  ? catalogProducts
                  : seedProducts
              ).map((p) => (
                <tr key={p.id}>
                  <td className="flex items-center gap-3">
                    {p.image && (
                      <img
                        src={p.image}
                        alt=""
                        className="h-9 w-9 rounded-lg bg-muted object-contain"
                      />
                    )}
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

      {addOpen && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-navy/50 p-4 backdrop-blur-sm"
          onClick={() => setAddOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[90vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-card p-6 shadow-luxe md:p-8"
          >
            <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="font-display text-2xl">Add New Product</h2>
                <p className="text-xs text-muted-foreground">
                  Publish directly to Global Catalog & storefront
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Close"
                className="grid h-9 w-9 place-items-center rounded-full bg-muted hover:bg-muted/80"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <form onSubmit={handleAdminCreateProduct} className="space-y-4">
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="text-sm sm:col-span-2">
                  <span className="mb-1 block text-muted-foreground">Product Name *</span>
                  <input
                    required
                    value={prodForm.name}
                    onChange={(e) => setProdForm({ ...prodForm, name: e.target.value })}
                    placeholder="e.g. Aurum Heritage Chronograph"
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  />
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Vendor / Store</span>
                  <select
                    value={prodForm.vendorId}
                    onChange={(e) => setProdForm({ ...prodForm, vendorId: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  >
                    {(vendors.length ? vendors : catalogVendors).map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Category</span>
                  <select
                    value={prodForm.category}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, category: e.target.value as CategoryId })
                    }
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm capitalize"
                  >
                    {categories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Brand</span>
                  <input
                    value={prodForm.brand}
                    onChange={(e) => setProdForm({ ...prodForm, brand: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  />
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Badge / Tag</span>
                  <select
                    value={prodForm.tag}
                    onChange={(e) => setProdForm({ ...prodForm, tag: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  >
                    <option value="">None</option>
                    <option value="New Arrival">New Arrival</option>
                    <option value="Bestseller">Bestseller</option>
                    <option value="Limited">Limited Edition</option>
                    <option value="Eco">Eco Friendly</option>
                  </select>
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Selling Price (₹) *</span>
                  <input
                    required
                    type="number"
                    min={1}
                    value={prodForm.price}
                    onChange={(e) => setProdForm({ ...prodForm, price: e.target.value })}
                    placeholder="4999"
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  />
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">MRP (₹)</span>
                  <input
                    type="number"
                    min={1}
                    value={prodForm.mrp}
                    onChange={(e) => setProdForm({ ...prodForm, mrp: e.target.value })}
                    placeholder="6999"
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  />
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Initial Stock *</span>
                  <input
                    required
                    type="number"
                    min={0}
                    value={prodForm.stock}
                    onChange={(e) => setProdForm({ ...prodForm, stock: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  />
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Status</span>
                  <select
                    value={prodForm.status}
                    onChange={(e) =>
                      setProdForm({ ...prodForm, status: e.target.value as "Active" | "Draft" })
                    }
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  >
                    <option value="Active">Active (Live)</option>
                    <option value="Draft">Draft (Hidden)</option>
                  </select>
                </label>

                <label className="text-sm sm:col-span-2">
                  <span className="mb-1 block text-muted-foreground">Description</span>
                  <textarea
                    rows={2}
                    value={prodForm.description}
                    onChange={(e) => setProdForm({ ...prodForm, description: e.target.value })}
                    placeholder="Key features, materials, and details..."
                    className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
                  />
                </label>
              </div>

              <div className="space-y-2">
                <div className="flex flex-wrap items-end gap-2">
                  <label className="flex-1 min-w-[200px] text-sm">
                    <span className="mb-1 block text-muted-foreground">Image URL</span>
                    <input
                      value={prodForm.image}
                      onChange={(e) => setProdForm({ ...prodForm, image: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm"
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-2.5 text-xs font-semibold hover:bg-muted">
                    <Upload className="h-4 w-4" />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (!file) return;
                        const reader = new FileReader();
                        reader.onload = () => {
                          if (typeof reader.result === "string") {
                            setProdForm((f) => ({ ...f, image: reader.result as string }));
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-1.5">
                  {([
                    ["Watch", img.watch],
                    ["Headphones", img.headphones],
                    ["Dress", img.dress],
                    ["Sneaker", img.sneaker],
                    ["Lamp", img.lamp],
                    ["Beauty", img.beauty],
                  ] as const).map(([label, src]) => (
                    <button
                      type="button"
                      key={label}
                      onClick={() => setProdForm({ ...prodForm, image: src })}
                      className={cn(
                        "flex items-center gap-1 rounded-lg border p-1 pr-2 text-[11px]",
                        prodForm.image === src ? "border-gold bg-gold/10 font-semibold" : "border-border",
                      )}
                    >
                      <img src={src} alt={label} className="h-5 w-5 rounded object-cover" />
                      {label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">Colors</p>
                  <div className="flex flex-wrap gap-1.5">
                    {["Obsidian", "Silver", "Gold", "Ivory", "Navy"].map((c) => {
                      const active = prodForm.colors.includes(c);
                      return (
                        <button
                          type="button"
                          key={c}
                          onClick={() =>
                            setProdForm({
                              ...prodForm,
                              colors: active
                                ? prodForm.colors.filter((x) => x !== c)
                                : [...prodForm.colors, c],
                            })
                          }
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-xs",
                            active ? "border-navy bg-navy text-pearl" : "border-border",
                          )}
                        >
                          {c}
                        </button>
                      );
                    })}
                    <input
                      value={customColor}
                      onChange={(e) => setCustomColor(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (customColor.trim() && !prodForm.colors.includes(customColor.trim())) {
                            setProdForm({
                              ...prodForm,
                              colors: [...prodForm.colors, customColor.trim()],
                            });
                          }
                          setCustomColor("");
                        }
                      }}
                      placeholder="+ Color (Enter)"
                      className="w-28 rounded-full border border-border px-2.5 py-0.5 text-xs"
                    />
                  </div>
                </div>
                <div>
                  <p className="mb-1.5 text-xs text-muted-foreground">Sizes (optional)</p>
                  <div className="flex flex-wrap gap-1.5">
                    {["S", "M", "L", "XL", "Free Size"].map((s) => {
                      const active = prodForm.sizes.includes(s);
                      return (
                        <button
                          type="button"
                          key={s}
                          onClick={() =>
                            setProdForm({
                              ...prodForm,
                              sizes: active
                                ? prodForm.sizes.filter((x) => x !== s)
                                : [...prodForm.sizes, s],
                            })
                          }
                          className={cn(
                            "rounded-full border px-2.5 py-0.5 text-xs",
                            active ? "border-navy bg-navy text-pearl" : "border-border",
                          )}
                        >
                          {s}
                        </button>
                      );
                    })}
                    <input
                      value={customSize}
                      onChange={(e) => setCustomSize(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === "Enter") {
                          e.preventDefault();
                          if (customSize.trim() && !prodForm.sizes.includes(customSize.trim())) {
                            setProdForm({
                              ...prodForm,
                              sizes: [...prodForm.sizes, customSize.trim()],
                            });
                          }
                          setCustomSize("");
                        }
                      }}
                      placeholder="+ Size (Enter)"
                      className="w-28 rounded-full border border-border px-2.5 py-0.5 text-xs"
                    />
                  </div>
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-border pt-4">
                <button
                  type="button"
                  onClick={() => setAddOpen(false)}
                  className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={savingProduct}
                  className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                >
                  <Sparkles className="h-3.5 w-3.5" />
                  {savingProduct ? "Adding..." : "Save & Publish Product"}
                </button>
              </div>
            </form>
          </div>
        </div>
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
                  onChange={async () => {
                    const nextActive = !c.active;
                    setCoupons(coupons.map((x, j) => (j === i ? { ...x, active: nextActive } : x)));
                    const ok = await toggleCouponFn({ data: { code: c.code, isActive: nextActive } });
                    toast(ok ? `${c.code} ${nextActive ? "enabled" : "disabled"} in MySQL` : `${c.code} updated locally`);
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

function OrderTable({
  rows,
  onStatusChange,
}: {
  rows: (typeof demoOrders)[number][];
  onStatusChange: (
    orderId: string,
    status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled",
  ) => void;
}) {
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
                <select
                  value={r.status}
                  onChange={(e) =>
                    onStatusChange(
                      r.id,
                      e.target.value as
                        | "Processing"
                        | "Shipped"
                        | "Out for delivery"
                        | "Delivered"
                        | "Cancelled",
                    )
                  }
                  className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold"
                >
                  {(["Processing", "Shipped", "Out for delivery", "Delivered", "Cancelled"] as const).map(
                    (s) => (
                      <option key={s} value={s}>
                        {s}
                      </option>
                    ),
                  )}
                </select>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
