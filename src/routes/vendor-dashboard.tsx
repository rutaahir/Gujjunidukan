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
  Pencil,
  X,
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
import { img, resolveImg } from "@/lib/images";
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
  updateAdminProductFn,
  deleteAdminProductFn,
  fetchCategoriesFn,
  createCategoryFn,
  updateCategoryFn,
  deleteCategoryFn,
} from "@/lib/api";
import type {
  VendorStats,
  VendorOrderItem,
  VendorProductRecord,
  VendorPayoutRecord,
  VendorMonthlyMetric,
} from "@/lib/marketplace.server";

const items = [
  ["overview", LayoutDashboard, "Overview"],
  ["products", Package, "Catalog & Categories"],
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
      { title: "Seller Dashboard — Gujju ni Dukan" },
      {
        name: "description",
        content: "Manage products, orders, inventory and earnings for your Gujju ni Dukan store in real time.",
      },
      { property: "og:title", content: "Seller Dashboard — Gujju ni Dukan" },
      { property: "og:description", content: "Gujju ni Dukan seller tools backed by MySQL." },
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
  const [monthlyAnalytics, setMonthlyAnalytics] = useState<VendorMonthlyMetric[]>([]);
  const [commissionRate, setCommissionRate] = useState(10);
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState("");
  const [catalogSubTab, setCatalogSubTab] = useState<"products" | "categories">("products");
  const catalogCategories = useStore((s) => s.catalogCategories);
  const [catModal, setCatModal] = useState<{
    mode: "add" | "edit";
    id?: string;
    name: string;
    image: string;
  } | null>(null);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editProd, setEditProd] = useState<{
    id: string;
    name: string;
    price: string;
    mrp: string;
    stock: string;
    status: "Active" | "Draft" | "Archived";
  } | null>(null);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [awbDrafts, setAwbDrafts] = useState<Record<string, string>>({});
  const [prefs, setPrefs] = useState<Record<string, boolean>>({
    emailOrders: true,
    lowStock: true,
    weeklyPayout: true,
  });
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
        if (data.monthlyAnalytics) setMonthlyAnalytics(data.monthlyAnalytics);
        if (data.profile) {
          setStoreProfile({
            name: data.profile.name,
            tagline: data.profile.tagline,
            story: data.profile.story,
            city: data.profile.city,
          });
          setCommissionRate(data.profile.commissionRate);
        }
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
    try {
      const saved = localStorage.getItem(`nexora-vendor-prefs-${vendorId}`);
      if (saved) setPrefs(JSON.parse(saved) as Record<string, boolean>);
    } catch {
      // ignore storage error
    }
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
    awbNumber?: string,
  ) => {
    setOrders((prev) =>
      prev.map((o) =>
        o.id === itemId
          ? { ...o, status, ...(awbNumber ? { awbNumber } : {}) }
          : o,
      ),
    );
    try {
      const ok = await updateVendorOrderStatusFn({
        data: { itemId, status, ...(awbNumber ? { awbNumber } : {}) },
      });
      if (ok) {
        toast.success(`Order item status set to ${status}`);
        await loadDashboardData();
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

  const chartData = monthlyAnalytics.length > 0 ? monthlyAnalytics : salesSeries;

  const chart = (
    <ResponsiveContainer width="100%" height={260}>
      <AreaChart data={chartData}>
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
                Live metrics aggregated from MySQL database (`Gujju ni Dukan`).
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
            <Panel title="Fulfillment Funnel">
              <div className="space-y-4">
                {(() => {
                  const total = Math.max(1, orders.length);
                  const activeOrShipped = orders.filter(
                    (o) => o.status === "Packed" || o.status === "Shipped" || o.status === "Delivered",
                  ).length;
                  const delivered = orders.filter((o) => o.status === "Delivered").length;
                  const rows: [string, number][] = [
                    ["Orders received", orders.length > 0 ? 100 : 0],
                    ["Packed & shipped", orders.length > 0 ? Math.round((activeOrShipped / total) * 100) : 0],
                    ["Delivered", orders.length > 0 ? Math.round((delivered / total) * 100) : 0],
                    [
                      "In-stock catalog",
                      products.length > 0
                        ? Math.round((products.filter((p) => p.stock > 0).length / products.length) * 100)
                        : 0,
                    ],
                  ];
                  return rows.map(([l, v]) => (
                    <div key={l}>
                      <div className="flex justify-between text-sm">
                        <span>{l}</span>
                        <b>{v}%</b>
                      </div>
                      <div className="mt-1 h-2 rounded-full bg-muted">
                        <div
                          className="h-full rounded-full bg-gold-gradient"
                          style={{ width: `${v}%` }}
                        />
                      </div>
                    </div>
                  ));
                })()}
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

      {tab === "products" && (
        <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
          <div className="inline-flex rounded-full border border-border bg-card p-1 shadow-sm">
            {(
              [
                ["products", "Products"],
                ["categories", "Categories"],
              ] as const
            ).map(([k, label]) => (
              <button
                key={k}
                type="button"
                onClick={() => setCatalogSubTab(k)}
                className={cn(
                  "rounded-full px-5 py-2 text-xs font-semibold transition",
                  catalogSubTab === k
                    ? "bg-navy text-pearl shadow-sm"
                    : "text-muted-foreground hover:text-foreground",
                )}
              >
                {label}
              </button>
            ))}
          </div>
          {catalogSubTab === "products" ? (
            <button
              type="button"
              onClick={() => setTab("add")}
              className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-gold"
            >
              <Plus className="h-4 w-4" />
              Add Product
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setCatModal({ mode: "add", name: "", image: img.watch })}
              className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-gold"
            >
              <Plus className="h-4 w-4" />
              Add Category
            </button>
          )}
        </div>
      )}

      {tab === "products" && catalogSubTab === "categories" && (
        <Panel title="Store Categories">
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Slug / ID</th>
                  <th>Products</th>
                  <th>Actions</th>
                </tr>
              </thead>
              <tbody>
                {catalogCategories.map((cat) => (
                  <tr key={cat.id}>
                    <td className="flex items-center gap-3">
                      {cat.image && (
                        <img
                          src={resolveImg(cat.image)}
                          alt=""
                          className="h-9 w-9 rounded-lg bg-muted object-cover"
                        />
                      )}
                      <span className="font-semibold">{cat.name}</span>
                    </td>
                    <td className="font-mono text-xs text-muted-foreground">{cat.id}</td>
                    <td>{cat.productCount ?? 0}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() =>
                            setCatModal({
                              mode: "edit",
                              id: cat.id,
                              name: cat.name,
                              image: resolveImg(cat.image || img.watch),
                            })
                          }
                          aria-label="Edit category"
                          className="rounded-lg border border-border p-1.5 hover:border-gold"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const res = await deleteCategoryFn({ data: cat.id });
                            if (res.success) {
                              useStore
                                .getState()
                                .setCatalogCategories(
                                  catalogCategories.filter((x) => x.id !== cat.id),
                                );
                              toast.success(`Removed category "${cat.name}"`);
                            } else {
                              toast.error(res.error || "Could not remove category");
                            }
                          }}
                          aria-label="Remove category"
                          className="rounded-lg border border-border p-1.5 text-sale hover:bg-sale/10"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {((tab === "products" && catalogSubTab === "products") || tab === "inventory") && (
        <Panel
          title={tab === "products" ? "Catalog Management" : "Real-Time Inventory"}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {tab === "inventory" && (
                <button
                  type="button"
                  onClick={() => setLowStockOnly((v) => !v)}
                  className={cn(
                    "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                    lowStockOnly
                      ? "border-amber-500 bg-amber-500/15 text-amber-600"
                      : "border-border bg-background",
                  )}
                >
                  Low Stock (&lt;10)
                </button>
              )}
              <input
                value={q}
                onChange={(e) => setQ(e.target.value)}
                placeholder="Search products…"
                className="rounded-full border border-border bg-background px-4 py-2 text-sm"
              />
            </div>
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
                  .filter(
                    (p) =>
                      p.name.toLowerCase().includes(q.toLowerCase()) &&
                      (!lowStockOnly || tab !== "inventory" || p.stock < 10),
                  )
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="font-medium">
                        <div className="flex items-center gap-3">
                          {p.image ? (
                            <img
                              src={resolveImg(p.image)}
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
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() =>
                              setEditProd({
                                id: p.id,
                                name: p.name,
                                price: String(p.price),
                                mrp: String(p.mrp || p.price),
                                stock: String(p.stock),
                                status:
                                  p.status === "Draft" || p.status === "Archived"
                                    ? p.status
                                    : "Active",
                              })
                            }
                            aria-label="Edit product"
                            className="rounded-lg border border-border p-1.5 hover:border-gold"
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await deleteAdminProductFn({ data: p.id });
                              setProducts((prev) => prev.filter((x) => x.id !== p.id));
                              if (ok) {
                                const fresh = await fetchProductsFn().catch(() => []);
                                useStore.getState().setCatalog(fresh);
                                toast.success(`Removed "${p.name}"`);
                              } else {
                                toast.info(`Removed "${p.name}" locally`);
                              }
                            }}
                            aria-label="Delete product"
                            className="rounded-lg border border-border p-1.5 text-sale hover:bg-sale/10"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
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
                    {catalogCategories.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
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
                    Platform Fee ({commissionRate}%):{" "}
                    <b>{inr(Math.round((Number(form.price) * commissionRate) / 100))}</b>
                  </span>
                  <span>
                    Your Net / Unit:{" "}
                    <b className="text-emerald-600">
                      {inr(
                        Number(form.price) -
                          Math.round((Number(form.price) * commissionRate) / 100),
                      )}
                    </b>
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
                    src={resolveImg(form.image || img.watch)}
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
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <input
              value={orderSearch}
              onChange={(e) => setOrderSearch(e.target.value)}
              placeholder="Search order ref, customer, or product..."
              className="flex-1 min-w-[200px] max-w-sm rounded-xl border border-border bg-background px-4 py-2 text-xs"
            />
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Statuses</option>
              {["Processing", "Packed", "Shipped", "Delivered", "Cancelled"].map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>
          </div>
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
                    <th>AWB Tracking</th>
                    <th>Fulfillment Status</th>
                  </tr>
                </thead>
                <tbody>
                  {orders
                    .filter(
                      (o) =>
                        (orderStatusFilter === "all" || o.status === orderStatusFilter) &&
                        (!orderSearch.trim() ||
                          (o.orderId + " " + o.customerName + " " + o.productName)
                            .toLowerCase()
                            .includes(orderSearch.toLowerCase())),
                    )
                    .map((o) => (
                      <tr key={o.id}>
                        <td className="font-mono text-xs font-medium">{o.orderId}</td>
                        <td>
                          <p className="font-medium">{o.customerName}</p>
                          <p className="text-[10px] text-muted-foreground">{o.customerCity}</p>
                        </td>
                        <td>
                          <span className="font-medium line-clamp-1">{o.productName}</span>
                          {o.variant ? (
                            <span className="text-xs text-muted-foreground">({o.variant})</span>
                          ) : null}
                        </td>
                        <td>{o.quantity}</td>
                        <td className="font-semibold">{inr(o.amount)}</td>
                        <td>
                          <input
                            value={awbDrafts[o.id] ?? o.awbNumber ?? ""}
                            onChange={(e) =>
                              setAwbDrafts((prev) => ({ ...prev, [o.id]: e.target.value }))
                            }
                            onBlur={() => {
                              const awb = awbDrafts[o.id]?.trim();
                              if (awb && awb !== o.awbNumber) {
                                void handleOrderStatus(
                                  o.id,
                                  o.status as
                                    | "Processing"
                                    | "Packed"
                                    | "Shipped"
                                    | "Delivered"
                                    | "Cancelled",
                                  awb,
                                );
                              }
                            }}
                            placeholder="AWB #"
                            className="w-28 rounded-lg border border-border bg-background px-2 py-1 text-xs"
                          />
                        </td>
                        <td>
                          <select
                            value={o.status}
                            onChange={(e) =>
                              handleOrderStatus(
                                o.id,
                                e.target.value as
                                  | "Processing"
                                  | "Packed"
                                  | "Shipped"
                                  | "Delivered"
                                  | "Cancelled",
                                awbDrafts[o.id]?.trim() || o.awbNumber || undefined,
                              )
                            }
                            className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium"
                          >
                            {["Processing", "Packed", "Shipped", "Delivered", "Cancelled"].map(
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
                <th>Total Spend</th>
                <th>City</th>
                <th>Status</th>
              </tr>
            </thead>
            <tbody>
              {orders.length ? (
                [...new Set(orders.map((o) => o.customerName))].map((c) => {
                  const custOrders = orders.filter((o) => o.customerName === c);
                  const spend = custOrders.reduce((acc, o) => acc + o.amount, 0);
                  const city = custOrders[0]?.customerCity || "India";
                  return (
                    <tr key={c}>
                      <td className="font-semibold">{c}</td>
                      <td>{custOrders.length} orders</td>
                      <td className="font-semibold text-gold-deep">{inr(spend)}</td>
                      <td>{city}</td>
                      <td>
                        <span className="inline-flex items-center gap-1 text-xs text-emerald-500 font-medium">
                          <CheckCircle2 className="h-3.5 w-3.5" /> Verified Buyer
                        </span>
                      </td>
                    </tr>
                  );
                })
              ) : (
                <tr>
                  <td colSpan={5} className="text-center py-6 text-muted-foreground">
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
              <BarChart data={chartData}>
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
              label="Gujju ni Dukan Platform Commission"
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
              Gujju ni Dukan collects a transparent platform fee on fulfilled orders to cover customer support,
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
              disabled={stats.netPayable <= 0}
              className="rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-gold hover:opacity-90 disabled:opacity-40 transition"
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
          {(
            [
              ["emailOrders", "Email alerts on new customer orders"],
              ["lowStock", "Low inventory alerts (<10 units)"],
              ["weeklyPayout", "Weekly automated payout report"],
            ] as const
          ).map(([key, label]) => (
            <label
              key={key}
              className="flex items-center justify-between border-t border-border py-3.5 text-sm first:border-0"
            >
              <span>{label}</span>
              <input
                type="checkbox"
                checked={prefs[key] ?? true}
                className="h-4 w-4 accent-gold"
                onChange={(e) => {
                  const next = { ...prefs, [key]: e.target.checked };
                  setPrefs(next);
                  try {
                    localStorage.setItem(`nexora-vendor-prefs-${vendorId}`, JSON.stringify(next));
                  } catch {
                    // ignore
                  }
                  toast(`${label}: ${e.target.checked ? "Enabled" : "Disabled"}`);
                }}
              />
            </label>
          ))}
        </Panel>
      )}

      {editProd && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-navy/50 p-4 backdrop-blur-sm"
          onClick={() => setEditProd(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-card p-6 shadow-luxe"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-2xl">Edit Product</h3>
              <button onClick={() => setEditProd(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                const ok = await updateAdminProductFn({
                  data: {
                    productId: editProd.id,
                    name: editProd.name,
                    price: Number(editProd.price),
                    mrp: Number(editProd.mrp) || Number(editProd.price),
                    stock: Number(editProd.stock),
                    status: editProd.status,
                  },
                });
                setProducts((prev) =>
                  prev.map((x) =>
                    x.id === editProd.id
                      ? {
                          ...x,
                          name: editProd.name,
                          price: Number(editProd.price),
                          mrp: Number(editProd.mrp) || Number(editProd.price),
                          stock: Number(editProd.stock),
                          status: editProd.status,
                        }
                      : x,
                  ),
                );
                if (ok) {
                  const fresh = await fetchProductsFn().catch(() => []);
                  if (fresh.length) useStore.getState().setCatalog(fresh);
                  toast.success("Product updated in MySQL!");
                } else {
                  toast.info("Product updated locally");
                }
                setEditProd(null);
              }}
              className="space-y-3"
            >
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Name</span>
                <input
                  required
                  value={editProd.name}
                  onChange={(e) => setEditProd({ ...editProd, name: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1 block text-muted-foreground">Price (₹)</span>
                  <input
                    required
                    type="number"
                    min={1}
                    value={editProd.price}
                    onChange={(e) => setEditProd({ ...editProd, price: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-muted-foreground">MRP (₹)</span>
                  <input
                    required
                    type="number"
                    min={1}
                    value={editProd.mrp}
                    onChange={(e) => setEditProd({ ...editProd, mrp: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1 block text-muted-foreground">Stock</span>
                  <input
                    required
                    type="number"
                    min={0}
                    value={editProd.stock}
                    onChange={(e) => setEditProd({ ...editProd, stock: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-muted-foreground">Status</span>
                  <select
                    value={editProd.status}
                    onChange={(e) =>
                      setEditProd({
                        ...editProd,
                        status: e.target.value as "Active" | "Draft" | "Archived",
                      })
                    }
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  >
                    <option value="Active">Active</option>
                    <option value="Draft">Draft</option>
                    <option value="Archived">Archived</option>
                  </select>
                </label>
              </div>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setEditProd(null)}
                  className="rounded-full border border-border px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-gold"
                >
                  Save Changes
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
      {catModal && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-navy/50 p-4 backdrop-blur-sm"
          onClick={() => setCatModal(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md rounded-3xl bg-card p-6 shadow-luxe"
          >
            <div className="mb-4 flex items-center justify-between">
              <h3 className="font-display text-2xl">
                {catModal.mode === "add" ? "Add Category" : "Edit Category"}
              </h3>
              <button onClick={() => setCatModal(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!catModal.name.trim()) return;
                if (catModal.mode === "add") {
                  const res = await createCategoryFn({
                    data: { name: catModal.name.trim(), image: catModal.image.trim() },
                  });
                  if (res.success && res.category) {
                    const fresh = await fetchCategoriesFn().catch(() => []);
                    if (fresh.length) {
                      useStore.getState().setCatalogCategories(
                        fresh.map((c) => ({
                          id: c.id,
                          name: c.name,
                          image: resolveImg(c.image || img.watch),
                          commissionRate: c.commissionRate,
                          displayOrder: c.displayOrder,
                          productCount: c.productCount,
                        })),
                      );
                    }
                    toast.success(`Category "${catModal.name}" added!`);
                  } else {
                    const slug = catModal.name
                      .trim()
                      .toLowerCase()
                      .replace(/[^a-z0-9]+/g, "-")
                      .replace(/(^-|-$)/g, "");
                    useStore.getState().setCatalogCategories([
                      ...catalogCategories,
                      {
                        id: slug || `cat-${Date.now()}`,
                        name: catModal.name.trim(),
                        image: resolveImg(catModal.image.trim() || img.watch),
                        productCount: 0,
                      },
                    ]);
                    toast.info(`Category "${catModal.name}" added locally`);
                  }
                } else if (catModal.id) {
                  const ok = await updateCategoryFn({
                    data: {
                      id: catModal.id,
                      name: catModal.name.trim(),
                      image: catModal.image.trim(),
                    },
                  });
                  if (ok) {
                    const fresh = await fetchCategoriesFn().catch(() => []);
                    if (fresh.length) {
                      useStore.getState().setCatalogCategories(
                        fresh.map((c) => ({
                          id: c.id,
                          name: c.name,
                          image: resolveImg(c.image || img.watch),
                          commissionRate: c.commissionRate,
                          displayOrder: c.displayOrder,
                          productCount: c.productCount,
                        })),
                      );
                    }
                    toast.success(`Category "${catModal.name}" updated!`);
                  } else {
                    useStore.getState().setCatalogCategories(
                      catalogCategories.map((c) =>
                        c.id === catModal.id
                          ? {
                              ...c,
                              name: catModal.name.trim(),
                              image: catModal.image.trim() || c.image,
                            }
                          : c,
                      ),
                    );
                    toast.info(`Category "${catModal.name}" updated locally`);
                  }
                }
                setCatModal(null);
              }}
              className="space-y-3"
            >
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Category Name *</span>
                <input
                  required
                  value={catModal.name}
                  onChange={(e) => setCatModal({ ...catModal, name: e.target.value })}
                  placeholder="e.g. Footwear"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Image URL</span>
                <input
                  value={catModal.image}
                  onChange={(e) => setCatModal({ ...catModal, image: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <div className="flex justify-end gap-2 pt-3">
                <button
                  type="button"
                  onClick={() => setCatModal(null)}
                  className="rounded-full border border-border px-4 py-2 text-xs font-semibold"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-gold"
                >
                  {catModal.mode === "add" ? "Create Category" : "Save Category"}
                </button>
              </div>
            </form>
          </div>
        </div>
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
