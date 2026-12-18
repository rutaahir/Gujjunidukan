import { query } from "./db.server";
import type { Product, Vendor, CategoryId } from "./data";
import { img, resolveImg } from "./images";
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

/**
 * Fetch products from MySQL with variant SKU aggregation
 */
export async function getDbProducts(): Promise<Product[]> {
  try {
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
        p.rating,
        p.reviews_count,
        s.id AS sku_id,
        s.sku_code,
        s.color,
        s.size,
        s.price,
        s.mrp,
        s.stock_quantity,
        s.image
      FROM products p
      INNER JOIN vendors v ON p.vendor_id = v.id
      LEFT JOIN product_skus s ON p.id = s.product_id
      WHERE p.status = 'Active'
      ORDER BY p.id, s.price ASC
    `);

    if (!rows || rows.length === 0) {
      return [];
    }

    const map = new Map<string, Product>();

    for (const r of rows) {
      const pid = r["id"];
      let product = map.get(pid);

      if (!product) {
        const primaryImage = resolveImg(
          r["image"] ||
            `https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600&auto=format&fit=crop&q=80`,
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
          specs: parsedSpecs,
          ...(r["tag"] ? { tag: r["tag"] } : {}),
        };
        map.set(pid, product);
      }

      if (r["color"] && !product.colors.includes(r["color"])) {
        product.colors.push(r["color"]);
      }
      if (r["size"]) {
        if (!product.sizes) {
          product.sizes = [];
        }
        if (!product.sizes.includes(r["size"])) {
          product.sizes.push(r["size"]);
        }
      }
      if (Number(r["stock_quantity"]) > product.stock) {
        product.stock = Number(r["stock_quantity"]);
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
 * Fetch vendors list from MySQL
 */
export async function getDbVendors(): Promise<Vendor[]> {
  try {
    const rows = await query<DbVendorRow[]>(`
      SELECT 
        id,
        name,
        slug,
        tagline,
        story,
        cover_image,
        logo_image,
        city,
        rating,
        followers_count,
        is_official,
        is_verified,
        commission_rate,
        status
      FROM vendors
      WHERE status = 'approved'
      ORDER BY followers_count DESC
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
    }));
  } catch (error) {
    console.warn(
      "[MySQL] Falling back to static vendors due to query error:",
      (error as Error).message,
    );
    return [];
  }
}

/**
 * Save a seller application into MySQL
 */
export async function saveSellerAppToDb(app: {
  storeName: string;
  ownerName: string;
  email: string;
  category: string;
}): Promise<boolean> {
  try {
    await query<ResultSetHeader>(
      `INSERT INTO seller_applications (store_name, owner_name, email, primary_category)
       VALUES (?, ?, ?, ?)`,
      [app.storeName, app.ownerName, app.email, app.category],
    );
    return true;
  } catch (error) {
    console.warn("[MySQL] saveSellerAppToDb failed:", (error as Error).message);
    return false;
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
  paymentMethod?: "card" | "upi" | "netbanking" | "cod" | undefined;
  address: string;
  items: { id: string; qty: number; variant?: string | undefined }[];
}): Promise<boolean> {
  try {
    const userId = order.userId || "usr_customer_1";
    const subtotal = order.subtotal || order.total;
    const discount = order.discount || 0;
    const shippingFee = order.shippingFee || 0;
    const shippingMethod = order.shippingMethod || "standard";
    const paymentMethod = order.paymentMethod || "card";

    // 1. Insert into orders table
    await query<ResultSetHeader>(
      `INSERT INTO orders 
        (id, user_id, subtotal, discount, shipping_fee, total, coupon_code, status, shipping_method, payment_method, payment_status, delivery_address)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Paid', ?)
       ON DUPLICATE KEY UPDATE status = VALUES(status)`,
      [
        order.id,
        userId,
        subtotal,
        discount,
        shippingFee,
        order.total,
        order.couponCode || null,
        order.status,
        shippingMethod,
        paymentMethod,
        order.address,
      ],
    );

    // 2. Insert order items & calculate vendor commissions & decrement matched SKU inventory
    for (const item of order.items) {
      const prodRows = await query<RowDataPacket[]>(
        `SELECT p.name, p.vendor_id, COALESCE(v.commission_rate, c.commission_rate, 10.00) AS commission_rate,
                s.id AS sku_id, s.price, s.stock_quantity, s.color, s.size
         FROM products p
         LEFT JOIN vendors v ON p.vendor_id = v.id
         LEFT JOIN categories c ON p.category_id = c.id
         LEFT JOIN product_skus s ON p.id = s.product_id AND s.status = 'Active'
         WHERE p.id = ?
         ORDER BY s.price ASC`,
        [item.id],
      );

      // Match SKU by variant string ("Color / Size", "Color", or "Size") if provided
      const matchedSku =
        (item.variant
          ? prodRows.find((r) => {
              const combo = [r["color"], r["size"]].filter(Boolean).join(" / ");
              return combo === item.variant || r["color"] === item.variant || r["size"] === item.variant;
            })
          : undefined) || prodRows[0];

      const vendorId = matchedSku ? matchedSku["vendor_id"] : "nexora";
      const prodName = matchedSku ? matchedSku["name"] : item.id;
      const skuId = matchedSku && matchedSku["sku_id"] ? matchedSku["sku_id"] : `sku_${item.id}`;
      const unitPrice =
        matchedSku && matchedSku["price"] != null
          ? Number(matchedSku["price"])
          : Math.round(order.total / Math.max(1, order.items.length));
      const commissionRate = matchedSku ? Number(matchedSku["commission_rate"]) : 10.0;
      const itemTotal = unitPrice * item.qty;
      const commissionAmount = Math.round((itemTotal * commissionRate) / 100);
      const vendorPayable = itemTotal - commissionAmount;

      await query<ResultSetHeader>(
        `INSERT INTO order_items 
          (order_id, vendor_id, product_id, sku_id, product_name, variant, unit_price, quantity, commission_rate, commission_amount, vendor_payable, fulfillment_status)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'Processing')`,
        [
          order.id,
          vendorId,
          item.id,
          skuId,
          prodName,
          item.variant || null,
          unitPrice,
          item.qty,
          commissionRate,
          commissionAmount,
          vendorPayable,
        ],
      );

      // 3. Decrement inventory only for the matched SKU
      if (matchedSku && matchedSku["sku_id"]) {
        await query<ResultSetHeader>(
          `UPDATE product_skus 
           SET stock_quantity = GREATEST(0, stock_quantity - ?) 
           WHERE id = ?`,
          [item.qty, skuId],
        );
      }
    }

    return true;
  } catch (error) {
    console.warn("[MySQL] saveOrderToDb failed:", (error as Error).message);
    return false;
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
  referenceId: string | null;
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
        awbNumber: r["awb_number"] ? String(r["awb_number"]) : null,
        status: r["status"],
        date: r["order_date"],
      };
    });

    // 3. Fetch payouts
    const payoutRows = await query<RowDataPacket[]>(
      `SELECT 
        id,
        amount,
        status,
        reference_id,
        DATE_FORMAT(created_at, '%Y-%m-%d') AS payout_date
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

    // 4. Fetch vendor profile
    const vendorRows = await query<RowDataPacket[]>(
      `SELECT name, tagline, story, city, commission_rate FROM vendors WHERE id = ? LIMIT 1`,
      [vendorId],
    );
    const profile: VendorProfileInfo | null = vendorRows[0]
      ? {
          name: String(vendorRows[0]["name"] || vendorId),
          tagline: String(vendorRows[0]["tagline"] || ""),
          story: String(vendorRows[0]["story"] || ""),
          city: String(vendorRows[0]["city"] || "Ahmedabad"),
          commissionRate:
            vendorRows[0]["commission_rate"] != null
              ? Number(vendorRows[0]["commission_rate"])
              : 10,
        }
      : null;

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

    return { stats, orders, products, payouts, profile, monthlyAnalytics };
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
 * Update fulfillment status for an order item in MySQL
 */
export async function updateVendorOrderItemStatus(
  itemId: string,
  status: "Processing" | "Packed" | "Shipped" | "Delivered" | "Cancelled",
  awbNumber?: string | undefined,
): Promise<boolean> {
  try {
    await query<ResultSetHeader>(
      `UPDATE order_items
       SET fulfillment_status = ?,
           awb_number = COALESCE(?, awb_number)
       WHERE id = ?`,
      [status, awbNumber?.trim() || null, itemId],
    );
    return true;
  } catch (error) {
    console.error("[MySQL] updateVendorOrderItemStatus error:", error);
    return false;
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
  colors?: string[] | undefined;
  sizes?: string[] | undefined;
  specs?: Record<string, string> | undefined;
  tag?: string | undefined;
  status?: "Active" | "Draft" | undefined;
}): Promise<{ success: boolean; productId?: string; error?: string }> {
  try {
    const slug = data.name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, "");
    const productId = `${slug || "prod"}-${Math.floor(1000 + Math.random() * 9000)}`;
    const brand = data.brand || "Nexora Exclusive";
    const rawImage = data.image || "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600";
    const image =
      rawImage.length > 500
        ? "https://images.unsplash.com/photo-1523275335684-37898b6baf30?w=600"
        : rawImage;
    const status = data.status || "Active";
    const specsJson = data.specs && Object.keys(data.specs).length > 0 ? JSON.stringify(data.specs) : null;

    // 1. Insert product
    await query<ResultSetHeader>(
      `INSERT INTO products (id, vendor_id, category_id, name, slug, brand, description, specs, tag, status)
       VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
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
      ],
    );

    // 2. Insert SKU matrix (color × size, or single default SKU)
    const colors = data.colors && data.colors.length > 0 ? data.colors : [null];
    const sizes = data.sizes && data.sizes.length > 0 ? data.sizes : [null];
    let idx = 0;
    for (const color of colors) {
      for (const size of sizes) {
        const skuCode = `SKU-${productId.toUpperCase()}-${idx}`;
        await query<ResultSetHeader>(
          `INSERT INTO product_skus (id, product_id, sku_code, color, size, price, mrp, stock_quantity, image, status)
           VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 'Active')`,
          [
            `sku_${productId}_${idx}`,
            productId,
            skuCode,
            color,
            size,
            data.price,
            data.mrp || data.price,
            data.stock ?? 10,
            image,
          ],
        );
        idx++;
      }
    }

    // 3. Insert primary product image
    await query<ResultSetHeader>(
      `INSERT INTO product_images (product_id, url, display_order) VALUES (?, ?, 0)`,
      [productId, image],
    );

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
  activeVendors: number;
  totalCustomers: number;
  pendingApprovals: number;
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
}

export interface AdminPayoutRecord {
  id: string;
  vendorId: string;
  vendorName: string;
  amount: number;
  status: "Requested" | "Processing" | "Paid" | "Rejected";
  date: string;
  referenceId: string | null;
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
}

export interface AdminProductRecord {
  id: string;
  name: string;
  vendorName: string;
  category: string;
  price: number;
  mrp?: number;
  stock: number;
  status: string;
  image: string | null;
}

export interface AdminCouponRecord {
  code: string;
  pct: number;
  min: number;
  label: string;
  active: boolean;
  expiresAt?: string | null;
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

    // 3. Fetch seller applications
    const appRows = await query<RowDataPacket[]>(`
      SELECT id, store_name, owner_name, email, primary_category, status, DATE_FORMAT(submitted_at, '%Y-%m-%d') AS submitted_at
      FROM seller_applications
      ORDER BY submitted_at DESC
    `);
    const sellerApps: AdminSellerApp[] = appRows.map((r) => ({
      id: Number(r["id"]),
      storeName: r["store_name"],
      ownerName: r["owner_name"],
      email: r["email"],
      category: r["primary_category"],
      status: r["status"],
      submittedAt: r["submitted_at"],
    }));

    // 4. Fetch all payouts
    const payoutRows = await query<RowDataPacket[]>(`
      SELECT 
        vp.id, 
        vp.vendor_id, 
        COALESCE(v.name, vp.vendor_id) AS vendor_name,
        vp.amount, 
        vp.status, 
        vp.reference_id, 
        DATE_FORMAT(vp.created_at, '%Y-%m-%d') AS payout_date
      FROM vendor_payouts vp
      LEFT JOIN vendors v ON vp.vendor_id = v.id
      ORDER BY vp.created_at DESC
    `);
    const payouts: AdminPayoutRecord[] = payoutRows.map((r) => ({
      id: r["id"],
      vendorId: r["vendor_id"],
      vendorName: r["vendor_name"],
      amount: Number(r["amount"]),
      status: r["status"],
      date: r["payout_date"],
      referenceId: r["reference_id"] || null,
    }));

    // 5. Aggregate platform totals
    const orderTotals = await query<RowDataPacket[]>(`
      SELECT 
        COUNT(*) AS total_orders,
        COALESCE(SUM(total), 0) AS gmv
      FROM orders
      WHERE status != 'Cancelled'
    `);
    const commissionTotals = await query<RowDataPacket[]>(`
      SELECT COALESCE(SUM(commission_amount), 0) AS total_commission
      FROM order_items
      WHERE fulfillment_status != 'Cancelled'
    `);
    const productCountRow = await query<RowDataPacket[]>(`SELECT COUNT(*) AS total_prods FROM products`);

    const gmv = Number(orderTotals[0]?.["gmv"]) || 0;
    const commissionEarned = Number(commissionTotals[0]?.["total_commission"]) || 0;
    const totalOrders = Number(orderTotals[0]?.["total_orders"]) || 0;
    const totalProducts = Number(productCountRow[0]?.["total_prods"]) || 0;
    const pendingApprovals = sellerApps.filter((a) => a.status === "Pending").length;

    const stats: AdminPlatformStats = {
      gmv,
      commissionEarned,
      totalOrders,
      activeVendors: vendors.filter((v) => v.status === "Active").length,
      totalCustomers: customers.length,
      pendingApprovals,
      totalProducts,
    };

    // 6. Fetch recent platform orders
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
        COUNT(oi.id) AS items_count,
        DATE_FORMAT(o.created_at, '%Y-%m-%d') AS order_date
      FROM orders o
      LEFT JOIN users u ON o.user_id = u.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN products p ON oi.product_id = p.id
      GROUP BY o.id, u.full_name, o.total, o.status, o.payment_method, o.payment_status, o.delivery_address, o.created_at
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
    }));

    // 7. Fetch platform products
    const prodRows = await query<RowDataPacket[]>(`
      SELECT 
        p.id,
        p.name,
        COALESCE(v.name, p.vendor_id) AS vendor_name,
        p.category_id AS category,
        COALESCE(MIN(s.price), 0) AS price,
        COALESCE(MAX(s.mrp), 0) AS mrp,
        COALESCE(SUM(s.stock_quantity), 0) AS stock,
        p.status,
        MIN(s.image) AS image
      FROM products p
      LEFT JOIN vendors v ON p.vendor_id = v.id
      LEFT JOIN product_skus s ON p.id = s.product_id
      GROUP BY p.id, p.name, v.name, p.vendor_id, p.category_id, p.status
      ORDER BY p.created_at DESC
      LIMIT 200
    `);
    const products: AdminProductRecord[] = prodRows.map((r) => ({
      id: String(r["id"]),
      name: String(r["name"]),
      vendorName: String(r["vendor_name"]),
      category: String(r["category"]),
      price: Number(r["price"]),
      mrp: Number(r["mrp"]),
      stock: Number(r["stock"]),
      status: String(r["status"]),
      image: r["image"] ? String(r["image"]) : null,
    }));

    // 8. Fetch coupons
    const couponRows = await query<RowDataPacket[]>(`
      SELECT code, pct, min_spend, label, is_active, DATE_FORMAT(expires_at, '%Y-%m-%d') AS expires_at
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
    };
  } catch (error) {
    console.error("[MySQL] getAdminConsoleData error:", error);
    return {
      stats: {
        gmv: 0,
        commissionEarned: 0,
        totalOrders: 0,
        activeVendors: 0,
        totalCustomers: 0,
        pendingApprovals: 0,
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
    };
  }
}

/**
 * Admin action: Approve or reject a seller onboarding application
 */
export async function updateSellerAppStatus(
  appId: number,
  status: "Approved" | "Rejected",
): Promise<boolean> {
  try {
    await query<ResultSetHeader>(`UPDATE seller_applications SET status = ? WHERE id = ?`, [
      status,
      appId,
    ]);

    if (status === "Approved") {
      // Find app row and provision vendor in `vendors` table
      const rows = await query<RowDataPacket[]>(
        `SELECT store_name, owner_name, email, primary_category FROM seller_applications WHERE id = ?`,
        [appId],
      );
      if (rows[0]) {
        const app = rows[0];
        const vendorId = app["store_name"].toLowerCase().replace(/[^a-z0-9]+/g, "-");
        await query<ResultSetHeader>(
          `INSERT INTO vendors (id, name, slug, tagline, story, city, status, is_verified, commission_rate)
           VALUES (?, ?, ?, ?, ?, 'Ahmedabad', 'approved', TRUE, 10.00)
           ON DUPLICATE KEY UPDATE status = 'approved'`,
          [
            vendorId,
            app["store_name"],
            vendorId,
            `Official store for ${app["store_name"]}`,
            `Official store for ${app["store_name"]} curated by ${app["owner_name"]}.`,
          ],
        );
      }
    }
    return true;
  } catch (error) {
    console.error("[MySQL] updateSellerAppStatus error:", error);
    return false;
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
}

/**
 * Fetch a customer's order history from MySQL
 */
export async function getUserOrders(userId: string): Promise<UserOrderRecord[]> {
  try {
    const orders = await query<RowDataPacket[]>(
      `SELECT id, total, status, delivery_address, DATE_FORMAT(created_at, '%Y-%m-%d') AS order_date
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
): Promise<{ valid: boolean; code: string; pct: number; min: number; label: string } | null> {
  try {
    const clean = code.trim().toUpperCase();
    const rows = await query<RowDataPacket[]>(
      `SELECT code, pct, min_spend, label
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
    return {
      valid: subtotal >= min,
      code: String(r["code"]),
      pct,
      min,
      label: subtotal >= min ? label : `Minimum spend ₹${min.toLocaleString("en-IN")} required`,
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

/**
 * Admin action: Update master order status in MySQL
 */
export async function updateAdminOrderStatusInDb(
  orderId: string,
  status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled",
): Promise<boolean> {
  try {
    const res = await query<ResultSetHeader>(
      `UPDATE orders SET status = ? WHERE id = ?`,
      [status, orderId],
    );
    return res.affectedRows > 0;
  } catch (error) {
    console.error("[MySQL] updateAdminOrderStatusInDb error:", error);
    return false;
  }
}

/**
 * Admin action: Update product name, price, MRP, stock, and status
 */
export async function updateAdminProductInDb(
  productId: string,
  data: { name: string; price: number; mrp: number; stock: number; status: "Active" | "Draft" | "Archived" },
): Promise<boolean> {
  try {
    await query<ResultSetHeader>(
      `UPDATE products SET name = ?, status = ? WHERE id = ?`,
      [data.name.trim(), data.status, productId],
    );
    await query<ResultSetHeader>(
      `UPDATE product_skus SET price = ?, mrp = ?, stock_quantity = ? WHERE product_id = ?`,
      [data.price, data.mrp, data.stock, productId],
    );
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
}): Promise<{ success: boolean; error?: string }> {
  try {
    const code = data.code.trim().toUpperCase();
    await query<ResultSetHeader>(
      `INSERT INTO coupons (code, pct, min_spend, label, is_active, expires_at)
       VALUES (?, ?, ?, ?, 1, ?)
       ON DUPLICATE KEY UPDATE pct = VALUES(pct), min_spend = VALUES(min_spend), label = VALUES(label), is_active = 1, expires_at = VALUES(expires_at)`,
      [code, data.pct, data.minSpend, data.label.trim(), data.expiresAt || null],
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
    const image = rawImg.length > 500 ? "" : rawImg || img.watch;
    const commissionRate = data.commissionRate ?? 10;
    const displayOrder = data.displayOrder ?? 0;

    await query<ResultSetHeader>(
      `INSERT INTO categories (id, name, slug, image, commission_rate, display_order)
       VALUES (?, ?, ?, ?, ?, ?)`,
      [id, cleanName, id, image, commissionRate, displayOrder],
    );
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
    console.error("[MySQL] createCategoryInDb error:", error);
    return { success: false, error: (error as Error).message };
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
    const image = rawImg && rawImg.length <= 500 ? rawImg : null;
    const res = await query<ResultSetHeader>(
      `UPDATE categories
       SET name = ?,
           image = COALESCE(?, image),
           commission_rate = COALESCE(?, commission_rate),
           display_order = COALESCE(?, display_order)
       WHERE id = ?`,
      [data.name.trim(), image, data.commissionRate ?? null, data.displayOrder ?? null, id],
    );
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
