import type { demoOrders } from "./demo";
import { commissionFor, type CommissionSettings } from "./pricing";
import type { Order } from "./store";

export type DemoOrder = (typeof demoOrders)[number];

export type IncomeTimeframe =
  | "daily"
  | "weekly"
  | "monthly"
  | "quarterly"
  | "halfYear"
  | "yearly"
  | "custom";

export type DailyBucket = {
  date: string; // YYYY-MM-DD
  gmv: number;
  income: number;
  orders: number;
};

export type ChartPoint = {
  label: string;
  income: number;
  gmv: number;
  orders: number;
};

export type IncomeAnalyticsResult = {
  points: ChartPoint[];
  totalIncome: number;
  totalGmv: number;
  totalOrders: number;
  avgDailyIncome: number;
  rangeDays: number;
};

const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

export function toIsoDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, "0");
  const day = String(d.getDate()).padStart(2, "0");
  return `${y}-${m}-${day}`;
}

function parseIsoDate(s: string): Date {
  const parts = s.split("-").map(Number);
  return new Date(parts[0] || 2026, (parts[1] || 1) - 1, parts[2] || 1);
}

function addDays(d: Date, days: number): Date {
  const next = new Date(d.getFullYear(), d.getMonth(), d.getDate() + days);
  return next;
}

function formatDayLabel(iso: string): string {
  const d = parseIsoDate(iso);
  return `${d.getDate()} ${MONTHS[d.getMonth()] ?? ""}`;
}

/**
 * Builds daily revenue & income buckets from DB records or merges local + demo orders when offline.
 */
export function resolveDailySeries(
  dbDaily: DailyBucket[],
  localOrders: Order[],
  demoOrders: DemoOrder[],
  commission: CommissionSettings,
  now = new Date(),
): DailyBucket[] {
  if (dbDaily.length > 0) {
    return [...dbDaily].sort((a, b) => a.date.localeCompare(b.date));
  }

  const todayIso = toIsoDate(now);
  const map = new Map<string, DailyBucket>();

  const pushBucket = (date: string, gmv: number, income: number) => {
    const cur = map.get(date) ?? { date, gmv: 0, income: 0, orders: 0 };
    cur.gmv += gmv;
    cur.income += income;
    cur.orders += 1;
    map.set(date, cur);
  };

  // Place demo orders across recent days relative to today so all filters reflect meaningful data offline
  demoOrders
    .filter((o) => o.status !== "Cancelled")
    .forEach((o, idx) => {
      const daysAgo = idx === 0 ? 0 : idx * 4;
      const dateIso = toIsoDate(addDays(now, -daysAgo));
      const { commission: inc } = commissionFor(commission, o.vendorId, o.category, o.amount);
      pushBucket(dateIso, o.amount, inc);
    });

  // Add real customer checkout orders from the active local store on their order date (defaults to today)
  localOrders
    .filter((o) => o.status !== "Delivered" || true)
    .forEach((o) => {
      const dateIso = /^\d{4}-\d{2}-\d{2}$/.test(o.date) ? o.date : todayIso;
      const { commission: inc } = commissionFor(commission, "nexora", "general", o.total);
      pushBucket(dateIso, o.total, inc);
    });

  return [...map.values()].sort((a, b) => a.date.localeCompare(b.date));
}

/**
 * Aggregates daily revenue/income buckets into Daily, Weekly, Monthly,
 * Quarterly, 6-Month, Yearly, or Custom date-range chart points & totals.
 */
export function aggregateIncomeByTimeframe(
  series: DailyBucket[],
  timeframe: IncomeTimeframe,
  customStart?: string,
  customEnd?: string,
  now = new Date(),
): IncomeAnalyticsResult {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const todayIso = toIsoDate(today);
  const byDate = new Map<string, DailyBucket>();
  for (const row of series) {
    const existing = byDate.get(row.date);
    if (existing) {
      existing.gmv += row.gmv;
      existing.income += row.income;
      existing.orders += row.orders;
    } else {
      byDate.set(row.date, { ...row });
    }
  }

  let startDate: Date;
  let endDate = today;

  switch (timeframe) {
    case "daily":
      startDate = addDays(today, -13);
      break;
    case "weekly":
      startDate = addDays(today, -7 * 11);
      break;
    case "monthly":
      startDate = new Date(today.getFullYear(), today.getMonth() - 11, 1);
      break;
    case "quarterly":
      startDate = new Date(today.getFullYear(), today.getMonth() - 21, 1);
      break;
    case "halfYear":
      startDate = new Date(today.getFullYear() - 2, 0, 1);
      break;
    case "yearly":
      startDate = new Date(today.getFullYear() - 4, 0, 1);
      break;
    case "custom": {
      const s = customStart ? parseIsoDate(customStart) : addDays(today, -29);
      const e = customEnd ? parseIsoDate(customEnd) : today;
      startDate = s <= e ? s : e;
      endDate = s <= e ? e : s;
      break;
    }
  }

  const startIso = toIsoDate(startDate);
  const endIso = toIsoDate(endDate);
  const filtered = series.filter((r) => r.date >= startIso && r.date <= endIso);
  const rangeDays = Math.max(
    1,
    Math.round((endDate.getTime() - startDate.getTime()) / (1000 * 60 * 60 * 24)) + 1,
  );

  const points: ChartPoint[] = [];

  // Choose effective grouping mode (Custom auto-scales grouping based on span length)
  const effectiveMode: IncomeTimeframe =
    timeframe === "custom"
      ? rangeDays <= 45
        ? "daily"
        : rangeDays <= 180
          ? "weekly"
          : "monthly"
      : timeframe;

  if (effectiveMode === "daily") {
    for (let i = 0; i < rangeDays; i++) {
      const iso = toIsoDate(addDays(startDate, i));
      const row = byDate.get(iso);
      points.push({
        label: iso === todayIso ? "Today" : formatDayLabel(iso),
        income: row?.income ?? 0,
        gmv: row?.gmv ?? 0,
        orders: row?.orders ?? 0,
      });
    }
  } else if (effectiveMode === "weekly") {
    const bucketMap = new Map<string, ChartPoint>();
    for (let i = 0; i < rangeDays; i++) {
      const d = addDays(startDate, i);
      const dayOfWeek = (d.getDay() + 6) % 7; // Monday = 0
      const weekStart = addDays(d, -dayOfWeek);
      const wkKey = toIsoDate(weekStart);
      if (!bucketMap.has(wkKey)) {
        bucketMap.set(wkKey, {
          label: formatDayLabel(wkKey),
          income: 0,
          gmv: 0,
          orders: 0,
        });
      }
      const row = byDate.get(toIsoDate(d));
      if (row) {
        const pt = bucketMap.get(wkKey)!;
        pt.income += row.income;
        pt.gmv += row.gmv;
        pt.orders += row.orders;
      }
    }
    points.push(...bucketMap.values());
  } else if (effectiveMode === "monthly") {
    const bucketMap = new Map<string, ChartPoint>();
    const cursor = new Date(startDate.getFullYear(), startDate.getMonth(), 1);
    while (cursor <= endDate) {
      const key = `${cursor.getFullYear()}-${String(cursor.getMonth() + 1).padStart(2, "0")}`;
      bucketMap.set(key, {
        label: `${MONTHS[cursor.getMonth()] ?? ""} '${String(cursor.getFullYear()).slice(-2)}`,
        income: 0,
        gmv: 0,
        orders: 0,
      });
      cursor.setMonth(cursor.getMonth() + 1);
    }
    for (const row of filtered) {
      const key = row.date.slice(0, 7);
      const pt = bucketMap.get(key);
      if (pt) {
        pt.income += row.income;
        pt.gmv += row.gmv;
        pt.orders += row.orders;
      }
    }
    points.push(...bucketMap.values());
  } else if (effectiveMode === "quarterly") {
    const bucketMap = new Map<string, ChartPoint>();
    const cursor = new Date(startDate.getFullYear(), Math.floor(startDate.getMonth() / 3) * 3, 1);
    while (cursor <= endDate) {
      const q = Math.floor(cursor.getMonth() / 3) + 1;
      const key = `${cursor.getFullYear()}-Q${q}`;
      bucketMap.set(key, {
        label: `Q${q} ${cursor.getFullYear()}`,
        income: 0,
        gmv: 0,
        orders: 0,
      });
      cursor.setMonth(cursor.getMonth() + 3);
    }
    for (const row of filtered) {
      const d = parseIsoDate(row.date);
      const q = Math.floor(d.getMonth() / 3) + 1;
      const key = `${d.getFullYear()}-Q${q}`;
      const pt = bucketMap.get(key);
      if (pt) {
        pt.income += row.income;
        pt.gmv += row.gmv;
        pt.orders += row.orders;
      }
    }
    points.push(...bucketMap.values());
  } else if (effectiveMode === "halfYear") {
    const bucketMap = new Map<string, ChartPoint>();
    const cursor = new Date(startDate.getFullYear(), startDate.getMonth() < 6 ? 0 : 6, 1);
    while (cursor <= endDate) {
      const half = cursor.getMonth() < 6 ? 1 : 2;
      const key = `${cursor.getFullYear()}-H${half}`;
      bucketMap.set(key, {
        label: `H${half} ${cursor.getFullYear()} (${half === 1 ? "Jan-Jun" : "Jul-Dec"})`,
        income: 0,
        gmv: 0,
        orders: 0,
      });
      cursor.setMonth(cursor.getMonth() + 6);
    }
    for (const row of filtered) {
      const d = parseIsoDate(row.date);
      const half = d.getMonth() < 6 ? 1 : 2;
      const key = `${d.getFullYear()}-H${half}`;
      const pt = bucketMap.get(key);
      if (pt) {
        pt.income += row.income;
        pt.gmv += row.gmv;
        pt.orders += row.orders;
      }
    }
    points.push(...bucketMap.values());
  } else {
    const bucketMap = new Map<string, ChartPoint>();
    for (let y = startDate.getFullYear(); y <= endDate.getFullYear(); y++) {
      const key = String(y);
      bucketMap.set(key, { label: key, income: 0, gmv: 0, orders: 0 });
    }
    for (const row of filtered) {
      const key = row.date.slice(0, 4);
      const pt = bucketMap.get(key);
      if (pt) {
        pt.income += row.income;
        pt.gmv += row.gmv;
        pt.orders += row.orders;
      }
    }
    points.push(...bucketMap.values());
  }

  const totalIncome = filtered.reduce((acc, r) => acc + r.income, 0);
  const totalGmv = filtered.reduce((acc, r) => acc + r.gmv, 0);
  const totalOrders = filtered.reduce((acc, r) => acc + r.orders, 0);

  return {
    points,
    totalIncome,
    totalGmv,
    totalOrders,
    avgDailyIncome: Math.round(totalIncome / rangeDays),
    rangeDays,
  };
}

export type VendorGrowthRange = "lastWeek" | "month" | "quarter" | "sixMonth" | "year";

export type VendorGrowthPoint = {
  label: string;
  sales: number;
  netIncome: number;
  orders: number;
};

export function buildVendorGrowthSeries(
  orders: { date: string; amount: number; payable: number; status: string }[],
  range: VendorGrowthRange,
  now = new Date(),
): {
  points: VendorGrowthPoint[];
  totalSales: number;
  totalNetIncome: number;
  totalOrders: number;
} {
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const valid = orders.filter((o) => o.status !== "Cancelled");

  const byDate = new Map<string, { sales: number; netIncome: number; orders: number }>();
  for (const o of valid) {
    const cur = byDate.get(o.date) ?? { sales: 0, netIncome: 0, orders: 0 };
    cur.sales += o.amount;
    cur.netIncome += o.payable;
    cur.orders += 1;
    byDate.set(o.date, cur);
  }

  const points: VendorGrowthPoint[] = [];
  let startDate = today;

  if (range === "lastWeek" || range === "month") {
    const days = range === "lastWeek" ? 7 : 30;
    startDate = addDays(today, -(days - 1));
    for (let i = 0; i < days; i++) {
      const d = addDays(startDate, i);
      const iso = toIsoDate(d);
      const b = byDate.get(iso);
      points.push({
        label: formatDayLabel(iso),
        sales: b?.sales ?? 0,
        netIncome: b?.netIncome ?? 0,
        orders: b?.orders ?? 0,
      });
    }
  } else {
    const monthsCount = range === "quarter" ? 3 : range === "sixMonth" ? 6 : 12;
    startDate = new Date(today.getFullYear(), today.getMonth() - (monthsCount - 1), 1);
    const monthBuckets = new Map<string, VendorGrowthPoint>();
    for (let i = 0; i < monthsCount; i++) {
      const d = new Date(today.getFullYear(), today.getMonth() - (monthsCount - 1 - i), 1);
      const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}`;
      monthBuckets.set(key, {
        label: `${MONTHS[d.getMonth()]} '${String(d.getFullYear()).slice(-2)}`,
        sales: 0,
        netIncome: 0,
        orders: 0,
      });
    }
    for (const [iso, val] of byDate.entries()) {
      const dt = parseIsoDate(iso);
      if (dt < startDate || dt > today) continue;
      const key = iso.slice(0, 7);
      const pt = monthBuckets.get(key);
      if (pt) {
        pt.sales += val.sales;
        pt.netIncome += val.netIncome;
        pt.orders += val.orders;
      }
    }
    points.push(...monthBuckets.values());
  }

  const startIso = toIsoDate(startDate);
  const endIso = toIsoDate(today);
  let totalSales = 0;
  let totalNetIncome = 0;
  let totalOrders = 0;
  for (const [iso, val] of byDate.entries()) {
    if (iso >= startIso && iso <= endIso) {
      totalSales += val.sales;
      totalNetIncome += val.netIncome;
      totalOrders += val.orders;
    }
  }

  return { points, totalSales, totalNetIncome, totalOrders };
}
