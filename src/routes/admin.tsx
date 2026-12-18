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
  Pencil,
  Trash2,
  Search,
  Eye,
  Zap,
  ArrowRight,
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
import {
  categories,
  discount,
  inr,
  products as seedProducts,
  type CategoryId,
  type Product,
} from "@/lib/data";
import { img, resolveImg } from "@/lib/images";
import { demoOrders, salesSeries } from "@/lib/demo";
import { COUPONS, commissionFor } from "@/lib/pricing";
import { useStore, type FlashSaleConfig, type PromoBanner } from "@/lib/store";
import { useCountdown } from "@/lib/use-countdown";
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
  updateAdminProductFn,
  deleteAdminProductFn,
  getAdminOrderDetailsFn,
  updateAdminPaymentStatusFn,
  createCouponFn,
  deleteCouponFn,
  updateCustomerStatusFn,
  updateCustomerTierFn,
  rejectVendorPayoutFn,
  updateCategoryCommissionFn,
  createCategoryFn,
  updateCategoryFn,
  deleteCategoryFn,
  fetchCategoriesFn,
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
  AdminCategoryRecord,
  AdminMonthlyRevenue,
  AdminOrderItemDetail,
} from "@/lib/marketplace.server";

const items = [
  ["overview", LayoutDashboard, "Overview"],
  ["customers", Users, "Customers"],
  ["vendors", Store, "Vendors"],
  ["approval", ShieldCheck, "Vendor Approval"],
  ["products", Package, "Catalog & Categories"],
  ["orders", ShoppingCart, "Orders"],
  ["payments", CreditCard, "Payments"],
  ["commission", Percent, "Commission"],
  ["payouts", Wallet, "Payouts"],
  ["coupons", Tag, "Coupons"],
  ["banners", Megaphone, "Banners & Ads"],
  ["flash-sale", Zap, "Flash Sale"],
] as const;
type K = (typeof items)[number][0];

export const Route = createFileRoute("/admin")({
  head: () => ({
    meta: [
      { title: "Admin Console — Gujju ni Dukan" },
      {
        name: "description",
        content: "Gujju ni Dukan Platform control panel: vendors, commission, revenue and payouts.",
      },
      { property: "og:title", content: "Admin Console — Gujju ni Dukan" },
      { property: "og:description", content: "Gujju ni Dukan Platform controls." },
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
  const {
    setCommission,
    addPromoBanner,
    updatePromoBanner,
    deletePromoBanner,
    resetPromoBanners,
    updateFlashSale,
    resetFlashSale,
  } = useStore.getState();
  const promoBanners = useStore((s) => s.promoBanners);
  const flashSale = useStore((s) => s.flashSale);
  const [flashDraft, setFlashDraft] = useState<FlashSaleConfig>(flashSale);
  const [flashProdSearch, setFlashProdSearch] = useState("");
  const previewTimer = useCountdown(flashDraft.endsAt);
  useEffect(() => {
    setFlashDraft(flashSale);
  }, [flashSale]);
  const [editingBannerId, setEditingBannerId] = useState<string | null>(null);
  const emptyBannerForm = {
    title: "",
    subtitle: "",
    image: img.bannerPhone,
    ctaText: "Shop Now",
    showButton: true,
    redirectUrl: "/deals",
    dark: true,
    active: true,
  };
  const [bannerForm, setBannerForm] = useState(emptyBannerForm);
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
  const catalogCategories = useStore((s) => s.catalogCategories);
  const localUsers = useStore((s) => s.localUsers);
  const localOrders = useStore((s) => s.orders);

  const displayCustomers: AdminCustomerRecord[] =
    customers.length > 0
      ? customers
      : localUsers
          .filter((u) => u.role === "customer")
          .map((u) => ({
            id: u.id,
            name: u.fullName,
            email: u.email,
            phone: u.phone,
            tier: u.tier,
            status: "active" as const,
            points: u.points,
            ordersCount: u.id === "usr_demo_01" ? localOrders.length : 0,
            totalSpent:
              u.id === "usr_demo_01"
                ? localOrders.reduce((acc, o) => acc + o.total, 0)
                : 0,
          }));

  const [addOpen, setAddOpen] = useState(false);
  const [savingProduct, setSavingProduct] = useState(false);
  const [prodForm, setProdForm] = useState({
    vendorId: "nexora",
    name: "",
    brand: "Gujju ni Dukan Originals",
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
  const [dbCategories, setDbCategories] = useState<AdminCategoryRecord[]>([]);
  const [monthlyRevenue, setMonthlyRevenue] = useState<AdminMonthlyRevenue[]>([]);

  const [custSearch, setCustSearch] = useState("");
  const [prodSearch, setProdSearch] = useState("");
  const [prodCatFilter, setProdCatFilter] = useState("all");
  const [catalogSubTab, setCatalogSubTab] = useState<"products" | "categories">("products");
  const [catSearch, setCatSearch] = useState("");
  const [catModal, setCatModal] = useState<{
    mode: "add" | "edit";
    id?: string;
    name: string;
    image: string;
    commissionRate: string;
    displayOrder: string;
  } | null>(null);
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
  const [detailOrder, setDetailOrder] = useState<AdminOrderRecord | null>(null);
  const [detailItems, setDetailItems] = useState<AdminOrderItemDetail[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: "",
    pct: "15",
    minSpend: "1000",
    label: "",
    expiresAt: "",
  });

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
        if (res.categories.length > 0) setDbCategories(res.categories);
        if (res.monthlyRevenue.length > 0) setMonthlyRevenue(res.monthlyRevenue);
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
          brand: prodForm.brand.trim() || "Gujju ni Dukan Originals",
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
      brand: prodForm.brand.trim() || "Gujju ni Dukan Originals",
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
        Brand: prodForm.brand.trim() || "Gujju ni Dukan Originals",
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
      brand: "Gujju ni Dukan Originals",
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
      title="Gujju ni Dukan · Platform Control"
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
              value={String(stats.totalCustomers || displayCustomers.length)}
              delta={customers.length > 0 ? "Real MySQL Accounts" : "Local Session Accounts"}
            />
          </div>

          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <Panel title="Marketplace Revenue Analytics">
              <ResponsiveContainer width="100%" height={260}>
                <AreaChart
                  data={
                    monthlyRevenue.length > 0
                      ? monthlyRevenue
                      : salesSeries.map((s) => ({ ...s, revenue: s.revenue * 6 }))
                  }
                >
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
        <Panel
          title={
            customers.length > 0
              ? "Customer Accounts (MySQL `users`)"
              : "Customer Accounts (Local Session Mode)"
          }
        >
          <div className="mb-4 flex items-center gap-2">
            <div className="relative flex-1 max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={custSearch}
                onChange={(e) => setCustSearch(e.target.value)}
                placeholder="Search customer by name or email..."
                className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-xs"
              />
            </div>
          </div>
          <table className={tableCls}>
            <thead>
              <tr>
                <th>Customer Name</th>
                <th>Email</th>
                <th>Tier</th>
                <th>Status</th>
                <th>Points</th>
                <th>Orders</th>
                <th>Total Spent</th>
                <th>Action</th>
              </tr>
            </thead>
            <tbody>
              {displayCustomers
                .filter(
                  (c) =>
                    !custSearch.trim() ||
                    (c.name + " " + c.email).toLowerCase().includes(custSearch.toLowerCase()),
                )
                .map((c) => (
                  <tr key={c.id}>
                    <td className="font-semibold">{c.name}</td>
                    <td>{c.email}</td>
                    <td>
                      <select
                        value={c.tier}
                        onChange={async (e) => {
                          const nextTier = e.target.value as
                            | "Standard"
                            | "Silver"
                            | "Gold"
                            | "Platinum";
                          const ok = await updateCustomerTierFn({
                            data: { userId: c.id, tier: nextTier },
                          });
                          setCustomers((prev) =>
                            prev.map((x) => (x.id === c.id ? { ...x, tier: nextTier } : x)),
                          );
                          toast.success(
                            ok
                              ? `${c.name} tier updated to ${nextTier}`
                              : `${c.name} tier updated locally`,
                          );
                        }}
                        className="rounded-lg border border-border bg-background px-2 py-1 text-xs font-semibold"
                      >
                        {(["Standard", "Silver", "Gold", "Platinum"] as const).map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </td>
                    <td>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                          c.status === "banned"
                            ? "bg-sale/15 text-sale"
                            : "bg-emerald-500/15 text-emerald-600",
                        )}
                      >
                        {c.status || "active"}
                      </span>
                    </td>
                    <td className="font-mono text-xs">{c.points} pts</td>
                    <td>{c.ordersCount}</td>
                    <td className="font-semibold text-gold-deep">{inr(c.totalSpent)}</td>
                    <td>
                      <button
                        onClick={async () => {
                          const nextStatus = c.status === "banned" ? "active" : "banned";
                          const ok = await updateCustomerStatusFn({
                            data: { userId: c.id, status: nextStatus },
                          });
                          setCustomers((prev) =>
                            prev.map((x) => (x.id === c.id ? { ...x, status: nextStatus } : x)),
                          );
                          toast.success(
                            ok
                              ? `${c.name} is now ${nextStatus}`
                              : `${c.name} marked ${nextStatus} locally`,
                          );
                        }}
                        className={cn(
                          "rounded-full px-3 py-1 text-xs font-semibold",
                          c.status === "banned"
                            ? "bg-emerald-500/15 text-emerald-600"
                            : "bg-sale/10 text-sale hover:bg-sale/20",
                        )}
                      >
                        {c.status === "banned" ? "Activate" : "Ban"}
                      </button>
                    </td>
                  </tr>
                ))}
              {displayCustomers.length === 0 && (
                <tr>
                  <td colSpan={8} className="py-8 text-center text-sm text-muted-foreground">
                    No customer accounts registered yet.
                  </td>
                </tr>
              )}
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
                            : p.status === "Rejected"
                              ? "bg-sale/15 text-sale"
                              : "bg-amber-500/15 text-amber-600",
                        )}
                      >
                        {p.status}
                      </span>
                    </td>
                    <td>
                      {p.status === "Requested" || p.status === "Processing" ? (
                        <div className="flex items-center gap-2">
                          <button
                            onClick={() => handleReleasePayout(p.id, p.vendorName, p.amount)}
                            className="rounded-full bg-gold-gradient px-3.5 py-1 text-xs font-bold text-navy shadow-gold hover:opacity-90 transition"
                          >
                            Disburse
                          </button>
                          <button
                            onClick={async () => {
                              const ok = await rejectVendorPayoutFn({ data: p.id });
                              if (ok) {
                                setPayouts((prev) =>
                                  prev.map((x) =>
                                    x.id === p.id ? { ...x, status: "Rejected" } : x,
                                  ),
                                );
                                toast.success(`Payout ${p.id} rejected`);
                              } else {
                                toast.error("Could not reject payout");
                              }
                            }}
                            className="rounded-full border border-sale/40 px-3 py-1 text-xs font-semibold text-sale hover:bg-sale/10"
                          >
                            Reject
                          </button>
                        </div>
                      ) : (
                        <span className="text-xs text-muted-foreground">
                          {p.referenceId || p.status}
                        </span>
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
        <div className="space-y-6">
          <Panel title="Default Marketplace Commission">
            <div className="max-w-xl">
              <div className="flex flex-wrap items-center gap-4 p-4 rounded-2xl border border-border bg-card">
                <div className="flex-1">
                  <p className="font-semibold text-sm">Default Marketplace Commission</p>
                  <p className="text-xs text-muted-foreground">
                    Applied to unclassified products
                  </p>
                </div>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={draft.defaultRate}
                    onChange={(e) =>
                      setDraft({
                        ...draft,
                        defaultRate: Math.max(0, Math.min(50, Number(e.target.value))),
                      })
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

          <Panel title="Category Commission Rules (MySQL `categories`)">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Category</th>
                  <th>Commission Rate (%)</th>
                </tr>
              </thead>
              <tbody>
                {(dbCategories.length > 0
                  ? dbCategories
                  : categories.map((c) => ({ id: c.id, name: c.name, commissionRate: 10 }))
                ).map((cat) => (
                  <tr key={cat.id}>
                    <td className="font-medium capitalize">{cat.name}</td>
                    <td>
                      <div className="flex items-center gap-2">
                        <input
                          type="number"
                          min={0}
                          max={50}
                          defaultValue={cat.commissionRate}
                          onBlur={async (e) => {
                            const rate = Math.max(0, Math.min(50, Number(e.target.value)));
                            const ok = await updateCategoryCommissionFn({
                              data: { categoryId: cat.id, commissionRate: rate },
                            });
                            toast.success(
                              ok
                                ? `${cat.name} commission saved (${rate}%)`
                                : `${cat.name} rate updated locally`,
                            );
                          }}
                          className="w-20 rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold"
                        />
                        <span className="text-xs text-muted-foreground">%</span>
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </Panel>
        </div>
      )}

      {tab === "orders" && (
        <Panel title="Master Orders (MySQL `orders` & `order_items`)">
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[200px] max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={orderSearch}
                onChange={(e) => setOrderSearch(e.target.value)}
                placeholder="Search order ID or customer..."
                className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-xs"
              />
            </div>
            <select
              value={orderStatusFilter}
              onChange={(e) => setOrderStatusFilter(e.target.value)}
              className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium"
            >
              <option value="all">All Statuses</option>
              {(["Processing", "Shipped", "Out for delivery", "Delivered", "Cancelled"] as const).map(
                (s) => (
                  <option key={s} value={s}>
                    {s}
                  </option>
                ),
              )}
            </select>
          </div>
          <OrderTable
            rows={rows.filter(
              (r) =>
                (orderStatusFilter === "all" || r.status === orderStatusFilter) &&
                (!orderSearch.trim() ||
                  (r.id + " " + r.customer).toLowerCase().includes(orderSearch.toLowerCase())),
            )}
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
            onViewDetails={async (orderId) => {
              const found = dbOrders.find((o) => o.id === orderId) || null;
              setDetailOrder(found);
              setLoadingDetail(true);
              const items = await getAdminOrderDetailsFn({ data: orderId }).catch(() => []);
              setDetailItems(items);
              setLoadingDetail(false);
            }}
          />
        </Panel>
      )}

      {tab === "payments" && (
        <Panel title="Payments & Refunds Ledger (MySQL `orders`)">
          <div className="overflow-x-auto">
            <table className={tableCls}>
              <thead>
                <tr>
                  <th>Order ID</th>
                  <th>Customer</th>
                  <th>Method</th>
                  <th>Amount</th>
                  <th>Commission</th>
                  <th>Payment Status</th>
                </tr>
              </thead>
              <tbody>
                {(dbOrders.length > 0
                  ? dbOrders
                  : rows.map((r) => ({
                      id: r.id,
                      customer: r.customer,
                      vendorId: r.vendorId,
                      category: r.category,
                      total: r.amount,
                      commission: r.commission,
                      status: r.status,
                      paymentMethod: "card",
                      paymentStatus: "Paid",
                      deliveryAddress: "",
                      itemsCount: 1,
                      date: "date" in r ? r.date : new Date().toISOString().slice(0, 10),
                    }))
                ).map((o) => (
                  <tr key={o.id}>
                    <td className="font-mono text-xs font-semibold">{o.id}</td>
                    <td>{o.customer}</td>
                    <td className="uppercase text-xs font-semibold">{o.paymentMethod}</td>
                    <td className="font-bold">{inr(o.total)}</td>
                    <td className="text-gold-deep font-semibold">{inr(o.commission)}</td>
                    <td>
                      <select
                        value={o.paymentStatus}
                        onChange={async (e) => {
                          const next = e.target.value as "Pending" | "Paid" | "Failed" | "Refunded";
                          const ok = await updateAdminPaymentStatusFn({
                            data: { orderId: o.id, paymentStatus: next },
                          });
                          setDbOrders((prev) =>
                            prev.map((x) => (x.id === o.id ? { ...x, paymentStatus: next } : x)),
                          );
                          toast.success(
                            ok
                              ? `Payment ${o.id} marked ${next}`
                              : `Payment ${o.id} updated locally`,
                          );
                        }}
                        className="rounded-lg border border-border bg-background px-2.5 py-1 text-xs font-semibold"
                      >
                        {(["Pending", "Paid", "Failed", "Refunded"] as const).map((ps) => (
                          <option key={ps} value={ps}>
                            {ps}
                          </option>
                        ))}
                      </select>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Panel>
      )}

      {tab === "products" && (
        <div className="space-y-4">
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
            <Panel title="Global Catalog — Products">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-2 flex-1">
                  <div className="relative min-w-[200px] max-w-xs flex-1">
                    <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={prodSearch}
                      onChange={(e) => setProdSearch(e.target.value)}
                      placeholder="Search products..."
                      className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-xs"
                    />
                  </div>
                  <select
                    value={prodCatFilter}
                    onChange={(e) => setProdCatFilter(e.target.value)}
                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium capitalize"
                  >
                    <option value="all">All Categories</option>
                    {(dbCategories.length > 0 ? dbCategories : catalogCategories).map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>
                </div>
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
                    <th>Status</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(dbProducts.length > 0
                    ? dbProducts
                    : catalogProducts.length > 0
                      ? catalogProducts
                      : seedProducts
                  )
                    .filter(
                      (p) =>
                        (prodCatFilter === "all" || p.category === prodCatFilter) &&
                        (!prodSearch.trim() ||
                          p.name.toLowerCase().includes(prodSearch.toLowerCase())),
                    )
                    .map((p) => {
                      const pStatus = "status" in p ? String(p.status) : "Active";
                      const pMrp = "mrp" in p && p.mrp ? Number(p.mrp) : p.price;
                      return (
                        <tr key={p.id}>
                          <td className="flex items-center gap-3">
                            {p.image && (
                              <img
                                src={resolveImg(p.image)}
                                alt=""
                                className="h-9 w-9 rounded-lg bg-muted object-contain"
                              />
                            )}
                            <span className="font-medium line-clamp-1">{p.name}</span>
                          </td>
                          <td className="capitalize">{p.category}</td>
                          <td className="font-semibold">{inr(p.price)}</td>
                          <td>{p.stock} units</td>
                          <td>
                            <span
                              className={cn(
                                "rounded-full px-2.5 py-0.5 text-xs font-semibold",
                                pStatus === "Active"
                                  ? "bg-emerald-500/15 text-emerald-600"
                                  : "bg-amber-500/15 text-amber-600",
                              )}
                            >
                              {pStatus}
                            </span>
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
                                    mrp: String(pMrp),
                                    stock: String(p.stock),
                                    status:
                                      pStatus === "Draft" || pStatus === "Archived"
                                        ? pStatus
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
                                  if (ok) {
                                    setDbProducts((prev) => prev.filter((x) => x.id !== p.id));
                                    const fresh = await fetchProductsFn().catch(() => []);
                                    useStore.getState().setCatalog(fresh);
                                    toast.success(`Removed "${p.name}"`);
                                  } else {
                                    useStore
                                      .getState()
                                      .setCatalog(catalogProducts.filter((x) => x.id !== p.id));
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
                      );
                    })}
                </tbody>
              </table>
            </Panel>
          ) : (
            <Panel title="Global Catalog — Categories">
              <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                <div className="relative min-w-[200px] max-w-xs flex-1">
                  <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={catSearch}
                    onChange={(e) => setCatSearch(e.target.value)}
                    placeholder="Search categories..."
                    className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-xs"
                  />
                </div>
                <button
                  type="button"
                  onClick={() =>
                    setCatModal({
                      mode: "add",
                      name: "",
                      image: img.watch,
                      commissionRate: "10",
                      displayOrder: "0",
                    })
                  }
                  className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-5 py-2.5 text-xs font-bold text-navy shadow-gold transition hover:opacity-90"
                >
                  <Plus className="h-4 w-4" />
                  Add Category
                </button>
              </div>
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th>Category</th>
                    <th>Slug / ID</th>
                    <th>Commission</th>
                    <th>Order</th>
                    <th>Products</th>
                    <th>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {(dbCategories.length > 0
                    ? dbCategories
                    : catalogCategories.map((c) => ({
                        id: c.id,
                        name: c.name,
                        slug: c.id,
                        image: c.image,
                        commissionRate: c.commissionRate ?? 10,
                        displayOrder: c.displayOrder ?? 0,
                        productCount: c.productCount ?? 0,
                      }))
                  )
                    .filter(
                      (c) =>
                        !catSearch.trim() ||
                        c.name.toLowerCase().includes(catSearch.toLowerCase()),
                    )
                    .map((cat) => (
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
                        <td>{cat.commissionRate}%</td>
                        <td>{cat.displayOrder}</td>
                        <td>{cat.productCount}</td>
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
                                  commissionRate: String(cat.commissionRate),
                                  displayOrder: String(cat.displayOrder),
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
                                  const next = dbCategories.filter((x) => x.id !== cat.id);
                                  setDbCategories(next);
                                  useStore.getState().setCatalogCategories(
                                    next.map((c) => ({
                                      id: c.id,
                                      name: c.name,
                                      image: resolveImg(c.image || img.watch),
                                      commissionRate: c.commissionRate,
                                      displayOrder: c.displayOrder,
                                      productCount: c.productCount,
                                    })),
                                  );
                                  toast.success(`Removed category "${cat.name}"`);
                                } else {
                                  if (dbCategories.length === 0) {
                                    useStore.getState().setCatalogCategories(
                                      catalogCategories.filter((x) => x.id !== cat.id),
                                    );
                                    toast.info(`Removed "${cat.name}" locally`);
                                  } else {
                                    toast.error(res.error || "Could not delete category");
                                  }
                                }
                              }}
                              aria-label="Delete category"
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
            </Panel>
          )}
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
                const commissionRate = Math.max(0, Math.min(50, Number(catModal.commissionRate) || 10));
                const displayOrder = Math.max(0, Number(catModal.displayOrder) || 0);

                if (catModal.mode === "add") {
                  const res = await createCategoryFn({
                    data: {
                      name: catModal.name.trim(),
                      image: catModal.image.trim(),
                      commissionRate,
                      displayOrder,
                    },
                  });
                  if (res.success && res.category) {
                    const fresh = await fetchCategoriesFn().catch(() => []);
                    if (fresh.length) {
                      setDbCategories(fresh);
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
                    toast.success(`Category "${catModal.name}" added to MySQL!`);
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
                        commissionRate,
                        displayOrder,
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
                      commissionRate,
                      displayOrder,
                    },
                  });
                  if (ok) {
                    const fresh = await fetchCategoriesFn().catch(() => []);
                    if (fresh.length) {
                      setDbCategories(fresh);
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
                              commissionRate,
                              displayOrder,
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
                  placeholder="e.g. Watches & Jewellery"
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <div className="grid grid-cols-2 gap-3">
                <label className="block text-sm">
                  <span className="mb-1 block text-muted-foreground">Commission (%)</span>
                  <input
                    type="number"
                    min={0}
                    max={50}
                    value={catModal.commissionRate}
                    onChange={(e) => setCatModal({ ...catModal, commissionRate: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
                <label className="block text-sm">
                  <span className="mb-1 block text-muted-foreground">Display Order</span>
                  <input
                    type="number"
                    min={0}
                    value={catModal.displayOrder}
                    onChange={(e) => setCatModal({ ...catModal, displayOrder: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="block text-sm">
                <span className="mb-1 block text-muted-foreground">Image URL</span>
                <input
                  value={catModal.image}
                  onChange={(e) => setCatModal({ ...catModal, image: e.target.value })}
                  className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                />
              </label>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ["Watch", img.watch],
                  ["Dress", img.dress],
                  ["Headphones", img.headphones],
                  ["Lamp", img.lamp],
                  ["Beauty", img.beauty],
                  ["Sneaker", img.sneaker],
                ] as const).map(([label, src]) => (
                  <button
                    type="button"
                    key={label}
                    onClick={() => setCatModal({ ...catModal, image: src })}
                    className={cn(
                      "flex items-center gap-1 rounded-lg border p-1 pr-2 text-[11px]",
                      catModal.image === src ? "border-gold bg-gold/10 font-semibold" : "border-border",
                    )}
                  >
                    <img src={src} alt={label} className="h-5 w-5 rounded object-cover" />
                    {label}
                  </button>
                ))}
              </div>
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
                if (ok) {
                  await loadAdminData();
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

      {detailOrder && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-navy/50 p-4 backdrop-blur-sm"
          onClick={() => setDetailOrder(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-xl rounded-3xl bg-card p-6 shadow-luxe"
          >
            <div className="mb-4 flex items-center justify-between border-b border-border pb-3">
              <div>
                <h3 className="font-display text-2xl">Order {detailOrder.id}</h3>
                <p className="text-xs text-muted-foreground">
                  {detailOrder.customer} · {detailOrder.date}
                </p>
              </div>
              <button onClick={() => setDetailOrder(null)} aria-label="Close">
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="mb-4 grid grid-cols-2 gap-3 rounded-2xl bg-muted/40 p-3 text-xs">
              <div>
                <p className="text-muted-foreground">Delivery Address</p>
                <p className="font-semibold">{detailOrder.deliveryAddress || "N/A"}</p>
              </div>
              <div>
                <p className="text-muted-foreground">Payment</p>
                <p className="font-semibold uppercase">
                  {detailOrder.paymentMethod} · {detailOrder.paymentStatus}
                </p>
              </div>
            </div>
            {loadingDetail ? (
              <p className="py-6 text-center text-xs text-muted-foreground">Loading items...</p>
            ) : detailItems.length > 0 ? (
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th>Item</th>
                    <th>Vendor</th>
                    <th>Qty</th>
                    <th>Total</th>
                  </tr>
                </thead>
                <tbody>
                  {detailItems.map((it) => (
                    <tr key={it.id}>
                      <td>
                        <p className="font-medium">{it.productName}</p>
                        {it.variant && (
                          <p className="text-[11px] text-muted-foreground">{it.variant}</p>
                        )}
                      </td>
                      <td className="text-xs">{it.vendorName}</td>
                      <td>{it.quantity}</td>
                      <td className="font-semibold">{inr(it.unitPrice * it.quantity)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            ) : (
              <p className="py-4 text-center text-xs text-muted-foreground">
                Total: <b>{inr(detailOrder.total)}</b> (No line items in DB for this order)
              </p>
            )}
          </div>
        </div>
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
                    {(dbCategories.length > 0 ? dbCategories : catalogCategories).map((c) => (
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
        <div className="space-y-6">
          <Panel title="Create Promotional Coupon">
            <form
              onSubmit={async (e) => {
                e.preventDefault();
                if (!couponForm.code.trim() || !couponForm.label.trim()) return;
                const code = couponForm.code.trim().toUpperCase();
                const pct = Number(couponForm.pct);
                const minSpend = Number(couponForm.minSpend) || 0;
                const res = await createCouponFn({
                  data: {
                    code,
                    pct,
                    minSpend,
                    label: couponForm.label.trim(),
                    ...(couponForm.expiresAt ? { expiresAt: couponForm.expiresAt } : {}),
                  },
                });
                if (res.success) {
                  await loadAdminData();
                  toast.success(`Coupon ${code} saved to MySQL`);
                } else {
                  setCoupons((prev) => [
                    ...prev.filter((c) => c.code !== code),
                    { code, pct, min: minSpend, label: couponForm.label.trim(), active: true },
                  ]);
                  toast.info(`Coupon ${code} added locally`);
                }
                setCouponForm({ code: "", pct: "15", minSpend: "1000", label: "", expiresAt: "" });
              }}
              className="grid gap-3 sm:grid-cols-5"
            >
              <input
                required
                value={couponForm.code}
                onChange={(e) => setCouponForm({ ...couponForm, code: e.target.value })}
                placeholder="CODE (e.g. DIWALI25)"
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs uppercase"
              />
              <input
                required
                type="number"
                min={1}
                max={90}
                value={couponForm.pct}
                onChange={(e) => setCouponForm({ ...couponForm, pct: e.target.value })}
                placeholder="Discount %"
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
              <input
                type="number"
                min={0}
                value={couponForm.minSpend}
                onChange={(e) => setCouponForm({ ...couponForm, minSpend: e.target.value })}
                placeholder="Min Spend ₹"
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
              <input
                required
                value={couponForm.label}
                onChange={(e) => setCouponForm({ ...couponForm, label: e.target.value })}
                placeholder="Label (e.g. 25% off festive)"
                className="rounded-xl border border-border bg-background px-3 py-2 text-xs"
              />
              <button
                type="submit"
                className="rounded-full bg-gold-gradient px-4 py-2 text-xs font-bold text-navy shadow-gold"
              >
                + Add Coupon
              </button>
            </form>
          </Panel>

          <Panel title="Promotional Coupons (MySQL `coupons`)">
            <div className="grid gap-3 sm:grid-cols-2">
              {coupons.map((c, i) => (
                <div
                  key={c.code}
                  className="flex items-center justify-between rounded-2xl border border-border bg-card p-4"
                >
                  <div>
                    <p className="font-mono font-bold text-foreground">
                      {c.code}{" "}
                      <span className="ml-1 text-xs font-normal text-gold-deep">({c.pct}% off)</span>
                    </p>
                    <p className="text-xs text-muted-foreground">
                      {c.label} · Min ₹{c.min.toLocaleString("en-IN")}
                    </p>
                  </div>
                  <div className="flex items-center gap-3">
                    <input
                      type="checkbox"
                      checked={c.active}
                      onChange={async () => {
                        const nextActive = !c.active;
                        setCoupons(
                          coupons.map((x, j) => (j === i ? { ...x, active: nextActive } : x)),
                        );
                        const ok = await toggleCouponFn({
                          data: { code: c.code, isActive: nextActive },
                        });
                        toast(
                          ok
                            ? `${c.code} ${nextActive ? "enabled" : "disabled"} in MySQL`
                            : `${c.code} updated locally`,
                        );
                      }}
                      className="h-4 w-4 accent-gold"
                    />
                    <button
                      type="button"
                      onClick={async () => {
                        const ok = await deleteCouponFn({ data: c.code });
                        setCoupons((prev) => prev.filter((x) => x.code !== c.code));
                        toast.success(ok ? `Deleted ${c.code} from MySQL` : `Removed ${c.code}`);
                      }}
                      aria-label="Delete coupon"
                      className="text-muted-foreground hover:text-sale"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === "banners" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel title={editingBannerId ? "Edit Publicity Banner" : "Upload New Publicity Banner"}>
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  if (!bannerForm.image.trim()) {
                    toast.error("Please upload a banner image or provide an image URL");
                    return;
                  }
                  if (bannerForm.showButton && !bannerForm.redirectUrl.trim()) {
                    toast.error("Please provide a redirect URL when the button is enabled");
                    return;
                  }
                  if (editingBannerId) {
                    updatePromoBanner(editingBannerId, bannerForm);
                    toast.success("Banner updated on homepage");
                    setEditingBannerId(null);
                  } else {
                    const newBanner: PromoBanner = {
                      id: `banner-${Date.now()}`,
                      ...bannerForm,
                    };
                    addPromoBanner(newBanner);
                    toast.success("New publicity banner published to homepage");
                  }
                  setBannerForm(emptyBannerForm);
                }}
                className="space-y-4"
              >
                <div className="space-y-2">
                  <div className="flex flex-wrap items-end gap-2">
                    <label className="min-w-[200px] flex-1 text-sm">
                      <span className="mb-1 block text-muted-foreground">Banner Image URL</span>
                      <input
                        value={bannerForm.image}
                        onChange={(e) => setBannerForm({ ...bannerForm, image: e.target.value })}
                        placeholder="https://... or upload image"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm"
                      />
                    </label>
                    <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-2 text-xs font-semibold hover:bg-muted">
                      <Upload className="h-4 w-4" />
                      Upload Banner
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
                              setBannerForm((f) => ({ ...f, image: reader.result as string }));
                            }
                          };
                          reader.readAsDataURL(file);
                        }}
                      />
                    </label>
                  </div>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["Phone Banner", img.bannerPhone],
                        ["Fashion Banner", img.bannerFashion],
                        ["Living Banner", img.bannerLiving],
                      ] as const
                    ).map(([label, src]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => setBannerForm((f) => ({ ...f, image: src }))}
                        className="rounded-lg border border-border px-2.5 py-1 text-[11px] hover:border-gold"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Heading (optional)</span>
                    <input
                      value={bannerForm.title}
                      onChange={(e) => setBannerForm({ ...bannerForm, title: e.target.value })}
                      placeholder="e.g. Festive Mega Sale"
                      className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Subtitle (optional)</span>
                    <input
                      value={bannerForm.subtitle}
                      onChange={(e) => setBannerForm({ ...bannerForm, subtitle: e.target.value })}
                      placeholder="e.g. Upto 50% OFF"
                      className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="rounded-2xl border border-border bg-background/60 p-4 space-y-3">
                  <label className="flex cursor-pointer items-center justify-between text-sm font-medium">
                    <span>Enable Redirect Button on Banner</span>
                    <input
                      type="checkbox"
                      checked={bannerForm.showButton}
                      onChange={(e) =>
                        setBannerForm({ ...bannerForm, showButton: e.target.checked })
                      }
                      className="h-4 w-4 accent-gold"
                    />
                  </label>

                  {bannerForm.showButton && (
                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="text-sm">
                        <span className="mb-1 block text-muted-foreground">Button Text</span>
                        <input
                          value={bannerForm.ctaText}
                          onChange={(e) =>
                            setBannerForm({ ...bannerForm, ctaText: e.target.value })
                          }
                          placeholder="Shop Now"
                          className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm"
                        />
                      </label>
                      <label className="text-sm">
                        <span className="mb-1 block text-muted-foreground">Redirect Link / URL</span>
                        <input
                          value={bannerForm.redirectUrl}
                          onChange={(e) =>
                            setBannerForm({ ...bannerForm, redirectUrl: e.target.value })
                          }
                          placeholder="/shop?cat=fashion or https://..."
                          className="w-full rounded-xl border border-border bg-background px-4 py-2 text-sm"
                        />
                      </label>
                    </div>
                  )}
                </div>

                <div className="flex flex-wrap items-center gap-6 text-sm">
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={bannerForm.dark}
                      onChange={(e) => setBannerForm({ ...bannerForm, dark: e.target.checked })}
                      className="h-4 w-4 accent-gold"
                    />
                    <span>Dark Overlay / Light Text</span>
                  </label>
                  <label className="flex cursor-pointer items-center gap-2">
                    <input
                      type="checkbox"
                      checked={bannerForm.active}
                      onChange={(e) => setBannerForm({ ...bannerForm, active: e.target.checked })}
                      className="h-4 w-4 accent-gold"
                    />
                    <span>Show on Homepage</span>
                  </label>
                </div>

                <div className="flex flex-wrap items-center gap-3 pt-1">
                  <button
                    type="submit"
                    className="rounded-full bg-gold-gradient px-6 py-2.5 text-sm font-semibold text-navy shadow-gold"
                  >
                    {editingBannerId ? "Update Banner" : "Publish Banner"}
                  </button>
                  {editingBannerId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingBannerId(null);
                        setBannerForm(emptyBannerForm);
                      }}
                      className="rounded-full border border-border px-5 py-2.5 text-sm font-medium hover:bg-muted"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </Panel>

            <Panel title="Live Banner Preview">
              <div className="group relative h-48 overflow-hidden rounded-3xl shadow-luxe md:h-52">
                {bannerForm.image ? (
                  <img
                    src={resolveImg(bannerForm.image)}
                    alt={bannerForm.title || "Banner preview"}
                    className="absolute inset-0 h-full w-full object-cover"
                  />
                ) : (
                  <div className="absolute inset-0 bg-muted" />
                )}
                {(bannerForm.title.trim() || bannerForm.subtitle.trim()) && (
                  <div
                    className={cn(
                      "absolute inset-0",
                      bannerForm.dark
                        ? "bg-gradient-to-r from-navy via-navy/60 to-transparent"
                        : "bg-gradient-to-r from-gold-soft via-gold-soft/50 to-transparent",
                    )}
                  />
                )}
                <div
                  className={cn(
                    "relative flex h-full max-w-[65%] flex-col p-7",
                    bannerForm.title.trim() || bannerForm.subtitle.trim()
                      ? "justify-center"
                      : "justify-end",
                    bannerForm.dark ? "text-pearl" : "text-navy",
                  )}
                >
                  {bannerForm.title && (
                    <h3 className="font-display text-3xl leading-tight">{bannerForm.title}</h3>
                  )}
                  {bannerForm.subtitle && (
                    <p className="mt-2 text-lg">{bannerForm.subtitle}</p>
                  )}
                  {bannerForm.showButton && bannerForm.redirectUrl.trim() && (
                    <span
                      className={cn(
                        "mt-5 inline-flex w-fit items-center gap-2 rounded-full px-5 py-2 text-sm font-semibold text-navy",
                        bannerForm.dark ? "bg-pearl" : "bg-pearl/90 shadow-sm",
                      )}
                    >
                      {bannerForm.ctaText || "Shop Now"} →
                    </span>
                  )}
                </div>
              </div>
              <p className="mt-3 text-xs text-muted-foreground">
                Active banners appear in the homepage promotional banner row right below the category rail.
              </p>
            </Panel>
          </div>

          <Panel
            title={`Publicity Banners (${promoBanners.length})`}
            action={
              <button
                type="button"
                onClick={() => {
                  resetPromoBanners();
                  setEditingBannerId(null);
                  setBannerForm(emptyBannerForm);
                  toast.success("Restored default banners");
                }}
                className="rounded-full border border-border px-4 py-1.5 text-xs font-medium hover:bg-muted"
              >
                Reset Defaults
              </button>
            }
          >
            <div className="grid gap-4 md:grid-cols-3">
              {promoBanners.map((b) => (
                <div
                  key={b.id}
                  className={cn(
                    "overflow-hidden rounded-2xl border bg-card transition",
                    b.active ? "border-border" : "border-border/50 opacity-65",
                  )}
                >
                  <div className="relative h-32 w-full overflow-hidden bg-muted">
                    <img
                      src={resolveImg(b.image)}
                      alt={b.title || "Banner"}
                      className="h-full w-full object-cover"
                    />
                    <span
                      className={cn(
                        "absolute right-2 top-2 rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                        b.active
                          ? "bg-emerald-500/90 text-white"
                          : "bg-muted-foreground/80 text-white",
                      )}
                    >
                      {b.active ? "Active" : "Hidden"}
                    </span>
                  </div>
                  <div className="space-y-2 p-4">
                    <p className="font-display text-lg font-semibold truncate">
                      {b.title || "Image-Only Publicity Banner"}
                    </p>
                    {b.subtitle && (
                      <p className="text-xs text-muted-foreground truncate">{b.subtitle}</p>
                    )}
                    <p className="text-xs text-muted-foreground truncate">
                      Button:{" "}
                      {b.showButton ? (
                        <span className="font-medium text-foreground">
                          {b.ctaText || "Shop Now"} → {b.redirectUrl}
                        </span>
                      ) : (
                        <span>Disabled</span>
                      )}
                    </p>
                    <div className="flex items-center justify-between pt-2 border-t border-border/60">
                      <label className="flex cursor-pointer items-center gap-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={b.active}
                          onChange={() => updatePromoBanner(b.id, { active: !b.active })}
                          className="h-4 w-4 accent-gold"
                        />
                        Visible
                      </label>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingBannerId(b.id);
                            setBannerForm({
                              title: b.title,
                              subtitle: b.subtitle,
                              image: b.image,
                              ctaText: b.ctaText,
                              showButton: b.showButton,
                              redirectUrl: b.redirectUrl,
                              dark: b.dark,
                              active: b.active,
                            });
                          }}
                          aria-label="Edit banner"
                          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-gold hover:text-foreground"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            deletePromoBanner(b.id);
                            if (editingBannerId === b.id) {
                              setEditingBannerId(null);
                              setBannerForm(emptyBannerForm);
                            }
                            toast.success("Banner removed");
                          }}
                          aria-label="Delete banner"
                          className="rounded-lg border border-border p-1.5 text-muted-foreground hover:border-sale hover:text-sale"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Panel>
        </div>
      )}

      {tab === "flash-sale" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title="Flash Sale Configuration"
              action={
                <button
                  type="button"
                  onClick={() => {
                    resetFlashSale();
                    toast.success("Restored default Flash Sale settings");
                  }}
                  className="rounded-full border border-border px-4 py-1.5 text-xs font-medium hover:bg-muted"
                >
                  Reset Defaults
                </button>
              }
            >
              <form
                onSubmit={(e) => {
                  e.preventDefault();
                  updateFlashSale({
                    ...flashDraft,
                    badgeText: flashDraft.badgeText.trim() || "Flash Sale",
                    title: flashDraft.title.trim() || "Exclusive",
                    highlight: flashDraft.highlight.trim() || "Deals",
                    ctaText: flashDraft.ctaText.trim() || "Shop all deals",
                  });
                  toast.success("Flash Sale updated on storefront");
                }}
                className="space-y-4"
              >
                <label className="flex cursor-pointer items-center justify-between rounded-2xl border border-border bg-background/60 px-4 py-3 text-sm font-medium">
                  <span>Show Flash Sale Section on Homepage</span>
                  <input
                    type="checkbox"
                    checked={flashDraft.active}
                    onChange={(e) => setFlashDraft({ ...flashDraft, active: e.target.checked })}
                    className="h-4 w-4 accent-gold"
                  />
                </label>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Badge Text</span>
                    <input
                      value={flashDraft.badgeText}
                      onChange={(e) =>
                        setFlashDraft({ ...flashDraft, badgeText: e.target.value })
                      }
                      placeholder="Flash Sale"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Button Text</span>
                    <input
                      value={flashDraft.ctaText}
                      onChange={(e) => setFlashDraft({ ...flashDraft, ctaText: e.target.value })}
                      placeholder="Shop all deals"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Title</span>
                    <input
                      value={flashDraft.title}
                      onChange={(e) => setFlashDraft({ ...flashDraft, title: e.target.value })}
                      placeholder="Exclusive"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Gold Highlight</span>
                    <input
                      value={flashDraft.highlight}
                      onChange={(e) =>
                        setFlashDraft({ ...flashDraft, highlight: e.target.value })
                      }
                      placeholder="Deals"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-[1fr_140px]">
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Subtitle</span>
                    <input
                      value={flashDraft.subtitle}
                      onChange={(e) => setFlashDraft({ ...flashDraft, subtitle: e.target.value })}
                      placeholder="Ends tonight at midnight."
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </label>
                  <label className="text-sm">
                    <span className="mb-1 block text-muted-foreground">Deals Shown</span>
                    <select
                      value={flashDraft.maxProducts}
                      onChange={(e) =>
                        setFlashDraft({ ...flashDraft, maxProducts: Number(e.target.value) })
                      }
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                    >
                      {[2, 4, 6, 8].map((n) => (
                        <option key={n} value={n}>
                          {n} products
                        </option>
                      ))}
                    </select>
                  </label>
                </div>

                <div className="space-y-2 rounded-2xl border border-border bg-background/60 p-4">
                  <label className="block text-sm">
                    <span className="mb-1 block text-muted-foreground">
                      Countdown End Date &amp; Time (leave empty for daily midnight)
                    </span>
                    <input
                      type="datetime-local"
                      value={flashDraft.endsAt}
                      onChange={(e) => setFlashDraft({ ...flashDraft, endsAt: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-sm"
                    />
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {(
                      [
                        ["Daily Midnight", 0],
                        ["+6 Hours", 6],
                        ["+24 Hours", 24],
                        ["+3 Days", 72],
                      ] as const
                    ).map(([label, hrs]) => (
                      <button
                        key={label}
                        type="button"
                        onClick={() => {
                          if (hrs === 0) {
                            setFlashDraft({ ...flashDraft, endsAt: "" });
                            return;
                          }
                          const d = new Date(Date.now() + hrs * 3600000);
                          const pad = (n: number) => String(n).padStart(2, "0");
                          const local = `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
                          setFlashDraft({ ...flashDraft, endsAt: local });
                        }}
                        className="rounded-lg border border-border px-2.5 py-1 text-[11px] font-medium hover:border-gold"
                      >
                        {label}
                      </button>
                    ))}
                  </div>
                </div>

                <button
                  type="submit"
                  className="rounded-full bg-gold-gradient px-6 py-2.5 text-sm font-semibold text-navy shadow-gold"
                >
                  Save Flash Sale
                </button>
              </form>
            </Panel>

            <Panel title="Live Flash Sale Preview">
              <div className="rounded-3xl bg-pearl-gradient p-5 ring-1 ring-border">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-[0.25em] text-sale">
                      <Zap className="h-3.5 w-3.5 fill-sale" />{" "}
                      {flashDraft.badgeText || "Flash Sale"}
                    </p>
                    <h3 className="mt-1.5 font-display text-3xl leading-tight">
                      {flashDraft.title || "Exclusive"}{" "}
                      <i className="text-gold-gradient">{flashDraft.highlight || "Deals"}</i>
                    </h3>
                    {flashDraft.subtitle && (
                      <p className="mt-1 text-xs text-muted-foreground">{flashDraft.subtitle}</p>
                    )}
                  </div>
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-gold-gradient px-4 py-2 text-xs font-semibold text-gold-foreground shadow-gold">
                    {flashDraft.ctaText || "Shop all deals"} <ArrowRight className="h-3.5 w-3.5" />
                  </span>
                </div>
                <div className="mt-4 flex gap-2">
                  {(previewTimer.hasDays
                    ? [
                        [previewTimer.days, "Days"],
                        [previewTimer.hours, "Hrs"],
                        [previewTimer.minutes, "Min"],
                        [previewTimer.seconds, "Sec"],
                      ]
                    : [
                        [previewTimer.hours, "Hrs"],
                        [previewTimer.minutes, "Min"],
                        [previewTimer.seconds, "Sec"],
                      ]
                  ).map(([v, l]) => (
                    <div
                      key={l}
                      className="min-w-[3.25rem] rounded-xl bg-navy px-2.5 py-2 text-center text-pearl"
                    >
                      <p className="font-display text-xl leading-none">{v}</p>
                      <p className="mt-1 text-[9px] uppercase tracking-widest text-gold-soft">
                        {l}
                      </p>
                    </div>
                  ))}
                </div>
                <p className="mt-4 text-xs text-muted-foreground">
                  {flashDraft.productIds.length > 0
                    ? `Showing ${flashDraft.productIds.length} admin-curated product(s) (up to ${flashDraft.maxProducts}).`
                    : `Auto mode: showing top ${flashDraft.maxProducts} highest-discount in-stock products.`}
                  {!flashDraft.active && " Currently hidden from homepage."}
                </p>
              </div>
            </Panel>
          </div>

          <Panel
            title={`Curated Flash Sale Products (${flashDraft.productIds.length > 0 ? `${flashDraft.productIds.length} selected` : "Auto: Top Discounts"})`}
            action={
              <div className="flex flex-wrap items-center gap-2">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                  <input
                    value={flashProdSearch}
                    onChange={(e) => setFlashProdSearch(e.target.value)}
                    placeholder="Filter products..."
                    className="rounded-full border border-border bg-background py-1.5 pl-8 pr-3 text-xs"
                  />
                </div>
                {flashDraft.productIds.length > 0 && (
                  <button
                    type="button"
                    onClick={() => setFlashDraft({ ...flashDraft, productIds: [] })}
                    className="rounded-full border border-border px-3 py-1.5 text-xs font-medium hover:bg-muted"
                  >
                    Clear Selection (Auto)
                  </button>
                )}
              </div>
            }
          >
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {catalogProducts
                .filter(
                  (p) =>
                    p.stock > 0 &&
                    (!flashProdSearch.trim() ||
                      p.name.toLowerCase().includes(flashProdSearch.toLowerCase()) ||
                      p.category.toLowerCase().includes(flashProdSearch.toLowerCase())),
                )
                .map((p) => {
                  const selected = flashDraft.productIds.includes(p.id);
                  const off = discount(p);
                  return (
                    <button
                      type="button"
                      key={p.id}
                      onClick={() => {
                        const next = selected
                          ? flashDraft.productIds.filter((id) => id !== p.id)
                          : [...flashDraft.productIds, p.id];
                        setFlashDraft({ ...flashDraft, productIds: next });
                      }}
                      className={cn(
                        "flex items-center gap-3 rounded-2xl border p-2.5 text-left transition",
                        selected
                          ? "border-gold bg-gold/10 ring-1 ring-gold/40"
                          : "border-border bg-card hover:border-gold/50",
                      )}
                    >
                      <img
                        src={resolveImg(p.image)}
                        alt={p.name}
                        className="h-12 w-12 shrink-0 rounded-xl bg-pearl-gradient object-contain p-1 mix-blend-multiply"
                      />
                      <div className="min-w-0 flex-1">
                        <p className="truncate text-xs font-semibold">{p.name}</p>
                        <p className="text-[11px] text-muted-foreground">
                          {inr(p.price)}{" "}
                          {off > 0 && <span className="font-semibold text-sale">-{off}%</span>}
                        </p>
                      </div>
                      <span
                        className={cn(
                          "grid h-5 w-5 shrink-0 place-items-center rounded-full border text-[10px] font-bold",
                          selected
                            ? "border-gold bg-gold text-navy"
                            : "border-border text-transparent",
                        )}
                      >
                        ✓
                      </span>
                    </button>
                  );
                })}
            </div>
          </Panel>
        </div>
      )}
    </DashShell>
  );
}

function OrderTable({
  rows,
  onStatusChange,
  onViewDetails,
}: {
  rows: (typeof demoOrders)[number][];
  onStatusChange: (
    orderId: string,
    status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled",
  ) => void;
  onViewDetails: (orderId: string) => void;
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
            <th>Details</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id}>
              <td className="font-mono text-xs font-medium">{r.id}</td>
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
              <td>
                <button
                  type="button"
                  onClick={() => onViewDetails(r.id)}
                  className="inline-flex items-center gap-1 rounded-lg border border-border px-2.5 py-1 text-xs font-medium hover:border-gold"
                >
                  <Eye className="h-3.5 w-3.5" /> View
                </button>
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
