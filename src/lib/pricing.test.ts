import { describe, expect, it } from "vitest";
import {
  calculateExtraProductSlotsPrice,
  calculatePlanTotalWithBanners,
  calculateRenewalPreview,
  cartTotals,
  commissionFor,
} from "./pricing";

describe("cart totals", () => {
  it("charges ₹99 shipping below ₹999", () => expect(cartTotals(500, null).total).toBe(599));
  it("ships free at ₹999+", () => expect(cartTotals(1000, null).shipping).toBe(0));
  it("NEXORA10 takes 10%", () => expect(cartTotals(10000, "NEXORA10").discount).toBe(1000));
  it("LUXE20 needs ₹20,000", () => {
    expect(cartTotals(19999, "LUXE20").discount).toBe(0);
    expect(cartTotals(20000, "LUXE20").discount).toBe(4000);
  });
});

describe("commission", () => {
  const s = {
    defaultRate: 10,
    vendorRates: { "maison-elle": 15 },
    categoryRates: { electronics: 6 },
  };
  it("vendor rate beats category", () =>
    expect(commissionFor(s, "maison-elle", "electronics", 1000).commission).toBe(150));
  it("category rate beats default", () =>
    expect(commissionFor(s, "aurum-tech", "electronics", 1000).commission).toBe(60));
  it("default applies otherwise", () =>
    expect(commissionFor(s, "glow-lab", "beauty", 1000).payable).toBe(900));
  it("owner pays none", () =>
    expect(commissionFor(s, "nexora", "fashion", 1000).commission).toBe(0));
});

describe("extra product slot tier pricing", () => {
  const tiers = [
    { minQty: 6, maxQty: 10, pricePerProduct: 5 },
    { minQty: 11, maxQty: 50, pricePerProduct: 4 },
    { minQty: 51, maxQty: null, pricePerProduct: 3 },
  ];
  it("prices 5 extra slots at ₹5 each (flat tier)", () => {
    const res = calculateExtraProductSlotsPrice(5, tiers, 5);
    expect(res.totalCost).toBe(25);
    expect(res.breakdown).toHaveLength(1);
    expect(res.breakdown[0]?.unitPrice).toBe(5);
  });
  it("prices all 50 extra slots at ₹4 each when selecting 50 (11-50 tier)", () => {
    const res = calculateExtraProductSlotsPrice(50, tiers, 5);
    expect(res.totalCost).toBe(200);
    expect(res.breakdown).toHaveLength(1);
    expect(res.breakdown[0]?.unitPrice).toBe(4);
  });
  it("prices all 60 extra slots at ₹3 each when selecting 60 (51+ tier)", () => {
    const res = calculateExtraProductSlotsPrice(60, tiers, 5);
    expect(res.totalCost).toBe(180);
    expect(res.breakdown).toHaveLength(1);
    expect(res.breakdown[0]?.unitPrice).toBe(3);
  });
});

describe("seller plan banner add-on pricing", () => {
  const cfg = {
    allowHomeBanner: true,
    homeBannerPrice: 200,
    allowCategoryBanner: true,
    categoryBannerSinglePrice: 150,
    categoryBannerMultiPrice: 300,
  };
  it("charges only base price when no banners selected", () => {
    const res = calculatePlanTotalWithBanners(100, cfg, {
      includeHomeBanner: false,
      categoryBannerMode: "none",
    });
    expect(res.totalPayable).toBe(100);
    expect(res.bannerTotalFee).toBe(0);
  });
  it("adds homepage banner + multiple category banner fees", () => {
    const res = calculatePlanTotalWithBanners(500, cfg, {
      includeHomeBanner: true,
      categoryBannerMode: "multiple",
    });
    expect(res.homeBannerFee).toBe(200);
    expect(res.categoryBannerFee).toBe(300);
    expect(res.totalPayable).toBe(1000);
  });
});

describe("fixed billing cycle renewal preview", () => {
  const dayMs = 24 * 60 * 60 * 1000;
  const now = new Date("2026-12-23T12:00:00Z").getTime();

  it("deducts late days when renewing an expired plan", () => {
    const expired5DaysAgo = new Date(now - 5 * dayMs).toISOString();
    const res = calculateRenewalPreview(expired5DaysAgo, 30, now);
    expect(res.isCurrentlyExpired).toBe(true);
    expect(res.lateDays).toBe(5);
    expect(res.daysGained).toBe(25);
    expect(res.newTotalDaysLeft).toBe(25);
  });

  it("adds full duration when renewing an active plan", () => {
    const expiresIn10Days = new Date(now + 10 * dayMs).toISOString();
    const res = calculateRenewalPreview(expiresIn10Days, 30, now);
    expect(res.isCurrentlyExpired).toBe(false);
    expect(res.lateDays).toBe(0);
    expect(res.daysGained).toBe(30);
    expect(res.newTotalDaysLeft).toBe(40);
  });
});
