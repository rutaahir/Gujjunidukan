import { Link, createFileRoute } from "@tanstack/react-router";
import {
  BarChart3,
  Boxes,
  CircleDollarSign,
  Clock,
  LayoutDashboard,
  Package,
  PackagePlus,
  Percent,
  Settings,
  ShoppingCart,
  Store,
  Users,
  Wallet,
  CheckCircle2,
  RefreshCw,
  Plus,
  Trash2,
  Upload,
  Sparkles,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { inr, type CategoryId, type Product } from "@/lib/data";
import { img } from "@/lib/images";
import { salesSeries } from "@/lib/demo";
import { useStore } from "@/lib/store";
import { DashShell, Panel, Stat, tableCls } from "@/components/shop/DashShell";
import { cn } from "@/lib/utils";
import {
  getVendorDashboardDataFn,
  updateVendorStockFn,
  updateVendorProductStatusFn,
  updateVendorOrderStatusFn,
  createVendorProductFn,
  requestVendorPayoutFn,
  updateVendorProfileFn,
  fetchProductsFn,
} from "@/lib/api";
import type {
  VendorStats,
  VendorOrderItem,
  VendorProductRecord,
  VendorPayoutRecord,
} from "@/lib/marketplace.server";

const items = [
  ["overview", LayoutDashboard, "Overview"],
  ["products", Package, "My Products"],
  ["add", PackagePlus, "Add Product"],
  ["inventory", Boxes, "Inventory"],
  ["orders", ShoppingCart, "Orders"],
  ["customers", Users, "Customers"],
  ["analytics", BarChart3, "Sales Analytics"],
  ["earnings", CircleDollarSign, "Earnings"],
  ["commission", Percent, "Commission Details"],
  ["payouts", Wallet, "Payout Requests"],
  ["store", Store, "Store Profile"],
  ["settings", Settings, "Settings"],
] as const;
type K = (typeof items)[number][0];

export const Route = createFileRoute("/vendor-dashboard")({
  head: () => ({
    meta: [
      { title: "Seller Dashboard — Nexora" },
      {
        name: "description",
        content: "Manage products, orders, inventory and earnings for your Nexora store in real time.",
      },
      { property: "og:title", content: "Seller Dashboard — Nexora" },
      { property: "og:description", content: "Nexora seller tools backed by MySQL." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: VendorDash,
});

const DEFAULT_VENDOR = "aurum-tech";

function VendorDash() {
  const [tab, setTab] = useState<K>("overview");
  const user = useStore((s) => s.user);

  // Use the logged-in vendor's ID or fallback to standard vendor store
  const vendorId = user?.vendorId || DEFAULT_VENDOR;
  const [storeProfile, setStoreProfile] = useState({
    name: "Aurum Tech",
    tagline: "Precision electronics & high-fidelity acoustics",
    story: "A family of audio engineers obsessed with perfect sound and flawless finish.",
    city: "Bengaluru",
  });

  const [stats, setStats] = useState<VendorStats>({
    grossSales: 0,
    totalOrders: 0,
    pendingOrders: 0,
    totalProducts: 0,
    platformCommission: 0,
    netPayable: 0,
    totalPaidOut: 0,
  });
  const [products, setProducts] = useState<VendorProductRecord[]>([]);
  const [orders, setOrders] = useState<VendorOrderItem[]>([]);
  const [payouts, setPayouts] = useState<VendorPayoutRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState("");
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "electronics" as CategoryId,
    price: "",
    mrp: "",
    stock: "25",
    brand: "Aurum Tech",
    image: img.watch,
    tag: "",
    status: "Active" as "Active" | "Draft",
    colors: ["Obsidian", "Silver"] as string[],
    sizes: [] as string[],
    specs: [{ key: "Warranty", value: "1 Year Manufacturer Warranty" }] as {
      key: string;
      value: string;
    }[],
  });
  const [customColor, setCustomColor] = useState("");
  const [customSize, setCustomSize] = useState("");

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const data = await getVendorDashboardDataFn({ data: vendorId });
      if (data) {
        setStats(data.stats);
        setProducts(data.products);
        setOrders(data.orders);
        setPayouts(data.payouts);
      }
    } catch (err) {
      console.error("Failed to load vendor data from MySQL:", err);
      toast.error("Could not load vendor data from database");
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDashboardData();
  }, [vendorId]);

  const handleStockChange = async (productId: string, newStock: number) => {
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, stock: newStock } : p)),
    );
    try {
      const ok = await updateVendorStockFn({ data: { productId, newStock } });
      if (ok) {
        toast.success(`Inventory updated to ${newStock} units`);
      } else {
        toast.error("Database update failed");
      }
    } catch {
      toast.error("Error saving inventory changes");
    }
  };

  const handleStatusToggle = async (productId: string, current: string) => {
    const nextStatus = current === "Active" ? "Draft" : "Active";
    setProducts((prev) =>
      prev.map((p) => (p.id === productId ? { ...p, status: nextStatus } : p)),
    );
    try {
      const ok = await updateVendorProductStatusFn({
        data: { productId, status: nextStatus as "Active" | "Draft" },
      });
      if (ok) {
        toast.success(`Product is now ${nextStatus}`);
      }
    } catch {
      toast.error("Error updating status");
    }
  };

  const handleOrderStatus = async (
    itemId: string,
    status: "Processing" | "Packed" | "Shipped" | "Delivered" | "Cancelled",
  ) => {
    setOrders((prev) =>
      prev.map((o) => (o.id === itemId ? { ...o, status } : o)),
    );
    try {
      const ok = await updateVendorOrderStatusFn({ data: { itemId, status } });
      if (ok) {
        toast.success(`Order item status set to ${status}`);
      }
    } catch {
      toast.error("Error updating order fulfillment status");
    }
  };

  const handlePublishProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const priceNum = Number(form.price);
    const mrpNum = Number(form.mrp) || priceNum;
    const stockNum = Math.max(0, Math.floor(Number(form.stock) || 0));

    if (!form.name.trim() || !priceNum || priceNum <= 0) {
      toast.error("Please enter a product name and a valid selling price");
      return;
    }
    if (mrpNum < priceNum) {
      toast.error("MRP cannot be less than the selling price");
      return;
    }

    const specsRecord = Object.fromEntries(
      form.specs
        .filter((s) => s.key.trim() && s.value.trim())
        .map((s) => [s.key.trim(), s.value.trim()]),
    );
    const finalImage = form.image.trim() || img.watch;

    startTransition(async () => {
      const slug = form.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "");
      let createdId = `${slug || "prod"}-${Math.floor(1000 + Math.random() * 9000)}`;
      let savedToDb = false;

      try {
        const res = await createVendorProductFn({
          data: {
            vendorId,
            name: form.name.trim(),
            description: form.description.trim() || form.name.trim(),
            category: form.category,
            price: priceNum,
            mrp: mrpNum,
            stock: stockNum,
            brand: form.brand.trim() || "Aurum Tech",
            image: finalImage,
            colors: form.colors,
            sizes: form.sizes,
            specs: specsRecord,
            ...(form.tag.trim() ? { tag: form.tag.trim() } : {}),
            status: form.status,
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
        name: form.name.trim(),
        brand: form.brand.trim() || "Aurum Tech",
        vendorId,
        category: form.category,
        price: priceNum,
        mrp: mrpNum,
        image: finalImage,
        rating: 5.0,
        reviews: 0,
        description: form.description.trim() || form.name.trim(),
        stock: stockNum,
        colors: form.colors.length ? form.colors : ["Obsidian"],
        ...(form.sizes.length ? { sizes: form.sizes } : {}),
        specs: Object.keys(specsRecord).length
          ? specsRecord
          : { Brand: form.brand.trim() || "Aurum Tech", Category: form.category },
        ...(form.tag.trim() ? { tag: form.tag.trim() } : {}),
      };

      // Immediately sync global storefront catalog & vendor dashboard state
      if (savedToDb) {
        const fresh = await fetchProductsFn().catch(() => []);
        useStore.getState().setCatalog(fresh.length ? fresh : [newProduct, ...useStore.getState().catalogProducts]);
        await loadDashboardData();
        toast.success("Product published to MySQL & live storefront!", { description: form.name });
      } else {
        useStore
          .getState()
          .setCatalog([newProduct, ...useStore.getState().catalogProducts]);
        setProducts((prev) => [
          {
            id: createdId,
            name: newProduct.name,
            category: newProduct.category,
            price: newProduct.price,
            mrp: newProduct.mrp,
            stock: newProduct.stock,
            status: form.status,
            skuCount: Math.max(1, form.colors.length * Math.max(1, form.sizes.length)),
            image: finalImage,
          },
          ...prev,
        ]);
        toast.success("Product published to live storefront!", {
          description: `${form.name} is now visible in Shop & Search (local session mode)`,
        });
      }

      setForm({
        name: "",
        description: "",
        category: "electronics",
        price: "",
        mrp: "",
        stock: "25",
        brand: "Aurum Tech",
        image: img.watch,
        tag: "",
        status: "Active",
        colors: ["Obsidian", "Silver"],
        sizes: [],
        specs: [{ key: "Warranty", value: "1 Year Manufacturer Warranty" }],
      });
      setTab("products");
    });
  };

  const handlePayoutRequest = async () => {
    const amount = stats.netPayable;
    if (amount <= 0) {
      toast.error("No pending earnings available for payout request");
      return;
    }
    try {
      const res = await requestVendorPayoutFn({
        data: { vendorId, amount },
      });
      if (res.success) {
        toast.success(`Payout of ${inr(amount)} submitted! (ID: ${res.payoutId})`);
        await loadDashboardData();
      } else {
        toast.error(res.error || "Failed to submit payout request");
      }
    } catch {
      toast.error("Error requesting payout");
    }
  };

  const chart = (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={salesSeries}>
        <defs>
          <linearGradient id="gr" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0" stopColor="var(--gold)" stopOpacity={0.5} />
            <stop offset="1" stopColor="var(--gold)" stopOpacity={0} />
          </linearGradient>
        </defs>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis dataKey="month" stroke="var(--muted-foreground)" fontSize={12} />
        <YAxis
          stroke="var(--muted-foreground)"
          fontSize={12}
          tickFormatter={(v) => `${v / 1000}k`}
        />
        <Tooltip formatter={(v: number) => inr(v)} />
        <Area
          type="monotone"
          dataKey="revenue"
          stroke="var(--gold-deep)"
          strokeWidth={2.5}
          fill="url(#gr)"
        />
      </AreaChart>
    </ResponsiveContainer>
  );

  if (!user || (user.role !== "vendor" && user.role !== "admin")) {
    return (
      <div className="mx-auto grid min-h-screen max-w-lg place-items-center px-4 text-center">
        <div className="w-full rounded-[2rem] border border-border bg-card p-10 shadow-luxe">
          <Store className="mx-auto h-12 w-12 text-gold-deep" />
          <h1 className="mt-4 font-display text-3xl">Seller Access Required</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            Please sign in with a verified Seller or Admin account to access the Seller Studio.
          </p>
          <div className="mt-6 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => useStore.getState().setAuthModalOpen(true)}
              className="rounded-full bg-gold-gradient px-6 py-2.5 text-sm font-bold text-navy shadow-gold"
            >
              Sign In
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
      title={`${vendorId === "aurum-tech" ? "Aurum Tech" : "Seller"} · Studio`}
      role="MySQL Seller Portal"
      items={items}
      active={tab}
      onChange={setTab}
    >
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="flex items-center justify-between">
            <div>
              <h2 className="font-display text-2xl">Store Performance</h2>
              <p className="text-xs text-muted-foreground">
                Live metrics aggregated from MySQL database (`nexora_marketplace`).
              </p>
            </div>
            <button
              onClick={() => void loadDashboardData()}
              className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:border-gold"
            >
              <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
              Refresh
            </button>
          </div>

          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              icon={CircleDollarSign}
              label="Gross Sales"
              value={inr(stats.grossSales)}
              delta="Live MySQL revenue"
            />
            <Stat
              icon={ShoppingCart}
              label="Total Orders"
              value={String(stats.totalOrders || orders.length)}
              delta="Live order stream"
            />
            <Stat
              icon={Clock}
              label="Pending Orders"
              value={String(stats.pendingOrders)}
            />
            <Stat
              icon={Package}
              label="Live Products"
              value={String(stats.totalProducts || products.length)}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <Panel title="Revenue Analytics">{chart}</Panel>
            <Panel title="Funnel & Conversion">
              <div className="space-y-4">
                {[
                  ["Store impressions", 100],
                  ["Product views", 68],
                  ["Added to cart", 24],
                  ["Orders completed", 9.2],
                ].map(([l, v]) => (
                  <div key={l as string}>
                    <div className="flex justify-between text-sm">
                      <span>{l as string}</span>
                      <b>{v}%</b>
                    </div>
                    <div className="mt-1 h-2 rounded-full bg-muted">
                      <div
                        className="h-full rounded-full bg-gold-gradient"
                        style={{ width: `${v}%` }}
                      />
                    </div>
                  </div>
                ))}
              </div>
            </Panel>
          </div>

          <div className="grid gap-6 xl:grid-cols-2">
            <Panel title="Recent Orders (MySQL `order_items`)">
              {orders.length ? (
                <table className={tableCls}>
                  <thead>
                    <tr>
                      <th>Order ID</th>
                      <th>Customer</th>
                      <th>Payable</th>
                      <th>Status</th>
                    </tr>
                  </thead>
                  <tbody>
                    {orders.slice(0, 5).map((o) => (
                      <tr key={o.id}>
                        <td className="font-medium">{o.orderId}</td>
                        <td>{o.customerName}</td>
                        <td className="font-bold text-gold-deep">{inr(o.payable)}</td>
                        <td>
                          <span className="rounded-full bg-gold/15 px-2.5 py-1 text-[10px] font-semibold text-gold-deep">
                            {o.status}
                          </span>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              ) : (
                <div className="py-8 text-center text-sm text-muted-foreground">
                  No orders recorded in MySQL yet.
                </div>
              )}
            </Panel>

            <Panel title="Top Products in Catalog">
              {products.slice(0, 4).map((p, i) => (
                <div
                  key={p.id}
                  className="flex items-center justify-between border-t border-border py-3 text-sm first:border-0"
                >
                  <span className="flex items-center gap-3">
                    <b className="text-gold-deep">#{i + 1}</b>
                    <span className="font-medium line-clamp-1">{p.name}</span>
                  </span>
                  <span className="text-muted-foreground text-xs">{p.stock} in stock</span>
                </div>
              ))}
            </Panel>
          </div>
        </div>
      )}

      {(tab === "products" || tab === "inventory") && (
        <Panel
          title={tab === "products" ? "Catalog Management" : "Real-Time Inventory"}
          action={
            <input
              value={q}
              onChange={(e) => setQ(e.target.value)}
              placeholder="Search products…"
              className="rounded-full border border-border bg-background px-4 py-2 text-sm"
            />
          }
        >
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Product Name</th>
                  <th>Category</th>
                  <th>Price</th>
                  <th>Stock (MySQL)</th>
                  <th>Status</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {products
                  .filter((p) => p.name.toLowerCase().includes(q.toLowerCase()))
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="font-medium">
                        <div className="flex items-center gap-3">
                          {p.image ? (
                            <img
                              src={p.image}
                              alt=""
                              className="h-9 w-9 rounded-lg bg-muted object-cover"
                            />
                          ) : null}
                          <div>
                            <p className="line-clamp-1">{p.name}</p>
                            <span className="text-[10px] text-muted-foreground">ID: {p.id}</span>
                          </div>
                        </div>
                      </td>
                      <td className="capitalize">{p.category}</td>
                      <td className="font-semibold">{inr(p.price)}</td>
                      <td>
                        {tab === "inventory" ? (
                          <input
                            type="number"
                            min="0"
                            value={p.stock}
                            onChange={(e) =>
                              handleStockChange(p.id, Math.max(0, Number(e.target.value)))
                            }
                            className="w-24 rounded-lg border border-border bg-background px-2.5 py-1 text-sm font-semibold text-foreground"
                          />
                        ) : (
                          <span
                            className={cn(
                              "font-semibold",
                              p.stock === 0 ? "text-sale" : p.stock < 10 ? "text-amber-500" : "text-emerald-500",
                            )}
                          >
                            {p.stock === 0 ? "Out of stock" : `${p.stock} units`}
                          </span>
                        )}
                      </td>
                      <td>
                        <button
                          onClick={() => handleStatusToggle(p.id, p.status)}
                          className={cn(
                            "rounded-full px-3 py-1 text-xs font-semibold transition",
                            p.status === "Active"
                              ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                              : "bg-muted text-muted-foreground",
                          )}
                        >
                          {p.status}
                        </button>
                      </td>
                      <td>
                        <span className="text-xs text-muted-foreground">
                          {p.skuCount || 1} SKU(s)
                        </span>
                      </td>
                    </tr>
                  ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "add" && (
        <form
          onSubmit={handlePublishProduct}
          className="grid max-w-5xl gap-6 lg:grid-cols-[1fr_320px]"
        >
          <div className="space-y-6">
            <Panel title="1. Core Product Details">
              <div className="grid gap-4 sm:grid-cols-2">
                <In
                  label="Product Name *"
                  v={form.name}
                  on={(v) => setForm({ ...form, name: v })}
                  full
                />
                <label className="text-sm sm:col-span-2">
                  <span className="mb-1 block text-muted-foreground">Description</span>
                  <textarea
                    value={form.description}
                    onChange={(e) => setForm({ ...form, description: e.target.value })}
                    rows={3}
                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm"
                    placeholder="Highlight key features, craftsmanship, materials, and what's in the box..."
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Category</span>
                  <select
                    value={form.category}
                    onChange={(e) => setForm({ ...form, category: e.target.value as CategoryId })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm capitalize"
                  >
                    {["electronics", "fashion", "home", "beauty", "mobiles", "sports", "toys", "books"].map(
                      (c) => (
                        <option key={c} value={c}>
                          {c}
                        </option>
                      ),
                    )}
                  </select>
                </label>
                <In
                  label="Brand"
                  v={form.brand}
                  on={(v) => setForm({ ...form, brand: v })}
                />
                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Badge / Tag (optional)</span>
                  <select
                    value={form.tag}
                    onChange={(e) => setForm({ ...form, tag: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm"
                  >
                    <option value="">None</option>
                    <option value="New Arrival">New Arrival</option>
                    <option value="Bestseller">Bestseller</option>
                    <option value="Limited">Limited Edition</option>
                    <option value="Eco">Eco Friendly</option>
                  </select>
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-muted-foreground">Visibility</span>
                  <select
                    value={form.status}
                    onChange={(e) => setForm({ ...form, status: e.target.value as "Active" | "Draft" })}
                    className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm"
                  >
                    <option value="Active">Active (Live in Store)</option>
                    <option value="Draft">Draft (Hidden)</option>
                  </select>
                </label>
              </div>
            </Panel>

            <Panel title="2. Pricing & Inventory">
              <div className="grid gap-4 sm:grid-cols-3">
                <In
                  label="Selling Price (₹) *"
                  v={form.price}
                  on={(v) => setForm({ ...form, price: v })}
                  type="number"
                />
                <In
                  label="MRP (₹)"
                  v={form.mrp}
                  on={(v) => setForm({ ...form, mrp: v })}
                  type="number"
                />
                <In
                  label="Stock Quantity *"
                  v={form.stock}
                  on={(v) => setForm({ ...form, stock: v })}
                  type="number"
                />
              </div>
              {Number(form.price) > 0 && (
                <div className="mt-4 flex flex-wrap gap-4 rounded-2xl bg-muted/50 px-4 py-3 text-xs">
                  <span>
                    Discount:{" "}
                    <b className="text-gold-deep">
                      {Number(form.mrp) > Number(form.price)
                        ? `${Math.round(((Number(form.mrp) - Number(form.price)) / Number(form.mrp)) * 100)}% OFF`
                        : "0%"}
                    </b>
                  </span>
                  <span>
                    Platform Fee (10%): <b>{inr(Math.round(Number(form.price) * 0.1))}</b>
                  </span>
                  <span>
                    Your Net / Unit:{" "}
                    <b className="text-emerald-600">{inr(Math.round(Number(form.price) * 0.9))}</b>
                  </span>
                </div>
              )}
            </Panel>

            <Panel title="3. Product Media">
              <div className="space-y-4">
                <div className="flex flex-wrap items-end gap-3">
                  <div className="flex-1 min-w-[220px]">
                    <In
                      label="Image URL"
                      v={form.image}
                      on={(v) => setForm({ ...form, image: v })}
                    />
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-3 text-xs font-semibold hover:bg-muted">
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
                            setForm((f) => ({ ...f, image: reader.result as string }));
                          }
                        };
                        reader.readAsDataURL(file);
                      }}
                    />
                  </label>
                </div>
                <div>
                  <p className="mb-2 text-xs text-muted-foreground">Or quick-pick a studio photo:</p>
                  <div className="flex flex-wrap gap-2">
                    {([
                      ["Watch", img.watch],
                      ["Headphones", img.headphones],
                      ["Dress", img.dress],
                      ["Sneaker", img.sneaker],
                      ["Lamp", img.lamp],
                      ["Beauty", img.beauty],
                      ["Tote", img.tote],
                      ["Camera", img.camera],
                    ] as const).map(([label, src]) => (
                      <button
                        type="button"
                        key={label}
                        onClick={() => setForm({ ...form, image: src })}
                        className={cn(
                          "flex items-center gap-1.5 rounded-xl border p-1.5 pr-2.5 text-xs transition",
                          form.image === src ? "border-gold bg-gold/10 font-semibold" : "border-border",
                        )}
                      >
                        <img src={src} alt={label} className="h-7 w-7 rounded-lg object-cover" />
                        {label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>

            <Panel title="4. Variants & Specifications">
              <div className="space-y-5">
                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Colors</p>
                  <div className="flex flex-wrap gap-2">
                    {["Obsidian", "Silver", "Gold", "Ivory", "Navy", "Emerald", "Rose"].map((c) => {
                      const active = form.colors.includes(c);
                      return (
                        <button
                          type="button"
                          key={c}
                          onClick={() =>
                            setForm({
                              ...form,
                              colors: active
                                ? form.colors.filter((x) => x !== c)
                                : [...form.colors, c],
                            })
                          }
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs transition",
                            active ? "border-navy bg-navy text-pearl" : "border-border bg-background",
                          )}
                        >
                          {c}
                        </button>
                      );
                    })}
                    <div className="flex items-center gap-1">
                      <input
                        value={customColor}
                        onChange={(e) => setCustomColor(e.target.value)}
                        placeholder="Custom color"
                        className="w-28 rounded-full border border-border bg-background px-3 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!customColor.trim()) return;
                          if (!form.colors.includes(customColor.trim())) {
                            setForm({ ...form, colors: [...form.colors, customColor.trim()] });
                          }
                          setCustomColor("");
                        }}
                        className="rounded-full bg-muted p-1.5 hover:bg-muted/80"
                        aria-label="Add color"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <p className="mb-2 text-xs font-medium text-muted-foreground">Sizes (optional)</p>
                  <div className="flex flex-wrap gap-2">
                    {["XS", "S", "M", "L", "XL", "Free Size", "UK 8", "UK 9", "256GB"].map((s) => {
                      const active = form.sizes.includes(s);
                      return (
                        <button
                          type="button"
                          key={s}
                          onClick={() =>
                            setForm({
                              ...form,
                              sizes: active
                                ? form.sizes.filter((x) => x !== s)
                                : [...form.sizes, s],
                            })
                          }
                          className={cn(
                            "rounded-full border px-3 py-1 text-xs transition",
                            active ? "border-navy bg-navy text-pearl" : "border-border bg-background",
                          )}
                        >
                          {s}
                        </button>
                      );
                    })}
                    <div className="flex items-center gap-1">
                      <input
                        value={customSize}
                        onChange={(e) => setCustomSize(e.target.value)}
                        placeholder="Custom size"
                        className="w-28 rounded-full border border-border bg-background px-3 py-1 text-xs"
                      />
                      <button
                        type="button"
                        onClick={() => {
                          if (!customSize.trim()) return;
                          if (!form.sizes.includes(customSize.trim())) {
                            setForm({ ...form, sizes: [...form.sizes, customSize.trim()] });
                          }
                          setCustomSize("");
                        }}
                        className="rounded-full bg-muted p-1.5 hover:bg-muted/80"
                        aria-label="Add size"
                      >
                        <Plus className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>

                <div>
                  <div className="mb-2 flex items-center justify-between">
                    <p className="text-xs font-medium text-muted-foreground">Specifications</p>
                    <button
                      type="button"
                      onClick={() =>
                        setForm({ ...form, specs: [...form.specs, { key: "", value: "" }] })
                      }
                      className="flex items-center gap-1 text-xs font-semibold text-gold-deep hover:underline"
                    >
                      <Plus className="h-3.5 w-3.5" /> Add spec
                    </button>
                  </div>
                  <div className="space-y-2">
                    {form.specs.map((sp, idx) => (
                      <div key={idx} className="flex gap-2">
                        <input
                          value={sp.key}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              specs: form.specs.map((x, j) =>
                                j === idx ? { ...x, key: e.target.value } : x,
                              ),
                            })
                          }
                          placeholder="e.g. Material"
                          className="w-1/3 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                        />
                        <input
                          value={sp.value}
                          onChange={(e) =>
                            setForm({
                              ...form,
                              specs: form.specs.map((x, j) =>
                                j === idx ? { ...x, value: e.target.value } : x,
                              ),
                            })
                          }
                          placeholder="e.g. Brushed Titanium"
                          className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setForm({
                              ...form,
                              specs: form.specs.filter((_, j) => j !== idx),
                            })
                          }
                          className="p-2 text-muted-foreground hover:text-sale"
                          aria-label="Remove spec"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </Panel>
          </div>

          <div className="space-y-4 lg:sticky lg:top-8 lg:h-fit">
            <Panel title="Live Storefront Preview">
              <div className="overflow-hidden rounded-2xl border border-border bg-card p-4">
                <div className="relative mb-3 overflow-hidden rounded-xl bg-muted">
                  <img
                    src={form.image || img.watch}
                    alt={form.name || "Preview"}
                    className="h-44 w-full object-contain"
                  />
                  {form.tag && (
                    <span className="absolute left-2 top-2 rounded-full bg-navy px-2.5 py-0.5 text-[10px] font-semibold text-pearl">
                      {form.tag}
                    </span>
                  )}
                  {Number(form.mrp) > Number(form.price) && Number(form.price) > 0 && (
                    <span className="absolute right-2 top-2 rounded-full bg-sale px-2 py-0.5 text-[10px] font-bold text-white">
                      -{Math.round(((Number(form.mrp) - Number(form.price)) / Number(form.mrp)) * 100)}%
                    </span>
                  )}
                </div>
                <p className="text-[11px] uppercase tracking-wider text-muted-foreground">
                  {form.brand || "Brand"} · {form.category}
                </p>
                <p className="mt-1 font-semibold text-sm line-clamp-2">
                  {form.name || "Untitled Product"}
                </p>
                <div className="mt-2 flex items-baseline gap-2">
                  <p className="font-display text-2xl text-foreground">
                    {inr(Number(form.price) || 0)}
                  </p>
                  {Number(form.mrp) > Number(form.price) && (
                    <p className="text-xs text-muted-foreground line-through">
                      {inr(Number(form.mrp))}
                    </p>
                  )}
                </div>
                <p className="mt-2 text-xs text-muted-foreground">
                  Stock: <b>{form.stock || 0}</b> · {form.colors.length} color(s)
                  {form.sizes.length > 0 ? ` · ${form.sizes.length} size(s)` : ""}
                </p>
              </div>
            </Panel>

            <button
              type="submit"
              disabled={isPending}
              className="flex w-full items-center justify-center gap-2 rounded-full bg-gold-gradient py-3.5 font-bold text-navy shadow-gold hover:opacity-90 disabled:opacity-50 transition"
            >
              <Sparkles className="h-4 w-4" />
              {isPending ? "Publishing..." : form.status === "Draft" ? "Save as Draft" : "Publish Product"}
            </button>
          </div>
        </form>
      )}

      {tab === "orders" && (
        <Panel title="Customer Orders (MySQL `order_items`)">
          {orders.length ? (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th>Order Ref</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Qty</th>
                    <th>Total</th>
                    <th>Fulfillment Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.map((o) => (
                    <tr key={o.id}>
                      <td className="font-medium text-xs">{o.orderId}</td>
                      <td>{o.customerName}</td>
                      <td>
                        <span className="font-medium line-clamp-1">{o.productName}</span>
                        {o.variant ? <span className="text-xs text-muted-foreground">({o.variant})</span> : null}
                      </td>
                      <td>{o.quantity}</td>
                      <td className="font-semibold">{inr(o.amount)}</td>
                      <td>
                        <select
                          value={o.status}
                          onChange={(e) =>
                            handleOrderStatus(
                              o.id,
                              e.target.value as "Processing" | "Packed" | "Shipped" | "Delivered" | "Cancelled",
                            )
                          }
                          className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium"
                        >
                          {["Processing", "Packed", "Shipped", "Delivered", "Cancelled"].map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
                        </select>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No orders placed for this vendor yet.
            </div>
          )}
        </Panel>
      )}

      {tab === "customers" && (
        <Panel title="Repeat Customers">
          <table className={tableCls}>
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Orders Placed</th>
                <th>City</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length ? (
                [...new Set(orders.map((o) => o.customerName))].map((c) => (
                  <tr key={c}>
                    <td className="font-semibold">{c}</td>
                    <td>{orders.filter((o) => o.customerName === c).length} orders</td>
                    <td>Ahmedabad</td>
                    <td>
                      <span className="inline-flex items-center gap-1 text-xs text-emerald-500 font-medium">
                        <CheckCircle2 className="h-3.5 w-3.5" /> Verified Buyer
                      </span>
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="text-center py-6 text-muted-foreground">
                    Customer registry will populate as orders are completed.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === "analytics" && (
        <div className="grid gap-6 xl:grid-cols-2">
          <Panel title="Gross Revenue Trend">{chart}</Panel>
          <Panel title="Monthly Orders">
            <ResponsiveContainer width="100%" height={260}>
              <BarChart data={salesSeries}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                <XAxis dataKey="month" fontSize={12} />
                <YAxis fontSize={12} />
                <Tooltip />
                <Bar dataKey="orders" fill="var(--navy)" radius={[8, 8, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </Panel>
        </div>
      )}

      {tab === "earnings" && (
        <div className="space-y-6">
          <div className="grid gap-4 sm:grid-cols-3">
            <Stat
              icon={CircleDollarSign}
              label="Gross Sales"
              value={inr(stats.grossSales)}
            />
            <Stat
              icon={Percent}
              label="Nexora Platform Commission"
              value={inr(stats.platformCommission)}
            />
            <Stat
              icon={Wallet}
              label="Net Available Balance"
              value={inr(stats.netPayable)}
              delta={`${inr(stats.totalPaidOut)} disbursed`}
            />
          </div>
          <Panel title="Commission Terms">
            <p className="text-sm text-muted-foreground leading-relaxed">
              Nexora collects a transparent platform fee on fulfilled orders to cover customer support,
              payment gateway interchange fees, and nationwide logistics infrastructure.
            </p>
          </Panel>
        </div>
      )}

      {tab === "commission" && (
        <Panel title="Commission Ledger">
          <table className={tableCls}>
            <thead>
              <tr>
                <th>Order Ref</th>
                <th>Order Gross</th>
                <th>Commission Fee</th>
                <th>Vendor Payable</th>
              </tr>
            </thead>
            <tbody>
              {orders.length ? (
                orders.map((o) => (
                  <tr key={o.id}>
                    <td>{o.orderId}</td>
                    <td>{inr(o.amount)}</td>
                    <td className="text-sale">-{inr(o.commission)}</td>
                    <td className="font-semibold text-emerald-600 dark:text-emerald-400">
                      {inr(o.payable)}
                    </td>
                  </tr>
                ))
              ) : (
                <tr>
                  <td colSpan={4} className="text-center py-6 text-muted-foreground">
                    No transactions to display.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === "payouts" && (
        <Panel
          title="Payout Requests (MySQL `vendor_payouts`)"
          action={
            <button
              onClick={handlePayoutRequest}
              className="rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-gold hover:opacity-90 transition"
            >
              Request Payout ({inr(stats.netPayable)})
            </button>
          }
        >
          {payouts.length ? (
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Payout ID</th>
                  <th>Date</th>
                  <th>Amount</th>
                  <th>Status</th>
                  <th>Reference</th>
                </tr>
              </thead>
              <tbody>
                {payouts.map((p) => (
                  <tr key={p.id}>
                    <td className="font-medium">{p.id}</td>
                    <td>{p.date}</td>
                    <td className="font-semibold">{inr(p.amount)}</td>
                    <td>
                      <span
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-semibold",
                          p.status === "Paid"
                            ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                            : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
                        )}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td className="text-xs text-muted-foreground">
                      {p.referenceId || "Bank settlement in progress"}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          ) : (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No payout requests submitted yet. Click "Request Payout" above to initiate.
            </div>
          )}
        </Panel>
      )}

      {tab === "store" && (
        <Panel title="Store Profile Settings" className="max-w-2xl">
          <div className="space-y-4">
            <In
              label="Store Name"
              v={storeProfile.name}
              on={(name) => setStoreProfile((s) => ({ ...s, name }))}
            />
            <In
              label="Tagline"
              v={storeProfile.tagline}
              on={(tagline) => setStoreProfile((s) => ({ ...s, tagline }))}
            />
            <In
              label="Story"
              v={storeProfile.story}
              on={(story) => setStoreProfile((s) => ({ ...s, story }))}
            />
            <In
              label="Registered City"
              v={storeProfile.city}
              on={(city) => setStoreProfile((s) => ({ ...s, city }))}
            />
            <button
              onClick={async () => {
                const ok = await updateVendorProfileFn({
                  data: { vendorId, ...storeProfile },
                });
                if (ok) {
                  toast.success("Store profile details synchronized with MySQL");
                } else {
                  toast.info("Store profile updated locally (MySQL offline or vendor not seeded)");
                }
              }}
              className="rounded-full bg-navy px-6 py-3 text-xs font-bold text-pearl shadow-sm hover:bg-navy/90"
            >
              Save Store Changes
            </button>
          </div>
        </Panel>
      )}

      {tab === "settings" && (
        <Panel title="Seller Studio Preferences" className="max-w-2xl">
          {["Email alerts on new customer orders", "Low inventory alerts (<10 units)", "Weekly automated payout report"].map((s) => (
            <label
              key={s}
              className="flex items-center justify-between border-t border-border py-3.5 text-sm first:border-0"
            >
              <span>{s}</span>
              <input
                type="checkbox"
                defaultChecked
                className="h-4 w-4 accent-gold"
                onChange={(e) => toast(`${s}: ${e.target.checked ? "Enabled" : "Disabled"}`)}
              />
            </label>
          ))}
        </Panel>
      )}
    </DashShell>
  );
}

function In({
  label,
  v,
  on,
  type = "text",
  full,
}: {
  label: string;
  v: string;
  on: (v: string) => void;
  type?: string;
  full?: boolean;
}) {
  return (
    <label className={cn("text-sm", full && "sm:col-span-2")}>
      <span className="mb-1 block text-muted-foreground text-xs font-medium">{label}</span>
      <input
        type={type}
        value={v}
        onChange={(e) => on(e.target.value)}
        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm"
      />
    </label>
  );
}
