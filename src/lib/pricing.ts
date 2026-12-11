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
