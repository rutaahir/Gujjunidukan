export const COUPONS: Record<string, { pct: number; min: number; label: string }> = {
  NEXORA10: { pct: 10, min: 0, label: "10% off your order" },
  LUXE20: { pct: 20, min: 20000, label: "20% off orders above ₹20,000" },
};
export const FREE_SHIPPING_MIN = 999;
export const SHIPPING_FEE = 99;
export const EXPRESS_FEE = 249;

export function cartTotals(
  subtotal: number,
  coupon: string | null,
  method: "standard" | "express" = "standard",
) {
  const c = coupon ? COUPONS[coupon] : undefined;
  const discount = c && subtotal >= c.min ? Math.round((subtotal * c.pct) / 100) : 0;
  const after = subtotal - discount;
  const shipping =
    subtotal === 0
      ? 0
      : method === "express"
        ? EXPRESS_FEE
        : after >= FREE_SHIPPING_MIN
          ? 0
          : SHIPPING_FEE;
  return { subtotal, discount, shipping, total: after + shipping };
}

export type CommissionSettings = {
  defaultRate: number;
  vendorRates: Record<string, number>;
  categoryRates: Record<string, number>;
};

/** Vendor-specific rate wins over category rate, which wins over the default. Owner sales pay no commission. */
export function commissionRate(s: CommissionSettings, vendorId: string, category: string) {
  if (vendorId === "nexora") return 0;
  return s.vendorRates[vendorId] ?? s.categoryRates[category] ?? s.defaultRate;
}
export function commissionFor(
  s: CommissionSettings,
  vendorId: string,
  category: string,
  amount: number,
) {
  const rate = commissionRate(s, vendorId, category);
  const commission = Math.round((amount * rate) / 100);
  return { rate, commission, payable: amount - commission };
}

export type ExtraProductTier = {
  minQty: number;
  maxQty: number | null;
  pricePerProduct: number;
};

/**
 * Calculates the volume-based flat tier cost for adding `extraCount` product slots.
 * The matching tier for `extraCount` sets the per-product rate applied to all `extraCount` slots.
 */
export function calculateExtraProductSlotsPrice(
  extraCount: number,
  tiers: ExtraProductTier[],
  _currentSlotCount = 5,
): {
  totalCost: number;
  breakdown: { rangeLabel: string; count: number; unitPrice: number; subtotal: number }[];
} {
  const count = Math.max(0, Math.floor(extraCount));
  if (count === 0 || tiers.length === 0) {
    return { totalCost: 0, breakdown: [] };
  }

  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  const matched =
    count < sorted[0]!.minQty
      ? sorted[0]!
      : (sorted.find((t) => count >= t.minQty && (t.maxQty === null || count <= t.maxQty)) ??
        sorted[sorted.length - 1]!);

  const rangeLabel =
    matched.maxQty === null ? `${matched.minQty}+` : `${matched.minQty}–${matched.maxQty}`;
  const totalCost = count * matched.pricePerProduct;

  return {
    totalCost,
    breakdown: [
      {
        rangeLabel,
        count,
        unitPrice: matched.pricePerProduct,
        subtotal: totalCost,
      },
    ],
  };
}

export type CategoryBannerMode = "none" | "single" | "multiple";

export type PlanBannerPricingConfig = {
  allowHomeBanner: boolean;
  homeBannerPrice: number;
  allowCategoryBanner: boolean;
  categoryBannerSinglePrice: number;
  categoryBannerMultiPrice: number;
};

export type BannerAddonSelection = {
  includeHomeBanner: boolean;
  categoryBannerMode: CategoryBannerMode;
};

/**
 * Calculates total plan checkout payable including optional Homepage and Category Page banner add-ons.
 */
export function calculatePlanTotalWithBanners(
  basePlanPrice: number,
  config: PlanBannerPricingConfig,
  selection: BannerAddonSelection,
): {
  basePrice: number;
  homeBannerFee: number;
  categoryBannerFee: number;
  bannerTotalFee: number;
  totalPayable: number;
} {
  const basePrice = Math.max(0, Number(basePlanPrice) || 0);
  const homeBannerFee =
    config.allowHomeBanner && selection.includeHomeBanner
      ? Math.max(0, Number(config.homeBannerPrice) || 0)
      : 0;

  let categoryBannerFee = 0;
  if (config.allowCategoryBanner) {
    if (selection.categoryBannerMode === "single") {
      categoryBannerFee = Math.max(0, Number(config.categoryBannerSinglePrice) || 0);
    } else if (selection.categoryBannerMode === "multiple") {
      categoryBannerFee = Math.max(0, Number(config.categoryBannerMultiPrice) || 0);
    }
  }

  const bannerTotalFee = homeBannerFee + categoryBannerFee;
  return {
    basePrice,
    homeBannerFee,
    categoryBannerFee,
    bannerTotalFee,
    totalPayable: basePrice + bannerTotalFee,
  };
}

/**
 * Computes fixed-billing-cycle renewal days (late days after expiry are deducted from the new cycle).
 */
export function calculateRenewalPreview(
  currentExpiresAt: string | null | undefined,
  durationDays: number,
  nowMs = Date.now(),
): {
  isCurrentlyExpired: boolean;
  lateDays: number;
  daysGained: number;
  newTotalDaysLeft: number;
  newExpiresAtMs: number;
} {
  const safeDuration = Math.max(1, Math.floor(Number(durationDays) || 30));
  const dayMs = 24 * 60 * 60 * 1000;
  const cycleMs = safeDuration * dayMs;

  if (!currentExpiresAt) {
    return {
      isCurrentlyExpired: false,
      lateDays: 0,
      daysGained: safeDuration,
      newTotalDaysLeft: safeDuration,
      newExpiresAtMs: nowMs + cycleMs,
    };
  }

  const normalized = currentExpiresAt.includes(" ") && !currentExpiresAt.includes("T")
    ? currentExpiresAt.replace(" ", "T")
    : currentExpiresAt;
  const prevExpMs = new Date(normalized).getTime();

  if (Number.isNaN(prevExpMs)) {
    return {
      isCurrentlyExpired: false,
      lateDays: 0,
      daysGained: safeDuration,
      newTotalDaysLeft: safeDuration,
      newExpiresAtMs: nowMs + cycleMs,
    };
  }

  const isCurrentlyExpired = prevExpMs <= nowMs;
  const lateDays = isCurrentlyExpired ? Math.max(0, Math.floor((nowMs - prevExpMs) / dayMs)) : 0;

  let cycleEnd = prevExpMs + cycleMs;
  while (cycleEnd <= nowMs) {
    cycleEnd += cycleMs;
  }

  const newTotalDaysLeft = Math.max(0, Math.ceil((cycleEnd - nowMs) / dayMs));
  const daysGained = isCurrentlyExpired ? newTotalDaysLeft : safeDuration;

  return {
    isCurrentlyExpired,
    lateDays,
    daysGained,
    newTotalDaysLeft,
    newExpiresAtMs: cycleEnd,
  };
}
