import { describe, expect, it } from "vitest";
import { aggregateIncomeByTimeframe, type DailyBucket } from "./admin-analytics";

describe("admin-analytics timeframe aggregation", () => {
  const sample: DailyBucket[] = [
    { date: "2026-12-21", gmv: 20000, income: 2000, orders: 2 },
    { date: "2026-12-20", gmv: 10000, income: 1000, orders: 1 },
    { date: "2026-11-15", gmv: 50000, income: 5000, orders: 4 },
    { date: "2026-08-10", gmv: 30000, income: 3000, orders: 3 },
    { date: "2025-12-01", gmv: 40000, income: 4000, orders: 2 },
  ];
  const refNow = new Date(2026, 11, 21); // 2026-12-21

  it("computes daily series for the last 14 days including Today", () => {
    const res = aggregateIncomeByTimeframe(sample, "daily", undefined, undefined, refNow);
    expect(res.points).toHaveLength(14);
    expect(res.points[res.points.length - 1]?.label).toBe("Today");
    expect(res.totalIncome).toBe(3000);
    expect(res.totalGmv).toBe(30000);
    expect(res.totalOrders).toBe(3);
  });

  it("aggregates weekly, monthly, quarterly, half-year, and yearly views", () => {
    const monthly = aggregateIncomeByTimeframe(sample, "monthly", undefined, undefined, refNow);
    expect(monthly.points).toHaveLength(12);
    // Jan 2026 - Dec 2026 (excludes 2025-12-01 = 4000)
    expect(monthly.totalIncome).toBe(11000);

    const quarterly = aggregateIncomeByTimeframe(sample, "quarterly", undefined, undefined, refNow);
    expect(quarterly.totalIncome).toBe(15000);

    const halfYear = aggregateIncomeByTimeframe(sample, "halfYear", undefined, undefined, refNow);
    expect(halfYear.totalIncome).toBe(15000);

    const yearly = aggregateIncomeByTimeframe(sample, "yearly", undefined, undefined, refNow);
    expect(yearly.totalIncome).toBe(15000);
  });

  it("filters accurately by custom start/end date range", () => {
    const res = aggregateIncomeByTimeframe(sample, "custom", "2026-12-01", "2026-12-21", refNow);
    expect(res.rangeDays).toBe(21);
    expect(res.totalIncome).toBe(3000);
    expect(res.totalOrders).toBe(3);
  });
});
