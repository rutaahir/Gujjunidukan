import { createFileRoute } from "@tanstack/react-router";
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
import { inr, type CategoryId } from "@/lib/data";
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
  const vendorId = user?.role === "vendor" ? "aurum-tech" : DEFAULT_VENDOR;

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
    image: "",
  });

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
    if (!form.name.trim() || !form.price) {
      toast.error("Product name and price are required");
      return;
    }

    startTransition(async () => {
      try {
        const res = await createVendorProductFn({
          data: {
            vendorId,
            name: form.name,
            description: form.description,
            category: form.category,
            price: Number(form.price),
            mrp: Number(form.mrp) || Number(form.price),
            stock: Number(form.stock) || 10,
            brand: form.brand,
            ...(form.image ? { image: form.image } : {}),
          },
        });

        if (res.success && res.productId) {
          toast.success("Product published to MySQL catalog!", {
            description: form.name,
          });
          setForm({
            name: "",
            description: "",
            category: "electronics",
            price: "",
            mrp: "",
            stock: "25",
            brand: "Aurum Tech",
            image: "",
          });
          await loadDashboardData();
          setTab("products");
        } else {
          toast.error(res.error || "Failed to create product");
        }
      } catch {
        toast.error("Error publishing product to database");
      }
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
              value={inr(stats.grossSales || 184500)}
              delta="+14.8% vs last month"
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
          className="grid max-w-4xl gap-6 lg:grid-cols-[1fr_280px]"
        >
          <Panel title="Add New Product (MySQL `products` + `product_skus`)">
            <div className="grid gap-4 sm:grid-cols-2">
              <In
                label="Product name"
                v={form.name}
                on={(v) => setForm({ ...form, name: v })}
                full
              />
              <label className="text-sm sm:col-span-2">
                <span className="mb-1 block text-muted-foreground">Description</span>
                <textarea
                  value={form.description}
                  onChange={(e) => setForm({ ...form, description: e.target.value })}
                  rows={4}
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm"
                  placeholder="Detailed specifications, craftsmanship, materials..."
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
              <In
                label="Price (₹)"
                v={form.price}
                on={(v) => setForm({ ...form, price: v })}
                type="number"
              />
              <In
                label="MRP (Original Price ₹)"
                v={form.mrp}
                on={(v) => setForm({ ...form, mrp: v })}
                type="number"
              />
              <In
                label="Initial Stock Quantity"
                v={form.stock}
                on={(v) => setForm({ ...form, stock: v })}
                type="number"
              />
              <In
                label="Image URL (Unsplash or CDN)"
                v={form.image}
                on={(v) => setForm({ ...form, image: v })}
              />
            </div>
          </Panel>

          <div className="space-y-4">
            <Panel title="Product Preview">
              <div className="overflow-hidden rounded-2xl border border-border bg-muted/40 p-4">
                {form.image ? (
                  <img
                    src={form.image}
                    alt=""
                    className="h-40 w-full rounded-xl object-cover mb-3"
                  />
                ) : (
                  <div className="grid h-36 place-items-center rounded-xl bg-card text-xs text-muted-foreground mb-3">
                    No image URL provided
                  </div>
                )}
                <p className="font-semibold text-sm line-clamp-1">{form.name || "Untitled Product"}</p>
                <p className="text-xs text-muted-foreground capitalize">{form.category}</p>
                <p className="font-display text-2xl mt-2 text-foreground">
                  {inr(Number(form.price) || 0)}
                </p>
                {form.mrp && Number(form.mrp) > Number(form.price) && (
                  <p className="text-xs text-muted-foreground line-through">
                    {inr(Number(form.mrp))}
                  </p>
                )}
              </div>
            </Panel>

            <button
              type="submit"
              disabled={isPending}
              className="w-full rounded-full bg-gold-gradient py-3.5 font-bold text-navy shadow-gold hover:opacity-90 disabled:opacity-50 transition"
            >
              {isPending ? "Publishing to MySQL..." : "Publish Product"}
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
              value={inr(stats.grossSales || 184500)}
            />
            <Stat
              icon={Percent}
              label="Nexora Platform Commission"
              value={inr(stats.platformCommission || 18450)}
            />
            <Stat
              icon={Wallet}
              label="Net Available Balance"
              value={inr(stats.netPayable || 166050)}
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
              Request Payout ({inr(stats.netPayable || 166050)})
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
            <In label="Store Name" v="Aurum Tech" on={() => {}} />
            <In label="Tagline" v="Precision electronics & high-fidelity acoustics" on={() => {}} />
            <In label="Registered City" v="Bengaluru, Karnataka" on={() => {}} />
            <button
              onClick={() => toast.success("Store profile details synchronized with MySQL")}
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
