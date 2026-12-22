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
 * Calculates the tiered cost for adding `extraCount` product slots on top of `currentSlotCount`.
 * Each added slot (currentSlotCount + 1 .. currentSlotCount + extraCount) is priced by the matching tier.
 */
export function calculateExtraProductSlotsPrice(
  extraCount: number,
  tiers: ExtraProductTier[],
  currentSlotCount = 5,
): {
  totalCost: number;
  breakdown: { rangeLabel: string; count: number; unitPrice: number; subtotal: number }[];
} {
  const count = Math.max(0, Math.floor(extraCount));
  if (count === 0 || tiers.length === 0) {
    return { totalCost: 0, breakdown: [] };
  }

  const sorted = [...tiers].sort((a, b) => a.minQty - b.minQty);
  const bucketMap = new Map<string, { rangeLabel: string; count: number; unitPrice: number; subtotal: number }>();
  let totalCost = 0;

  for (let i = 1; i <= count; i++) {
    const slotNum = currentSlotCount + i;
    const matched =
      sorted.find((t) => slotNum >= t.minQty && (t.maxQty === null || slotNum <= t.maxQty)) ??
      sorted[sorted.length - 1]!;
    const key = `${matched.minQty}-${matched.maxQty ?? "plus"}`;
    const rangeLabel = matched.maxQty === null ? `${matched.minQty}+` : `${matched.minQty}–${matched.maxQty}`;
    const existing = bucketMap.get(key) ?? {
      rangeLabel,
      count: 0,
      unitPrice: matched.pricePerProduct,
      subtotal: 0,
    };
    existing.count += 1;
    existing.subtotal += matched.pricePerProduct;
    bucketMap.set(key, existing);
    totalCost += matched.pricePerProduct;
  }

  return { totalCost, breakdown: Array.from(bucketMap.values()) };
}
