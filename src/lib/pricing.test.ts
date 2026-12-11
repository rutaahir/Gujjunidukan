import { describe, expect, it } from "vitest";
import { cartTotals, commissionFor } from "./pricing";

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
