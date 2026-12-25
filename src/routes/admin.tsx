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
  Calendar,
  CheckCircle2,
  ClipboardCheck,
  Clock,
  Crown,
  MessageCircle,
  Snowflake,
  Truck,
  XCircle,
} from "lucide-react";
import { useEffect, useMemo, useState, useTransition } from "react";
import {
  Bar,
  BarChart,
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
import {
  aggregateIncomeByTimeframe,
  resolveDailySeries,
  toIsoDate,
  type IncomeTimeframe,
} from "@/lib/admin-analytics";
import { img, readUploadedImage, resolveCategoryImg, resolveImg } from "@/lib/images";
import { demoOrders } from "@/lib/demo";
import { COUPONS, commissionFor, type ExtraProductTier } from "@/lib/pricing";
import { useStore, type FlashSaleConfig, type PromoBanner } from "@/lib/store";
import { useCountdown } from "@/lib/use-countdown";
import { DashShell, Panel, Stat, tableCls } from "@/components/shop/DashShell";
import {
  ProductWizardForm,
  type ProductWizardPayload,
} from "@/components/shop/ProductWizardForm";
import {
  RazorpayTestModal,
  openOfficialRazorpayCheckout,
} from "@/components/shop/RazorpayTestModal";
import { cn } from "@/lib/utils";
import { SnowfallOverlay } from "@/components/shop/SnowfallOverlay";
import { BannerSnowLedge } from "@/components/shop/BannerSnowLedge";
import { ProductCard, SantaCapCorner } from "@/components/shop/ProductCard";
import {
  getAdminConsoleDataFn,
  fetchAllAdminProductsFn,
  updateSellerAppStatusFn,
  releaseVendorPayoutFn,
  updateVendorCommissionFn,
  toggleCouponFn,
  createVendorProductFn,
  fetchProductsFn,
  fetchProductByIdFn,
  fetchAdminProductByIdFn,
  updateVendorStatusFn,
  updateAdminOrderStatusFn,
  fetchCourierServicesFn,
  createCourierServiceFn,
  deleteCourierServiceFn,
  updateAdminProductFn,
  updateVendorProductStatusFn,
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
  createRazorpayOrderFn,
  verifyRazorpayPaymentFn,
  fetchSellerPlansFn,
  saveSellerPlanFn,
  deleteSellerPlanFn,
  fetchAllVendorSubscriptionsFn,
  fetchWhatsappInquiryLogsFn,
  fetchCategoryBannersFn,
  saveCategoryBannerFn,
  deleteCategoryBannerFn,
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
  AdminDailyRevenue,
  AdminOrderItemDetail,
  CourierServiceRecord,
  SellerPlanRecord,
  AdminVendorSubscriptionRecord,
  WhatsappInquiryLogRecord,
  CategoryBannerRecord,
} from "@/lib/marketplace.server";

const items = [
  ["overview", LayoutDashboard, "Overview"],
  ["qa", ClipboardCheck, "Product QA"],
  ["customers", Users, "Customers"],
  ["vendors", Store, "Vendors"],
  ["plans", Crown, "Seller Plans"],
  ["subscriptions", CreditCard, "Subscriptions"],
  ["whatsapp-logs", MessageCircle, "WhatsApp Logs"],
  ["products", Package, "Catalog & Categories"],
  ["orders", ShoppingCart, "Orders"],
  ["payments", CreditCard, "Payments"],
  ["commission", Percent, "Commission"],
  ["payouts", Wallet, "Payouts"],
  ["coupons", Tag, "Coupons"],
  ["banners", Megaphone, "Banners & Ads"],
  ["seasonal-effects", Snowflake, "Seasonal Effects"],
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
  const snowEnabled = useStore((s) => s.snowEnabled);
  const setSnowEnabled = useStore((s) => s.setSnowEnabled);
  const christmasEnabled = useStore((s) => s.christmasEnabled);
  const setChristmasEnabled = useStore((s) => s.setChristmasEnabled);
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
    todayOrders: 0,
    todayGmv: 0,
    todayIncome: 0,
    totalVendors: 0,
    activeVendors: 0,
    totalCustomers: 0,
    pendingApprovals: 0,
    pendingQaProducts: 0,
    totalProducts: 0,
  });
  const [vendors, setVendors] = useState<AdminVendorRecord[]>([]);
  const [customers, setCustomers] = useState<AdminCustomerRecord[]>([]);
  const [sellerApps, setSellerApps] = useState<AdminSellerApp[]>([]);
  const [vendorsSubTab, setVendorsSubTab] = useState<"directory" | "applications">("directory");
  const [vendorSearch, setVendorSearch] = useState("");
  const [vendorStatusFilter, setVendorStatusFilter] = useState<"all" | "Active" | "Pending" | "Suspended">("all");
  const [appFilter, setAppFilter] = useState<"all" | "Pending" | "Approved" | "Rejected">("all");
  const [inspectApp, setInspectApp] = useState<AdminSellerApp | null>(null);
  const [issuedCreds, setIssuedCreds] = useState<{
    storeName: string;
    email: string;
    password: string;
    emailSent: boolean;
    emailNote: string;
  } | null>(null);
  const [payouts, setPayouts] = useState<AdminPayoutRecord[]>([]);
  const [inspectPayout, setInspectPayout] = useState<AdminPayoutRecord | null>(null);
  const [manualUtr, setManualUtr] = useState("");
  const [payingPayout, setPayingPayout] = useState(false);
  const [rzpPayoutModal, setRzpPayoutModal] = useState<{
    payout: AdminPayoutRecord;
    razorpayOrderId: string;
    amountRupees: number;
    keyId: string;
  } | null>(null);
  const [dbOrders, setDbOrders] = useState<AdminOrderRecord[]>([]);
  const [dbProducts, setDbProducts] = useState<AdminProductRecord[]>([]);
  const catalogProducts = useStore((s) => s.catalogProducts);
  const catalogVendors = useStore((s) => s.catalogVendors);
  const catalogCategories = useStore((s) => s.catalogCategories);
  const localUsers = useStore((s) => s.localUsers);
  const localOrders = useStore((s) => s.orders);
  const qaQueue = useStore((s) => s.qaQueue);
  const reviewQaProduct = useStore((s) => s.reviewQaProduct);

  const displayCustomers: AdminCustomerRecord[] = useMemo(() => {
    const byEmail = new Map<string, AdminCustomerRecord>();
    for (const c of customers) {
      byEmail.set(c.email.trim().toLowerCase(), c);
    }
    for (const u of localUsers) {
      if (u.role !== "customer") continue;
      const key = u.email.trim().toLowerCase();
      if (byEmail.has(key)) continue;
      byEmail.set(key, {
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
      });
    }
    return [...byEmail.values()];
  }, [customers, localUsers, localOrders]);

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
  const [dailyRevenue, setDailyRevenue] = useState<AdminDailyRevenue[]>([]);
  const [incomeRange, setIncomeRange] = useState<IncomeTimeframe>("daily");
  const [incomeMetric, setIncomeMetric] = useState<"income" | "gmv">("income");
  const [customStart, setCustomStart] = useState(() => {
    const d = new Date();
    d.setDate(d.getDate() - 29);
    return toIsoDate(d);
  });
  const [customEnd, setCustomEnd] = useState(() => toIsoDate(new Date()));
  const [qaFilter, setQaFilter] = useState<"pending" | "approved" | "rejected" | "all">("all");
  const [qaSearch, setQaSearch] = useState("");
  const [inspectQa, setInspectQa] = useState<UnifiedQaProduct | null>(null);
  const [inspectFull, setInspectFull] = useState<Product | null>(null);
  const [inspectImgIdx, setInspectImgIdx] = useState(0);
  const [inspectVarIdx, setInspectVarIdx] = useState(0);
  const [inspectLoading, setInspectLoading] = useState(false);
  const [qaChecklist, setQaChecklist] = useState<Record<string, Record<string, boolean>>>({});
  const [qaNotes, setQaNotes] = useState<Record<string, string>>({});

  const [custSearch, setCustSearch] = useState("");
  const [couponSearch, setCouponSearch] = useState("");
  const [couponFilter, setCouponFilter] = useState<"all" | "active" | "inactive">("all");
  const [prodSearch, setProdSearch] = useState("");
  const [prodCatFilter, setProdCatFilter] = useState("all");
  const [prodVendorFilter, setProdVendorFilter] = useState("all");
  const [sellerPlans, setSellerPlans] = useState<SellerPlanRecord[]>([]);
  const [vendorSubs, setVendorSubs] = useState<AdminVendorSubscriptionRecord[]>([]);
  const [subSearch, setSubSearch] = useState("");
  const [subFilter, setSubFilter] = useState<"all" | "active" | "expired" | "late">("all");
  const [selectedSubVendorId, setSelectedSubVendorId] = useState<string | null>(null);
  const [editingPlanId, setEditingPlanId] = useState<string | null>(null);
  const [savingPlan, setSavingPlan] = useState(false);
  const [planForm, setPlanForm] = useState<{
    name: string;
    price: string;
    durationDays: string;
    baseProductLimit: string;
    isFixedLimit: boolean;
    allowExtraProducts: boolean;
    extraTiers: ExtraProductTier[];
    isDefault: boolean;
    isActive: boolean;
    description: string;
    allowHomeBanner: boolean;
    homeBannerPrice: string;
    allowCategoryBanner: boolean;
    categoryBannerSinglePrice: string;
    categoryBannerMultiPrice: string;
  }>({
    name: "",
    price: "100",
    durationDays: "30",
    baseProductLimit: "5",
    isFixedLimit: true,
    allowExtraProducts: false,
    extraTiers: [
      { minQty: 6, maxQty: 10, pricePerProduct: 5 },
      { minQty: 11, maxQty: 50, pricePerProduct: 4 },
    ],
    isDefault: false,
    isActive: true,
    description: "",
    allowHomeBanner: false,
    homeBannerPrice: "150",
    allowCategoryBanner: false,
    categoryBannerSinglePrice: "100",
    categoryBannerMultiPrice: "250",
  });
  const [waLogs, setWaLogs] = useState<WhatsappInquiryLogRecord[]>([]);
  const [waSearch, setWaSearch] = useState("");
  const [catBanners, setCatBanners] = useState<CategoryBannerRecord[]>([]);
  const [expandSnowPreview, setExpandSnowPreview] = useState(false);
  const [editingCatBannerId, setEditingCatBannerId] = useState<string | null>(null);
  const [savingCatBanner, setSavingCatBanner] = useState(false);
  const [catBannerForm, setCatBannerForm] = useState({
    categoryId: "fashion",
    title: "",
    subtitle: "",
    image: "",
    ctaText: "Explore Now",
    redirectUrl: "/deals",
    displayOrder: "0",
    isActive: true,
  });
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
    initialData: Partial<ProductWizardPayload>;
  } | null>(null);
  const [loadingEditProd, setLoadingEditProd] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [couriers, setCouriers] = useState<CourierServiceRecord[]>([]);
  const [courierManagerOpen, setCourierManagerOpen] = useState(false);
  const [newCourier, setNewCourier] = useState({ name: "", trackingUrl: "" });
  const [orderDispatch, setOrderDispatch] = useState<{
    orderId: string;
    customer: string;
    status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled";
    courierId: string;
    trackingNumber: string;
  } | null>(null);
  const [savingDispatch, setSavingDispatch] = useState(false);

  const buildCourierTrackingUrl = (template: string, trackingNo: string) => {
    const cleanUrl = template.trim();
    const cleanNo = trackingNo.trim();
    if (!cleanUrl) return "";
    if (/\{(tracking|awb|order)\}/i.test(cleanUrl)) {
      return cleanUrl.replace(/\{(tracking|awb|order)\}/gi, encodeURIComponent(cleanNo));
    }
    if (!cleanNo) return cleanUrl;
    return cleanUrl.endsWith("/") || cleanUrl.endsWith("=")
      ? `${cleanUrl}${encodeURIComponent(cleanNo)}`
      : `${cleanUrl}${cleanUrl.includes("?") ? "&" : "?"}tracking=${encodeURIComponent(cleanNo)}`;
  };
  const [detailOrder, setDetailOrder] = useState<AdminOrderRecord | null>(null);
  const [detailItems, setDetailItems] = useState<AdminOrderItemDetail[]>([]);
  const [loadingDetail, setLoadingDetail] = useState(false);
  const [couponForm, setCouponForm] = useState({
    code: "",
    pct: "15",
    minSpend: "1000",
    label: "",
    expiresAt: "",
    maxTotalUses: "",
    perUserLimit: "1",
    firstOrderOnly: false,
    newUserDays: "",
    maxDiscountAmount: "",
  });

  const loadAdminData = async () => {
    try {
      setLoading(true);
      // Always fetch ALL vendor products via isolated endpoint so QA never breaks on unrelated SQL queries
      const allProdsPromise = fetchAllAdminProductsFn().catch(() => []);
      const couriersPromise = fetchCourierServicesFn().catch(() => []);
      const [res, isolatedProds, courierList, plansList, logsList, cbList] = await Promise.all([
        getAdminConsoleDataFn().catch(() => null),
        allProdsPromise,
        couriersPromise,
        fetchSellerPlansFn().catch(() => []),
        fetchWhatsappInquiryLogsFn().catch(() => []),
        fetchCategoryBannersFn().catch(() => []),
      ]);
      if (courierList.length > 0) setCouriers(courierList);
      setSellerPlans(plansList);
      setWaLogs(logsList);
      setCatBanners(cbList);
      if (isolatedProds.length > 0) {
        setDbProducts(isolatedProds);
      }
      if (res) {
        setStats(res.stats);
        setVendors(res.vendors);
        setCustomers(res.customers);
        setSellerApps(res.sellerApps);
        setPayouts(res.payouts);
        if (res.orders.length > 0) setDbOrders(res.orders);
        if (isolatedProds.length === 0 && res.products.length > 0) {
          setDbProducts(res.products);
        }
        if (res.coupons.length > 0) setCoupons(res.coupons);
        if (res.categories.length > 0) setDbCategories(res.categories);
        if (res.dailyRevenue.length > 0) setDailyRevenue(res.dailyRevenue);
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
    } else {
      // Even before auth check settles, fetch products for immediate QA visibility when switching tabs
      void fetchAllAdminProductsFn()
        .then((list) => {
          if (list.length > 0) setDbProducts(list);
        })
        .catch(() => { });
    }
  }, [user?.role]);

  useEffect(() => {
    if (tab === "qa" || tab === "products") {
      void fetchAllAdminProductsFn()
        .then((list) => {
          if (list.length > 0) setDbProducts(list);
        })
        .catch(() => { });
    } else if (tab === "plans") {
      void fetchSellerPlansFn()
        .then((list) => setSellerPlans(list))
        .catch(() => {});
    } else if (tab === "subscriptions") {
      void fetchAllVendorSubscriptionsFn()
        .then((list) => setVendorSubs(list))
        .catch(() => {});
    } else if (tab === "whatsapp-logs") {
      void fetchWhatsappInquiryLogsFn()
        .then((list) => setWaLogs(list))
        .catch(() => {});
    } else if (tab === "banners") {
      void fetchCategoryBannersFn()
        .then((list) => setCatBanners(list))
        .catch(() => {});
    } else if (tab === "customers" || tab === "vendors" || tab === "orders") {
      void loadAdminData();
    }
  }, [tab]);

  const handleApproveRejectApp = async (appId: number, status: "Approved" | "Rejected") => {
    try {
      const res = await updateSellerAppStatusFn({ data: { appId, status } });
      if (res && res.success) {
        setSellerApps((prev) =>
          prev.map((a) => (a.id === appId ? { ...a, status } : a)),
        );
        setInspectApp(null);
        if (status === "Approved" && res.generatedPassword && res.email) {
          setIssuedCreds({
            storeName: res.storeName || "Vendor Store",
            email: res.email,
            password: res.generatedPassword,
            emailSent: Boolean(res.emailSent),
            emailNote: res.emailNote || "",
          });
          toast.success(
            res.emailSent
              ? `Approved & login password emailed to ${res.email}`
              : `Approved! Generated login credentials ready.`,
          );
        } else {
          toast.success(`Application marked as ${status}`);
        }
        await loadAdminData();
      } else {
        toast.error("Update failed");
      }
    } catch {
      toast.error("Error updating seller status");
    }
  };

  const handleReleasePayout = async (
    payoutId: string,
    vendorName: string,
    amount: number,
    referenceId?: string,
  ) => {
    try {
      const ok = await releaseVendorPayoutFn({
        data: { payoutId, ...(referenceId ? { referenceId } : {}) },
      });
      if (ok) {
        toast.success(`Transferred ${inr(amount)} to ${vendorName}`, {
          description: referenceId ? `Transaction Ref: ${referenceId}` : undefined,
        });
        setPayouts((prev) =>
          prev.map((p) =>
            p.id === payoutId
              ? {
                  ...p,
                  status: "Paid",
                  referenceId: referenceId || p.referenceId,
                  paidAt: new Date().toISOString().slice(0, 16).replace("T", " "),
                }
              : p,
          ),
        );
        setInspectPayout(null);
        await loadAdminData();
      } else {
        toast.error("Payout release failed");
      }
    } catch {
      toast.error("Error releasing payout");
    }
  };

  const handleRazorpayVendorTransfer = async (payout: AdminPayoutRecord) => {
    setPayingPayout(true);
    try {
      const rzp = await createRazorpayOrderFn({
        data: {
          amountInRupees: payout.amount,
          receiptId: payout.id,
          customerName: payout.vendorDetails?.accountHolder || payout.vendorName,
          customerEmail: payout.vendorDetails?.email || "vendor@gujjunidukan.com",
        },
      });
      if (rzp.mode === "live_api" && rzp.keyId) {
        setInspectPayout(null);
        await openOfficialRazorpayCheckout({
          keyId: rzp.keyId,
          amountPaise: rzp.amountPaise,
          razorpayOrderId: rzp.razorpayOrderId,
          customerName: payout.vendorDetails?.accountHolder || payout.vendorName,
          customerEmail: payout.vendorDetails?.email || "vendor@gujjunidukan.com",
          customerPhone: payout.vendorDetails?.phone || "9999999999",
          onSuccess: async (payload) => {
            const verify = await verifyRazorpayPaymentFn({
              data: {
                mode: "live_api",
                razorpayOrderId: payload.razorpayOrderId,
                razorpayPaymentId: payload.razorpayPaymentId,
                razorpaySignature: payload.razorpaySignature,
              },
            });
            if (verify.verified) {
              await handleReleasePayout(
                payout.id,
                payout.vendorName,
                payout.amount,
                payload.razorpayPaymentId,
              );
            } else {
              toast.error("Razorpay verification failed");
            }
          },
          onFailure: (msg) => toast.error(msg || "Razorpay transfer failed"),
          onDismiss: () => toast.info("Razorpay transfer cancelled"),
        });
      } else {
        setInspectPayout(null);
        setRzpPayoutModal({
          payout,
          razorpayOrderId: rzp.razorpayOrderId,
          amountRupees: payout.amount,
          keyId: rzp.keyId,
        });
      }
    } catch {
      toast.error("Could not initialize Razorpay payout");
    } finally {
      setPayingPayout(false);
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

  const handleAdminWizardSubmit = async (payload: ProductWizardPayload): Promise<boolean> => {
    setSavingProduct(true);
    const slug = payload.name
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    let createdId = `${slug || "prod"}-${Math.floor(1000 + Math.random() * 9000)}`;
    let savedToDb = false;

    try {
      const res = await createVendorProductFn({
        data: {
          vendorId: payload.vendorId,
          name: payload.name,
          description: payload.description,
          category: payload.category,
          price: payload.price,
          mrp: payload.mrp,
          stock: payload.stock,
          brand: payload.brand,
          image: payload.image,
          images: payload.images,
          colors: payload.colors,
          sizes: payload.sizes,
          variants: payload.variants,
          specs: payload.specs,
          ...(payload.tag ? { tag: payload.tag } : {}),
          status: payload.status,
          ...(payload.gujjuCashEarn !== undefined ? { gujjuCashEarn: payload.gujjuCashEarn } : {}),
          ...(payload.gujjuCashPrice !== undefined ? { gujjuCashPrice: payload.gujjuCashPrice } : {}),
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
      name: payload.name,
      brand: payload.brand,
      vendorId: payload.vendorId,
      category: payload.category,
      price: payload.price,
      mrp: payload.mrp,
      image: payload.image,
      images: payload.images,
      rating: 5.0,
      reviews: 0,
      description: payload.description,
      stock: payload.stock,
      colors: payload.colors.length ? payload.colors : ["Black"],
      ...(payload.sizes.length ? { sizes: payload.sizes } : {}),
      variants: payload.variants,
      specs: Object.keys(payload.specs).length ? payload.specs : { Category: payload.category },
      ...(payload.tag ? { tag: payload.tag } : {}),
    };

    if (savedToDb) {
      const fresh = await fetchProductsFn().catch(() => []);
      useStore
        .getState()
        .setCatalog(fresh.length ? fresh : [newProduct, ...useStore.getState().catalogProducts]);
      await loadAdminData();
      toast.success("Product saved to MySQL & Global Catalog!", { description: payload.name });
    } else {
      useStore.getState().setCatalog([newProduct, ...useStore.getState().catalogProducts]);
      if (dbProducts.length > 0) {
        const vName =
          (vendors.length ? vendors : catalogVendors).find((v) => v.id === payload.vendorId)
            ?.name ?? payload.vendorId;
        setDbProducts((prev) => [
          {
            id: createdId,
            name: newProduct.name,
            vendorName: vName,
            category: newProduct.category,
            price: newProduct.price,
            stock: newProduct.stock,
            status: payload.status,
            image: payload.image,
          },
          ...prev,
        ]);
      }
      toast.success("Product added to Global Catalog!", {
        description: `${payload.name} is now live in Shop & Search (local session mode)`,
      });
    }

    setSavingProduct(false);
    setAddOpen(false);
    return true;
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

  const dailySeries = useMemo(
    () => resolveDailySeries(dailyRevenue, localOrders, demoOrders, commission),
    [dailyRevenue, localOrders, commission],
  );

  const incomeAnalytics = useMemo(
    () => aggregateIncomeByTimeframe(dailySeries, incomeRange, customStart, customEnd),
    [dailySeries, incomeRange, customStart, customEnd],
  );

  const todayIso = toIsoDate(new Date());
  const todayBucket = dailySeries.find((d) => d.date === todayIso);
  const usingDbStats = stats.totalOrders > 0 || dbOrders.length > 0;
  const effectiveGmv = usingDbStats
    ? stats.gmv
    : dailySeries.reduce((acc, d) => acc + d.gmv, 0);
  const effectiveIncome = usingDbStats
    ? stats.commissionEarned
    : dailySeries.reduce((acc, d) => acc + d.income, 0);
  const effectiveTotalOrders = usingDbStats
    ? stats.totalOrders
    : dailySeries.reduce((acc, d) => acc + d.orders, 0);
  const effectiveTodayOrders = usingDbStats ? stats.todayOrders : (todayBucket?.orders ?? 0);
  const effectiveTodayGmv = usingDbStats ? stats.todayGmv : (todayBucket?.gmv ?? 0);
  const effectiveTodayIncome = usingDbStats ? stats.todayIncome : (todayBucket?.income ?? 0);
  const effectiveTotalVendors = vendors.length > 0 ? stats.totalVendors : catalogVendors.length;
  const effectiveActiveVendors =
    vendors.length > 0 ? stats.activeVendors : catalogVendors.length;

  // Logged-in / registered customer accounts (DB customers + local customer records + active customer session)
  const loggedInCustomerCount = useMemo(() => {
    if (customers.length > 0) {
      return customers.filter((c) => c.status === "active").length;
    }
    const ids = new Set(displayCustomers.map((c) => c.id));
    if (user && user.role === "customer") ids.add(user.id);
    return ids.size;
  }, [customers, displayCustomers, user]);

  // Unified QA queue: MySQL Draft/pending products merged with local session QA submissions
  type UnifiedQaProduct = {
    id: string;
    name: string;
    brand: string;
    vendorId: string;
    vendorName: string;
    category: string;
    description: string;
    tag?: string | null;
    price: number;
    mrp: number;
    stock: number;
    image: string;
    qaStatus: "Pending" | "Approved" | "Rejected";
    qaNotes?: string;
    submittedAt: string;
    inDb: boolean;
    fullProduct?: Product;
  };

  const unifiedQaProducts = useMemo<UnifiedQaProduct[]>(() => {
    const byId = new Map<string, UnifiedQaProduct>();

    for (const q of qaQueue) {
      byId.set(q.id, {
        id: q.id,
        name: q.product.name,
        brand: q.product.brand,
        vendorId: q.vendorId,
        vendorName: q.vendorName,
        category: q.product.category,
        description: q.product.description,
        tag: q.product.tag ?? null,
        price: q.product.price,
        mrp: q.product.mrp,
        stock: q.product.stock,
        image: q.product.image,
        qaStatus: q.qaStatus,
        ...(q.qaNotes ? { qaNotes: q.qaNotes } : {}),
        submittedAt: q.submittedAt,
        inDb: dbProducts.some((dp) => dp.id === q.id),
        fullProduct: q.product,
      });
    }

    for (const dp of dbProducts) {
      const mappedStatus: UnifiedQaProduct["qaStatus"] =
        dp.status === "Draft" ? "Pending" : dp.status === "Archived" ? "Rejected" : "Approved";
      const existing = byId.get(dp.id);
      if (existing) {
        existing.inDb = true;
        if (dp.status === "Active") existing.qaStatus = "Approved";
      } else {
        byId.set(dp.id, {
          id: dp.id,
          name: dp.name,
          brand: dp.brand || dp.vendorName,
          vendorId: dp.vendorId || "nexora",
          vendorName: dp.vendorName,
          category: dp.category,
          description: dp.description || dp.name,
          tag: dp.tag ?? null,
          price: dp.price,
          mrp: dp.mrp || dp.price,
          stock: dp.stock,
          image: dp.image || img.watch,
          qaStatus: mappedStatus,
          submittedAt: dp.createdAt || todayIso,
          inDb: true,
        });
      }
    }

    return [...byId.values()].sort((a, b) => {
      if (a.qaStatus === "Pending" && b.qaStatus !== "Pending") return -1;
      if (a.qaStatus !== "Pending" && b.qaStatus === "Pending") return 1;
      return b.submittedAt.localeCompare(a.submittedAt);
    });
  }, [qaQueue, dbProducts, todayIso]);

  const pendingQaCount = unifiedQaProducts.filter((p) => p.qaStatus === "Pending").length;

  const pie = [
    { name: "Platform Commission (Income)", value: effectiveIncome },
    { name: "Vendor Payouts", value: Math.max(0, effectiveGmv - effectiveIncome) },
  ];
  const colors = ["var(--gold)", "var(--navy)", "var(--chart-3)"];

  const openQaInspection = async (item: UnifiedQaProduct) => {
    setInspectQa(item);
    setInspectImgIdx(0);
    setInspectVarIdx(0);
    setInspectFull(item.fullProduct ?? useStore.getState().getProductById(item.id) ?? null);
    setInspectLoading(true);
    try {
      const fromDb = await fetchAdminProductByIdFn({ data: item.id });
      if (fromDb) setInspectFull(fromDb);
    } catch {
      // Fallback already populated
    } finally {
      setInspectLoading(false);
    }
  };

  const handleQaDecision = async (
    item: UnifiedQaProduct,
    decision: "Approved" | "Rejected",
  ) => {
    const note = (qaNotes[item.id] ?? "").trim();
    if (decision === "Rejected" && !note) {
      toast.error("Please enter a rejection reason so the vendor knows what to fix.");
      return;
    }
    const targetStatus = decision === "Approved" ? "Active" : "Archived";
    let updatedInDb = false;

    if (item.inDb) {
      try {
        updatedInDb = await updateVendorProductStatusFn({
          data: { productId: item.id, status: targetStatus },
        });
      } catch {
        updatedInDb = false;
      }
    }

    // Ensure a QA record exists in store so the vendor always sees approval status + rejection reason
    if (!useStore.getState().qaQueue.some((q) => q.id === item.id)) {
      const fallbackProduct: Product = inspectFull ??
        item.fullProduct ?? {
        id: item.id,
        name: item.name,
        brand: item.brand,
        vendorId: item.vendorId,
        category: item.category as CategoryId,
        price: item.price,
        mrp: item.mrp,
        image: item.image,
        rating: 5,
        reviews: 0,
        description: item.description,
        stock: item.stock,
        colors: ["Black"],
        specs: { Category: item.category },
      };
      useStore.getState().submitForQa({
        id: item.id,
        vendorId: item.vendorId,
        vendorName: item.vendorName,
        product: fallbackProduct,
        qaStatus: "Pending",
        submittedAt: item.submittedAt,
      });
    }

    reviewQaProduct(item.id, decision, note || undefined);

    if (item.inDb && updatedInDb) {
      const fresh = await fetchProductsFn().catch(() => []);
      if (fresh.length > 0) useStore.getState().setCatalog(fresh);
      setDbProducts((prev) =>
        prev.map((p) => (p.id === item.id ? { ...p, status: targetStatus } : p)),
      );
      await loadAdminData();
    } else if (decision === "Approved" && item.fullProduct) {
      const cur = useStore.getState().catalogProducts;
      if (!cur.some((p) => p.id === item.id)) {
        useStore.getState().setCatalog([item.fullProduct, ...cur]);
      }
    } else if (decision === "Rejected") {
      const cur = useStore.getState().catalogProducts;
      if (cur.some((p) => p.id === item.id)) {
        useStore.getState().setCatalog(cur.filter((p) => p.id !== item.id));
      }
    }

    if (decision === "Approved") {
      toast.success(`QA Approved: "${item.name}" is now live on the storefront!`);
    } else {
      toast.info(`QA Rejected: "${item.name}" kept off storefront`, {
        description: note || "Vendor will be notified to update product details.",
      });
    }
  };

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
      hideHeaderTitle={tab === "qa"}
    >
      {tab === "overview" && (
        <div className="space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl">Platform Overview</h2>
              <p className="text-xs text-muted-foreground">
                {usingDbStats
                  ? "Live marketplace metrics, daily income, orders, customers, vendors & QA queue from MySQL."
                  : "Showing live session & demo marketplace metrics (connect MySQL in .env for persistent DB records)."}
              </p>
            </div>
            <div className="flex items-center gap-2">
              {pendingQaCount > 0 && (
                <button
                  type="button"
                  onClick={() => setTab("qa")}
                  className="inline-flex items-center gap-1.5 rounded-full bg-amber-500/15 px-4 py-2 text-xs font-bold text-amber-700 ring-1 ring-amber-500/35 transition hover:bg-amber-500/25 dark:text-amber-300"
                >
                  <ClipboardCheck className="h-3.5 w-3.5" />
                  {pendingQaCount} Product{pendingQaCount > 1 ? "s" : ""} Awaiting QA
                </button>
              )}
              <button
                onClick={() => void loadAdminData()}
                className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:border-gold"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                Refresh
              </button>
            </div>
          </div>

          {/* Row 1: Core Orders & Income KPIs */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              icon={CircleDollarSign}
              label="Total Income (Net)"
              value={inr(effectiveIncome)}
              delta={`Today: ${inr(effectiveTodayIncome)} · Gross ${inr(effectiveGmv)}`}
            />
            <Stat
              icon={Percent}
              label="Today's Income & Sales"
              value={inr(effectiveTodayIncome)}
              delta={`${effectiveTodayOrders} order(s) today · GMV ${inr(effectiveTodayGmv)}`}
            />
            <Stat
              icon={ShoppingCart}
              label="Total Orders (Till Date)"
              value={String(effectiveTotalOrders)}
              delta={`${effectiveTodayOrders} placed today`}
            />
            <Stat
              icon={Clock}
              label="Today's Orders"
              value={String(effectiveTodayOrders)}
              delta={effectiveTodayOrders > 0 ? `GMV ${inr(effectiveTodayGmv)}` : "No orders yet today"}
            />
          </div>

          {/* Row 2: Marketplace Vendors, Logged-in Customers, Product QA Queue & Catalog */}
          <div className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
            <Stat
              icon={Store}
              label="Total Vendors"
              value={String(effectiveTotalVendors)}
              delta={`${effectiveActiveVendors} active · ${stats.pendingApprovals} onboarding review`}
            />
            <Stat
              icon={Users}
              label="Customers Logged In / Active"
              value={String(loggedInCustomerCount)}
              delta={
                customers.length > 0
                  ? `${stats.totalCustomers} registered customer accounts`
                  : `${displayCustomers.length} session customer account(s)`
              }
            />
            <button
              type="button"
              onClick={() => setTab("qa")}
              className="text-left transition hover:-translate-y-0.5"
            >
              <Stat
                icon={ClipboardCheck}
                label="Vendor Products for QA"
                value={String(pendingQaCount)}
                delta={
                  pendingQaCount > 0
                    ? "Click to inspect & approve QA →"
                    : "All vendor uploads reviewed"
                }
              />
            </button>
            <Stat
              icon={Package}
              label="Platform GMV / Catalog"
              value={inr(effectiveGmv)}
              delta={`${stats.totalProducts || catalogProducts.length} products across ${catalogCategories.length} categories`}
            />
          </div>

          {/* Income & Revenue Analytics with Timeframe Filters */}
          <div className="grid gap-6 xl:grid-cols-[2fr_1fr]">
            <Panel title="Income & Revenue Analytics">
              <div className="mb-4 space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap gap-1.5">
                    {([
                      ["daily", "Daily (14d)"],
                      ["weekly", "Weekly"],
                      ["monthly", "Monthly"],
                      ["quarterly", "Quarterly"],
                      ["halfYear", "6 Months"],
                      ["yearly", "1 Year+"],
                      ["custom", "Custom"],
                    ] as const).map(([key, label]) => (
                      <button
                        type="button"
                        key={key}
                        onClick={() => setIncomeRange(key)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-semibold transition",
                          incomeRange === key
                            ? "border-navy bg-navy text-pearl shadow-xs"
                            : "border-border bg-background text-muted-foreground hover:border-gold hover:text-foreground",
                        )}
                      >
                        {label}
                      </button>
                    ))}
                  </div>

                  <div className="inline-flex rounded-full border border-border bg-background p-0.5 text-[11px] font-semibold">
                    <button
                      type="button"
                      onClick={() => setIncomeMetric("income")}
                      className={cn(
                        "rounded-full px-3 py-1 transition",
                        incomeMetric === "income"
                          ? "bg-gold-gradient text-navy shadow-xs"
                          : "text-muted-foreground",
                      )}
                    >
                      Net Income
                    </button>
                    <button
                      type="button"
                      onClick={() => setIncomeMetric("gmv")}
                      className={cn(
                        "rounded-full px-3 py-1 transition",
                        incomeMetric === "gmv"
                          ? "bg-navy text-pearl shadow-xs"
                          : "text-muted-foreground",
                      )}
                    >
                      Gross GMV
                    </button>
                  </div>
                </div>

                {incomeRange === "custom" && (
                  <div className="flex flex-wrap items-center gap-3 rounded-2xl border border-border bg-background/70 px-3.5 py-2.5 text-xs">
                    <span className="flex items-center gap-1.5 font-semibold text-muted-foreground">
                      <Calendar className="h-3.5 w-3.5 text-gold-deep" />
                      Custom Range:
                    </span>
                    <label className="flex items-center gap-1.5">
                      <span className="text-muted-foreground">From</span>
                      <input
                        type="date"
                        value={customStart}
                        onChange={(e) => setCustomStart(e.target.value)}
                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs"
                      />
                    </label>
                    <label className="flex items-center gap-1.5">
                      <span className="text-muted-foreground">To</span>
                      <input
                        type="date"
                        value={customEnd}
                        onChange={(e) => setCustomEnd(e.target.value)}
                        className="rounded-lg border border-border bg-card px-2.5 py-1 text-xs"
                      />
                    </label>
                    <span className="text-[11px] text-muted-foreground">
                      ({incomeAnalytics.rangeDays} day span)
                    </span>
                  </div>
                )}

                <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-4">
                  <div className="rounded-xl border border-border/70 bg-background/60 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Period Income
                    </p>
                    <p className="mt-0.5 font-display text-lg text-gold-deep">
                      {inr(incomeAnalytics.totalIncome)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/60 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Period GMV
                    </p>
                    <p className="mt-0.5 font-display text-lg">
                      {inr(incomeAnalytics.totalGmv)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/60 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Period Orders
                    </p>
                    <p className="mt-0.5 font-display text-lg">{incomeAnalytics.totalOrders}</p>
                  </div>
                  <div className="rounded-xl border border-border/70 bg-background/60 px-3 py-2">
                    <p className="text-[10px] uppercase tracking-wider text-muted-foreground">
                      Avg Daily Income
                    </p>
                    <p className="mt-0.5 font-display text-lg">
                      {inr(incomeAnalytics.avgDailyIncome)}
                    </p>
                  </div>
                </div>
              </div>

              <ResponsiveContainer width="100%" height={240}>
                {incomeRange === "daily" ? (
                  <BarChart data={incomeAnalytics.points}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" fontSize={11} />
                    <YAxis
                      fontSize={11}
                      tickFormatter={(v: number) =>
                        v >= 100000
                          ? `₹${(v / 100000).toFixed(1)}L`
                          : v >= 1000
                            ? `₹${Math.round(v / 1000)}k`
                            : `₹${v}`
                      }
                    />
                    <Tooltip
                      formatter={(v: number) => inr(v)}
                      labelFormatter={(l) => `Date: ${String(l)}`}
                    />
                    <Bar
                      dataKey={incomeMetric}
                      name={incomeMetric === "income" ? "Net Income" : "Gross GMV"}
                      fill={incomeMetric === "income" ? "#c88e5a" : "var(--navy)"}
                      radius={[6, 6, 0, 0]}
                    />
                  </BarChart>
                ) : (
                  <AreaChart data={incomeAnalytics.points}>
                    <defs>
                      <linearGradient id="gaIncome" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="0%"
                          stopColor={incomeMetric === "income" ? "#c88e5a" : "var(--navy)"}
                          stopOpacity={0.42}
                        />
                        <stop
                          offset="100%"
                          stopColor={incomeMetric === "income" ? "#c88e5a" : "var(--navy)"}
                          stopOpacity={0}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                    <XAxis dataKey="label" fontSize={11} />
                    <YAxis
                      fontSize={11}
                      tickFormatter={(v: number) =>
                        v >= 100000
                          ? `₹${(v / 100000).toFixed(1)}L`
                          : v >= 1000
                            ? `₹${Math.round(v / 1000)}k`
                            : `₹${v}`
                      }
                    />
                    <Tooltip formatter={(v: number) => inr(v)} />
                    <Area
                      dataKey={incomeMetric}
                      name={incomeMetric === "income" ? "Net Income" : "Gross GMV"}
                      stroke={incomeMetric === "income" ? "#c88e5a" : "var(--navy)"}
                      strokeWidth={2.5}
                      fill="url(#gaIncome)"
                    />
                  </AreaChart>
                )}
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
              <div className="mt-4 border-t border-border/60 pt-3 space-y-1.5 text-xs">
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Today's Commission Income</span>
                  <b className="text-gold-deep">{inr(effectiveTodayIncome)}</b>
                </div>
                <div className="flex justify-between">
                  <span className="text-muted-foreground">Today's Gross Orders</span>
                  <b>
                    {effectiveTodayOrders} ({inr(effectiveTodayGmv)})
                  </b>
                </div>
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === "qa" && (
        <div className="space-y-5">
          {/* Header + Filter Pills */}
          <div className="flex flex-wrap items-end justify-between gap-3">
            <div>
              <h2 className="font-display text-2xl">Vendor Product QA Review</h2>
              <p className="text-xs text-muted-foreground">
                Click any product to inspect all vendor-submitted photos, variants, specs &amp; pricing, then approve or reject with a reason.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void loadAdminData()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3.5 py-1.5 text-xs font-semibold transition hover:border-gold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
              <input
                value={qaSearch}
                onChange={(e) => setQaSearch(e.target.value)}
                placeholder="Search product, vendor, category..."
                className="rounded-full border border-border bg-card px-4 py-1.5 text-xs outline-none focus:border-gold"
              />
            </div>
          </div>

          {/* Summary KPI Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
            {(
              [
                ["all", "All Products", unifiedQaProducts.length, "text-foreground bg-card"],
                [
                  "pending",
                  "Pending QA",
                  unifiedQaProducts.filter((x) => x.qaStatus === "Pending").length,
                  "text-amber-700 bg-amber-500/10 border-amber-300/60",
                ],
                [
                  "approved",
                  "Approved (Live)",
                  unifiedQaProducts.filter((x) => x.qaStatus === "Approved").length,
                  "text-emerald-700 bg-emerald-500/10 border-emerald-300/60",
                ],
                [
                  "rejected",
                  "Rejected",
                  unifiedQaProducts.filter((x) => x.qaStatus === "Rejected").length,
                  "text-rose-600 bg-rose-500/10 border-rose-300/60",
                ],
              ] as const
            ).map(([key, label, count, cls]) => (
              <button
                key={key}
                type="button"
                onClick={() => setQaFilter(key)}
                className={cn(
                  "rounded-2xl border p-4 text-left transition hover:shadow-xs",
                  qaFilter === key ? "border-navy ring-2 ring-navy/15" : "border-border",
                  cls,
                )}
              >
                <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
                  {label}
                </p>
                <p className="mt-1 font-display text-2xl font-bold">{count}</p>
              </button>
            ))}
          </div>

          {/* Product QA Table */}
          <Panel
            title="All Vendor Products for QA"
            action={
              <span className="text-xs text-muted-foreground">
                Showing{" "}
                {
                  unifiedQaProducts.filter(
                    (x) =>
                      (qaFilter === "all" || x.qaStatus.toLowerCase() === qaFilter) &&
                      (!qaSearch.trim() ||
                        `${x.name} ${x.vendorName} ${x.category}`
                          .toLowerCase()
                          .includes(qaSearch.toLowerCase())),
                  ).length
                }{" "}
                product(s)
              </span>
            }
          >
            {(() => {
              const list = unifiedQaProducts.filter(
                (x) =>
                  (qaFilter === "all" || x.qaStatus.toLowerCase() === qaFilter) &&
                  (!qaSearch.trim() ||
                    `${x.name} ${x.vendorName} ${x.category}`
                      .toLowerCase()
                      .includes(qaSearch.toLowerCase())),
              );
              if (list.length === 0) {
                return (
                  <div className="py-12 text-center">
                    <CheckCircle2 className="mx-auto h-10 w-10 text-emerald-500/80" />
                    <p className="mt-3 text-sm font-semibold">
                      No products found in “{qaFilter}”
                    </p>
                    <p className="mt-1 text-xs text-muted-foreground">
                      Vendor-uploaded products appear here automatically for Admin QA inspection.
                    </p>
                  </div>
                );
              }
              return (
                <div className="overflow-x-auto">
                  <table className={tableCls}>
                    <thead>
                      <tr>
                        <th>Product</th>
                        <th>Vendor</th>
                        <th>Category</th>
                        <th>Price</th>
                        <th>Stock</th>
                        <th>QA Status</th>
                        <th className="text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody>
                      {list.map((item) => (
                        <tr
                          key={item.id}
                          onClick={() => void openQaInspection(item)}
                          className="cursor-pointer transition hover:bg-muted/40"
                        >
                          <td>
                            <div className="flex items-center gap-3">
                              <img
                                src={resolveImg(item.image)}
                                alt={item.name}
                                className="h-11 w-11 shrink-0 rounded-xl border border-border bg-[#faf6ef] object-contain p-1 mix-blend-multiply"
                              />
                              <div className="min-w-0">
                                <p className="line-clamp-1 font-semibold text-foreground">
                                  {item.name}
                                </p>
                                <span className="text-[10px] text-muted-foreground">
                                  ID: {item.id} · {item.submittedAt}
                                </span>
                              </div>
                            </div>
                          </td>
                          <td className="font-medium">{item.vendorName}</td>
                          <td className="capitalize">{item.category}</td>
                          <td className="font-semibold">{inr(item.price)}</td>
                          <td>
                            <span
                              className={cn(
                                "font-semibold",
                                item.stock === 0
                                  ? "text-sale"
                                  : item.stock < 10
                                    ? "text-amber-600"
                                    : "text-emerald-600",
                              )}
                            >
                              {item.stock} units
                            </span>
                          </td>
                          <td>
                            <div className="flex flex-col items-start gap-0.5">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                                  item.qaStatus === "Approved"
                                    ? "bg-emerald-500/15 text-emerald-700"
                                    : item.qaStatus === "Rejected"
                                      ? "bg-rose-500/15 text-rose-600"
                                      : "bg-amber-500/15 text-amber-700",
                                )}
                              >
                                {item.qaStatus === "Approved"
                                  ? "✓ Approved"
                                  : item.qaStatus === "Rejected"
                                    ? "✕ Rejected"
                                    : "⏳ Pending QA"}
                              </span>
                              {item.qaNotes && (
                                <span
                                  className="max-w-[160px] truncate text-[10px] text-rose-600"
                                  title={item.qaNotes}
                                >
                                  {item.qaNotes}
                                </span>
                              )}
                            </div>
                          </td>
                          <td className="text-right">
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                void openQaInspection(item);
                              }}
                              className="rounded-full bg-navy px-3.5 py-1.5 text-[11px] font-semibold text-pearl transition hover:bg-navy-soft"
                            >
                              Inspect Details →
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              );
            })()}
          </Panel>

          {/* Full Product QA Detail Inspection Modal */}
          {inspectQa && (() => {
            const detail = inspectFull ?? inspectQa.fullProduct;
            const gallery = Array.from(
              new Set(
                [
                  ...(detail?.images ?? []),
                  ...(detail?.variants ?? []).flatMap((v) => [
                    ...(v.images ?? []),
                    ...(v.image ? [v.image] : []),
                  ]),
                  inspectQa.image,
                ].filter((u): u is string => Boolean(u && u.trim())),
              ),
            );
            const activeImg = gallery[inspectImgIdx] ?? gallery[0] ?? inspectQa.image;
            const variantList = detail?.variants ?? [];
            const specEntries = Object.entries(detail?.specs ?? {});
            const qaChecks = [
              ["image", "Photo & studio quality verified"],
              ["pricing", "Price & stock accurate"],
              ["details", "Title, category & description clear"],
              ["specs", "Variants & technical specs verified"],
            ] as const;
            const checks = qaChecklist[inspectQa.id] ?? {};
            const checkedCount = qaChecks.filter(([k]) => checks[k]).length;

            return (
              <div
                className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-3 backdrop-blur-sm sm:p-5"
                onClick={() => setInspectQa(null)}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="max-h-[92vh] w-full max-w-5xl overflow-y-auto rounded-3xl bg-background p-5 shadow-luxe sm:p-7"
                >
                  {/* Modal Header */}
                  <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                    <div>
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-display text-2xl">{detail?.name ?? inspectQa.name}</h3>
                        <span
                          className={cn(
                            "rounded-full px-3 py-0.5 text-[11px] font-bold",
                            inspectQa.qaStatus === "Approved"
                              ? "bg-emerald-500/15 text-emerald-700"
                              : inspectQa.qaStatus === "Rejected"
                                ? "bg-rose-500/15 text-rose-600"
                                : "bg-amber-500/15 text-amber-700",
                          )}
                        >
                          {inspectQa.qaStatus === "Pending" ? "Pending QA" : inspectQa.qaStatus}
                        </span>
                      </div>
                      <p className="mt-1 text-xs text-muted-foreground">
                        Vendor: <b className="text-foreground">{inspectQa.vendorName}</b> · Category:{" "}
                        <b className="capitalize text-foreground">
                          {detail?.category ?? inspectQa.category}
                          {detail?.specs?.["Subcategory"] ? ` › ${detail.specs["Subcategory"]}` : ""}
                        </b>{" "}
                        · ID: {inspectQa.id}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setInspectQa(null)}
                      aria-label="Close"
                      className="grid h-9 w-9 place-items-center rounded-full border border-border bg-card hover:border-gold"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  {inspectLoading && (
                    <p className="mb-3 rounded-xl bg-muted/60 px-3 py-2 text-xs text-muted-foreground">
                      Loading complete product details &amp; variants from MySQL…
                    </p>
                  )}

                  <div className="grid gap-6 lg:grid-cols-[1.15fr_340px]">
                    {/* Left: All Vendor-Submitted Details */}
                    <div className="space-y-5">
                      {/* Multi-Photo Gallery */}
                      <div className="rounded-2xl border border-border bg-card p-4">
                        <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                          Product Photos ({gallery.length})
                        </p>
                        <div className="grid aspect-[16/10] w-full place-items-center overflow-hidden rounded-2xl bg-[#faf6ef] p-4">
                          <img
                            src={resolveImg(activeImg)}
                            alt={inspectQa.name}
                            className="h-full w-full object-contain mix-blend-multiply"
                          />
                        </div>
                        {gallery.length > 1 && (
                          <div className="mt-3 flex flex-wrap gap-2">
                            {gallery.map((src, i) => (
                              <button
                                key={i}
                                type="button"
                                onClick={() => {
                                  setInspectImgIdx(i);
                                  const normSrc = resolveImg(src);
                                  const matchIdx = variantList.findIndex(
                                    (v) =>
                                      (v.image && resolveImg(v.image) === normSrc) ||
                                      (v.images ?? []).some((u) => resolveImg(u) === normSrc),
                                  );
                                  if (matchIdx >= 0) setInspectVarIdx(matchIdx);
                                }}
                                className={cn(
                                  "h-14 w-14 overflow-hidden rounded-xl border-2 bg-[#faf6ef] p-1 transition",
                                  i === inspectImgIdx ? "border-gold" : "border-border hover:border-gold/60",
                                )}
                              >
                                <img
                                  src={resolveImg(src)}
                                  alt=""
                                  className="h-full w-full object-contain mix-blend-multiply"
                                />
                              </button>
                            ))}
                          </div>
                        )}
                      </div>

                      {/* Price, Stock & Description (dynamically reflects selected variant!) */}
                      {(() => {
                        const selVar = variantList[inspectVarIdx] ?? variantList[0];
                        return (
                          <div className="rounded-2xl border border-border bg-card p-4 space-y-3">
                            <div className="flex flex-wrap items-center gap-5 border-b border-border/70 pb-3">
                              <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                  {selVar ? `Variant Price` : "Price"}
                                </span>
                                <p className="font-display text-2xl font-bold">
                                  {inr(selVar?.price ?? detail?.price ?? inspectQa.price)}
                                </p>
                              </div>
                              <div>
                                <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                  {selVar ? "Variant Stock" : "Total Stock"}
                                </span>
                                <p className="text-lg font-bold">
                                  {selVar?.stock ?? detail?.stock ?? inspectQa.stock} units
                                </p>
                              </div>
                              {selVar?.color && (
                                <div>
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    Color
                                  </span>
                                  <p className="text-sm font-semibold">{selVar.color}</p>
                                </div>
                              )}
                              {selVar?.size && (
                                <div>
                                  <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                    Option / Size
                                  </span>
                                  <p className="text-sm font-semibold">{selVar.size}</p>
                                </div>
                              )}
                              {detail?.tag && (
                                <span className="rounded-full bg-navy px-3 py-1 text-xs font-semibold text-pearl">
                                  {detail.tag}
                                </span>
                              )}
                            </div>
                            {selVar?.skuCode && (
                              <p className="font-mono text-[11px] text-muted-foreground">
                                Selected SKU: <b className="text-foreground">{selVar.skuCode}</b>
                                {variantList.length > 1
                                  ? ` · Click any photo or row below to switch variant details`
                                  : ""}
                              </p>
                            )}
                            <div>
                              <p className="mb-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                                Description
                              </p>
                              <p className="whitespace-pre-line text-sm leading-relaxed text-foreground">
                                {detail?.description || inspectQa.description || "No description provided."}
                              </p>
                            </div>
                          </div>
                        );
                      })()}

                      {/* Variants Table */}
                      {variantList.length > 0 && (
                        <div className="rounded-2xl border border-border bg-card p-4">
                          <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            Submitted Variants ({variantList.length})
                          </p>
                          <div className="overflow-x-auto">
                            <table className={tableCls}>
                              <thead>
                                <tr>
                                  <th>Photo</th>
                                  <th>Color</th>
                                  <th>Option / Size</th>
                                  <th>SKU</th>
                                  <th>Price</th>
                                  <th>Qty</th>
                                  <th>Status</th>
                                </tr>
                              </thead>
                              <tbody>
                                {variantList.map((v, i) => {
                                  const isSel = i === inspectVarIdx;
                                  return (
                                    <tr
                                      key={v.skuCode || i}
                                      onClick={() => {
                                        setInspectVarIdx(i);
                                        const vPhoto = v.image || v.images?.[0];
                                        if (vPhoto) {
                                          const normV = resolveImg(vPhoto);
                                          const gIdx = gallery.findIndex((g) => resolveImg(g) === normV);
                                          if (gIdx >= 0) setInspectImgIdx(gIdx);
                                        }
                                      }}
                                      className={cn(
                                        "cursor-pointer transition",
                                        isSel ? "bg-gold/15 ring-1 ring-inset ring-gold/50" : "hover:bg-muted/40",
                                      )}
                                    >
                                      <td>
                                        <img
                                          src={resolveImg(v.image || v.images?.[0] || inspectQa.image)}
                                          alt=""
                                          className="h-9 w-9 rounded-lg bg-[#faf6ef] object-contain p-0.5 mix-blend-multiply"
                                        />
                                      </td>
                                      <td className="font-medium">{v.color || "—"}</td>
                                      <td>{v.size || "—"}</td>
                                      <td className="font-mono text-[11px]">{v.skuCode}</td>
                                      <td className="font-semibold">{inr(v.price)}</td>
                                      <td>{v.stock}</td>
                                      <td>
                                        <span
                                          className={cn(
                                            "rounded-full px-2 py-0.5 text-[10px] font-bold",
                                            v.available === false || v.stock === 0
                                              ? "bg-rose-500/15 text-rose-600"
                                              : "bg-emerald-500/15 text-emerald-700",
                                          )}
                                        >
                                          {v.available === false
                                            ? "Disabled"
                                            : v.stock === 0
                                              ? "Out of Stock"
                                              : "Active"}
                                        </span>
                                      </td>
                                    </tr>
                                  );
                                })}
                              </tbody>
                            </table>
                          </div>
                        </div>
                      )}

                      {/* Amazon-style Technical Specifications Table */}
                      {specEntries.length > 0 && (
                        <div className="overflow-hidden rounded-2xl border border-border bg-card">
                          <div className="border-b border-border bg-pearl-gradient/60 px-4 py-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            Technical Specifications
                          </div>
                          <div className="divide-y divide-border/70">
                            {specEntries.map(([k, v]) => (
                              <div
                                key={k}
                                className="grid grid-cols-[160px_1fr] gap-3 px-4 py-2.5 text-xs"
                              >
                                <span className="font-semibold text-muted-foreground">{k}</span>
                                <span className="font-medium text-foreground">{v}</span>
                              </div>
                            ))}
                          </div>
                        </div>
                      )}
                    </div>

                    {/* Right: QA Decision Panel */}
                    <div className="space-y-4 lg:sticky lg:top-0 lg:h-fit">
                      <div className="space-y-4 rounded-2xl border border-border bg-card p-5 shadow-xs">
                        <div>
                          <div className="mb-1.5 flex items-center justify-between text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            <span>QA Checklist</span>
                            <span className="text-gold-deep">
                              {checkedCount}/{qaChecks.length}
                            </span>
                          </div>
                          <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                            <div
                              className="h-full rounded-full bg-gold-gradient transition-all"
                              style={{ width: `${(checkedCount / qaChecks.length) * 100}%` }}
                            />
                          </div>
                        </div>

                        <div className="space-y-2">
                          {qaChecks.map(([k, label]) => (
                            <label
                              key={k}
                              className="flex cursor-pointer items-center gap-2.5 rounded-xl border border-border/70 bg-background/60 px-3 py-2 text-xs font-medium hover:border-gold/50"
                            >
                              <input
                                type="checkbox"
                                checked={Boolean(checks[k])}
                                onChange={(e) =>
                                  setQaChecklist((prev) => ({
                                    ...prev,
                                    [inspectQa.id]: {
                                      ...(prev[inspectQa.id] ?? {}),
                                      [k]: e.target.checked,
                                    },
                                  }))
                                }
                                className="h-4 w-4 accent-gold"
                              />
                              <span>{label}</span>
                            </label>
                          ))}
                        </div>

                        <div>
                          <label className="mb-1.5 block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                            QA Note / Rejection Reason
                          </label>
                          <textarea
                            rows={4}
                            value={qaNotes[inspectQa.id] ?? inspectQa.qaNotes ?? ""}
                            onChange={(e) =>
                              setQaNotes((prev) => ({ ...prev, [inspectQa.id]: e.target.value }))
                            }
                            placeholder="Write why this product is rejected (or any feedback). Vendors see this exact message in their dashboard."
                            className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
                          />
                        </div>

                        <div className="space-y-2 pt-1">
                          <button
                            type="button"
                            onClick={async () => {
                              await handleQaDecision(inspectQa, "Approved");
                              setInspectQa(null);
                            }}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gold-gradient px-5 py-3 text-xs font-bold text-navy shadow-gold transition hover:opacity-95"
                          >
                            <CheckCircle2 className="h-4 w-4" />
                            Approve &amp; Publish Live
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const reason = (qaNotes[inspectQa.id] ?? inspectQa.qaNotes ?? "").trim();
                              if (!reason) {
                                toast.error("Please enter a rejection reason first.");
                                return;
                              }
                              await handleQaDecision(inspectQa, "Rejected");
                              setInspectQa(null);
                            }}
                            className="inline-flex w-full items-center justify-center gap-2 rounded-full border border-rose-300 bg-rose-500/10 px-5 py-2.5 text-xs font-bold text-rose-600 transition hover:bg-rose-500/20"
                          >
                            <XCircle className="h-4 w-4" />
                            Reject with Reason
                          </button>
                        </div>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
      )}

      {tab === "vendors" && (() => {
        const displayVendors =
          vendors.length > 0
            ? vendors
            : catalogVendors.map((v) => ({
              id: v.id,
              name: v.name,
              slug: v.id,
              city: v.city || "Ahmedabad",
              rating: v.rating || 5,
              sales: v.followers || 0,
              commission: v.commission ?? 10,
              verified: v.verified,
              status: (v.status === "approved" ? "Active" : v.status === "rejected" ? "Suspended" : "Pending") as
                | "Active"
                | "Pending"
                | "Suspended",
              tier: (v.owner ? "Elite" : v.verified ? "Pro" : "Starter") as
                | "Elite"
                | "Pro"
                | "Starter",
            }));

        const pendingAppCount = sellerApps.filter((a) => a.status === "Pending").length;
        const activeVendorCount = displayVendors.filter((v) => v.status === "Active").length;
        const suspendedVendorCount = displayVendors.filter((v) => v.status === "Suspended").length;

        const filteredVendors = displayVendors.filter(
          (v) =>
            (vendorStatusFilter === "all" || v.status === vendorStatusFilter) &&
            (!vendorSearch.trim() ||
              `${v.name} ${v.city} ${v.id}`
                .toLowerCase()
                .includes(vendorSearch.toLowerCase())),
        );

        return (
          <div className="space-y-5">
            {/* Header + Sub-tabs */}
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap items-center gap-2">
                <button
                  type="button"
                  onClick={() => setVendorsSubTab("directory")}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition",
                    vendorsSubTab === "directory"
                      ? "bg-navy text-pearl shadow-xs"
                      : "border border-border bg-card text-muted-foreground hover:border-gold hover:text-foreground",
                  )}
                >
                  <Store className="h-3.5 w-3.5" />
                  All Vendors ({displayVendors.length})
                </button>
                <button
                  type="button"
                  onClick={() => setVendorsSubTab("applications")}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-4 py-2 text-xs font-semibold transition",
                    vendorsSubTab === "applications"
                      ? "bg-navy text-pearl shadow-xs"
                      : "border border-border bg-card text-muted-foreground hover:border-gold hover:text-foreground",
                  )}
                >
                  <ShieldCheck className="h-3.5 w-3.5" />
                  Onboarding Verification ({sellerApps.length})
                  {pendingAppCount > 0 && (
                    <span className="rounded-full bg-gold px-2 py-0.5 text-[10px] font-bold text-navy">
                      {pendingAppCount}
                    </span>
                  )}
                </button>
              </div>
              <button
                type="button"
                onClick={() => void loadAdminData()}
                className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold hover:border-gold"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                Refresh
              </button>
            </div>

            {vendorsSubTab === "directory" ? (
              <>
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  {(
                    [
                      ["all", "Total Vendors", displayVendors.length, "bg-card text-foreground"],
                      [
                        "Active",
                        "Active Stores",
                        activeVendorCount,
                        "bg-emerald-500/10 text-emerald-700 border-emerald-300/60",
                      ],
                      [
                        "Pending",
                        "Pending Store",
                        displayVendors.filter((v) => v.status === "Pending").length,
                        "bg-amber-500/10 text-amber-700 border-amber-300/60",
                      ],
                      [
                        "Suspended",
                        "Suspended",
                        suspendedVendorCount,
                        "bg-rose-500/10 text-rose-600 border-rose-300/60",
                      ],
                    ] as const
                  ).map(([key, label, count, cls]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setVendorStatusFilter(key)}
                      className={cn(
                        "rounded-2xl border p-4 text-left transition hover:shadow-xs",
                        vendorStatusFilter === key
                          ? "border-navy ring-2 ring-navy/15"
                          : "border-border",
                        cls,
                      )}
                    >
                      <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">
                        {label}
                      </p>
                      <p className="mt-1 font-display text-2xl font-bold">{count}</p>
                    </button>
                  ))}
                </div>

                <Panel
                  title="Marketplace Vendors"
                  action={
                    <input
                      value={vendorSearch}
                      onChange={(e) => setVendorSearch(e.target.value)}
                      placeholder="Search vendor name, city, ID…"
                      className="rounded-full border border-border bg-background px-4 py-1.5 text-xs outline-none focus:border-gold"
                    />
                  }
                >
                  {filteredVendors.length === 0 ? (
                    <div className="py-12 text-center">
                      <Store className="mx-auto h-10 w-10 text-muted-foreground/60" />
                      <p className="mt-3 text-sm font-semibold">No vendors found</p>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className={tableCls}>
                        <thead>
                          <tr>
                            <th>Vendor / Store</th>
                            <th>City</th>
                            <th>Tier</th>
                            <th>Rating</th>
                            <th>Commission</th>
                            <th>Status</th>
                            <th className="text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredVendors.map((v) => (
                            <tr key={v.id}>
                              <td>
                                <p className="font-semibold text-foreground">{v.name}</p>
                                <span className="text-[10px] text-muted-foreground">ID: {v.id}</span>
                              </td>
                              <td>{v.city}</td>
                              <td>
                                <span className="rounded-full border border-border bg-background px-2.5 py-0.5 text-[11px] font-semibold">
                                  {v.tier}
                                  {v.verified ? " · Verified" : ""}
                                </span>
                              </td>
                              <td className="font-semibold">★ {v.rating.toFixed(1)}</td>
                              <td className="font-semibold">{v.commission}%</td>
                              <td>
                                <span
                                  className={cn(
                                    "rounded-full px-2.5 py-1 text-[11px] font-bold",
                                    v.status === "Active"
                                      ? "bg-emerald-500/15 text-emerald-700"
                                      : v.status === "Suspended"
                                        ? "bg-rose-500/15 text-rose-600"
                                        : "bg-amber-500/15 text-amber-700",
                                  )}
                                >
                                  {v.status}
                                </span>
                              </td>
                              <td className="text-right">
                                <div className="inline-flex items-center gap-1.5">
                                  {v.status !== "Active" ? (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const ok = await updateVendorStatusFn({
                                          data: { vendorId: v.id, status: "approved" },
                                        });
                                        if (ok) {
                                          setVendors((prev) =>
                                            prev.map((x) =>
                                              x.id === v.id ? { ...x, status: "Active" } : x,
                                            ),
                                          );
                                          toast.success(`${v.name} activated`);
                                        }
                                      }}
                                      className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-bold text-emerald-700 hover:bg-emerald-500/25"
                                    >
                                      Activate
                                    </button>
                                  ) : (
                                    <button
                                      type="button"
                                      onClick={async () => {
                                        const ok = await updateVendorStatusFn({
                                          data: { vendorId: v.id, status: "suspended" },
                                        });
                                        if (ok) {
                                          setVendors((prev) =>
                                            prev.map((x) =>
                                              x.id === v.id ? { ...x, status: "Suspended" } : x,
                                            ),
                                          );
                                          toast.success(`${v.name} suspended`);
                                        }
                                      }}
                                      className="rounded-full border border-rose-300 bg-rose-500/10 px-3 py-1 text-[11px] font-bold text-rose-600 hover:bg-rose-500/20"
                                    >
                                      Suspend
                                    </button>
                                  )}
                                  <Link
                                    to="/vendor/$id"
                                    params={{ id: v.id }}
                                    className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold hover:border-gold"
                                  >
                                    Store →
                                  </Link>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>
              </>
            ) : (
              <div className="space-y-5">

                <div className="flex flex-wrap items-end justify-between gap-3">

                  <div>

                    <h2 className="font-display text-2xl">Vendor Onboarding Verification</h2>

                    <p className="text-xs text-muted-foreground">

                      Inspect submitted business, KYC/tax, pickup address &amp; bank details. Approving a vendor automatically creates their login account, generates a password, and emails it to them.

                    </p>

                  </div>

                  <button

                    type="button"

                    onClick={() => void loadAdminData()}

                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-1.5 text-xs font-semibold hover:border-gold"

                  >

                    <RefreshCw className="h-3.5 w-3.5" />

                    Refresh

                  </button>

                </div>



                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">

                  {(

                    [

                      ["all", "All Applications", sellerApps.length, "bg-card text-foreground"],

                      [

                        "Pending",

                        "Pending Review",

                        sellerApps.filter((a) => a.status === "Pending").length,

                        "bg-amber-500/10 text-amber-700 border-amber-300/60",

                      ],

                      [

                        "Approved",

                        "Approved",

                        sellerApps.filter((a) => a.status === "Approved").length,

                        "bg-emerald-500/10 text-emerald-700 border-emerald-300/60",

                      ],

                      [

                        "Rejected",

                        "Rejected",

                        sellerApps.filter((a) => a.status === "Rejected").length,

                        "bg-rose-500/10 text-rose-600 border-rose-300/60",

                      ],

                    ] as const

                  ).map(([key, label, count, cls]) => (

                    <button

                      key={key}

                      type="button"

                      onClick={() => setAppFilter(key)}

                      className={cn(

                        "rounded-2xl border p-4 text-left transition hover:shadow-xs",

                        appFilter === key ? "border-navy ring-2 ring-navy/15" : "border-border",

                        cls,

                      )}

                    >

                      <p className="text-[11px] font-semibold uppercase tracking-wider opacity-80">

                        {label}

                      </p>

                      <p className="mt-1 font-display text-2xl font-bold">{count}</p>

                    </button>

                  ))}

                </div>



                <Panel title="Seller Applications">

                  {(() => {

                    const filtered = sellerApps.filter(

                      (a) => appFilter === "all" || a.status === appFilter,

                    );

                    if (filtered.length === 0) {

                      return (

                        <div className="py-12 text-center">

                          <ShieldCheck className="mx-auto h-10 w-10 text-gold-deep/70" />

                          <p className="mt-3 text-sm font-semibold">No applications in “{appFilter}”</p>

                          <p className="mt-1 text-xs text-muted-foreground">

                            When a new vendor registers on /seller, all their details appear here for verification.

                          </p>

                        </div>

                      );

                    }

                    return (

                      <div className="overflow-x-auto">

                        <table className={tableCls}>

                          <thead>

                            <tr>

                              <th>Store / Brand</th>

                              <th>Owner</th>

                              <th>Email &amp; Mobile</th>

                              <th>City / State</th>

                              <th>Submitted</th>

                              <th>Status</th>

                              <th className="text-right">Action</th>

                            </tr>

                          </thead>

                          <tbody>

                            {filtered.map((app) => (

                              <tr

                                key={app.id}

                                onClick={() => setInspectApp(app)}

                                className="cursor-pointer transition hover:bg-muted/40"

                              >

                                <td>

                                  <p className="font-semibold text-foreground">{app.storeName}</p>

                                  <span className="text-[10px] text-muted-foreground">

                                    {app.details?.businessType || app.category}

                                  </span>

                                </td>

                                <td className="font-medium">{app.ownerName}</td>

                                <td>

                                  <p className="text-xs font-medium">{app.email}</p>

                                  {app.details?.phone && (

                                    <span className="text-[10px] text-muted-foreground">

                                      {app.details.phone}

                                    </span>

                                  )}

                                </td>

                                <td>

                                  {app.details?.city

                                    ? `${app.details.city}${app.details.state ? `, ${app.details.state}` : ""}`

                                    : "—"}

                                </td>

                                <td className="text-xs text-muted-foreground">{app.submittedAt}</td>

                                <td>

                                  <span

                                    className={cn(

                                      "rounded-full px-2.5 py-1 text-[11px] font-bold",

                                      app.status === "Approved"

                                        ? "bg-emerald-500/15 text-emerald-700"

                                        : app.status === "Rejected"

                                          ? "bg-rose-500/15 text-rose-600"

                                          : "bg-amber-500/15 text-amber-700",

                                    )}

                                  >

                                    {app.status}

                                  </span>

                                </td>

                                <td className="text-right">

                                  <button

                                    type="button"

                                    onClick={(e) => {

                                      e.stopPropagation();

                                      setInspectApp(app);

                                    }}

                                    className="rounded-full bg-navy px-3.5 py-1.5 text-[11px] font-semibold text-pearl hover:bg-navy-soft"

                                  >

                                    Verify Details →

                                  </button>

                                </td>

                              </tr>

                            ))}

                          </tbody>

                        </table>

                      </div>

                    );

                  })()}

                </Panel>



                {/* Full Vendor Application Verification Modal */}

                {inspectApp && (

                  <div

                    className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-3 backdrop-blur-sm sm:p-5"

                    onClick={() => setInspectApp(null)}

                  >

                    <div

                      onClick={(e) => e.stopPropagation()}

                      className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-3xl bg-background p-6 shadow-luxe sm:p-7"

                    >

                      <div className="mb-5 flex items-start justify-between gap-3 border-b border-border pb-4">

                        <div>

                          <div className="flex flex-wrap items-center gap-2">

                            <h3 className="font-display text-2xl">{inspectApp.storeName}</h3>

                            <span

                              className={cn(

                                "rounded-full px-3 py-0.5 text-[11px] font-bold",

                                inspectApp.status === "Approved"

                                  ? "bg-emerald-500/15 text-emerald-700"

                                  : inspectApp.status === "Rejected"

                                    ? "bg-rose-500/15 text-rose-600"

                                    : "bg-amber-500/15 text-amber-700",

                              )}

                            >

                              {inspectApp.status}

                            </span>

                          </div>

                          <p className="mt-1 text-xs text-muted-foreground">

                            Submitted {inspectApp.submittedAt} · Application #{inspectApp.id}

                          </p>

                        </div>

                        <button

                          type="button"

                          onClick={() => setInspectApp(null)}

                          aria-label="Close"

                          className="grid h-9 w-9 place-items-center rounded-full border border-border bg-card hover:border-gold"

                        >

                          <X className="h-4 w-4" />

                        </button>

                      </div>



                      <div className="space-y-4">

                        {/* Business & Contact */}

                        <div className="rounded-2xl border border-border bg-card p-4">

                          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">

                            Business &amp; Contact Information

                          </p>

                          <div className="grid gap-3 text-xs sm:grid-cols-2">

                            <div>

                              <span className="text-muted-foreground">Owner / Signatory</span>

                              <p className="mt-0.5 font-semibold">{inspectApp.ownerName}</p>

                            </div>

                            <div>

                              <span className="text-muted-foreground">Business Type</span>

                              <p className="mt-0.5 font-semibold">

                                {inspectApp.details?.businessType || inspectApp.category || "—"}

                              </p>

                            </div>

                            <div>

                              <span className="text-muted-foreground">Email (Login ID)</span>

                              <p className="mt-0.5 font-semibold">{inspectApp.email}</p>

                            </div>

                            <div>

                              <span className="text-muted-foreground">Mobile / WhatsApp</span>

                              <p className="mt-0.5 font-semibold">{inspectApp.details?.phone || "—"}</p>

                            </div>

                            {inspectApp.details?.website && (

                              <div className="sm:col-span-2">

                                <span className="text-muted-foreground">Website / Instagram</span>

                                <p className="mt-0.5 font-semibold">{inspectApp.details.website}</p>

                              </div>

                            )}

                            {inspectApp.details?.tagline && (

                              <div className="sm:col-span-2">

                                <span className="text-muted-foreground">About Store</span>

                                <p className="mt-0.5 leading-relaxed">{inspectApp.details.tagline}</p>

                              </div>

                            )}

                          </div>

                        </div>



                        {/* Tax / KYC & Pickup Address */}

                        <div className="rounded-2xl border border-border bg-card p-4">

                          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">

                            Tax / KYC &amp; Pickup Address

                          </p>

                          <div className="grid gap-3 text-xs sm:grid-cols-2">

                            <div>

                              <span className="text-muted-foreground">GSTIN</span>

                              <p className="mt-0.5 font-mono font-semibold">

                                {inspectApp.details?.gstin || "Not provided"}

                              </p>

                            </div>

                            <div>

                              <span className="text-muted-foreground">PAN Number</span>

                              <p className="mt-0.5 font-mono font-semibold">

                                {inspectApp.details?.pan || "Not provided"}

                              </p>

                            </div>

                            <div className="sm:col-span-2">

                              <span className="text-muted-foreground">Pickup / Warehouse Address</span>

                              <p className="mt-0.5 font-semibold">

                                {[

                                  inspectApp.details?.address,

                                  inspectApp.details?.city,

                                  inspectApp.details?.state,

                                  inspectApp.details?.pincode,

                                ]

                                  .filter(Boolean)

                                  .join(", ") || "Not provided"}

                              </p>

                            </div>

                          </div>

                        </div>



                        {/* Bank Payout Details */}

                        <div className="rounded-2xl border border-border bg-card p-4">

                          <p className="mb-3 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">

                            Bank Payout Account

                          </p>

                          <div className="grid gap-3 text-xs sm:grid-cols-2">

                            <div>

                              <span className="text-muted-foreground">Account Holder</span>

                              <p className="mt-0.5 font-semibold">

                                {inspectApp.details?.accountHolder || "—"}

                              </p>

                            </div>

                            <div>

                              <span className="text-muted-foreground">Bank Name</span>

                              <p className="mt-0.5 font-semibold">

                                {inspectApp.details?.bankName || "—"}

                              </p>

                            </div>

                            <div>

                              <span className="text-muted-foreground">Account Number</span>

                              <p className="mt-0.5 font-mono font-semibold">

                                {inspectApp.details?.accountNumber || "—"}

                              </p>

                            </div>

                            <div>

                              <span className="text-muted-foreground">IFSC Code</span>

                              <p className="mt-0.5 font-mono font-semibold">

                                {inspectApp.details?.ifsc || "—"}

                              </p>

                            </div>

                          </div>

                        </div>

                      </div>



                      <div className="mt-6 flex flex-wrap items-center justify-end gap-2.5 border-t border-border pt-4">

                        <button

                          type="button"

                          onClick={() => void handleApproveRejectApp(inspectApp.id, "Rejected")}

                          className="rounded-full border border-rose-300 bg-rose-500/10 px-5 py-2.5 text-xs font-bold text-rose-600 hover:bg-rose-500/20"

                        >

                          Reject Application

                        </button>

                        <button

                          type="button"

                          onClick={() => void handleApproveRejectApp(inspectApp.id, "Approved")}

                          className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold hover:opacity-95"

                        >

                          <CheckCircle2 className="h-4 w-4" />

                          Approve &amp; Send Login Password

                        </button>

                      </div>

                    </div>

                  </div>

                )}



                {/* Auto-Generated Credentials Modal */}

                {issuedCreds && (

                  <div

                    className="fixed inset-0 z-[60] grid place-items-center bg-navy/60 p-4 backdrop-blur-sm"

                    onClick={() => setIssuedCreds(null)}

                  >

                    <div

                      onClick={(e) => e.stopPropagation()}

                      className="w-full max-w-md rounded-3xl border border-gold/40 bg-card p-6 text-center shadow-luxe"

                    >

                      <div className="mx-auto grid h-14 w-14 place-items-center rounded-full bg-emerald-500/15 text-emerald-600">

                        <CheckCircle2 className="h-7 w-7" />

                      </div>

                      <h3 className="mt-3 font-display text-2xl">Vendor Approved!</h3>

                      <p className="mt-1 text-xs text-muted-foreground">

                        <b>{issuedCreds.storeName}</b> can now log in using these auto-generated credentials.

                      </p>



                      <div className="mt-4 space-y-2 rounded-2xl border border-gold/40 bg-[#faf6ef] p-4 text-left text-xs">

                        <div>

                          <span className="text-muted-foreground">Login Email</span>

                          <p className="font-mono text-sm font-bold text-navy">{issuedCreds.email}</p>

                        </div>

                        <div>

                          <span className="text-muted-foreground">Generated Password</span>

                          <p className="font-mono text-base font-bold text-navy">{issuedCreds.password}</p>

                        </div>

                      </div>



                      <p

                        className={cn(

                          "mt-3 rounded-xl px-3 py-2 text-[11px] font-medium",

                          issuedCreds.emailSent

                            ? "bg-emerald-500/10 text-emerald-700"

                            : "bg-amber-500/10 text-amber-800",

                        )}

                      >

                        {issuedCreds.emailNote}

                      </p>



                      <div className="mt-5 flex justify-center gap-2">

                        <button

                          type="button"

                          onClick={() => {

                            void navigator.clipboard?.writeText(

                              `Email: ${issuedCreds.email}\nPassword: ${issuedCreds.password}`,

                            );

                            toast.success("Login credentials copied!");

                          }}

                          className="rounded-full border border-border px-5 py-2 text-xs font-semibold hover:border-gold"

                        >

                          Copy Credentials

                        </button>

                        <button

                          type="button"

                          onClick={() => setIssuedCreds(null)}

                          className="rounded-full bg-navy px-6 py-2 text-xs font-semibold text-pearl"

                        >

                          Done

                        </button>

                      </div>

                    </div>

                  </div>

                )}
              </div>
            )}
          </div>
        );
      })()}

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
                <th>Status</th>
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
                  <td colSpan={6} className="py-8 text-center text-sm text-muted-foreground">
                    No customer accounts registered yet.
                  </td>
                </tr>
              )}
            </tbody>
          </table>
        </Panel>
      )}

      {tab === "payouts" && (
        <div className="space-y-5">
          {/* Summary Strip */}
          <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Pending Disbursement
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-amber-700">
                {inr(
                  payouts
                    .filter((p) => p.status === "Requested" || p.status === "Processing")
                    .reduce((acc, p) => acc + p.amount, 0),
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Settled (Paid)
              </p>
              <p className="mt-1 font-display text-2xl font-bold text-emerald-700">
                {inr(
                  payouts
                    .filter((p) => p.status === "Paid")
                    .reduce((acc, p) => acc + p.amount, 0),
                )}
              </p>
            </div>
            <div className="rounded-2xl border border-border bg-card p-4 col-span-2 sm:col-span-1">
              <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                Total Transactions
              </p>
              <p className="mt-1 font-display text-2xl font-bold">{payouts.length}</p>
            </div>
          </div>

          <Panel title="Vendor Settlement Requests & Transactions (MySQL `vendor_payouts`)">
            {payouts.length ? (
              <div className="overflow-x-auto">
                <table className={tableCls}>
                  <thead>
                    <tr>
                      <th>Payout ID</th>
                      <th>Vendor &amp; Registered Bank</th>
                      <th>Amount</th>
                      <th>Requested</th>
                      <th>Status</th>
                      <th>Transaction Ref</th>
                      <th className="text-right">Action</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr
                        key={p.id}
                        onClick={() => {
                          setManualUtr("");
                          setInspectPayout(p);
                        }}
                        className="cursor-pointer transition hover:bg-muted/40"
                      >
                        <td className="font-mono text-xs font-semibold">{p.id}</td>
                        <td>
                          <p className="font-semibold text-foreground">{p.vendorName}</p>
                          <span className="text-[10px] text-muted-foreground">
                            {p.vendorDetails?.bankName
                              ? `${p.vendorDetails.bankName} · ${p.vendorDetails.accountNumber || ""} (${p.vendorDetails.ifsc || ""})`
                              : p.vendorDetails?.email || p.vendorId}
                          </span>
                        </td>
                        <td className="font-bold">{inr(p.amount)}</td>
                        <td className="text-xs">{p.date}</td>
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
                        <td className="font-mono text-[11px] text-muted-foreground">
                          {p.referenceId || "Pending"}
                        </td>
                        <td className="text-right">
                          {p.status === "Requested" || p.status === "Processing" ? (
                            <div
                              className="inline-flex items-center gap-2"
                              onClick={(e) => e.stopPropagation()}
                            >
                              <button
                                type="button"
                                onClick={() => {
                                  setManualUtr("");
                                  setInspectPayout(p);
                                }}
                                className="rounded-full bg-gold-gradient px-3.5 py-1.5 text-xs font-bold text-navy shadow-gold transition hover:opacity-90"
                              >
                                Inspect &amp; Pay →
                              </button>
                              <button
                                type="button"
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
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                setInspectPayout(p);
                              }}
                              className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold hover:border-gold"
                            >
                              Details
                            </button>
                          )}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No vendor settlement requests yet.
              </div>
            )}
          </Panel>

          {/* Vendor Payout Details & Razorpay Transfer Modal */}
          {inspectPayout && (
            <div
              className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-3 backdrop-blur-sm sm:p-5"
              onClick={() => setInspectPayout(null)}
            >
              <div
                onClick={(e) => e.stopPropagation()}
                className="max-h-[92vh] w-full max-w-2xl overflow-y-auto rounded-3xl bg-background p-6 shadow-luxe"
              >
                <div className="mb-4 flex items-start justify-between border-b border-border pb-3">
                  <div>
                    <div className="flex flex-wrap items-center gap-2">
                      <h3 className="font-display text-2xl">Vendor Payout Details</h3>
                      <span
                        className={cn(
                          "rounded-full px-2.5 py-0.5 text-[11px] font-bold",
                          inspectPayout.status === "Paid"
                            ? "bg-emerald-500/15 text-emerald-700"
                            : inspectPayout.status === "Rejected"
                              ? "bg-rose-500/15 text-rose-600"
                              : "bg-amber-500/15 text-amber-700",
                        )}
                      >
                        {inspectPayout.status}
                      </span>
                    </div>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Payout <b className="font-mono text-foreground">{inspectPayout.id}</b> · Requested{" "}
                      {inspectPayout.date}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setInspectPayout(null)}
                    aria-label="Close"
                    className="grid h-9 w-9 place-items-center rounded-full border border-border bg-card hover:border-gold"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="space-y-4">
                  {/* Amount Banner */}
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/40 bg-[#faf6ef] px-5 py-4">
                    <div>
                      <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Settlement Amount
                      </span>
                      <p className="font-display text-3xl font-bold text-navy">
                        {inr(inspectPayout.amount)}
                      </p>
                    </div>
                    {inspectPayout.referenceId && (
                      <div className="text-right">
                        <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                          Transaction Ref / Razorpay ID
                        </span>
                        <p className="font-mono text-xs font-bold text-emerald-700">
                          {inspectPayout.referenceId}
                        </p>
                        {inspectPayout.paidAt && (
                          <p className="text-[10px] text-muted-foreground">
                            Paid on {inspectPayout.paidAt}
                          </p>
                        )}
                      </div>
                    )}
                  </div>

                  {/* Vendor Business & Contact Info */}
                  <div className="rounded-2xl border border-border bg-card p-4">
                    <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Vendor &amp; Business Details
                    </p>
                    <div className="grid gap-3 text-xs sm:grid-cols-2">
                      <div>
                        <span className="text-muted-foreground">Store Name</span>
                        <p className="mt-0.5 font-semibold">{inspectPayout.vendorName}</p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Owner / Signatory</span>
                        <p className="mt-0.5 font-semibold">
                          {inspectPayout.vendorDetails?.ownerName || "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Email</span>
                        <p className="mt-0.5 font-semibold">
                          {inspectPayout.vendorDetails?.email || "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Mobile / WhatsApp</span>
                        <p className="mt-0.5 font-semibold">
                          {inspectPayout.vendorDetails?.phone || "—"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">GSTIN</span>
                        <p className="mt-0.5 font-mono font-semibold">
                          {inspectPayout.vendorDetails?.gstin || "Not provided"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">PAN</span>
                        <p className="mt-0.5 font-mono font-semibold">
                          {inspectPayout.vendorDetails?.pan || "Not provided"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Registered Bank Account Details */}
                  <div className="rounded-2xl border border-border bg-card p-4">
                    <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                      Registered Bank Account (For Payout)
                    </p>
                    <div className="grid gap-3 text-xs sm:grid-cols-2">
                      <div>
                        <span className="text-muted-foreground">Account Holder Name</span>
                        <p className="mt-0.5 font-semibold">
                          {inspectPayout.vendorDetails?.accountHolder || "Not on file"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Bank Name</span>
                        <p className="mt-0.5 font-semibold">
                          {inspectPayout.vendorDetails?.bankName || "Not on file"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">Account Number</span>
                        <p className="mt-0.5 font-mono font-semibold">
                          {inspectPayout.vendorDetails?.accountNumber || "Not on file"}
                        </p>
                      </div>
                      <div>
                        <span className="text-muted-foreground">IFSC Code</span>
                        <p className="mt-0.5 font-mono font-semibold">
                          {inspectPayout.vendorDetails?.ifsc || "Not on file"}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Payment Actions */}
                  {(inspectPayout.status === "Requested" ||
                    inspectPayout.status === "Processing") && (
                    <div className="space-y-3 rounded-2xl border border-border bg-card p-4">
                      <button
                        type="button"
                        disabled={payingPayout}
                        onClick={() => void handleRazorpayVendorTransfer(inspectPayout)}
                        className="shimmer inline-flex w-full items-center justify-center gap-2 rounded-full bg-gold-gradient px-6 py-3 text-xs font-bold text-navy shadow-gold transition hover:opacity-95 disabled:opacity-50"
                      >
                        <CreditCard className="h-4 w-4" />
                        {payingPayout
                          ? "Connecting to Razorpay..."
                          : `Transfer ${inr(inspectPayout.amount)} via Razorpay`}
                      </button>

                      <div className="flex flex-wrap items-center gap-2 pt-1">
                        <input
                          value={manualUtr}
                          onChange={(e) => setManualUtr(e.target.value)}
                          placeholder="Or enter manual NEFT/IMPS UTR reference..."
                          className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs font-mono outline-none focus:border-gold"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            void handleReleasePayout(
                              inspectPayout.id,
                              inspectPayout.vendorName,
                              inspectPayout.amount,
                              manualUtr.trim() || undefined,
                            )
                          }
                          className="rounded-full border border-border px-4 py-2 text-xs font-semibold hover:border-gold"
                        >
                          Manual Settle
                        </button>
                      </div>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* Razorpay Test Mode Transfer Modal */}
          <RazorpayTestModal
            open={Boolean(rzpPayoutModal)}
            amountRupees={rzpPayoutModal?.amountRupees ?? 0}
            razorpayOrderId={rzpPayoutModal?.razorpayOrderId ?? ""}
            customerName={
              rzpPayoutModal?.payout.vendorDetails?.accountHolder ||
              rzpPayoutModal?.payout.vendorName ||
              "Vendor"
            }
            customerPhone={rzpPayoutModal?.payout.vendorDetails?.phone || "9999999999"}
            onClose={() => setRzpPayoutModal(null)}
            onFailure={(msg) => toast.error(msg || "Razorpay transfer failed")}
            onSuccess={async (payload) => {
              if (!rzpPayoutModal) return;
              const target = rzpPayoutModal.payout;
              await verifyRazorpayPaymentFn({
                data: {
                  mode: "simulator",
                  razorpayOrderId: payload.razorpayOrderId,
                  razorpayPaymentId: payload.razorpayPaymentId,
                  razorpaySignature: payload.razorpaySignature,
                },
              }).catch(() => ({ verified: true }));
              setRzpPayoutModal(null);
              await handleReleasePayout(
                target.id,
                target.vendorName,
                target.amount,
                payload.razorpayPaymentId,
              );
            }}
          />
        </div>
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
                            if (ok) {
                              setDbCategories((prev) =>
                                prev.map((x) =>
                                  x.id === cat.id ? { ...x, commissionRate: rate } : x,
                                ),
                              );
                            }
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
        <div className="space-y-5">
          {/* Courier Services Manager */}
          <Panel
            title={`Courier Services (${couriers.length})`}
            action={
              <button
                type="button"
                onClick={() => setCourierManagerOpen((v) => !v)}
                className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-1.5 text-xs font-semibold text-pearl transition hover:bg-navy-soft"
              >
                <Truck className="h-3.5 w-3.5 text-gold-soft" />
                {courierManagerOpen ? "Hide Couriers" : "Add / Manage Couriers"}
              </button>
            }
          >
            {courierManagerOpen ? (
              <div className="space-y-4">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!newCourier.name.trim() || !newCourier.trackingUrl.trim()) {
                      toast.error("Enter courier name and tracking URL");
                      return;
                    }
                    const res = await createCourierServiceFn({
                      data: {
                        name: newCourier.name.trim(),
                        trackingUrl: newCourier.trackingUrl.trim(),
                      },
                    });
                    if (res.success && res.courier) {
                      setCouriers((prev) => [...prev, res.courier!]);
                      setNewCourier({ name: "", trackingUrl: "" });
                      toast.success(`Added courier: ${res.courier.name}`);
                    } else {
                      toast.error("Could not add courier service");
                    }
                  }}
                  className="grid gap-3 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-[200px_1fr_auto]"
                >
                  <input
                    value={newCourier.name}
                    onChange={(e) => setNewCourier({ ...newCourier, name: e.target.value })}
                    placeholder="Courier Name (e.g. Delhivery)"
                    className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-medium outline-none focus:border-gold"
                  />
                  <input
                    value={newCourier.trackingUrl}
                    onChange={(e) => setNewCourier({ ...newCourier, trackingUrl: e.target.value })}
                    placeholder="Tracking Link (e.g. https://www.delhivery.com/track/package/{tracking})"
                    className="rounded-xl border border-border bg-card px-3.5 py-2 text-xs font-mono outline-none focus:border-gold"
                  />
                  <button
                    type="submit"
                    className="inline-flex items-center justify-center gap-1.5 rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-gold"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Add Courier
                  </button>
                </form>

                <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-3">
                  {couriers.map((c) => (
                    <div
                      key={c.id}
                      className="flex items-start justify-between gap-2 rounded-2xl border border-border bg-card p-3.5 text-xs"
                    >
                      <div className="min-w-0">
                        <p className="font-bold text-foreground">{c.name}</p>
                        <p className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground" title={c.trackingUrl}>
                          {c.trackingUrl}
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={async () => {
                          const ok = await deleteCourierServiceFn({ data: c.id });
                          if (ok) {
                            setCouriers((prev) => prev.filter((x) => x.id !== c.id));
                            toast.success(`Removed ${c.name}`);
                          }
                        }}
                        aria-label={`Delete ${c.name}`}
                        className="rounded-lg p-1.5 text-muted-foreground hover:bg-sale/10 hover:text-sale"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  ))}
                  {couriers.length === 0 && (
                    <p className="text-xs text-muted-foreground">
                      No courier services added yet. Add one above to generate tracking links.
                    </p>
                  )}
                </div>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {couriers.map((c) => (
                  <span
                    key={c.id}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold"
                  >
                    <Truck className="h-3 w-3 text-gold-deep" />
                    {c.name}
                  </span>
                ))}
              </div>
            )}
          </Panel>

          {/* Master Orders Table */}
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
              onStatusChange={(orderId, status) => {
                const found = dbOrders.find((o) => o.id === orderId);
                const matchedCourier =
                  couriers.find((c) => c.name === found?.courierName) ?? couriers[0];
                setOrderDispatch({
                  orderId,
                  customer: found?.customer || "Customer",
                  status,
                  courierId: matchedCourier?.id ?? "",
                  trackingNumber: found?.trackingNumber || orderId,
                });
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

          {/* Order Status & Courier Tracking Modal */}
          {orderDispatch && (() => {
            const selectedCourier = couriers.find((c) => c.id === orderDispatch.courierId);
            const liveTrackingLink = selectedCourier
              ? buildCourierTrackingUrl(
                  selectedCourier.trackingUrl,
                  orderDispatch.trackingNumber || orderDispatch.orderId,
                )
              : "";
            return (
              <div
                className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4 backdrop-blur-sm"
                onClick={() => setOrderDispatch(null)}
              >
                <div
                  onClick={(e) => e.stopPropagation()}
                  className="w-full max-w-lg rounded-3xl border border-border bg-card p-6 shadow-luxe"
                >
                  <div className="mb-4 flex items-start justify-between border-b border-border pb-3">
                    <div>
                      <h3 className="font-display text-2xl">Update Order &amp; Tracking</h3>
                      <p className="text-xs text-muted-foreground">
                        Order <b className="font-mono text-foreground">{orderDispatch.orderId}</b> ·{" "}
                        {orderDispatch.customer}
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => setOrderDispatch(null)}
                      aria-label="Close"
                      className="grid h-8 w-8 place-items-center rounded-full border border-border hover:border-gold"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </div>

                  <div className="space-y-4">
                    <label className="block text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Order Status
                      </span>
                      <select
                        value={orderDispatch.status}
                        onChange={(e) =>
                          setOrderDispatch({
                            ...orderDispatch,
                            status: e.target.value as
                              | "Processing"
                              | "Shipped"
                              | "Out for delivery"
                              | "Delivered"
                              | "Cancelled",
                          })
                        }
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-gold"
                      >
                        {(["Processing", "Shipped", "Out for delivery", "Delivered", "Cancelled"] as const).map(
                          (s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ),
                        )}
                      </select>
                    </label>

                    <label className="block text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Select Courier Service
                      </span>
                      <select
                        value={orderDispatch.courierId}
                        onChange={(e) =>
                          setOrderDispatch({ ...orderDispatch, courierId: e.target.value })
                        }
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-medium outline-none focus:border-gold"
                      >
                        <option value="">No courier selected</option>
                        {couriers.map((c) => (
                          <option key={c.id} value={c.id}>
                            {c.name}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="block text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Tracking / Order Number
                      </span>
                      <input
                        value={orderDispatch.trackingNumber}
                        onChange={(e) =>
                          setOrderDispatch({ ...orderDispatch, trackingNumber: e.target.value })
                        }
                        placeholder="AWB or Order Number"
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-mono outline-none focus:border-gold"
                      />
                    </label>

                    {liveTrackingLink && (
                      <div className="rounded-2xl border border-gold/40 bg-[#faf6ef] p-3.5 text-xs">
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold uppercase tracking-wider text-navy">
                            Auto-Generated Tracking Link
                          </span>
                          <a
                            href={liveTrackingLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="font-semibold text-gold-deep underline"
                          >
                            Test Link ↗
                          </a>
                        </div>
                        <p className="mt-1 break-all font-mono text-[11px] text-foreground">
                          {liveTrackingLink}
                        </p>
                      </div>
                    )}
                  </div>

                  <div className="mt-6 flex items-center justify-end gap-2.5 border-t border-border pt-4">
                    <button
                      type="button"
                      onClick={() => setOrderDispatch(null)}
                      className="rounded-full border border-border px-5 py-2 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                    <button
                      type="button"
                      disabled={savingDispatch}
                      onClick={async () => {
                        setSavingDispatch(true);
                        const res = await updateAdminOrderStatusFn({
                          data: {
                            orderId: orderDispatch.orderId,
                            status: orderDispatch.status,
                            ...(selectedCourier ? { courierName: selectedCourier.name } : {}),
                            ...(orderDispatch.trackingNumber.trim()
                              ? { trackingNumber: orderDispatch.trackingNumber.trim() }
                              : {}),
                            ...(liveTrackingLink ? { trackingUrl: liveTrackingLink } : {}),
                          },
                        });
                        setSavingDispatch(false);
                        if (res && res.success) {
                          try {
                            const ch = new BroadcastChannel("gujju-orders-live");
                            ch.postMessage({ type: "orders-updated", at: Date.now() });
                            ch.close();
                          } catch {}
                          setDbOrders((prev) =>
                            prev.map((o) =>
                              o.id === orderDispatch.orderId
                                ? {
                                    ...o,
                                    status: orderDispatch.status,
                                    courierName: selectedCourier?.name ?? o.courierName ?? null,
                                    trackingNumber:
                                      orderDispatch.trackingNumber.trim() || o.trackingNumber || null,
                                    trackingUrl: liveTrackingLink || o.trackingUrl || null,
                                  }
                                : o,
                            ),
                          );
                          toast.success(
                            res.emailSent
                              ? `Order ${orderDispatch.orderId} updated & tracking emailed to ${res.customerEmail}`
                              : `Order ${orderDispatch.orderId} updated to ${orderDispatch.status}`,
                            res.emailNote ? { description: res.emailNote } : undefined,
                          );
                          setOrderDispatch(null);
                        } else {
                          toast.error("Could not update order in MySQL");
                        }
                      }}
                      className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                    >
                      <Truck className="h-3.5 w-3.5" />
                      {savingDispatch ? "Updating..." : "Save & Notify Customer"}
                    </button>
                  </div>
                </div>
              </div>
            );
          })()}
        </div>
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
                  <select
                    value={prodVendorFilter}
                    onChange={(e) => setProdVendorFilter(e.target.value)}
                    className="rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium"
                  >
                    <option value="all">All Vendors &amp; Admin</option>
                    <option value="nexora">Admin (Own Products)</option>
                    {Array.from(
                      new Map(
                        (dbProducts.length > 0 ? dbProducts : [])
                          .filter((p) => p.vendorId && p.vendorId !== "nexora")
                          .map((p) => [p.vendorId!, p.vendorName || p.vendorId!]),
                      ).entries(),
                    ).map(([vid, vname]) => (
                      <option key={vid} value={vid}>
                        {vname}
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
                    <th>Vendor / Seller</th>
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
                        (prodVendorFilter === "all" ||
                          ("vendorId" in p && p.vendorId === prodVendorFilter)) &&
                        (!prodSearch.trim() ||
                          p.name.toLowerCase().includes(prodSearch.toLowerCase()) ||
                          ("vendorName" in p &&
                            String(p.vendorName || "")
                              .toLowerCase()
                              .includes(prodSearch.toLowerCase()))),
                    )
                    .map((p) => {
                      const pStatus = "status" in p ? String(p.status) : "Active";
                      const pMrp = "mrp" in p && p.mrp ? Number(p.mrp) : p.price;
                      const pVendorId = "vendorId" in p ? String(p.vendorId || "") : "";
                      const pVendorName = "vendorName" in p ? String(p.vendorName || "") : "";
                      const isAdminOwn =
                        pVendorId === "nexora" ||
                        pVendorId === "nexora-official" ||
                        pVendorId === "gujju-official";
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
                          <td>
                            <span
                              className={cn(
                                "inline-flex items-center rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                                isAdminOwn
                                  ? "bg-navy text-pearl"
                                  : "bg-gold/15 text-gold-deep",
                              )}
                            >
                              {isAdminOwn ? "Admin Store" : pVendorName || pVendorId || "Vendor"}
                            </span>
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
                                disabled={loadingEditProd}
                                onClick={async () => {
                                  setLoadingEditProd(true);
                                  try {
                                    const full = await fetchAdminProductByIdFn({ data: p.id }).catch(
                                      () => null,
                                    );
                                    const fallbackProd = catalogProducts.find((x) => x.id === p.id);
                                    const src = full || fallbackProd;
                                    const rowRec = p as AdminProductRecord;
                                    const safeStatus: "Active" | "Draft" =
                                      pStatus === "Draft" ? "Draft" : "Active";
                                    setEditProd({
                                      id: p.id,
                                      name: src?.name ?? p.name,
                                      initialData: {
                                        vendorId: src?.vendorId ?? rowRec.vendorId ?? "nexora",
                                        name: src?.name ?? p.name,
                                        description: src?.description ?? rowRec.description ?? p.name,
                                        category: (src?.category ?? p.category) as CategoryId,
                                        subcategory: src?.specs?.["Subcategory"] ?? "",
                                        brand: src?.brand ?? rowRec.brand ?? "Gujju ni Dukan",
                                        price: src?.price ?? p.price,
                                        mrp: src?.mrp ?? pMrp,
                                        stock: src?.stock ?? p.stock,
                                        image: src?.image ?? rowRec.image ?? "",
                                        images:
                                          src?.images && src.images.length > 0
                                            ? src.images
                                            : src?.image
                                              ? [src.image]
                                              : rowRec.image
                                                ? [rowRec.image]
                                                : [],
                                        colors: src?.colors ?? [],
                                        sizes: src?.sizes ?? [],
                                        variants: src?.variants ?? [],
                                        specs: src?.specs ?? {},
                                        ...(src?.tag || rowRec.tag
                                          ? { tag: (src?.tag ?? rowRec.tag) as string }
                                          : {}),
                                        status: safeStatus,
                                        ...(src?.paymentModes
                                          ? { paymentModes: src.paymentModes }
                                          : {}),
                                        ...(src?.whatsappNumber
                                          ? { whatsappNumber: src.whatsappNumber }
                                          : {}),
                                        gujjuCashEarn:
                                          src?.gujjuCashEarn ?? rowRec.gujjuCashEarn ?? 0,
                                        gujjuCashPrice:
                                          src?.gujjuCashPrice ?? rowRec.gujjuCashPrice ?? 0,
                                      },
                                    });
                                  } finally {
                                    setLoadingEditProd(false);
                                  }
                                }}
                                aria-label="Edit product"
                                className="rounded-lg border border-border p-1.5 hover:border-gold disabled:opacity-50"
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
                          <img
                            src={resolveCategoryImg(cat.id, cat.image)}
                            alt={cat.name}
                            className="h-10 w-10 rounded-full border border-border/60 bg-pearl-gradient object-contain p-1"
                          />
                          <span className="font-semibold">{cat.name}</span>
                        </td>
                        <td className="font-mono text-xs text-muted-foreground">{cat.id}</td>
                        <td>{cat.commissionRate}%</td>
                        <td>{cat.displayOrder}</td>
                        <td>
                          {cat.productCount ||
                            catalogProducts.filter(
                              (p) =>
                                p.category.toLowerCase() === cat.id.toLowerCase() ||
                                p.category.toLowerCase() === cat.name.toLowerCase(),
                            ).length}
                        </td>
                        <td>
                          <div className="flex items-center gap-2">
                            <Link
                              to="/shop"
                              search={{ cat: cat.id }}
                              title="View category in shop"
                              aria-label="View category in shop"
                              className="rounded-lg border border-border p-1.5 hover:border-gold"
                            >
                              <Eye className="h-3.5 w-3.5" />
                            </Link>
                            <button
                              type="button"
                              onClick={() =>
                                setCatModal({
                                  mode: "edit",
                                  id: cat.id,
                                  name: cat.name,
                                  image: resolveCategoryImg(cat.id, cat.image || img.watch),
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
            className="max-h-[90vh] w-full max-w-md overflow-y-auto rounded-3xl bg-card p-6 shadow-luxe"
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
                  } else if (dbCategories.length > 0 && res.error) {
                    toast.error(res.error);
                    return;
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
              <div className="rounded-2xl border border-border/80 bg-pearl-gradient p-3.5">
                <p className="mb-2 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
                  Live Storefront Preview
                </p>
                <div className="flex items-center gap-4">
                  <span className="grid h-16 w-16 shrink-0 place-items-center overflow-hidden rounded-full bg-card p-1.5 shadow-sm ring-1 ring-border">
                    <img
                      src={resolveCategoryImg(catModal.id, catModal.image || img.watch)}
                      alt={catModal.name || "Category preview"}
                      className="h-full w-full object-contain"
                    />
                  </span>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-semibold text-sm text-foreground">
                      {catModal.name.trim() || "Category Name"}
                    </p>
                    <p className="truncate font-mono text-[11px] text-muted-foreground">
                      /shop?cat=
                      {catModal.id ??
                        (catModal.name
                          .trim()
                          .toLowerCase()
                          .replace(/[^a-z0-9]+/g, "-")
                          .replace(/(^-|-$)/g, "") ||
                          "slug")}
                    </p>
                    <p className="mt-0.5 text-[11px] text-gold-deep">
                      Commission {catModal.commissionRate || "10"}% · Order #{catModal.displayOrder || "0"}
                    </p>
                  </div>
                </div>
              </div>

              <div className="space-y-2">
                <span className="block text-sm text-muted-foreground">Category Photo</span>
                <div className="flex flex-wrap items-center gap-2">
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-gold/50 bg-gold/10 px-4 py-2 text-xs font-semibold text-navy transition hover:bg-gold/20">
                    <Upload className="h-4 w-4 text-gold-deep" />
                    Upload Photo
                    <input
                      type="file"
                      accept="image/png,image/jpeg,image/webp,image/svg+xml"
                      className="hidden"
                      onChange={async (e) => {
                        const file = e.target.files?.[0];
                        e.target.value = "";
                        if (!file) return;
                        try {
                          const dataUrl = await readUploadedImage(file, 420);
                          setCatModal((cur) => (cur ? { ...cur, image: dataUrl } : null));
                          toast.success("Category photo ready");
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Could not load photo");
                        }
                      }}
                    />
                  </label>
                  <input
                    value={catModal.image}
                    onChange={(e) => setCatModal({ ...catModal, image: e.target.value })}
                    placeholder="Or paste https://... image URL"
                    aria-label="Category Image URL"
                    className="min-w-0 flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs"
                  />
                </div>
                <p className="text-[11px] text-muted-foreground">
                  Upload PNG, JPG or WebP (auto-optimized), paste an image URL, or pick a preset below.
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {([
                  ["Watch", img.watch],
                  ["Dress", img.dress],
                  ["Headphones", img.headphones],
                  ["Lamp", img.lamp],
                  ["Beauty", img.beauty],
                  ["Sneaker", img.sneaker],
                  ["Phone", img.phone],
                  ["Books", img.books],
                  ["Teddy", img.teddy],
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
          className="fixed inset-0 z-50 grid place-items-center bg-navy/55 p-4 backdrop-blur-sm"
          onClick={() => setEditProd(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-4xl overflow-y-auto rounded-3xl bg-pearl-gradient p-6 shadow-luxe md:p-8"
          >
            <div className="mb-4 flex items-center justify-between">
              <div>
                <h2 className="font-display text-2xl">Edit Product — {editProd.name}</h2>
                <p className="text-xs text-muted-foreground">
                  Update product details, variants, images, specs &amp; Gujju Cash settings in Global Catalog &amp; MySQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setEditProd(null)}
                aria-label="Close"
                className="grid h-9 w-9 place-items-center rounded-full border border-border bg-card hover:border-gold"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProductWizardForm
              key={editProd.id}
              mode="admin"
              isEdit
              initialData={editProd.initialData}
              categories={dbCategories.length > 0 ? dbCategories : catalogCategories}
              vendors={(vendors.length ? vendors : catalogVendors).map((v) => ({
                id: v.id,
                name: v.name,
              }))}
              defaultVendorId={editProd.initialData.vendorId ?? "nexora"}
              defaultBrand={editProd.initialData.brand ?? "Gujju ni Dukan Originals"}
              submitting={savingProduct}
              onCancel={() => setEditProd(null)}
              onSubmit={async (payload) => {
                setSavingProduct(true);
                const targetId = editProd.id;
                try {
                  const ok = await updateAdminProductFn({
                    data: {
                      productId: targetId,
                      name: payload.name,
                      price: payload.price,
                      mrp: payload.mrp,
                      stock: payload.stock,
                      status: payload.status,
                      category: payload.category,
                      description: payload.description,
                      image: payload.image,
                      images: payload.images,
                      specs: payload.specs,
                      variants: payload.variants,
                      ...(payload.tag ? { tag: payload.tag } : {}),
                      ...(payload.gujjuCashEarn !== undefined
                        ? { gujjuCashEarn: payload.gujjuCashEarn }
                        : {}),
                      ...(payload.gujjuCashPrice !== undefined
                        ? { gujjuCashPrice: payload.gujjuCashPrice }
                        : {}),
                    },
                  });
                  if (ok) {
                    await loadAdminData();
                    const fresh = await fetchProductsFn().catch(() => []);
                    if (fresh.length) useStore.getState().setCatalog(fresh);
                    toast.success("Product updated with all details in MySQL!", {
                      description: payload.name,
                    });
                  } else {
                    toast.info("Product updated locally");
                  }
                  setEditProd(null);
                  return true;
                } finally {
                  setSavingProduct(false);
                }
              }}
            />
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
          className="fixed inset-0 z-50 grid place-items-center bg-navy/50 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setAddOpen(false)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-background p-5 shadow-luxe sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h2 className="font-display text-2xl">Add New Product</h2>
                <p className="text-xs text-muted-foreground">
                  Same 3-step studio as Seller Portal — publish directly to Global Catalog &amp; MySQL.
                </p>
              </div>
              <button
                type="button"
                onClick={() => setAddOpen(false)}
                aria-label="Close"
                className="grid h-9 w-9 place-items-center rounded-full bg-card border border-border hover:border-gold"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <ProductWizardForm
              mode="admin"
              categories={dbCategories.length > 0 ? dbCategories : catalogCategories}
              vendors={(vendors.length ? vendors : catalogVendors).map((v) => ({
                id: v.id,
                name: v.name,
              }))}
              defaultVendorId="nexora"
              defaultBrand="Gujju ni Dukan Originals"
              submitting={savingProduct}
              onSubmit={handleAdminWizardSubmit}
              onCancel={() => setAddOpen(false)}
            />
          </div>
        </div>
      )}

      {tab === "coupons" && (() => {
        const nowIso = new Date().toISOString().slice(0, 10);
        const isExpiredCoupon = (c: AdminCouponRecord) =>
          Boolean(c.expiresAt && c.expiresAt.slice(0, 10) < nowIso);
        const activeCount = coupons.filter((c) => c.active && !isExpiredCoupon(c)).length;
        const inactiveCount = coupons.length - activeCount;
        const filteredCoupons = coupons.filter((c) => {
          const expired = isExpiredCoupon(c);
          const isLive = c.active && !expired;
          if (couponFilter === "active" && !isLive) return false;
          if (couponFilter === "inactive" && isLive) return false;
          const q = couponSearch.trim().toLowerCase();
          if (q && !`${c.code} ${c.label}`.toLowerCase().includes(q)) return false;
          return true;
        });
        const previewPct = Math.max(1, Math.min(90, Number(couponForm.pct) || 10));
        const previewMin = Math.max(0, Number(couponForm.minSpend) || 0);
        const sampleOrder = Math.max(5000, previewMin || 5000);
        const sampleSaved = Math.round((sampleOrder * previewPct) / 100);

        return (
          <div className="space-y-6">
            {/* KPI Strip */}
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
              <Stat
                label="Total Coupons"
                value={String(coupons.length)}
                delta="Configured in MySQL"
                icon={Tag}
              />
              <Stat
                label="Active & Live"
                value={String(activeCount)}
                delta="Redeemable at checkout"
                icon={CheckCircle2}
              />
              <Stat
                label="Paused / Expired"
                value={String(inactiveCount)}
                delta="Not currently accepted"
                icon={Clock}
              />
              <Stat
                label="Orders Placed"
                value={String(dbOrders.length)}
                delta="Eligible for promo codes"
                icon={ShoppingCart}
              />
            </div>

            <div className="grid gap-6 lg:grid-cols-[1.25fr_1fr]">
              <Panel title="Create Promotional Coupon">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!couponForm.code.trim()) {
                      toast.error("Please enter a coupon code (e.g. DIWALI25)");
                      return;
                    }
                    const code = couponForm.code.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, "");
                    const pct = Math.max(1, Math.min(90, Number(couponForm.pct) || 10));
                    const minSpend = Math.max(0, Number(couponForm.minSpend) || 0);
                    const label =
                      couponForm.label.trim() ||
                      `${pct}% off${minSpend > 0 ? ` on orders above ${inr(minSpend)}` : ""}`;
                    const maxTotalUses =
                      couponForm.maxTotalUses.trim() && Number(couponForm.maxTotalUses) > 0
                        ? Math.round(Number(couponForm.maxTotalUses))
                        : null;
                    const perUserLimit =
                      couponForm.perUserLimit.trim() !== ""
                        ? Math.max(0, Math.round(Number(couponForm.perUserLimit)))
                        : 1;
                    const newUserDays =
                      couponForm.newUserDays.trim() && Number(couponForm.newUserDays) > 0
                        ? Math.round(Number(couponForm.newUserDays))
                        : null;
                    const maxDiscountAmount =
                      couponForm.maxDiscountAmount.trim() && Number(couponForm.maxDiscountAmount) > 0
                        ? Math.round(Number(couponForm.maxDiscountAmount))
                        : null;
                    const res = await createCouponFn({
                      data: {
                        code,
                        pct,
                        minSpend,
                        label,
                        ...(couponForm.expiresAt ? { expiresAt: couponForm.expiresAt } : {}),
                        maxTotalUses,
                        perUserLimit,
                        firstOrderOnly: couponForm.firstOrderOnly,
                        newUserDays,
                        maxDiscountAmount,
                      },
                    });
                    if (res.success) {
                      await loadAdminData();
                      toast.success(`Coupon ${code} saved to MySQL`);
                    } else {
                      setCoupons((prev) => [
                        ...prev.filter((c) => c.code !== code),
                        {
                          code,
                          pct,
                          min: minSpend,
                          label,
                          active: true,
                          ...(couponForm.expiresAt ? { expiresAt: couponForm.expiresAt } : {}),
                          maxTotalUses,
                          usedCount: 0,
                          perUserLimit,
                          firstOrderOnly: couponForm.firstOrderOnly,
                          newUserDays,
                          maxDiscountAmount,
                        },
                      ]);
                      toast.info(`Coupon ${code} added locally`);
                    }
                    setCouponForm({
                      code: "",
                      pct: "15",
                      minSpend: "1000",
                      label: "",
                      expiresAt: "",
                      maxTotalUses: "",
                      perUserLimit: "1",
                      firstOrderOnly: false,
                      newUserDays: "",
                      maxDiscountAmount: "",
                    });
                  }}
                  className="space-y-4 text-xs"
                >
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 flex items-center justify-between font-semibold text-muted-foreground">
                        <span>Coupon Code *</span>
                        <button
                          type="button"
                          onClick={() => {
                            const prefixes = ["GUJJU", "FESTIVE", "SAVE", "VIP", "DEAL"];
                            const pfx = prefixes[Math.floor(Math.random() * prefixes.length)];
                            const pctVal = Math.max(5, Math.min(50, Number(couponForm.pct) || 15));
                            const rand = Math.floor(10 + Math.random() * 89);
                            setCouponForm({
                              ...couponForm,
                              code: `${pfx}${pctVal}${rand}`.slice(0, 14),
                            });
                          }}
                          className="text-[11px] font-bold text-gold-deep hover:underline"
                        >
                          Auto-Generate
                        </button>
                      </span>
                      <input
                        required
                        value={couponForm.code}
                        onChange={(e) =>
                          setCouponForm({
                            ...couponForm,
                            code: e.target.value.toUpperCase().replace(/\s+/g, ""),
                          })
                        }
                        placeholder="e.g. DIWALI25"
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 font-mono text-xs font-bold uppercase outline-none focus:border-gold"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-semibold text-muted-foreground">
                        Minimum Order Spend (₹)
                      </span>
                      <input
                        type="number"
                        min={0}
                        value={couponForm.minSpend}
                        onChange={(e) => setCouponForm({ ...couponForm, minSpend: e.target.value })}
                        placeholder="0 for no minimum"
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-gold"
                      />
                    </label>
                  </div>

                  <div>
                    <div className="mb-1 flex items-center justify-between">
                      <span className="font-semibold text-muted-foreground">Discount (%) *</span>
                      <div className="flex gap-1">
                        {[5, 10, 15, 20, 25, 40].map((preset) => (
                          <button
                            type="button"
                            key={preset}
                            onClick={() => setCouponForm({ ...couponForm, pct: String(preset) })}
                            className={cn(
                              "rounded-full border px-2 py-0.5 text-[10px] font-bold transition",
                              Number(couponForm.pct) === preset
                                ? "border-gold bg-gold-gradient text-navy"
                                : "border-border bg-background text-muted-foreground hover:border-gold",
                            )}
                          >
                            {preset}%
                          </button>
                        ))}
                      </div>
                    </div>
                    <input
                      required
                      type="number"
                      min={1}
                      max={90}
                      value={couponForm.pct}
                      onChange={(e) => setCouponForm({ ...couponForm, pct: e.target.value })}
                      placeholder="15"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs font-semibold outline-none focus:border-gold"
                    />
                  </div>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block">
                      <span className="mb-1 block font-semibold text-muted-foreground">
                        Customer-Facing Label *
                      </span>
                      <input
                        required
                        value={couponForm.label}
                        onChange={(e) => setCouponForm({ ...couponForm, label: e.target.value })}
                        placeholder="e.g. 25% off festive orders"
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-gold"
                      />
                    </label>

                    <label className="block">
                      <span className="mb-1 block font-semibold text-muted-foreground">
                        Expiry Date (optional)
                      </span>
                      <input
                        type="date"
                        min={nowIso}
                        value={couponForm.expiresAt}
                        onChange={(e) => setCouponForm({ ...couponForm, expiresAt: e.target.value })}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-xs outline-none focus:border-gold"
                      />
                    </label>
                  </div>

                  {/* Usage Limits & Customer Eligibility Rules */}
                  <div className="space-y-3 rounded-2xl border border-border/80 bg-muted/30 p-3.5">
                    <p className="text-[11px] font-bold uppercase tracking-wider text-foreground">
                      Customer Eligibility &amp; Redemption Limits
                    </p>
                    <div className="grid gap-3 sm:grid-cols-3">
                      <label className="block">
                        <span className="mb-1 block font-semibold text-muted-foreground">
                          Max Customers / Uses
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={couponForm.maxTotalUses}
                          onChange={(e) =>
                            setCouponForm({ ...couponForm, maxTotalUses: e.target.value })
                          }
                          placeholder="e.g. 100 (Unlimited)"
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                        />
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-muted-foreground">
                          Uses Per Customer
                        </span>
                        <select
                          value={couponForm.perUserLimit}
                          onChange={(e) =>
                            setCouponForm({ ...couponForm, perUserLimit: e.target.value })
                          }
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium outline-none focus:border-gold"
                        >
                          <option value="1">1 time per customer</option>
                          <option value="2">2 times per customer</option>
                          <option value="3">3 times per customer</option>
                          <option value="0">Unlimited per customer</option>
                        </select>
                      </label>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-muted-foreground">
                          Max Discount Cap (₹)
                        </span>
                        <input
                          type="number"
                          min={1}
                          value={couponForm.maxDiscountAmount}
                          onChange={(e) =>
                            setCouponForm({ ...couponForm, maxDiscountAmount: e.target.value })
                          }
                          placeholder="e.g. 500 (No cap)"
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                        />
                      </label>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-background px-3 py-2 text-xs font-medium">
                        <input
                          type="checkbox"
                          checked={couponForm.firstOrderOnly}
                          onChange={(e) =>
                            setCouponForm({ ...couponForm, firstOrderOnly: e.target.checked })
                          }
                          className="h-4 w-4 accent-gold"
                        />
                        <span>First Order Only (0 prior orders)</span>
                      </label>

                      <label className="flex items-center gap-2 rounded-xl border border-border bg-background px-3 py-1.5 text-xs">
                        <span className="shrink-0 font-semibold text-muted-foreground">
                          New Users:
                        </span>
                        <select
                          value={couponForm.newUserDays}
                          onChange={(e) =>
                            setCouponForm({ ...couponForm, newUserDays: e.target.value })
                          }
                          className="w-full bg-transparent font-medium outline-none"
                        >
                          <option value="">Any registered customer</option>
                          <option value="1">Registered today (last 24h)</option>
                          <option value="7">Registered within 7 days</option>
                          <option value="15">Registered within 15 days</option>
                          <option value="30">Registered within 30 days</option>
                        </select>
                      </label>
                    </div>
                  </div>

                  <div className="flex justify-end pt-1">
                    <button
                      type="submit"
                      className="rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold transition hover:opacity-95"
                    >
                      + Publish Coupon
                    </button>
                  </div>
                </form>
              </Panel>

              {/* Live Coupon Preview */}
              <Panel title="Checkout Coupon Preview">
                <div className="space-y-4">
                  <div className="relative overflow-hidden rounded-2xl border border-dashed border-gold bg-gradient-to-br from-[#faf6ef] via-card to-amber-500/10 p-5">
                    <div className="flex items-start justify-between gap-3">
                      <div>
                        <span className="inline-block rounded-full bg-navy px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-gold-soft">
                          Promo Code
                        </span>
                        <p className="mt-2 font-mono text-2xl font-extrabold tracking-wider text-foreground">
                          {couponForm.code.trim().toUpperCase() || "DIWALI25"}
                        </p>
                        <p className="mt-1 text-xs text-muted-foreground">
                          {couponForm.label.trim() ||
                            `${previewPct}% off${previewMin > 0 ? ` on orders above ${inr(previewMin)}` : " on your order"}`}
                        </p>
                      </div>
                      <div className="rounded-2xl bg-gold-gradient px-3.5 py-2 text-center text-navy shadow-sm">
                        <p className="text-lg font-extrabold leading-none">{previewPct}%</p>
                        <p className="mt-0.5 text-[10px] font-bold uppercase">OFF</p>
                      </div>
                    </div>

                    <div className="mt-4 flex flex-wrap items-center justify-between gap-2 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                      <span>
                        Min Spend:{" "}
                        <strong className="text-foreground">
                          {previewMin > 0 ? inr(previewMin) : "None"}
                        </strong>
                      </span>
                      <span>
                        Expires:{" "}
                        <strong className="text-foreground">
                          {couponForm.expiresAt || "Never"}
                        </strong>
                      </span>
                    </div>

                    <div className="mt-2.5 flex flex-wrap gap-1.5">
                      <span className="rounded-full bg-background/80 px-2.5 py-0.5 text-[10px] font-semibold text-foreground ring-1 ring-border">
                        {couponForm.maxTotalUses && Number(couponForm.maxTotalUses) > 0
                          ? `First ${Number(couponForm.maxTotalUses)} customers`
                          : "Unlimited customers"}
                      </span>
                      <span className="rounded-full bg-background/80 px-2.5 py-0.5 text-[10px] font-semibold text-foreground ring-1 ring-border">
                        {couponForm.perUserLimit === "0"
                          ? "Unlimited / user"
                          : `${couponForm.perUserLimit || "1"}x / user`}
                      </span>
                      {couponForm.firstOrderOnly && (
                        <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
                          First Order Only
                        </span>
                      )}
                      {couponForm.newUserDays && Number(couponForm.newUserDays) > 0 && (
                        <span className="rounded-full bg-sky-500/15 px-2.5 py-0.5 text-[10px] font-bold text-sky-700 dark:text-sky-300">
                          New Users (&le;{couponForm.newUserDays}d)
                        </span>
                      )}
                      {couponForm.maxDiscountAmount && Number(couponForm.maxDiscountAmount) > 0 && (
                        <span className="rounded-full bg-amber-500/15 px-2.5 py-0.5 text-[10px] font-bold text-amber-800 dark:text-amber-300">
                          Up to {inr(Number(couponForm.maxDiscountAmount))}
                        </span>
                      )}
                    </div>
                  </div>

                  <div className="rounded-2xl border border-border bg-muted/40 p-3.5 text-xs">
                    <p className="font-semibold text-foreground">Sample Checkout Calculation</p>
                    <p className="mt-1 text-muted-foreground">
                      On a <strong>{inr(sampleOrder)}</strong> cart, the customer saves{" "}
                      <strong className="text-emerald-700 dark:text-emerald-400">
                        {inr(sampleSaved)}
                      </strong>{" "}
                      and pays <strong>{inr(sampleOrder - sampleSaved)}</strong>.
                    </p>
                  </div>
                </div>
              </Panel>
            </div>

            <Panel
              title={`Promotional Coupons (${filteredCoupons.length})`}
              action={
                <div className="flex flex-wrap items-center gap-2">
                  <div className="relative">
                    <Search className="pointer-events-none absolute left-2.5 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={couponSearch}
                      onChange={(e) => setCouponSearch(e.target.value)}
                      placeholder="Search code or label..."
                      className="h-8 rounded-full border border-border bg-background pl-8 pr-3 text-xs outline-none focus:border-gold"
                    />
                  </div>
                  {(["all", "active", "inactive"] as const).map((f) => (
                    <button
                      type="button"
                      key={f}
                      onClick={() => setCouponFilter(f)}
                      className={cn(
                        "rounded-full px-3 py-1 text-[11px] font-semibold capitalize transition",
                        couponFilter === f
                          ? "bg-navy text-pearl"
                          : "border border-border bg-background text-muted-foreground hover:border-gold",
                      )}
                    >
                      {f}
                    </button>
                  ))}
                </div>
              }
            >
              {filteredCoupons.length > 0 ? (
                <div className="grid gap-3 md:grid-cols-2">
                  {filteredCoupons.map((c) => {
                    const expired = isExpiredCoupon(c);
                    const isLive = c.active && !expired;
                    return (
                      <div
                        key={c.code}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-4 transition hover:border-gold/60"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="rounded-lg border border-gold/40 bg-gold/10 px-2.5 py-0.5 font-mono text-sm font-bold text-foreground">
                              {c.code}
                            </span>
                            <span className="rounded-full bg-navy/10 px-2 py-0.5 text-[11px] font-bold text-navy dark:bg-white/10 dark:text-pearl">
                              {c.pct}% OFF
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-bold uppercase",
                                expired
                                  ? "bg-rose-500/15 text-rose-600"
                                  : isLive
                                    ? "bg-emerald-500/15 text-emerald-700"
                                    : "bg-muted text-muted-foreground",
                              )}
                            >
                              {expired ? "Expired" : c.active ? "Active" : "Paused"}
                            </span>
                          </div>
                          <p className="mt-1.5 text-xs text-muted-foreground">
                            {c.label} · Min {c.min > 0 ? inr(c.min) : "₹0"}
                            {c.expiresAt ? ` · Expires ${c.expiresAt.slice(0, 10)}` : " · No expiry"}
                          </p>
                          <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[10px] font-semibold">
                            <span className="rounded-full bg-muted px-2 py-0.5 text-foreground">
                              {c.maxTotalUses && c.maxTotalUses > 0
                                ? `Used ${c.usedCount ?? 0} / ${c.maxTotalUses}`
                                : `${c.usedCount ?? 0} used · Unlimited`}
                            </span>
                            <span className="rounded-full bg-muted px-2 py-0.5 text-muted-foreground">
                              {(c.perUserLimit ?? 1) === 0
                                ? "Unlimited / user"
                                : `${c.perUserLimit ?? 1}x / user`}
                            </span>
                            {c.firstOrderOnly && (
                              <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-700 dark:text-emerald-300">
                                First Order Only
                              </span>
                            )}
                            {c.newUserDays && c.newUserDays > 0 && (
                              <span className="rounded-full bg-sky-500/15 px-2 py-0.5 text-sky-700 dark:text-sky-300">
                                New Users (&le;{c.newUserDays}d)
                              </span>
                            )}
                            {c.maxDiscountAmount && c.maxDiscountAmount > 0 && (
                              <span className="rounded-full bg-amber-500/15 px-2 py-0.5 text-amber-800 dark:text-amber-300">
                                Cap {inr(c.maxDiscountAmount)}
                              </span>
                            )}
                          </div>
                        </div>

                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              void navigator.clipboard?.writeText(c.code);
                              toast.success(`Copied ${c.code}`);
                            }}
                            className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold hover:border-gold"
                          >
                            Copy
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const nextActive = !c.active;
                              setCoupons((prev) =>
                                prev.map((x) =>
                                  x.code === c.code ? { ...x, active: nextActive } : x,
                                ),
                              );
                              const ok = await toggleCouponFn({
                                data: { code: c.code, isActive: nextActive },
                              });
                              toast(
                                ok
                                  ? `${c.code} ${nextActive ? "activated" : "paused"} in MySQL`
                                  : `${c.code} updated locally`,
                              );
                            }}
                            className={cn(
                              "rounded-full px-3 py-1 text-[11px] font-bold transition",
                              c.active
                                ? "bg-amber-500/15 text-amber-800 hover:bg-amber-500/25 dark:text-amber-300"
                                : "bg-emerald-600 text-white hover:bg-emerald-700",
                            )}
                          >
                            {c.active ? "Pause" : "Activate"}
                          </button>
                          <button
                            type="button"
                            onClick={async () => {
                              const ok = await deleteCouponFn({ data: c.code });
                              setCoupons((prev) => prev.filter((x) => x.code !== c.code));
                              toast.success(ok ? `Deleted ${c.code} from MySQL` : `Removed ${c.code}`);
                            }}
                            aria-label="Delete coupon"
                            className="rounded-full border border-border p-1.5 text-muted-foreground transition hover:border-sale hover:text-sale"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              ) : (
                <div className="py-10 text-center text-xs text-muted-foreground">
                  No coupons match the current search or filter.
                </div>
              )}
            </Panel>
          </div>
        );
      })()}

      {tab === "plans" && (
        <div className="space-y-6">
          <div className="grid gap-6 lg:grid-cols-[1.1fr_1fr]">
            <Panel title={editingPlanId ? "Edit Seller Plan" : "Create Dynamic Seller Plan"}>
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!planForm.name.trim()) {
                    toast.error("Enter a plan name");
                    return;
                  }
                  setSavingPlan(true);
                  const res = await saveSellerPlanFn({
                    data: {
                      ...(editingPlanId ? { id: editingPlanId } : {}),
                      name: planForm.name.trim(),
                      price: Math.max(0, Number(planForm.price) || 0),
                      durationDays: Math.max(1, Number(planForm.durationDays) || 30),
                      baseProductLimit: Math.max(1, Number(planForm.baseProductLimit) || 5),
                      isFixedLimit: planForm.isFixedLimit,
                      allowExtraProducts: planForm.allowExtraProducts,
                      extraTiers: planForm.allowExtraProducts ? planForm.extraTiers : [],
                      isDefault: planForm.isDefault,
                      isActive: planForm.isActive,
                      description: planForm.description.trim(),
                      allowHomeBanner: planForm.allowHomeBanner,
                      homeBannerPrice: Math.max(0, Number(planForm.homeBannerPrice) || 0),
                      allowCategoryBanner: planForm.allowCategoryBanner,
                      categoryBannerSinglePrice: Math.max(0, Number(planForm.categoryBannerSinglePrice) || 0),
                      categoryBannerMultiPrice: Math.max(0, Number(planForm.categoryBannerMultiPrice) || 0),
                    },
                  });
                  setSavingPlan(false);
                  if (res.success && res.plan) {
                    const freshPlans = await fetchSellerPlansFn().catch(() => []);
                    setSellerPlans(freshPlans);
                    setEditingPlanId(null);
                    setPlanForm({
                      name: "",
                      price: "100",
                      durationDays: "30",
                      baseProductLimit: "5",
                      isFixedLimit: true,
                      allowExtraProducts: false,
                      extraTiers: [
                        { minQty: 6, maxQty: 10, pricePerProduct: 5 },
                        { minQty: 11, maxQty: 50, pricePerProduct: 4 },
                      ],
                      isDefault: false,
                      isActive: true,
                      description: "",
                      allowHomeBanner: false,
                      homeBannerPrice: "150",
                      allowCategoryBanner: false,
                      categoryBannerSinglePrice: "100",
                      categoryBannerMultiPrice: "250",
                    });
                    toast.success(`Saved plan: ${res.plan.name}`);
                    try {
                      const ch = new BroadcastChannel("gujju-seller-plans");
                      ch.postMessage({ type: "plans-updated", at: Date.now() });
                      ch.close();
                    } catch {}
                  } else {
                    toast.error("Could not save seller plan");
                  }
                }}
                className="space-y-4 text-xs"
              >
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">Plan Name *</span>
                    <input
                      value={planForm.name}
                      onChange={(e) => setPlanForm({ ...planForm, name: e.target.value })}
                      placeholder="e.g. Base Plan or Pro Growth Plan"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs outline-none focus:border-gold"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">Price (₹) *</span>
                    <input
                      type="number"
                      min={0}
                      value={planForm.price}
                      onChange={(e) => setPlanForm({ ...planForm, price: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs outline-none focus:border-gold"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Duration (Days) *
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={planForm.durationDays}
                      onChange={(e) => setPlanForm({ ...planForm, durationDays: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs outline-none focus:border-gold"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Included Product Limit *
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={planForm.baseProductLimit}
                      onChange={(e) =>
                        setPlanForm({ ...planForm, baseProductLimit: e.target.value })
                      }
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs outline-none focus:border-gold"
                    />
                  </label>
                </div>

                <label className="block">
                  <span className="mb-1 block font-semibold text-muted-foreground">Description</span>
                  <input
                    value={planForm.description}
                    onChange={(e) => setPlanForm({ ...planForm, description: e.target.value })}
                    placeholder="Short description shown to sellers"
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs outline-none focus:border-gold"
                  />
                </label>

                <div className="space-y-3">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    1. Product Slot Behavior *
                  </span>
                  <div className="grid gap-2.5 sm:grid-cols-2">
                    <button
                      type="button"
                      onClick={() => setPlanForm({ ...planForm, isFixedLimit: true })}
                      className={cn(
                        "rounded-2xl border p-3.5 text-left transition",
                        planForm.isFixedLimit
                          ? "border-navy bg-navy/[0.04] ring-1 ring-navy/20"
                          : "border-border bg-background hover:border-gold",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <b className="text-xs text-foreground">Fixed Limit (Starter)</b>
                        <span
                          className={cn(
                            "h-3.5 w-3.5 rounded-full border-2",
                            planForm.isFixedLimit ? "border-navy bg-gold" : "border-muted-foreground",
                          )}
                        />
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                        Out-of-stock products still occupy a slot until the next monthly renewal.
                      </p>
                    </button>

                    <button
                      type="button"
                      onClick={() => setPlanForm({ ...planForm, isFixedLimit: false })}
                      className={cn(
                        "rounded-2xl border p-3.5 text-left transition",
                        !planForm.isFixedLimit
                          ? "border-navy bg-navy/[0.04] ring-1 ring-navy/20"
                          : "border-border bg-background hover:border-gold",
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <b className="text-xs text-foreground">Replaceable Slots (Pro)</b>
                        <span
                          className={cn(
                            "h-3.5 w-3.5 rounded-full border-2",
                            !planForm.isFixedLimit ? "border-navy bg-gold" : "border-muted-foreground",
                          )}
                        />
                      </div>
                      <p className="mt-1 text-[11px] leading-relaxed text-muted-foreground">
                        Out-of-stock products free up their slot so sellers can replace or restock anytime.
                      </p>
                    </button>
                  </div>
                </div>

                <div className="space-y-2.5 rounded-2xl border border-border bg-background/60 p-3.5">
                  <span className="block text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    2. Add-ons &amp; Visibility
                  </span>
                  <label className="flex items-start gap-2.5 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={planForm.allowExtraProducts}
                      onChange={(e) =>
                        setPlanForm({ ...planForm, allowExtraProducts: e.target.checked })
                      }
                      className="mt-0.5 h-4 w-4 accent-gold"
                    />
                    <span>
                      <b className="block text-foreground">Allow Extra Product Slots (Tiered Pricing)</b>
                      <span className="text-[11px] text-muted-foreground">
                        Lets sellers purchase additional product slots beyond the base limit at per-product rates.
                      </span>
                    </span>
                  </label>

                  <div className="flex flex-wrap gap-6 pt-1">
                    <label className="flex items-center gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={planForm.isDefault}
                        onChange={(e) => setPlanForm({ ...planForm, isDefault: e.target.checked })}
                        className="h-4 w-4 accent-gold"
                      />
                      Default Plan for New Vendors
                    </label>
                    <label className="flex items-center gap-2 cursor-pointer font-semibold">
                      <input
                        type="checkbox"
                        checked={planForm.isActive}
                        onChange={(e) => setPlanForm({ ...planForm, isActive: e.target.checked })}
                        className="h-4 w-4 accent-gold"
                      />
                      Active (Visible to Sellers)
                    </label>
                  </div>
                </div>

                {planForm.allowExtraProducts && (
                  <div className="space-y-2.5 rounded-2xl border border-gold/40 bg-[#faf6ef] p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div>
                        <span className="font-bold text-navy">Extra Product Tiered Pricing</span>
                        <p className="text-[10px] text-muted-foreground">
                          Example: Products 6–10 at ₹5/product, Products 11–50 at ₹4/product
                        </p>
                      </div>
                      <button
                        type="button"
                        onClick={() => {
                          const last = planForm.extraTiers[planForm.extraTiers.length - 1];
                          const nextMin = last ? (last.maxQty ? last.maxQty + 1 : last.minQty + 10) : 6;
                          setPlanForm({
                            ...planForm,
                            extraTiers: [
                              ...planForm.extraTiers,
                              { minQty: nextMin, maxQty: nextMin + 19, pricePerProduct: 4 },
                            ],
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-full bg-navy px-3 py-1 text-[11px] font-semibold text-pearl"
                      >
                        <Plus className="h-3 w-3" /> Add Tier
                      </button>
                    </div>

                    <div className="grid grid-cols-[1fr_1fr_1fr_32px] gap-2 px-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                      <span>From Product #</span>
                      <span>To Product # (blank = ∞)</span>
                      <span>Rate (₹ / product)</span>
                      <span />
                    </div>

                    {planForm.extraTiers.map((tier, idx) => (
                      <div key={idx} className="grid grid-cols-[1fr_1fr_1fr_32px] items-center gap-2">
                        <input
                          type="number"
                          min={1}
                          value={tier.minQty}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              extraTiers: planForm.extraTiers.map((t, j) =>
                                j === idx ? { ...t, minQty: Number(e.target.value) || 1 } : t,
                              ),
                            })
                          }
                          placeholder="e.g. 6"
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs"
                        />
                        <input
                          type="number"
                          min={1}
                          value={tier.maxQty ?? ""}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              extraTiers: planForm.extraTiers.map((t, j) =>
                                j === idx
                                  ? {
                                      ...t,
                                      maxQty: e.target.value ? Number(e.target.value) : null,
                                    }
                                  : t,
                              ),
                            })
                          }
                          placeholder="To # (blank = +)"
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                        />
                        <input
                          type="number"
                          min={0}
                          value={tier.pricePerProduct}
                          onChange={(e) =>
                            setPlanForm({
                              ...planForm,
                              extraTiers: planForm.extraTiers.map((t, j) =>
                                j === idx
                                  ? { ...t, pricePerProduct: Number(e.target.value) || 0 }
                                  : t,
                              ),
                            })
                          }
                          placeholder="₹ / product"
                          className="rounded-lg border border-border bg-card px-2.5 py-1.5 text-xs"
                        />
                        <button
                          type="button"
                          onClick={() =>
                            setPlanForm({
                              ...planForm,
                              extraTiers: planForm.extraTiers.filter((_, j) => j !== idx),
                            })
                          }
                          className="rounded-lg p-1.5 text-sale hover:bg-sale/10"
                          aria-label="Remove tier"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                )}

                {/* 3. Banner Placement Add-on Pricing */}
                <div className="space-y-3 rounded-2xl border border-border bg-card p-3.5">
                  <div>
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      3. Banner Placement Add-on Pricing
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Optional banner checkboxes shown to vendors when buying or upgrading this plan.
                    </p>
                  </div>

                  <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                      <input
                        type="checkbox"
                        checked={planForm.allowHomeBanner}
                        onChange={(e) =>
                          setPlanForm({ ...planForm, allowHomeBanner: e.target.checked })
                        }
                        className="h-4 w-4 accent-gold"
                      />
                      Allow &ldquo;Show Banner on Homepage&rdquo; Add-on
                    </label>
                    {planForm.allowHomeBanner && (
                      <div className="mt-2.5 flex items-center gap-2">
                        <span className="text-[11px] text-muted-foreground">
                          Homepage Banner Extra Charge (₹):
                        </span>
                        <input
                          type="number"
                          min={0}
                          value={planForm.homeBannerPrice}
                          onChange={(e) =>
                            setPlanForm({ ...planForm, homeBannerPrice: e.target.value })
                          }
                          className="w-28 rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs"
                        />
                      </div>
                    )}
                  </div>

                  <div className="rounded-xl border border-border/70 bg-background/60 p-3">
                    <label className="flex cursor-pointer items-center gap-2 text-xs font-semibold text-foreground">
                      <input
                        type="checkbox"
                        checked={planForm.allowCategoryBanner}
                        onChange={(e) =>
                          setPlanForm({ ...planForm, allowCategoryBanner: e.target.checked })
                        }
                        className="h-4 w-4 accent-gold"
                      />
                      Allow &ldquo;Show Banner on Category Pages&rdquo; Add-on
                    </label>
                    {planForm.allowCategoryBanner && (
                      <div className="mt-2.5 grid gap-2 sm:grid-cols-2">
                        <label className="block text-[11px]">
                          <span className="text-muted-foreground">Single Category Charge (₹)</span>
                          <input
                            type="number"
                            min={0}
                            value={planForm.categoryBannerSinglePrice}
                            onChange={(e) =>
                              setPlanForm({
                                ...planForm,
                                categoryBannerSinglePrice: e.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs"
                          />
                        </label>
                        <label className="block text-[11px]">
                          <span className="text-muted-foreground">Multiple Categories Charge (₹)</span>
                          <input
                            type="number"
                            min={0}
                            value={planForm.categoryBannerMultiPrice}
                            onChange={(e) =>
                              setPlanForm({
                                ...planForm,
                                categoryBannerMultiPrice: e.target.value,
                              })
                            }
                            className="mt-1 w-full rounded-lg border border-border bg-card px-2.5 py-1.5 font-mono text-xs"
                          />
                        </label>
                      </div>
                    )}
                  </div>
                </div>

                {/* Live Plan Preview */}
                <div className="rounded-2xl border border-border bg-pearl-gradient/60 p-3.5 text-[11px]">
                  <span className="font-bold uppercase tracking-wider text-muted-foreground">
                    Live Plan Summary
                  </span>
                  <p className="mt-1 font-semibold text-foreground">
                    {planForm.name.trim() || "Untitled Plan"} —{" "}
                    <span className="text-navy">{inr(Number(planForm.price) || 0)}</span> for{" "}
                    <b>{planForm.durationDays || 30} days</b> ·{" "}
                    <b>{planForm.baseProductLimit || 5}</b> products (
                    {planForm.isFixedLimit ? "Fixed limit" : "Replace out-of-stock"})
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    {planForm.allowExtraProducts && planForm.extraTiers.length > 0
                      ? `Extra slots: ${planForm.extraTiers
                          .map((t) => `${t.minQty}–${t.maxQty ?? "+"} @ ₹${t.pricePerProduct}/prod`)
                          .join(" · ")}`
                      : "Extra product add-ons: Disabled"}
                  </p>
                  <p className="mt-0.5 text-muted-foreground">
                    Banners:{" "}
                    {planForm.allowHomeBanner
                      ? `Home (+${inr(Number(planForm.homeBannerPrice) || 0)})`
                      : "Home (Off)"}{" "}
                    ·{" "}
                    {planForm.allowCategoryBanner
                      ? `Category (Single +${inr(Number(planForm.categoryBannerSinglePrice) || 0)} / Multi +${inr(Number(planForm.categoryBannerMultiPrice) || 0)})`
                      : "Category (Off)"}
                  </p>
                </div>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingPlan}
                    className="rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                  >
                    {savingPlan ? "Saving..." : editingPlanId ? "Update Plan" : "Create Plan"}
                  </button>
                  {editingPlanId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingPlanId(null);
                        setPlanForm({
                          name: "",
                          price: "100",
                          durationDays: "30",
                          baseProductLimit: "5",
                          isFixedLimit: true,
                          allowExtraProducts: false,
                          extraTiers: [
                            { minQty: 6, maxQty: 10, pricePerProduct: 5 },
                            { minQty: 11, maxQty: 50, pricePerProduct: 4 },
                          ],
                          isDefault: false,
                          isActive: true,
                          description: "",
                          allowHomeBanner: false,
                          homeBannerPrice: "150",
                          allowCategoryBanner: false,
                          categoryBannerSinglePrice: "100",
                          categoryBannerMultiPrice: "250",
                        });
                      }}
                      className="rounded-full border border-border px-4 py-2.5 text-xs font-semibold"
                    >
                      Cancel Edit
                    </button>
                  )}
                </div>
              </form>
            </Panel>

            <Panel title={`Active & Configured Plans (${sellerPlans.length})`}>
              <div className="space-y-3">
                {sellerPlans.map((pl) => (
                  <div
                    key={pl.id}
                    className="rounded-2xl border border-border bg-card p-4 text-xs"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div>
                        <div className="flex flex-wrap items-center gap-1.5">
                          <h4 className="font-display text-lg text-foreground">{pl.name}</h4>
                          {pl.isDefault && (
                            <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold-deep">
                              Default
                            </span>
                          )}
                          <span
                            className={cn(
                              "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                              pl.isActive
                                ? "bg-emerald-500/15 text-emerald-700"
                                : "bg-muted text-muted-foreground",
                            )}
                          >
                            {pl.isActive ? "Active" : "Inactive"}
                          </span>
                        </div>
                        <p className="mt-0.5 font-semibold text-navy">
                          {inr(pl.price)} / {pl.durationDays} days · {pl.baseProductLimit} products
                        </p>
                      </div>
                      <div className="flex items-center gap-1.5">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingPlanId(pl.id);
                            setPlanForm({
                              name: pl.name,
                              price: String(pl.price),
                              durationDays: String(pl.durationDays),
                              baseProductLimit: String(pl.baseProductLimit),
                              isFixedLimit: pl.isFixedLimit,
                              allowExtraProducts: pl.allowExtraProducts,
                              extraTiers: pl.extraTiers,
                              isDefault: pl.isDefault,
                              isActive: pl.isActive,
                              description: pl.description,
                              allowHomeBanner: Boolean(pl.allowHomeBanner),
                              homeBannerPrice: String(pl.homeBannerPrice ?? 0),
                              allowCategoryBanner: Boolean(pl.allowCategoryBanner),
                              categoryBannerSinglePrice: String(pl.categoryBannerSinglePrice ?? 0),
                              categoryBannerMultiPrice: String(pl.categoryBannerMultiPrice ?? 0),
                            });
                          }}
                          className="rounded-lg border border-border p-1.5 hover:border-gold"
                          aria-label="Edit plan"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await deleteSellerPlanFn({ data: pl.id });
                            if (ok) {
                              setSellerPlans((prev) => prev.filter((x) => x.id !== pl.id));
                              toast.success(`Deleted ${pl.name}`);
                              try {
                                const ch = new BroadcastChannel("gujju-seller-plans");
                                ch.postMessage({ type: "plans-updated", at: Date.now() });
                                ch.close();
                              } catch {}
                            }
                          }}
                          className="rounded-lg border border-border p-1.5 text-sale hover:bg-sale/10"
                          aria-label="Delete plan"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                    {pl.description && (
                      <p className="mt-2 text-muted-foreground">{pl.description}</p>
                    )}
                    <div className="mt-3 space-y-1.5 border-t border-border pt-2.5 text-[11px]">
                      <p className="flex items-center gap-1.5 text-foreground">
                        <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        {pl.isFixedLimit
                          ? `Fixed ${pl.baseProductLimit}-product cap (out-of-stock counts)`
                          : `Replaceable ${pl.baseProductLimit}-product slots (out-of-stock freed)`}
                      </p>
                      <p className="flex items-center gap-1.5 text-foreground">
                        {pl.allowExtraProducts ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        {pl.allowExtraProducts
                          ? "Extra product add-ons enabled"
                          : "No extra product add-ons (must upgrade)"}
                      </p>
                      <p className="flex items-center gap-1.5 text-foreground">
                        {pl.allowHomeBanner ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        {pl.allowHomeBanner
                          ? `Homepage Banner Add-on (+${inr(pl.homeBannerPrice ?? 0)})`
                          : "Homepage Banner Add-on disabled"}
                      </p>
                      <p className="flex items-center gap-1.5 text-foreground">
                        {pl.allowCategoryBanner ? (
                          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                        ) : (
                          <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                        )}
                        {pl.allowCategoryBanner
                          ? `Category Banner Add-on (Single +${inr(pl.categoryBannerSinglePrice ?? 0)} / Multi +${inr(pl.categoryBannerMultiPrice ?? 0)})`
                          : "Category Banner Add-on disabled"}
                      </p>
                    </div>
                    {pl.allowExtraProducts && pl.extraTiers.length > 0 && (
                      <div className="mt-2.5 flex flex-wrap gap-1.5">
                        {pl.extraTiers.map((t, i) => (
                          <span
                            key={i}
                            className="rounded-lg border border-gold/40 bg-[#faf6ef] px-2.5 py-1 font-mono text-[10px] font-semibold text-navy"
                          >
                            Products {t.minQty}–{t.maxQty ?? "+"} → {inr(t.pricePerProduct)}/product
                          </span>
                        ))}
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </Panel>
          </div>
        </div>
      )}

      {tab === "subscriptions" && (
        <div className="space-y-6">
          {(() => {
            const byVendor = new Map<string, AdminVendorSubscriptionRecord[]>();
            for (const row of vendorSubs) {
              const list = byVendor.get(row.vendorId) ?? [];
              list.push(row);
              byVendor.set(row.vendorId, list);
            }
            const vendorGroups = Array.from(byVendor.entries()).map(([vId, history]) => {
              const current = history[0]!;
              const totalPaidAll = history.reduce((acc, r) => acc + r.pricePaid, 0);
              const hasLateRenewal = history.some((r) => r.lateDays > 0);
              const totalLateCount = history.filter((r) => r.lateDays > 0).length;
              return {
                vendorId: vId,
                vendorName: current.vendorName,
                current,
                history,
                totalPaidAll,
                hasLateRenewal,
                totalLateCount,
              };
            });

            const activeCount = vendorGroups.filter((g) => !g.current.isExpired).length;
            const expiredCount = vendorGroups.filter((g) => g.current.isExpired).length;
            const lateVendorCount = vendorGroups.filter((g) => g.hasLateRenewal).length;

            const filteredVendors = vendorGroups.filter((g) => {
              if (subFilter === "active" && g.current.isExpired) return false;
              if (subFilter === "expired" && !g.current.isExpired) return false;
              if (subFilter === "late" && !g.hasLateRenewal) return false;
              const q = subSearch.trim().toLowerCase();
              if (!q) return true;
              return (
                g.vendorName.toLowerCase().includes(q) ||
                g.vendorId.toLowerCase().includes(q) ||
                g.current.planName.toLowerCase().includes(q) ||
                g.history.some((h) => h.paymentRef.toLowerCase().includes(q))
              );
            });

            const selectedGroup = selectedSubVendorId
              ? vendorGroups.find((g) => g.vendorId === selectedSubVendorId) ?? null
              : null;

            return (
              <>
                <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
                  <Stat
                    label="Subscribed Vendors"
                    value={String(vendorGroups.length)}
                    delta={`${vendorSubs.length} total transactions`}
                    icon={Store}
                  />
                  <Stat
                    label="Active Plans"
                    value={String(activeCount)}
                    delta="Live on storefront"
                    icon={CheckCircle2}
                  />
                  <Stat
                    label="Expired Plans"
                    value={String(expiredCount)}
                    delta="Products & banners locked"
                    icon={XCircle}
                  />
                  <Stat
                    label="Vendors With Late Renewals"
                    value={String(lateVendorCount)}
                    delta="Fixed billing cycle applied"
                    icon={Clock}
                  />
                </div>

                <Panel
                  title={`Vendor-wise Subscriptions (${filteredVendors.length})`}
                  action={
                    <button
                      type="button"
                      onClick={() =>
                        void fetchAllVendorSubscriptionsFn()
                          .then((list) => {
                            setVendorSubs(list);
                            toast.success("Refreshed vendor subscriptions");
                          })
                          .catch(() => {})
                      }
                      className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold hover:border-gold"
                    >
                      Refresh
                    </button>
                  }
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="relative min-w-[220px] flex-1 max-w-sm">
                      <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        value={subSearch}
                        onChange={(e) => setSubSearch(e.target.value)}
                        placeholder="Search vendor name, ID, plan, or payment ref..."
                        className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-xs"
                      />
                    </div>
                    <div className="flex flex-wrap gap-1.5 text-xs">
                      {(
                        [
                          ["all", "All Vendors"],
                          ["active", "Active"],
                          ["expired", "Expired"],
                          ["late", "Late Renewals"],
                        ] as const
                      ).map(([k, label]) => (
                        <button
                          key={k}
                          type="button"
                          onClick={() => setSubFilter(k)}
                          className={cn(
                            "rounded-full border px-3 py-1.5 font-semibold transition",
                            subFilter === k
                              ? "border-navy bg-navy text-pearl"
                              : "border-border bg-background text-foreground hover:border-gold",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>
                  </div>

                  {filteredVendors.length === 0 ? (
                    <div className="rounded-2xl border border-dashed border-border p-8 text-center text-xs text-muted-foreground">
                      No vendor subscriptions match this filter.
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className={tableCls}>
                        <thead>
                          <tr>
                            <th>Vendor</th>
                            <th>Current Plan &amp; Quota</th>
                            <th>Buy &amp; End Date</th>
                            <th>Validity</th>
                            <th>Current Add-ons &amp; Banners</th>
                            <th>Total Spent</th>
                            <th>History</th>
                          </tr>
                        </thead>
                        <tbody>
                          {filteredVendors.map((g) => {
                            const s = g.current;
                            return (
                              <tr
                                key={g.vendorId}
                                onClick={() => setSelectedSubVendorId(g.vendorId)}
                                className="cursor-pointer transition hover:bg-muted/40"
                              >
                                <td>
                                  <p className="font-semibold text-foreground">{g.vendorName}</p>
                                  <p className="font-mono text-[10px] text-muted-foreground">
                                    {g.vendorId}
                                  </p>
                                </td>
                                <td>
                                  <p className="font-semibold text-navy">{s.planName}</p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {s.baseLimit} base + {s.extraSlots} extra (
                                    {s.isFixedLimit ? "Fixed" : "Replaceable"})
                                  </p>
                                </td>
                                <td className="text-[11px]">
                                  <p>
                                    <span className="text-muted-foreground">Last Buy:</span>{" "}
                                    <b>{s.purchasedAt || s.startsAt}</b>
                                  </p>
                                  <p>
                                    <span className="text-muted-foreground">Ends:</span>{" "}
                                    <b>{s.expiresAt}</b>
                                  </p>
                                </td>
                                <td className="text-[11px]">
                                  {s.isExpired ? (
                                    <span className="inline-block rounded-full bg-sale/15 px-2.5 py-0.5 font-bold text-sale">
                                      Expired ({s.overdueDays}d overdue)
                                    </span>
                                  ) : (
                                    <span className="inline-block rounded-full bg-emerald-500/15 px-2.5 py-0.5 font-bold text-emerald-700">
                                      {s.daysLeft} days left
                                    </span>
                                  )}
                                  {g.hasLateRenewal && (
                                    <p className="mt-1 text-[10px] font-semibold text-amber-800">
                                      {g.totalLateCount} late renewal(s)
                                    </p>
                                  )}
                                </td>
                                <td className="text-[11px]">
                                  <div className="flex flex-wrap gap-1">
                                    {s.extraSlots > 0 && (
                                      <span className="rounded-full border border-gold/40 bg-[#faf6ef] px-2 py-0.5 text-[10px] font-semibold text-navy">
                                        +{s.extraSlots} Slots ({inr(s.extraPaid)})
                                      </span>
                                    )}
                                    {s.hasHomeBanner && (
                                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                        Homepage Banner
                                      </span>
                                    )}
                                    {s.categoryBannerMode !== "none" && (
                                      <span className="rounded-full bg-navy/10 px-2 py-0.5 text-[10px] font-semibold text-navy">
                                        Category ({s.categoryBannerMode === "multiple" ? "Multiple" : "Single"})
                                      </span>
                                    )}
                                    {s.extraSlots === 0 &&
                                      !s.hasHomeBanner &&
                                      s.categoryBannerMode === "none" && (
                                        <span className="text-muted-foreground">None</span>
                                      )}
                                  </div>
                                  {(s.bannerPaid > 0 || s.uploadedBannersCount > 0) && (
                                    <p className="mt-1 text-[10px] text-muted-foreground">
                                      Banner Paid: {inr(s.bannerPaid)} · Uploaded:{" "}
                                      {s.uploadedBannersCount}
                                    </p>
                                  )}
                                </td>
                                <td className="text-[11px]">
                                  <p className="font-bold text-foreground">{inr(g.totalPaidAll)}</p>
                                  <p className="text-[10px] text-muted-foreground">
                                    {g.history.length} cycle(s)
                                  </p>
                                </td>
                                <td>
                                  <button
                                    type="button"
                                    onClick={(e) => {
                                      e.stopPropagation();
                                      setSelectedSubVendorId(g.vendorId);
                                    }}
                                    className="rounded-full border border-border bg-background px-3 py-1.5 text-[11px] font-semibold text-navy transition hover:border-gold hover:bg-gold/10"
                                  >
                                    View History ({g.history.length})
                                  </button>
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </Panel>

                {selectedGroup && (
                  <div
                    className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 p-4 backdrop-blur-sm"
                    onClick={() => setSelectedSubVendorId(null)}
                  >
                    <div
                      className="max-h-[90vh] w-full max-w-5xl overflow-y-auto rounded-3xl border border-border bg-card p-6 shadow-2xl"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-border pb-4">
                        <div>
                          <span className="text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                            Vendor Subscription Ledger
                          </span>
                          <h3 className="font-display text-2xl text-foreground">
                            {selectedGroup.vendorName}
                          </h3>
                          <p className="font-mono text-xs text-muted-foreground">
                            ID: {selectedGroup.vendorId} · {selectedGroup.history.length}{" "}
                            subscription cycle(s) · Total Paid:{" "}
                            <b className="text-navy">{inr(selectedGroup.totalPaidAll)}</b>
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setSelectedSubVendorId(null)}
                          className="rounded-full border border-border px-4 py-1.5 text-xs font-semibold hover:border-gold"
                        >
                          Close
                        </button>
                      </div>

                      <div className="mt-4 grid gap-3 sm:grid-cols-4 text-xs">
                        <div className="rounded-2xl border border-border bg-background/60 p-3">
                          <span className="text-muted-foreground">Current Plan</span>
                          <p className="mt-1 font-bold text-navy">
                            {selectedGroup.current.planName}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            {selectedGroup.current.baseLimit} base +{" "}
                            {selectedGroup.current.extraSlots} extra slots
                          </p>
                        </div>
                        <div className="rounded-2xl border border-border bg-background/60 p-3">
                          <span className="text-muted-foreground">Current Status</span>
                          <p
                            className={cn(
                              "mt-1 font-bold",
                              selectedGroup.current.isExpired ? "text-sale" : "text-emerald-700",
                            )}
                          >
                            {selectedGroup.current.isExpired
                              ? `Expired (${selectedGroup.current.overdueDays}d overdue)`
                              : `Active (${selectedGroup.current.daysLeft}d left)`}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Ends: {selectedGroup.current.expiresAt}
                          </p>
                        </div>
                        <div className="rounded-2xl border border-border bg-background/60 p-3">
                          <span className="text-muted-foreground">Banner Add-ons</span>
                          <p className="mt-1 font-bold text-foreground">
                            {selectedGroup.current.hasHomeBanner ||
                            selectedGroup.current.categoryBannerMode !== "none"
                              ? [
                                  selectedGroup.current.hasHomeBanner ? "Homepage" : null,
                                  selectedGroup.current.categoryBannerMode !== "none"
                                    ? `Category (${selectedGroup.current.categoryBannerMode})`
                                    : null,
                                ]
                                  .filter(Boolean)
                                  .join(" + ")
                              : "None"}
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Uploaded: {selectedGroup.current.uploadedBannersCount} banner(s)
                          </p>
                        </div>
                        <div className="rounded-2xl border border-border bg-background/60 p-3">
                          <span className="text-muted-foreground">Late Renewals</span>
                          <p className="mt-1 font-bold text-foreground">
                            {selectedGroup.totalLateCount} cycle(s)
                          </p>
                          <p className="text-[11px] text-muted-foreground">
                            Fixed cycle billing
                          </p>
                        </div>
                      </div>

                      <div className="mt-5 overflow-x-auto">
                        <table className={tableCls}>
                          <thead>
                            <tr>
                              <th>Plan &amp; Quota</th>
                              <th>Bought Date</th>
                              <th>Cycle Start → End</th>
                              <th>Validity &amp; Late Days</th>
                              <th>Add-ons &amp; Banners</th>
                              <th>Paid &amp; Ref</th>
                              <th>Status</th>
                            </tr>
                          </thead>
                          <tbody>
                            {selectedGroup.history.map((s) => (
                              <tr key={s.id}>
                                <td>
                                  <p className="font-semibold text-navy">{s.planName}</p>
                                  <p className="text-[11px] text-muted-foreground">
                                    {s.baseLimit} base + {s.extraSlots} extra (
                                    {s.isFixedLimit ? "Fixed" : "Replaceable"})
                                  </p>
                                </td>
                                <td className="text-[11px] font-medium">
                                  {s.purchasedAt || s.startsAt}
                                </td>
                                <td className="text-[11px]">
                                  <p>{s.startsAt}</p>
                                  <p className="font-semibold">→ {s.expiresAt}</p>
                                </td>
                                <td className="text-[11px]">
                                  {s.isExpired ? (
                                    <span className="inline-block rounded-full bg-sale/15 px-2 py-0.5 font-bold text-sale">
                                      Expired ({s.overdueDays}d overdue)
                                    </span>
                                  ) : (
                                    <span className="inline-block rounded-full bg-emerald-500/15 px-2 py-0.5 font-bold text-emerald-700">
                                      {s.daysLeft}d left
                                    </span>
                                  )}
                                  {s.lateDays > 0 && (
                                    <p className="mt-1 inline-block rounded-md border border-amber-500/40 bg-amber-500/10 px-2 py-0.5 text-[10px] font-semibold text-amber-900">
                                      {s.lateDays}d late · Got {s.grantedDays}d
                                    </p>
                                  )}
                                </td>
                                <td className="text-[11px]">
                                  <div className="flex flex-wrap gap-1">
                                    {s.extraSlots > 0 && (
                                      <span className="rounded-full border border-gold/40 bg-[#faf6ef] px-2 py-0.5 text-[10px] font-semibold text-navy">
                                        +{s.extraSlots} Slots ({inr(s.extraPaid)})
                                      </span>
                                    )}
                                    {s.hasHomeBanner && (
                                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-[10px] font-semibold text-emerald-800">
                                        Homepage Banner
                                      </span>
                                    )}
                                    {s.categoryBannerMode !== "none" && (
                                      <span className="rounded-full bg-navy/10 px-2 py-0.5 text-[10px] font-semibold text-navy">
                                        Category ({s.categoryBannerMode})
                                      </span>
                                    )}
                                    {s.extraSlots === 0 &&
                                      !s.hasHomeBanner &&
                                      s.categoryBannerMode === "none" && (
                                        <span className="text-muted-foreground">No add-ons</span>
                                      )}
                                  </div>
                                  {s.bannerPaid > 0 && (
                                    <p className="mt-0.5 text-[10px] text-muted-foreground">
                                      Banner Paid: {inr(s.bannerPaid)}
                                    </p>
                                  )}
                                </td>
                                <td className="text-[11px]">
                                  <p className="font-bold">{inr(s.pricePaid)}</p>
                                  {s.paymentRef && (
                                    <p className="font-mono text-[10px] text-muted-foreground">
                                      {s.paymentRef}
                                    </p>
                                  )}
                                </td>
                                <td>
                                  <span
                                    className={cn(
                                      "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                                      s.isExpired
                                        ? "bg-sale/15 text-sale"
                                        : "bg-emerald-500/15 text-emerald-700",
                                    )}
                                  >
                                    {s.isExpired ? "Expired" : "Active"}
                                  </span>
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    </div>
                  </div>
                )}
              </>
            );
          })()}
        </div>
      )}

      {tab === "whatsapp-logs" && (
        <Panel title={`WhatsApp Product Inquiry Logs (${waLogs.length})`}>
          <div className="mb-4 flex flex-wrap items-center gap-3">
            <div className="relative flex-1 min-w-[220px] max-w-sm">
              <Search className="absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
              <input
                value={waSearch}
                onChange={(e) => setWaSearch(e.target.value)}
                placeholder="Search customer, phone, product, or vendor..."
                className="w-full rounded-xl border border-border bg-background py-2 pl-9 pr-3 text-xs"
              />
            </div>
          </div>
          {waLogs.length ? (
            <div className="overflow-x-auto">
              <table className={tableCls}>
                <thead>
                  <tr>
                    <th>Date &amp; Time</th>
                    <th>Customer</th>
                    <th>Product</th>
                    <th>Qty / Price</th>
                    <th>Vendor</th>
                    <th>Vendor WhatsApp</th>
                  </tr>
                </thead>
                <tbody>
                  {waLogs
                    .filter(
                      (l) =>
                        !waSearch.trim() ||
                        (
                          l.customerName +
                          " " +
                          l.customerPhone +
                          " " +
                          l.productName +
                          " " +
                          l.vendorName
                        )
                          .toLowerCase()
                          .includes(waSearch.toLowerCase()),
                    )
                    .map((l) => (
                      <tr key={l.id}>
                        <td className="font-mono text-[11px] text-muted-foreground">
                          {l.createdAt}
                        </td>
                        <td>
                          <p className="font-semibold text-foreground">{l.customerName}</p>
                          <p className="font-mono text-[11px] text-muted-foreground">
                            {l.customerPhone}
                          </p>
                        </td>
                        <td>
                          <p className="font-medium line-clamp-1">{l.productName}</p>
                          {l.variant && (
                            <p className="text-[11px] text-muted-foreground">{l.variant}</p>
                          )}
                        </td>
                        <td className="text-xs">
                          <b>{l.quantity}</b> × {inr(l.price)}
                        </td>
                        <td className="font-medium">{l.vendorName}</td>
                        <td className="font-mono text-[11px] text-[#128C7E]">
                          +{l.vendorWhatsapp}
                        </td>
                      </tr>
                    ))}
                </tbody>
              </table>
            </div>
          ) : (
            <div className="py-12 text-center text-sm text-muted-foreground">
              No WhatsApp product inquiries logged yet.
            </div>
          )}
        </Panel>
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

          {/* Category Page Banners (Rotational Carousel) */}
          <div className="grid gap-6 lg:grid-cols-2">
            <Panel
              title={
                editingCatBannerId
                  ? "Edit Category Page Banner"
                  : "Add Category Page Banner (Rotational)"
              }
            >
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!catBannerForm.image.trim()) {
                    toast.error("Please upload a category banner image or enter an image URL");
                    return;
                  }
                  setSavingCatBanner(true);
                  try {
                    const res = await saveCategoryBannerFn({
                      data: {
                        ...(editingCatBannerId ? { id: editingCatBannerId } : {}),
                        categoryId: catBannerForm.categoryId,
                        title: catBannerForm.title.trim(),
                        subtitle: catBannerForm.subtitle.trim(),
                        image: catBannerForm.image.trim(),
                        ctaText: catBannerForm.ctaText.trim(),
                        redirectUrl: catBannerForm.redirectUrl.trim(),
                        displayOrder: Number(catBannerForm.displayOrder) || 0,
                        isActive: catBannerForm.isActive,
                      },
                    });
                    if (res.success) {
                      const fresh = await fetchCategoryBannersFn().catch(() => []);
                      setCatBanners(fresh);
                      toast.success(
                        editingCatBannerId
                          ? "Category banner updated!"
                          : "Category banner added! Multiple banners auto-rotate on the category page.",
                      );
                      setEditingCatBannerId(null);
                      setCatBannerForm({
                        categoryId: catBannerForm.categoryId,
                        title: "",
                        subtitle: "",
                        image: "",
                        ctaText: "Explore Now",
                        redirectUrl: "/deals",
                        displayOrder: "0",
                        isActive: true,
                      });
                    } else {
                      toast.error(res.error || "Could not save category banner");
                    }
                  } catch (err) {
                    toast.error((err as Error).message || "Could not save category banner");
                  } finally {
                    setSavingCatBanner(false);
                  }
                }}
                className="space-y-4 text-xs"
              >
                <div className="rounded-2xl border border-gold/40 bg-[#faf6ef] p-3 text-[11px]">
                  <b className="text-navy">Recommended Mini Banner Size:</b>{" "}
                  <span className="font-mono font-semibold text-foreground">
                    1000 × 280 px (3.5:1 Wide Landscape — 65% Width × 280 px Height)
                  </span>
                  <p className="mt-0.5 text-muted-foreground">
                    Displays as a sleek layered mini banner on the lower-right of the category hero. Upload a 1000 × 280 px image for an exact fit; adding 2+ banners enables automatic rotation.
                  </p>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Target Category *
                    </span>
                    <select
                      value={catBannerForm.categoryId}
                      onChange={(e) =>
                        setCatBannerForm({ ...catBannerForm, categoryId: e.target.value })
                      }
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs font-medium"
                    >
                      <option value="all">All Shop (/shop)</option>
                      {(dbCategories.length > 0 ? dbCategories : catalogCategories).map((c) => (
                        <option key={c.id} value={c.id}>
                          {c.name}
                        </option>
                      ))}
                    </select>
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Display Order
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={catBannerForm.displayOrder}
                      onChange={(e) =>
                        setCatBannerForm({ ...catBannerForm, displayOrder: e.target.value })
                      }
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </label>
                </div>

                <div className="flex flex-wrap items-end gap-2">
                  <label className="min-w-[200px] flex-1">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Banner Image URL *
                    </span>
                    <input
                      value={catBannerForm.image}
                      onChange={(e) => setCatBannerForm({ ...catBannerForm, image: e.target.value })}
                      placeholder="https://... or upload 1000×280 image"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </label>
                  <label className="inline-flex cursor-pointer items-center gap-2 rounded-xl border border-border bg-muted/50 px-4 py-2 text-xs font-semibold hover:bg-muted">
                    <Upload className="h-4 w-4" />
                    Upload Image
                    <input
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={async (e) => {
                        const f = e.target.files?.[0];
                        if (!f) return;
                        try {
                          const dataUrl = await readUploadedImage(f, 1380);
                          setCatBannerForm((prev) => ({ ...prev, image: dataUrl }));
                          toast.success("Banner image uploaded");
                        } catch {
                          toast.error("Could not read image file");
                        }
                      }}
                    />
                  </label>
                </div>

                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Headline Title (optional)
                    </span>
                    <input
                      value={catBannerForm.title}
                      onChange={(e) => setCatBannerForm({ ...catBannerForm, title: e.target.value })}
                      placeholder="e.g. Festive Silk Edit"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Subtitle (optional)
                    </span>
                    <input
                      value={catBannerForm.subtitle}
                      onChange={(e) =>
                        setCatBannerForm({ ...catBannerForm, subtitle: e.target.value })
                      }
                      placeholder="e.g. Flat 40% off curated styles"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Button Text (optional)
                    </span>
                    <input
                      value={catBannerForm.ctaText}
                      onChange={(e) =>
                        setCatBannerForm({ ...catBannerForm, ctaText: e.target.value })
                      }
                      placeholder="Explore Now"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </label>
                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Redirect URL (optional)
                    </span>
                    <input
                      value={catBannerForm.redirectUrl}
                      onChange={(e) =>
                        setCatBannerForm({ ...catBannerForm, redirectUrl: e.target.value })
                      }
                      placeholder="/shop?cat=fashion or /deals"
                      className="w-full rounded-xl border border-border bg-background px-3.5 py-2 text-xs"
                    />
                  </label>
                </div>

                <label className="flex items-center gap-2 cursor-pointer font-semibold">
                  <input
                    type="checkbox"
                    checked={catBannerForm.isActive}
                    onChange={(e) =>
                      setCatBannerForm({ ...catBannerForm, isActive: e.target.checked })
                    }
                    className="h-4 w-4 accent-gold"
                  />
                  Active (Visible on Category Page)
                </label>

                <div className="flex items-center gap-2 pt-1">
                  <button
                    type="submit"
                    disabled={savingCatBanner}
                    className="rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                  >
                    {savingCatBanner
                      ? "Saving..."
                      : editingCatBannerId
                        ? "Update Category Banner"
                        : "Add Category Banner"}
                  </button>
                  {editingCatBannerId && (
                    <button
                      type="button"
                      onClick={() => {
                        setEditingCatBannerId(null);
                        setCatBannerForm({
                          categoryId: "fashion",
                          title: "",
                          subtitle: "",
                          image: "",
                          ctaText: "Explore Now",
                          redirectUrl: "/deals",
                          displayOrder: "0",
                          isActive: true,
                        });
                      }}
                      className="rounded-full border border-border px-4 py-2.5 text-xs font-semibold"
                    >
                      Cancel
                    </button>
                  )}
                </div>
              </form>
            </Panel>

            <Panel title={`Configured Category Banners (${catBanners.length})`}>
              {catBanners.length ? (
                <div className="space-y-3">
                  {catBanners.map((cb) => (
                    <div
                      key={cb.id}
                      className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3 text-xs"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={resolveImg(cb.image)}
                          alt={cb.title || cb.categoryId}
                          className="h-14 w-28 shrink-0 rounded-xl bg-navy-gradient object-cover"
                        />
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="rounded-full bg-navy px-2 py-0.5 text-[10px] font-bold uppercase text-pearl">
                              {cb.categoryId}
                            </span>
                            <span
                              className={cn(
                                "rounded-full px-2 py-0.5 text-[10px] font-semibold",
                                cb.isActive
                                  ? "bg-emerald-500/15 text-emerald-700"
                                  : "bg-muted text-muted-foreground",
                              )}
                            >
                              {cb.isActive ? "Active" : "Hidden"}
                            </span>
                          </div>
                          <p className="mt-1 font-bold text-foreground truncate">
                            {cb.title || "(Image-only banner)"}
                          </p>
                          {cb.subtitle && (
                            <p className="text-[11px] text-muted-foreground truncate">
                              {cb.subtitle}
                            </p>
                          )}
                        </div>
                      </div>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <button
                          type="button"
                          onClick={() => {
                            setEditingCatBannerId(cb.id);
                            setCatBannerForm({
                              categoryId: cb.categoryId,
                              title: cb.title,
                              subtitle: cb.subtitle,
                              image: cb.image,
                              ctaText: cb.ctaText,
                              redirectUrl: cb.redirectUrl,
                              displayOrder: String(cb.displayOrder),
                              isActive: cb.isActive,
                            });
                          }}
                          className="rounded-lg border border-border p-1.5 hover:border-gold"
                          aria-label="Edit category banner"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await deleteCategoryBannerFn({ data: cb.id });
                            if (ok) {
                              setCatBanners((prev) => prev.filter((x) => x.id !== cb.id));
                              toast.success("Category banner deleted");
                            }
                          }}
                          className="rounded-lg border border-border p-1.5 text-sale hover:bg-sale/10"
                          aria-label="Delete category banner"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="py-12 text-center text-xs text-muted-foreground">
                  No custom category banners added yet. Add one on the left (recommended 1000 × 280 px) to enable rotational banners on any category page.
                </div>
              )}
            </Panel>
          </div>
        </div>
      )}

      {tab === "seasonal-effects" && (
        <div className="space-y-5">
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card px-5 py-4">
            <div>
              <h2 className="text-sm font-bold text-foreground">
                Storefront Seasonal Animations
              </h2>
              <p className="mt-0.5 text-xs text-muted-foreground">
                Enable or preview seasonal effects per theme card. Each season stays compact so multiple festivals &amp; seasons can live side by side.
              </p>
            </div>
            <span className="rounded-full bg-muted px-3 py-1 text-[11px] font-semibold text-muted-foreground">
              1 Active Theme Pack · Live Sync
            </span>
          </div>

          <div className="grid gap-5 lg:grid-cols-2">
            {/* Compact Winter & Christmas Card */}
            <Panel
              title="❄️ Winter & Christmas"
              action={
                <div className="flex items-center gap-2">
                  <span
                    className={cn(
                      "rounded-full px-2.5 py-0.5 text-[11px] font-semibold",
                      snowEnabled
                        ? "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300"
                        : "bg-muted text-muted-foreground",
                    )}
                  >
                    {snowEnabled ? "Active" : "Off"}
                  </span>
                  <button
                    type="button"
                    onClick={() => setExpandSnowPreview(true)}
                    className="inline-flex items-center gap-1 rounded-full border border-border px-2.5 py-1 text-[11px] font-semibold text-foreground transition hover:border-gold"
                  >
                    <Eye className="h-3 w-3" />
                    Expand
                  </button>
                </div>
              }
            >
              <div className="space-y-4">
                {/* Compact interactive preview window */}
                <div className="relative h-48 overflow-hidden rounded-2xl border border-slate-700/60 bg-gradient-to-br from-[#07101f] via-[#0d1b33] to-[#132645] p-4 shadow-inner">
                  <SnowfallOverlay enabled={snowEnabled} contained />
                  <div className="relative z-10 flex h-full items-end justify-between gap-3">
                    {/* Mini Banner with live snow ledge */}
                    <div className="relative flex-1 overflow-visible rounded-[1.5rem] border border-amber-300/45 bg-gradient-to-r from-[#111c33] via-[#1a2b4d] to-[#0f172a] px-4 py-3.5 shadow-lg">
                      <BannerSnowLedge enabled={snowEnabled} />
                      <p className="text-[9px] font-semibold uppercase tracking-[0.18em] text-amber-300">
                        Mini Banner
                      </p>
                      <p className="mt-0.5 text-xs font-bold text-white">
                        Interactive Snow Ledge
                      </p>
                      <p className="mt-0.5 text-[10px] text-slate-300">
                        Hover &amp; drag top border to roll snowball
                      </p>
                    </div>

                    {/* Miniature Product Card with live Santa Cap */}
                    <div className="relative w-24 shrink-0 rounded-xl border border-border/70 bg-white p-2 text-left shadow-md">
                      {snowEnabled && christmasEnabled && (
                        <SantaCapCorner className="-right-2 -top-4 h-9 w-10 sm:-right-2 sm:-top-5 sm:h-10 sm:w-11" />
                      )}
                      <div className="grid h-14 place-items-center rounded-lg bg-[#faf6ef] p-1">
                        <img
                          src={seedProducts[0] ? resolveImg(seedProducts[0].image) : ""}
                          alt="Sample product"
                          className="h-full w-full object-contain"
                        />
                      </div>
                      <p className="mt-1.5 truncate text-[10px] font-semibold text-slate-900">
                        {seedProducts[0]?.name ?? "Product"}
                      </p>
                      <p className="text-[10px] font-bold text-slate-700">
                        {seedProducts[0] ? inr(seedProducts[0].price) : "₹1,999"}
                      </p>
                    </div>
                  </div>
                </div>

                {/* Compact Controls */}
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      const next = !snowEnabled;
                      setSnowEnabled(next);
                      toast.success(
                        next
                          ? "Winter Snowfall animation turned ON for public website"
                          : "Winter Snowfall animation turned OFF",
                      );
                    }}
                    className={cn(
                      "rounded-full px-4 py-2 text-xs font-bold transition",
                      snowEnabled
                        ? "bg-emerald-600 text-white shadow-sm hover:bg-emerald-700"
                          : "border border-border bg-background text-foreground hover:border-gold",
                    )}
                  >
                    {snowEnabled ? "❄️ Snowfall: ON" : "❄️ Snowfall: OFF"}
                  </button>
                  <button
                    type="button"
                    disabled={!snowEnabled}
                    onClick={() => {
                      const next = !christmasEnabled;
                      setChristmasEnabled(next);
                      toast.success(
                        next
                          ? "Christmas Santa Cap turned ON for all product cards"
                          : "Christmas Santa Cap turned OFF",
                      );
                    }}
                    className={cn(
                      "rounded-full px-4 py-2 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-45",
                      snowEnabled && christmasEnabled
                        ? "bg-rose-600 text-white shadow-sm hover:bg-rose-700"
                        : "border border-border bg-background text-foreground hover:border-gold",
                    )}
                  >
                    {christmasEnabled ? "🎅 Christmas Caps: ON" : "🎅 Christmas Caps: OFF"}
                  </button>
                </div>

                {/* Concise How It Works */}
                <ul className="space-y-1 border-t border-border/70 pt-3 text-[11px] text-muted-foreground">
                  <li>
                    <strong className="text-foreground">Snowfall:</strong> Gentle depth-layered snow across all public pages.
                  </li>
                  <li>
                    <strong className="text-foreground">Banner Ledge:</strong> Snow piles on category mini banners &amp; rolls into snowballs on hover.
                  </li>
                  <li>
                    <strong className="text-foreground">Santa Caps:</strong> Velvet Santa cap on every product card&apos;s upper-right corner.
                  </li>
                </ul>
              </div>
            </Panel>

            {/* Scalable Slot for Upcoming Seasons */}
            <Panel title="✨ More Seasonal Themes">
              <div className="flex h-full min-h-[300px] flex-col items-center justify-center rounded-2xl border border-dashed border-border/80 bg-muted/25 p-6 text-center">
                <Sparkles className="h-8 w-8 text-gold" />
                <p className="mt-3 text-sm font-semibold text-foreground">
                  Ready for Upcoming Seasons
                </p>
                <p className="mt-1 max-w-sm text-xs leading-relaxed text-muted-foreground">
                  Future seasonal packs (Diwali Diyas &amp; Sparkles, Holi Colors, Monsoon Rain, Summer Sale) will appear here as compact cards with their own live preview &amp; toggle.
                </p>
              </div>
            </Panel>
          </div>

          {/* Optional Expanded Interactive Preview Modal */}
          {expandSnowPreview && (
            <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-sm">
              <div className="relative w-full max-w-5xl rounded-3xl border border-border bg-card p-5 shadow-2xl sm:p-6">
                <div className="mb-4 flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-base font-bold text-foreground">
                      ❄️ Winter &amp; Christmas — Full Interactive Preview
                    </h3>
                    <p className="text-xs text-muted-foreground">
                      Hover &amp; drag across the mini banner&apos;s top border to test the rolling snowball effect.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setExpandSnowPreview(false)}
                    className="grid h-9 w-9 place-items-center rounded-full border border-border text-foreground transition hover:border-gold"
                    aria-label="Close preview"
                  >
                    <X className="h-4 w-4" />
                  </button>
                </div>

                <div className="relative overflow-hidden rounded-3xl border border-slate-700/60 bg-gradient-to-br from-[#07101f] via-[#0d1b33] to-[#132645] p-6 sm:p-8">
                  <SnowfallOverlay enabled={snowEnabled} contained />
                  <div className="relative z-10 grid items-center gap-8 lg:grid-cols-[1.45fr_250px]">
                    <div className="relative pt-4">
                      <div className="relative overflow-visible rounded-[2rem] border border-amber-300/45 bg-gradient-to-r from-[#111c33] via-[#1a2b4d] to-[#0f172a] p-6 shadow-2xl">
                        <BannerSnowLedge enabled={snowEnabled} />
                        <p className="text-[11px] font-semibold uppercase tracking-[0.2em] text-amber-300">
                          Winter Collection Preview
                        </p>
                        <h4 className="mt-1 font-display text-2xl font-bold text-white">
                          Category Mini Banner
                        </h4>
                        <p className="mt-1 max-w-md text-xs text-slate-300">
                          Sweep your cursor left or right along the top border to gather snow into a rolling snowball.
                        </p>
                      </div>
                    </div>
                    <div className="mx-auto w-full max-w-[250px] pt-4">
                      {seedProducts[0] && <ProductCard product={seedProducts[0]} index={0} />}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}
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
                      {[2, 4, 5, 6, 8].map((n) => (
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
