import { CheckCircle2, ImagePlus, Plus, Sparkles, Trash2, Upload, X } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import {
  categories as baseCategories,
  inr,
  type CategoryId,
  type ProductPaymentMode,
  type ProductVariant,
} from "@/lib/data";
import { getProductAttributeConfig } from "@/lib/category-attributes";
import { img, readUploadedImage, resolveCategoryImg, resolveImg } from "@/lib/images";
import { createCategoryFn, fetchCategoriesFn } from "@/lib/api";
import { useStore } from "@/lib/store";
import { cn } from "@/lib/utils";

export type ProductWizardPayload = {
  vendorId: string;
  name: string;
  description: string;
  category: CategoryId;
  subcategory: string;
  brand: string;
  price: number;
  mrp: number;
  stock: number;
  image: string;
  images: string[];
  colors: string[];
  sizes: string[];
  variants: ProductVariant[];
  specs: Record<string, string>;
  tag?: string;
  status: "Active" | "Draft";
  paymentModes?: ProductPaymentMode[];
  whatsappNumber?: string;
  gujjuCashEarn?: number;
  gujjuCashPrice?: number;
};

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

function makeSkuCode(base: string, color: string, size: string) {
  const clean = (s: string) =>
    s
      .toUpperCase()
      .replace(/[^A-Z0-9]+/g, "")
      .slice(0, 6);
  return [clean(base) || "SKU", clean(color), clean(size)].filter(Boolean).join("-");
}

export function ProductWizardForm({
  mode,
  isEdit = false,
  initialData,
  categories,
  vendors,
  defaultVendorId,
  defaultBrand,
  submitting,
  onSubmit,
  onCancel,
}: {
  mode: "vendor" | "admin";
  isEdit?: boolean;
  initialData?: Partial<ProductWizardPayload>;
  categories: { id: string; name: string }[];
  vendors?: { id: string; name: string }[];
  defaultVendorId: string;
  defaultBrand: string;
  submitting: boolean;
  onSubmit: (payload: ProductWizardPayload) => Promise<boolean | void> | boolean | void;
  onCancel?: () => void;
}) {
  const initCategory = (initialData?.category ?? "electronics") as CategoryId;
  const initSubs = baseCategories.find((c) => c.id === initCategory)?.subs ?? [];
  const rawInitSub =
    initialData?.subcategory || initialData?.specs?.["Subcategory"] || "";
  const isCustomInitSub = Boolean(rawInitSub && !initSubs.includes(rawInitSub));

  const initVariants = initialData?.variants ?? [];
  const mainVar = initVariants[0];
  const initMainImages =
    mainVar?.images && mainVar.images.length > 0
      ? mainVar.images
      : initialData?.images && initialData.images.length > 0
        ? initialData.images
        : initialData?.image
          ? [initialData.image]
          : [];
  const initExtraVars = initVariants.slice(1);
  const initAttr = getProductAttributeConfig(initCategory, rawInitSub);
  const initMainColor = mainVar?.color ?? initialData?.colors?.[0] ?? "Black";
  const initMainSize = mainVar?.size ?? initialData?.sizes?.[0] ?? "";
  const initMainCustomOpt = Boolean(
    initMainSize && initAttr.options.length > 0 && !initAttr.options.includes(initMainSize),
  );
  const initSpecRows = Object.entries(initialData?.specs ?? {})
    .filter(([k]) => k !== "Subcategory")
    .map(([key, value]) => ({ key, value }));

  const [addStep, setAddStep] = useState<1 | 2 | 3>(1);
  const [vendorId, setVendorId] = useState(initialData?.vendorId ?? defaultVendorId);
  const [publishStatus, setPublishStatus] = useState<"Active" | "Draft">(
    initialData?.status ?? (mode === "admin" ? "Active" : "Draft"),
  );
  const [name, setName] = useState(initialData?.name ?? "");
  const [description, setDescription] = useState(initialData?.description ?? "");
  const [category, setCategory] = useState<CategoryId>(initCategory);
  const [creatingCategory, setCreatingCategory] = useState(false);
  const [newCategoryName, setNewCategoryName] = useState("");
  const [savingNewCategory, setSavingNewCategory] = useState(false);
  const [localAddedCategories, setLocalAddedCategories] = useState<{ id: string; name: string }[]>([]);
  const [subcategory, setSubcategory] = useState(
    isCustomInitSub ? "__custom__" : rawInitSub,
  );
  const [customSubcategory, setCustomSubcategory] = useState(
    isCustomInitSub ? rawInitSub : "",
  );
  const [tag, setTag] = useState(initialData?.tag ?? "");
  const [gujjuCashEarn, setGujjuCashEarn] = useState(
    initialData?.gujjuCashEarn ? String(initialData.gujjuCashEarn) : "",
  );
  const [gujjuCashPrice, setGujjuCashPrice] = useState(
    initialData?.gujjuCashPrice ? String(initialData.gujjuCashPrice) : "",
  );

  const [images, setImages] = useState<string[]>(initMainImages);
  const [activePreviewSrc, setActivePreviewSrc] = useState<string | null>(null);
  const [price, setPrice] = useState(
    mainVar?.price
      ? String(mainVar.price)
      : initialData?.price
        ? String(initialData.price)
        : "",
  );
  const [mrp, setMrp] = useState(
    mainVar?.mrp
      ? String(mainVar.mrp)
      : initialData?.mrp
        ? String(initialData.mrp)
        : "",
  );
  const [stock, setStock] = useState(
    mainVar?.stock !== undefined
      ? String(mainVar.stock)
      : initialData?.stock !== undefined
        ? String(initialData.stock)
        : "25",
  );
  const [primaryColor, setPrimaryColor] = useState(initMainColor);
  const [primarySize, setPrimarySize] = useState(initMainSize);
  const [primaryCustomOpt, setPrimaryCustomOpt] = useState(initMainCustomOpt);
  const [primaryStatus, setPrimaryStatus] = useState<"Active" | "OutOfStock" | "Disabled">(
    mainVar
      ? mainVar.available === false
        ? "Disabled"
        : mainVar.stock === 0
          ? "OutOfStock"
          : "Active"
      : "Active",
  );
  const [optionEnabledOverride, setOptionEnabledOverride] = useState<boolean | null>(
    initMainSize || initExtraVars.some((v) => v.size) ? true : null,
  );
  const [colorEnabledOverride, setColorEnabledOverride] = useState<boolean | null>(
    mainVar?.color || initExtraVars.some((v) => v.color) ? true : null,
  );

  const [variants, setVariants] = useState<VariantDraft[]>(
    initExtraVars.map((v, idx) => {
      const vSize = v.size ?? "";
      return {
        key: `edit-var-${idx}-${v.skuCode || idx}`,
        skuCode: v.skuCode || "",
        color: v.color ?? "Silver",
        size: vSize,
        price: String(v.price ?? ""),
        mrp: String(v.mrp ?? v.price ?? ""),
        stock: String(v.stock ?? 0),
        image: v.image ?? "",
        images: v.images?.length ? v.images : v.image ? [v.image] : [],
        available: v.available !== false,
        customOpt: Boolean(
          vSize && initAttr.options.length > 0 && !initAttr.options.includes(vSize),
        ),
      };
    }),
  );
  const [specs, setSpecs] = useState<{ key: string; value: string }[]>(
    initSpecRows.length > 0
      ? initSpecRows
      : [
          { key: "Material", value: "" },
          { key: "Warranty", value: "1 Year Manufacturer Warranty" },
          { key: "Country of Origin", value: "India" },
          { key: "In the Box", value: "" },
        ],
  );
  const [paymentModes, setPaymentModes] = useState<ProductPaymentMode[]>(
    initialData?.paymentModes && initialData.paymentModes.length > 0
      ? initialData.paymentModes
      : ["online", "cod"],
  );
  const [whatsappNumber, setWhatsappNumber] = useState(initialData?.whatsappNumber ?? "");

  const availableSubs = baseCategories.find((c) => c.id === category)?.subs ?? [];
  const resolvedSubcategory =
    subcategory === "__custom__" ? customSubcategory.trim() : subcategory;
  const attrConfig = getProductAttributeConfig(category, resolvedSubcategory);
  const showOptionField =
    optionEnabledOverride !== null ? optionEnabledOverride : attrConfig.enabled;
  const showColorField =
    colorEnabledOverride !== null ? colorEnabledOverride : attrConfig.colorLabel !== null;
  const activeOptionLabel = attrConfig.optionLabel || "Variant Option";
  const activeColorLabel = attrConfig.colorLabel || "Color";
  const mergedCategories = [
    ...categories,
    ...localAddedCategories.filter((lc) => !categories.some((c) => c.id === lc.id)),
  ];
  const activeCatName =
    mergedCategories.find((c) => c.id === category)?.name ??
    (creatingCategory && newCategoryName.trim() ? newCategoryName.trim() : category);

  const handleCreateCategory = async (): Promise<CategoryId | null> => {
    const clean = newCategoryName.trim();
    if (clean.length < 2) {
      toast.error("Please enter a category name (at least 2 characters)");
      return null;
    }
    setSavingNewCategory(true);
    const fallbackSlug =
      clean
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") || `cat-${Date.now().toString(36)}`;
    let createdId = fallbackSlug;
    try {
      const res = await createCategoryFn({
        data: { name: clean, displayOrder: mergedCategories.length + 1 },
      });
      if (res.success && res.category?.id) {
        createdId = res.category.id;
      }
      const freshCats = await fetchCategoriesFn().catch(() => []);
      if (freshCats.length > 0) {
        useStore.getState().setCatalogCategories(
          freshCats.map((c) => ({
            id: c.id,
            name: c.name,
            image: resolveCategoryImg(c.id, c.image),
            productCount: c.productCount,
            subs: baseCategories.find((b) => b.id === c.id)?.subs ?? [],
          })),
        );
      }
      toast.success(`Category "${clean}" created!`);
    } catch {
      toast.info(`Category "${clean}" added for this session`);
    } finally {
      setSavingNewCategory(false);
    }
    setLocalAddedCategories((prev) =>
      prev.some((x) => x.id === createdId) ? prev : [...prev, { id: createdId, name: clean }],
    );
    setCategory(createdId as CategoryId);
    setCreatingCategory(false);
    setNewCategoryName("");
    setSubcategory("__custom__");
    return createdId as CategoryId;
  };

  const setVariantCount = (targetCount: number) => {
    const safeCount = Math.max(0, Math.min(20, targetCount));
    setVariants((prev) => {
      if (safeCount <= prev.length) return prev.slice(0, safeCount);
      const next = [...prev];
      const usedColors = new Set([primaryColor, ...prev.map((v) => v.color)]);
      const nextColor = () => COLOR_OPTIONS.find((c) => !usedColors.has(c)) ?? "Silver";
      while (next.length < safeCount) {
        const picked = nextColor();
        usedColors.add(picked);
        next.push({
          key: `var-${Date.now()}-${next.length}-${Math.random().toString(36).slice(2, 6)}`,
          skuCode: makeSkuCode(name || "PRD", picked, String(next.length + 1)),
          color: picked,
          size: primarySize,
          price: price || "",
          mrp: mrp || price || "",
          stock: stock || "10",
          image: "",
          images: [],
          available: true,
        });
      }
      return next;
    });
  };

  const resetForm = () => {
    setAddStep(1);
    setName("");
    setDescription("");
    setCategory("electronics");
    setSubcategory("");
    setCustomSubcategory("");
    setTag("");
    setImages([]);
    setActivePreviewSrc(null);
    setPrice("");
    setMrp("");
    setStock("25");
    setPrimaryColor("Black");
    setPrimarySize("");
    setPrimaryCustomOpt(false);
    setPrimaryStatus("Active");
    setOptionEnabledOverride(null);
    setColorEnabledOverride(null);
    setVariants([]);
    setSpecs([
      { key: "Material", value: "" },
      { key: "Warranty", value: "1 Year Manufacturer Warranty" },
      { key: "Country of Origin", value: "India" },
      { key: "In the Box", value: "" },
    ]);
  };

  const submitProduct = async () => {
    const mainPrice = Number(price) || 0;
    const rawMainMrp = Number(mrp) || 0;
    const mainMrp = rawMainMrp > mainPrice ? rawMainMrp : mainPrice;
    const mainStock = Math.max(0, Math.floor(Number(stock) || 0));
    const mainGallery = Array.from(new Set(images.map((u) => u.trim()).filter(Boolean)));
    const finalImage = mainGallery[0] || img.watch;
    const finalImages = mainGallery.length > 0 ? mainGallery : [finalImage];

    if (!name.trim()) {
      toast.error("Please enter a product name in Step 1");
      setAddStep(1);
      return;
    }

    let resolvedCat = category;
    if (creatingCategory) {
      if (!newCategoryName.trim()) {
        toast.error("Please enter the new category name in Step 1");
        setAddStep(1);
        return;
      }
      const created = await handleCreateCategory();
      if (!created) {
        setAddStep(1);
        return;
      }
      resolvedCat = created;
    }

    const effectiveMainColor = showColorField ? primaryColor.trim() : "";
    const effectiveMainSize = showOptionField ? primarySize.trim() : "";

    const mainVariantEntry: ProductVariant = {
      skuCode: makeSkuCode(name, effectiveMainColor, effectiveMainSize || "MAIN"),
      ...(effectiveMainColor ? { color: effectiveMainColor } : {}),
      ...(effectiveMainSize ? { size: effectiveMainSize } : {}),
      price: mainPrice > 0 ? mainPrice : 1,
      mrp: mainMrp > 0 ? mainMrp : mainPrice > 0 ? mainPrice : 1,
      stock: primaryStatus === "OutOfStock" ? 0 : mainStock,
      image: finalImage,
      images: finalImages,
      available: primaryStatus === "Active" && mainStock > 0,
    };

    const extraVariants: ProductVariant[] = variants.map((v, idx) => {
      const vp = Number(v.price) || mainPrice || 1;
      const rawVMrp = Number(v.mrp) || 0;
      const vMrp = rawVMrp > vp ? rawVMrp : mainMrp > vp ? mainMrp : vp;
      const vs = Math.max(0, Math.floor(Number(v.stock) || 0));
      const vColor = showColorField ? v.color.trim() : "";
      const vSize = showOptionField ? v.size.trim() : "";
      const vGallery = Array.from(
        new Set([...(v.images ?? []).map((u) => u.trim()).filter(Boolean), v.image.trim()].filter(Boolean)),
      );
      const vCover = vGallery[0] || finalImage;
      return {
        skuCode: v.skuCode.trim() || makeSkuCode(name, vColor, vSize || String(idx + 2)),
        ...(vColor ? { color: vColor } : {}),
        ...(vSize ? { size: vSize } : {}),
        price: vp,
        mrp: vMrp,
        stock: vs,
        image: vCover,
        images: vGallery.length > 0 ? vGallery : [vCover],
        available: v.available && vs > 0,
      };
    });

    if (mainPrice <= 0 && !extraVariants.some((v) => v.price > 0)) {
      toast.error("Please enter a valid price in Step 2");
      setAddStep(2);
      return;
    }

    const activeVariants: ProductVariant[] = [mainVariantEntry, ...extraVariants];
    const cheapestVariant = activeVariants.reduce((best, cur) =>
      cur.price < best.price ? cur : best,
    );
    const effectivePrice = cheapestVariant.price;
    const effectiveMrp = Math.max(effectivePrice, cheapestVariant.mrp ?? effectivePrice);
    const effectiveStock = activeVariants.reduce(
      (sum, v) => sum + (v.available === false ? 0 : v.stock),
      0,
    );
    const derivedColors = Array.from(
      new Set(activeVariants.map((v) => v.color).filter((c): c is string => Boolean(c))),
    );
    const derivedSizes = Array.from(
      new Set(activeVariants.map((v) => v.size).filter((s): s is string => Boolean(s))),
    );
    const specsRecord: Record<string, string> = Object.fromEntries(
      specs.filter((s) => s.key.trim() && s.value.trim()).map((s) => [s.key.trim(), s.value.trim()]),
    );
    if (resolvedSubcategory && !specsRecord["Subcategory"]) {
      specsRecord["Subcategory"] = resolvedSubcategory;
    }
    const activePaymentModes: ProductPaymentMode[] =
      paymentModes.length > 0 ? paymentModes : ["online", "cod"];
    specsRecord["_paymentModes"] = activePaymentModes.join(",");
    if (activePaymentModes.includes("whatsapp") && whatsappNumber.trim()) {
      specsRecord["_whatsappNumber"] = whatsappNumber.trim();
    } else {
      delete specsRecord["_whatsappNumber"];
    }

    const resolvedVendorName =
      vendors?.find((v) => v.id === vendorId)?.name || defaultBrand || "Gujju ni Dukan";

    const ok = await onSubmit({
      vendorId: mode === "admin" ? vendorId : defaultVendorId,
      name: name.trim(),
      description: description.trim() || name.trim(),
      category: resolvedCat,
      subcategory: resolvedSubcategory,
      brand: resolvedVendorName,
      price: effectivePrice,
      mrp: effectiveMrp,
      stock: effectiveStock,
      image: finalImage,
      images: finalImages,
      colors: derivedColors,
      sizes: derivedSizes,
      variants: activeVariants,
      specs: specsRecord,
      ...(tag.trim() ? { tag: tag.trim() } : {}),
      status: mode === "admin" ? publishStatus : "Draft",
      paymentModes: activePaymentModes,
      ...(activePaymentModes.includes("whatsapp") && whatsappNumber.trim()
        ? { whatsappNumber: whatsappNumber.trim() }
        : {}),
      ...(mode === "admin"
        ? {
            gujjuCashEarn: Math.max(0, Math.round(Number(gujjuCashEarn) || 0)),
            gujjuCashPrice: Math.max(0, Math.round(Number(gujjuCashPrice) || 0)),
          }
        : {}),
    });

    if (ok !== false) {
      resetForm();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // Guard against accidental submit while navigating steps (e.g. clicking Next on Step 2 or pressing Enter)
    if (addStep < 3) {
      setAddStep((s) => (s === 1 ? 2 : 3));
      return;
    }
    await submitProduct();
  };

  const allPrices = [Number(price), ...variants.map((v) => Number(v.price))].filter(
    (n) => Number.isFinite(n) && n > 0,
  );
  const minP = allPrices.length ? Math.min(...allPrices) : 0;
  const maxP = allPrices.length ? Math.max(...allPrices) : 0;
  const totalStock =
    (primaryStatus === "Active" ? Math.max(0, Number(stock) || 0) : 0) +
    variants.reduce((s, v) => s + (v.available ? Math.max(0, Number(v.stock) || 0) : 0), 0);
  const thumbStrip = Array.from(
    new Set([...images, ...variants.map((v) => v.images[0] || v.image).filter(Boolean)]),
  ).slice(0, 6);
  const realCoverSrc =
    (activePreviewSrc && thumbStrip.includes(activePreviewSrc) ? activePreviewSrc : null) ||
    images[0] ||
    variants.map((v) => v.images[0] || v.image).find(Boolean) ||
    null;
  const previewColors = showColorField
    ? Array.from(
        new Set([primaryColor, ...variants.map((v) => v.color)].filter((c) => c.trim().length > 0)),
      )
    : [];
  const checks = [
    ["Product name", Boolean(name.trim())],
    ["Price set", minP > 0],
    ["Photo uploaded", thumbStrip.length > 0],
    ["Stock available", totalStock > 0],
  ] as const;
  const readyCount = checks.filter(([, ok]) => ok).length;

  const submitLabel = isEdit
    ? submitting
      ? "Saving..."
      : "Save Changes"
    : mode === "admin"
      ? submitting
        ? "Publishing..."
        : publishStatus === "Active"
          ? "Publish Product"
          : "Save as Draft"
      : submitting
        ? "Submitting..."
        : "Submit for Admin QA";

  return (
    <form onSubmit={handleSubmit} className="grid gap-5 lg:grid-cols-[1fr_290px]">
      <div className="space-y-4">
        {/* Stepper */}
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-2xl border border-border bg-card px-4 py-3">
          <div className="flex flex-wrap items-center gap-2">
            {(
              [
                [1, "Basics"],
                [2, "Photos & Variants"],
                [3, "Specs & Submit"],
              ] as const
            ).map(([stepNum, label]) => {
              const active = addStep === stepNum;
              const done = addStep > stepNum;
              return (
                <button
                  key={stepNum}
                  type="button"
                  onClick={() => setAddStep(stepNum)}
                  className={cn(
                    "inline-flex items-center gap-2 rounded-full px-3.5 py-1.5 text-xs font-semibold transition",
                    active
                      ? "bg-navy text-pearl shadow-xs"
                      : done
                        ? "bg-gold/15 text-gold-deep hover:bg-gold/25"
                        : "bg-muted/60 text-muted-foreground hover:text-foreground",
                  )}
                >
                  <span
                    className={cn(
                      "grid h-5 w-5 place-items-center rounded-full text-[10px] font-bold",
                      active
                        ? "bg-gold text-navy"
                        : done
                          ? "bg-gold-deep text-white"
                          : "bg-background text-muted-foreground",
                    )}
                  >
                    {stepNum}
                  </span>
                  {label}
                </button>
              );
            })}
          </div>
          <span className="hidden items-center gap-1.5 rounded-full bg-gold/10 px-3 py-1 text-[11px] font-semibold text-gold-deep sm:inline-flex">
            <CheckCircle2 className="h-3.5 w-3.5" />
            {mode === "admin" ? "Direct Publish" : "Admin QA Approval"}
          </span>
        </div>

        {/* Active Step Card */}
        <div className="rounded-3xl border border-border bg-card p-5 shadow-xs sm:p-6">
          {addStep === 1 && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="text-sm sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Product Name *
                </span>
                <input
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="Enter product title"
                  className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                />
              </label>

              <label className="text-sm sm:col-span-2">
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Description
                </span>
                <textarea
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  rows={4}
                  className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                  placeholder="Highlight key features, material, craftsmanship, and what's included in the box..."
                />
              </label>

              {mode === "admin" && vendors && vendors.length > 0 && (
                <label className="text-sm">
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Vendor / Store *
                  </span>
                  <select
                    value={vendorId}
                    onChange={(e) => setVendorId(e.target.value)}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                  >
                    {vendors.map((v) => (
                      <option key={v.id} value={v.id}>
                        {v.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}

              <label className="text-sm">
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Category *
                </span>
                <select
                  value={creatingCategory ? "__new_category__" : category}
                  onChange={(e) => {
                    if (e.target.value === "__new_category__") {
                      setCreatingCategory(true);
                      setSubcategory("__custom__");
                      return;
                    }
                    setCreatingCategory(false);
                    const nextCat = e.target.value as CategoryId;
                    const nextSubs = baseCategories.find((c) => c.id === nextCat)?.subs ?? [];
                    setCategory(nextCat);
                    setSubcategory(nextSubs[0] ?? "");
                    setCustomSubcategory("");
                    setOptionEnabledOverride(null);
                    setColorEnabledOverride(null);
                    setPrimarySize("");
                    setPrimaryCustomOpt(false);
                    setVariants((prev) =>
                      prev.map((row) => ({ ...row, size: "", customOpt: false })),
                    );
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm capitalize outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                >
                  {mergedCategories.map((c) => (
                    <option key={c.id} value={c.id}>
                      {c.name}
                    </option>
                  ))}
                  <option value="__new_category__">+ Add new category...</option>
                </select>
              </label>

              <label className="text-sm">
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Subcategory *
                </span>
                <select
                  value={subcategory}
                  onChange={(e) => {
                    const nextSub = e.target.value;
                    setSubcategory(nextSub);
                    if (nextSub !== "__custom__") setCustomSubcategory("");
                    setOptionEnabledOverride(null);
                    setColorEnabledOverride(null);
                    setPrimarySize("");
                    setPrimaryCustomOpt(false);
                    setVariants((prev) =>
                      prev.map((row) => ({ ...row, size: "", customOpt: false })),
                    );
                  }}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                >
                  <option value="">Select subcategory...</option>
                  {availableSubs.map((sub) => (
                    <option key={sub} value={sub}>
                      {sub}
                    </option>
                  ))}
                  <option value="__custom__">+ Add new / custom subcategory...</option>
                </select>
              </label>

              {creatingCategory && (
                <div className="rounded-2xl border border-gold/40 bg-[#faf6ef] p-3.5 sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-semibold text-navy">
                    New Category Name *
                  </span>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      value={newCategoryName}
                      onChange={(e) => setNewCategoryName(e.target.value)}
                      placeholder="e.g. Jewellery, Groceries, Auto Parts..."
                      className="min-w-[200px] flex-1 rounded-xl border border-border bg-card px-3.5 py-2 text-sm outline-none focus:border-gold"
                    />
                    <button
                      type="button"
                      disabled={savingNewCategory}
                      onClick={() => void handleCreateCategory()}
                      className="rounded-full bg-navy px-4 py-2 text-xs font-semibold text-pearl transition hover:bg-navy-soft disabled:opacity-50"
                    >
                      {savingNewCategory ? "Saving..." : "Add & Select"}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        setCreatingCategory(false);
                        setNewCategoryName("");
                      }}
                      className="rounded-full border border-border bg-card px-3.5 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                    >
                      Cancel
                    </button>
                  </div>
                </div>
              )}

              {subcategory === "__custom__" && (
                <label className="text-sm sm:col-span-2">
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Custom Subcategory Name
                  </span>
                  <input
                    value={customSubcategory}
                    onChange={(e) => setCustomSubcategory(e.target.value)}
                    placeholder="e.g. Ethnic Wear, Spices, Car Accessories, Solar Lights..."
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                  />
                </label>
              )}

              <label className={cn("text-sm", mode === "vendor" && "sm:col-span-2")}>
                <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                  Badge (Optional)
                </span>
                <select
                  value={tag}
                  onChange={(e) => setTag(e.target.value)}
                  className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                >
                  <option value="">None</option>
                  <option value="New Arrival">New Arrival</option>
                  <option value="Bestseller">Bestseller</option>
                  <option value="Limited">Limited Edition</option>
                  <option value="Eco">Eco Friendly</option>
                </select>
              </label>

              {mode === "admin" && (
                <label className="text-sm">
                  <span className="mb-1.5 block text-xs font-medium text-muted-foreground">
                    Publish Status
                  </span>
                  <select
                    value={publishStatus}
                    onChange={(e) => setPublishStatus(e.target.value as "Active" | "Draft")}
                    className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                  >
                    <option value="Active">Active (Live immediately)</option>
                    <option value="Draft">Draft (Hidden)</option>
                  </select>
                </label>
              )}
            </div>
          )}

          {addStep === 2 && (
            <div className="space-y-4">
              {/* Main Product Card */}
              <div className="space-y-3.5 rounded-2xl border border-border bg-background/50 p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">Main Product</p>
                    <p className="text-[11px] text-muted-foreground">
                      Upload multiple photos — first photo is automatically the Cover image.
                    </p>
                  </div>
                  <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full bg-navy px-3.5 py-1.5 text-xs font-semibold text-pearl transition hover:bg-navy-soft">
                    <Upload className="h-3.5 w-3.5 text-gold-soft" />
                    Upload Photos
                    <input
                      type="file"
                      accept="image/*"
                      multiple
                      className="hidden"
                      onChange={async (e) => {
                        const files = Array.from(e.target.files ?? []);
                        e.target.value = "";
                        if (!files.length) return;
                        try {
                          const loaded = await Promise.all(
                            files.slice(0, 10).map((f) => readUploadedImage(f, 640)),
                          );
                          setImages((prev) => Array.from(new Set([...prev, ...loaded])).slice(0, 12));
                          toast.success(`Added ${loaded.length} photo(s)`);
                        } catch (err) {
                          toast.error(err instanceof Error ? err.message : "Upload failed");
                        }
                      }}
                    />
                  </label>
                </div>

                {images.length > 0 ? (
                  <div className="flex flex-wrap gap-2">
                    {images.map((src, i) => (
                      <div
                        key={`${src.slice(0, 40)}-${i}`}
                        className={cn(
                          "group relative h-16 w-16 overflow-hidden rounded-xl border-2 bg-[#faf6ef] p-1",
                          i === 0 ? "border-gold shadow-xs" : "border-border hover:border-gold/60",
                        )}
                      >
                        <button
                          type="button"
                          onClick={() =>
                            setImages((prev) => [src, ...prev.filter((u) => u !== src)])
                          }
                          title="Make Cover photo"
                          className="h-full w-full"
                        >
                          <img
                            src={resolveImg(src)}
                            alt=""
                            className="h-full w-full object-contain mix-blend-multiply"
                          />
                        </button>
                        {i === 0 && (
                          <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gold text-center text-[8px] font-bold uppercase text-navy">
                            Cover
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => setImages((prev) => prev.filter((_, j) => j !== i))}
                          aria-label="Delete photo"
                          className="absolute right-0.5 top-0.5 grid h-4 w-4 place-items-center rounded-full bg-navy/85 text-white opacity-0 transition group-hover:opacity-100"
                        >
                          <X className="h-2.5 w-2.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                ) : (
                  <p className="rounded-xl border border-dashed border-gold/40 bg-card/70 px-3 py-3 text-center text-[11px] text-muted-foreground">
                    No photos uploaded yet — click <b>Upload Photos</b> above to add multiple angles.
                  </p>
                )}

                {/* Dynamic Attribute Bar */}
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border/80 bg-card/80 px-3 py-2 text-[11px]">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="font-semibold text-foreground capitalize">
                      {activeCatName}
                      {resolvedSubcategory ? ` › ${resolvedSubcategory}` : ""}
                    </span>
                    <span className="text-muted-foreground">· Fields adapted automatically</span>
                  </div>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => setColorEnabledOverride(!showColorField)}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition",
                        showColorField
                          ? "border-gold/50 bg-gold/15 text-gold-deep"
                          : "border-border bg-background text-muted-foreground hover:border-gold",
                      )}
                    >
                      {showColorField ? `✓ ${activeColorLabel}` : `+ Add ${activeColorLabel}`}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        const next = !showOptionField;
                        setOptionEnabledOverride(next);
                        if (!next) {
                          setPrimarySize("");
                          setPrimaryCustomOpt(false);
                        }
                      }}
                      className={cn(
                        "rounded-full border px-2.5 py-0.5 text-[10px] font-semibold transition",
                        showOptionField
                          ? "border-gold/50 bg-gold/15 text-gold-deep"
                          : "border-border bg-background text-muted-foreground hover:border-gold",
                      )}
                    >
                      {showOptionField ? `✓ ${activeOptionLabel}` : `+ Add ${activeOptionLabel}`}
                    </button>
                  </div>
                </div>

                {/* Main Product Controls */}
                <div
                  className={cn(
                    "grid grid-cols-2 gap-2.5",
                    showColorField && showOptionField
                      ? "sm:grid-cols-[1fr_1fr_110px_84px_118px_36px]"
                      : showColorField || showOptionField
                        ? "sm:grid-cols-[1.2fr_120px_90px_124px_36px]"
                        : "sm:grid-cols-[1fr_1fr_140px_36px]",
                  )}
                >
                  {showColorField && (
                    <label className="text-xs">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {activeColorLabel}
                      </span>
                      <div className="flex items-center gap-1.5 rounded-xl border border-border bg-card px-2.5 py-2">
                        <span
                          className="h-4 w-4 shrink-0 rounded-full border border-black/15 shadow-xs"
                          style={{ backgroundColor: COLOR_HEX[primaryColor] ?? "#d4d4d8" }}
                        />
                        <select
                          value={primaryColor}
                          onChange={(e) => setPrimaryColor(e.target.value)}
                          className="min-w-0 flex-1 bg-transparent text-xs font-medium outline-none"
                        >
                          {COLOR_OPTIONS.map((c) => (
                            <option key={c} value={c}>
                              {c}
                            </option>
                          ))}
                        </select>
                      </div>
                    </label>
                  )}

                  {showOptionField && (
                    <label className="text-xs">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        {activeOptionLabel}
                      </span>
                      {attrConfig.options.length > 0 && !primaryCustomOpt ? (
                        <select
                          value={primarySize}
                          onChange={(e) => {
                            if (e.target.value === "__custom__") {
                              setPrimaryCustomOpt(true);
                              setPrimarySize("");
                            } else {
                              setPrimarySize(e.target.value);
                            }
                          }}
                          className="h-[36px] w-full rounded-xl border border-border bg-card px-2.5 text-xs font-medium outline-none focus:border-gold"
                        >
                          <option value="">Not applicable</option>
                          {attrConfig.options.map((opt) => (
                            <option key={opt} value={opt}>
                              {opt}
                            </option>
                          ))}
                          <option value="__custom__">+ Custom value...</option>
                        </select>
                      ) : (
                        <div className="flex items-center gap-1">
                          <input
                            value={primarySize}
                            onChange={(e) => setPrimarySize(e.target.value)}
                            placeholder={attrConfig.customPlaceholder}
                            className="h-[36px] w-full rounded-xl border border-border bg-card px-2.5 text-xs font-medium outline-none focus:border-gold"
                          />
                          {attrConfig.options.length > 0 && (
                            <button
                              type="button"
                              onClick={() => {
                                setPrimaryCustomOpt(false);
                                setPrimarySize("");
                              }}
                              title="Back to preset list"
                              className="grid h-[36px] w-[30px] shrink-0 place-items-center rounded-xl border border-border bg-card text-muted-foreground hover:border-gold hover:text-foreground"
                            >
                              <X className="h-3 w-3" />
                            </button>
                          )}
                        </div>
                      )}
                    </label>
                  )}

                  <label className="text-xs">
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Price / MRP (₹)
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={mrp}
                      onChange={(e) => setMrp(e.target.value)}
                      placeholder="Original MRP"
                      className="h-[36px] w-full rounded-xl border border-border bg-card px-3 text-xs font-semibold outline-none focus:border-gold"
                    />
                  </label>

                  <label className="text-xs">
                    <span className="mb-1 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      <span>Selling Price (₹) *</span>
                      {Number(mrp) > Number(price) && Number(price) > 0 && (
                        <span className="rounded bg-sale/15 px-1.5 py-0.2 font-bold text-sale">
                          -{Math.round(((Number(mrp) - Number(price)) / Number(mrp)) * 100)}% OFF
                        </span>
                      )}
                    </span>
                    <input
                      type="number"
                      min={1}
                      value={price}
                      onChange={(e) => setPrice(e.target.value)}
                      placeholder="Selling Price"
                      className="h-[36px] w-full rounded-xl border border-border bg-card px-3 text-xs font-semibold outline-none focus:border-gold"
                    />
                  </label>

                  <label className="text-xs">
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Qty *
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={stock}
                      onChange={(e) => setStock(e.target.value)}
                      className="h-[36px] w-full rounded-xl border border-border bg-card px-3 text-xs font-semibold outline-none focus:border-gold"
                    />
                  </label>

                  <label className="text-xs">
                    <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Status
                    </span>
                    <select
                      value={primaryStatus}
                      onChange={(e) =>
                        setPrimaryStatus(e.target.value as "Active" | "OutOfStock" | "Disabled")
                      }
                      className={cn(
                        "h-[36px] w-full rounded-xl border px-2.5 text-xs font-semibold outline-none",
                        primaryStatus === "Active"
                          ? "border-emerald-300 bg-emerald-500/10 text-emerald-700"
                          : "border-rose-300 bg-rose-500/10 text-rose-600",
                      )}
                    >
                      <option value="Active">Active</option>
                      <option value="OutOfStock">Out of Stock</option>
                      <option value="Disabled">Disabled</option>
                    </select>
                  </label>

                  <div className="flex items-end">
                    <button
                      type="button"
                      onClick={() => {
                        setImages([]);
    setActivePreviewSrc(null);
                        setPrice("");
                        setMrp("");
                        setStock("0");
                        setPrimarySize("");
                        setPrimaryCustomOpt(false);
                      }}
                      title="Reset main product fields"
                      aria-label="Reset main product"
                      className="grid h-[36px] w-[36px] place-items-center rounded-xl border border-border bg-card text-muted-foreground transition hover:border-sale hover:text-sale"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              </div>

              {/* Admin-Only Gujju Cash Reward & Redeem Price */}
              {mode === "admin" && (
                <div className="rounded-2xl border border-amber-400/50 bg-gradient-to-r from-amber-500/10 via-gold/10 to-amber-500/5 p-4">
                  <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-xs font-bold text-foreground">
                        🪙 Gujju Cash Rewards &amp; Redeem Price (Admin Only)
                      </p>
                      <p className="text-[11px] text-muted-foreground">
                        Set how much Gujju Cash a customer earns on purchase, and optionally set a Gujju Cash price so customers can buy this product using Gujju Cash.
                      </p>
                    </div>
                  </div>
                  <div className="grid gap-3 sm:grid-cols-2">
                    <label className="text-xs">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Gujju Cash Earned on Purchase (e.g. 50)
                      </span>
                      <input
                        type="number"
                        min={0}
                        placeholder="0 (no Gujju Cash earned)"
                        value={gujjuCashEarn}
                        onChange={(e) => setGujjuCashEarn(e.target.value)}
                        className="h-[38px] w-full rounded-xl border border-amber-400/40 bg-card px-3 text-xs font-semibold outline-none focus:border-gold"
                      />
                    </label>
                    <label className="text-xs">
                      <span className="mb-1 block text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
                        Buy Using Gujju Cash Price (e.g. 10000)
                      </span>
                      <input
                        type="number"
                        min={0}
                        placeholder="0 (cannot buy with Gujju Cash)"
                        value={gujjuCashPrice}
                        onChange={(e) => setGujjuCashPrice(e.target.value)}
                        className="h-[38px] w-full rounded-xl border border-amber-400/40 bg-card px-3 text-xs font-semibold outline-none focus:border-gold"
                      />
                    </label>
                  </div>
                </div>
              )}

              {/* Variant Count Selector */}
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/35 bg-pearl-gradient/45 px-4 py-3">
                <div>
                  <p className="text-xs font-bold text-foreground">
                    How many additional variants of this product?
                  </p>
                  <p className="text-[11px] text-muted-foreground">
                    Choose a count to add separate {activeColorLabel}
                    {showOptionField ? `, ${activeOptionLabel}` : ""}, Multiple Photos, Price, Qty &amp; Status.
                  </p>
                </div>
                <select
                  value={variants.length}
                  onChange={(e) => setVariantCount(Number(e.target.value))}
                  aria-label="Number of additional variants"
                  className="rounded-xl border border-gold/50 bg-card px-3.5 py-2 text-xs font-bold text-navy outline-none focus:border-gold focus:ring-2 focus:ring-gold/20"
                >
                  <option value={0}>0 — Single product only</option>
                  {[1, 2, 3, 4, 5, 6, 8, 10].map((n) => (
                    <option key={n} value={n}>
                      {n} variant{n > 1 ? "s" : ""}
                    </option>
                  ))}
                </select>
              </div>

              {/* Variant Cards */}
              {variants.length > 0 && (
                <div className="space-y-3">
                  {variants.map((v, idx) => {
                    const statusVal = !v.available
                      ? "Disabled"
                      : Number(v.stock) === 0
                        ? "OutOfStock"
                        : "Active";
                    return (
                      <div
                        key={v.key}
                        className="space-y-3 rounded-2xl border border-border bg-card p-4 shadow-xs"
                      >
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <div className="flex items-center gap-2">
                            {showColorField && (
                              <span
                                className="h-4 w-4 rounded-full border border-black/15"
                                style={{ backgroundColor: COLOR_HEX[v.color] ?? "#d4d4d8" }}
                              />
                            )}
                            <p className="text-xs font-bold text-foreground">
                              Variant #{idx + 1}
                              {showColorField && v.color ? ` · ${v.color}` : ""}
                              {showOptionField && v.size ? ` · ${v.size}` : ""}
                            </p>
                          </div>
                          <label className="inline-flex cursor-pointer items-center gap-1.5 rounded-full border border-border bg-background px-3 py-1 text-[11px] font-semibold transition hover:border-gold">
                            <Upload className="h-3 w-3 text-gold-deep" />
                            Upload Photos ({v.images.length})
                            <input
                              type="file"
                              accept="image/*"
                              multiple
                              className="hidden"
                              onChange={async (e) => {
                                const files = Array.from(e.target.files ?? []);
                                e.target.value = "";
                                if (!files.length) return;
                                try {
                                  const loaded = await Promise.all(
                                    files.slice(0, 8).map((f) => readUploadedImage(f, 640)),
                                  );
                                  setVariants((prev) =>
                                    prev.map((row, j) => {
                                      if (j !== idx) return row;
                                      const merged = Array.from(
                                        new Set([...row.images, ...loaded]),
                                      ).slice(0, 10);
                                      return {
                                        ...row,
                                        image: merged[0] ?? row.image,
                                        images: merged,
                                      };
                                    }),
                                  );
                                  toast.success(
                                    `Added ${loaded.length} photo(s) to Variant #${idx + 1}`,
                                  );
                                } catch (err) {
                                  toast.error(
                                    err instanceof Error ? err.message : "Upload failed",
                                  );
                                }
                              }}
                            />
                          </label>
                        </div>

                        {v.images.length > 0 && (
                          <div className="flex flex-wrap gap-2">
                            {v.images.map((src, imgIdx) => (
                              <div
                                key={`${v.key}-${imgIdx}`}
                                className={cn(
                                  "group relative h-14 w-14 overflow-hidden rounded-xl border-2 bg-[#faf6ef] p-1",
                                  imgIdx === 0 ? "border-gold" : "border-border",
                                )}
                              >
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVariants((prev) =>
                                      prev.map((row, j) => {
                                        if (j !== idx) return row;
                                        const reordered = [
                                          src,
                                          ...row.images.filter((u) => u !== src),
                                        ];
                                        return {
                                          ...row,
                                          image: reordered[0] ?? src,
                                          images: reordered,
                                        };
                                      }),
                                    )
                                  }
                                  title="Set as variant Cover"
                                  className="h-full w-full"
                                >
                                  <img
                                    src={resolveImg(src)}
                                    alt=""
                                    className="h-full w-full object-contain mix-blend-multiply"
                                  />
                                </button>
                                {imgIdx === 0 && (
                                  <span className="pointer-events-none absolute inset-x-0 bottom-0 bg-gold text-center text-[7px] font-bold uppercase text-navy">
                                    Cover
                                  </span>
                                )}
                                <button
                                  type="button"
                                  onClick={() =>
                                    setVariants((prev) =>
                                      prev.map((row, j) => {
                                        if (j !== idx) return row;
                                        const next = row.images.filter((_, k) => k !== imgIdx);
                                        return {
                                          ...row,
                                          image: next[0] ?? "",
                                          images: next,
                                        };
                                      }),
                                    )
                                  }
                                  aria-label="Remove variant photo"
                                  className="absolute right-0.5 top-0.5 grid h-4 w-4 place-items-center rounded-full bg-navy/85 text-white opacity-0 transition group-hover:opacity-100"
                                >
                                  <X className="h-2.5 w-2.5" />
                                </button>
                              </div>
                            ))}
                          </div>
                        )}

                        <div
                          className={cn(
                            "grid grid-cols-2 gap-2.5",
                            showColorField && showOptionField
                              ? "sm:grid-cols-[1fr_1fr_110px_84px_118px_36px]"
                              : showColorField || showOptionField
                                ? "sm:grid-cols-[1.2fr_120px_90px_124px_36px]"
                                : "sm:grid-cols-[1fr_1fr_140px_36px]",
                          )}
                        >
                          {showColorField && (
                            <div className="flex items-center gap-1.5 rounded-xl border border-border bg-background px-2.5 py-2">
                              <span
                                className="h-4 w-4 shrink-0 rounded-full border border-black/15"
                                style={{ backgroundColor: COLOR_HEX[v.color] ?? "#d4d4d8" }}
                              />
                              <select
                                value={v.color}
                                onChange={(e) =>
                                  setVariants((prev) =>
                                    prev.map((row, j) =>
                                      j === idx ? { ...row, color: e.target.value } : row,
                                    ),
                                  )
                                }
                                className="min-w-0 flex-1 bg-transparent text-xs font-medium outline-none"
                              >
                                {COLOR_OPTIONS.map((c) => (
                                  <option key={c} value={c}>
                                    {c}
                                  </option>
                                ))}
                              </select>
                            </div>
                          )}

                          {showOptionField &&
                            (attrConfig.options.length > 0 && !v.customOpt ? (
                              <select
                                value={v.size}
                                onChange={(e) => {
                                  const val = e.target.value;
                                  setVariants((prev) =>
                                    prev.map((row, j) => {
                                      if (j !== idx) return row;
                                      if (val === "__custom__") {
                                        return { ...row, size: "", customOpt: true };
                                      }
                                      return { ...row, size: val };
                                    }),
                                  );
                                }}
                                className="h-[36px] rounded-xl border border-border bg-background px-2.5 text-xs font-medium outline-none focus:border-gold"
                              >
                                <option value="">Not applicable</option>
                                {attrConfig.options.map((opt) => (
                                  <option key={opt} value={opt}>
                                    {opt}
                                  </option>
                                ))}
                                <option value="__custom__">+ Custom value...</option>
                              </select>
                            ) : (
                              <div className="flex items-center gap-1">
                                <input
                                  value={v.size}
                                  onChange={(e) =>
                                    setVariants((prev) =>
                                      prev.map((row, j) =>
                                        j === idx ? { ...row, size: e.target.value } : row,
                                      ),
                                    )
                                  }
                                  placeholder={attrConfig.customPlaceholder}
                                  className="h-[36px] w-full rounded-xl border border-border bg-background px-2.5 text-xs font-medium outline-none focus:border-gold"
                                />
                                {attrConfig.options.length > 0 && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setVariants((prev) =>
                                        prev.map((row, j) =>
                                          j === idx ? { ...row, size: "", customOpt: false } : row,
                                        ),
                                      )
                                    }
                                    title="Back to preset list"
                                    className="grid h-[36px] w-[30px] shrink-0 place-items-center rounded-xl border border-border bg-background text-muted-foreground hover:border-gold hover:text-foreground"
                                  >
                                    <X className="h-3 w-3" />
                                  </button>
                                )}
                              </div>
                            ))}

                          <input
                            type="number"
                            min={1}
                            value={v.mrp}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, mrp: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="MRP ₹"
                            className="h-[36px] rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none focus:border-gold"
                          />

                          <input
                            type="number"
                            min={1}
                            value={v.price}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, price: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Selling ₹"
                            className="h-[36px] rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none focus:border-gold"
                          />

                          <input
                            type="number"
                            min={0}
                            value={v.stock}
                            onChange={(e) =>
                              setVariants((prev) =>
                                prev.map((row, j) =>
                                  j === idx ? { ...row, stock: e.target.value } : row,
                                ),
                              )
                            }
                            placeholder="Qty"
                            className="h-[36px] rounded-xl border border-border bg-background px-3 text-xs font-semibold outline-none focus:border-gold"
                          />

                          <select
                            value={statusVal}
                            onChange={(e) => {
                              const nextSt = e.target.value;
                              setVariants((prev) =>
                                prev.map((row, j) =>
                                  j === idx
                                    ? {
                                        ...row,
                                        available: nextSt !== "Disabled",
                                        stock:
                                          nextSt === "OutOfStock"
                                            ? "0"
                                            : Number(row.stock) === 0
                                              ? "1"
                                              : row.stock,
                                      }
                                    : row,
                                ),
                              );
                            }}
                            className={cn(
                              "h-[36px] rounded-xl border px-2.5 text-xs font-semibold outline-none",
                              statusVal === "Active"
                                ? "border-emerald-300 bg-emerald-500/10 text-emerald-700"
                                : "border-rose-300 bg-rose-500/10 text-rose-600",
                            )}
                          >
                            <option value="Active">Active</option>
                            <option value="OutOfStock">Out of Stock</option>
                            <option value="Disabled">Disabled</option>
                          </select>

                          <button
                            type="button"
                            onClick={() => setVariants((prev) => prev.filter((_, j) => j !== idx))}
                            aria-label="Delete variant"
                            className="grid h-[36px] w-[36px] place-items-center rounded-xl border border-border bg-background text-muted-foreground transition hover:border-sale hover:text-sale"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {addStep === 3 && (
            <div className="space-y-5">
              <div>
                <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <p className="text-sm font-bold text-foreground">
                      Technical Specifications (Amazon-Style Details)
                    </p>
                    <p className="text-[11px] text-muted-foreground">
                      Displayed neatly as a structured table on your product page so buyers can compare specs easily.
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => setSpecs([...specs, { key: "", value: "" }])}
                    className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-3.5 py-1.5 text-xs font-semibold text-gold-deep hover:bg-gold/25"
                  >
                    <Plus className="h-3.5 w-3.5" /> Add Row
                  </button>
                </div>

                <div className="mb-3 flex flex-wrap gap-1.5">
                  {attrConfig.specPresets
                    .filter(
                      (preset) =>
                        !specs.some((s) => s.key.trim().toLowerCase() === preset.toLowerCase()),
                    )
                    .map((preset) => (
                      <button
                        type="button"
                        key={preset}
                        onClick={() => setSpecs([...specs, { key: preset, value: "" }])}
                        className="rounded-full border border-border bg-background px-2.5 py-1 text-[11px] font-medium text-muted-foreground transition hover:border-gold hover:text-foreground"
                      >
                        + {preset}
                      </button>
                    ))}
                </div>

                <div className="overflow-hidden rounded-2xl border border-border">
                  <div className="grid grid-cols-[1fr_1.5fr_40px] border-b border-border bg-pearl-gradient/60 px-3 py-2 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                    <span>Specification</span>
                    <span>Detail / Value</span>
                    <span />
                  </div>
                  <div className="divide-y divide-border/70">
                    {specs.map((sp, idx) => (
                      <div
                        key={idx}
                        className="grid grid-cols-[1fr_1.5fr_40px] items-center gap-2 bg-card px-2.5 py-2"
                      >
                        <input
                          value={sp.key}
                          onChange={(e) =>
                            setSpecs(
                              specs.map((x, j) => (j === idx ? { ...x, key: e.target.value } : x)),
                            )
                          }
                          placeholder="Attribute (e.g. Material)"
                          className="w-full rounded-lg border border-transparent bg-muted/50 px-2.5 py-1.5 text-xs font-semibold outline-none focus:border-gold focus:bg-background"
                        />
                        <input
                          value={sp.value}
                          onChange={(e) =>
                            setSpecs(
                              specs.map((x, j) => (j === idx ? { ...x, value: e.target.value } : x)),
                            )
                          }
                          placeholder="Value (e.g. 925 Sterling Silver)"
                          className="w-full rounded-lg border border-transparent bg-background px-2.5 py-1.5 text-xs outline-none focus:border-gold"
                        />
                        <button
                          type="button"
                          onClick={() => setSpecs(specs.filter((_, j) => j !== idx))}
                          aria-label="Remove spec"
                          className="grid h-7 w-7 place-items-center rounded-lg text-muted-foreground hover:bg-sale/10 hover:text-sale"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>

              <div className="rounded-2xl border border-border bg-card p-4">
                <p className="text-sm font-bold text-foreground">
                  Payment &amp; Customer Inquiry Options *
                </p>
                <p className="mt-0.5 text-[11px] text-muted-foreground">
                  Choose how customers can purchase or inquire about this product on the storefront.
                  Selecting <b>WhatsApp Inquiry only</b> hides Buy Now / Add to Bag and shows a direct WhatsApp Inquiry button.
                </p>
                <div className="mt-3 grid gap-2.5 sm:grid-cols-3">
                  {(
                    [
                      ["online", "Online Payment", "Razorpay, UPI, Cards & Netbanking"],
                      ["cod", "Cash on Delivery (COD)", "Pay cash when order arrives"],
                      ["whatsapp", "WhatsApp Inquiry", "Customer submits Name & Phone → WhatsApp"],
                    ] as const
                  ).map(([modeKey, title, desc]) => {
                    const checked = paymentModes.includes(modeKey);
                    return (
                      <label
                        key={modeKey}
                        className={cn(
                          "flex cursor-pointer items-start gap-2.5 rounded-2xl border p-3 text-xs transition",
                          checked
                            ? "border-gold bg-gold/10 shadow-xs"
                            : "border-border bg-background hover:border-gold/50",
                        )}
                      >
                        <input
                          type="checkbox"
                          checked={checked}
                          onChange={(e) => {
                            if (e.target.checked) {
                              setPaymentModes((prev) =>
                                prev.includes(modeKey) ? prev : [...prev, modeKey],
                              );
                            } else {
                              if (paymentModes.length <= 1) {
                                toast.error("Select at least one payment or inquiry option");
                                return;
                              }
                              setPaymentModes((prev) => prev.filter((m) => m !== modeKey));
                            }
                          }}
                          className="mt-0.5 h-4 w-4 accent-gold"
                        />
                        <span>
                          <span className="block font-bold text-foreground">{title}</span>
                          <span className="mt-0.5 block text-[10px] text-muted-foreground">
                            {desc}
                          </span>
                        </span>
                      </label>
                    );
                  })}
                </div>
                {paymentModes.includes("whatsapp") && (
                  <label className="mt-3 block text-xs">
                    <span className="mb-1 block font-semibold text-muted-foreground">
                      Vendor WhatsApp Number (optional — defaults to your registered phone)
                    </span>
                    <input
                      value={whatsappNumber}
                      onChange={(e) => setWhatsappNumber(e.target.value)}
                      placeholder="e.g. 9876543210 or 919876543210"
                      className="w-full max-w-sm rounded-xl border border-border bg-background px-3.5 py-2 font-mono text-xs outline-none focus:border-gold"
                    />
                  </label>
                )}
              </div>

              <div className="grid grid-cols-2 gap-3 rounded-2xl border border-border/80 bg-pearl-gradient/40 p-4 text-xs sm:grid-cols-4">
                <div>
                  <span className="text-muted-foreground">Category</span>
                  <p className="mt-0.5 font-semibold capitalize">
                    {activeCatName}
                    {resolvedSubcategory ? ` › ${resolvedSubcategory}` : ""}
                  </p>
                </div>
                <div>
                  <span className="text-muted-foreground">Total Options</span>
                  <p className="mt-0.5 font-semibold">{1 + variants.length} SKU(s)</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Total Stock</span>
                  <p className="mt-0.5 font-semibold">{totalStock} units</p>
                </div>
                <div>
                  <span className="text-muted-foreground">Specs Filled</span>
                  <p className="mt-0.5 font-semibold">
                    {specs.filter((s) => s.key.trim() && s.value.trim()).length}
                  </p>
                </div>
              </div>
            </div>
          )}

          {/* Step Footer Navigation */}
          <div className="mt-5 flex items-center justify-between border-t border-border/70 pt-4">
            <div className="flex items-center gap-2">
              <button
                type="button"
                disabled={addStep === 1}
                onClick={() => setAddStep((s) => (s === 3 ? 2 : 1))}
                className="rounded-full border border-border px-5 py-2 text-xs font-semibold transition hover:border-gold disabled:opacity-40"
              >
                Back
              </button>
              {onCancel && (
                <button
                  type="button"
                  onClick={onCancel}
                  className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground hover:text-foreground"
                >
                  Cancel
                </button>
              )}
            </div>
            {addStep < 3 ? (
              <button
                key="wizard-next-btn"
                type="button"
                onClick={(e) => {
                  e.preventDefault();
                  e.stopPropagation();
                  setAddStep((s) => (s === 1 ? 2 : 3));
                }}
                className="rounded-full bg-navy px-6 py-2 text-xs font-semibold text-pearl transition hover:bg-navy-soft"
              >
                Next Step →
              </button>
            ) : (
              <button
                key="wizard-submit-btn"
                type="button"
                disabled={submitting}
                onClick={() => void submitProduct()}
                className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-6 py-2.5 text-xs font-bold text-navy shadow-gold transition hover:opacity-95 disabled:opacity-50"
              >
                <Sparkles className="h-3.5 w-3.5" />
                {submitLabel}
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Live Preview Rail */}
      <div className="space-y-3 lg:sticky lg:top-6 lg:h-fit">
        <div className="rounded-3xl border border-border bg-card p-4 shadow-xs">
          <p className="mb-2.5 text-[10px] font-bold uppercase tracking-widest text-muted-foreground">
            Live Preview
          </p>
          <div className="relative mb-3 grid aspect-[4/3] w-full place-items-center overflow-hidden rounded-2xl border border-dashed border-border/90 bg-[#faf6ef] p-4">
            {realCoverSrc ? (
              <img
                src={resolveImg(realCoverSrc)}
                alt={name || "Preview"}
                className="h-full w-full object-contain mix-blend-multiply transition-all duration-200"
              />
            ) : (
              <div className="flex flex-col items-center justify-center gap-1.5 text-center">
                <div className="grid h-11 w-11 place-items-center rounded-2xl border border-gold/35 bg-card text-gold-deep shadow-xs">
                  <ImagePlus className="h-5 w-5" />
                </div>
                <p className="text-xs font-semibold text-foreground">No photo uploaded yet</p>
                <p className="text-[10px] text-muted-foreground">
                  Upload photos in Step 2 for live preview
                </p>
              </div>
            )}
            {tag && (
              <span className="absolute left-2.5 top-2.5 rounded-full bg-navy px-2 py-0.5 text-[10px] font-semibold text-pearl">
                {tag}
              </span>
            )}
          </div>
          {thumbStrip.length > 1 && (
            <div className="mb-2.5 flex flex-wrap gap-1.5">
              {thumbStrip.map((src, i) => (
                <button
                  key={`${src.slice(0, 32)}-${i}`}
                  type="button"
                  onClick={() => setActivePreviewSrc(src)}
                  className={cn(
                    "h-8 w-8 overflow-hidden rounded-lg border-2 bg-[#faf6ef] p-0.5 transition",
                    realCoverSrc === src ? "border-gold" : "border-border hover:border-gold/60",
                  )}
                  title="Preview this photo"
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
          <p className="text-[10px] font-semibold uppercase tracking-wider text-muted-foreground">
            {activeCatName}
            {resolvedSubcategory ? ` · ${resolvedSubcategory}` : ""}
          </p>
          <p className="mt-0.5 line-clamp-1 text-sm font-semibold text-foreground">
            {name || "Untitled Product"}
          </p>
          {previewColors.length > 0 && (
            <div className="mt-1.5 flex items-center gap-1.5">
              {previewColors.slice(0, 6).map((c) => (
                <span
                  key={c}
                  title={c}
                  className="h-3 w-3 rounded-full border border-black/15"
                  style={{ backgroundColor: COLOR_HEX[c] ?? "#d4d4d8" }}
                />
              ))}
              {previewColors.length > 6 && (
                <span className="text-[10px] text-muted-foreground">
                  +{previewColors.length - 6}
                </span>
              )}
            </div>
          )}
          <p className="mt-1.5 font-display text-2xl text-foreground">
            {maxP > minP ? `${inr(minP)} – ${inr(maxP)}` : inr(minP)}
          </p>
          <p className="mt-1 text-[11px] text-muted-foreground">
            Stock: <b className="text-foreground">{totalStock}</b> · {1 + variants.length} option(s)
          </p>

          <div className="mt-3.5 border-t border-border/60 pt-3">
            <div className="mb-1.5 flex items-center justify-between text-[10px] font-semibold uppercase tracking-wider">
              <span className="text-muted-foreground">
                {mode === "admin" ? "Ready" : "QA Ready"}
              </span>
              <span className="text-gold-deep">{readyCount}/4</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
              <div
                className="h-full rounded-full bg-gold-gradient transition-all duration-300"
                style={{ width: `${(readyCount / 4) * 100}%` }}
              />
            </div>
          </div>
        </div>

        <button
          type="button"
          disabled={submitting}
          onClick={() => void submitProduct()}
          className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-gold-gradient py-3 text-sm font-bold text-navy shadow-gold transition hover:opacity-95 disabled:opacity-50"
        >
          <Sparkles className="h-4 w-4" />
          {submitLabel}
        </button>
      </div>
    </form>
  );
}
