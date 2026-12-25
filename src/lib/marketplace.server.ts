import { query } from "./db.server";
import type { Product, ProductPaymentMode, ProductVariant, Vendor, CategoryId } from "./data";
import { img, resolveImg } from "./images";
import bcrypt from "bcryptjs";
import type { RowDataPacket, ResultSetHeader } from "mysql2/promise";

interface DbProductRow extends RowDataPacket {
  id: string;
  vendor_id: string;
  vendor_name: string;
  vendor_slug: string;
  category_id: string;
  name: string;
  brand: string;
  description: string;
  specs: string | Record<string, string> | null;
  tag: string | null;
  rating: number;
  reviews_count: number;
  sku_id: string;
  sku_code: string;
  color: string | null;
  size: string | null;
  price: number;
  mrp: number;
  stock_quantity: number;
  image: string | null;
}

interface DbVendorRow extends RowDataPacket {
  id: string;
  name: string;
  slug: string;
  tagline: string | null;
  story: string | null;
  cover_image: string | null;
  logo_image: string | null;
  city: string;
  rating: number;
  followers_count: number;
  is_official: number;
  is_verified: number;
  commission_rate: number | null;
  status: "pending" | "approved" | "suspended";
}

let mediaColumnsEnsured = false;
async function ensureMediaColumns(): Promise<void> {
  if (mediaColumnsEnsured) return;
  try {
    await query<ResultSetHeader>(`ALTER TABLE categories MODIFY COLUMN image MEDIUMTEXT`);
    await query<ResultSetHeader>(`ALTER TABLE product_skus MODIFY COLUMN image MEDIUMTEXT`);
    await query<ResultSetHeader>(`ALTER TABLE product_images MODIFY COLUMN url MEDIUMTEXT NOT NULL`);
    mediaColumnsEnsured = true;
  } catch {
    // ignore if user lacks ALTER privilege
  }
}

let gujjuCashSchemaEnsured = false;
export async function ensureGujjuCashSchema(): Promise<void> {
  if (gujjuCashSchemaEnsured) return;
  try {
    for (const sql of [
      `ALTER TABLE products ADD COLUMN gujju_cash_earn INT NOT NULL DEFAULT 0`,
      `ALTER TABLE products ADD COLUMN gujju_cash_price INT NOT NULL DEFAULT 0`,
      `ALTER TABLE users ADD COLUMN gujju_cash INT NOT NULL DEFAULT 0`,
      `ALTER TABLE orders MODIFY COLUMN payment_method VARCHAR(32) NOT NULL DEFAULT 'card'`,
      `ALTER TABLE orders ADD COLUMN gujju_cash_used INT NOT NULL DEFAULT 0`,
      `ALTER TABLE orders ADD COLUMN gujju_cash_earned INT NOT NULL DEFAULT 0`,
    ]) {
      await query<ResultSetHeader>(sql).catch(() => {});
    }
    await query<ResultSetHeader>(`
      CREATE TABLE IF NOT EXISTS gujju_cash_transactions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        user_id VARCHAR(64) NOT NULL,
        order_id VARCHAR(64) NULL,
        type ENUM('earn', 'redeem', 'admin_adjust') NOT NULL,
        amount INT NOT NULL,
        description VARCHAR(255) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_gc_user (user_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});
    gujjuCashSchemaEnsured = true;
  } catch {
    // ignore if DB offline
  }
}

let couponRulesSchemaEnsured = false;
export async function ensureCouponRulesSchema(): Promise<void> {
  if (couponRulesSchemaEnsured) return;
  try {
    for (const sql of [
      `ALTER TABLE coupons ADD COLUMN max_total_uses INT NULL`,
      `ALTER TABLE coupons ADD COLUMN used_count INT NOT NULL DEFAULT 0`,
      `ALTER TABLE coupons ADD COLUMN per_user_limit INT NOT NULL DEFAULT 1`,
      `ALTER TABLE coupons ADD COLUMN first_order_only BOOLEAN NOT NULL DEFAULT FALSE`,
      `ALTER TABLE coupons ADD COLUMN new_user_days INT NULL`,
      `ALTER TABLE coupons ADD COLUMN max_discount_amount INT NULL`,
    ]) {
      await query<ResultSetHeader>(sql).catch(() => {});
    }
    await query<ResultSetHeader>(`
      CREATE TABLE IF NOT EXISTS coupon_redemptions (
        id INT AUTO_INCREMENT PRIMARY KEY,
        coupon_code VARCHAR(50) NOT NULL,
        user_id VARCHAR(64) NOT NULL,
        order_id VARCHAR(64) NOT NULL,
        discount_amount INT NOT NULL DEFAULT 0,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_cr_code_user (coupon_code, user_id),
        UNIQUE KEY uniq_cr_order (coupon_code, order_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `).catch(() => {});
    couponRulesSchemaEnsured = true;
  } catch {
    // ignore if DB offline
  }
}

function isValidMediaUrl(url: string): boolean {
  if (!url) return false;
  if (url.startsWith("data:") && url.length <= 510) return false;
  return true;
}

function extractPaymentModesFromSpecs(rawSpecs: Record<string, string>): {
  cleanSpecs: Record<string, string>;
  paymentModes?: ProductPaymentMode[];
  whatsappNumber?: string;
} {
  const cleanSpecs: Record<string, string> = {};
  let paymentModes: ProductPaymentMode[] | undefined;
  let whatsappNumber: string | undefined;

  for (const [k, v] of Object.entries(rawSpecs)) {
    if (k === "_paymentModes" && v) {
      const parsed = v
        .split(",")
        .map((x) => x.trim())
        .filter((x): x is ProductPaymentMode => x === "online" || x === "cod" || x === "whatsapp");
      if (parsed.length > 0) paymentModes = parsed;
    } else if (k === "_whatsappNumber" && v.trim()) {
      whatsappNumber = v.trim();
    } else {
      cleanSpecs[k] = v;
    }
  }

  return {
    cleanSpecs,
    ...(paymentModes ? { paymentModes } : {}),
    ...(whatsappNumber ? { whatsappNumber } : {}),
  };
}

/**
 * Fetch products from MySQL with variant SKU aggregation
 */
export async function getDbProducts(): Promise<Product[]> {
  try {
    await ensureSellerPlansAndLogsTables();
    await ensureGujjuCashSchema();
    const rows = await query<DbProductRow[]>(`
      SELECT 
        p.id,
        p.vendor_id,
        v.name AS vendor_name,
        v.slug AS vendor_slug,
        p.category_id,
        p.name,
        p.brand,
        p.description,
        p.specs,
        p.tag,
        COALESCE(p.gujju_cash_earn, 0) AS gujju_cash_earn,
        COALESCE(p.gujju_cash_price, 0) AS gujju_cash_price,
        p.rating,
        p.reviews_count,
        s.id AS sku_id,
        s.sku_code,
        s.color,
        s.size,
        s.price,
        s.mrp,
        s.stock_quantity,
        s.image,
        s.status AS sku_status
      FROM products p
      LEFT JOIN vendors v ON p.vendor_id = v.id
      LEFT JOIN product_skus s ON p.id = s.product_id
      WHERE p.status = 'Active'
        AND (
          p.vendor_id IN ('nexora', 'nexora-official', 'gujju-official')
          OR NOT EXISTS (
            SELECT 1 FROM vendor_subscriptions vs
            WHERE vs.vendor_id COLLATE utf8mb4_unicode_ci = p.vendor_id COLLATE utf8mb4_unicode_ci
              AND vs.created_at = (
                SELECT MAX(vs2.created_at) FROM vendor_subscriptions vs2 WHERE vs2.vendor_id COLLATE utf8mb4_unicode_ci = p.vendor_id COLLATE utf8mb4_unicode_ci
              )
              AND vs.expires_at < NOW()
          )
        )
      ORDER BY p.created_at DESC, s.price ASC
    `);

    if (!rows || rows.length === 0) {
      return [];
    }

    const map = new Map<string, Product>();
    const skuEntryMap = new Map<string, ProductVariant>();

    for (const r of rows) {
      const pid = r["id"];
      let product = map.get(pid);

      if (!product) {
        const primaryImage = resolveImg(
          r["image"] || img.watch,
        );

        let parsedSpecs: Record<string, string> = {
          Brand: r["brand"] || "Nexora",
          Category: r["category_id"] || "General",
        };
        if (r["specs"]) {
          try {
            const raw = typeof r["specs"] === "string" ? JSON.parse(r["specs"]) : r["specs"];
            if (raw && typeof raw === "object") parsedSpecs = raw as Record<string, string>;
          } catch {
            // keep default specs
          }
        }

        const extracted = extractPaymentModesFromSpecs(parsedSpecs);
        product = {
          id: pid,
          name: r["name"],
          brand: r["brand"],
          vendorId: r["vendor_id"],
          category: r["category_id"] as CategoryId,
          price: Number(r["price"]) || 0,
          mrp: Number(r["mrp"]) || Number(r["price"]) || 0,
          image: primaryImage,
          rating: Number(r["rating"]) || 5.0,
          reviews: Number(r["reviews_count"]) || 0,
          description: r["description"] || "",
          stock: Number(r["stock_quantity"]) || 0,
          colors: [],
          variants: [],
          specs: extracted.cleanSpecs,
          ...(extracted.paymentModes ? { paymentModes: extracted.paymentModes } : {}),
          ...(extracted.whatsappNumber ? { whatsappNumber: extracted.whatsappNumber } : {}),
          ...(r["tag"] ? { tag: r["tag"] } : {}),
          ...(Number(r["gujju_cash_earn"]) > 0 ? { gujjuCashEarn: Number(r["gujju_cash_earn"]) } : {}),
          ...(Number(r["gujju_cash_price"]) > 0 ? { gujjuCashPrice: Number(r["gujju_cash_price"]) } : {}),
        };
        map.set(pid, product);
      }

      if (r["color"]) {
        const cleanColor = String(r["color"]).trim();
        const exists = product.colors.some((c) => c.toLowerCase() === cleanColor.toLowerCase());
        if (cleanColor && !exists) {
          product.colors.push(cleanColor);
        }
      }
      if (r["size"]) {
        if (!product.sizes) {
          product.sizes = [];
        }
        if (!product.sizes.includes(r["size"])) {
          product.sizes.push(r["size"]);
        }
      }
      if (r["sku_id"]) {
        const skuStatus = String(r["sku_status"] || "Active");
        const skuStock = Number(r["stock_quantity"]) || 0;
        const variantEntry: ProductVariant = {
          skuCode: String(r["sku_code"] || r["sku_id"]),
          ...(r["color"] ? { color: String(r["color"]) } : {}),
          ...(r["size"] ? { size: String(r["size"]) } : {}),
          price: Number(r["price"]) || product.price,
          mrp: Number(r["mrp"]) || Number(r["price"]) || product.mrp,
          stock: skuStock,
          ...(r["image"] ? { image: resolveImg(String(r["image"])) } : {}),
          available: skuStatus === "Active" && skuStock > 0,
        };
        if (!product.variants) product.variants = [];
        product.variants.push(variantEntry);
        skuEntryMap.set(String(r["sku_id"]), variantEntry);
      }
      if (Number(r["stock_quantity"]) > product.stock) {
        product.stock = Number(r["stock_quantity"]);
      }
    }

    // Attach product-level and per-SKU gallery images from product_images
    if (map.size > 0) {
      try {
        const imgRows = await query<RowDataPacket[]>(`
          SELECT product_id, sku_id, url, display_order
          FROM product_images
          ORDER BY display_order ASC, id ASC
        `);
        for (const ir of imgRows) {
          const prod = map.get(String(ir["product_id"]));
          if (!prod || !ir["url"]) continue;
          const rawUrl = String(ir["url"]);
          if (!isValidMediaUrl(rawUrl)) continue;
          const url = resolveImg(rawUrl);
          const skuId = ir["sku_id"] ? String(ir["sku_id"]) : null;
          if (!prod.images) prod.images = [];
          if (!prod.images.includes(url)) prod.images.push(url);
          if (skuId) {
            const matchedVariant = skuEntryMap.get(skuId);
            if (matchedVariant) {
              if (!matchedVariant.images) matchedVariant.images = [];
              if (!matchedVariant.images.includes(url)) matchedVariant.images.push(url);
              if (!matchedVariant.image) matchedVariant.image = url;
            }
          }
        }
      } catch {
        // ignore if gallery table read fails
      }
    }

    return Array.from(map.values());
  } catch (error) {
    console.warn(
      "[MySQL] Falling back to static products due to query error:",
      (error as Error).message,
    );
    return [];
  }
}

/**
 * Fetch a single product by ID from MySQL
 */
export async function getDbProductById(id: string): Promise<Product | null> {
  const all = await getDbProducts();
  return all.find((p) => p.id === id) || null;
}

/**
 * Fetch a single product by ID regardless of status (Draft / Active / Archived)
 * including ALL uploaded gallery images, ALL SKU variants, and ALL specs.
 * Used by Admin Product QA Inspection and Seller Edit Product.
 */
export async function getDbProductByIdAnyStatus(id: string): Promise<Product | null> {
  try {
    await ensureGujjuCashSchema();
    const rows = await query<DbProductRow[]>(
      `SELECT 
        p.id,
        p.vendor_id,
        COALESCE(v.name, p.vendor_id) AS vendor_name,
        COALESCE(v.slug, p.vendor_id) AS vendor_slug,
        p.category_id,
        p.name,
        p.brand,
        p.description,
        p.specs,
        p.tag,
        COALESCE(p.gujju_cash_earn, 0) AS gujju_cash_earn,
        COALESCE(p.gujju_cash_price, 0) AS gujju_cash_price,
        p.rating,
        p.reviews_count,
        s.id AS sku_id,
        s.sku_code,
        s.color,
        s.size,
        s.price,
        s.mrp,
        s.stock_quantity,
        s.image,
        s.status AS sku_status
      FROM products p
      LEFT JOIN vendors v ON p.vendor_id = v.id
      LEFT JOIN product_skus s ON p.id = s.product_id
      WHERE p.id = ?
      ORDER BY s.price ASC`,
      [id],
    );
    if (!rows || rows.length === 0) return null;

    const first = rows[0]!;
    let parsedSpecs: Record<string, string> = {};
    if (first["specs"]) {
      try {
        const raw = typeof first["specs"] === "string" ? JSON.parse(first["specs"]) : first["specs"];
        if (raw && typeof raw === "object") parsedSpecs = raw as Record<string, string>;
      } catch {
        parsedSpecs = {};
      }
    }

    // Fetch ALL gallery images from product_images (ordered by display_order)
    const imgRows = await query<RowDataPacket[]>(
      `SELECT sku_id, url FROM product_images WHERE product_id = ? ORDER BY display_order ASC, id ASC`,
      [id],
    ).catch(() => [] as RowDataPacket[]);

    const imgsBySku = new Map<string, string[]>();
    const allGallery: string[] = [];
    for (const ir of imgRows) {
      const url = ir["url"] ? resolveImg(String(ir["url"])) : "";
      if (!url) continue;
      if (!allGallery.includes(url)) allGallery.push(url);
      if (ir["sku_id"] != null) {
        const skKey = String(ir["sku_id"]);
        const arr = imgsBySku.get(skKey) ?? [];
        if (!arr.includes(url)) arr.push(url);
        imgsBySku.set(skKey, arr);
      }
    }

    const variants: ProductVariant[] = [];
    const colors: string[] = [];
    const sizes: string[] = [];
    let minPrice = Infinity;
    let maxMrp = 0;
    let totalStock = 0;

    for (const r of rows) {
      if (r["sku_id"] == null) continue;
      const vp = Number(r["price"]) || 0;
      const vm = Number(r["mrp"]) || vp;
      const vs = Number(r["stock_quantity"]) || 0;
      if (vp > 0 && vp < minPrice) minPrice = vp;
      if (vm > maxMrp) maxMrp = vm;
      totalStock += vs;
      const col = r["color"] ? String(r["color"]) : "";
      const sz = r["size"] ? String(r["size"]) : "";
      if (col && !colors.includes(col)) colors.push(col);
      if (sz && !sizes.includes(sz)) sizes.push(sz);

      const skuImg = r["image"] ? resolveImg(String(r["image"])) : "";
      if (skuImg && !allGallery.includes(skuImg)) allGallery.push(skuImg);
      const skuImgs = imgsBySku.get(String(r["sku_id"])) ?? (skuImg ? [skuImg] : []);

      variants.push({
        skuCode: String(r["sku_code"] || ""),
        ...(col ? { color: col } : {}),
        ...(sz ? { size: sz } : {}),
        price: vp,
        mrp: vm,
        stock: vs,
        ...(skuImg ? { image: skuImg } : {}),
        ...(skuImgs.length > 0 ? { images: skuImgs } : {}),
        available:
          String(r["sku_status"] || "Active") !== "Discontinued" &&
          String(r["sku_status"] || "Active") !== "Disabled",
      });
    }

    const extracted = extractPaymentModesFromSpecs(parsedSpecs);
    const cover = allGallery[0] || img.watch;
    return {
      id: first["id"],
      name: first["name"],
      brand: first["brand"] || "",
      vendorId: first["vendor_id"],
      category: first["category_id"] as CategoryId,
      price: minPrice === Infinity ? 0 : minPrice,
      mrp: maxMrp || (minPrice === Infinity ? 0 : minPrice),
      image: cover,
      images: allGallery.length > 0 ? allGallery : [cover],
      rating: Number(first["rating"]) || 5,
      reviews: Number(first["reviews_count"]) || 0,
      description: first["description"] || "",
      stock: totalStock,
      colors,
      ...(sizes.length > 0 ? { sizes } : {}),
      variants,
      specs: extracted.cleanSpecs,
      ...(extracted.paymentModes ? { paymentModes: extracted.paymentModes } : {}),
      ...(extracted.whatsappNumber ? { whatsappNumber: extracted.whatsappNumber } : {}),
      ...(first["tag"] ? { tag: first["tag"] } : {}),
      ...(Number(first["gujju_cash_earn"]) > 0 ? { gujjuCashEarn: Number(first["gujju_cash_earn"]) } : {}),
      ...(Number(first["gujju_cash_price"]) > 0 ? { gujjuCashPrice: Number(first["gujju_cash_price"]) } : {}),
    };
  } catch (err) {
    console.error("[MySQL] getDbProductByIdAnyStatus error:", err);
    return null;
  }
}

/**
 * Fetch vendors list from MySQL
 */
export async function getDbVendors(): Promise<Vendor[]> {
  try {
    const rows = await query<RowDataPacket[]>(`
      SELECT 
        v.id,
        v.name,
        v.slug,
        v.tagline,
        v.story,
        v.cover_image,
        v.logo_image,
        v.city,
        v.rating,
        v.followers_count,
        v.is_official,
        v.is_verified,
        v.commission_rate,
        v.status,
        u.phone
      FROM vendors v
      LEFT JOIN users u ON v.user_id = u.id
      WHERE v.status = 'approved'
      ORDER BY v.followers_count DESC
    `);

    if (!rows || rows.length === 0) {
      return [];
    }

    return rows.map((r) => ({
      id: r["id"],
      name: r["name"],
      tagline: r["tagline"] || "Verified Nexora Seller",
      story: r["story"] || "Curated products crafted with obsessive attention to detail.",
      city: r["city"] || "Ahmedabad",
      rating: Number(r["rating"]) || 5.0,
      verified: r["is_verified"] === 1,
      ...(r["is_official"] === 1 ? { owner: true } : {}),
      cover: resolveImg(r["cover_image"] || r["logo_image"] || img.hero),
      since: 2021,
      followers: Number(r["followers_count"]) || 0,
      status: "approved",
      ...(r["commission_rate"] !== null ? { commission: Number(r["commission_rate"]) } : {}),
      ...(r["phone"] ? { phone: String(r["phone"]) } : {}),
    }));
  } catch (error) {
    console.warn(
      "[MySQL] Falling back to static vendors due to query error:",
      (error as Error).message,
    );
    return [];
  }
}

export interface SellerApplicationDetails {
  businessType?: string | undefined;
  phone?: string | undefined;
  tagline?: string | undefined;
  gstin?: string | undefined;
  pan?: string | undefined;
  address?: string | undefined;
  city?: string | undefined;
  state?: string | undefined;
  pincode?: string | undefined;
  accountHolder?: string | undefined;
  bankName?: string | undefined;
  accountNumber?: string | undefined;
  ifsc?: string | undefined;
  website?: string | undefined;
  selectedPlanId?: string | undefined;
  selectedPlanName?: string | undefined;
  planPricePaid?: number | undefined;
  planPaymentRef?: string | undefined;
  includeHomeBanner?: boolean | undefined;
  categoryBannerMode?: CategoryBannerMode | undefined;
}

async function ensureSellerAppDetailsColumn(): Promise<void> {
  try {
    await query<ResultSetHeader>(
      `ALTER TABLE seller_applications ADD COLUMN details_json TEXT NULL`,
    );
  } catch {
    // Column already exists or table missing
  }
}

/**
 * Save a complete seller onboarding application into MySQL
 */
export async function saveSellerAppToDb(app: {
  storeName: string;
  ownerName: string;
  email: string;
  category?: string | undefined;
  details?: SellerApplicationDetails | undefined;
}): Promise<boolean> {
  try {
    await ensureSellerAppDetailsColumn();
    const fallbackCategory = app.category?.trim() || app.details?.businessType?.trim() || "General";
    await query<ResultSetHeader>(
      `INSERT INTO seller_applications (store_name, owner_name, email, primary_category, details_json)
       VALUES (?, ?, ?, ?, ?)`,
      [
        app.storeName.trim(),
        app.ownerName.trim(),
        app.email.trim().toLowerCase(),
        fallbackCategory,
        app.details ? JSON.stringify(app.details) : null,
      ],
    );
    return true;
  } catch (error) {
    // Fallback if details_json column isn't supported
    try {
      const fallbackCategory = app.category?.trim() || app.details?.businessType?.trim() || "General";
      await query<ResultSetHeader>(
        `INSERT INTO seller_applications (store_name, owner_name, email, primary_category)
         VALUES (?, ?, ?, ?)`,
        [app.storeName.trim(), app.ownerName.trim(), app.email.trim().toLowerCase(), fallbackCategory],
      );
      return true;
    } catch (innerError) {
      console.warn("[MySQL] saveSellerAppToDb failed:", (innerError as Error).message);
      return false;
    }
  }
}

/**
 * Save an order into MySQL orders and order_items tables with inventory decrement
 */
export async function saveOrderToDb(order: {
  id: string;
  userId?: string | undefined;
  subtotal?: number | undefined;
  discount?: number | undefined;
  shippingFee?: number | undefined;
  total: number;
  couponCode?: string | undefined;
  status: string;
  shippingMethod?: "standard" | "express" | undefined;
  paymentMethod?: "card" | "upi" | "netbanking" | "cod" | "gujju_cash" | undefined;
  gujjuCashUsed?: number | undefined;
  address: string;
  items: { id: string; qty: number; variant?: string | undefined }[];
}): Promise<{ success: boolean; gujjuCashEarned?: number; gujjuCashUsed?: number; gujjuCashBalance?: number; error?: string }> {
  try {
    await ensureGujjuCashSchema();
    const userId = order.userId || "usr_customer_1";
    const isGujjuCashPay = order.paymentMethod === "gujju_cash";
    const shippingMethod = order.shippingMethod || "standard";
    const paymentMethod = order.paymentMethod || "card";

    // Idempotency guard: prevent duplicate order items, stock decrements, or Gujju Cash double-credits
    const existingOrder = await query<RowDataPacket[]>(
      `SELECT id, COALESCE(gujju_cash_earned, 0) AS gujju_cash_earned, COALESCE(gujju_cash_used, 0) AS gujju_cash_used
       FROM orders WHERE id = ? LIMIT 1`,
      [order.id],
    );
    if (existingOrder.length > 0) {
      return {
        success: true,
        gujjuCashEarned: Number(existingOrder[0]!["gujju_cash_earned"] || 0),
        gujjuCashUsed: Number(existingOrder[0]!["gujju_cash_used"] || 0),
      };
    }

    // Resolve authoritative product SKUs, prices, stock, and Gujju Cash rules from MySQL
    const resolvedItems: {
      item: { id: string; qty: number; variant?: string | undefined };
      vendorId: string;
      prodName: string;
      skuId: string;
      hasDbSku: boolean;
      unitPrice: number;
      commissionRate: number;
      earnPerUnit: number;
      gcPricePerUnit: number;
    }[] = [];

    for (const item of order.items) {
      const prodRows = await query<RowDataPacket[]>(
        `SELECT p.name, p.vendor_id, COALESCE(p.gujju_cash_earn, 0) AS gujju_cash_earn,
                COALESCE(p.gujju_cash_price, 0) AS gujju_cash_price,
                COALESCE(v.commission_rate, c.commission_rate, 10.00) AS commission_rate,
                s.id AS sku_id, s.price, s.stock_quantity, s.color, s.size
         FROM products p
         LEFT JOIN vendors v ON p.vendor_id = v.id
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN product_skus s ON p.id = s.product_id AND s.status = 'Active'
         WHERE p.id = ?
         ORDER BY s.price ASC`,
        [item.id],
      );

      const matchedSku =
        (item.variant
          ? prodRows.find((r) => {
              const combo = [r["color"], r["size"]].filter(Boolean).join(" / ");
              return combo === item.variant || r["color"] === item.variant || r["size"] === item.variant;
            })
          : undefined) || prodRows[0];

      if (matchedSku && matchedSku["sku_id"]) {
        const availableStock = Number(matchedSku["stock_quantity"] || 0);
        if (availableStock < item.qty) {
          return {
            success: false,
            error: `"${matchedSku["name"]}" only has ${availableStock} unit(s) left in stock.`,
          };
        }
      }

      const gcPricePerUnit = Number(matchedSku?.["gujju_cash_price"] || 0);
      if (isGujjuCashPay && gcPricePerUnit <= 0) {
        return {
          success: false,
          error: `"${matchedSku?.["name"] || item.id}" cannot be purchased with Gujju Cash.`,
        };
      }

      resolvedItems.push({
        item,
        vendorId: matchedSku ? String(matchedSku["vendor_id"]) : "nexora",
        prodName: matchedSku ? String(matchedSku["name"]) : item.id,
        skuId: matchedSku && matchedSku["sku_id"] ? String(matchedSku["sku_id"]) : `sku_${item.id}`,
        hasDbSku: Boolean(matchedSku && matchedSku["sku_id"]),
        unitPrice: isGujjuCashPay
          ? 0
          : matchedSku && matchedSku["price"] != null
            ? Number(matchedSku["price"])
            : Math.round((order.subtotal || order.total) / Math.max(1, order.items.length)),
        commissionRate: matchedSku ? Number(matchedSku["commission_rate"]) : 10.0,
        earnPerUnit: Number(matchedSku?.["gujju_cash_earn"] || 0),
        gcPricePerUnit,
      });
    }

    let requiredGujjuCash = 0;
    if (isGujjuCashPay) {
      if (!order.userId || order.userId === "usr_demo_01") {
        return { success: false, error: "Please sign in with your account to pay using Gujju Cash." };
      }
      requiredGujjuCash = resolvedItems.reduce(
        (sum, r) => sum + r.gcPricePerUnit * r.item.qty,
        0,
      );
      const deductRes = await query<ResultSetHeader>(
        `UPDATE users SET gujju_cash = gujju_cash - ? WHERE id = ? AND gujju_cash >= ?`,
        [requiredGujjuCash, userId, requiredGujjuCash],
      );
      if (deductRes.affectedRows === 0) {
        const [uRow] = await query<RowDataPacket[]>(
          `SELECT COALESCE(gujju_cash, 0) AS gujju_cash FROM users WHERE id = ? LIMIT 1`,
          [userId],
        );
        const userBal = Number(uRow?.["gujju_cash"] || 0);
        return {
          success: false,
          error: `Insufficient Gujju Cash balance (${userBal.toLocaleString("en-IN")} available, ${requiredGujjuCash.toLocaleString("en-IN")} required).`,
        };
      }
    }

    // Server-authoritative subtotal, coupon discount, shipping & total
    const subtotal = isGujjuCashPay
      ? 0
      : resolvedItems.reduce((sum, r) => sum + r.unitPrice * r.item.qty, 0);

    let discount = 0;
    let appliedCoupon: string | null = null;
    if (!isGujjuCashPay && order.couponCode?.trim()) {
      const dbCoupon = await validateCouponInDb(order.couponCode.trim(), subtotal, order.userId);
      if (dbCoupon && dbCoupon.valid) {
        const rawDisc = Math.round((subtotal * dbCoupon.pct) / 100);
        discount =
          dbCoupon.maxDiscountAmount && dbCoupon.maxDiscountAmount > 0
            ? Math.min(rawDisc, dbCoupon.maxDiscountAmount)
            : rawDisc;
        appliedCoupon = dbCoupon.code;
      } else if (dbCoupon === null) {
        // Fallback only if coupons table query failed
        const fallbackMap: Record<string, { pct: number; min: number }> = {
          NEXORA10: { pct: 10, min: 0 },
          LUXE20: { pct: 20, min: 20000 },
        };
        const fb = fallbackMap[order.couponCode.trim().toUpperCase()];
        if (fb && subtotal >= fb.min) {
          discount = Math.round((subtotal * fb.pct) / 100);
          appliedCoupon = order.couponCode.trim().toUpperCase();
        }
      }
    }

    const afterDiscount = Math.max(0, subtotal - discount);
    const shippingFee = isGujjuCashPay
      ? 0
      : subtotal === 0
        ? 0
        : shippingMethod === "express"
          ? 249
          : afterDiscount >= 999
            ? 0
            : 99;
    const finalTotal = isGujjuCashPay ? 0 : afterDiscount + shippingFee;
    const paymentStatus = paymentMethod === "cod" ? "Pending" : "Paid";

    // 1. Insert into orders table
    await query<ResultSetHeader>(
      `INSERT INTO orders 
        (id, user_id, subtotal, discount, shipping_fee, total, coupon_code, status, shipping_method, payment_method, payment_status, delivery_address, gujju_cash_used, gujju_cash_earned)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0)`,
      [
        order.id,
        userId,
        subtotal,
        discount,
        shippingFee,
        finalTotal,
        appliedCoupon,
        order.status,
        shippingMethod,
        paymentMethod,
        paymentStatus,
        order.address,
        requiredGujjuCash,
      ],
    );

    let totalGujjuCashEarned = 0;
    const earnedItemsSummary: { name: string; qty: number; earned: number }[] = [];

    // 2. Insert order items & calculate vendor commissions & decrement matched SKU inventory
    for (const r of resolvedItems) {
      const itemTotal = r.unitPrice * r.item.qty;
      const commissionAmount = Math.round((itemTotal * r.commissionRate) / 100);
      const vendorPayable = itemTotal - commissionAmount;

      if (!isGujjuCashPay && r.earnPerUnit > 0) {
        const lineEarned = r.earnPerUnit * r.item.qty;
        totalGujjuCashEarned += lineEarned;
        earnedItemsSummary.push({ name: r.prodName, qty: r.item.qty, earned: lineEarned });
      }

      await query<ResultSetHeader>(
        `INSERT INTO order_items 
          (order_id, vendor_id, product_id, sku_id, product_name, variant, unit_price, quantity, commission_rate, commission_amount, vendor_payable, fulfillment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Processing')`,
        [
          order.id,
          r.vendorId,
          r.item.id,
          r.skuId,
          r.prodName,
          r.item.variant || null,
          r.unitPrice,
          r.item.qty,
          r.commissionRate,
          commissionAmount,
          vendorPayable,
        ],
      );

      // 3. Decrement inventory only for the matched SKU
      if (r.hasDbSku) {
        await query<ResultSetHeader>(
          `UPDATE product_skus 
           SET stock_quantity = GREATEST(0, stock_quantity - ?) 
           WHERE id = ?`,
          [r.item.qty, r.skuId],
        );
      }
    }

    // 3b. Record coupon usage & atomic increment
    if (appliedCoupon) {
      await ensureCouponRulesSchema();
      await query<ResultSetHeader>(
        `UPDATE coupons SET used_count = COALESCE(used_count, 0) + 1
         WHERE code = ? AND (max_total_uses IS NULL OR COALESCE(used_count, 0) < max_total_uses)`,
        [appliedCoupon],
      ).catch(() => {});
      await query<ResultSetHeader>(
        `INSERT IGNORE INTO coupon_redemptions (coupon_code, user_id, order_id, discount_amount)
         VALUES (?, ?, ?, ?)`,
        [appliedCoupon, userId, order.id, discount],
      ).catch(() => {});
    }

    // 4. Record Gujju Cash redeem or earn + send reward email
    let updatedBalance: number | undefined;
    if (isGujjuCashPay && requiredGujjuCash > 0) {
      await query<ResultSetHeader>(
        `INSERT INTO gujju_cash_transactions (user_id, order_id, type, amount, description)
         VALUES (?, ?, 'redeem', ?, ?)`,
        [userId, order.id, -requiredGujjuCash, `Redeemed for Order ${order.id}`],
      ).catch(() => {});
      const [balRow] = await query<RowDataPacket[]>(
        `SELECT COALESCE(gujju_cash, 0) AS gujju_cash FROM users WHERE id = ? LIMIT 1`,
        [userId],
      );
      updatedBalance = Number(balRow?.["gujju_cash"] || 0);
    } else if (totalGujjuCashEarned > 0 && order.userId && order.userId !== "usr_demo_01") {
      await query<ResultSetHeader>(
        `UPDATE orders SET gujju_cash_earned = ? WHERE id = ?`,
        [totalGujjuCashEarned, order.id],
      ).catch(() => {});
      await query<ResultSetHeader>(
        `UPDATE users SET gujju_cash = COALESCE(gujju_cash, 0) + ? WHERE id = ?`,
        [totalGujjuCashEarned, userId],
      );
      await query<ResultSetHeader>(
        `INSERT INTO gujju_cash_transactions (user_id, order_id, type, amount, description)
         VALUES (?, ?, 'earn', ?, ?)`,
        [userId, order.id, totalGujjuCashEarned, `Earned from Order ${order.id}`],
      ).catch(() => {});

      const [userRow] = await query<RowDataPacket[]>(
        `SELECT email, full_name, COALESCE(gujju_cash, 0) AS gujju_cash FROM users WHERE id = ? LIMIT 1`,
        [userId],
      );
      if (userRow) {
        updatedBalance = Number(userRow["gujju_cash"] || 0);
        const customerEmail = String(userRow["email"] || "").trim();
        const customerName = String(userRow["full_name"] || "Customer");
        if (customerEmail) {
          const itemsHtml = earnedItemsSummary
            .map(
              (x) =>
                `<li style="margin:4px 0;">${x.name} × ${x.qty} — <strong>+${x.earned.toLocaleString("en-IN")} Gujju Cash</strong></li>`,
            )
            .join("");
          void sendTransactionalEmail({
            to: customerEmail,
            subject: `You earned ${totalGujjuCashEarned.toLocaleString("en-IN")} Gujju Cash! — Gujju ni Dukan`,
            html: `
              <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e5e7eb;border-radius:16px;">
                <h2 style="margin:0 0 8px;color:#0d1b33;">Congratulations, ${customerName}!</h2>
                <p style="margin:0 0 16px;color:#374151;font-size:15px;">
                  You won <strong style="color:#b45309;">${totalGujjuCashEarned.toLocaleString("en-IN")} Gujju Cash</strong> on your order <strong>${order.id}</strong>!
                </p>
                <ul style="padding-left:18px;color:#374151;font-size:14px;">${itemsHtml}</ul>
                <div style="margin-top:18px;padding:14px 16px;background:#faf6ef;border-radius:12px;border:1px solid #e7be96;">
                  <div style="font-size:12px;color:#6b7280;text-transform:uppercase;letter-spacing:0.06em;">Your Updated Gujju Cash Balance</div>
                  <div style="font-size:22px;font-weight:700;color:#0d1b33;margin-top:4px;">${updatedBalance.toLocaleString("en-IN")} Gujju Cash</div>
                </div>
                <p style="margin:18px 0 0;color:#6b7280;font-size:13px;">
                  Use your Gujju Cash on Gujju ni Dukan to buy eligible products directly!
                </p>
              </div>
            `,
          });
        }
      }
    }

    return {
      success: true,
      gujjuCashEarned: totalGujjuCashEarned,
      gujjuCashUsed: requiredGujjuCash,
      ...(updatedBalance !== undefined ? { gujjuCashBalance: updatedBalance } : {}),
    };
  } catch (error) {
    console.warn("[MySQL] saveOrderToDb failed:", (error as Error).message);
    return { success: false, error: (error as Error).message };
  }
}


/**
 * ========================================================
 * VENDOR DASHBOARD SERVER OPERATIONS (MySQL)
 * ========================================================
 */

export interface VendorStats {
  grossSales: number;
  totalOrders: number;
  pendingOrders: number;
  totalProducts: number;
  platformCommission: number;
  netPayable: number;
  totalPaidOut: number;
}

export interface VendorOrderItem {
  id: string;
  orderId: string;
  customerName: string;
  customerCity: string;
  productName: string;
  variant: string | null;
  unitPrice: number;
  quantity: number;
  amount: number;
  commission: number;
  payable: number;
  awbNumber: string | null;
  courierName?: string | null;
  trackingUrl?: string | null;
  status: string;
  date: string;
}

export interface VendorProfileInfo {
  name: string;
  tagline: string;
  story: string;
  city: string;
  commissionRate: number;
}

export interface VendorMonthlyMetric {
  month: string;
  revenue: number;
  orders: number;
}

export interface VendorProductRecord {
  id: string;
  name: string;
  category: string;
  price: number;
  mrp: number;
  stock: number;
  status: string;
  skuCount: number;
  image: string | null;
}

export interface VendorPayoutRecord {
  id: string;
  amount: number;
  status: "Requested" | "Processing" | "Paid" | "Rejected";
  date: string;
  paidAt?: string | null;
  referenceId: string | null;
}

export interface VendorBankAndContactDetails {
  storeName: string;
  ownerName?: string | undefined;
  email?: string | undefined;
  phone?: string | undefined;
  city?: string | undefined;
  address?: string | undefined;
  state?: string | undefined;
  pincode?: string | undefined;
  website?: string | undefined;
  businessType?: string | undefined;
  gstin?: string | undefined;
  pan?: string | undefined;
  accountHolder?: string | undefined;
  bankName?: string | undefined;
  accountNumber?: string | undefined;
  ifsc?: string | undefined;
}

/**
 * Fetch complete dashboard overview for a specific vendor
 */
export async function getVendorDashboardData(vendorId: string): Promise<{
  stats: VendorStats;
  orders: VendorOrderItem[];
  products: VendorProductRecord[];
  payouts: VendorPayoutRecord[];
  profile: VendorProfileInfo | null;
  bankDetails?: VendorBankAndContactDetails | null;
  monthlyAnalytics: VendorMonthlyMetric[];
}> {
  try {
    // 1. Fetch vendor products with aggregated stock and SKU counts
    const prodRows = await query<RowDataPacket[]>(
      `SELECT 
        p.id,
        p.name,
        p.category_id AS category,
        p.status,
        COALESCE(MIN(s.price), 0) AS price,
        COALESCE(MAX(s.mrp), 0) AS mrp,
        COALESCE(SUM(s.stock_quantity), 0) AS stock,
        COUNT(s.id) AS skuCount,
        COALESCE(
          MIN(s.image),
          (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.display_order ASC LIMIT 1)
        ) AS image
       FROM products p
       LEFT JOIN product_skus s ON p.id = s.product_id
       WHERE p.vendor_id = ?
       GROUP BY p.id, p.name, p.category_id, p.status
       ORDER BY p.created_at DESC`,
      [vendorId],
    );

    const products: VendorProductRecord[] = prodRows.map((r) => ({
      id: r["id"],
      name: r["name"],
      category: r["category"],
      price: Number(r["price"]),
      mrp: Number(r["mrp"]),
      stock: Number(r["stock"]),
      status: r["status"] || "Active",
      skuCount: Number(r["skuCount"]),
      image: r["image"] || null,
    }));

    // 2. Fetch vendor order items
    await ensureCourierAndTrackingTables();
    const orderRows = await query<RowDataPacket[]>(
      `SELECT 
        oi.id,
        oi.order_id,
        COALESCE(u.full_name, 'Guest Customer') AS customer_name,
        o.delivery_address,
        oi.product_name,
        oi.variant,
        oi.unit_price,
        oi.quantity,
        (oi.unit_price * oi.quantity) AS amount,
        oi.commission_amount AS commission,
        oi.vendor_payable AS payable,
        oi.awb_number,
        o.courier_name,
        o.tracking_number,
        o.tracking_url,
        oi.fulfillment_status AS status,
        DATE_FORMAT(o.created_at, '%Y-%m-%d') AS order_date
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.id
       LEFT JOIN users u ON o.user_id = u.id
       WHERE oi.vendor_id = ?
       ORDER BY o.created_at DESC`,
      [vendorId],
    );

    const orders: VendorOrderItem[] = orderRows.map((r) => {
      const addr = String(r["delivery_address"] || "");
      const city = addr.includes(",") ? addr.split(",").pop()!.trim() : addr || "India";
      const awb = r["awb_number"]
        ? String(r["awb_number"])
        : r["tracking_number"]
          ? String(r["tracking_number"])
          : null;
      return {
        id: String(r["id"]),
        orderId: r["order_id"],
        customerName: r["customer_name"],
        customerCity: city,
        productName: r["product_name"],
        variant: r["variant"],
        unitPrice: Number(r["unit_price"]),
        quantity: Number(r["quantity"]),
        amount: Number(r["amount"]),
        commission: Number(r["commission"]),
        payable: Number(r["payable"]),
        awbNumber: awb,
        courierName: r["courier_name"] ? String(r["courier_name"]) : null,
        trackingUrl: r["tracking_url"] ? String(r["tracking_url"]) : null,
        status: r["status"],
        date: r["order_date"],
      };
    });

    // 3. Fetch payouts (with paid_at timestamp)
    const payoutRows = await query<RowDataPacket[]>(
      `SELECT 
        id,
        amount,
        status,
        reference_id,
        DATE_FORMAT(created_at, '%Y-%m-%d') AS payout_date,
        DATE_FORMAT(paid_at, '%Y-%m-%d %H:%i') AS paid_at
       FROM vendor_payouts
       WHERE vendor_id = ?
       ORDER BY created_at DESC`,
      [vendorId],
    );

    const payouts: VendorPayoutRecord[] = payoutRows.map((r) => ({
      id: r["id"],
      amount: Number(r["amount"]),
      status: r["status"],
      date: r["payout_date"],
      paidAt: r["paid_at"] ? String(r["paid_at"]) : null,
      referenceId: r["reference_id"] || null,
    }));

    // Calculate aggregated stats
    const grossSales = orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((acc, curr) => acc + curr.amount, 0);

    const platformCommission = orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((acc, curr) => acc + curr.commission, 0);

    const netPayable = orders
      .filter((o) => o.status !== "Cancelled")
      .reduce((acc, curr) => acc + curr.payable, 0);

    const totalPaidOut = payouts
      .filter((p) => p.status === "Paid")
      .reduce((acc, curr) => acc + curr.amount, 0);

    const pendingOrders = orders.filter(
      (o) => o.status === "Processing" || o.status === "Packed",
    ).length;

    const stats: VendorStats = {
      grossSales,
      totalOrders: orders.length,
      pendingOrders,
      totalProducts: products.length,
      platformCommission,
      netPayable: netPayable - totalPaidOut,
      totalPaidOut,
    };

    // 4. Fetch vendor profile & registered bank/contact details
    const vendorRows = await query<RowDataPacket[]>(
      `SELECT v.name, v.tagline, v.story, v.city, v.commission_rate, u.email, u.phone, u.full_name
       FROM vendors v
       LEFT JOIN users u ON v.user_id = u.id
       WHERE v.id = ? LIMIT 1`,
      [vendorId],
    );
    const vr = vendorRows[0];
    const profile: VendorProfileInfo | null = vr
      ? {
          name: String(vr["name"] || vendorId),
          tagline: String(vr["tagline"] || ""),
          story: String(vr["story"] || ""),
          city: String(vr["city"] || "Ahmedabad"),
          commissionRate:
            vr["commission_rate"] != null ? Number(vr["commission_rate"]) : 10,
        }
      : null;

    let bankDetails: VendorBankAndContactDetails | null = null;
    if (vr) {
      await ensureSellerAppDetailsColumn();
      const saRows = await query<RowDataPacket[]>(
        `SELECT store_name, owner_name, email, details_json
         FROM seller_applications
         WHERE LOWER(store_name) = LOWER(?) OR ( ? IS NOT NULL AND LOWER(email) = LOWER(?) )
         ORDER BY submitted_at DESC
         LIMIT 1`,
        [String(vr["name"] || ""), vr["email"] || null, vr["email"] || null],
      ).catch(() => [] as RowDataPacket[]);
      let d: SellerApplicationDetails = {};
      if (saRows[0]?.["details_json"]) {
        try {
          d = JSON.parse(String(saRows[0]["details_json"])) as SellerApplicationDetails;
        } catch {
          d = {};
        }
      }
      bankDetails = {
        storeName: String(vr["name"] || vendorId),
        ownerName: String(saRows[0]?.["owner_name"] || vr["full_name"] || ""),
        email: String(saRows[0]?.["email"] || vr["email"] || ""),
        phone: String(d.phone || vr["phone"] || ""),
        city: String(d.city || vr["city"] || "Ahmedabad"),
        address: d.address,
        state: d.state,
        pincode: d.pincode,
        website: d.website,
        businessType: d.businessType,
        gstin: d.gstin,
        pan: d.pan,
        accountHolder: d.accountHolder,
        bankName: d.bankName,
        accountNumber: d.accountNumber,
        ifsc: d.ifsc,
      };
    }

    // 5. Fetch monthly analytics for this vendor
    const revRows = await query<RowDataPacket[]>(
      `SELECT 
        DATE_FORMAT(o.created_at, '%b') AS month,
        COALESCE(SUM(oi.unit_price * oi.quantity), 0) AS revenue,
        COUNT(oi.id) AS orders
       FROM order_items oi
       JOIN orders o ON oi.order_id = o.id
       WHERE oi.vendor_id = ? AND oi.fulfillment_status != 'Cancelled'
       GROUP BY DATE_FORMAT(o.created_at, '%Y-%m'), DATE_FORMAT(o.created_at, '%b')
       ORDER BY DATE_FORMAT(o.created_at, '%Y-%m') ASC
       LIMIT 12`,
      [vendorId],
    );
    const monthlyAnalytics: VendorMonthlyMetric[] = revRows.map((r) => ({
      month: String(r["month"]),
      revenue: Number(r["revenue"]),
      orders: Number(r["orders"]),
    }));

    return { stats, orders, products, payouts, profile, bankDetails, monthlyAnalytics };
  } catch (error) {
    console.error("[MySQL] getVendorDashboardData error:", error);
    return {
      stats: {
        grossSales: 0,
        totalOrders: 0,
        pendingOrders: 0,
        totalProducts: 0,
        platformCommission: 0,
        netPayable: 0,
        totalPaidOut: 0,
      },
      orders: [],
      products: [],
      payouts: [],
      profile: null,
      monthlyAnalytics: [],
    };
  }
}

/**
 * Update stock quantity for a vendor product in MySQL
 */
export async function updateVendorProductStock(
  productId: string,
  newStock: number,
): Promise<boolean> {
  try {
    await query<ResultSetHeader>(
      `UPDATE product_skus SET stock_quantity = ? WHERE product_id = ?`,
      [newStock, productId],
    );
    return true;
  } catch (error) {
    console.error("[MySQL] updateVendorProductStock error:", error);
    return false;
  }
}

/**
 * Toggle product status (Active <-> Draft) in MySQL
 */
export async function updateVendorProductStatus(
  productId: string,
  status: "Active" | "Draft" | "Archived",
): Promise<boolean> {
  try {
    await query<ResultSetHeader>(`UPDATE products SET status = ? WHERE id = ?`, [
      status,
      productId,
    ]);
    return true;
  } catch (error) {
    console.error("[MySQL] updateVendorProductStatus error:", error);
    return false;
  }
}

/**
 * Update fulfillment status & courier tracking for an order item in MySQL,
 * sync the parent order status/tracking for live customer profile updates, and email the customer.
 */
export async function updateVendorOrderItemStatus(
  itemId: string,
  status: "Processing" | "Packed" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled",
  tracking?: {
    awbNumber?: string | undefined;
    courierName?: string | undefined;
    trackingNumber?: string | undefined;
    trackingUrl?: string | undefined;
  },
): Promise<{
  success: boolean;
  emailSent?: boolean;
  emailNote?: string;
  customerEmail?: string;
}> {
  try {
    await ensureCourierAndTrackingTables();
    const trackingNo = (tracking?.trackingNumber ?? tracking?.awbNumber ?? "").trim() || null;

    await query<ResultSetHeader>(
      `UPDATE order_items
       SET fulfillment_status = ?,
           awb_number = COALESCE(?, awb_number)
       WHERE id = ?`,
      [status, trackingNo, itemId],
    );

    const itemRows = await query<RowDataPacket[]>(
      `SELECT order_id FROM order_items WHERE id = ? LIMIT 1`,
      [itemId],
    );
    const orderId = itemRows[0]?.["order_id"] ? String(itemRows[0]["order_id"]) : "";

    if (!orderId) {
      return { success: true, emailSent: false, emailNote: "Order item updated." };
    }

    const masterStatus: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled" =
      status === "Packed" ? "Processing" : status;

    const sets = ["status = ?"];
    const vals: (string | null)[] = [masterStatus];
    if (tracking?.courierName !== undefined) {
      sets.push("courier_name = ?");
      vals.push(tracking.courierName.trim() || null);
    }
    if (trackingNo !== null) {
      sets.push("tracking_number = ?");
      vals.push(trackingNo);
    }
    if (tracking?.trackingUrl !== undefined) {
      sets.push("tracking_url = ?");
      vals.push(tracking.trackingUrl.trim() || null);
    }
    vals.push(orderId);

    await query<ResultSetHeader>(
      `UPDATE orders SET ${sets.join(", ")} WHERE id = ?`,
      vals,
    );

    const custRows = await query<RowDataPacket[]>(
      `SELECT u.email, u.full_name, o.courier_name, o.tracking_number, o.tracking_url
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.id
       WHERE o.id = ?
       LIMIT 1`,
      [orderId],
    );
    const cust = custRows[0];
    const customerEmail = cust?.["email"] ? String(cust["email"]).trim() : "";
    const customerName = cust?.["full_name"] ? String(cust["full_name"]) : "Customer";
    const cName = cust?.["courier_name"] ? String(cust["courier_name"]) : tracking?.courierName || "";
    const tNum = cust?.["tracking_number"]
      ? String(cust["tracking_number"])
      : trackingNo || orderId;
    const tUrl = cust?.["tracking_url"] ? String(cust["tracking_url"]) : tracking?.trackingUrl || "";

    if (customerEmail) {
      const mail = await sendTransactionalEmail({
        to: customerEmail,
        subject: `Order ${orderId} is now ${status} — Gujju ni Dukan`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e7dfd1;border-radius:16px;">
            <h2 style="color:#171e35;margin-top:0;">Order Update: ${status}</h2>
            <p style="color:#444;">Hi ${customerName}, your order <strong>${orderId}</strong> has been updated to <strong>${status}</strong>.</p>
            ${
              cName || tUrl
                ? `<div style="background:#faf6ef;border:1px solid #d4a34e;border-radius:12px;padding:16px;margin:20px 0;">
                    ${cName ? `<p style="margin:0 0 6px;"><strong>Courier Partner:</strong> ${cName}</p>` : ""}
                    ${tNum ? `<p style="margin:0 0 12px;"><strong>Tracking / Order No:</strong> <code>${tNum}</code></p>` : ""}
                    ${
                      tUrl
                        ? `<a href="${tUrl}" style="display:inline-block;background:#171e35;color:#faf6ef;text-decoration:none;padding:10px 20px;border-radius:999px;font-weight:bold;font-size:13px;">Track Your Shipment →</a>`
                        : ""
                    }
                  </div>`
                : ""
            }
            <p style="color:#666;font-size:12px;">You can also view live order updates anytime in your Gujju ni Dukan Account → My Orders.</p>
          </div>
        `,
      });
      return {
        success: true,
        emailSent: mail.sent,
        emailNote: mail.note,
        customerEmail,
      };
    }

    return {
      success: true,
      emailSent: false,
      emailNote: "Order updated (no customer email linked to this order).",
    };
  } catch (error) {
    console.error("[MySQL] updateVendorOrderItemStatus error:", error);
    return { success: false };
  }
}

/**
 * Add a new product with default SKU into MySQL
 */
export async function createVendorProduct(data: {
  vendorId: string;
  name: string;
  description: string;
  category: string;
  price: number;
  mrp: number;
  stock: number;
  brand?: string | undefined;
  image?: string | undefined;
  images?: string[] | undefined;
  colors?: string[] | undefined;
  sizes?: string[] | undefined;
  variants?:
    | {
        skuCode?: string | undefined;
        color?: string | undefined;
        size?: string | undefined;
        price: number;
        mrp: number;
        stock: number;
        image?: string | undefined;
        images?: string[] | undefined;
        available?: boolean | undefined;
      }[]
    | undefined;
  specs?: Record<string, string> | undefined;
  tag?: string | undefined;
  status?: "Active" | "Draft" | undefined;
  gujjuCashEarn?: number | undefined;
  gujjuCashPrice?: number | undefined;
}): Promise<{ success: boolean; productId?: string; error?: string }> {
  try {
    const isAdminStore =
      data.vendorId === "nexora" ||
      data.vendorId === "nexora-official" ||
      data.vendorId === "gujju-official";
    if (!isAdminStore) {
      const planStatus = await getVendorPlanStatusInDb(data.vendorId);
      if (planStatus) {
        if (planStatus.isExpired) {
          return {
            success: false,
            error: `Your "${planStatus.planName}" has expired. Please renew or upgrade your plan in My Plan & Quota to add products.`,
          };
        }
        if (planStatus.usedSlots >= planStatus.totalLimit) {
          return {
            success: false,
            error: planStatus.allowExtraProducts
              ? `Product limit reached (${planStatus.usedSlots}/${planStatus.totalLimit}). Buy extra product slots in My Plan & Quota or let out-of-stock products be replaced.`
              : `Base Plan fixed limit reached (${planStatus.usedSlots}/${planStatus.totalLimit}). Upgrade to a Pro plan to unlock out-of-stock replacement & extra product slots.`,
          };
        }
      }
    }
    await ensureMediaColumns();
    await ensureGujjuCashSchema();
    const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const productId = `${slug || "prod"}-${Math.floor(1000 + Math.random() * 9000)}`;
    const brand = data.brand || "Nexora Exclusive";
    const fallbackImg = "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600";
    const sanitizeImg = (val?: string | undefined) => {
      const s = val?.trim() || "";
      if (!s) return fallbackImg;
      return s.length <= 350_000 ? s : fallbackImg;
    };
    const image = sanitizeImg(data.image);
    const status = data.status || "Active";
    const specsJson = data.specs && Object.keys(data.specs).length > 0 ? JSON.stringify(data.specs) : null;

    // 1. Insert product
    const gcEarn = Math.max(0, Math.round(Number(data.gujjuCashEarn) || 0));
    const gcPrice = Math.max(0, Math.round(Number(data.gujjuCashPrice) || 0));
    await query<ResultSetHeader>(
      `INSERT INTO products (id, vendor_id, category_id, name, slug, brand, description, specs, tag, status, gujju_cash_earn, gujju_cash_price)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        productId,
        data.vendorId,
        data.category,
        data.name.trim(),
        productId,
        brand.trim(),
        data.description.trim() || data.name.trim(),
        specsJson,
        data.tag?.trim() || null,
        status,
        gcEarn,
        gcPrice,
      ],
    );

    // 2. Insert SKU matrix (explicit per-variant rows when provided, or color × size fallback)
    const skuRows: {
      skuCode: string;
      color: string | null;
      size: string | null;
      price: number;
      mrp: number;
      stock: number;
      image: string;
      images: string[];
      skuStatus: "Active" | "OutOfStock" | "Discontinued";
    }[] = [];

    if (data.variants && data.variants.length > 0) {
      data.variants.forEach((v, idx) => {
        const cleanColor = v.color?.trim() || null;
        const cleanSize = v.size?.trim() || null;
        const autoCode = [productId, cleanColor, cleanSize, idx]
          .filter(Boolean)
          .join("-")
          .toUpperCase()
          .replace(/[^A-Z0-9-]+/g, "");
        const rawCode = v.skuCode?.trim()
          ? `${v.skuCode.trim().toUpperCase().replace(/[^A-Z0-9_-]+/g, "")}-${idx}`
          : `SKU-${autoCode}`;
        const vStock = Math.max(0, Math.floor(v.stock));
        const skuStatus: "Active" | "OutOfStock" | "Discontinued" =
          v.available === false ? "Discontinued" : vStock === 0 ? "OutOfStock" : "Active";
        const vImages = Array.from(
          new Set([
            ...(v.images ?? []).map((u) => sanitizeImg(u)),
            sanitizeImg(v.image || data.image),
          ]),
        ).slice(0, 12);
        skuRows.push({
          skuCode: rawCode,
          color: cleanColor,
          size: cleanSize,
          price: v.price,
          mrp: Math.max(v.price, v.mrp || v.price),
          stock: vStock,
          image: vImages[0] ?? image,
          images: vImages,
          skuStatus,
        });
      });
    } else {
      const colors = data.colors && data.colors.length > 0 ? data.colors : [null];
      const sizes = data.sizes && data.sizes.length > 0 ? data.sizes : [null];
      let idx = 0;
      for (const color of colors) {
        for (const size of sizes) {
          skuRows.push({
            skuCode: `SKU-${productId.toUpperCase()}-${idx}`,
            color,
            size,
            price: data.price,
            mrp: data.mrp || data.price,
            stock: data.stock ?? 10,
            image,
            images: [image],
            skuStatus: (data.stock ?? 10) === 0 ? "OutOfStock" : "Active",
          });
          idx++;
        }
      }
    }

    const insertSkus = async () => {
      for (let i = 0; i < skuRows.length; i++) {
        const s = skuRows[i]!;
        await query<ResultSetHeader>(
          `INSERT INTO product_skus (id, product_id, sku_code, color, size, price, mrp, stock_quantity, image, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
          [
            `sku_${productId}_${i}`,
            productId,
            s.skuCode,
            s.color,
            s.size,
            s.price,
            s.mrp,
            s.stock,
            s.image,
            s.skuStatus,
          ],
        );
      }
    };

    try {
      await insertSkus();
    } catch (skuErr) {
      if (isDataTooLongError(skuErr)) {
        await query<ResultSetHeader>(`ALTER TABLE product_skus MODIFY COLUMN image MEDIUMTEXT`);
        await query<ResultSetHeader>(`DELETE FROM product_skus WHERE product_id = ?`, [productId]);
        await insertSkus();
      } else {
        throw skuErr;
      }
    }

    // 3. Insert product-level gallery images (sku_id = NULL) and per-SKU variant images
    const mainGallery = Array.from(
      new Set([
        ...(data.images ?? []).map((u) => sanitizeImg(u)),
        image,
      ]),
    ).slice(0, 12);
    const insertGallery = async () => {
      for (let i = 0; i < mainGallery.length; i++) {
        await query<ResultSetHeader>(
          `INSERT INTO product_images (product_id, sku_id, url, display_order) VALUES (?, NULL, ?, ?)`,
          [productId, mainGallery[i]!, i],
        );
      }
      for (let sIdx = 0; sIdx < skuRows.length; sIdx++) {
        const sr = skuRows[sIdx]!;
        const skuId = `sku_${productId}_${sIdx}`;
        for (let i = 0; i < sr.images.length; i++) {
          await query<ResultSetHeader>(
            `INSERT INTO product_images (product_id, sku_id, url, display_order) VALUES (?, ?, ?, ?)`,
            [productId, skuId, sr.images[i]!, i],
          );
        }
      }
    };
    try {
      await insertGallery();
    } catch (imgErr) {
      if (isDataTooLongError(imgErr)) {
        await query<ResultSetHeader>(`ALTER TABLE product_images MODIFY COLUMN url MEDIUMTEXT`);
        await query<ResultSetHeader>(`DELETE FROM product_images WHERE product_id = ?`, [productId]);
        await insertGallery();
      }
    }

    return { success: true, productId };
  } catch (error) {
    console.error("[MySQL] createVendorProduct error:", error);
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Request a payout withdrawal in MySQL
 */
export async function requestVendorPayout(
  vendorId: string,
  amount: number,
): Promise<{ success: boolean; payoutId?: string; error?: string }> {
  try {
    if (amount <= 0) {
      return { success: false, error: "Amount must be greater than zero" };
    }
    const earnedRows = await query<RowDataPacket[]>(
      `SELECT COALESCE(SUM(vendor_payable), 0) AS total_payable
       FROM order_items
       WHERE vendor_id = ? AND fulfillment_status != 'Cancelled'`,
      [vendorId],
    );
    const withdrawnRows = await query<RowDataPacket[]>(
      `SELECT COALESCE(SUM(amount), 0) AS total_withdrawn
       FROM vendor_payouts
       WHERE vendor_id = ? AND status IN ('Requested', 'Processing', 'Paid')`,
      [vendorId],
    );
    const available =
      (Number(earnedRows[0]?.["total_payable"]) || 0) -
      (Number(withdrawnRows[0]?.["total_withdrawn"]) || 0);

    if (amount > available) {
      return {
        success: false,
        error: `Requested amount exceeds available payable balance (₹${Math.max(0, available).toLocaleString("en-IN")})`,
      };
    }

    const payoutId = `PO-${Math.floor(100000 + Math.random() * 899999)}`;
    await query<ResultSetHeader>(
      `INSERT INTO vendor_payouts (id, vendor_id, amount, status)
       VALUES (?, ?, ?, 'Requested')`,
      [payoutId, vendorId, amount],
    );
    return { success: true, payoutId };
  } catch (error) {
    console.error("[MySQL] requestVendorPayout error:", error);
    return { success: false, error: (error as Error).message };
  }
}


/**
 * ========================================================
 * SUPER ADMIN CONSOLE SERVER OPERATIONS (MySQL)
 * ========================================================
 */

export interface AdminPlatformStats {
  gmv: number;
  commissionEarned: number;
  totalOrders: number;
  todayOrders: number;
  todayGmv: number;
  todayIncome: number;
  totalVendors: number;
  activeVendors: number;
  totalCustomers: number;
  pendingApprovals: number;
  pendingQaProducts: number;
  totalProducts: number;
}

export interface AdminVendorRecord {
  id: string;
  name: string;
  slug: string;
  city: string;
  rating: number;
  sales: number;
  commission: number;
  verified: boolean;
  status: "Active" | "Pending" | "Suspended";
  tier: "Elite" | "Pro" | "Starter";
}

export interface AdminCustomerRecord {
  id: string;
  name: string;
  email: string;
  phone: string | null;
  tier: "Standard" | "Silver" | "Gold" | "Platinum";
  status: "active" | "inactive" | "banned";
  points: number;
  ordersCount: number;
  totalSpent: number;
}

export interface AdminSellerApp {
  id: number;
  storeName: string;
  ownerName: string;
  email: string;
  category: string;
  status: "Pending" | "Approved" | "Rejected";
  submittedAt: string;
  details?: SellerApplicationDetails | null;
}

export interface AdminPayoutRecord {
  id: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  status: "Requested" | "Processing" | "Paid" | "Rejected";
  date: string;
  paidAt?: string | null;
  referenceId: string | null;
  vendorDetails?: VendorBankAndContactDetails | null;
}

export interface AdminOrderRecord {
  id: string;
  customer: string;
  vendorId: string;
  category: string;
  total: number;
  commission: number;
  status: string;
  paymentMethod: string;
  paymentStatus: string;
  deliveryAddress: string;
  itemsCount: number;
  date: string;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
}

export interface CourierServiceRecord {
  id: string;
  name: string;
  trackingUrl: string;
}

export interface AdminProductRecord {
  id: string;
  vendorId?: string;
  name: string;
  brand?: string;
  vendorName: string;
  category: string;
  description?: string;
  tag?: string | null;
  price: number;
  mrp?: number;
  stock: number;
  status: string;
  image: string | null;
  gujjuCashEarn?: number;
  gujjuCashPrice?: number;
  createdAt?: string;
}

export interface AdminDailyRevenue {
  date: string;
  gmv: number;
  income: number;
  orders: number;
}

export interface AdminCouponRecord {
  code: string;
  pct: number;
  min: number;
  label: string;
  active: boolean;
  expiresAt?: string | null;
  maxTotalUses?: number | null;
  usedCount?: number;
  perUserLimit?: number;
  firstOrderOnly?: boolean;
  newUserDays?: number | null;
  maxDiscountAmount?: number | null;
}

export interface AdminCategoryRecord {
  id: string;
  name: string;
  slug: string;
  image: string | null;
  commissionRate: number;
  displayOrder: number;
  productCount: number;
}

export interface AdminMonthlyRevenue {
  month: string;
  revenue: number;
  orders: number;
}

/**
 * Fetch platform-wide metrics and collections for Admin Console
 */
/**
 * Fetch ALL products across ALL vendors (Draft / Active / Archived) for Admin Product QA.
 * Uses an aggregated subquery on product_skus so GROUP BY never touches TEXT/MEDIUMTEXT columns.
 */
export async function getAllAdminProductsInDb(): Promise<AdminProductRecord[]> {
  try {
    await ensureGujjuCashSchema();
    const prodRows = await query<RowDataPacket[]>(`
      SELECT 
        p.id,
        p.vendor_id,
        p.name,
        p.brand,
        COALESCE(v.name, p.vendor_id) AS vendor_name,
        p.category_id AS category,
        p.description,
        p.tag,
        COALESCE(p.gujju_cash_earn, 0) AS gujju_cash_earn,
        COALESCE(p.gujju_cash_price, 0) AS gujju_cash_price,
        COALESCE(sk.min_price, 0) AS price,
        COALESCE(sk.max_mrp, 0) AS mrp,
        COALESCE(sk.total_stock, 0) AS stock,
        p.status,
        COALESCE(
          (SELECT pi.url FROM product_images pi WHERE pi.product_id = p.id ORDER BY pi.display_order ASC, pi.id ASC LIMIT 1),
          (SELECT s2.image FROM product_skus s2 WHERE s2.product_id = p.id AND s2.image IS NOT NULL AND s2.image != '' LIMIT 1)
        ) AS image,
        DATE_FORMAT(p.created_at, '%Y-%m-%d') AS created_at
      FROM products p
      LEFT JOIN vendors v ON p.vendor_id = v.id
      LEFT JOIN (
        SELECT product_id, MIN(price) AS min_price, MAX(mrp) AS max_mrp, SUM(stock_quantity) AS total_stock
        FROM product_skus
        GROUP BY product_id
      ) sk ON sk.product_id = p.id
      ORDER BY p.created_at DESC
      LIMIT 300
    `);
    return prodRows.map((r) => ({
      id: String(r["id"]),
      vendorId: String(r["vendor_id"] || "nexora"),
      name: String(r["name"]),
      brand: String(r["brand"] || ""),
      vendorName: String(r["vendor_name"]),
      category: String(r["category"]),
      description: String(r["description"] || ""),
      tag: r["tag"] ? String(r["tag"]) : null,
      price: Number(r["price"]),
      mrp: Number(r["mrp"]),
      stock: Number(r["stock"]),
      status: String(r["status"]),
      image: r["image"] ? String(r["image"]) : null,
      gujjuCashEarn: Number(r["gujju_cash_earn"] || 0),
      gujjuCashPrice: Number(r["gujju_cash_price"] || 0),
      createdAt: r["created_at"] ? String(r["created_at"]) : "",
    }));
  } catch (error) {
    console.error("[MySQL] getAllAdminProductsInDb error:", error);
    return [];
  }
}

export async function getAdminConsoleData(): Promise<{
  stats: AdminPlatformStats;
  vendors: AdminVendorRecord[];
  customers: AdminCustomerRecord[];
  sellerApps: AdminSellerApp[];
  payouts: AdminPayoutRecord[];
  orders: AdminOrderRecord[];
  products: AdminProductRecord[];
  coupons: AdminCouponRecord[];
  categories: AdminCategoryRecord[];
  monthlyRevenue: AdminMonthlyRevenue[];
  dailyRevenue: AdminDailyRevenue[];
}> {
  try {
    // 1. Fetch vendors
    const vendorRows = await query<RowDataPacket[]>(`
      SELECT id, name, slug, city, rating, followers_count, commission_rate, is_verified, is_official, status
      FROM vendors
      ORDER BY created_at DESC
    `);
    const vendors: AdminVendorRecord[] = vendorRows.map((r) => {
      const dbStatus = String(r["status"] || "pending").toLowerCase();
      const mappedStatus: "Active" | "Pending" | "Suspended" =
        dbStatus === "approved" || dbStatus === "active"
          ? "Active"
          : dbStatus === "suspended"
            ? "Suspended"
            : "Pending";
      return {
        id: r["id"],
        name: r["name"],
        slug: r["slug"],
        city: r["city"] || "Ahmedabad",
        rating: Number(r["rating"]) || 5.0,
        sales: Number(r["followers_count"]) || 0,
        commission: r["commission_rate"] != null ? Number(r["commission_rate"]) : 10,
        verified: r["is_verified"] === 1,
        status: mappedStatus,
        tier: r["is_official"] === 1 ? "Elite" : r["is_verified"] === 1 ? "Pro" : "Starter",
      };
    });

    // 2. Fetch customers with spend aggregation
    const customerRows = await query<RowDataPacket[]>(`
      SELECT 
        u.id, 
        u.full_name AS name, 
        u.email, 
        u.phone, 
        u.tier, 
        u.status,
        u.points,
        COUNT(o.id) AS orders_count,
        COALESCE(SUM(o.total), 0) AS total_spent
      FROM users u
      LEFT JOIN orders o ON u.id = o.user_id
      WHERE u.role = 'customer'
      GROUP BY u.id, u.full_name, u.email, u.phone, u.tier, u.status, u.points
      ORDER BY total_spent DESC
    `);
    const customers: AdminCustomerRecord[] = customerRows.map((r) => ({
      id: r["id"],
      name: r["name"],
      email: r["email"],
      phone: r["phone"] || null,
      tier: (r["tier"] || "Standard") as AdminCustomerRecord["tier"],
      status: (r["status"] || "active") as AdminCustomerRecord["status"],
      points: Number(r["points"]),
      ordersCount: Number(r["orders_count"]),
      totalSpent: Number(r["total_spent"]),
    }));

    // 3. Fetch seller applications (including full JSON onboarding details)
    await ensureSellerAppDetailsColumn();
    const appRows = await query<RowDataPacket[]>(`
      SELECT id, store_name, owner_name, email, primary_category, status, details_json,
        DATE_FORMAT(submitted_at, '%Y-%m-%d') AS submitted_at
      FROM seller_applications
      ORDER BY submitted_at DESC
    `).catch(async () =>
      query<RowDataPacket[]>(`
        SELECT id, store_name, owner_name, email, primary_category, status,
          DATE_FORMAT(submitted_at, '%Y-%m-%d') AS submitted_at
        FROM seller_applications
        ORDER BY submitted_at DESC
      `),
    );
    const sellerApps: AdminSellerApp[] = appRows.map((r) => {
      let parsedDetails: SellerApplicationDetails | null = null;
      if (r["details_json"]) {
        try {
          parsedDetails = JSON.parse(String(r["details_json"])) as SellerApplicationDetails;
        } catch {
          parsedDetails = null;
        }
      }
      return {
        id: Number(r["id"]),
        storeName: String(r["store_name"]),
        ownerName: String(r["owner_name"]),
        email: String(r["email"]),
        category: String(r["primary_category"] || "General"),
        status: r["status"] as AdminSellerApp["status"],
        submittedAt: String(r["submitted_at"] || ""),
        details: parsedDetails,
      };
    });

    // 4. Fetch all payouts enriched with vendor & registered bank details
    const payoutRows = await query<RowDataPacket[]>(`
      SELECT 
        vp.id, 
        vp.vendor_id, 
        COALESCE(v.name, vp.vendor_id) AS vendor_name,
        v.city AS vendor_city,
        u.email AS vendor_email,
        u.phone AS vendor_phone,
        u.full_name AS vendor_owner,
        vp.amount, 
        vp.status, 
        vp.reference_id, 
        DATE_FORMAT(vp.created_at, '%Y-%m-%d') AS payout_date,
        DATE_FORMAT(vp.paid_at, '%Y-%m-%d %H:%i') AS paid_at
      FROM vendor_payouts vp
      LEFT JOIN vendors v ON vp.vendor_id = v.id
      LEFT JOIN users u ON v.user_id = u.id
      ORDER BY vp.created_at DESC
    `);
    const payouts: AdminPayoutRecord[] = payoutRows.map((r) => {
      const vName = String(r["vendor_name"] || r["vendor_id"]);
      const vEmail = r["vendor_email"] ? String(r["vendor_email"]).trim().toLowerCase() : "";
      const matchedApp = sellerApps.find(
        (a) =>
          a.storeName.trim().toLowerCase() === vName.trim().toLowerCase() ||
          (vEmail && a.email.trim().toLowerCase() === vEmail),
      );
      const det = matchedApp?.details;
      return {
        id: String(r["id"]),
        vendorId: String(r["vendor_id"]),
        vendorName: vName,
        amount: Number(r["amount"]),
        status: r["status"] as AdminPayoutRecord["status"],
        date: String(r["payout_date"]),
        paidAt: r["paid_at"] ? String(r["paid_at"]) : null,
        referenceId: r["reference_id"] ? String(r["reference_id"]) : null,
        vendorDetails: {
          storeName: vName,
          ownerName: matchedApp?.ownerName || (r["vendor_owner"] ? String(r["vendor_owner"]) : undefined),
          email: matchedApp?.email || (r["vendor_email"] ? String(r["vendor_email"]) : undefined),
          phone: det?.phone || (r["vendor_phone"] ? String(r["vendor_phone"]) : undefined),
          city: det?.city || (r["vendor_city"] ? String(r["vendor_city"]) : "Ahmedabad"),
          businessType: det?.businessType,
          gstin: det?.gstin,
          pan: det?.pan,
          accountHolder: det?.accountHolder,
          bankName: det?.bankName,
          accountNumber: det?.accountNumber,
          ifsc: det?.ifsc,
        },
      };
    });

    // 5. Aggregate platform totals
    const orderTotals = await query<RowDataPacket[]>(`
      SELECT 
        COUNT(*) AS total_orders,
        COALESCE(SUM(total), 0) AS gmv,
        SUM(CASE WHEN DATE(created_at) = CURDATE() THEN 1 ELSE 0 END) AS today_orders,
        COALESCE(SUM(CASE WHEN DATE(created_at) = CURDATE() THEN total ELSE 0 END), 0) AS today_gmv
      FROM orders
      WHERE status != 'Cancelled'
    `);
    const commissionTotals = await query<RowDataPacket[]>(`
      SELECT 
        COALESCE(SUM(oi.commission_amount), 0) AS total_commission,
        COALESCE(SUM(CASE WHEN DATE(o.created_at) = CURDATE() THEN oi.commission_amount ELSE 0 END), 0) AS today_commission
      FROM order_items oi
      LEFT JOIN orders o ON oi.order_id = o.id
      WHERE oi.fulfillment_status != 'Cancelled'
        AND COALESCE(o.status, 'Processing') != 'Cancelled'
    `);
    const productCountRow = await query<RowDataPacket[]>(`SELECT COUNT(*) AS total_prods FROM products`);

    const gmv = Number(orderTotals[0]?.["gmv"]) || 0;
    const commissionEarned = Number(commissionTotals[0]?.["total_commission"]) || 0;
    const totalOrders = Number(orderTotals[0]?.["total_orders"]) || 0;
    const todayOrders = Number(orderTotals[0]?.["today_orders"]) || 0;
    const todayGmv = Number(orderTotals[0]?.["today_gmv"]) || 0;
    const todayIncome = Number(commissionTotals[0]?.["today_commission"]) || 0;
    const totalProducts = Number(productCountRow[0]?.["total_prods"]) || 0;
    const pendingApprovals = sellerApps.filter((a) => a.status === "Pending").length;

    // 7. Fetch platform products via isolated helper (never fails on GROUP BY strict mode)
    const products: AdminProductRecord[] = await getAllAdminProductsInDb();

    const stats: AdminPlatformStats = {
      gmv,
      commissionEarned,
      totalOrders,
      todayOrders,
      todayGmv,
      todayIncome,
      totalVendors: vendors.length,
      activeVendors: vendors.filter((v) => v.status === "Active").length,
      totalCustomers: customers.length,
      pendingApprovals,
      pendingQaProducts: products.filter((p) => p.status === "Draft").length,
      totalProducts,
    };

    // 6. Fetch recent platform orders (with live courier tracking columns)
    await ensureCourierAndTrackingTables();
    const orderRows = await query<RowDataPacket[]>(`
      SELECT 
        o.id,
        COALESCE(u.full_name, 'Guest') AS customer,
        COALESCE(MIN(oi.vendor_id), 'nexora') AS vendor_id,
        COALESCE(MIN(p.category_id), 'general') AS category,
        o.total,
        COALESCE(SUM(oi.commission_amount), 0) AS commission,
        o.status,
        o.payment_method,
        o.payment_status,
        o.delivery_address,
        o.courier_name,
        o.tracking_number,
        o.tracking_url,
        COUNT(oi.id) AS items_count,
        DATE_FORMAT(o.created_at, '%Y-%m-%d') AS order_date
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN products p ON oi.product_id = p.id
      GROUP BY o.id, u.full_name, o.total, o.status, o.payment_method, o.payment_status, o.delivery_address, o.courier_name, o.tracking_number, o.tracking_url, o.created_at
      ORDER BY o.created_at DESC
      LIMIT 100
    `);
    const orders: AdminOrderRecord[] = orderRows.map((r) => ({
      id: String(r["id"]),
      customer: String(r["customer"]),
      vendorId: String(r["vendor_id"]),
      category: String(r["category"]),
      total: Number(r["total"]),
      commission: Number(r["commission"]),
      status: String(r["status"]),
      paymentMethod: String(r["payment_method"] || "card"),
      paymentStatus: String(r["payment_status"] || "Paid"),
      deliveryAddress: String(r["delivery_address"] || ""),
      itemsCount: Number(r["items_count"]) || 1,
      date: String(r["order_date"]),
      courierName: r["courier_name"] ? String(r["courier_name"]) : null,
      trackingNumber: r["tracking_number"] ? String(r["tracking_number"]) : null,
      trackingUrl: r["tracking_url"] ? String(r["tracking_url"]) : null,
    }));

    // 8. Fetch coupons
    await ensureCouponRulesSchema();
    const couponRows = await query<RowDataPacket[]>(`
      SELECT code, pct, min_spend, label, is_active, DATE_FORMAT(expires_at, '%Y-%m-%d') AS expires_at,
             max_total_uses, COALESCE(used_count, 0) AS used_count,
             COALESCE(per_user_limit, 1) AS per_user_limit,
             COALESCE(first_order_only, 0) AS first_order_only,
             new_user_days, max_discount_amount
      FROM coupons
      ORDER BY code ASC
    `);
    const coupons: AdminCouponRecord[] = couponRows.map((r) => ({
      code: String(r["code"]),
      pct: Number(r["pct"]),
      min: Number(r["min_spend"]),
      label: String(r["label"]),
      active: r["is_active"] === 1,
      expiresAt: r["expires_at"] ? String(r["expires_at"]) : null,
      maxTotalUses: r["max_total_uses"] != null ? Number(r["max_total_uses"]) : null,
      usedCount: Number(r["used_count"] || 0),
      perUserLimit: Number(r["per_user_limit"] ?? 1),
      firstOrderOnly: Boolean(r["first_order_only"]),
      newUserDays: r["new_user_days"] != null ? Number(r["new_user_days"]) : null,
      maxDiscountAmount: r["max_discount_amount"] != null ? Number(r["max_discount_amount"]) : null,
    }));

    // 9. Fetch categories with product counts
    const catRows = await query<RowDataPacket[]>(`
      SELECT c.id, c.name, c.slug, c.image, c.commission_rate, c.display_order, COUNT(p.id) AS product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      GROUP BY c.id, c.name, c.slug, c.image, c.commission_rate, c.display_order
      ORDER BY c.display_order ASC, c.name ASC
    `);
    const categories: AdminCategoryRecord[] = catRows.map((r) => ({
      id: String(r["id"]),
      name: String(r["name"]),
      slug: String(r["slug"] || r["id"]),
      image: r["image"] ? String(r["image"]) : null,
      commissionRate: Number(r["commission_rate"]) || 10,
      displayOrder: Number(r["display_order"]) || 0,
      productCount: Number(r["product_count"]) || 0,
    }));

    // 10. Fetch monthly revenue analytics
    const revRows = await query<RowDataPacket[]>(`
      SELECT 
        DATE_FORMAT(created_at, '%b') AS month,
        COALESCE(SUM(total), 0) AS revenue,
        COUNT(*) AS orders
      FROM orders
      WHERE status != 'Cancelled'
      GROUP BY DATE_FORMAT(created_at, '%Y-%m'), DATE_FORMAT(created_at, '%b')
      ORDER BY DATE_FORMAT(created_at, '%Y-%m') ASC
      LIMIT 12
    `);
    const monthlyRevenue: AdminMonthlyRevenue[] = revRows.map((r) => ({
      month: String(r["month"]),
      revenue: Number(r["revenue"]),
      orders: Number(r["orders"]),
    }));

    // 11. Fetch daily revenue & income buckets for custom/periodic filtering
    const dailyRows = await query<RowDataPacket[]>(`
      SELECT
        o_agg.day AS date,
        o_agg.gmv,
        COALESCE(c_agg.income, 0) AS income,
        o_agg.orders
      FROM (
        SELECT DATE_FORMAT(created_at, '%Y-%m-%d') AS day, COALESCE(SUM(total), 0) AS gmv, COUNT(*) AS orders
        FROM orders
        WHERE status != 'Cancelled'
        GROUP BY DATE_FORMAT(created_at, '%Y-%m-%d')
      ) o_agg
      LEFT JOIN (
        SELECT DATE_FORMAT(o.created_at, '%Y-%m-%d') AS day, COALESCE(SUM(oi.commission_amount), 0) AS income
        FROM order_items oi
        INNER JOIN orders o ON oi.order_id = o.id
        WHERE o.status != 'Cancelled' AND oi.fulfillment_status != 'Cancelled'
        GROUP BY DATE_FORMAT(o.created_at, '%Y-%m-%d')
      ) c_agg ON o_agg.day = c_agg.day
      ORDER BY o_agg.day ASC
      LIMIT 1000
    `);
    const dailyRevenue: AdminDailyRevenue[] = dailyRows.map((r) => ({
      date: String(r["date"]),
      gmv: Number(r["gmv"]) || 0,
      income: Number(r["income"]) || 0,
      orders: Number(r["orders"]) || 0,
    }));

    return {
      stats,
      vendors,
      customers,
      sellerApps,
      payouts,
      orders,
      products,
      coupons,
      categories,
      monthlyRevenue,
      dailyRevenue,
    };
  } catch (error) {
    console.error("[MySQL] getAdminConsoleData error:", error);
    return {
      stats: {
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
      },
      vendors: [],
      customers: [],
      sellerApps: [],
      payouts: [],
      orders: [],
      products: [],
      coupons: [],
      categories: [],
      monthlyRevenue: [],
      dailyRevenue: [],
    };
  }
}

export interface SellerApprovalResult {
  success: boolean;
  vendorId?: string;
  email?: string;
  storeName?: string;
  generatedPassword?: string;
  emailSent?: boolean;
  emailNote?: string;
}

function generateSecurePassword(): string {
  const upper = "ABCDEFGHJKLMNPQRSTUVWXYZ";
  const lower = "abcdefghijkmnopqrstuvwxyz";
  const digits = "23456789";
  const pick = (chars: string) => chars[Math.floor(Math.random() * chars.length)] ?? "X";
  const body = Array.from({ length: 8 }, (_, i) =>
    i % 3 === 0 ? pick(upper) : i % 3 === 1 ? pick(lower) : pick(digits),
  ).join("");
  return `Gnd@${body}`;
}

async function sendTransactionalEmail(params: {
  to: string;
  subject: string;
  html: string;
}): Promise<{ sent: boolean; note: string }> {
  const smtpUser = process.env["SMTP_USER"]?.trim();
  const smtpPass = process.env["SMTP_PASS"]?.trim();
  const smtpHost = process.env["SMTP_HOST"]?.trim() || "smtp.gmail.com";
  const smtpPort = Number(process.env["SMTP_PORT"] || 465);
  const fromEmail =
    process.env["EMAIL_FROM"]?.trim() ||
    (smtpUser ? `Gujju ni Dukan <${smtpUser}>` : "Gujju ni Dukan <onboarding@resend.dev>");

  if (smtpUser && smtpPass) {
    try {
      const nodemailer = (await import("nodemailer")).default;
      const transporter = nodemailer.createTransport({
        host: smtpHost,
        port: smtpPort,
        secure: smtpPort === 465,
        auth: { user: smtpUser, pass: smtpPass.replace(/\s+/g, "") },
      });
      await transporter.sendMail({
        from: fromEmail,
        to: params.to,
        subject: params.subject,
        html: params.html,
      });
      return { sent: true, note: `Email sent automatically to ${params.to} via SMTP.` };
    } catch (err) {
      const msg = err instanceof Error ? err.message : "Unknown SMTP error";
      console.warn("[Email] SMTP send failed:", msg);
      return { sent: false, note: `SMTP error: ${msg}.` };
    }
  }

  const apiKey = process.env["RESEND_API_KEY"]?.trim();
  if (apiKey) {
    try {
      const resp = await fetch("https://api.resend.com/emails", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${apiKey}`,
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          from: fromEmail,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
      });
      if (!resp.ok) {
        return { sent: false, note: `Email provider error (${resp.status}).` };
      }
      return { sent: true, note: `Email sent automatically to ${params.to}.` };
    } catch {
      return { sent: false, note: "Could not reach email service." };
    }
  }

  return {
    sent: false,
    note: "Add SMTP_USER & SMTP_PASS in .env to send emails automatically.",
  };
}

async function sendVendorWelcomeEmail(params: {
  to: string;
  ownerName: string;
  storeName: string;
  password: string;
}): Promise<{ sent: boolean; note: string }> {
  return sendTransactionalEmail({
    to: params.to,
    subject: `Welcome to Gujju ni Dukan — ${params.storeName} Approved!`,
    html: `
      <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e7dfd1;border-radius:16px;">
        <h2 style="color:#171e35;margin-top:0;">Congratulations, ${params.ownerName}!</h2>
        <p style="color:#444;">Your seller application for <strong>${params.storeName}</strong> on <strong>Gujju ni Dukan</strong> has been verified and approved.</p>
        <div style="background:#faf6ef;border:1px solid #d4a34e;border-radius:12px;padding:16px;margin:20px 0;">
          <p style="margin:0 0 8px;"><strong>Login Email:</strong> ${params.to}</p>
          <p style="margin:0;"><strong>Generated Password:</strong> <code style="font-size:15px;font-weight:bold;color:#171e35;">${params.password}</code></p>
        </div>
        <p style="color:#555;font-size:13px;">Sign in to your Seller Dashboard to start adding products and managing orders. You can change your password after signing in.</p>
      </div>
    `,
  });
}

/**
 * Admin action: Approve or reject a seller onboarding application.
 * On Approve: creates vendor store, creates/updates vendor login user with auto-generated password, and emails credentials.
 */
export async function updateSellerAppStatus(
  appId: number,
  status: "Approved" | "Rejected",
): Promise<SellerApprovalResult> {
  try {
    await query<ResultSetHeader>(`UPDATE seller_applications SET status = ? WHERE id = ?`, [
      status,
      appId,
    ]);

    if (status === "Approved") {
      await ensureSellerAppDetailsColumn();
      const rows = await query<RowDataPacket[]>(
        `SELECT store_name, owner_name, email, primary_category, details_json
         FROM seller_applications WHERE id = ?`,
        [appId],
      ).catch(async () =>
        query<RowDataPacket[]>(
          `SELECT store_name, owner_name, email, primary_category
           FROM seller_applications WHERE id = ?`,
          [appId],
        ),
      );
      if (rows[0]) {
        const app = rows[0];
        const storeName = String(app["store_name"]);
        const ownerName = String(app["owner_name"]);
        const email = String(app["email"]).trim().toLowerCase();
        let details: SellerApplicationDetails = {};
        if (app["details_json"]) {
          try {
            details = JSON.parse(String(app["details_json"])) as SellerApplicationDetails;
          } catch {
            details = {};
          }
        }
        const vendorId =
          storeName
            .toLowerCase()
            .replace(/[^a-z0-9]+/g, "-")
            .replace(/(^-|-$)/g, "") || `vendor-${appId}`;
        const city = details.city?.trim() || "Ahmedabad";
        const tagline = details.tagline?.trim() || `Official store for ${storeName}`;

        // Generate password & create/update vendor login account in `users`
        // Schema links vendors.user_id -> users.id (users table does NOT have a vendor_id column)
        const generatedPassword = generateSecurePassword();
        const passwordHash = await bcrypt.hash(generatedPassword, 10);
        const existingUser = await query<RowDataPacket[]>(
          `SELECT id FROM users WHERE LOWER(email) = ? LIMIT 1`,
          [email],
        );
        let userId: string;
        if (existingUser[0]) {
          userId = String(existingUser[0]["id"]);
          await query<ResultSetHeader>(
            `UPDATE users SET password_hash = ?, role = 'vendor', full_name = ?, phone = COALESCE(?, phone), status = 'active'
             WHERE id = ?`,
            [passwordHash, ownerName, details.phone || null, userId],
          );
        } else {
          userId = `usr_vnd_${Date.now()}_${Math.floor(Math.random() * 900 + 100)}`;
          await query<ResultSetHeader>(
            `INSERT INTO users (id, email, password_hash, full_name, phone, role, status)
             VALUES (?, ?, ?, ?, ?, 'vendor', 'active')`,
            [userId, email, passwordHash, ownerName, details.phone || null],
          );
        }

        await query<ResultSetHeader>(
          `INSERT INTO vendors (id, user_id, name, slug, tagline, story, city, status, is_verified, commission_rate)
           VALUES (?, ?, ?, ?, ?, ?, ?, 'approved', TRUE, 10.00)
           ON DUPLICATE KEY UPDATE
             user_id = VALUES(user_id),
             status = 'approved',
             is_verified = TRUE,
             city = VALUES(city)`,
          [
            vendorId,
            userId,
            storeName,
            vendorId,
            tagline,
            `Verified seller store for ${storeName} managed by ${ownerName}.`,
            city,
          ],
        );

        const mail = await sendVendorWelcomeEmail({
          to: email,
          ownerName,
          storeName,
          password: generatedPassword,
        });

        if (details.selectedPlanId) {
          await subscribeVendorPlanInDb(
            vendorId,
            details.selectedPlanId,
            details.planPaymentRef,
            {
              includeHomeBanner: Boolean(details.includeHomeBanner),
              categoryBannerMode: details.categoryBannerMode || "none",
            },
          ).catch(() => {});
        } else {
          await getVendorPlanStatusInDb(vendorId).catch(() => {});
        }

        return {
          success: true,
          vendorId,
          email,
          storeName,
          generatedPassword,
          emailSent: mail.sent,
          emailNote: mail.note,
        };
      }
    }
    return { success: true };
  } catch (error) {
    console.error("[MySQL] updateSellerAppStatus error:", error);
    return { success: false };
  }
}

/**
 * Admin action: Release / Mark payout as paid
 */
export async function releaseVendorPayout(
  payoutId: string,
  referenceId?: string,
): Promise<boolean> {
  try {
    const ref = referenceId || `UTR-${Math.floor(100000000 + Math.random() * 900000000)}`;
    await query<ResultSetHeader>(
      `UPDATE vendor_payouts SET status = 'Paid', reference_id = ?, paid_at = CURRENT_TIMESTAMP WHERE id = ?`,
      [ref, payoutId],
    );
    return true;
  } catch (error) {
    console.error("[MySQL] releaseVendorPayout error:", error);
    return false;
  }
}

/**
 * Admin action: Update vendor commission rate
 */
export async function updateVendorCommission(
  vendorId: string,
  commissionRate: number,
): Promise<boolean> {
  try {
    await query<ResultSetHeader>(`UPDATE vendors SET commission_rate = ? WHERE id = ?`, [
      commissionRate,
      vendorId,
    ]);
    return true;
  } catch (error) {
    console.error("[MySQL] updateVendorCommission error:", error);
    return false;
  }
}


/**
 * ========================================================
 * PRODUCT REVIEWS SERVER OPERATIONS (MySQL)
 * ========================================================
 */

export interface ProductReviewRecord {
  id: number;
  productId: string;
  userName: string;
  rating: number;
  title: string;
  body: string;
  isVerified: boolean;
  date: string;
}

/**
 * Fetch reviews for a specific product from MySQL
 */
export async function getProductReviews(productId: string): Promise<ProductReviewRecord[]> {
  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT 
        pr.id,
        pr.product_id,
        COALESCE(u.full_name, 'Verified Customer') AS user_name,
        pr.rating,
        pr.title,
        pr.body,
        pr.is_verified_buyer,
        DATE_FORMAT(pr.created_at, '%Y-%m-%d') AS review_date
       FROM product_reviews pr
       LEFT JOIN users u ON pr.user_id = u.id
       WHERE pr.product_id = ?
       ORDER BY pr.created_at DESC`,
      [productId],
    );

    return rows.map((r) => ({
      id: Number(r["id"]),
      productId: r["product_id"],
      userName: r["user_name"],
      rating: Number(r["rating"]),
      title: r["title"],
      body: r["body"],
      isVerified: r["is_verified_buyer"] === 1,
      date: r["review_date"],
    }));
  } catch (error) {
    console.error("[MySQL] getProductReviews error:", error);
    return [];
  }
}

/**
 * Submit a customer product review into MySQL and recalculate average rating
 */
export async function submitProductReview(review: {
  productId: string;
  userId: string;
  rating: number;
  title: string;
  body: string;
}): Promise<{ success: boolean; reviewId?: number; error?: string }> {
  try {
    const clampedRating = Math.max(1, Math.min(5, Math.round(review.rating)));
    const purchaseRows = await query<RowDataPacket[]>(
      `SELECT 1 FROM orders o
       JOIN order_items oi ON o.id = oi.order_id
       WHERE o.user_id = ? AND oi.product_id = ? AND o.status != 'Cancelled'
       LIMIT 1`,
      [review.userId, review.productId],
    );
    const isVerifiedBuyer = purchaseRows.length > 0;

    const result = await query<ResultSetHeader>(
      `INSERT INTO product_reviews (product_id, user_id, rating, title, body, is_verified_buyer)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [
        review.productId,
        review.userId,
        clampedRating,
        review.title.trim(),
        review.body.trim(),
        isVerifiedBuyer ? 1 : 0,
      ],
    );

    // Recalculate and update product average rating and reviews count
    const agg = await query<RowDataPacket[]>(
      `SELECT COUNT(*) AS total_reviews, AVG(rating) AS avg_rating
       FROM product_reviews
       WHERE product_id = ?`,
      [review.productId],
    );

    if (agg[0]) {
      const totalReviews = Number(agg[0]["total_reviews"]);
      const avgRating = Number(agg[0]["avg_rating"]).toFixed(1);
      await query<ResultSetHeader>(
        `UPDATE products SET rating = ?, reviews_count = ? WHERE id = ?`,
        [avgRating, totalReviews, review.productId],
      );
    }

    return { success: true, reviewId: result.insertId };
  } catch (error) {
    console.error("[MySQL] submitProductReview error:", error);
    return { success: false, error: (error as Error).message };
  }
}

export interface UserOrderRecord {
  id: string;
  date: string;
  items: { id: string; qty: number; variant?: string; name?: string; unitPrice?: number }[];
  total: number;
  status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled";
  address: string;
  courierName?: string | null;
  trackingNumber?: string | null;
  trackingUrl?: string | null;
}

/**
 * Fetch a customer's order history from MySQL (with live courier tracking info)
 */
export async function getUserOrders(userId: string): Promise<UserOrderRecord[]> {
  try {
    await ensureCourierAndTrackingTables();
    const orders = await query<RowDataPacket[]>(
      `SELECT id, total, status, delivery_address, courier_name, tracking_number, tracking_url,
              DATE_FORMAT(created_at, '%Y-%m-%d') AS order_date
       FROM orders
       WHERE user_id = ?
       ORDER BY created_at DESC`,
      [userId],
    );
    if (!orders.length) return [];

    const orderIds = orders.map((o) => o["id"]);
    const placeholders = orderIds.map(() => "?").join(",");
    const items = await query<RowDataPacket[]>(
      `SELECT order_id, product_id, product_name, variant, unit_price, quantity
       FROM order_items
       WHERE order_id IN (${placeholders})`,
      orderIds,
    );

    const byOrder = new Map<string, UserOrderRecord["items"]>();
    for (const it of items) {
      const oid = String(it["order_id"]);
      const list = byOrder.get(oid) ?? [];
      list.push({
        id: String(it["product_id"]),
        qty: Number(it["quantity"]),
        ...(it["variant"] ? { variant: String(it["variant"]) } : {}),
        ...(it["product_name"] ? { name: String(it["product_name"]) } : {}),
        ...(it["unit_price"] != null ? { unitPrice: Number(it["unit_price"]) } : {}),
      });
      byOrder.set(oid, list);
    }

    return orders.map((o) => ({
      id: String(o["id"]),
      date: String(o["order_date"]),
      items: byOrder.get(String(o["id"])) ?? [],
      total: Number(o["total"]),
      status: o["status"] as UserOrderRecord["status"],
      address: String(o["delivery_address"]),
      courierName: o["courier_name"] ? String(o["courier_name"]) : null,
      trackingNumber: o["tracking_number"] ? String(o["tracking_number"]) : null,
      trackingUrl: o["tracking_url"] ? String(o["tracking_url"]) : null,
    }));
  } catch (error) {
    console.warn("[MySQL] getUserOrders failed:", (error as Error).message);
    return [];
  }
}

/**
 * Validate a coupon code against MySQL coupons table (falls back to null when DB unavailable)
 */
export async function validateCouponInDb(
  code: string,
  subtotal: number,
  userId?: string,
): Promise<{
  valid: boolean;
  code: string;
  pct: number;
  min: number;
  label: string;
  maxDiscountAmount?: number | null;
} | null> {
  try {
    await ensureCouponRulesSchema();
    const clean = code.trim().toUpperCase();
    const rows = await query<RowDataPacket[]>(
      `SELECT code, pct, min_spend, label, max_total_uses, COALESCE(used_count, 0) AS used_count,
              COALESCE(per_user_limit, 1) AS per_user_limit,
              COALESCE(first_order_only, 0) AS first_order_only,
              new_user_days, max_discount_amount
       FROM coupons
       WHERE code = ? AND is_active = 1 AND (expires_at IS NULL OR expires_at > NOW())
       LIMIT 1`,
      [clean],
    );
    if (!rows.length) {
      return { valid: false, code: clean, pct: 0, min: 0, label: "Invalid or expired coupon" };
    }
    const r = rows[0]!;
    const min = Number(r["min_spend"]) || 0;
    const pct = Number(r["pct"]) || 0;
    const label = String(r["label"] || `${pct}% off`);
    const maxTotalUses = r["max_total_uses"] != null ? Number(r["max_total_uses"]) : null;
    const usedCount = Number(r["used_count"] || 0);
    const perUserLimit = Number(r["per_user_limit"] ?? 1);
    const firstOrderOnly = Boolean(r["first_order_only"]);
    const newUserDays = r["new_user_days"] != null ? Number(r["new_user_days"]) : null;
    const maxDiscountAmount = r["max_discount_amount"] != null ? Number(r["max_discount_amount"]) : null;

    if (subtotal < min) {
      return {
        valid: false,
        code: String(r["code"]),
        pct,
        min,
        label: `Minimum spend ₹${min.toLocaleString("en-IN")} required`,
        maxDiscountAmount,
      };
    }

    if (maxTotalUses !== null && usedCount >= maxTotalUses) {
      return {
        valid: false,
        code: String(r["code"]),
        pct,
        min,
        label: `Coupon usage limit reached (${maxTotalUses}/${maxTotalUses} claimed)`,
        maxDiscountAmount,
      };
    }

    const isRealUser = Boolean(userId && userId !== "usr_demo_01");
    if ((firstOrderOnly || newUserDays !== null || perUserLimit > 0) && !isRealUser) {
      return {
        valid: false,
        code: String(r["code"]),
        pct,
        min,
        label: "Please sign in with your account to use this promotional coupon",
        maxDiscountAmount,
      };
    }

    if (isRealUser && userId) {
      if (perUserLimit > 0) {
        const [uUseRow] = await query<RowDataPacket[]>(
          `SELECT COUNT(*) AS cnt FROM coupon_redemptions WHERE coupon_code = ? AND user_id = ?`,
          [clean, userId],
        );
        const userUsed = Number(uUseRow?.["cnt"] || 0);
        if (userUsed >= perUserLimit) {
          return {
            valid: false,
            code: String(r["code"]),
            pct,
            min,
            label: `You have already used this coupon (${userUsed}/${perUserLimit} limit)`,
            maxDiscountAmount,
          };
        }
      }

      if (firstOrderOnly) {
        const [ordRow] = await query<RowDataPacket[]>(
          `SELECT COUNT(*) AS cnt FROM orders WHERE user_id = ? AND status != 'Cancelled'`,
          [userId],
        );
        if (Number(ordRow?.["cnt"] || 0) > 0) {
          return {
            valid: false,
            code: String(r["code"]),
            pct,
            min,
            label: "Valid only for first-time orders (new customers)",
            maxDiscountAmount,
          };
        }
      }

      if (newUserDays !== null && newUserDays > 0) {
        const [ageRow] = await query<RowDataPacket[]>(
          `SELECT id FROM users WHERE id = ? AND created_at >= DATE_SUB(NOW(), INTERVAL ? DAY) LIMIT 1`,
          [userId, newUserDays],
        );
        if (!ageRow) {
          return {
            valid: false,
            code: String(r["code"]),
            pct,
            min,
            label: `Only valid for accounts registered within the last ${newUserDays} day(s)`,
            maxDiscountAmount,
          };
        }
      }
    }

    return {
      valid: true,
      code: String(r["code"]),
      pct,
      min,
      label,
      maxDiscountAmount,
    };
  } catch {
    return null;
  }
}

/**
 * Cancel a customer's Processing order in MySQL and restore SKU stock
 */
export async function cancelOrderInDb(
  orderId: string,
  userId: string,
): Promise<{ success: boolean; error?: string }> {
  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT id, status FROM orders WHERE id = ? AND user_id = ? LIMIT 1`,
      [orderId, userId],
    );
    if (!rows.length) {
      return { success: false, error: "Order not found." };
    }
    if (rows[0]!["status"] !== "Processing") {
      return { success: false, error: "Only orders in Processing status can be cancelled." };
    }

    const items = await query<RowDataPacket[]>(
      `SELECT sku_id, quantity FROM order_items WHERE order_id = ?`,
      [orderId],
    );
    for (const it of items) {
      await query<ResultSetHeader>(
        `UPDATE product_skus SET stock_quantity = stock_quantity + ? WHERE id = ?`,
        [Number(it["quantity"]) || 0, it["sku_id"]],
      );
    }

    await query<ResultSetHeader>(`UPDATE orders SET status = 'Cancelled' WHERE id = ?`, [orderId]);
    await query<ResultSetHeader>(
      `UPDATE order_items SET fulfillment_status = 'Cancelled' WHERE order_id = ?`,
      [orderId],
    );
    return { success: true };
  } catch (error) {
    console.error("[MySQL] cancelOrderInDb error:", error);
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Toggle wishlist item in MySQL
 */
export async function toggleWishlistInDb(
  userId: string,
  productId: string,
  add: boolean,
): Promise<boolean> {
  try {
    if (add) {
      await query<ResultSetHeader>(
        `INSERT IGNORE INTO wishlist_items (user_id, product_id) VALUES (?, ?)`,
        [userId, productId],
      );
    } else {
      await query<ResultSetHeader>(
        `DELETE FROM wishlist_items WHERE user_id = ? AND product_id = ?`,
        [userId, productId],
      );
    }
    return true;
  } catch {
    return false;
  }
}

/**
 * Fetch user wishlist product IDs from MySQL
 */
export async function getUserWishlist(userId: string): Promise<string[]> {
  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT product_id FROM wishlist_items WHERE user_id = ? ORDER BY created_at DESC`,
      [userId],
    );
    return rows.map((r) => String(r["product_id"]));
  } catch {
    return [];
  }
}

/**
 * Update vendor store profile in MySQL
 */
export async function updateVendorProfileInDb(
  vendorId: string,
  data: { name: string; tagline: string; story: string; city: string },
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE vendors SET name = ?, tagline = ?, story = ?, city = ? WHERE id = ?`,
      [data.name.trim(), data.tagline.trim(), data.story.trim(), data.city.trim(), vendorId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateVendorProfileInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Toggle coupon active state in MySQL
 */
export async function toggleCouponInDb(code: string, isActive: boolean): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE coupons SET is_active = ? WHERE code = ?`,
      [isActive ? 1 : 0, code.trim().toUpperCase()],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] toggleCouponInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Update vendor status ('approved' | 'pending' | 'suspended')
 */
export async function updateVendorStatusInDb(
  vendorId: string,
  status: "approved" | "pending" | "suspended",
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE vendors SET status = ? WHERE id = ?`,
      [status, vendorId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateVendorStatusInDb error:", error);
    return false;
  }
}

let courierSchemaEnsured = false;

export async function ensureCourierAndTrackingTables(): Promise<void> {
  if (courierSchemaEnsured) return;
  try {
    await query<ResultSetHeader>(`
      CREATE TABLE IF NOT EXISTS courier_services (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        tracking_url VARCHAR(500) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      )
    `);
    const [cntRow] = await query<RowDataPacket[]>(`SELECT COUNT(*) AS c FROM courier_services`);
    if (Number(cntRow?.["c"] || 0) === 0) {
      await query<ResultSetHeader>(
        `INSERT INTO courier_services (id, name, tracking_url) VALUES
          ('delhivery', 'Delhivery', 'https://www.delhivery.com/track/package/{tracking}'),
          ('bluedart', 'BlueDart', 'https://www.bluedart.com/tracking/{tracking}'),
          ('indiapost', 'India Post', 'https://www.indiapost.gov.in/_layouts/15/dop.portal.tracking/trackconsignment.aspx?consignment={tracking}')`,
      ).catch(() => {});
    }
    for (const colSql of [
      `ALTER TABLE orders ADD COLUMN courier_name VARCHAR(120) NULL`,
      `ALTER TABLE orders ADD COLUMN tracking_number VARCHAR(120) NULL`,
      `ALTER TABLE orders ADD COLUMN tracking_url VARCHAR(600) NULL`,
      `ALTER TABLE order_items MODIFY COLUMN fulfillment_status ENUM('Processing', 'Packed', 'Shipped', 'Out for delivery', 'Delivered', 'Returned', 'Cancelled') NOT NULL DEFAULT 'Processing'`,
    ]) {
      await query<ResultSetHeader>(colSql).catch(() => {});
    }
    courierSchemaEnsured = true;
  } catch {
    // Non-fatal if DB offline
  }
}

export async function getCourierServicesInDb(): Promise<CourierServiceRecord[]> {
  try {
    await ensureCourierAndTrackingTables();
    const rows = await query<RowDataPacket[]>(
      `SELECT id, name, tracking_url FROM courier_services ORDER BY created_at ASC`,
    );
    return rows.map((r) => ({
      id: String(r["id"]),
      name: String(r["name"]),
      trackingUrl: String(r["tracking_url"]),
    }));
  } catch {
    return [];
  }
}

export async function createCourierServiceInDb(
  name: string,
  trackingUrl: string,
): Promise<{ success: boolean; courier?: CourierServiceRecord }> {
  try {
    await ensureCourierAndTrackingTables();
    const cleanName = name.trim();
    const cleanUrl = trackingUrl.trim();
    const id =
      cleanName
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
      "-" +
      Date.now().toString(36).slice(-4);
    await query<ResultSetHeader>(
      `INSERT INTO courier_services (id, name, tracking_url) VALUES (?, ?, ?)`,
      [id, cleanName, cleanUrl],
    );
    return { success: true, courier: { id, name: cleanName, trackingUrl: cleanUrl } };
  } catch (err) {
    console.error("[MySQL] createCourierServiceInDb error:", err);
    return { success: false };
  }
}

export async function deleteCourierServiceInDb(id: string): Promise<boolean> {
  try {
    await ensureCourierAndTrackingTables();
    const res = await query<ResultSetHeader>(`DELETE FROM courier_services WHERE id = ?`, [id]);
    return res.affectedRows > 0;
  } catch {
    return false;
  }
}

/**
 * Admin action: Update master order status + courier tracking info in MySQL and email live tracking link to customer
 */
export async function updateAdminOrderStatusInDb(
  orderId: string,
  status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled",
  tracking?: {
    courierName?: string | undefined;
    trackingNumber?: string | undefined;
    trackingUrl?: string | undefined;
  },
): Promise<{
  success: boolean;
  emailSent?: boolean;
  emailNote?: string;
  customerEmail?: string;
}> {
  try {
    await ensureCourierAndTrackingTables();
    const sets = ["status = ?"];
    const vals: (string | null)[] = [status];
    if (tracking?.courierName !== undefined) {
      sets.push("courier_name = ?");
      vals.push(tracking.courierName.trim() || null);
    }
    if (tracking?.trackingNumber !== undefined) {
      sets.push("tracking_number = ?");
      vals.push(tracking.trackingNumber.trim() || null);
    }
    if (tracking?.trackingUrl !== undefined) {
      sets.push("tracking_url = ?");
      vals.push(tracking.trackingUrl.trim() || null);
    }
    vals.push(orderId);

    const res = await query<ResultSetHeader>(
      `UPDATE orders SET ${sets.join(", ")} WHERE id = ?`,
      vals,
    );

    if (res.affectedRows === 0) {
      return { success: false };
    }

    // Fetch customer email & send order status + live tracking email
    const custRows = await query<RowDataPacket[]>(
      `SELECT u.email, u.full_name, o.courier_name, o.tracking_number, o.tracking_url
       FROM orders o
       LEFT JOIN users u ON o.user_id = u.id
       WHERE o.id = ?
       LIMIT 1`,
      [orderId],
    );
    const cust = custRows[0];
    const customerEmail = cust?.["email"] ? String(cust["email"]).trim() : "";
    const customerName = cust?.["full_name"] ? String(cust["full_name"]) : "Customer";
    const cName = cust?.["courier_name"] ? String(cust["courier_name"]) : tracking?.courierName || "";
    const tNum = cust?.["tracking_number"]
      ? String(cust["tracking_number"])
      : tracking?.trackingNumber || orderId;
    const tUrl = cust?.["tracking_url"] ? String(cust["tracking_url"]) : tracking?.trackingUrl || "";

    if (customerEmail) {
      const mail = await sendTransactionalEmail({
        to: customerEmail,
        subject: `Order ${orderId} is now ${status} — Gujju ni Dukan`,
        html: `
          <div style="font-family:Arial,sans-serif;max-width:560px;margin:0 auto;padding:24px;border:1px solid #e7dfd1;border-radius:16px;">
            <h2 style="color:#171e35;margin-top:0;">Order Update: ${status}</h2>
            <p style="color:#444;">Hi ${customerName}, your order <strong>${orderId}</strong> has been updated to <strong>${status}</strong>.</p>
            ${
              cName || tUrl
                ? `<div style="background:#faf6ef;border:1px solid #d4a34e;border-radius:12px;padding:16px;margin:20px 0;">
                    ${cName ? `<p style="margin:0 0 6px;"><strong>Courier Partner:</strong> ${cName}</p>` : ""}
                    ${tNum ? `<p style="margin:0 0 12px;"><strong>Tracking / Order No:</strong> <code>${tNum}</code></p>` : ""}
                    ${
                      tUrl
                        ? `<a href="${tUrl}" style="display:inline-block;background:#171e35;color:#faf6ef;text-decoration:none;padding:10px 20px;border-radius:999px;font-weight:bold;font-size:13px;">Track Your Shipment →</a>`
                        : ""
                    }
                  </div>`
                : ""
            }
            <p style="color:#666;font-size:12px;">You can also view live order updates anytime in your Gujju ni Dukan Account → My Orders.</p>
          </div>
        `,
      });
      return {
        success: true,
        emailSent: mail.sent,
        emailNote: mail.note,
        customerEmail,
      };
    }

    return {
      success: true,
      emailSent: false,
      emailNote: "Order updated (no customer email linked to this order).",
    };
  } catch (error) {
    console.error("[MySQL] updateAdminOrderStatusInDb error:", error);
    return { success: false };
  }
}

/**
 * Admin / Seller action: Update full product details, images, variants, specs, price, stock & status
 */
export async function updateAdminProductInDb(
  productId: string,
  data: {
    name: string;
    price: number;
    mrp: number;
    stock: number;
    status: "Active" | "Draft" | "Archived";
    description?: string | undefined;
    category?: string | undefined;
    image?: string | undefined;
    images?: string[] | undefined;
    tag?: string | undefined;
    gujjuCashEarn?: number | undefined;
    gujjuCashPrice?: number | undefined;
    specs?: Record<string, string> | undefined;
    variants?:
      | {
          skuCode?: string | undefined;
          color?: string | undefined;
          size?: string | undefined;
          price: number;
          mrp?: number | undefined;
          stock: number;
          image?: string | undefined;
          images?: string[] | undefined;
          available?: boolean | undefined;
        }[]
      | undefined;
  },
): Promise<boolean> {
  try {
    await ensureGujjuCashSchema();
    const prodSets = ["name = ?", "status = ?"];
    const prodVals: (string | number | null)[] = [data.name.trim(), data.status];
    if (data.description !== undefined) {
      prodSets.push("description = ?");
      prodVals.push(data.description.trim());
    }
    if (data.category !== undefined && data.category.trim()) {
      prodSets.push("category_id = ?");
      prodVals.push(data.category.trim());
    }
    if (data.tag !== undefined) {
      prodSets.push("tag = ?");
      prodVals.push(data.tag.trim() || null);
    }
    if (data.gujjuCashEarn !== undefined) {
      prodSets.push("gujju_cash_earn = ?");
      prodVals.push(Math.max(0, Math.round(Number(data.gujjuCashEarn) || 0)));
    }
    if (data.gujjuCashPrice !== undefined) {
      prodSets.push("gujju_cash_price = ?");
      prodVals.push(Math.max(0, Math.round(Number(data.gujjuCashPrice) || 0)));
    }
    if (data.specs !== undefined) {
      prodSets.push("specs = ?");
      prodVals.push(JSON.stringify(data.specs));
    }
    prodVals.push(productId);
    await query<ResultSetHeader>(
      `UPDATE products SET ${prodSets.join(", ")} WHERE id = ?`,
      prodVals,
    );

    if (data.variants && data.variants.length > 0) {
      // Replace SKUs cleanly with proper unique `id` (varchar PK), unique `sku_code`, and valid ENUM status
      await query<ResultSetHeader>(`DELETE FROM product_images WHERE product_id = ?`, [productId]).catch(() => {});
      await query<ResultSetHeader>(`DELETE FROM product_skus WHERE product_id = ?`, [productId]);

      const usedSkuCodes = new Set<string>();
      for (let i = 0; i < data.variants.length; i++) {
        const v = data.variants[i];
        if (!v) continue;
        const skuId = `sku-${productId.slice(0, 20)}-${Date.now().toString(36)}-${i}`;
        const rawCode =
          v.skuCode?.trim() || `${productId.slice(0, 12).toUpperCase()}-V${i + 1}`;
        let skuCode = rawCode.slice(0, 90);
        if (usedSkuCodes.has(skuCode.toLowerCase())) {
          skuCode = `${rawCode.slice(0, 82)}-${i + 1}`;
        }
        usedSkuCodes.add(skuCode.toLowerCase());

        const vImg = (v.image || v.images?.[0] || data.image || "").trim() || null;
        const skuStatus =
          v.available === false
            ? "Discontinued"
            : v.stock === 0
              ? "OutOfStock"
              : "Active";

        await query<ResultSetHeader>(
          `INSERT INTO product_skus (id, product_id, sku_code, color, size, price, mrp, stock_quantity, image, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
           ON DUPLICATE KEY UPDATE
             sku_code = CONCAT(VALUES(sku_code), '-', SUBSTRING(MD5(RAND()), 1, 4)),
             color = VALUES(color),
             size = VALUES(size),
             price = VALUES(price),
             mrp = VALUES(mrp),
             stock_quantity = VALUES(stock_quantity),
             image = VALUES(image),
             status = VALUES(status)`,
          [
            skuId,
            productId,
            skuCode,
            v.color?.trim() || null,
            v.size?.trim() || null,
            v.price,
            v.mrp ?? v.price,
            v.stock,
            vImg,
            skuStatus,
          ],
        );

        // Save all gallery images belonging to this specific variant linked via sku_id
        const vGallery = Array.from(
          new Set([...(v.images ?? []), ...(v.image ? [v.image] : [])].map((u) => u.trim()).filter(Boolean)),
        );
        for (let g = 0; g < vGallery.length; g++) {
          await query<ResultSetHeader>(
            `INSERT INTO product_images (product_id, sku_id, url, display_order) VALUES (?, ?, ?, ?)`,
            [productId, skuId, vGallery[g]!, i * 100 + g],
          ).catch((imgErr) => {
            console.warn("[MySQL] product_images insert warning:", (imgErr as Error).message);
          });
        }
      }
    } else {
      const skuSets = ["price = ?", "mrp = ?", "stock_quantity = ?"];
      const skuVals: (string | number)[] = [data.price, data.mrp, data.stock];
      if (data.image !== undefined && data.image.trim()) {
        skuSets.push("image = ?");
        skuVals.push(data.image.trim());
      }
      skuVals.push(productId);
      await query<ResultSetHeader>(
        `UPDATE product_skus SET ${skuSets.join(", ")} WHERE product_id = ?`,
        skuVals,
      );
    }

    // Only sync product_images separately when variants were NOT already synced above
    if (!data.variants || data.variants.length === 0) {
      if (data.images && data.images.length > 0) {
        await query<ResultSetHeader>(`DELETE FROM product_images WHERE product_id = ?`, [productId]).catch(() => {});
        for (let i = 0; i < data.images.length; i++) {
          await query<ResultSetHeader>(
            `INSERT INTO product_images (product_id, url, display_order) VALUES (?, ?, ?)`,
            [productId, data.images[i]!, i],
          ).catch(() => {});
        }
      } else if (data.image !== undefined && data.image.trim()) {
        await query<ResultSetHeader>(
          `UPDATE product_images SET url = ? WHERE product_id = ? AND display_order = 0`,
          [data.image.trim(), productId],
        ).catch(() => {});
      }
    }
    return true;
  } catch (error) {
    console.error("[MySQL] updateAdminProductInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Delete or archive a product in MySQL
 */
export async function deleteAdminProductInDb(productId: string): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(`DELETE FROM products WHERE id = ?`, [productId]);
    return res.affectedRows > 0;
  } catch {
    // If referenced by order_items FK, archive it instead
    try {
      const res = await query<ResultSetHeader>(
        `UPDATE products SET status = 'Archived' WHERE id = ?`,
        [productId],
      );
      return res.affectedRows > 0;
    } catch (error) {
      console.error("[MySQL] deleteAdminProductInDb error:", error);
      return false;
    }
  }
}

export interface AdminOrderItemDetail {
  id: number;
  productName: string;
  vendorName: string;
  variant: string | null;
  unitPrice: number;
  quantity: number;
  commissionAmount: number;
  vendorPayable: number;
  fulfillmentStatus: string;
}

/**
 * Admin action: Fetch line-item breakdown for an order
 */
export async function getAdminOrderDetailsInDb(orderId: string): Promise<AdminOrderItemDetail[]> {
  try {
    const rows = await query<RowDataPacket[]>(
      `SELECT 
        oi.id,
        oi.product_name,
        COALESCE(v.name, oi.vendor_id) AS vendor_name,
        oi.variant,
        oi.unit_price,
        oi.quantity,
        oi.commission_amount,
        oi.vendor_payable,
        oi.fulfillment_status
       FROM order_items oi
       LEFT JOIN vendors v ON oi.vendor_id = v.id
       WHERE oi.order_id = ?`,
      [orderId],
    );
    return rows.map((r) => ({
      id: Number(r["id"]),
      productName: String(r["product_name"]),
      vendorName: String(r["vendor_name"]),
      variant: r["variant"] ? String(r["variant"]) : null,
      unitPrice: Number(r["unit_price"]),
      quantity: Number(r["quantity"]),
      commissionAmount: Number(r["commission_amount"]),
      vendorPayable: Number(r["vendor_payable"]),
      fulfillmentStatus: String(r["fulfillment_status"]),
    }));
  } catch (error) {
    console.error("[MySQL] getAdminOrderDetailsInDb error:", error);
    return [];
  }
}

/**
 * Admin action: Update order payment status ('Pending' | 'Paid' | 'Failed' | 'Refunded')
 */
export async function updateAdminPaymentStatusInDb(
  orderId: string,
  paymentStatus: "Pending" | "Paid" | "Failed" | "Refunded",
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE orders SET payment_status = ? WHERE id = ?`,
      [paymentStatus, orderId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateAdminPaymentStatusInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Create a promotional coupon in MySQL
 */
export async function createCouponInDb(data: {
  code: string;
  pct: number;
  minSpend: number;
  label: string;
  expiresAt?: string | undefined;
  maxTotalUses?: number | null | undefined;
  perUserLimit?: number | undefined;
  firstOrderOnly?: boolean | undefined;
  newUserDays?: number | null | undefined;
  maxDiscountAmount?: number | null | undefined;
}): Promise<{ success: boolean; error?: string }> {
  try {
    await ensureCouponRulesSchema();
    const code = data.code.trim().toUpperCase();
    const maxTotal =
      data.maxTotalUses !== undefined && data.maxTotalUses !== null && data.maxTotalUses > 0
        ? Math.round(data.maxTotalUses)
        : null;
    const perUser =
      data.perUserLimit !== undefined ? Math.max(0, Math.round(data.perUserLimit)) : 1;
    const firstOnly = Boolean(data.firstOrderOnly);
    const newDays =
      data.newUserDays !== undefined && data.newUserDays !== null && data.newUserDays > 0
        ? Math.round(data.newUserDays)
        : null;
    const maxDisc =
      data.maxDiscountAmount !== undefined &&
      data.maxDiscountAmount !== null &&
      data.maxDiscountAmount > 0
        ? Math.round(data.maxDiscountAmount)
        : null;

    await query<ResultSetHeader>(
      `INSERT INTO coupons (code, pct, min_spend, label, is_active, expires_at, max_total_uses, per_user_limit, first_order_only, new_user_days, max_discount_amount)
       VALUES (?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         pct = VALUES(pct),
         min_spend = VALUES(min_spend),
         label = VALUES(label),
         is_active = 1,
         expires_at = VALUES(expires_at),
         max_total_uses = VALUES(max_total_uses),
         per_user_limit = VALUES(per_user_limit),
         first_order_only = VALUES(first_order_only),
         new_user_days = VALUES(new_user_days),
         max_discount_amount = VALUES(max_discount_amount)`,
      [
        code,
        data.pct,
        data.minSpend,
        data.label.trim(),
        data.expiresAt || null,
        maxTotal,
        perUser,
        firstOnly ? 1 : 0,
        newDays,
        maxDisc,
      ],
    );
    return { success: true };
  } catch (error) {
    console.error("[MySQL] createCouponInDb error:", error);
    return { success: false, error: (error as Error).message };
  }
}

/**
 * Admin action: Delete a coupon from MySQL
 */
export async function deleteCouponInDb(code: string): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(`DELETE FROM coupons WHERE code = ?`, [
      code.trim().toUpperCase(),
    ]);
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] deleteCouponInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Ban or activate a customer account
 */
export async function updateCustomerStatusInDb(
  userId: string,
  status: "active" | "inactive" | "banned",
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE users SET status = ? WHERE id = ? AND role = 'customer'`,
      [status, userId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateCustomerStatusInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Update customer loyalty tier
 */
export async function updateCustomerTierInDb(
  userId: string,
  tier: "Standard" | "Silver" | "Gold" | "Platinum",
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE users SET tier = ? WHERE id = ? AND role = 'customer'`,
      [tier, userId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateCustomerTierInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Reject a vendor payout request
 */
export async function rejectVendorPayoutInDb(payoutId: string): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE vendor_payouts SET status = 'Rejected' WHERE id = ? AND status = 'Requested'`,
      [payoutId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] rejectVendorPayoutInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Update category commission rate in MySQL
 */
export async function updateCategoryCommissionInDb(
  categoryId: string,
  commissionRate: number,
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE categories SET commission_rate = ? WHERE id = ?`,
      [commissionRate, categoryId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateCategoryCommissionInDb error:", error);
    return false;
  }
}

/**
 * Fetch all categories from MySQL
 */
export async function getDbCategories(): Promise<AdminCategoryRecord[]> {
  try {
    const rows = await query<RowDataPacket[]>(`
      SELECT c.id, c.name, c.slug, c.image, c.commission_rate, c.display_order, COUNT(p.id) AS product_count
      FROM categories c
      LEFT JOIN products p ON c.id = p.category_id
      GROUP BY c.id, c.name, c.slug, c.image, c.commission_rate, c.display_order
      ORDER BY c.display_order ASC, c.name ASC
    `);
    return rows.map((r) => ({
      id: String(r["id"]),
      name: String(r["name"]),
      slug: String(r["slug"] || r["id"]),
      image: r["image"] ? String(r["image"]) : null,
      commissionRate: Number(r["commission_rate"]) || 10,
      displayOrder: Number(r["display_order"]) || 0,
      productCount: Number(r["product_count"]) || 0,
    }));
  } catch {
    return [];
  }
}

function isDataTooLongError(err: unknown): boolean {
  const e = err as { code?: string; errno?: number; message?: string } | null;
  return (
    e?.code === "ER_DATA_TOO_LONG" ||
    e?.errno === 1406 ||
    Boolean(e?.message?.toLowerCase().includes("data too long"))
  );
}

/**
 * Create a new category in MySQL
 */
export async function createCategoryInDb(data: {
  name: string;
  image?: string | undefined;
  commissionRate?: number | undefined;
  displayOrder?: number | undefined;
}): Promise<{ success: boolean; category?: AdminCategoryRecord; error?: string }> {
  try {
    const cleanName = data.name.trim();
    const slug = cleanName
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/(^-|-$)/g, "");
    const id = slug || `cat-${Date.now().toString(36)}`;
    const rawImg = data.image?.trim() || "";
    const image = rawImg.length <= 350_000 ? rawImg || img.watch : img.watch;
    const commissionRate = data.commissionRate ?? 10;
    const displayOrder = data.displayOrder ?? 0;

    const runInsert = () =>
      query<ResultSetHeader>(
        `INSERT INTO categories (id, name, slug, image, commission_rate, display_order)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [id, cleanName, id, image, commissionRate, displayOrder],
      );

    try {
      await runInsert();
    } catch (insertErr) {
      if (isDataTooLongError(insertErr)) {
        await query<ResultSetHeader>(`ALTER TABLE categories MODIFY COLUMN image MEDIUMTEXT`);
        await runInsert();
      } else {
        throw insertErr;
      }
    }

    return {
      success: true,
      category: {
        id,
        name: cleanName,
        slug: id,
        image,
        commissionRate,
        displayOrder,
        productCount: 0,
      },
    };
  } catch (error) {
    const msg = (error as Error).message;
    console.error("[MySQL] createCategoryInDb error:", error);
    if (msg.toLowerCase().includes("duplicate")) {
      return { success: false, error: "A category with a matching name/slug already exists." };
    }
    return { success: false, error: msg };
  }
}

/**
 * Update a category in MySQL
 */
export async function updateCategoryInDb(
  id: string,
  data: { name: string; image?: string | undefined; commissionRate?: number | undefined; displayOrder?: number | undefined },
): Promise<boolean> {
  try {
    const rawImg = data.image?.trim();
    const image = rawImg && rawImg.length <= 350_000 ? rawImg : null;
    const runUpdate = () =>
      query<ResultSetHeader>(
        `UPDATE categories
         SET name = ?,
             image = COALESCE(?, image),
             commission_rate = COALESCE(?, commission_rate),
             display_order = COALESCE(?, display_order)
         WHERE id = ?`,
        [data.name.trim(), image, data.commissionRate ?? null, data.displayOrder ?? null, id],
      );

    let res: ResultSetHeader;
    try {
      res = await runUpdate();
    } catch (updateErr) {
      if (isDataTooLongError(updateErr)) {
        await query<ResultSetHeader>(`ALTER TABLE categories MODIFY COLUMN image MEDIUMTEXT`);
        res = await runUpdate();
      } else {
        throw updateErr;
      }
    }
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateCategoryInDb error:", error);
    return false;
  }
}

/**
 * Delete a category from MySQL (blocked if products still reference it)
 */
export async function deleteCategoryInDb(id: string): Promise<{ success: boolean; error?: string }> {
  try {
    const res = await query<ResultSetHeader>(`DELETE FROM categories WHERE id = ?`, [id]);
    if (res.affectedRows === 0) {
      return { success: false, error: "Category not found" };
    }
    return { success: true };
  } catch (error) {
    const msg = (error as Error).message;
    if (msg.toLowerCase().includes("foreign key") || msg.toLowerCase().includes("constraint")) {
      return {
        success: false,
        error: "Cannot delete this category because products are still assigned to it. Reassign or remove those products first.",
      };
    }
    console.error("[MySQL] deleteCategoryInDb error:", error);
    return { success: false, error: msg };
  }
}

async function ensureVendorOtpTable(): Promise<void> {
  await query<ResultSetHeader>(`
    CREATE TABLE IF NOT EXISTS vendor_password_otps (
      vendor_id VARCHAR(64) PRIMARY KEY,
      email VARCHAR(255) NOT NULL,
      otp_code VARCHAR(10) NOT NULL,
      expires_at DATETIME NOT NULL,
      created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
    )
  `);
}

/**
 * Generate and email a 6-digit OTP to the vendor's registered email for password reset.
 */
export async function sendVendorPasswordOtpInDb(
  vendorId: string,
  emailHint?: string,
): Promise<{
  success: boolean;
  email?: string;
  emailSent?: boolean;
  emailNote?: string;
  message?: string;
}> {
  try {
    await ensureVendorOtpTable();
    const vRows = await query<RowDataPacket[]>(
      `SELECT v.name, u.email
       FROM vendors v
       LEFT JOIN users u ON v.user_id = u.id
       WHERE v.id = ?
       LIMIT 1`,
      [vendorId],
    );
    let email = vRows[0]?.["email"] ? String(vRows[0]["email"]).trim() : "";
    const storeName = vRows[0]?.["name"] ? String(vRows[0]["name"]) : vendorId;

    if (!email && storeName) {
      const saRows = await query<RowDataPacket[]>(
        `SELECT email FROM seller_applications
         WHERE LOWER(store_name) = LOWER(?)
         ORDER BY submitted_at DESC
         LIMIT 1`,
        [storeName],
      ).catch(() => [] as RowDataPacket[]);
      email = saRows[0]?.["email"] ? String(saRows[0]["email"]).trim() : "";
    }
    if (!email && emailHint?.trim()) {
      email = emailHint.trim();
    }
    if (!email) {
      return { success: false, message: "No registered email found for this vendor account." };
    }

    const otpCode = String(Math.floor(100000 + Math.random() * 900000));
    await query<ResultSetHeader>(
      `INSERT INTO vendor_password_otps (vendor_id, email, otp_code, expires_at)
       VALUES (?, ?, ?, DATE_ADD(NOW(), INTERVAL 10 MINUTE))
       ON DUPLICATE KEY UPDATE
         email = VALUES(email),
         otp_code = VALUES(otp_code),
         expires_at = VALUES(expires_at)`,
      [vendorId, email, otpCode],
    );

    const mail = await sendTransactionalEmail({
      to: email,
      subject: `Password Reset OTP: ${otpCode} — Gujju ni Dukan`,
      html: `
        <div style="font-family:Arial,sans-serif;max-width:520px;margin:0 auto;padding:24px;border:1px solid #e7dfd1;border-radius:16px;">
          <h2 style="color:#171e35;margin-top:0;">Seller Password Reset OTP</h2>
          <p style="color:#444;">Hi <strong>${storeName}</strong>, use the following 6-digit OTP to reset your seller account password. This code is valid for 10 minutes.</p>
          <div style="background:#faf6ef;border:1px solid #d4a34e;border-radius:12px;padding:18px;text-align:center;margin:20px 0;">
            <span style="font-size:28px;font-weight:bold;letter-spacing:6px;color:#171e35;font-family:monospace;">${otpCode}</span>
          </div>
          <p style="color:#666;font-size:12px;">If you did not request this reset, you can safely ignore this email.</p>
        </div>
      `,
    });

    return {
      success: true,
      email,
      emailSent: mail.sent,
      emailNote: mail.note,
    };
  } catch (error) {
    console.error("[MySQL] sendVendorPasswordOtpInDb error:", error);
    return { success: false, message: "Could not send OTP right now." };
  }
}

/**
 * Verify OTP for a vendor and update their user password hash in MySQL.
 */
export async function resetVendorPasswordWithOtpInDb(
  vendorId: string,
  otp: string,
  newPassword: string,
): Promise<{ success: boolean; message: string }> {
  try {
    await ensureVendorOtpTable();
    const rows = await query<RowDataPacket[]>(
      `SELECT email, otp_code, expires_at, (expires_at < NOW()) AS is_expired
       FROM vendor_password_otps
       WHERE vendor_id = ?
       LIMIT 1`,
      [vendorId],
    );
    const row = rows[0];
    if (!row || String(row["otp_code"]).trim() !== otp.trim()) {
      return { success: false, message: "Invalid OTP. Please check the code sent to your email." };
    }
    if (Number(row["is_expired"]) === 1) {
      return { success: false, message: "OTP has expired. Please request a new OTP." };
    }

    const email = String(row["email"] || "").trim();
    const passwordHash = await bcrypt.hash(newPassword, 10);

    const res = await query<ResultSetHeader>(
      `UPDATE users
       SET password_hash = ?
       WHERE LOWER(email) = LOWER(?)
          OR id = (SELECT user_id FROM vendors WHERE id = ? LIMIT 1)`,
      [passwordHash, email, vendorId],
    );

    if (res.affectedRows === 0) {
      return { success: false, message: "Seller login account not found for this email." };
    }

    await query<ResultSetHeader>(`DELETE FROM vendor_password_otps WHERE vendor_id = ?`, [
      vendorId,
    ]);

    return { success: true, message: "Password updated successfully!" };
  } catch (error) {
    console.error("[MySQL] resetVendorPasswordWithOtpInDb error:", error);
    return { success: false, message: "Could not reset password." };
  }
}

/**
 * Update a vendor's business, KYC, pickup address, and bank payout details in MySQL
 * so changes immediately reflect in both the Vendor Dashboard and Admin Console (Vendors & Payouts).
 */
export async function updateVendorRegistrationDetailsInDb(
  vendorId: string,
  data: VendorBankAndContactDetails,
): Promise<{ success: boolean; bankDetails?: VendorBankAndContactDetails; message?: string }> {
  try {
    await ensureSellerAppDetailsColumn();
    const vRows = await query<RowDataPacket[]>(
      `SELECT v.id, v.name, v.user_id, u.email AS user_email
       FROM vendors v
       LEFT JOIN users u ON v.user_id = u.id
       WHERE v.id = ?
       LIMIT 1`,
      [vendorId],
    );
    const vr = vRows[0];
    const currentName = vr?.["name"] ? String(vr["name"]) : data.storeName;
    const userEmail = vr?.["user_email"] ? String(vr["user_email"]) : null;
    const userId = vr?.["user_id"] ? String(vr["user_id"]) : null;

    const cleanStoreName = data.storeName.trim() || currentName;
    const cleanOwner = (data.ownerName || "").trim();
    const cleanEmail = (data.email || userEmail || "").trim();
    const cleanCity = (data.city || "").trim() || "Ahmedabad";

    const detailsObj: SellerApplicationDetails = {
      phone: data.phone?.trim() || undefined,
      businessType: data.businessType?.trim() || undefined,
      gstin: data.gstin?.trim().toUpperCase() || undefined,
      pan: data.pan?.trim().toUpperCase() || undefined,
      address: data.address?.trim() || undefined,
      city: cleanCity,
      state: data.state?.trim() || undefined,
      pincode: data.pincode?.trim() || undefined,
      website: data.website?.trim() || undefined,
      accountHolder: data.accountHolder?.trim() || undefined,
      bankName: data.bankName?.trim() || undefined,
      accountNumber: data.accountNumber?.trim() || undefined,
      ifsc: data.ifsc?.trim().toUpperCase() || undefined,
    };
    const detailsJson = JSON.stringify(detailsObj);

    const saRows = await query<RowDataPacket[]>(
      `SELECT id FROM seller_applications
       WHERE LOWER(store_name) = LOWER(?)
          OR LOWER(store_name) = LOWER(?)
          OR (? IS NOT NULL AND LOWER(email) = LOWER(?))
       ORDER BY submitted_at DESC
       LIMIT 1`,
      [currentName, cleanStoreName, cleanEmail || null, cleanEmail || null],
    ).catch(() => [] as RowDataPacket[]);

    if (saRows[0]?.["id"]) {
      await query<ResultSetHeader>(
        `UPDATE seller_applications
         SET store_name = ?,
             owner_name = ?,
             email = ?,
             primary_category = COALESCE(?, primary_category),
             details_json = ?
         WHERE id = ?`,
        [
          cleanStoreName,
          cleanOwner || cleanStoreName,
          cleanEmail,
          detailsObj.businessType || null,
          detailsJson,
          Number(saRows[0]["id"]),
        ],
      );
    } else {
      await query<ResultSetHeader>(
        `INSERT INTO seller_applications (store_name, owner_name, email, primary_category, status, details_json)
         VALUES (?, ?, ?, ?, 'Approved', ?)`,
        [
          cleanStoreName,
          cleanOwner || cleanStoreName,
          cleanEmail,
          detailsObj.businessType || "General",
          detailsJson,
        ],
      );
    }

    if (vr) {
      await query<ResultSetHeader>(
        `UPDATE vendors SET name = ?, city = ? WHERE id = ?`,
        [cleanStoreName, cleanCity, vendorId],
      ).catch(() => {});
    }
    if (userId) {
      await query<ResultSetHeader>(
        `UPDATE users SET full_name = COALESCE(NULLIF(?, ''), full_name), phone = COALESCE(NULLIF(?, ''), phone) WHERE id = ?`,
        [cleanOwner, detailsObj.phone || "", userId],
      ).catch(() => {});
    }

    return {
      success: true,
      bankDetails: {
        storeName: cleanStoreName,
        ownerName: cleanOwner,
        email: cleanEmail,
        phone: detailsObj.phone,
        city: cleanCity,
        address: detailsObj.address,
        state: detailsObj.state,
        pincode: detailsObj.pincode,
        website: detailsObj.website,
        businessType: detailsObj.businessType,
        gstin: detailsObj.gstin,
        pan: detailsObj.pan,
        accountHolder: detailsObj.accountHolder,
        bankName: detailsObj.bankName,
        accountNumber: detailsObj.accountNumber,
        ifsc: detailsObj.ifsc,
      },
    };
  } catch (error) {
    console.error("[MySQL] updateVendorRegistrationDetailsInDb error:", error);
    return { success: false, message: "Could not save seller & bank details." };
  }
}

/* ============================================================================
 * Seller Subscription Plans, Quota Enforcement & WhatsApp Inquiry Logs
 * ========================================================================== */

import {
  calculateExtraProductSlotsPrice,
  calculatePlanTotalWithBanners,
  type BannerAddonSelection,
  type CategoryBannerMode,
  type ExtraProductTier,
} from "./pricing";

export interface SellerPlanRecord {
  id: string;
  name: string;
  price: number;
  durationDays: number;
  baseProductLimit: number;
  isFixedLimit: boolean;
  allowExtraProducts: boolean;
  extraTiers: ExtraProductTier[];
  allowHomeBanner: boolean;
  homeBannerPrice: number;
  allowCategoryBanner: boolean;
  categoryBannerSinglePrice: number;
  categoryBannerMultiPrice: number;
  isDefault: boolean;
  isActive: boolean;
  description: string;
}

export interface VendorPlanStatus {
  subscriptionId: string;
  planId: string;
  planName: string;
  pricePaid: number;
  baseLimit: number;
  extraSlots: number;
  extraPaid: number;
  hasHomeBanner: boolean;
  categoryBannerMode: CategoryBannerMode;
  bannerPaid: number;
  totalLimit: number;
  usedSlots: number;
  remainingSlots: number;
  isFixedLimit: boolean;
  allowExtraProducts: boolean;
  extraTiers: ExtraProductTier[];
  startsAt: string;
  expiresAt: string;
  daysLeft: number;
  isExpired: boolean;
}

export interface WhatsappInquiryLogRecord {
  id: string;
  productId: string;
  productName: string;
  vendorId: string;
  vendorName: string;
  variant: string | null;
  quantity: number;
  price: number;
  customerName: string;
  customerPhone: string;
  vendorWhatsapp: string;
  createdAt: string;
}

let plansAndLogsEnsured = false;

export async function ensureSellerPlansAndLogsTables(): Promise<void> {
  if (plansAndLogsEnsured) return;
  try {
    await query<ResultSetHeader>(`
      CREATE TABLE IF NOT EXISTS seller_plans (
        id VARCHAR(64) PRIMARY KEY,
        name VARCHAR(120) NOT NULL,
        price DECIMAL(10,2) NOT NULL DEFAULT 100.00,
        duration_days INT NOT NULL DEFAULT 30,
        base_product_limit INT NOT NULL DEFAULT 5,
        is_fixed_limit BOOLEAN NOT NULL DEFAULT TRUE,
        allow_extra_products BOOLEAN NOT NULL DEFAULT FALSE,
        extra_tiers_json TEXT NULL,
        is_default BOOLEAN NOT NULL DEFAULT FALSE,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        description VARCHAR(500) NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await query<ResultSetHeader>(`
      CREATE TABLE IF NOT EXISTS vendor_subscriptions (
        id VARCHAR(64) PRIMARY KEY,
        vendor_id VARCHAR(64) NOT NULL,
        plan_id VARCHAR(64) NOT NULL,
        plan_name VARCHAR(120) NOT NULL,
        price_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        base_limit INT NOT NULL DEFAULT 5,
        extra_slots INT NOT NULL DEFAULT 0,
        extra_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        is_fixed_limit BOOLEAN NOT NULL DEFAULT TRUE,
        allow_extra_products BOOLEAN NOT NULL DEFAULT FALSE,
        extra_tiers_json TEXT NULL,
        starts_at DATETIME NOT NULL,
        expires_at DATETIME NOT NULL,
        payment_ref VARCHAR(120) NULL,
        status ENUM('Active', 'Expired') NOT NULL DEFAULT 'Active',
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_vs_vendor (vendor_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await query<ResultSetHeader>(`
      CREATE TABLE IF NOT EXISTS whatsapp_inquiry_logs (
        id VARCHAR(64) PRIMARY KEY,
        product_id VARCHAR(64) NOT NULL,
        product_name VARCHAR(255) NOT NULL,
        vendor_id VARCHAR(64) NOT NULL,
        vendor_name VARCHAR(150) NOT NULL,
        variant VARCHAR(150) NULL,
        quantity INT NOT NULL DEFAULT 1,
        price DECIMAL(10,2) NOT NULL DEFAULT 0.00,
        customer_name VARCHAR(150) NOT NULL,
        customer_phone VARCHAR(30) NOT NULL,
        vendor_whatsapp VARCHAR(30) NOT NULL,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);

    await query<ResultSetHeader>(
      `ALTER TABLE vendor_subscriptions CONVERT TO CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci`,
    ).catch(() => {});

    for (const alterSql of [
      `ALTER TABLE seller_plans ADD COLUMN allow_home_banner BOOLEAN NOT NULL DEFAULT TRUE`,
      `ALTER TABLE seller_plans ADD COLUMN home_banner_price DECIMAL(10,2) NOT NULL DEFAULT 200.00`,
      `ALTER TABLE seller_plans ADD COLUMN allow_category_banner BOOLEAN NOT NULL DEFAULT TRUE`,
      `ALTER TABLE seller_plans ADD COLUMN category_banner_single_price DECIMAL(10,2) NOT NULL DEFAULT 150.00`,
      `ALTER TABLE seller_plans ADD COLUMN category_banner_multi_price DECIMAL(10,2) NOT NULL DEFAULT 300.00`,
      `ALTER TABLE vendor_subscriptions ADD COLUMN has_home_banner BOOLEAN NOT NULL DEFAULT FALSE`,
      `ALTER TABLE vendor_subscriptions ADD COLUMN category_banner_mode VARCHAR(20) NOT NULL DEFAULT 'none'`,
      `ALTER TABLE vendor_subscriptions ADD COLUMN banner_paid DECIMAL(10,2) NOT NULL DEFAULT 0.00`,
    ]) {
      await query<ResultSetHeader>(alterSql).catch(() => {});
    }

    const [cnt] = await query<RowDataPacket[]>(`SELECT COUNT(*) AS c FROM seller_plans`);
    if (Number(cnt?.["c"] || 0) === 0) {
      const proTiers: ExtraProductTier[] = [
        { minQty: 6, maxQty: 10, pricePerProduct: 5 },
        { minQty: 11, maxQty: 50, pricePerProduct: 4 },
        { minQty: 51, maxQty: null, pricePerProduct: 3 },
      ];
      await query<ResultSetHeader>(
        `INSERT INTO seller_plans (id, name, price, duration_days, base_product_limit, is_fixed_limit, allow_extra_products, extra_tiers_json, is_default, is_active, description)
         VALUES
           ('base-plan', 'Base Plan', 100.00, 30, 5, TRUE, FALSE, '[]', TRUE, TRUE, 'Default 30-day starter plan with 5 fixed product slots. Zero per-product commission.'),
           ('pro-plan', 'Pro Growth Plan', 500.00, 30, 5, FALSE, TRUE, ?, FALSE, TRUE, 'Replace out-of-stock products freely and unlock tiered extra product slots.')`,
        [JSON.stringify(proTiers)],
      ).catch(() => {});
    }

    plansAndLogsEnsured = true;
  } catch {
    // Non-fatal if DB offline
  }
}

function parseTiersJson(raw: unknown): ExtraProductTier[] {
  if (!raw) return [];
  try {
    const parsed = typeof raw === "string" ? JSON.parse(raw) : raw;
    if (!Array.isArray(parsed)) return [];
    return parsed
      .map((t) => ({
        minQty: Math.max(1, Number((t as ExtraProductTier).minQty) || 1),
        maxQty:
          (t as ExtraProductTier).maxQty === null || (t as ExtraProductTier).maxQty === undefined
            ? null
            : Math.max(1, Number((t as ExtraProductTier).maxQty)),
        pricePerProduct: Math.max(0, Number((t as ExtraProductTier).pricePerProduct) || 0),
      }))
      .sort((a, b) => a.minQty - b.minQty);
  } catch {
    return [];
  }
}

export async function getSellerPlansInDb(): Promise<SellerPlanRecord[]> {
  try {
    await ensureSellerPlansAndLogsTables();
    const rows = await query<RowDataPacket[]>(
      `SELECT id, name, price, duration_days, base_product_limit, is_fixed_limit, allow_extra_products, extra_tiers_json,
              allow_home_banner, home_banner_price, allow_category_banner, category_banner_single_price, category_banner_multi_price,
              is_default, is_active, description
       FROM seller_plans
       ORDER BY price ASC, created_at ASC`,
    );
    return rows.map((r) => ({
      id: String(r["id"]),
      name: String(r["name"]),
      price: Number(r["price"]) || 0,
      durationDays: Number(r["duration_days"]) || 30,
      baseProductLimit: Number(r["base_product_limit"]) || 5,
      isFixedLimit: Boolean(Number(r["is_fixed_limit"])),
      allowExtraProducts: Boolean(Number(r["allow_extra_products"])),
      extraTiers: parseTiersJson(r["extra_tiers_json"]),
      allowHomeBanner: r["allow_home_banner"] == null ? true : Boolean(Number(r["allow_home_banner"])),
      homeBannerPrice: r["home_banner_price"] == null ? 200 : Number(r["home_banner_price"]),
      allowCategoryBanner:
        r["allow_category_banner"] == null ? true : Boolean(Number(r["allow_category_banner"])),
      categoryBannerSinglePrice:
        r["category_banner_single_price"] == null ? 150 : Number(r["category_banner_single_price"]),
      categoryBannerMultiPrice:
        r["category_banner_multi_price"] == null ? 300 : Number(r["category_banner_multi_price"]),
      isDefault: Boolean(Number(r["is_default"])),
      isActive: Boolean(Number(r["is_active"])),
      description: r["description"] ? String(r["description"]) : "",
    }));
  } catch {
    return [];
  }
}

export async function saveSellerPlanInDb(data: {
  id?: string | undefined;
  name: string;
  price: number;
  durationDays: number;
  baseProductLimit: number;
  isFixedLimit: boolean;
  allowExtraProducts: boolean;
  extraTiers: ExtraProductTier[];
  allowHomeBanner?: boolean | undefined;
  homeBannerPrice?: number | undefined;
  allowCategoryBanner?: boolean | undefined;
  categoryBannerSinglePrice?: number | undefined;
  categoryBannerMultiPrice?: number | undefined;
  isDefault: boolean;
  isActive: boolean;
  description?: string | undefined;
}): Promise<{ success: boolean; plan?: SellerPlanRecord }> {
  try {
    await ensureSellerPlansAndLogsTables();
    const cleanId =
      data.id?.trim() ||
      data.name
        .toLowerCase()
        .replace(/[^a-z0-9]+/g, "-")
        .replace(/(^-|-$)/g, "") +
        "-" +
        Date.now().toString(36).slice(-4);

    if (data.isDefault) {
      await query<ResultSetHeader>(`UPDATE seller_plans SET is_default = FALSE`);
    }

    const allowHomeBanner = data.allowHomeBanner !== false;
    const homeBannerPrice = Math.max(0, Number(data.homeBannerPrice ?? 200));
    const allowCategoryBanner = data.allowCategoryBanner !== false;
    const categoryBannerSinglePrice = Math.max(0, Number(data.categoryBannerSinglePrice ?? 150));
    const categoryBannerMultiPrice = Math.max(0, Number(data.categoryBannerMultiPrice ?? 300));

    const tiersJson = JSON.stringify(data.extraTiers || []);
    await query<ResultSetHeader>(
      `INSERT INTO seller_plans (id, name, price, duration_days, base_product_limit, is_fixed_limit, allow_extra_products, extra_tiers_json, allow_home_banner, home_banner_price, allow_category_banner, category_banner_single_price, category_banner_multi_price, is_default, is_active, description)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         name = VALUES(name),
         price = VALUES(price),
         duration_days = VALUES(duration_days),
         base_product_limit = VALUES(base_product_limit),
         is_fixed_limit = VALUES(is_fixed_limit),
         allow_extra_products = VALUES(allow_extra_products),
         extra_tiers_json = VALUES(extra_tiers_json),
         allow_home_banner = VALUES(allow_home_banner),
         home_banner_price = VALUES(home_banner_price),
         allow_category_banner = VALUES(allow_category_banner),
         category_banner_single_price = VALUES(category_banner_single_price),
         category_banner_multi_price = VALUES(category_banner_multi_price),
         is_default = VALUES(is_default),
         is_active = VALUES(is_active),
         description = VALUES(description)`,
      [
        cleanId,
        data.name.trim(),
        data.price,
        data.durationDays,
        data.baseProductLimit,
        data.isFixedLimit ? 1 : 0,
        data.allowExtraProducts ? 1 : 0,
        tiersJson,
        allowHomeBanner ? 1 : 0,
        homeBannerPrice,
        allowCategoryBanner ? 1 : 0,
        categoryBannerSinglePrice,
        categoryBannerMultiPrice,
        data.isDefault ? 1 : 0,
        data.isActive ? 1 : 0,
        (data.description || "").trim(),
      ],
    );

    return {
      success: true,
      plan: {
        id: cleanId,
        name: data.name.trim(),
        price: data.price,
        durationDays: data.durationDays,
        baseProductLimit: data.baseProductLimit,
        isFixedLimit: data.isFixedLimit,
        allowExtraProducts: data.allowExtraProducts,
        extraTiers: data.extraTiers || [],
        allowHomeBanner,
        homeBannerPrice,
        allowCategoryBanner,
        categoryBannerSinglePrice,
        categoryBannerMultiPrice,
        isDefault: data.isDefault,
        isActive: data.isActive,
        description: (data.description || "").trim(),
      },
    };
  } catch (err) {
    console.error("[MySQL] saveSellerPlanInDb error:", err);
    return { success: false };
  }
}

export async function deleteSellerPlanInDb(id: string): Promise<boolean> {
  try {
    await ensureSellerPlansAndLogsTables();
    const res = await query<ResultSetHeader>(`DELETE FROM seller_plans WHERE id = ?`, [id]);
    return res.affectedRows > 0;
  } catch {
    return false;
  }
}

export async function getVendorPlanStatusInDb(vendorId: string): Promise<VendorPlanStatus | null> {
  try {
    await ensureSellerPlansAndLogsTables();
    const subRows = await query<RowDataPacket[]>(
      `SELECT id, plan_id, plan_name, price_paid, base_limit, extra_slots, extra_paid, has_home_banner, category_banner_mode, banner_paid, is_fixed_limit, allow_extra_products, extra_tiers_json,
              DATE_FORMAT(starts_at, '%Y-%m-%d %H:%i') AS starts_at_str,
              DATE_FORMAT(expires_at, '%Y-%m-%d %H:%i') AS expires_at_str,
              DATEDIFF(expires_at, NOW()) AS days_left,
              (expires_at < NOW()) AS is_expired
       FROM vendor_subscriptions
       WHERE vendor_id = ?
       ORDER BY created_at DESC
       LIMIT 1`,
      [vendorId],
    );

    let sub = subRows[0];
    if (!sub) {
      const plans = await getSellerPlansInDb();
      const defPlan = plans.find((p) => p.isDefault && p.isActive) ?? plans.find((p) => p.isActive) ?? plans[0];
      if (!defPlan) return null;
      const subId = `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
      await query<ResultSetHeader>(
        `INSERT INTO vendor_subscriptions (id, vendor_id, plan_id, plan_name, price_paid, base_limit, extra_slots, extra_paid, is_fixed_limit, allow_extra_products, extra_tiers_json, starts_at, expires_at, payment_ref, status)
         VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, NOW(), DATE_ADD(NOW(), INTERVAL ? DAY), 'DEFAULT_PLAN', 'Active')`,
        [
          subId,
          vendorId,
          defPlan.id,
          defPlan.name,
          defPlan.price,
          defPlan.baseProductLimit,
          defPlan.isFixedLimit ? 1 : 0,
          defPlan.allowExtraProducts ? 1 : 0,
          JSON.stringify(defPlan.extraTiers),
          defPlan.durationDays,
        ],
      );
      const refreshed = await query<RowDataPacket[]>(
        `SELECT id, plan_id, plan_name, price_paid, base_limit, extra_slots, extra_paid, has_home_banner, category_banner_mode, banner_paid, is_fixed_limit, allow_extra_products, extra_tiers_json,
                DATE_FORMAT(starts_at, '%Y-%m-%d %H:%i') AS starts_at_str,
                DATE_FORMAT(expires_at, '%Y-%m-%d %H:%i') AS expires_at_str,
                DATEDIFF(expires_at, NOW()) AS days_left,
                (expires_at < NOW()) AS is_expired
         FROM vendor_subscriptions WHERE id = ? LIMIT 1`,
        [subId],
      );
      sub = refreshed[0];
    }

    if (!sub) return null;

    const isFixedLimit = Boolean(Number(sub["is_fixed_limit"]));
    const baseLimit = Number(sub["base_limit"]) || 5;
    const extraSlots = Number(sub["extra_slots"]) || 0;
    const totalLimit = baseLimit + extraSlots;

    let usedSlots = 0;
    if (isFixedLimit) {
      const [cnt] = await query<RowDataPacket[]>(
        `SELECT COUNT(*) AS c FROM products WHERE vendor_id = ?`,
        [vendorId],
      );
      usedSlots = Number(cnt?.["c"] || 0);
    } else {
      const [cnt] = await query<RowDataPacket[]>(
        `SELECT COUNT(*) AS c FROM (
           SELECT p.id, COALESCE(SUM(s.stock_quantity), 0) AS total_stock
           FROM products p
           LEFT JOIN product_skus s ON p.id = s.product_id
           WHERE p.vendor_id = ?
           GROUP BY p.id
           HAVING total_stock > 0
         ) t`,
        [vendorId],
      );
      usedSlots = Number(cnt?.["c"] || 0);
    }

    const daysLeft = Math.max(0, Number(sub["days_left"] ?? 0));
    const isExpired = Boolean(Number(sub["is_expired"]));

    const rawBannerMode = String(sub["category_banner_mode"] || "none");
    const categoryBannerMode: CategoryBannerMode =
      rawBannerMode === "single" || rawBannerMode === "multiple" ? rawBannerMode : "none";

    return {
      subscriptionId: String(sub["id"]),
      planId: String(sub["plan_id"]),
      planName: String(sub["plan_name"]),
      pricePaid: Number(sub["price_paid"]) || 0,
      baseLimit,
      extraSlots,
      extraPaid: Number(sub["extra_paid"]) || 0,
      hasHomeBanner: Boolean(Number(sub["has_home_banner"] ?? 0)),
      categoryBannerMode,
      bannerPaid: Number(sub["banner_paid"] ?? 0),
      totalLimit,
      usedSlots,
      remainingSlots: Math.max(0, totalLimit - usedSlots),
      isFixedLimit,
      allowExtraProducts: Boolean(Number(sub["allow_extra_products"])),
      extraTiers: parseTiersJson(sub["extra_tiers_json"]),
      startsAt: String(sub["starts_at_str"] || ""),
      expiresAt: String(sub["expires_at_str"] || ""),
      daysLeft,
      isExpired,
    };
  } catch (err) {
    console.error("[MySQL] getVendorPlanStatusInDb error:", err);
    return null;
  }
}

export async function subscribeVendorPlanInDb(
  vendorId: string,
  planId: string,
  paymentRef?: string,
  bannerSelection?: BannerAddonSelection,
): Promise<{ success: boolean; status?: VendorPlanStatus | null; message?: string }> {
  try {
    await ensureSellerPlansAndLogsTables();
    const plans = await getSellerPlansInDb();
    const plan = plans.find((p) => p.id === planId);
    if (!plan) {
      return { success: false, message: "Selected plan not found." };
    }

    const prevRows = await query<RowDataPacket[]>(
      `SELECT expires_at FROM vendor_subscriptions WHERE vendor_id = ? ORDER BY created_at DESC LIMIT 1`,
      [vendorId],
    );
    const nowMs = Date.now();
    const dayMs = 24 * 60 * 60 * 1000;
    const cycleMs = plan.durationDays * dayMs;

    let startDateObj = new Date(nowMs);
    let expireDateObj = new Date(nowMs + cycleMs);

    if (prevRows[0]?.["expires_at"]) {
      const prevExp = new Date(String(prevRows[0]["expires_at"]));
      if (!Number.isNaN(prevExp.getTime())) {
        let cycleStart = prevExp.getTime();
        let cycleEnd = cycleStart + cycleMs;
        // Fixed billing cycle: advance in fixed durationDays increments until cycleEnd > now
        // (e.g. 5 days late on a 30-day plan -> 25 days remaining in the current cycle)
        while (cycleEnd <= nowMs) {
          cycleStart = cycleEnd;
          cycleEnd = cycleStart + cycleMs;
        }
        startDateObj = new Date(cycleStart);
        expireDateObj = new Date(cycleEnd);
      }
    }

    const fmtMySqlDt = (d: Date) =>
      `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}:${String(d.getSeconds()).padStart(2, "0")}`;

    const sel: BannerAddonSelection = {
      includeHomeBanner: Boolean(bannerSelection?.includeHomeBanner && plan.allowHomeBanner),
      categoryBannerMode: plan.allowCategoryBanner
        ? (bannerSelection?.categoryBannerMode ?? "none")
        : "none",
    };
    const pricingBreakdown = calculatePlanTotalWithBanners(plan.price, plan, sel);

    const subId = `sub-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    await query<ResultSetHeader>(
      `UPDATE vendor_subscriptions SET status = 'Expired' WHERE vendor_id = ? AND status = 'Active'`,
      [vendorId],
    );
    await query<ResultSetHeader>(
      `INSERT INTO vendor_subscriptions (id, vendor_id, plan_id, plan_name, price_paid, base_limit, extra_slots, extra_paid, has_home_banner, category_banner_mode, banner_paid, is_fixed_limit, allow_extra_products, extra_tiers_json, starts_at, expires_at, payment_ref, status)
       VALUES (?, ?, ?, ?, ?, ?, 0, 0, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
      [
        subId,
        vendorId,
        plan.id,
        plan.name,
        pricingBreakdown.totalPayable,
        plan.baseProductLimit,
        sel.includeHomeBanner ? 1 : 0,
        sel.categoryBannerMode,
        pricingBreakdown.bannerTotalFee,
        plan.isFixedLimit ? 1 : 0,
        plan.allowExtraProducts ? 1 : 0,
        JSON.stringify(plan.extraTiers),
        fmtMySqlDt(startDateObj),
        fmtMySqlDt(expireDateObj),
        paymentRef || `RZP-${Date.now().toString(36).toUpperCase()}`,
      ],
    );

    const status = await getVendorPlanStatusInDb(vendorId);
    return { success: true, status };
  } catch (err) {
    console.error("[MySQL] subscribeVendorPlanInDb error:", err);
    return { success: false, message: "Could not activate plan." };
  }
}

export async function purchaseVendorExtraSlotsInDb(
  vendorId: string,
  extraCount: number,
  paymentRef?: string,
): Promise<{ success: boolean; status?: VendorPlanStatus | null; charged?: number; message?: string }> {
  try {
    const current = await getVendorPlanStatusInDb(vendorId);
    if (!current) {
      return { success: false, message: "No active seller plan found." };
    }
    if (current.isExpired) {
      return { success: false, message: "Your plan has expired. Please renew first." };
    }
    if (!current.allowExtraProducts) {
      return {
        success: false,
        message: "Extra product slots are not allowed on your current plan. Please upgrade to Pro Plan.",
      };
    }

    const { totalCost } = calculateExtraProductSlotsPrice(
      extraCount,
      current.extraTiers,
      current.totalLimit,
    );

    await query<ResultSetHeader>(
      `UPDATE vendor_subscriptions
       SET extra_slots = extra_slots + ?,
           extra_paid = extra_paid + ?,
           payment_ref = COALESCE(?, payment_ref)
       WHERE id = ?`,
      [extraCount, totalCost, paymentRef || null, current.subscriptionId],
    );

    const updated = await getVendorPlanStatusInDb(vendorId);
    return { success: true, status: updated, charged: totalCost };
  } catch (err) {
    console.error("[MySQL] purchaseVendorExtraSlotsInDb error:", err);
    return { success: false, message: "Could not purchase extra product slots." };
  }
}

export async function purchaseVendorBannerAddonInDb(
  vendorId: string,
  addon: { includeHomeBanner?: boolean; categoryBannerMode?: CategoryBannerMode },
  paymentRef?: string,
): Promise<{ success: boolean; status?: VendorPlanStatus | null; charged?: number; message?: string }> {
  try {
    const current = await getVendorPlanStatusInDb(vendorId);
    if (!current) {
      return { success: false, message: "No active seller plan found." };
    }
    if (current.isExpired) {
      return { success: false, message: "Your plan has expired. Please renew first." };
    }

    const plans = await getSellerPlansInDb();
    const plan = plans.find((p) => p.id === current.planId);
    if (!plan) {
      return { success: false, message: "Current plan configuration not found." };
    }

    const addHome = Boolean(addon.includeHomeBanner && !current.hasHomeBanner && plan.allowHomeBanner);
    const homeFee = addHome ? Math.max(0, Number(plan.homeBannerPrice) || 0) : 0;

    let newCategoryMode: CategoryBannerMode = current.categoryBannerMode;
    let catFee = 0;
    const requestedCat = addon.categoryBannerMode ?? "none";
    if (plan.allowCategoryBanner) {
      if (current.categoryBannerMode === "none" && requestedCat === "single") {
        newCategoryMode = "single";
        catFee = Math.max(0, Number(plan.categoryBannerSinglePrice) || 0);
      } else if (current.categoryBannerMode === "none" && requestedCat === "multiple") {
        newCategoryMode = "multiple";
        catFee = Math.max(0, Number(plan.categoryBannerMultiPrice) || 0);
      } else if (current.categoryBannerMode === "single" && requestedCat === "multiple") {
        newCategoryMode = "multiple";
        catFee = Math.max(
          0,
          (Number(plan.categoryBannerMultiPrice) || 0) -
            (Number(plan.categoryBannerSinglePrice) || 0),
        );
      }
    }

    const totalAddonFee = homeFee + catFee;
    if (!addHome && newCategoryMode === current.categoryBannerMode) {
      return { success: false, message: "Select at least one new banner add-on to purchase." };
    }

    await query<ResultSetHeader>(
      `UPDATE vendor_subscriptions
       SET has_home_banner = ?,
           category_banner_mode = ?,
           banner_paid = banner_paid + ?,
           price_paid = price_paid + ?,
           payment_ref = COALESCE(?, payment_ref)
       WHERE id = ?`,
      [
        current.hasHomeBanner || addHome ? 1 : 0,
        newCategoryMode,
        totalAddonFee,
        totalAddonFee,
        paymentRef || null,
        current.subscriptionId,
      ],
    );

    const updated = await getVendorPlanStatusInDb(vendorId);
    return { success: true, status: updated, charged: totalAddonFee };
  } catch (err) {
    console.error("[MySQL] purchaseVendorBannerAddonInDb error:", err);
    return { success: false, message: "Could not purchase banner add-on." };
  }
}

export type AdminVendorSubscriptionRecord = {
  id: string;
  vendorId: string;
  vendorName: string;
  planId: string;
  planName: string;
  pricePaid: number;
  baseLimit: number;
  extraSlots: number;
  extraPaid: number;
  hasHomeBanner: boolean;
  categoryBannerMode: CategoryBannerMode;
  bannerPaid: number;
  uploadedBannersCount: number;
  isFixedLimit: boolean;
  startsAt: string;
  expiresAt: string;
  purchasedAt: string;
  daysLeft: number;
  overdueDays: number;
  lateDays: number;
  grantedDays: number;
  isExpired: boolean;
  paymentRef: string;
  status: string;
};

export async function getAllVendorSubscriptionsInDb(): Promise<AdminVendorSubscriptionRecord[]> {
  try {
    await ensureSellerPlansAndLogsTables();
    await ensureCategoryBannersTable();
    const rows = await query<RowDataPacket[]>(
      `SELECT vs.id,
              vs.vendor_id,
              COALESCE(v.name, vs.vendor_id) AS vendor_name,
              vs.plan_id,
              vs.plan_name,
              vs.price_paid,
              vs.base_limit,
              vs.extra_slots,
              vs.extra_paid,
              vs.has_home_banner,
              vs.category_banner_mode,
              vs.banner_paid,
              vs.is_fixed_limit,
              DATE_FORMAT(vs.starts_at, '%Y-%m-%d %H:%i') AS starts_at_str,
              DATE_FORMAT(vs.expires_at, '%Y-%m-%d %H:%i') AS expires_at_str,
              DATE_FORMAT(vs.created_at, '%Y-%m-%d %H:%i') AS purchased_at_str,
              GREATEST(0, DATEDIFF(vs.expires_at, NOW())) AS days_left,
              GREATEST(0, DATEDIFF(NOW(), vs.expires_at)) AS overdue_days,
              GREATEST(0, DATEDIFF(vs.created_at, vs.starts_at)) AS late_days,
              GREATEST(0, DATEDIFF(vs.expires_at, vs.created_at)) AS granted_days,
              (vs.expires_at < NOW()) AS is_expired,
              vs.payment_ref,
              vs.status,
              (SELECT COUNT(*) FROM category_banners cb WHERE cb.vendor_id COLLATE utf8mb4_unicode_ci = vs.vendor_id COLLATE utf8mb4_unicode_ci) AS banner_count
       FROM vendor_subscriptions vs
       LEFT JOIN vendors v ON v.id COLLATE utf8mb4_unicode_ci = vs.vendor_id COLLATE utf8mb4_unicode_ci
       ORDER BY vs.created_at DESC`,
    );

    return rows.map((r) => {
      const rawCatMode = String(r["category_banner_mode"] || "none");
      const categoryBannerMode: CategoryBannerMode =
        rawCatMode === "single" || rawCatMode === "multiple" ? rawCatMode : "none";
      const isExpired = Boolean(Number(r["is_expired"]));
      return {
        id: String(r["id"]),
        vendorId: String(r["vendor_id"]),
        vendorName: String(r["vendor_name"] || r["vendor_id"]),
        planId: String(r["plan_id"]),
        planName: String(r["plan_name"]),
        pricePaid: Number(r["price_paid"]) || 0,
        baseLimit: Number(r["base_limit"]) || 5,
        extraSlots: Number(r["extra_slots"]) || 0,
        extraPaid: Number(r["extra_paid"]) || 0,
        hasHomeBanner: Boolean(Number(r["has_home_banner"] ?? 0)),
        categoryBannerMode,
        bannerPaid: Number(r["banner_paid"] ?? 0),
        uploadedBannersCount: Number(r["banner_count"]) || 0,
        isFixedLimit: Boolean(Number(r["is_fixed_limit"])),
        startsAt: String(r["starts_at_str"] || ""),
        expiresAt: String(r["expires_at_str"] || ""),
        purchasedAt: String(r["purchased_at_str"] || ""),
        daysLeft: isExpired ? 0 : Math.max(0, Number(r["days_left"] ?? 0)),
        overdueDays: isExpired ? Math.max(0, Number(r["overdue_days"] ?? 0)) : 0,
        lateDays: Math.max(0, Number(r["late_days"] ?? 0)),
        grantedDays: Math.max(0, Number(r["granted_days"] ?? 0)),
        isExpired,
        paymentRef: r["payment_ref"] ? String(r["payment_ref"]) : "",
        status: String(r["status"] || (isExpired ? "Expired" : "Active")),
      };
    });
  } catch (err) {
    console.error("[MySQL] getAllVendorSubscriptionsInDb error:", err);
    return [];
  }
}

export async function logWhatsappInquiryInDb(data: {
  productId: string;
  productName: string;
  vendorId: string;
  vendorName: string;
  variant?: string | undefined;
  quantity: number;
  price: number;
  customerName: string;
  customerPhone: string;
  vendorWhatsapp: string;
}): Promise<boolean> {
  try {
    await ensureSellerPlansAndLogsTables();
    const id = `wa-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`;
    await query<ResultSetHeader>(
      `INSERT INTO whatsapp_inquiry_logs (id, product_id, product_name, vendor_id, vendor_name, variant, quantity, price, customer_name, customer_phone, vendor_whatsapp)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
      [
        id,
        data.productId,
        data.productName,
        data.vendorId,
        data.vendorName,
        data.variant || null,
        data.quantity,
        data.price,
        data.customerName,
        data.customerPhone,
        data.vendorWhatsapp,
      ],
    );
    return true;
  } catch (err) {
    console.error("[MySQL] logWhatsappInquiryInDb error:", err);
    return false;
  }
}

export async function getWhatsappInquiryLogsInDb(): Promise<WhatsappInquiryLogRecord[]> {
  try {
    await ensureSellerPlansAndLogsTables();
    const rows = await query<RowDataPacket[]>(
      `SELECT id, product_id, product_name, vendor_id, vendor_name, variant, quantity, price, customer_name, customer_phone, vendor_whatsapp,
              DATE_FORMAT(created_at, '%Y-%m-%d %H:%i') AS created_at_str
       FROM whatsapp_inquiry_logs
       ORDER BY created_at DESC
       LIMIT 300`,
    );
    return rows.map((r) => ({
      id: String(r["id"]),
      productId: String(r["product_id"]),
      productName: String(r["product_name"]),
      vendorId: String(r["vendor_id"]),
      vendorName: String(r["vendor_name"]),
      variant: r["variant"] ? String(r["variant"]) : null,
      quantity: Number(r["quantity"]) || 1,
      price: Number(r["price"]) || 0,
      customerName: String(r["customer_name"]),
      customerPhone: String(r["customer_phone"]),
      vendorWhatsapp: String(r["vendor_whatsapp"]),
      createdAt: String(r["created_at_str"] || ""),
    }));
  } catch {
    return [];
  }
}

/* ============================================================================
 * Dynamic Category Page Banners (Rotational)
 * ========================================================================== */

export interface CategoryBannerRecord {
  id: string;
  categoryId: string;
  vendorId?: string | null;
  title: string;
  subtitle: string;
  image: string;
  ctaText: string;
  redirectUrl: string;
  displayOrder: number;
  isActive: boolean;
}

let categoryBannersEnsured = false;

async function ensureCategoryBannersTable(): Promise<void> {
  if (categoryBannersEnsured) return;
  try {
    await query<ResultSetHeader>(`
      CREATE TABLE IF NOT EXISTS category_banners (
        id VARCHAR(64) PRIMARY KEY,
        category_id VARCHAR(64) NOT NULL,
        vendor_id VARCHAR(64) NULL,
        title VARCHAR(180) NULL,
        subtitle VARCHAR(300) NULL,
        image MEDIUMTEXT NOT NULL,
        cta_text VARCHAR(80) NULL,
        redirect_url VARCHAR(300) NULL,
        display_order INT NOT NULL DEFAULT 0,
        is_active BOOLEAN NOT NULL DEFAULT TRUE,
        created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
        INDEX idx_cb_cat (category_id)
      ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci
    `);
    await query<ResultSetHeader>(
      `ALTER TABLE category_banners ADD COLUMN vendor_id VARCHAR(64) NULL`,
    ).catch(() => {});
    categoryBannersEnsured = true;
  } catch {
    // Non-fatal if DB offline
  }
}

export async function getCategoryBannersInDb(
  categoryId?: string,
): Promise<CategoryBannerRecord[]> {
  try {
    await ensureCategoryBannersTable();
    const rows = categoryId
      ? await query<RowDataPacket[]>(
          `SELECT cb.id, cb.category_id, cb.vendor_id, cb.title, cb.subtitle, cb.image, cb.cta_text, cb.redirect_url, cb.display_order, cb.is_active
           FROM category_banners cb
           WHERE cb.category_id = ?
             AND (
               cb.vendor_id IS NULL
               OR cb.vendor_id = ''
               OR EXISTS (
                 SELECT 1 FROM vendor_subscriptions vs
                 WHERE vs.vendor_id COLLATE utf8mb4_unicode_ci = cb.vendor_id COLLATE utf8mb4_unicode_ci
                   AND vs.id = (
                     SELECT vs2.id FROM vendor_subscriptions vs2
                     WHERE vs2.vendor_id COLLATE utf8mb4_unicode_ci = cb.vendor_id COLLATE utf8mb4_unicode_ci
                     ORDER BY vs2.created_at DESC
                     LIMIT 1
                   )
                   AND vs.expires_at >= NOW()
                   AND (
                     (cb.category_id = 'homepage' AND vs.has_home_banner = 1)
                     OR (cb.category_id <> 'homepage' AND vs.category_banner_mode IN ('single', 'multiple'))
                   )
               )
             )
           ORDER BY cb.display_order ASC, cb.created_at DESC`,
          [categoryId],
        )
      : await query<RowDataPacket[]>(
          `SELECT id, category_id, vendor_id, title, subtitle, image, cta_text, redirect_url, display_order, is_active
           FROM category_banners
           ORDER BY category_id ASC, display_order ASC, created_at DESC`,
        );

    return rows.map((r) => ({
      id: String(r["id"]),
      categoryId: String(r["category_id"]),
      vendorId: r["vendor_id"] ? String(r["vendor_id"]) : null,
      title: r["title"] ? String(r["title"]) : "",
      subtitle: r["subtitle"] ? String(r["subtitle"]) : "",
      image: String(r["image"]),
      ctaText: r["cta_text"] ? String(r["cta_text"]) : "",
      redirectUrl: r["redirect_url"] ? String(r["redirect_url"]) : "",
      displayOrder: Number(r["display_order"]) || 0,
      isActive: Boolean(Number(r["is_active"])),
    }));
  } catch {
    return [];
  }
}

export async function saveCategoryBannerInDb(data: {
  id?: string | undefined;
  categoryId: string;
  vendorId?: string | undefined;
  title?: string | undefined;
  subtitle?: string | undefined;
  image: string;
  ctaText?: string | undefined;
  redirectUrl?: string | undefined;
  displayOrder?: number | undefined;
  isActive?: boolean | undefined;
}): Promise<{ success: boolean; banner?: CategoryBannerRecord; error?: string }> {
  try {
    await ensureCategoryBannersTable();
    const id = data.id?.trim() || `cban-${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 5)}`;
    const displayOrder = Number(data.displayOrder) || 0;
    const isActive = data.isActive !== false;
    const vendorId = data.vendorId?.trim() || null;

    await query<ResultSetHeader>(
      `INSERT INTO category_banners (id, category_id, vendor_id, title, subtitle, image, cta_text, redirect_url, display_order, is_active)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
       ON DUPLICATE KEY UPDATE
         category_id = VALUES(category_id),
         vendor_id = COALESCE(VALUES(vendor_id), vendor_id),
         title = VALUES(title),
         subtitle = VALUES(subtitle),
         image = VALUES(image),
         cta_text = VALUES(cta_text),
         redirect_url = VALUES(redirect_url),
         display_order = VALUES(display_order),
         is_active = VALUES(is_active)`,
      [
        id,
        data.categoryId.trim(),
        vendorId,
        (data.title || "").trim(),
        (data.subtitle || "").trim(),
        data.image.trim(),
        (data.ctaText || "").trim(),
        (data.redirectUrl || "").trim(),
        displayOrder,
        isActive ? 1 : 0,
      ],
    );

    return {
      success: true,
      banner: {
        id,
        categoryId: data.categoryId.trim(),
        vendorId,
        title: (data.title || "").trim(),
        subtitle: (data.subtitle || "").trim(),
        image: data.image.trim(),
        ctaText: (data.ctaText || "").trim(),
        redirectUrl: (data.redirectUrl || "").trim(),
        displayOrder,
        isActive,
      },
    };
  } catch (err) {
    console.error("[MySQL] saveCategoryBannerInDb error:", err);
    return { success: false, error: (err as Error).message };
  }
}

export async function deleteCategoryBannerInDb(id: string): Promise<boolean> {
  try {
    await ensureCategoryBannersTable();
    const res = await query<ResultSetHeader>(`DELETE FROM category_banners WHERE id = ?`, [id]);
    return res.affectedRows > 0;
  } catch {
    return false;
  }
}
