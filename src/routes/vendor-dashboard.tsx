import { Link, createFileRoute } from "@tanstack/react-router";
import {
  Boxes,
  CircleDollarSign,
  Clock,
  LayoutDashboard,
  Package,
  PackagePlus,
  Percent,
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
  Truck,
  Lock,
  Crown,
  X,
} from "lucide-react";
import { useEffect, useState, useTransition } from "react";
import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { toast } from "sonner";
import { buildVendorGrowthSeries, type VendorGrowthRange } from "@/lib/admin-analytics";
import {
  calculateExtraProductSlotsPrice,
  calculatePlanTotalWithBanners,
  calculateRenewalPreview,
  type CategoryBannerMode,
} from "@/lib/pricing";
import { categories as baseCategories, inr, type CategoryId, type Product, type ProductVariant } from "@/lib/data";
import { getProductAttributeConfig } from "@/lib/category-attributes";
import { img, readUploadedImage, resolveCategoryImg, resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { DashShell, Panel, Stat, tableCls } from "@/components/shop/DashShell";
import {
  RazorpayTestModal,
  openOfficialRazorpayCheckout,
} from "@/components/shop/RazorpayTestModal";
import {
  ProductWizardForm,
  type ProductWizardPayload,
} from "@/components/shop/ProductWizardForm";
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
  fetchProductByIdFn,
  fetchAdminProductByIdFn,
  updateAdminProductFn,
  deleteAdminProductFn,
  fetchCategoriesFn,
  createCategoryFn,
  updateCategoryFn,
  deleteCategoryFn,
  fetchCourierServicesFn,
  createCourierServiceFn,
  deleteCourierServiceFn,
  sendVendorPasswordOtpFn,
  resetVendorPasswordWithOtpFn,
  updateVendorRegistrationDetailsFn,
  fetchSellerPlansFn,
  fetchVendorPlanStatusFn,
  subscribeVendorPlanFn,
  purchaseVendorExtraSlotsFn,
  purchaseVendorBannerAddonFn,
  fetchCategoryBannersFn,
  saveCategoryBannerFn,
  deleteCategoryBannerFn,
  createRazorpayOrderFn,
  verifyRazorpayPaymentFn,
} from "@/lib/api";
import type {
  VendorStats,
  VendorOrderItem,
  VendorProductRecord,
  VendorPayoutRecord,
  VendorBankAndContactDetails,
  CourierServiceRecord,
  SellerPlanRecord,
  VendorPlanStatus,
  CategoryBannerRecord,
} from "@/lib/marketplace.server";

const items = [
  ["overview", LayoutDashboard, "Overview"],
  ["products", Package, "Catalog & Categories"],
  ["add", PackagePlus, "Add Product"],
  ["orders", ShoppingCart, "Orders"],
  ["customers", Users, "Customers"],
  ["commission", Percent, "Commission Details"],
  ["payouts", Wallet, "Payout Requests"],
  ["plan", Crown, "My Plan & Quota"],
  ["store", Store, "Store Profile"],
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
  const [bankDetails, setBankDetails] = useState<VendorBankAndContactDetails | null>(null);
  const [commissionRate, setCommissionRate] = useState(10);
  const [growthRange, setGrowthRange] = useState<VendorGrowthRange>("month");
  const [growthMetric, setGrowthMetric] = useState<"sales" | "netIncome">("sales");
  const [planStatus, setPlanStatus] = useState<VendorPlanStatus | null>(null);
  const [availablePlans, setAvailablePlans] = useState<SellerPlanRecord[]>([]);
  const [planBannerSelections, setPlanBannerSelections] = useState<
    Record<string, { includeHomeBanner: boolean; categoryBannerMode: CategoryBannerMode }>
  >({});
  const [vendorBanners, setVendorBanners] = useState<CategoryBannerRecord[]>([]);
  const [savingVendorBanner, setSavingVendorBanner] = useState(false);
  const [vendorBannerForm, setVendorBannerForm] = useState({
    categoryId: "homepage",
    title: "",
    subtitle: "",
    image: "",
    ctaText: "Explore Now",
    redirectUrl: "/shop",
    displayOrder: "0",
    isActive: true,
  });
  const [extraSlotInput, setExtraSlotInput] = useState("5");
  const [subscribingPlanId, setSubscribingPlanId] = useState<string | null>(null);
  const [buyingSlots, setBuyingSlots] = useState(false);
  const [bannerAddonSel, setBannerAddonSel] = useState<{
    includeHomeBanner: boolean;
    categoryBannerMode: CategoryBannerMode;
  }>({ includeHomeBanner: false, categoryBannerMode: "none" });
  const [buyingBannerAddon, setBuyingBannerAddon] = useState(false);
  const [multiCatSelection, setMultiCatSelection] = useState<string[]>([]);
  const [singleCatTarget, setSingleCatTarget] = useState<string>(
    baseCategories[0]?.id ?? "fashion",
  );
  const [multiCatDrafts, setMultiCatDrafts] = useState<
    Record<
      string,
      { image: string; title: string; subtitle: string; ctaText: string; redirectUrl: string }
    >
  >({});
  const [rzpSim, setRzpSim] = useState<{
    rzpOrderId: string;
    amountRupees: number;
    onVerified: (paymentId: string) => Promise<void>;
  } | null>(null);

  const startVendorRazorpayCheckout = async ({
    amountRupees,
    receiptPrefix,
    setBusy,
    onVerified,
  }: {
    amountRupees: number;
    receiptPrefix: string;
    setBusy: (busy: boolean) => void;
    onVerified: (paymentId: string) => Promise<void>;
  }) => {
    if (amountRupees <= 0) {
      await onVerified(`FREE-${receiptPrefix}`);
      return;
    }

    setBusy(true);
    try {
      const order = await createRazorpayOrderFn({
        data: {
          amountInRupees: amountRupees,
          receiptId: `${receiptPrefix}-${Date.now().toString(36).toUpperCase()}`,
          customerName: bankDetails?.ownerName || storeProfile.name || "Vendor",
          customerEmail: bankDetails?.email || user?.email || "vendor@gujjunidukan.in",
        },
      });
      setBusy(false);

      if (order.mode === "live_api" && order.keyId) {
        await openOfficialRazorpayCheckout({
          keyId: order.keyId,
          amountPaise: order.amountPaise,
          razorpayOrderId: order.razorpayOrderId,
          customerName: bankDetails?.ownerName || storeProfile.name || "Vendor",
          customerEmail: bankDetails?.email || user?.email || "vendor@gujjunidukan.in",
          customerPhone: bankDetails?.phone || "",
          onSuccess: async (payload) => {
            const ver = await verifyRazorpayPaymentFn({
              data: {
                mode: "live_api",
                razorpayOrderId: payload.razorpayOrderId,
                razorpayPaymentId: payload.razorpayPaymentId,
                razorpaySignature: payload.razorpaySignature,
              },
            });
            if (ver.verified) {
              await onVerified(payload.razorpayPaymentId);
            } else {
              toast.error("Payment verification failed.");
            }
          },
          onFailure: (msg) => toast.error(msg),
          onDismiss: () => toast.info("Payment cancelled"),
        });
      } else {
        setRzpSim({
          rzpOrderId: order.razorpayOrderId,
          amountRupees,
          onVerified,
        });
      }
    } catch {
      setBusy(false);
      toast.error("Could not initiate Razorpay payment.");
    }
  };
  const [loading, setLoading] = useState(true);
  const [isPending, startTransition] = useTransition();

  const [q, setQ] = useState("");
  const [approvalFilter, setApprovalFilter] = useState<"all" | "Approved" | "Pending" | "Rejected">("all");
  const [catalogSubTab, setCatalogSubTab] = useState<"products" | "categories">("products");
  const catalogCategories = useStore((s) => s.catalogCategories);
  const qaQueue = useStore((s) => s.qaQueue);

  const vendorCatalogRows = (() => {
    const qaById = new Map(
      qaQueue.filter((s) => s.vendorId === vendorId).map((s) => [s.id, s]),
    );
    const seen = new Set<string>();
    const rows: (VendorProductRecord & {
      approvalStatus: "Approved" | "Pending" | "Rejected";
      qaNotes?: string;
    })[] = [];

    for (const p of products) {
      seen.add(p.id);
      const qa = qaById.get(p.id);
      const approvalStatus: "Approved" | "Pending" | "Rejected" =
        qa?.qaStatus === "Rejected"
          ? "Rejected"
          : qa?.qaStatus === "Approved" || p.status === "Active"
            ? "Approved"
            : p.status === "Archived"
              ? "Rejected"
              : "Pending";
      rows.push({
        ...p,
        approvalStatus,
        ...(qa?.qaNotes ? { qaNotes: qa.qaNotes } : {}),
      });
    }

    for (const qa of qaQueue) {
      if (qa.vendorId !== vendorId || seen.has(qa.id)) continue;
      rows.unshift({
        id: qa.id,
        name: qa.product.name,
        category: qa.product.category,
        price: qa.product.price,
        mrp: qa.product.mrp,
        stock: qa.product.stock,
        status: qa.qaStatus === "Approved" ? "Active" : qa.qaStatus === "Rejected" ? "Archived" : "Draft",
        skuCount: Math.max(1, qa.product.variants?.length ?? 1),
        image: qa.product.image,
        approvalStatus: qa.qaStatus,
        ...(qa.qaNotes ? { qaNotes: qa.qaNotes } : {}),
      });
    }
    return rows;
  })();
  const [catModal, setCatModal] = useState<{
    mode: "add" | "edit";
    id?: string;
    name: string;
    image: string;
    displayOrder: string;
  } | null>(null);
  const [lowStockOnly, setLowStockOnly] = useState(false);
  const [editProd, setEditProd] = useState<{
    id: string;
    status: "Active" | "Draft" | "Archived";
    initialData: Partial<ProductWizardPayload>;
  } | null>(null);
  const [savingEdit, setSavingEdit] = useState(false);
  const [orderSearch, setOrderSearch] = useState("");
  const [orderStatusFilter, setOrderStatusFilter] = useState("all");
  const [couriers, setCouriers] = useState<CourierServiceRecord[]>([]);
  const [courierManagerOpen, setCourierManagerOpen] = useState(false);
  const [newCourier, setNewCourier] = useState({ name: "", trackingUrl: "" });
  const [orderDispatch, setOrderDispatch] = useState<{
    itemId: string;
    orderId: string;
    customer: string;
    productName: string;
    status: "Processing" | "Packed" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled";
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
  const [forgotOpen, setForgotOpen] = useState(false);
  const [otpSending, setOtpSending] = useState(false);
  const [otpSentEmail, setOtpSentEmail] = useState<string | null>(null);
  const [otpCode, setOtpCode] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [otpError, setOtpError] = useState<string | null>(null);
  const [resettingPass, setResettingPass] = useState(false);
  const [editingRegDetails, setEditingRegDetails] = useState(false);
  const [savingRegDetails, setSavingRegDetails] = useState(false);
  const [regForm, setRegForm] = useState<VendorBankAndContactDetails>({
    storeName: "",
    ownerName: "",
    email: "",
    phone: "",
    city: "",
    address: "",
    state: "",
    pincode: "",
    website: "",
    businessType: "",
    gstin: "",
    pan: "",
    accountHolder: "",
    bankName: "",
    accountNumber: "",
    ifsc: "",
  });

  const openEditRegDetails = () => {
    setRegForm({
      storeName: bankDetails?.storeName || storeProfile.name || "",
      ownerName: bankDetails?.ownerName || "",
      email: bankDetails?.email || user?.email || "",
      phone: bankDetails?.phone || "",
      city: bankDetails?.city || storeProfile.city || "",
      address: bankDetails?.address || "",
      state: bankDetails?.state || "",
      pincode: bankDetails?.pincode || "",
      website: bankDetails?.website || "",
      businessType: bankDetails?.businessType || "",
      gstin: bankDetails?.gstin || "",
      pan: bankDetails?.pan || "",
      accountHolder: bankDetails?.accountHolder || "",
      bankName: bankDetails?.bankName || "",
      accountNumber: bankDetails?.accountNumber || "",
      ifsc: bankDetails?.ifsc || "",
    });
    setEditingRegDetails(true);
  };
  const [form, setForm] = useState({
    name: "",
    description: "",
    category: "electronics" as CategoryId,
    price: "",
    mrp: "",
    stock: "25",
    brand: "",
    image: "",
    images: [] as string[],
    tag: "",
    status: "Active" as "Active" | "Draft",
    colors: [] as string[],
    sizes: [] as string[],
    specs: [
      { key: "Material", value: "" },
      { key: "Warranty", value: "1 Year Manufacturer Warranty" },
      { key: "Country of Origin", value: "India" },
      { key: "In the Box", value: "" },
    ] as {
      key: string;
      value: string;
    }[],
  });
  const [subcategory, setSubcategory] = useState("");
  const [customSubcategory, setCustomSubcategory] = useState("");
  const [primaryColor, setPrimaryColor] = useState("Black");
  const [primarySize, setPrimarySize] = useState("");
  const [primaryCustomOpt, setPrimaryCustomOpt] = useState(false);
  const [primaryStatus, setPrimaryStatus] = useState<"Active" | "OutOfStock" | "Disabled">("Active");
  const [optionEnabledOverride, setOptionEnabledOverride] = useState<boolean | null>(null);
  const [colorEnabledOverride, setColorEnabledOverride] = useState<boolean | null>(null);
  const [customColor, setCustomColor] = useState("");
  const [customSize, setCustomSize] = useState("");

  const availableSubs =
    baseCategories.find((c) => c.id === form.category)?.subs ?? [];
  const resolvedSubcategory =
    subcategory === "__custom__" ? customSubcategory.trim() : subcategory;
  const attrConfig = getProductAttributeConfig(form.category, resolvedSubcategory);
  const showOptionField =
    optionEnabledOverride !== null ? optionEnabledOverride : attrConfig.enabled;
  const showColorField =
    colorEnabledOverride !== null ? colorEnabledOverride : attrConfig.colorLabel !== null;
  const activeOptionLabel = attrConfig.optionLabel || "Variant Option";
  const activeColorLabel = attrConfig.colorLabel || "Color";

  type VariantDraft = {
    key: string;
    skuCode: string;
    color: string;
    size: string;
    price: string;
    mrp: string;
    stock: string;
    image: string;
    images: string[];
    available: boolean;
    customOpt?: boolean;
  };
  const [variants, setVariants] = useState<VariantDraft[]>([]);
  const [useVariantMatrix, setUseVariantMatrix] = useState(true);
  const [addStep, setAddStep] = useState<1 | 2 | 3>(1);
  const [mediaUrlDraft, setMediaUrlDraft] = useState("");
  const [activeVarGalleryIdx, setActiveVarGalleryIdx] = useState<number | null>(null);
  const [varUrlDraft, setVarUrlDraft] = useState("");

  const SPEC_PRESETS = attrConfig.specPresets;

  const setVariantCount = (targetCount: number) => {
    const safeCount = Math.max(0, Math.min(20, targetCount));
    setUseVariantMatrix(true);
    setVariants((prev) => {
      if (safeCount <= prev.length) {
        return prev.slice(0, safeCount);
      }
      const next = [...prev];
      const usedColors = new Set([primaryColor, ...prev.map((v) => v.color)]);
      const nextColor = () =>
        COLOR_OPTIONS.find((c) => !usedColors.has(c)) ?? "Silver";
      while (next.length < safeCount) {
        const picked = nextColor();
        usedColors.add(picked);
        next.push({
          key: `var-${Date.now()}-${next.length}-${Math.random().toString(36).slice(2, 6)}`,
          skuCode: makeSkuCode(form.name || "PRD", picked, String(next.length + 1)),
          color: picked,
          size: primarySize,
          price: form.price || "",
          mrp: form.price || "",
          stock: form.stock || "10",
          image: "",
          images: [],
          available: true,
        });
      }
      return next;
    });
  };

  const COLOR_OPTIONS = [
    "Obsidian",
    "Black",
    "Gold",
    "Rose Gold",
    "Silver",
    "White",
    "Ivory",
    "Navy",
    "Blue",
    "Red",
    "Emerald",
    "Green",
    "Brown",
    "Cognac",
    "Champagne",
    "Rose",
  ] as const;

  const COLOR_HEX: Record<string, string> = {
    Obsidian: "#1a1a1d",
    Black: "#111111",
    Gold: "#d4a34e",
    "Rose Gold": "#d4978f",
    Silver: "#c0c5ce",
    White: "#ffffff",
    Ivory: "#f8f3e8",
    Navy: "#171e35",
    Blue: "#2563eb",
    Red: "#dc2626",
    Emerald: "#059669",
    Green: "#15803d",
    Brown: "#6f3f1d",
    Cognac: "#9c5221",
    Champagne: "#e8d2ae",
    Rose: "#e11d48",
  };

  const SIZE_GROUPS = [
    { label: "Apparel", items: ["XS", "S", "M", "L", "XL", "XXL", "Free Size"] },
    { label: "Footwear", items: ["UK 6", "UK 7", "UK 8", "UK 9", "UK 10", "UK 11"] },
    { label: "Rings / Jewellery", items: ["Size 6", "Size 7", "Size 8", "Size 9", "Size 10", "Size 11"] },
    { label: "Electronics / Storage", items: ["64GB", "128GB", "256GB", "512GB", "1TB"] },
  ] as const;

  const ALL_PRESET_SIZES: string[] = SIZE_GROUPS.flatMap((g) => [...g.items]);

  const makeSkuCode = (base: string, color: string, size: string) => {
    const clean = (s: string) =>
      s
        .toUpperCase()
        .replace(/[^A-Z0-9]+/g, "")
        .slice(0, 6);
    return [clean(base) || "SKU", clean(color), clean(size)].filter(Boolean).join("-");
  };

  const generateVariantMatrix = () => {
    const colors = form.colors.length ? form.colors : [""];
    const sizes = form.sizes.length ? form.sizes : [""];
    const existingByCombo = new Map(
      variants.map((v) => [`${v.color.toLowerCase()}__${v.size.toLowerCase()}`, v]),
    );
    const next: VariantDraft[] = [];
    for (const c of colors) {
      for (const s of sizes) {
        const comboKey = `${c.toLowerCase()}__${s.toLowerCase()}`;
        const prev = existingByCombo.get(comboKey);
        if (prev) {
          next.push(prev);
        } else {
          next.push({
            key: `${comboKey}-${Math.random().toString(36).slice(2, 7)}`,
            skuCode: makeSkuCode(form.name || form.brand || "PRD", c, s),
            color: c,
            size: s,
            price: form.price || "",
            mrp: form.mrp || form.price || "",
            stock: form.stock || "10",
            image: form.image || img.watch,
            images: form.images.length ? [...form.images] : [form.image || img.watch],
            available: true,
          });
        }
      }
    }
    setVariants(next);
    setUseVariantMatrix(true);
    toast.success(`Generated ${next.length} variant row(s)`, {
      description: "Customize each color/size price, photo, quantity & availability below.",
    });
  };

  const addBlankVariantRow = () => {
    setUseVariantMatrix(true);
    setVariants((prev) => [
      ...prev,
      {
        key: `custom-${Date.now()}-${prev.length}`,
        skuCode: makeSkuCode(form.name || "SKU", "VAR", String(prev.length + 1)),
        color: form.colors[0] || "",
        size: form.sizes[0] || "",
        price: form.price || "",
        mrp: form.mrp || form.price || "",
        stock: form.stock || "10",
        image: form.image || img.watch,
        images: form.images.length ? [...form.images] : [form.image || img.watch],
        available: true,
      },
    ]);
  };

  const applyBaseToAllVariants = () => {
    if (!variants.length) return;
    setVariants((prev) =>
      prev.map((v) => ({
        ...v,
        price: form.price || v.price,
        mrp: form.mrp || form.price || v.mrp,
        stock: form.stock || v.stock,
        image: form.image || v.image,
      })),
    );
    toast.success("Copied base price, MRP, stock & main image to all variants");
  };

  const loadDashboardData = async () => {
    try {
      setLoading(true);
      const [data, courierList, pStatus, plansList, allBanners] = await Promise.all([
        getVendorDashboardDataFn({ data: vendorId }),
        fetchCourierServicesFn().catch(() => []),
        fetchVendorPlanStatusFn({ data: vendorId }).catch(() => null),
        fetchSellerPlansFn().catch(() => []),
        fetchCategoryBannersFn().catch(() => []),
      ]);
      setCouriers(courierList);
      setPlanStatus(pStatus);
      setAvailablePlans(plansList.filter((p) => p.isActive));
      setVendorBanners(allBanners.filter((b) => b.vendorId === vendorId));
      if (pStatus && !pStatus.hasHomeBanner && pStatus.categoryBannerMode !== "none") {
        setVendorBannerForm((prev) =>
          prev.categoryId === "homepage"
            ? { ...prev, categoryId: "__category_wise__" }
            : prev,
        );
      }
      if (data) {
        setStats(data.stats);
        setProducts(data.products);
        setOrders(data.orders);
        setPayouts(data.payouts);
        if (data.bankDetails !== undefined) setBankDetails(data.bankDetails);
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

  const refreshLivePlans = async () => {
    try {
      const [pStatus, plansList] = await Promise.all([
        fetchVendorPlanStatusFn({ data: vendorId }).catch(() => null),
        fetchSellerPlansFn().catch(() => []),
      ]);
      if (pStatus) setPlanStatus(pStatus);
      if (plansList.length > 0) {
        setAvailablePlans(plansList.filter((p) => p.isActive));
      }
    } catch {}
  };

  useEffect(() => {
    void loadDashboardData();
  }, [vendorId]);

  useEffect(() => {
    if (tab === "plan") {
      void refreshLivePlans();
    }
  }, [tab, vendorId]);

  useEffect(() => {
    const onFocus = () => void refreshLivePlans();
    const onVis = () => {
      if (document.visibilityState === "visible") void refreshLivePlans();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("gujju-seller-plans");
      ch.onmessage = () => void refreshLivePlans();
    } catch {}
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
      ch?.close();
    };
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
        try {
          const ch = new BroadcastChannel("gujju-orders-live");
          ch.postMessage({ type: "orders-updated", at: Date.now() });
          ch.close();
        } catch {}
        toast.success(`Order item status set to ${status}`);
        await loadDashboardData();
      }
    } catch {
      toast.error("Error updating order fulfillment status");
    }
  };

  const handleVendorWizardSubmit = async (payload: ProductWizardPayload): Promise<boolean> => {
    return new Promise((resolve) => {
      startTransition(async () => {
        const slug = payload.name
          .toLowerCase()
          .replace(/[^a-z0-9]+/g, "-")
          .replace(/(^-|-$)/g, "");
        let createdId = `${slug || "prod"}-${Math.floor(1000 + Math.random() * 9000)}`;
        let savedToDb = false;

        try {
          const res = await createVendorProductFn({
            data: {
              vendorId,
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
              status: "Draft",
            },
          });
          if (res.success && res.productId) {
            createdId = res.productId;
            savedToDb = true;
          } else if (!res.success && res.error) {
            toast.error(res.error);
            resolve(false);
            return;
          }
        } catch {
          // Fallback to local QA queue below
        }

        const newProduct: Product = {
          id: createdId,
          name: payload.name,
          brand: payload.brand,
          vendorId,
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
          specs: Object.keys(payload.specs).length
            ? payload.specs
            : { Category: payload.category },
          ...(payload.tag ? { tag: payload.tag } : {}),
        };

        const vName = storeProfile.name || vendorId;
        useStore.getState().submitForQa({
          id: createdId,
          vendorId,
          vendorName: vName,
          product: newProduct,
          qaStatus: "Pending",
          submittedAt: new Date().toISOString().slice(0, 10),
        });

        if (savedToDb) {
          await loadDashboardData();
          toast.success("Submitted for Admin QA Review!", {
            description: `${payload.name} is saved and queued for Admin approval before going live.`,
          });
        } else {
          setProducts((prev) => [
            {
              id: createdId,
              name: newProduct.name,
              category: newProduct.category,
              price: newProduct.price,
              mrp: newProduct.mrp,
              stock: newProduct.stock,
              status: "Draft",
              skuCount: Math.max(1, payload.variants.length),
              image: payload.image,
            },
            ...prev,
          ]);
          toast.success("Submitted for Admin QA Review!", {
            description: `${payload.name} will go live once approved in Admin → Product QA.`,
          });
        }

        setTab("products");
        resolve(true);
      });
    });
  };

  const handlePublishProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    const mainPrice = Number(form.price) || 0;
    const mainStock = Math.max(0, Math.floor(Number(form.stock) || 0));
    const mainGallery = Array.from(
      new Set([
        ...form.images.map((u) => u.trim()).filter(Boolean),
        form.image.trim(),
      ].filter(Boolean)),
    );
    const finalImage = mainGallery[0] || img.watch;
    const finalImages = mainGallery.length > 0 ? mainGallery : [finalImage];

    const effectiveMainColor = showColorField ? primaryColor.trim() : "";
    const effectiveMainSize = showOptionField ? primarySize.trim() : "";

    // Main product row acts as SKU #1, followed by any additional variants the seller added
    const mainVariantEntry: ProductVariant = {
      skuCode: makeSkuCode(form.name, effectiveMainColor, effectiveMainSize || "MAIN"),
      ...(effectiveMainColor ? { color: effectiveMainColor } : {}),
      ...(effectiveMainSize ? { size: effectiveMainSize } : {}),
      price: mainPrice > 0 ? mainPrice : 1,
      mrp: mainPrice > 0 ? mainPrice : 1,
      stock: primaryStatus === "OutOfStock" ? 0 : mainStock,
      image: finalImage,
      images: finalImages,
      available: primaryStatus === "Active" && mainStock > 0,
    };

    const extraVariants: ProductVariant[] = variants.map((v, idx) => {
      const vp = Number(v.price) || mainPrice || 1;
      const vs = Math.max(0, Math.floor(Number(v.stock) || 0));
      const vColor = showColorField ? v.color.trim() : "";
      const vSize = showOptionField ? v.size.trim() : "";
      const vGallery = Array.from(
        new Set([
          ...(v.images ?? []).map((u) => u.trim()).filter(Boolean),
          v.image.trim(),
        ].filter(Boolean)),
      );
      const vCover = vGallery[0] || finalImage;
      return {
        skuCode: v.skuCode.trim() || makeSkuCode(form.name, vColor, vSize || String(idx + 2)),
        ...(vColor ? { color: vColor } : {}),
        ...(vSize ? { size: vSize } : {}),
        price: vp,
        mrp: vp,
        stock: vs,
        image: vCover,
        images: vGallery.length > 0 ? vGallery : [vCover],
        available: v.available && vs > 0,
      };
    });

    const activeVariants: ProductVariant[] = [mainVariantEntry, ...extraVariants];
    const effectivePrice = Math.min(...activeVariants.map((v) => v.price));
    const effectiveMrp = effectivePrice;
    const effectiveStock = activeVariants.reduce(
      (sum, v) => sum + (v.available === false ? 0 : v.stock),
      0,
    );

    if (!form.name.trim()) {
      toast.error("Please enter a product name in Step 1");
      setAddStep(1);
      return;
    }
    if (mainPrice <= 0 && !extraVariants.some((v) => v.price > 0)) {
      toast.error("Please enter a valid price in Step 2");
      setAddStep(2);
      return;
    }

    const derivedColors = Array.from(
      new Set(activeVariants.map((v) => v.color).filter((c): c is string => Boolean(c))),
    );
    const derivedSizes = Array.from(
      new Set(activeVariants.map((v) => v.size).filter((s): s is string => Boolean(s))),
    );
    const resolvedBrand = storeProfile.name.trim() || "Gujju ni Dukan";

    const specsRecord: Record<string, string> = Object.fromEntries(
      form.specs
        .filter((s) => s.key.trim() && s.value.trim())
        .map((s) => [s.key.trim(), s.value.trim()]),
    );
    if (resolvedSubcategory && !specsRecord["Subcategory"]) {
      specsRecord["Subcategory"] = resolvedSubcategory;
    }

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
            price: effectivePrice,
            mrp: effectiveMrp,
            stock: effectiveStock,
            brand: resolvedBrand,
            image: finalImage,
            images: finalImages,
            colors: derivedColors,
            sizes: derivedSizes,
            variants: activeVariants,
            specs: specsRecord,
            ...(form.tag.trim() ? { tag: form.tag.trim() } : {}),
            status: "Draft",
          },
        });
        if (res.success && res.productId) {
          createdId = res.productId;
          savedToDb = true;
        }
      } catch {
        // Fallback to local QA queue below
      }

      const newProduct: Product = {
        id: createdId,
        name: form.name.trim(),
        brand: resolvedBrand,
        vendorId,
        category: form.category,
        price: effectivePrice,
        mrp: effectiveMrp,
        image: finalImage,
        images: finalImages,
        rating: 5.0,
        reviews: 0,
        description: form.description.trim() || form.name.trim(),
        stock: effectiveStock,
        colors: derivedColors.length ? derivedColors : ["Black"],
        ...(derivedSizes.length ? { sizes: derivedSizes } : {}),
        variants: activeVariants,
        specs: Object.keys(specsRecord).length
          ? specsRecord
          : { Category: form.category },
        ...(form.tag.trim() ? { tag: form.tag.trim() } : {}),
      };

      const vName = storeProfile.name || vendorId;
      useStore.getState().submitForQa({
        id: createdId,
        vendorId,
        vendorName: vName,
        product: newProduct,
        qaStatus: "Pending",
        submittedAt: new Date().toISOString().slice(0, 10),
      });

      if (savedToDb) {
        await loadDashboardData();
        toast.success("Submitted for Admin QA Review!", {
          description: `${form.name} is saved and queued for Admin approval before going live.`,
        });
      } else {
        setProducts((prev) => [
          {
            id: createdId,
            name: newProduct.name,
            category: newProduct.category,
            price: newProduct.price,
            mrp: newProduct.mrp,
            stock: newProduct.stock,
            status: "Draft",
            skuCount: Math.max(1, form.colors.length * Math.max(1, form.sizes.length)),
            image: finalImage,
          },
          ...prev,
        ]);
        toast.success("Submitted for Admin QA Review!", {
          description: `${form.name} will go live once approved in Admin → Product QA.`,
        });
      }

      setForm({
        name: "",
        description: "",
        category: "electronics",
        price: "",
        mrp: "",
        stock: "25",
        brand: "",
        image: "",
        images: [],
        tag: "",
        status: "Active",
        colors: [],
        sizes: [],
        specs: [
          { key: "Material", value: "" },
          { key: "Warranty", value: "1 Year Manufacturer Warranty" },
          { key: "Country of Origin", value: "India" },
          { key: "In the Box", value: "" },
        ],
      });
      setSubcategory("");
      setCustomSubcategory("");
      setPrimaryColor("Black");
      setPrimarySize("");
      setPrimaryCustomOpt(false);
      setPrimaryStatus("Active");
      setOptionEnabledOverride(null);
      setColorEnabledOverride(null);
      setVariants([]);
      setAddStep(1);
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
      title={`${storeProfile.name || (vendorId === "aurum-tech" ? "Aurum Tech" : "Seller")} · Studio`}
      role="MySQL Seller Portal"
      items={items}
      active={tab}
      onChange={setTab}
      hideHeaderTitle={tab === "overview"}
    >
      {planStatus?.isExpired && tab !== "plan" && (
        <div className="mb-5 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-sale/40 bg-sale/10 px-4 py-3 text-xs text-sale">
          <div>
            <b>Plan Expired ({planStatus.planName}):</b> All your products are currently locked and hidden from the public store. Renew now to unlock your catalog (late days count toward your fixed billing cycle).
          </div>
          <button
            type="button"
            onClick={() => setTab("plan")}
            className="rounded-full bg-sale px-4 py-1.5 text-[11px] font-bold text-white"
          >
            Renew Plan Now
          </button>
        </div>
      )}
      {tab === "overview" && (() => {
        const now = new Date();
        const todayStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
        const nonCancelledOrders = orders.filter((o) => o.status !== "Cancelled");
        const todayOrdersAll = orders.filter((o) => o.date === todayStr);
        const todayValidOrders = nonCancelledOrders.filter((o) => o.date === todayStr);
        const todaySales = todayValidOrders.reduce((sum, o) => sum + o.amount, 0);
        const todayNetIncome = todayValidOrders.reduce((sum, o) => sum + o.payable, 0);
        const todayCommission = todayValidOrders.reduce((sum, o) => sum + o.commission, 0);

        return (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-2xl">Store Performance</h2>
              <button
                onClick={() => void loadDashboardData()}
                className="flex items-center gap-1.5 rounded-full border border-border bg-card px-4 py-2 text-xs font-semibold hover:border-gold"
              >
                <RefreshCw className={cn("h-3.5 w-3.5", loading && "animate-spin")} />
                Refresh
              </button>
            </div>

            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              <Stat
                icon={Wallet}
                label="Total Income (Net)"
                value={inr(stats.netPayable)}
                delta={`${inr(stats.grossSales)} gross sales · ${inr(stats.totalPaidOut)} paid out`}
              />
              <Stat
                icon={CircleDollarSign}
                label="Today's Income & Sales"
                value={inr(todayNetIncome)}
                delta={`Today's Sales: ${inr(todaySales)}`}
              />
              <Stat
                icon={ShoppingCart}
                label="Total Orders (Till Date)"
                value={String(stats.totalOrders || orders.length)}
                delta={`${stats.pendingOrders} pending`}
              />
              <Stat
                icon={Clock}
                label="Today's Orders"
                value={String(todayOrdersAll.length)}
                delta={
                  todayOrdersAll.length > 0
                    ? `${todayValidOrders.length} active today`
                    : "No orders received yet today"
                }
              />
              <Stat
                icon={Percent}
                label="Commission Given to Admin"
                value={inr(stats.platformCommission)}
                delta={`${commissionRate}% platform fee · ${inr(todayCommission)} today`}
              />
              <Stat
                icon={Package}
                label="Total Products"
                value={String(stats.totalProducts || vendorCatalogRows.length)}
                delta={`${vendorCatalogRows.filter((p) => p.approvalStatus === "Approved").length} approved · ${vendorCatalogRows.filter((p) => p.approvalStatus === "Pending").length} pending QA`}
              />
            </div>

            {(() => {
              const growth = buildVendorGrowthSeries(orders, growthRange);
              const rangeOptions: readonly [VendorGrowthRange, string][] = [
                ["lastWeek", "Last Week"],
                ["month", "Month"],
                ["quarter", "Quarter"],
                ["sixMonth", "6 Months"],
                ["year", "Year"],
              ];
              return (
                <Panel
                  title="Store Sales & Personal Growth"
                  action={
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="inline-flex rounded-full border border-border bg-background p-0.5 text-[11px] font-semibold">
                        <button
                          type="button"
                          onClick={() => setGrowthMetric("sales")}
                          className={cn(
                            "rounded-full px-3 py-1 transition",
                            growthMetric === "sales"
                              ? "bg-navy text-pearl"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          Gross Sales
                        </button>
                        <button
                          type="button"
                          onClick={() => setGrowthMetric("netIncome")}
                          className={cn(
                            "rounded-full px-3 py-1 transition",
                            growthMetric === "netIncome"
                              ? "bg-navy text-pearl"
                              : "text-muted-foreground hover:text-foreground",
                          )}
                        >
                          Net Income
                        </button>
                      </div>
                    </div>
                  }
                >
                  <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
                    <div className="flex flex-wrap gap-1.5">
                      {rangeOptions.map(([key, label]) => (
                        <button
                          key={key}
                          type="button"
                          onClick={() => setGrowthRange(key)}
                          className={cn(
                            "rounded-full border px-3.5 py-1.5 text-xs font-semibold transition",
                            growthRange === key
                              ? "border-navy bg-navy text-pearl shadow-xs"
                              : "border-border bg-background text-muted-foreground hover:border-gold hover:text-foreground",
                          )}
                        >
                          {label}
                        </button>
                      ))}
                    </div>

                    <div className="flex flex-wrap items-center gap-4 text-xs">
                      <span className="text-muted-foreground">
                        Period Sales:{" "}
                        <b className="text-foreground">{inr(growth.totalSales)}</b>
                      </span>
                      <span className="text-muted-foreground">
                        Net Growth:{" "}
                        <b className="text-emerald-600">{inr(growth.totalNetIncome)}</b>
                      </span>
                      <span className="text-muted-foreground">
                        Orders: <b className="text-foreground">{growth.totalOrders}</b>
                      </span>
                    </div>
                  </div>

                  <ResponsiveContainer width="100%" height={280}>
                    <AreaChart data={growth.points}>
                      <defs>
                        <linearGradient id="vendorGrowthGrad" x1="0" y1="0" x2="0" y2="1">
                          <stop offset="0%" stopColor="var(--gold)" stopOpacity={0.45} />
                          <stop offset="100%" stopColor="var(--gold)" stopOpacity={0.02} />
                        </linearGradient>
                      </defs>
                      <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
                      <XAxis dataKey="label" stroke="var(--muted-foreground)" fontSize={11} />
                      <YAxis
                        stroke="var(--muted-foreground)"
                        fontSize={11}
                        tickFormatter={(v) => (v >= 1000 ? `₹${Math.round(v / 1000)}k` : `₹${v}`)}
                      />
                      <Tooltip
                        formatter={(value: number) => [
                          inr(value),
                          growthMetric === "sales" ? "Gross Sales" : "Net Income",
                        ]}
                      />
                      <Area
                        type="monotone"
                        dataKey={growthMetric}
                        stroke="var(--gold-deep)"
                        strokeWidth={2.5}
                        fill="url(#vendorGrowthGrad)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                </Panel>
              );
            })()}
          </div>
        );
      })()}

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
              onClick={() =>
                setCatModal({ mode: "add", name: "", image: img.watch, displayOrder: "0" })
              }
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
                      <img
                        src={resolveCategoryImg(cat.id, cat.image)}
                        alt={cat.name}
                        className="h-10 w-10 rounded-full border border-border/60 bg-pearl-gradient object-contain p-1"
                      />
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
                              image: resolveCategoryImg(cat.id, cat.image || img.watch),
                              displayOrder: String(cat.displayOrder ?? 0),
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

      {tab === "products" && catalogSubTab === "products" && (
        <Panel
          title={`My Store Products (${storeProfile.name || vendorId})`}
          action={
            <div className="flex flex-wrap items-center gap-2">
              {tab === "products" && (
                <div className="flex flex-wrap items-center gap-1 rounded-full border border-border bg-background p-1 text-[11px] font-semibold">
                  {(
                    [
                      ["all", "All"],
                      ["Approved", "Approved"],
                      ["Pending", "Pending"],
                      ["Rejected", "Not Approved"],
                    ] as const
                  ).map(([key, label]) => (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setApprovalFilter(key)}
                      className={cn(
                        "rounded-full px-3 py-1 transition",
                        approvalFilter === key
                          ? "bg-navy text-pearl"
                          : "text-muted-foreground hover:text-foreground",
                      )}
                    >
                      {label}
                    </button>
                  ))}
                </div>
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
                  <th>Admin Approval</th>
                  <th>Action</th>
                </tr>
              </thead>
              <tbody>
                {vendorCatalogRows
                  .filter(
                    (p) =>
                      p.name.toLowerCase().includes(q.toLowerCase()) &&
                      (approvalFilter === "all" || p.approvalStatus === approvalFilter),
                  )
                  .map((p) => (
                    <tr key={p.id}>
                      <td className="font-medium">
                        <div className="flex items-center gap-3">
                          {p.image ? (
                            <img
                              src={resolveImg(p.image)}
                              alt=""
                              className="h-9 w-9 rounded-lg bg-[#faf6ef] object-contain p-0.5 mix-blend-multiply"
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
                        <span
                          className={cn(
                            "font-semibold",
                            p.stock === 0 ? "text-sale" : p.stock < 10 ? "text-amber-500" : "text-emerald-500",
                          )}
                        >
                          {p.stock === 0 ? "Out of stock" : `${p.stock} units`}
                        </span>
                      </td>
                      <td>
                        <div className="flex flex-col items-start gap-0.5">
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-bold",
                              p.approvalStatus === "Approved"
                                ? "bg-emerald-500/15 text-emerald-700"
                                : p.approvalStatus === "Rejected"
                                  ? "bg-rose-500/15 text-rose-600"
                                  : "bg-amber-500/15 text-amber-700",
                            )}
                          >
                            {p.approvalStatus === "Approved"
                              ? "✓ Approved"
                              : p.approvalStatus === "Rejected"
                                ? "✕ Not Approved"
                                : "⏳ Pending Approval"}
                          </span>
                          {p.qaNotes && (
                            <span className="max-w-[180px] truncate text-[10px] text-muted-foreground" title={p.qaNotes}>
                              {p.qaNotes}
                            </span>
                          )}
                        </div>
                      </td>
                      <td>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={async () => {
                              const qaItem = qaQueue.find((s) => s.id === p.id);
                              const fromStore = useStore.getState().getProductById(p.id);
                              const fromDb = await fetchAdminProductByIdFn({ data: p.id }).catch(
                                () => null,
                              );
                              const full = fromDb ?? qaItem?.product ?? fromStore;
                              const rowStatus: "Active" | "Draft" | "Archived" =
                                p.status === "Draft" || p.status === "Archived"
                                  ? p.status
                                  : "Active";
                              setEditProd({
                                id: p.id,
                                status: rowStatus,
                                initialData: {
                                  vendorId,
                                  name: full?.name ?? p.name,
                                  description: full?.description ?? "",
                                  category: (full?.category ?? p.category ?? "electronics") as CategoryId,
                                  subcategory: full?.specs?.["Subcategory"] ?? "",
                                  brand: full?.brand ?? storeProfile.name,
                                  price: full?.price ?? p.price,
                                  mrp: full?.mrp ?? p.price,
                                  stock: full?.stock ?? p.stock,
                                  image: full?.image ?? p.image ?? "",
                                  images: full?.images ?? (p.image ? [p.image] : []),
                                  colors: full?.colors ?? [],
                                  sizes: full?.sizes ?? [],
                                  variants: full?.variants ?? [],
                                  specs: full?.specs ?? {},
                                  ...(full?.paymentModes ? { paymentModes: full.paymentModes } : {}),
                                  ...(full?.whatsappNumber ? { whatsappNumber: full.whatsappNumber } : {}),
                                  ...(full?.tag ? { tag: full.tag } : {}),
                                  status: rowStatus === "Active" ? "Active" : "Draft",
                                },
                              });
                            }}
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
        <div className="space-y-4">
          {planStatus && (
            <div
              className={cn(
                "flex flex-wrap items-center justify-between gap-3 rounded-2xl border px-4 py-3 text-xs",
                planStatus.isExpired || planStatus.usedSlots >= planStatus.totalLimit
                  ? "border-sale/40 bg-sale/10 text-sale"
                  : "border-gold/40 bg-[#faf6ef] text-navy",
              )}
            >
              <div>
                <span className="font-bold">{planStatus.planName}</span> ·{" "}
                <span>
                  Product Slots Used: <b>{planStatus.usedSlots} / {planStatus.totalLimit}</b>
                </span>{" "}
                · <span>{planStatus.daysLeft} days left</span>
                {planStatus.isExpired && (
                  <span className="ml-2 font-bold">— Plan expired! Please renew.</span>
                )}
                {!planStatus.isExpired && planStatus.usedSlots >= planStatus.totalLimit && (
                  <span className="ml-2 font-bold">
                    — Limit reached!{" "}
                    {planStatus.allowExtraProducts
                      ? "Buy extra slots or let out-of-stock items be replaced."
                      : "Upgrade to Pro Plan to add more products."}
                  </span>
                )}
              </div>
              <button
                type="button"
                onClick={() => setTab("plan")}
                className="rounded-full bg-navy px-4 py-1.5 text-[11px] font-bold text-pearl"
              >
                Manage Plan &amp; Slots
              </button>
            </div>
          )}

          <ProductWizardForm
            mode="vendor"
            categories={catalogCategories}
            defaultVendorId={vendorId}
            defaultBrand={storeProfile.name || vendorId}
            submitting={isPending}
            onSubmit={handleVendorWizardSubmit}
          />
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
                        <p
                          className="mt-0.5 truncate font-mono text-[10px] text-muted-foreground"
                          title={c.trackingUrl}
                        >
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

          {/* Vendor Customer Orders Table */}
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
                {(
                  ["Processing", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"] as const
                ).map((s) => (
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
                      <th>Courier &amp; Tracking</th>
                      <th>Fulfillment Status</th>
                      <th>Action</th>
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
                      .map((o) => {
                        const openDispatchModal = (
                          nextStatus:
                            | "Processing"
                            | "Packed"
                            | "Shipped"
                            | "Out for delivery"
                            | "Delivered"
                            | "Cancelled",
                        ) => {
                          const matchedCourier =
                            couriers.find((c) => c.name === o.courierName) ?? couriers[0];
                          setOrderDispatch({
                            itemId: o.id,
                            orderId: o.orderId,
                            customer: o.customerName,
                            productName: o.productName,
                            status: nextStatus,
                            courierId: matchedCourier?.id ?? "",
                            trackingNumber: o.awbNumber || o.orderId,
                          });
                        };
                        return (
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
                            <td className="text-xs">
                              {o.courierName || o.awbNumber ? (
                                <div className="space-y-0.5">
                                  {o.courierName ? (
                                    <p className="font-semibold text-foreground">{o.courierName}</p>
                                  ) : null}
                                  {o.awbNumber ? (
                                    <p className="font-mono text-[11px] text-muted-foreground">
                                      #{o.awbNumber}
                                    </p>
                                  ) : null}
                                  {o.trackingUrl ? (
                                    <a
                                      href={o.trackingUrl}
                                      target="_blank"
                                      rel="noopener noreferrer"
                                      className="inline-block text-[11px] font-semibold text-gold-deep underline"
                                    >
                                      Track ↗
                                    </a>
                                  ) : null}
                                </div>
                              ) : (
                                <span className="text-[11px] text-muted-foreground">Not assigned</span>
                              )}
                            </td>
                            <td>
                              <select
                                value={o.status}
                                onChange={(e) =>
                                  openDispatchModal(
                                    e.target.value as
                                      | "Processing"
                                      | "Packed"
                                      | "Shipped"
                                      | "Out for delivery"
                                      | "Delivered"
                                      | "Cancelled",
                                  )
                                }
                                className="rounded-full border border-border bg-background px-3 py-1 text-xs font-medium"
                              >
                                {(
                                  [
                                    "Processing",
                                    "Packed",
                                    "Shipped",
                                    "Out for delivery",
                                    "Delivered",
                                    "Cancelled",
                                  ] as const
                                ).map((s) => (
                                  <option key={s} value={s}>
                                    {s}
                                  </option>
                                ))}
                              </select>
                            </td>
                            <td>
                              <button
                                type="button"
                                onClick={() =>
                                  openDispatchModal(
                                    (o.status as
                                      | "Processing"
                                      | "Packed"
                                      | "Shipped"
                                      | "Out for delivery"
                                      | "Delivered"
                                      | "Cancelled") || "Processing",
                                  )
                                }
                                className="inline-flex items-center gap-1 rounded-full border border-border bg-background px-3 py-1 text-xs font-semibold transition hover:border-gold hover:bg-gold/10"
                              >
                                <Truck className="h-3 w-3 text-gold-deep" />
                                Dispatch
                              </button>
                            </td>
                          </tr>
                        );
                      })}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No orders placed for this vendor yet.
              </div>
            )}
          </Panel>

          {/* Order Status & Courier Tracking Modal */}
          {orderDispatch &&
            (() => {
              const selectedCourier = couriers.find((c) => c.id === orderDispatch.courierId);
              const liveTrackingLink = selectedCourier
                ? buildCourierTrackingUrl(
                    selectedCourier.trackingUrl,
                    orderDispatch.trackingNumber || orderDispatch.orderId,
                  )
                : "";
              const lifecycleSteps = [
                "Processing",
                "Packed",
                "Shipped",
                "Out for delivery",
                "Delivered",
              ] as const;
              const currentStepIdx = lifecycleSteps.indexOf(
                orderDispatch.status as (typeof lifecycleSteps)[number],
              );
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
                        <p className="mt-0.5 text-[11px] text-muted-foreground line-clamp-1">
                          {orderDispatch.productName}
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

                    {/* End-to-End Lifecycle Stepper */}
                    <div className="mb-4 rounded-2xl border border-border bg-background/60 p-3">
                      <p className="mb-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                        Order Lifecycle
                      </p>
                      <div className="grid grid-cols-5 gap-1.5">
                        {lifecycleSteps.map((step, idx) => {
                          const active = currentStepIdx >= idx;
                          const isCurrent = orderDispatch.status === step;
                          return (
                            <button
                              key={step}
                              type="button"
                              onClick={() => setOrderDispatch({ ...orderDispatch, status: step })}
                              className={cn(
                                "rounded-xl border px-1.5 py-2 text-center text-[10px] font-semibold transition",
                                isCurrent
                                  ? "border-gold bg-gold/20 text-navy shadow-sm"
                                  : active
                                    ? "border-emerald-500/40 bg-emerald-500/10 text-emerald-700"
                                    : "border-border bg-card text-muted-foreground hover:border-gold/50",
                              )}
                            >
                              {step}
                            </button>
                          );
                        })}
                      </div>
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
                                | "Packed"
                                | "Shipped"
                                | "Out for delivery"
                                | "Delivered"
                                | "Cancelled",
                            })
                          }
                          className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm font-semibold outline-none focus:border-gold"
                        >
                          {(
                            [
                              "Processing",
                              "Packed",
                              "Shipped",
                              "Out for delivery",
                              "Delivered",
                              "Cancelled",
                            ] as const
                          ).map((s) => (
                            <option key={s} value={s}>
                              {s}
                            </option>
                          ))}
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
                          Tracking / AWB / Order Number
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
                          const res = await updateVendorOrderStatusFn({
                            data: {
                              itemId: orderDispatch.itemId,
                              status: orderDispatch.status,
                              ...(selectedCourier ? { courierName: selectedCourier.name } : {}),
                              ...(orderDispatch.trackingNumber.trim()
                                ? {
                                    awbNumber: orderDispatch.trackingNumber.trim(),
                                    trackingNumber: orderDispatch.trackingNumber.trim(),
                                  }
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
                            setOrders((prev) =>
                              prev.map((o) =>
                                o.id === orderDispatch.itemId || o.orderId === orderDispatch.orderId
                                  ? {
                                      ...o,
                                      ...(o.id === orderDispatch.itemId
                                        ? { status: orderDispatch.status }
                                        : {}),
                                      courierName: selectedCourier?.name ?? o.courierName ?? null,
                                      awbNumber:
                                        orderDispatch.trackingNumber.trim() || o.awbNumber || null,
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
        <div className="space-y-5">
          <Panel title="Registered Payout Bank Account">
            <div className="grid gap-3 text-xs sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <span className="text-muted-foreground">Account Holder</span>
                <p className="mt-0.5 font-semibold">
                  {bankDetails?.accountHolder || bankDetails?.ownerName || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">Bank Name</span>
                <p className="mt-0.5 font-semibold">{bankDetails?.bankName || "—"}</p>
              </div>
              <div>
                <span className="text-muted-foreground">Account Number</span>
                <p className="mt-0.5 font-mono font-semibold">
                  {bankDetails?.accountNumber || "—"}
                </p>
              </div>
              <div>
                <span className="text-muted-foreground">IFSC Code</span>
                <p className="mt-0.5 font-mono font-semibold">{bankDetails?.ifsc || "—"}</p>
              </div>
            </div>
          </Panel>

          <Panel
            title="Payout Requests & Transactions (MySQL `vendor_payouts`)"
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
              <div className="overflow-x-auto">
                <table className={tableCls}>
                  <thead>
                    <tr>
                      <th>Payout ID</th>
                      <th>Requested</th>
                      <th>Amount</th>
                      <th>Status</th>
                      <th>Transaction / Razorpay Ref</th>
                      <th>Settled On</th>
                    </tr>
                  </thead>
                  <tbody>
                    {payouts.map((p) => (
                      <tr key={p.id}>
                        <td className="font-mono text-xs font-semibold">{p.id}</td>
                        <td className="text-xs">{p.date}</td>
                        <td className="font-semibold">{inr(p.amount)}</td>
                        <td>
                          <span
                            className={cn(
                              "rounded-full px-3 py-1 text-xs font-semibold",
                              p.status === "Paid"
                                ? "bg-emerald-500/15 text-emerald-600 dark:text-emerald-400"
                                : p.status === "Rejected"
                                  ? "bg-rose-500/15 text-rose-600"
                                  : "bg-amber-500/15 text-amber-600 dark:text-amber-400",
                            )}
                          >
                            {p.status}
                          </span>
                        </td>
                        <td className="font-mono text-xs text-muted-foreground">
                          {p.referenceId || "Awaiting Admin transfer"}
                        </td>
                        <td className="text-xs text-muted-foreground">
                          {p.paidAt || "—"}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <div className="py-12 text-center text-sm text-muted-foreground">
                No payout requests submitted yet. Click "Request Payout" above to initiate.
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "plan" && (
        <div className="space-y-6">
          {planStatus && (
            <Panel title="Current Subscription &amp; Product Quota">
              <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
                <div className="rounded-2xl border border-border bg-background/60 p-4 text-xs">
                  <span className="text-muted-foreground">Active Plan</span>
                  <p className="mt-1 font-display text-xl text-foreground">{planStatus.planName}</p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {inr(planStatus.pricePaid)} paid · {planStatus.isFixedLimit ? "Fixed limit" : "Replace out-of-stock"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-background/60 p-4 text-xs">
                  <span className="text-muted-foreground">Product Slots Used</span>
                  <p className="mt-1 font-display text-xl text-foreground">
                    {planStatus.usedSlots} / {planStatus.totalLimit}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {planStatus.baseLimit} base + {planStatus.extraSlots} extra slots
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-background/60 p-4 text-xs">
                  <span className="text-muted-foreground">Plan Validity</span>
                  <p
                    className={cn(
                      "mt-1 font-display text-xl",
                      planStatus.isExpired ? "text-sale" : "text-foreground",
                    )}
                  >
                    {planStatus.isExpired ? "Expired" : `${planStatus.daysLeft} days left`}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {planStatus.isExpired ? "Expired on: " : "Expires: "}
                    {planStatus.expiresAt}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-background/60 p-4 text-xs">
                  <span className="text-muted-foreground">Extra Product Add-ons</span>
                  <p className="mt-1 font-display text-xl text-foreground">
                    {planStatus.isExpired
                      ? "Locked"
                      : planStatus.allowExtraProducts
                        ? "Unlocked"
                        : "Locked"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {planStatus.isExpired
                      ? "Renew plan to unlock"
                      : planStatus.allowExtraProducts
                        ? "Tiered per-product slots enabled"
                        : "Upgrade to Pro Plan to unlock"}
                  </p>
                </div>
                <div className="rounded-2xl border border-border bg-background/60 p-4 text-xs">
                  <span className="text-muted-foreground">Banner Add-ons</span>
                  <p className="mt-1 font-display text-xl text-foreground">
                    {planStatus.isExpired
                      ? "Locked"
                      : planStatus.hasHomeBanner || planStatus.categoryBannerMode !== "none"
                        ? "Unlocked"
                        : "None"}
                  </p>
                  <p className="mt-0.5 text-[11px] text-muted-foreground">
                    {planStatus.isExpired
                      ? "Renew plan to restore banners"
                      : planStatus.hasHomeBanner || planStatus.categoryBannerMode !== "none"
                        ? [
                            planStatus.hasHomeBanner ? "Homepage" : null,
                            planStatus.categoryBannerMode === "multiple"
                              ? "Category (Multi)"
                              : planStatus.categoryBannerMode === "single"
                                ? "Category (Single)"
                                : null,
                          ]
                            .filter(Boolean)
                            .join(" + ")
                        : "Select below when renewing"}
                  </p>
                </div>
              </div>
            </Panel>
          )}

          {/* Extra Product Slots Add-on */}
          {planStatus && (
            <Panel title="Add Extra Product Slots">
              {!planStatus.isExpired && planStatus.allowExtraProducts ? (
                (() => {
                  const extraCount = Math.max(1, Number(extraSlotInput) || 1);
                  const quote = calculateExtraProductSlotsPrice(
                    extraCount,
                    planStatus.extraTiers,
                    planStatus.totalLimit,
                  );
                  return (
                    <div className="grid gap-5 lg:grid-cols-[1fr_1fr] text-xs">
                      <div className="space-y-3">
                        <p className="text-muted-foreground">
                          Your current limit is <b>{planStatus.totalLimit}</b> products. Add more slots using your plan's tiered rates:
                        </p>
                        <div className="flex flex-wrap gap-2">
                          {planStatus.extraTiers.map((t, i) => (
                            <span
                              key={i}
                              className="rounded-xl border border-gold/40 bg-[#faf6ef] px-3 py-1.5 font-mono text-[11px] font-semibold text-navy"
                            >
                              Products {t.minQty}–{t.maxQty ?? "+"}: {inr(t.pricePerProduct)}/product
                            </span>
                          ))}
                        </div>
                        <label className="block pt-1">
                          <span className="mb-1.5 block font-semibold text-muted-foreground">
                            How many extra products do you want to add?
                          </span>
                          <div className="flex flex-wrap items-center gap-3">
                            <input
                              type="number"
                              min={1}
                              max={500}
                              value={extraSlotInput}
                              onChange={(e) => setExtraSlotInput(e.target.value)}
                              className="w-32 rounded-xl border border-border bg-background px-3.5 py-2 text-sm font-bold outline-none focus:border-gold"
                            />
                            <button
                              type="button"
                              disabled={buyingSlots}
                              onClick={() =>
                                void startVendorRazorpayCheckout({
                                  amountRupees: quote.totalCost,
                                  receiptPrefix: "SLOTS",
                                  setBusy: setBuyingSlots,
                                  onVerified: async (paymentRef) => {
                                    setBuyingSlots(true);
                                    const res = await purchaseVendorExtraSlotsFn({
                                      data: {
                                        vendorId,
                                        extraCount,
                                        paymentRef,
                                      },
                                    });
                                    setBuyingSlots(false);
                                    if (res.success && res.status) {
                                      setPlanStatus(res.status);
                                      toast.success(
                                        `Added ${extraCount} extra product slot(s) for ${inr(res.charged ?? quote.totalCost)}!`,
                                      );
                                    } else {
                                      toast.error(res.message || "Could not add extra slots");
                                    }
                                  },
                                })
                              }
                              className="rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                            >
                              {buyingSlots
                                ? "Processing..."
                                : `Pay ${inr(quote.totalCost)} & Add ${extraCount} Slots`}
                            </button>
                          </div>
                        </label>
                      </div>

                      <div className="rounded-2xl border border-border bg-background/60 p-4">
                        <p className="mb-2 font-bold uppercase tracking-wider text-muted-foreground">
                          Price Breakdown
                        </p>
                        <div className="space-y-1.5">
                          {quote.breakdown.map((b, i) => (
                            <div key={i} className="flex justify-between">
                              <span>
                                Tier {b.rangeLabel} ({b.count} × {inr(b.unitPrice)})
                              </span>
                              <b>{inr(b.subtotal)}</b>
                            </div>
                          ))}
                          <div className="mt-2 flex justify-between border-t border-border pt-2 text-sm font-bold text-navy">
                            <span>Total Payable</span>
                            <span>{inr(quote.totalCost)}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  );
                })()
              ) : (
                <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-amber-500/30 bg-amber-500/10 p-4 text-xs">
                  <div>
                    <p className="font-bold text-foreground">
                      {planStatus.isExpired
                        ? `Plan Expired (${planStatus.planName}) — Extra Slots Locked`
                        : `Extra product slots are locked on ${planStatus.planName}`}
                    </p>
                    <p className="mt-0.5 text-muted-foreground">
                      {planStatus.isExpired
                        ? "Your subscription has expired. Renew your plan below to unlock your catalog, extra product slots, and purchased banners."
                        : `Base plan has a fixed ${planStatus.baseLimit}-product limit. Upgrade to a Pro plan below to replace out-of-stock products and unlock tiered extra product slots.`}
                    </p>
                  </div>
                </div>
              )}
            </Panel>
          )}

          {/* Add Banner Placement Add-on (for Active Plan) */}
          {planStatus &&
            !planStatus.isExpired &&
            (() => {
              const currentPlan = availablePlans.find((p) => p.id === planStatus.planId);
              if (!currentPlan || (!currentPlan.allowHomeBanner && !currentPlan.allowCategoryBanner)) {
                return null;
              }
              const homeAvailable = currentPlan.allowHomeBanner && !planStatus.hasHomeBanner;
              const catAvailable =
                currentPlan.allowCategoryBanner && planStatus.categoryBannerMode !== "multiple";

              const addHomeCost =
                homeAvailable && bannerAddonSel.includeHomeBanner
                  ? Math.max(0, Number(currentPlan.homeBannerPrice) || 0)
                  : 0;
              let addCatCost = 0;
              if (catAvailable) {
                if (
                  planStatus.categoryBannerMode === "none" &&
                  bannerAddonSel.categoryBannerMode === "single"
                ) {
                  addCatCost = Math.max(0, Number(currentPlan.categoryBannerSinglePrice) || 0);
                } else if (
                  planStatus.categoryBannerMode === "none" &&
                  bannerAddonSel.categoryBannerMode === "multiple"
                ) {
                  addCatCost = Math.max(0, Number(currentPlan.categoryBannerMultiPrice) || 0);
                } else if (
                  planStatus.categoryBannerMode === "single" &&
                  bannerAddonSel.categoryBannerMode === "multiple"
                ) {
                  addCatCost = Math.max(
                    0,
                    (Number(currentPlan.categoryBannerMultiPrice) || 0) -
                      (Number(currentPlan.categoryBannerSinglePrice) || 0),
                  );
                }
              }
              const addonTotal = addHomeCost + addCatCost;
              const hasSelection =
                (homeAvailable && bannerAddonSel.includeHomeBanner) ||
                (catAvailable &&
                  bannerAddonSel.categoryBannerMode !== "none" &&
                  bannerAddonSel.categoryBannerMode !== planStatus.categoryBannerMode);

              return (
                <Panel title="Add Banner Placement Add-ons">
                  <div className="grid gap-4 text-xs lg:grid-cols-[1.2fr_0.8fr]">
                    <div className="space-y-2.5">
                      {currentPlan.allowHomeBanner && (
                        <label
                          className={cn(
                            "flex items-center justify-between gap-3 rounded-xl border px-3.5 py-2.5",
                            planStatus.hasHomeBanner
                              ? "cursor-not-allowed border-emerald-500/30 bg-emerald-500/5 opacity-70"
                              : "cursor-pointer border-border bg-background/70 hover:border-gold",
                          )}
                        >
                          <span className="flex items-center gap-2.5 font-medium text-foreground">
                            <input
                              type="checkbox"
                              disabled={planStatus.hasHomeBanner}
                              checked={planStatus.hasHomeBanner || bannerAddonSel.includeHomeBanner}
                              onChange={(e) =>
                                setBannerAddonSel((prev) => ({
                                  ...prev,
                                  includeHomeBanner: e.target.checked,
                                }))
                              }
                              className="h-4 w-4 accent-gold"
                            />
                            Show Banner on Homepage
                          </span>
                          <span className="font-mono font-bold text-navy">
                            {planStatus.hasHomeBanner
                              ? "Purchased ✓"
                              : `+${inr(currentPlan.homeBannerPrice ?? 0)}`}
                          </span>
                        </label>
                      )}

                      {currentPlan.allowCategoryBanner && (
                        <div
                          className={cn(
                            "space-y-2 rounded-xl border px-3.5 py-2.5",
                            planStatus.categoryBannerMode === "multiple"
                              ? "border-emerald-500/30 bg-emerald-500/5 opacity-70"
                              : "border-border bg-background/70",
                          )}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="font-medium text-foreground">
                              Show Banner on Category Pages
                            </span>
                            {planStatus.categoryBannerMode === "multiple" && (
                              <span className="font-mono font-bold text-emerald-700">
                                Multiple Purchased ✓
                              </span>
                            )}
                            {planStatus.categoryBannerMode === "single" && (
                              <span className="font-mono text-[11px] font-bold text-navy">
                                Single Purchased ✓ (Upgrade to Multiple below)
                              </span>
                            )}
                          </div>

                          {planStatus.categoryBannerMode !== "multiple" && (
                            <div className="grid grid-cols-2 gap-2">
                              {planStatus.categoryBannerMode === "none" && (
                                <button
                                  type="button"
                                  onClick={() =>
                                    setBannerAddonSel((prev) => ({
                                      ...prev,
                                      categoryBannerMode:
                                        prev.categoryBannerMode === "single" ? "none" : "single",
                                    }))
                                  }
                                  className={cn(
                                    "rounded-xl border px-3 py-2 text-left text-[11px]",
                                    bannerAddonSel.categoryBannerMode === "single"
                                      ? "border-navy bg-navy/[0.06] font-bold text-navy"
                                      : "border-border bg-card hover:border-gold",
                                  )}
                                >
                                  Single Category (+{inr(currentPlan.categoryBannerSinglePrice ?? 0)})
                                </button>
                              )}
                              <button
                                type="button"
                                onClick={() =>
                                  setBannerAddonSel((prev) => ({
                                    ...prev,
                                    categoryBannerMode:
                                      prev.categoryBannerMode === "multiple" ? "none" : "multiple",
                                  }))
                                }
                                className={cn(
                                  "rounded-xl border px-3 py-2 text-left text-[11px]",
                                  bannerAddonSel.categoryBannerMode === "multiple"
                                    ? "border-navy bg-navy/[0.06] font-bold text-navy"
                                    : "border-border bg-card hover:border-gold",
                                )}
                              >
                                {planStatus.categoryBannerMode === "single"
                                  ? `Upgrade to Multiple (+${inr(
                                      Math.max(
                                        0,
                                        (currentPlan.categoryBannerMultiPrice ?? 0) -
                                          (currentPlan.categoryBannerSinglePrice ?? 0),
                                      ),
                                    )})`
                                  : `Multiple Categories (+${inr(currentPlan.categoryBannerMultiPrice ?? 0)})`}
                              </button>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="flex flex-col justify-between rounded-2xl border border-border bg-background/60 p-4">
                      <div>
                        <p className="font-bold uppercase tracking-wider text-muted-foreground">
                          Add-on Checkout
                        </p>
                        <p className="mt-1 text-[11px] text-muted-foreground">
                          {planStatus.hasHomeBanner && planStatus.categoryBannerMode === "multiple"
                            ? "All banner placements are unlocked on your active plan. Upload your banners below!"
                            : "Select any additional banner placement on the left to unlock it immediately on your dashboard."}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={!hasSelection || buyingBannerAddon}
                        onClick={() =>
                          void startVendorRazorpayCheckout({
                            amountRupees: addonTotal,
                            receiptPrefix: "BANNER",
                            setBusy: setBuyingBannerAddon,
                            onVerified: async (paymentRef) => {
                              setBuyingBannerAddon(true);
                              const res = await purchaseVendorBannerAddonFn({
                                data: {
                                  vendorId,
                                  includeHomeBanner: homeAvailable && bannerAddonSel.includeHomeBanner,
                                  categoryBannerMode: catAvailable
                                    ? bannerAddonSel.categoryBannerMode
                                    : "none",
                                  paymentRef,
                                },
                              });
                              setBuyingBannerAddon(false);
                              if (res.success && res.status) {
                                setPlanStatus(res.status);
                                setBannerAddonSel({
                                  includeHomeBanner: false,
                                  categoryBannerMode: "none",
                                });
                                if (res.status.hasHomeBanner) {
                                  setVendorBannerForm((prev) => ({
                                    ...prev,
                                    categoryId: "homepage",
                                  }));
                                } else if (res.status.categoryBannerMode !== "none") {
                                  setVendorBannerForm((prev) => ({
                                    ...prev,
                                    categoryId: "__category_wise__",
                                  }));
                                }
                                toast.success(
                                  "Banner add-on unlocked! You can upload your banners below.",
                                );
                              } else {
                                toast.error(res.message || "Could not unlock banner add-on");
                              }
                            },
                          })
                        }
                        className="mt-4 w-full rounded-full bg-gold-gradient py-2.5 text-xs font-bold text-navy shadow-gold disabled:cursor-not-allowed disabled:opacity-45"
                      >
                        {buyingBannerAddon
                          ? "Processing..."
                          : hasSelection
                            ? `Pay ${inr(addonTotal)} & Unlock Banner Add-on`
                            : "Select an Add-on"}
                      </button>
                    </div>
                  </div>
                </Panel>
              );
            })()}

          {/* Available Plans */}
          <Panel title="Available Seller Plans (Upgrade or Renew)">
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
              {availablePlans.map((pl) => {
                const isCurrent = planStatus?.planId === pl.id && !planStatus.isExpired;
                const activePlanRecord = availablePlans.find((p) => p.id === planStatus?.planId);
                const isLowerWhileActive =
                  Boolean(planStatus && !planStatus.isExpired && !isCurrent) &&
                  pl.price <= (activePlanRecord?.price ?? 0);
                const isLockedCard = isCurrent || isLowerWhileActive;
                const sel = planBannerSelections[pl.id] ?? {
                  includeHomeBanner: false,
                  categoryBannerMode: "none" as CategoryBannerMode,
                };
                const pricing = calculatePlanTotalWithBanners(
                  pl.price,
                  {
                    allowHomeBanner: pl.allowHomeBanner,
                    homeBannerPrice: pl.homeBannerPrice,
                    allowCategoryBanner: pl.allowCategoryBanner,
                    categoryBannerSinglePrice: pl.categoryBannerSinglePrice,
                    categoryBannerMultiPrice: pl.categoryBannerMultiPrice,
                  },
                  sel,
                );
                const updateSel = (
                  patch: Partial<{
                    includeHomeBanner: boolean;
                    categoryBannerMode: CategoryBannerMode;
                  }>,
                ) => {
                  setPlanBannerSelections((prev) => ({
                    ...prev,
                    [pl.id]: { ...sel, ...patch },
                  }));
                };
                return (
                  <div
                    key={pl.id}
                    className={cn(
                      "flex flex-col justify-between rounded-2xl border p-5 text-xs transition",
                      isCurrent
                        ? "border-gold/60 bg-[#faf6ef]/70 opacity-65 saturate-75 select-none"
                        : isLowerWhileActive
                          ? "border-border bg-card opacity-55 select-none"
                          : "border-border bg-card",
                    )}
                  >
                    <div>
                      <div className="flex items-center justify-between gap-2">
                        <h4 className="font-display text-xl text-foreground">{pl.name}</h4>
                        {isCurrent && (
                          <span className="rounded-full bg-emerald-500/15 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700">
                            Active
                          </span>
                        )}
                      </div>
                      <p className="mt-1 font-display text-2xl text-navy">
                        {inr(pl.price)}{" "}
                        <span className="font-sans text-xs font-normal text-muted-foreground">
                          / {pl.durationDays} days
                        </span>
                      </p>
                      {pl.description && (
                        <p className="mt-2 text-muted-foreground">{pl.description}</p>
                      )}
                      <ul className="mt-3 space-y-1.5 border-t border-border pt-3 text-[11px]">
                        <li>• {pl.baseProductLimit} products included</li>
                        <li>
                          •{" "}
                          {pl.isFixedLimit
                            ? "Fixed limit (out-of-stock counts)"
                            : "Out-of-stock products can be replaced"}
                        </li>
                        <li>
                          •{" "}
                          {pl.allowExtraProducts
                            ? "Extra product add-ons enabled"
                            : "No extra product add-ons"}
                        </li>
                      </ul>

                      {(pl.allowHomeBanner || pl.allowCategoryBanner) && (
                        <div className="mt-3 space-y-2 border-t border-border pt-3 text-[11px]">
                          <p className="font-semibold uppercase tracking-wider text-muted-foreground">
                            Banner Placement Add-ons
                          </p>
                          {pl.allowHomeBanner && (
                            <label className="flex cursor-pointer items-center justify-between gap-2 rounded-xl border border-border bg-background/70 px-2.5 py-2">
                              <span className="flex items-center gap-2 font-medium text-foreground">
                                <input
                                  type="checkbox"
                                  checked={sel.includeHomeBanner}
                                  onChange={(e) =>
                                    updateSel({ includeHomeBanner: e.target.checked })
                                  }
                                  className="h-3.5 w-3.5 accent-gold"
                                />
                                Show Banner on Homepage
                              </span>
                              <span className="font-mono font-bold text-navy">
                                +{inr(pl.homeBannerPrice ?? 0)}
                              </span>
                            </label>
                          )}

                          {pl.allowCategoryBanner && (
                            <div className="space-y-1.5 rounded-xl border border-border bg-background/70 px-2.5 py-2">
                              <label className="flex cursor-pointer items-center gap-2 font-medium text-foreground">
                                <input
                                  type="checkbox"
                                  checked={sel.categoryBannerMode !== "none"}
                                  onChange={(e) =>
                                    updateSel({
                                      categoryBannerMode: e.target.checked ? "single" : "none",
                                    })
                                  }
                                  className="h-3.5 w-3.5 accent-gold"
                                />
                                Show Banner on Category Pages
                              </label>
                              {sel.categoryBannerMode !== "none" && (
                                <div className="grid grid-cols-2 gap-1.5 pl-5 pt-0.5">
                                  <button
                                    type="button"
                                    onClick={() => updateSel({ categoryBannerMode: "single" })}
                                    className={cn(
                                      "rounded-lg border px-2 py-1 text-left text-[10px]",
                                      sel.categoryBannerMode === "single"
                                        ? "border-navy bg-navy/[0.06] font-bold text-navy"
                                        : "border-border bg-card",
                                    )}
                                  >
                                    Single (+{inr(pl.categoryBannerSinglePrice ?? 0)})
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => updateSel({ categoryBannerMode: "multiple" })}
                                    className={cn(
                                      "rounded-lg border px-2 py-1 text-left text-[10px]",
                                      sel.categoryBannerMode === "multiple"
                                        ? "border-navy bg-navy/[0.06] font-bold text-navy"
                                        : "border-border bg-card",
                                    )}
                                  >
                                    Multiple (+{inr(pl.categoryBannerMultiPrice ?? 0)})
                                  </button>
                                </div>
                              )}
                            </div>
                          )}
                        </div>
                      )}
                    </div>
                    {(() => {
                      const renewalPreview = calculateRenewalPreview(
                        planStatus?.expiresAt,
                        pl.durationDays,
                      );
                      return (
                        <div
                          className={cn(
                            "mt-4 rounded-xl border px-3 py-2 text-[11px]",
                            renewalPreview.isCurrentlyExpired && renewalPreview.lateDays > 0
                              ? "border-amber-500/40 bg-amber-500/10 text-amber-900"
                              : "border-border bg-background/70 text-muted-foreground",
                          )}
                        >
                          {renewalPreview.isCurrentlyExpired && renewalPreview.lateDays > 0 ? (
                            <>
                              <b className="text-amber-900">
                                {renewalPreview.lateDays} day(s) late:
                              </b>{" "}
                              Fixed {pl.durationDays}-day cycle → you will get{" "}
                              <b>{renewalPreview.daysGained} days</b> of validity.
                            </>
                          ) : planStatus && !planStatus.isExpired ? (
                            <>
                              Extends validity by <b>+{renewalPreview.daysGained} days</b>{" "}
                              (new total: <b>{renewalPreview.newTotalDaysLeft} days left</b>).
                            </>
                          ) : (
                            <>
                              You will get <b>{renewalPreview.daysGained} days</b> of validity.
                            </>
                          )}
                        </div>
                      );
                    })()}
                    <button
                      type="button"
                      disabled={subscribingPlanId === pl.id || isLockedCard}
                      onClick={() =>
                        void startVendorRazorpayCheckout({
                          amountRupees: pricing.totalPayable,
                          receiptPrefix: "PLAN",
                          setBusy: (busy) => setSubscribingPlanId(busy ? pl.id : null),
                          onVerified: async (paymentRef) => {
                            setSubscribingPlanId(pl.id);
                            const res = await subscribeVendorPlanFn({
                              data: {
                                vendorId,
                                planId: pl.id,
                                paymentRef,
                                includeHomeBanner: Boolean(pl.allowHomeBanner && sel.includeHomeBanner),
                                categoryBannerMode: pl.allowCategoryBanner ? sel.categoryBannerMode : "none",
                              },
                            });
                            setSubscribingPlanId(null);
                            if (res.success && res.status) {
                              setPlanStatus(res.status);
                              if (res.status.hasHomeBanner) {
                                setVendorBannerForm((prev) => ({
                                  ...prev,
                                  categoryId: "homepage",
                                }));
                              } else if (res.status.categoryBannerMode !== "none") {
                                setVendorBannerForm((prev) =>
                                  prev.categoryId === "homepage"
                                    ? { ...prev, categoryId: "__category_wise__" }
                                    : prev,
                                );
                              }
                              toast.success(
                                `${pl.name} activated! Valid for ${res.status.daysLeft} days (Expires ${res.status.expiresAt}).`,
                              );
                            } else {
                              toast.error(res.message || "Could not activate plan");
                            }
                          },
                        })
                      }
                      className={cn(
                        "mt-5 w-full rounded-full py-2.5 text-xs font-bold transition disabled:cursor-not-allowed disabled:opacity-50",
                        isCurrent
                          ? "border border-emerald-600/40 bg-emerald-500/10 text-emerald-800"
                          : isLowerWhileActive
                            ? "border border-border bg-muted text-muted-foreground"
                            : "bg-gold-gradient text-navy shadow-gold",
                      )}
                    >
                      {subscribingPlanId === pl.id
                        ? "Processing..."
                        : isCurrent
                          ? `Purchased & Active (${planStatus?.daysLeft ?? 0} days left)`
                          : isLowerWhileActive
                            ? "Included in Your Higher Plan"
                            : planStatus?.isExpired
                              ? `Pay & Renew ${pl.name} (${inr(pricing.totalPayable)})`
                              : `Pay & Upgrade to ${pl.name} (${inr(pricing.totalPayable)})`}
                    </button>
                  </div>
                );
              })}
            </div>
          </Panel>

          {/* Vendor Banner Management (based on purchased plan add-ons) */}
          <Panel title={`My Purchased Banners (${vendorBanners.length})`}>
            {!planStatus ||
            planStatus.isExpired ||
            (!planStatus.hasHomeBanner && planStatus.categoryBannerMode === "none") ? (
              <div className="rounded-2xl border border-dashed border-border bg-background/60 p-5 text-xs text-muted-foreground">
                <p className="font-semibold text-foreground">
                  No active banner placement add-on on your current plan.
                </p>
                <p className="mt-1">
                  To showcase your store banner on the Homepage or Category Pages, select the{" "}
                  <b>Show Banner on Homepage</b> or <b>Show Banner on Category Pages</b> checkbox when upgrading or renewing a plan above.
                </p>
              </div>
            ) : (
              <div className="grid gap-6 lg:grid-cols-[1fr_1.15fr] text-xs">
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    if (!vendorBannerForm.image.trim()) {
                      toast.error("Please upload a banner image or paste an image URL.");
                      return;
                    }
                    const isHomeTarget = vendorBannerForm.categoryId === "homepage";
                    if (isHomeTarget && !planStatus.hasHomeBanner) {
                      toast.error("Your plan does not include Homepage Banner placement.");
                      return;
                    }
                    if (!isHomeTarget && planStatus.categoryBannerMode === "none") {
                      toast.error("Your plan does not include Category Page Banner placement.");
                      return;
                    }
                    const existingCategoryCount = vendorBanners.filter(
                      (b) => b.categoryId !== "homepage",
                    ).length;
                    if (
                      !isHomeTarget &&
                      planStatus.categoryBannerMode === "single" &&
                      existingCategoryCount >= 1
                    ) {
                      toast.error(
                        "Single Category add-on allows 1 category banner. Delete the existing one first or upgrade to Multiple Categories.",
                      );
                      return;
                    }

                    setSavingVendorBanner(true);
                    const resolvedTargetCategoryId = isHomeTarget ? "homepage" : singleCatTarget;
                    const res = await saveCategoryBannerFn({
                      data: {
                        categoryId: resolvedTargetCategoryId,
                        vendorId,
                        title: vendorBannerForm.title.trim(),
                        subtitle: vendorBannerForm.subtitle.trim(),
                        image: vendorBannerForm.image.trim(),
                        ctaText: vendorBannerForm.ctaText.trim() || "Explore Now",
                        redirectUrl: vendorBannerForm.redirectUrl.trim() || "/shop",
                        displayOrder: Math.max(0, Number(vendorBannerForm.displayOrder) || 0),
                        isActive: vendorBannerForm.isActive,
                      },
                    });
                    setSavingVendorBanner(false);
                    if (res.success && res.banner) {
                      setVendorBanners((prev) => [res.banner!, ...prev]);
                      setVendorBannerForm((prev) => ({
                        ...prev,
                        title: "",
                        subtitle: "",
                        image: "",
                      }));
                      toast.success("Banner published!");
                    } else {
                      toast.error(res.error || "Could not save banner");
                    }
                  }}
                  className="space-y-3 rounded-2xl border border-border bg-card p-4"
                >
                  <div className="flex flex-wrap items-center gap-2 rounded-xl border border-gold/40 bg-[#faf6ef] px-3 py-2 text-[11px] font-semibold text-navy">
                    <span>Entitled Placements:</span>
                    {planStatus.hasHomeBanner && (
                      <span className="rounded-full bg-emerald-500/15 px-2 py-0.5 text-emerald-700">
                        Homepage Banner
                      </span>
                    )}
                    {planStatus.categoryBannerMode !== "none" && (
                      <span className="rounded-full bg-navy/10 px-2 py-0.5 text-navy">
                        Category Pages (
                        {planStatus.categoryBannerMode === "multiple" ? "Multiple" : "Single (max 1)"})
                      </span>
                    )}
                  </div>

                  <label className="block">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Banner Placement Target *
                    </span>
                    <select
                      value={
                        vendorBannerForm.categoryId === "homepage" && planStatus.hasHomeBanner
                          ? "homepage"
                          : "__category_wise__"
                      }
                      onChange={(e) =>
                        setVendorBannerForm({ ...vendorBannerForm, categoryId: e.target.value })
                      }
                      className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                    >
                      {planStatus.hasHomeBanner && (
                        <option value="homepage">Home Banner</option>
                      )}
                      {planStatus.categoryBannerMode !== "none" && (
                        <option value="__category_wise__">Category-wise Banner</option>
                      )}
                    </select>
                  </label>

                  {planStatus.categoryBannerMode === "single" &&
                    vendorBannerForm.categoryId !== "homepage" && (
                      <label className="block">
                        <span className="mb-1 block font-semibold text-muted-foreground">
                          Select Category *
                        </span>
                        <select
                          value={singleCatTarget}
                          onChange={(e) => setSingleCatTarget(e.target.value)}
                          className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                        >
                          {(catalogCategories.length ? catalogCategories : baseCategories).map(
                            (c) => (
                              <option key={c.id} value={c.id}>
                                {c.name}
                              </option>
                            ),
                          )}
                        </select>
                      </label>
                    )}

                  {planStatus.categoryBannerMode === "multiple" &&
                  vendorBannerForm.categoryId !== "homepage" ? (
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="font-semibold text-muted-foreground">
                          Select Categories (Category-wise Upload) *
                        </span>
                        <div className="flex items-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              const allCats = (
                                catalogCategories.length ? catalogCategories : baseCategories
                              ).map((c) => c.id);
                              setMultiCatSelection(allCats);
                            }}
                            className="text-[11px] font-semibold text-navy underline"
                          >
                            Select All
                          </button>
                          <button
                            type="button"
                            onClick={() => setMultiCatSelection([])}
                            className="text-[11px] font-semibold text-muted-foreground underline"
                          >
                            Clear
                          </button>
                        </div>
                      </div>

                      <div className="flex flex-wrap gap-2">
                        {(catalogCategories.length ? catalogCategories : baseCategories).map((c) => {
                          const checked = multiCatSelection.includes(c.id);
                          return (
                            <label
                              key={c.id}
                              className={cn(
                                "inline-flex cursor-pointer items-center gap-1.5 rounded-full border px-3 py-1.5 text-[11px] font-semibold transition",
                                checked
                                  ? "border-navy bg-navy text-pearl"
                                  : "border-border bg-background text-foreground hover:border-gold",
                              )}
                            >
                              <input
                                type="checkbox"
                                checked={checked}
                                onChange={(e) => {
                                  if (e.target.checked) {
                                    setMultiCatSelection((prev) => [...prev, c.id]);
                                  } else {
                                    setMultiCatSelection((prev) => prev.filter((id) => id !== c.id));
                                  }
                                }}
                                className="hidden"
                              />
                              {c.name}
                            </label>
                          );
                        })}
                      </div>

                      {multiCatSelection.length > 0 && (
                        <div className="space-y-2.5 rounded-xl border border-border bg-background/60 p-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <span className="text-[11px] font-bold text-navy">
                              Upload Banner per Selected Category ({multiCatSelection.length})
                            </span>
                            {multiCatSelection.length > 1 &&
                              multiCatDrafts[multiCatSelection[0]!]?.image && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    const firstImg =
                                      multiCatDrafts[multiCatSelection[0]!]?.image || "";
                                    if (!firstImg) return;
                                    setMultiCatDrafts((prev) => {
                                      const next = { ...prev };
                                      for (const cid of multiCatSelection) {
                                        const cur = next[cid] ?? {
                                          image: "",
                                          title: "",
                                          subtitle: "",
                                          ctaText: "Explore Now",
                                          redirectUrl: `/shop?cat=${cid}`,
                                        };
                                        next[cid] = { ...cur, image: firstImg };
                                      }
                                      return next;
                                    });
                                    toast.success("Copied first banner image to all selected categories");
                                  }}
                                  className="text-[11px] font-semibold text-gold-deep underline"
                                >
                                  Use 1st Image for All
                                </button>
                              )}
                          </div>

                          {multiCatSelection.map((cid) => {
                            const catName =
                              (catalogCategories.length ? catalogCategories : baseCategories).find(
                                (c) => c.id === cid,
                              )?.name ?? cid;
                            const draft = multiCatDrafts[cid] ?? {
                              image: "",
                              title: "",
                              subtitle: "",
                              ctaText: "Explore Now",
                              redirectUrl: `/shop?cat=${cid}`,
                            };
                            const updateDraft = (patch: Partial<typeof draft>) =>
                              setMultiCatDrafts((prev) => ({
                                ...prev,
                                [cid]: { ...draft, ...patch },
                              }));
                            return (
                              <div
                                key={cid}
                                className="space-y-2 rounded-xl border border-border bg-card p-3"
                              >
                                <div className="flex items-center justify-between gap-2">
                                  <span className="font-semibold text-navy">{catName}</span>
                                  {draft.image && (
                                    <img
                                      src={resolveImg(draft.image)}
                                      alt={catName}
                                      className="h-8 w-16 rounded border border-border object-cover"
                                    />
                                  )}
                                </div>
                                <div className="flex gap-2">
                                  <input
                                    value={draft.image}
                                    onChange={(e) => updateDraft({ image: e.target.value })}
                                    placeholder={`Banner image URL for ${catName} (1000×280 px)...`}
                                    className="flex-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-gold"
                                  />
                                  <label className="inline-flex cursor-pointer items-center gap-1 rounded-xl border border-border bg-background px-3 py-1.5 text-xs font-semibold hover:border-gold">
                                    <Upload className="h-3.5 w-3.5" />
                                    Upload
                                    <input
                                      type="file"
                                      accept="image/*"
                                      className="hidden"
                                      onChange={async (e) => {
                                        const f = e.target.files?.[0];
                                        if (!f) return;
                                        try {
                                          const dataUrl = await readUploadedImage(f, 1380);
                                          updateDraft({ image: dataUrl });
                                          toast.success(`${catName} banner ready`);
                                        } catch {
                                          toast.error("Could not process image");
                                        }
                                      }}
                                    />
                                  </label>
                                </div>
                                <div className="grid gap-2 sm:grid-cols-2">
                                  <input
                                    value={draft.title}
                                    onChange={(e) => updateDraft({ title: e.target.value })}
                                    placeholder="Headline title (optional)"
                                    className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-gold"
                                  />
                                  <input
                                    value={draft.subtitle}
                                    onChange={(e) => updateDraft({ subtitle: e.target.value })}
                                    placeholder="Subtitle (optional)"
                                    className="rounded-xl border border-border bg-background px-3 py-1.5 text-xs outline-none focus:border-gold"
                                  />
                                </div>
                              </div>
                            );
                          })}

                          <button
                            type="button"
                            disabled={savingVendorBanner}
                            onClick={async () => {
                              const missing = multiCatSelection.filter(
                                (cid) => !multiCatDrafts[cid]?.image?.trim(),
                              );
                              if (missing.length > 0) {
                                toast.error("Please upload or paste a banner image for each selected category.");
                                return;
                              }
                              setSavingVendorBanner(true);
                              const savedList: CategoryBannerRecord[] = [];
                              for (const cid of multiCatSelection) {
                                const d = multiCatDrafts[cid]!;
                                const res = await saveCategoryBannerFn({
                                  data: {
                                    categoryId: cid,
                                    vendorId,
                                    title: d.title.trim(),
                                    subtitle: d.subtitle.trim(),
                                    image: d.image.trim(),
                                    ctaText: d.ctaText.trim() || "Explore Now",
                                    redirectUrl: d.redirectUrl.trim() || `/shop?cat=${cid}`,
                                    displayOrder: 0,
                                    isActive: true,
                                  },
                                });
                                if (res.success && res.banner) {
                                  savedList.push(res.banner);
                                }
                              }
                              setSavingVendorBanner(false);
                              if (savedList.length > 0) {
                                setVendorBanners((prev) => [...savedList, ...prev]);
                                setMultiCatSelection([]);
                                setMultiCatDrafts({});
                                toast.success(`Published ${savedList.length} category banner(s)!`);
                              } else {
                                toast.error("Could not publish category banners");
                              }
                            }}
                            className="rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                          >
                            {savingVendorBanner
                              ? "Publishing..."
                              : `Publish ${multiCatSelection.length} Category Banner(s)`}
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <>
                      <label className="block">
                        <span className="mb-1 block font-semibold text-muted-foreground">
                          {vendorBannerForm.categoryId === "homepage"
                            ? "Banner Image URL or Upload * (Recommended 1200 × 450 px — Homepage Promo Banner)"
                            : "Banner Image URL or Upload * (Recommended 1000 × 280 px — Category Mini Banner)"}
                        </span>
                        <div className="flex gap-2">
                          <input
                            value={vendorBannerForm.image}
                            onChange={(e) =>
                              setVendorBannerForm({ ...vendorBannerForm, image: e.target.value })
                            }
                            placeholder="Paste image URL or upload file..."
                            className="flex-1 rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                          />
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-xl border border-border bg-background px-3 py-2 text-xs font-semibold hover:border-gold">
                            <Upload className="h-3.5 w-3.5" />
                            Upload
                            <input
                              type="file"
                              accept="image/*"
                              className="hidden"
                              onChange={async (e) => {
                                const f = e.target.files?.[0];
                                if (!f) return;
                                try {
                                  const dataUrl = await readUploadedImage(f, 1380);
                                  setVendorBannerForm((prev) => ({ ...prev, image: dataUrl }));
                                  toast.success("Banner image ready");
                                } catch {
                                  toast.error("Could not process image");
                                }
                              }}
                            />
                          </label>
                        </div>
                      </label>

                      <div className="grid gap-3 sm:grid-cols-2">
                        <label className="block">
                          <span className="mb-1 block font-semibold text-muted-foreground">
                            Headline Title
                          </span>
                          <input
                            value={vendorBannerForm.title}
                            onChange={(e) =>
                              setVendorBannerForm({ ...vendorBannerForm, title: e.target.value })
                            }
                            placeholder="e.g. Festive Store Offer"
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-muted-foreground">
                            Subtitle
                          </span>
                          <input
                            value={vendorBannerForm.subtitle}
                            onChange={(e) =>
                              setVendorBannerForm({ ...vendorBannerForm, subtitle: e.target.value })
                            }
                            placeholder="e.g. Flat 30% Off"
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-muted-foreground">
                            Button Text
                          </span>
                          <input
                            value={vendorBannerForm.ctaText}
                            onChange={(e) =>
                              setVendorBannerForm({ ...vendorBannerForm, ctaText: e.target.value })
                            }
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                          />
                        </label>
                        <label className="block">
                          <span className="mb-1 block font-semibold text-muted-foreground">
                            Redirect URL
                          </span>
                          <input
                            value={vendorBannerForm.redirectUrl}
                            onChange={(e) =>
                              setVendorBannerForm({ ...vendorBannerForm, redirectUrl: e.target.value })
                            }
                            className="w-full rounded-xl border border-border bg-background px-3 py-2 text-xs outline-none focus:border-gold"
                          />
                        </label>
                      </div>

                      <button
                        type="submit"
                        disabled={savingVendorBanner}
                        className="rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                      >
                        {savingVendorBanner ? "Publishing..." : "Publish Banner"}
                      </button>
                    </>
                  )}
                </form>

                <div className="space-y-3">
                  {vendorBanners.length === 0 ? (
                    <div className="flex h-full min-h-[180px] items-center justify-center rounded-2xl border border-dashed border-border p-6 text-center text-muted-foreground">
                      No banners uploaded yet. Upload your first banner on the left.
                    </div>
                  ) : (
                    vendorBanners.map((b) => (
                      <div
                        key={b.id}
                        className="flex items-center justify-between gap-3 rounded-2xl border border-border bg-card p-3"
                      >
                        <div className="flex items-center gap-3 min-w-0">
                          <img
                            src={resolveImg(b.image)}
                            alt={b.title || "Banner"}
                            className="h-14 w-28 shrink-0 rounded-xl object-cover border border-border"
                          />
                          <div className="min-w-0">
                            <span className="inline-block rounded-full bg-navy/10 px-2 py-0.5 text-[10px] font-bold uppercase text-navy">
                              {b.categoryId === "homepage" ? "Homepage" : `Category: ${b.categoryId}`}
                            </span>
                            <p className="mt-1 truncate font-semibold text-foreground">
                              {b.title || "Promotional Banner"}
                            </p>
                            {b.subtitle && (
                              <p className="truncate text-[11px] text-muted-foreground">
                                {b.subtitle}
                              </p>
                            )}
                          </div>
                        </div>
                        <button
                          type="button"
                          onClick={async () => {
                            const ok = await deleteCategoryBannerFn({ data: b.id });
                            if (ok) {
                              setVendorBanners((prev) => prev.filter((x) => x.id !== b.id));
                              toast.success("Banner removed");
                            }
                          }}
                          className="rounded-lg border border-border p-2 text-sale hover:bg-sale/10"
                          aria-label="Delete banner"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    ))
                  )}
                </div>
              </div>
            )}
          </Panel>
        </div>
      )}

      {tab === "store" && (
        <div className="grid gap-6 lg:grid-cols-2">
          <div className="space-y-6">
            <Panel title="Store Profile Settings">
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

            <Panel title="Password &amp; Security">
              {!forgotOpen ? (
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div className="text-xs text-muted-foreground">
                    <p className="font-semibold text-foreground">Reset Seller Account Password</p>
                    <p className="mt-0.5">
                      Verify your registered email ({bankDetails?.email || user?.email || "on file"}) with a 6-digit OTP to set a new password.
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={otpSending}
                    onClick={async () => {
                      setOtpError(null);
                      setOtpSending(true);
                      const hintEmail = bankDetails?.email || user?.email;
                      const res = await sendVendorPasswordOtpFn({
                        data: {
                          vendorId,
                          ...(hintEmail ? { emailHint: hintEmail } : {}),
                        },
                      });
                      setOtpSending(false);
                      if (res.success) {
                        setOtpSentEmail(res.email || bankDetails?.email || user?.email || "registered email");
                        setForgotOpen(true);
                        setOtpCode("");
                        setNewPassword("");
                        setConfirmPassword("");
                        toast.success(
                          res.emailSent
                            ? `OTP sent to ${res.email}`
                            : `OTP generated for ${res.email}`,
                          res.emailNote ? { description: res.emailNote } : undefined,
                        );
                      } else {
                        toast.error(res.message || "Could not send OTP");
                      }
                    }}
                    className="inline-flex items-center gap-2 rounded-full border border-border bg-background px-5 py-2.5 text-xs font-bold text-foreground transition hover:border-gold hover:bg-gold/10 disabled:opacity-50"
                  >
                    <Lock className="h-3.5 w-3.5 text-gold-deep" />
                    {otpSending ? "Sending OTP..." : "Forgot Password"}
                  </button>
                </div>
              ) : (
                <form
                  onSubmit={async (e) => {
                    e.preventDefault();
                    setOtpError(null);
                    if (!otpCode.trim() || otpCode.trim().length < 4) {
                      setOtpError("Enter the 6-digit OTP sent to your registered email.");
                      return;
                    }
                    if (newPassword.length < 6) {
                      setOtpError("New password must be at least 6 characters.");
                      return;
                    }
                    if (newPassword !== confirmPassword) {
                      setOtpError("New password and Confirm password do not match.");
                      return;
                    }
                    setResettingPass(true);
                    const res = await resetVendorPasswordWithOtpFn({
                      data: {
                        vendorId,
                        otp: otpCode.trim(),
                        newPassword,
                      },
                    });
                    setResettingPass(false);
                    if (res.success) {
                      toast.success(res.message);
                      setForgotOpen(false);
                      setOtpCode("");
                      setNewPassword("");
                      setConfirmPassword("");
                    } else {
                      setOtpError(res.message || "Invalid OTP");
                      toast.error(res.message || "Invalid OTP");
                    }
                  }}
                  className="space-y-4"
                >
                  <div className="rounded-2xl border border-gold/40 bg-[#faf6ef] p-3 text-xs">
                    OTP sent to <b className="text-navy">{otpSentEmail}</b>. Check your inbox and enter it below.
                  </div>

                  {otpError && (
                    <div className="rounded-xl border border-sale/40 bg-sale/10 px-3.5 py-2.5 text-xs font-semibold text-sale">
                      {otpError}
                    </div>
                  )}

                  <label className="block text-xs">
                    <span className="mb-1.5 block font-semibold text-muted-foreground">
                      Email OTP *
                    </span>
                    <input
                      value={otpCode}
                      onChange={(e) => setOtpCode(e.target.value)}
                      placeholder="Enter 6-digit OTP"
                      className="w-full rounded-xl border border-border bg-background px-4 py-2.5 font-mono text-sm tracking-widest outline-none focus:border-gold"
                    />
                  </label>

                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="block text-xs">
                      <span className="mb-1.5 block font-semibold text-muted-foreground">
                        New Password *
                      </span>
                      <input
                        type="password"
                        value={newPassword}
                        onChange={(e) => setNewPassword(e.target.value)}
                        placeholder="Min 6 characters"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-gold"
                      />
                    </label>
                    <label className="block text-xs">
                      <span className="mb-1.5 block font-semibold text-muted-foreground">
                        Confirm New Password *
                      </span>
                      <input
                        type="password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Re-enter new password"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none focus:border-gold"
                      />
                    </label>
                  </div>

                  <div className="flex flex-wrap items-center gap-2.5 pt-1">
                    <button
                      type="submit"
                      disabled={resettingPass}
                      className="rounded-full bg-gold-gradient px-5 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                    >
                      {resettingPass ? "Verifying..." : "Verify OTP & Update Password"}
                    </button>
                    <button
                      type="button"
                      disabled={otpSending}
                      onClick={async () => {
                        setOtpError(null);
                        setOtpSending(true);
                        const hintEmail = bankDetails?.email || user?.email;
                        const res = await sendVendorPasswordOtpFn({
                          data: {
                            vendorId,
                            ...(hintEmail ? { emailHint: hintEmail } : {}),
                          },
                        });
                        setOtpSending(false);
                        if (res.success) {
                          toast.success(`New OTP sent to ${res.email}`);
                        } else {
                          toast.error(res.message || "Could not resend OTP");
                        }
                      }}
                      className="rounded-full border border-border px-4 py-2.5 text-xs font-semibold hover:border-gold disabled:opacity-50"
                    >
                      {otpSending ? "Sending..." : "Resend OTP"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setForgotOpen(false);
                        setOtpError(null);
                      }}
                      className="rounded-full px-3 py-2.5 text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                </form>
              )}
            </Panel>
          </div>

          <Panel
            title="Registered Seller, KYC &amp; Bank Details"
            action={
              !editingRegDetails ? (
                <button
                  type="button"
                  onClick={openEditRegDetails}
                  className="inline-flex items-center gap-1.5 rounded-full border border-border bg-background px-4 py-1.5 text-xs font-semibold transition hover:border-gold hover:bg-gold/10"
                >
                  <Pencil className="h-3 w-3 text-gold-deep" />
                  Edit Details
                </button>
              ) : null
            }
          >
            {editingRegDetails ? (
              <form
                onSubmit={async (e) => {
                  e.preventDefault();
                  if (!regForm.storeName.trim()) {
                    toast.error("Store Name is required");
                    return;
                  }
                  setSavingRegDetails(true);
                  const res = await updateVendorRegistrationDetailsFn({
                    data: {
                      vendorId,
                      storeName: regForm.storeName.trim(),
                      ...(regForm.ownerName?.trim() ? { ownerName: regForm.ownerName.trim() } : {}),
                      ...(regForm.email?.trim() ? { email: regForm.email.trim() } : {}),
                      ...(regForm.phone?.trim() ? { phone: regForm.phone.trim() } : {}),
                      ...(regForm.city?.trim() ? { city: regForm.city.trim() } : {}),
                      ...(regForm.address?.trim() ? { address: regForm.address.trim() } : {}),
                      ...(regForm.state?.trim() ? { state: regForm.state.trim() } : {}),
                      ...(regForm.pincode?.trim() ? { pincode: regForm.pincode.trim() } : {}),
                      ...(regForm.website?.trim() ? { website: regForm.website.trim() } : {}),
                      ...(regForm.businessType?.trim() ? { businessType: regForm.businessType.trim() } : {}),
                      ...(regForm.gstin?.trim() ? { gstin: regForm.gstin.trim() } : {}),
                      ...(regForm.pan?.trim() ? { pan: regForm.pan.trim() } : {}),
                      ...(regForm.accountHolder?.trim() ? { accountHolder: regForm.accountHolder.trim() } : {}),
                      ...(regForm.bankName?.trim() ? { bankName: regForm.bankName.trim() } : {}),
                      ...(regForm.accountNumber?.trim() ? { accountNumber: regForm.accountNumber.trim() } : {}),
                      ...(regForm.ifsc?.trim() ? { ifsc: regForm.ifsc.trim() } : {}),
                    },
                  });
                  setSavingRegDetails(false);
                  if (res.success && res.bankDetails) {
                    setBankDetails(res.bankDetails);
                    setStoreProfile((prev) => ({
                      ...prev,
                      name: res.bankDetails!.storeName || prev.name,
                      city: res.bankDetails!.city || prev.city,
                    }));
                    setEditingRegDetails(false);
                    toast.success("Seller, KYC & bank details saved and synced with Admin!");
                  } else {
                    toast.error(res.message || "Could not save details");
                  }
                }}
                className="space-y-5 text-xs"
              >
                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Business &amp; Contact
                  </p>
                  <div className="grid gap-3 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-2">
                    <In
                      label="Store Name *"
                      v={regForm.storeName}
                      on={(v) => setRegForm((f) => ({ ...f, storeName: v }))}
                    />
                    <In
                      label="Owner / Authorized Person"
                      v={regForm.ownerName || ""}
                      on={(v) => setRegForm((f) => ({ ...f, ownerName: v }))}
                    />
                    <In
                      label="Business Type"
                      v={regForm.businessType || ""}
                      on={(v) => setRegForm((f) => ({ ...f, businessType: v }))}
                    />
                    <In
                      label="Registered Email"
                      v={regForm.email || ""}
                      on={(v) => setRegForm((f) => ({ ...f, email: v }))}
                    />
                    <In
                      label="Phone Number"
                      v={regForm.phone || ""}
                      on={(v) => setRegForm((f) => ({ ...f, phone: v }))}
                    />
                    <In
                      label="Website / Social"
                      v={regForm.website || ""}
                      on={(v) => setRegForm((f) => ({ ...f, website: v }))}
                    />
                  </div>
                </div>

                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    KYC, Tax &amp; Pickup Address
                  </p>
                  <div className="grid gap-3 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-2">
                    <In
                      label="GSTIN"
                      v={regForm.gstin || ""}
                      on={(v) => setRegForm((f) => ({ ...f, gstin: v }))}
                    />
                    <In
                      label="PAN"
                      v={regForm.pan || ""}
                      on={(v) => setRegForm((f) => ({ ...f, pan: v }))}
                    />
                    <div className="sm:col-span-2">
                      <In
                        label="Pickup Address"
                        v={regForm.address || ""}
                        on={(v) => setRegForm((f) => ({ ...f, address: v }))}
                      />
                    </div>
                    <In
                      label="City"
                      v={regForm.city || ""}
                      on={(v) => setRegForm((f) => ({ ...f, city: v }))}
                    />
                    <div className="grid grid-cols-2 gap-2">
                      <In
                        label="State"
                        v={regForm.state || ""}
                        on={(v) => setRegForm((f) => ({ ...f, state: v }))}
                      />
                      <In
                        label="PIN Code"
                        v={regForm.pincode || ""}
                        on={(v) => setRegForm((f) => ({ ...f, pincode: v }))}
                      />
                    </div>
                  </div>
                </div>

                <div>
                  <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                    Bank &amp; Payout Details
                  </p>
                  <div className="grid gap-3 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-2">
                    <In
                      label="Account Holder Name"
                      v={regForm.accountHolder || ""}
                      on={(v) => setRegForm((f) => ({ ...f, accountHolder: v }))}
                    />
                    <In
                      label="Bank Name"
                      v={regForm.bankName || ""}
                      on={(v) => setRegForm((f) => ({ ...f, bankName: v }))}
                    />
                    <In
                      label="Account Number"
                      v={regForm.accountNumber || ""}
                      on={(v) => setRegForm((f) => ({ ...f, accountNumber: v }))}
                    />
                    <In
                      label="IFSC Code"
                      v={regForm.ifsc || ""}
                      on={(v) => setRegForm((f) => ({ ...f, ifsc: v }))}
                    />
                  </div>
                </div>

                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="submit"
                    disabled={savingRegDetails}
                    className="rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold disabled:opacity-50"
                  >
                    {savingRegDetails ? "Saving..." : "Save & Sync to Admin"}
                  </button>
                  <button
                    type="button"
                    onClick={() => setEditingRegDetails(false)}
                    className="rounded-full border border-border px-5 py-2.5 text-xs font-semibold hover:border-gold"
                  >
                    Cancel
                  </button>
                </div>
              </form>
            ) : (
            <div className="space-y-5 text-xs">
              <div>
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Business &amp; Contact
                </p>
                <div className="grid gap-3 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Store Name</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {bankDetails?.storeName || storeProfile.name || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Owner / Authorized Person</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {bankDetails?.ownerName || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Business Type</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {bankDetails?.businessType || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Registered Email</span>
                    <p className="mt-0.5 break-all font-semibold text-foreground">
                      {bankDetails?.email || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Phone Number</span>
                    <p className="mt-0.5 font-mono font-semibold text-foreground">
                      {bankDetails?.phone || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Website / Social</span>
                    <p className="mt-0.5 break-all font-semibold text-foreground">
                      {bankDetails?.website || "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  KYC, Tax &amp; Pickup Address
                </p>
                <div className="grid gap-3 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">GSTIN</span>
                    <p className="mt-0.5 font-mono font-semibold text-foreground">
                      {bankDetails?.gstin || "Not provided"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">PAN</span>
                    <p className="mt-0.5 font-mono font-semibold text-foreground">
                      {bankDetails?.pan || "Not provided"}
                    </p>
                  </div>
                  <div className="sm:col-span-2">
                    <span className="text-muted-foreground">Pickup Address</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {bankDetails?.address || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">City</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {bankDetails?.city || storeProfile.city || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">State &amp; PIN Code</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {[bankDetails?.state, bankDetails?.pincode].filter(Boolean).join(" — ") || "—"}
                    </p>
                  </div>
                </div>
              </div>

              <div>
                <p className="mb-2.5 text-[11px] font-bold uppercase tracking-wider text-muted-foreground">
                  Bank &amp; Payout Details
                </p>
                <div className="grid gap-3 rounded-2xl border border-border bg-background/60 p-4 sm:grid-cols-2">
                  <div>
                    <span className="text-muted-foreground">Account Holder Name</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {bankDetails?.accountHolder || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Bank Name</span>
                    <p className="mt-0.5 font-semibold text-foreground">
                      {bankDetails?.bankName || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Account Number</span>
                    <p className="mt-0.5 font-mono font-semibold text-foreground">
                      {bankDetails?.accountNumber || "—"}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">IFSC Code</span>
                    <p className="mt-0.5 font-mono font-semibold text-foreground">
                      {bankDetails?.ifsc || "—"}
                    </p>
                  </div>
                </div>
              </div>
            </div>
            )}
          </Panel>
        </div>
      )}

      {editProd && (
        <div
          className="fixed inset-0 z-50 grid place-items-center bg-navy/50 p-3 backdrop-blur-sm sm:p-5"
          onClick={() => setEditProd(null)}
        >
          <div
            onClick={(e) => e.stopPropagation()}
            className="max-h-[92vh] w-full max-w-6xl overflow-y-auto rounded-3xl bg-background p-5 shadow-luxe sm:p-7"
          >
            <div className="mb-5 flex items-center justify-between border-b border-border pb-4">
              <div>
                <h3 className="font-display text-2xl">Edit Product</h3>
                <p className="text-xs text-muted-foreground">
                  Full 3-step editor — update details, photos, variants, colors, options &amp; specifications.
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
              mode="vendor"
              isEdit
              initialData={editProd.initialData}
              categories={catalogCategories}
              defaultVendorId={vendorId}
              defaultBrand={storeProfile.name || vendorId}
              submitting={savingEdit}
              onCancel={() => setEditProd(null)}
              onSubmit={async (payload) => {
                setSavingEdit(true);
                const targetId = editProd.id;
                const keepStatus = editProd.status;
                const ok = await updateAdminProductFn({
                  data: {
                    productId: targetId,
                    name: payload.name,
                    price: payload.price,
                    mrp: payload.mrp,
                    stock: payload.stock,
                    status: keepStatus,
                    category: payload.category,
                    description: payload.description,
                    image: payload.image,
                    images: payload.images,
                    specs: payload.specs,
                    variants: payload.variants,
                    ...(payload.tag ? { tag: payload.tag } : {}),
                  },
                });
                setProducts((prev) =>
                  prev.map((x) =>
                    x.id === targetId
                      ? {
                          ...x,
                          name: payload.name,
                          category: payload.category,
                          image: payload.image,
                          price: payload.price,
                          mrp: payload.mrp,
                          stock: payload.stock,
                          skuCount: Math.max(1, payload.variants.length),
                          status: keepStatus,
                        }
                      : x,
                  ),
                );
                if (ok) {
                  const fresh = await fetchProductsFn().catch(() => []);
                  if (fresh.length) useStore.getState().setCatalog(fresh);
                  await loadDashboardData();
                  toast.success("Product updated with all details!", {
                    description: payload.name,
                  });
                } else {
                  toast.info("Changes saved locally");
                }
                setSavingEdit(false);
                setEditProd(null);
                return true;
              }}
            />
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
                const displayOrder = Math.max(0, Number(catModal.displayOrder) || 0);
                if (catModal.mode === "add") {
                  const res = await createCategoryFn({
                    data: {
                      name: catModal.name.trim(),
                      image: catModal.image.trim(),
                      displayOrder,
                    },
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
                      displayOrder,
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
              <div className="flex items-center gap-3 rounded-2xl border border-border/80 bg-pearl-gradient p-3">
                <span className="grid h-14 w-14 shrink-0 place-items-center overflow-hidden rounded-full bg-card p-1.5 shadow-sm ring-1 ring-border">
                  <img
                    src={resolveCategoryImg(catModal.id, catModal.image || img.watch)}
                    alt={catModal.name || "Category preview"}
                    className="h-full w-full object-contain"
                  />
                </span>
                <div className="min-w-0 flex-1">
                  <p className="truncate text-sm font-semibold">
                    {catModal.name.trim() || "Category Preview"}
                  </p>
                  <p className="truncate font-mono text-[11px] text-muted-foreground">
                    Order #{catModal.displayOrder || "0"}
                  </p>
                </div>
              </div>
              <div className="grid grid-cols-[1fr_110px] gap-3">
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
                  <span className="mb-1 block text-muted-foreground">Order</span>
                  <input
                    type="number"
                    min={0}
                    value={catModal.displayOrder}
                    onChange={(e) => setCatModal({ ...catModal, displayOrder: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background px-3 py-2 text-sm"
                  />
                </label>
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

      {rzpSim && (
        <RazorpayTestModal
          open={Boolean(rzpSim)}
          amountRupees={rzpSim.amountRupees}
          razorpayOrderId={rzpSim.rzpOrderId}
          customerName={bankDetails?.ownerName || storeProfile.name || "Vendor"}
          customerPhone={bankDetails?.phone || ""}
          onClose={() => setRzpSim(null)}
          onFailure={(msg) => {
            setRzpSim(null);
            toast.error(msg || "Payment failed");
          }}
          onSuccess={async (payload) => {
            const cb = rzpSim.onVerified;
            setRzpSim(null);
            const ver = await verifyRazorpayPaymentFn({
              data: {
                mode: "simulator",
                razorpayOrderId: payload.razorpayOrderId,
                razorpayPaymentId: payload.razorpayPaymentId,
                razorpaySignature: payload.razorpaySignature,
              },
            });
            if (ver.verified) {
              await cb(payload.razorpayPaymentId);
            } else {
              toast.error("Payment verification failed.");
            }
          }}
        />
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
      <span className="mb-1.5 block text-xs font-medium text-muted-foreground">{label}</span>
      <input
        type={type}
        value={v}
        onChange={(e) => on(e.target.value)}
        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
      />
    </label>
  );
}
