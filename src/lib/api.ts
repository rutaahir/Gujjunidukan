import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getDbProducts,
  getDbProductById,
  getDbVendors,
  saveOrderToDb,
  saveSellerAppToDb,
  getVendorDashboardData,
  updateVendorProductStock,
  updateVendorProductStatus,
  updateVendorOrderItemStatus,
  createVendorProduct,
  requestVendorPayout,
  getAdminConsoleData,
  updateSellerAppStatus,
  releaseVendorPayout,
  updateVendorCommission,
  getProductReviews,
  submitProductReview,
  getUserOrders,
  validateCouponInDb,
  cancelOrderInDb,
  toggleWishlistInDb,
  getUserWishlist,
  updateVendorProfileInDb,
  toggleCouponInDb,
  updateVendorStatusInDb,
  updateAdminOrderStatusInDb,
  updateAdminProductInDb,
  deleteAdminProductInDb,
  getAdminOrderDetailsInDb,
  updateAdminPaymentStatusInDb,
  createCouponInDb,
  deleteCouponInDb,
  updateCustomerStatusInDb,
  updateCustomerTierInDb,
  rejectVendorPayoutInDb,
  updateCategoryCommissionInDb,
  getDbCategories,
  createCategoryInDb,
  updateCategoryInDb,
  deleteCategoryInDb,
} from "./marketplace.server";
import type { CategoryId } from "./data";
import { COUPONS } from "./pricing";
import {
  registerUser,
  loginUser,
  getUserProfile,
  updateUserProfile,
  getUserAddresses,
  addUserAddress,
  deleteUserAddress,
} from "./auth.server";

export const fetchProductsFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getDbProducts();
});

export const fetchProductByIdFn = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    return await getDbProductById(id);
  });

export const fetchVendorsFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getDbVendors();
});

const submitOrderSchema = z.object({
  id: z.string().min(3).max(50),
  userId: z.string().min(1).max(36).optional(),
  subtotal: z.number().nonnegative().optional(),
  discount: z.number().nonnegative().optional(),
  shippingFee: z.number().nonnegative().optional(),
  total: z.number().nonnegative(),
  couponCode: z.string().max(50).optional(),
  status: z.string().min(1).max(32),
  shippingMethod: z.enum(["standard", "express"]).optional(),
  paymentMethod: z.enum(["card", "upi", "netbanking", "cod"]).optional(),
  address: z.string().min(3).max(500),
  items: z
    .array(
      z.object({
        id: z.string().min(1).max(50),
        qty: z.number().int().min(1).max(20),
        variant: z.string().max(100).optional(),
      }),
    )
    .min(1),
});

export const submitOrderFn = createServerFn({ method: "POST" })
  .validator((order: z.infer<typeof submitOrderSchema>) => submitOrderSchema.parse(order))
  .handler(async ({ data: order }) => {
    return await saveOrderToDb(order);
  });

const sellerAppSchema = z.object({
  storeName: z.string().trim().min(2).max(150),
  ownerName: z.string().trim().min(2).max(150),
  email: z.string().trim().email().max(255),
  category: z.string().trim().min(2).max(100),
});

export const submitSellerAppFn = createServerFn({ method: "POST" })
  .validator((app: z.infer<typeof sellerAppSchema>) => sellerAppSchema.parse(app))
  .handler(async ({ data: app }) => {
    return await saveSellerAppToDb(app);
  });

// --- AUTHENTICATION & USER SERVER FUNCTIONS ---

const registerSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(6).max(128),
  fullName: z.string().trim().min(2).max(150),
  phone: z.string().trim().max(20).optional(),
  role: z.enum(["customer", "vendor"]).optional(),
});

export const registerUserFn = createServerFn({ method: "POST" })
  .validator((data: z.infer<typeof registerSchema>) => registerSchema.parse(data))
  .handler(async ({ data }) => {
    return await registerUser(data);
  });

const loginSchema = z.object({
  email: z.string().trim().email().max(255),
  password: z.string().min(1).max(128),
});

export const loginUserFn = createServerFn({ method: "POST" })
  .validator((data: z.infer<typeof loginSchema>) => loginSchema.parse(data))
  .handler(async ({ data }) => {
    return await loginUser(data);
  });

export const getUserProfileFn = createServerFn({ method: "GET" })
  .validator((userId: string) => userId)
  .handler(async ({ data: userId }) => {
    return await getUserProfile(userId);
  });

export const updateUserProfileFn = createServerFn({ method: "POST" })
  .validator((data: { userId: string; fullName?: string; phone?: string }) => data)
  .handler(async ({ data }) => {
    return await updateUserProfile(data.userId, {
      ...(data.fullName ? { fullName: data.fullName } : {}),
      ...(data.phone ? { phone: data.phone } : {}),
    });
  });

export const getUserAddressesFn = createServerFn({ method: "GET" })
  .validator((userId: string) => userId)
  .handler(async ({ data: userId }) => {
    return await getUserAddresses(userId);
  });

export const addUserAddressFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      userId: string;
      recipientName: string;
      phone: string;
      streetAddress: string;
      city: string;
      state: string;
      postalCode: string;
      addressType?: "Home" | "Work" | "Other";
      isDefault?: boolean;
    }) => data,
  )
  .handler(async ({ data }) => {
    const { userId, ...addressData } = data;
    return await addUserAddress(userId, addressData);
  });

export const deleteUserAddressFn = createServerFn({ method: "POST" })
  .validator((data: { userId: string; addressId: string }) => data)
  .handler(async ({ data }) => {
    return await deleteUserAddress(data.userId, data.addressId);
  });


/**
 * Vendor Dashboard RPC Functions
 */
export const getVendorDashboardDataFn = createServerFn({ method: "GET" })
  .validator((vendorId: string) => vendorId)
  .handler(async ({ data: vendorId }) => {
    return await getVendorDashboardData(vendorId);
  });

export const updateVendorStockFn = createServerFn({ method: "POST" })
  .validator((data: { productId: string; newStock: number }) =>
    z.object({ productId: z.string().min(1), newStock: z.number().int().min(0).max(100000) }).parse(data),
  )
  .handler(async ({ data }) => {
    return await updateVendorProductStock(data.productId, data.newStock);
  });

export const updateVendorProductStatusFn = createServerFn({ method: "POST" })
  .validator((data: { productId: string; status: "Active" | "Draft" | "Archived" }) => data)
  .handler(async ({ data }) => {
    return await updateVendorProductStatus(data.productId, data.status);
  });

export const updateVendorOrderStatusFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      itemId: string;
      status: "Processing" | "Packed" | "Shipped" | "Delivered" | "Cancelled";
      awbNumber?: string;
    }) =>
      z
        .object({
          itemId: z.string().min(1),
          status: z.enum(["Processing", "Packed", "Shipped", "Delivered", "Cancelled"]),
          awbNumber: z.string().max(100).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateVendorOrderItemStatus(data.itemId, data.status, data.awbNumber);
  });

const createProductSchema = z.object({
  vendorId: z.string().min(1).max(50),
  name: z.string().trim().min(2).max(255),
  description: z.string().trim().max(4000).default(""),
  category: z.string().trim().min(1).max(50),
  price: z.number().positive(),
  mrp: z.number().positive(),
  stock: z.number().int().min(0).max(100000),
  brand: z.string().trim().max(100).optional(),
  image: z.string().trim().max(2000000).optional(),
  colors: z.array(z.string().trim().min(1).max(50)).optional(),
  sizes: z.array(z.string().trim().min(1).max(50)).optional(),
  specs: z.record(z.string(), z.string()).optional(),
  tag: z.string().trim().max(50).optional(),
  status: z.enum(["Active", "Draft"]).optional(),
});

export const createVendorProductFn = createServerFn({ method: "POST" })
  .validator((data: z.input<typeof createProductSchema>) => createProductSchema.parse(data))
  .handler(async ({ data }) => {
    return await createVendorProduct(data);
  });

export const requestVendorPayoutFn = createServerFn({ method: "POST" })
  .validator((data: { vendorId: string; amount: number }) => data)
  .handler(async ({ data }) => {
    return await requestVendorPayout(data.vendorId, data.amount);
  });


/**
 * Super Admin RPC Endpoints
 */
export const getAdminConsoleDataFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getAdminConsoleData();
});

export const updateSellerAppStatusFn = createServerFn({ method: "POST" })
  .validator((data: { appId: number; status: "Approved" | "Rejected" }) => data)
  .handler(async ({ data }) => {
    return await updateSellerAppStatus(data.appId, data.status);
  });

export const releaseVendorPayoutFn = createServerFn({ method: "POST" })
  .validator((data: { payoutId: string; referenceId?: string }) => data)
  .handler(async ({ data }) => {
    return await releaseVendorPayout(data.payoutId, data.referenceId);
  });

export const updateVendorCommissionFn = createServerFn({ method: "POST" })
  .validator((data: { vendorId: string; commissionRate: number }) =>
    z.object({ vendorId: z.string().min(1), commissionRate: z.number().min(0).max(50) }).parse(data),
  )
  .handler(async ({ data }) => {
    return await updateVendorCommission(data.vendorId, data.commissionRate);
  });


/**
 * Product Reviews RPC Endpoints
 */
export const getProductReviewsFn = createServerFn({ method: "GET" })
  .validator((productId: string) => productId)
  .handler(async ({ data: productId }) => {
    return await getProductReviews(productId);
  });

const reviewSchema = z.object({
  productId: z.string().min(1).max(50),
  userId: z.string().min(1).max(36),
  rating: z.number().int().min(1).max(5),
  title: z.string().trim().min(2).max(255),
  body: z.string().trim().min(5).max(2000),
});

export const submitProductReviewFn = createServerFn({ method: "POST" })
  .validator((data: z.infer<typeof reviewSchema>) => reviewSchema.parse(data))
  .handler(async ({ data }) => {
    return await submitProductReview(data);
  });

export const getUserOrdersFn = createServerFn({ method: "GET" })
  .validator((userId: string) => z.string().min(1).parse(userId))
  .handler(async ({ data: userId }) => {
    return await getUserOrders(userId);
  });

export const validateCouponFn = createServerFn({ method: "POST" })
  .validator((data: { code: string; subtotal: number }) =>
    z.object({ code: z.string().trim().min(1).max(50), subtotal: z.number().nonnegative() }).parse(data),
  )
  .handler(async ({ data }) => {
    const dbRes = await validateCouponInDb(data.code, data.subtotal);
    if (dbRes !== null) return dbRes;
    const clean = data.code.trim().toUpperCase();
    const fallback = COUPONS[clean];
    if (!fallback) {
      return { valid: false, code: clean, pct: 0, min: 0, label: "Invalid coupon code" };
    }
    return {
      valid: data.subtotal >= fallback.min,
      code: clean,
      pct: fallback.pct,
      min: fallback.min,
      label:
        data.subtotal >= fallback.min
          ? fallback.label
          : `Minimum spend ₹${fallback.min.toLocaleString("en-IN")} required`,
    };
  });

export const cancelOrderFn = createServerFn({ method: "POST" })
  .validator((data: { orderId: string; userId: string }) =>
    z.object({ orderId: z.string().min(1), userId: z.string().min(1) }).parse(data),
  )
  .handler(async ({ data }) => {
    return await cancelOrderInDb(data.orderId, data.userId);
  });

export const toggleWishlistFn = createServerFn({ method: "POST" })
  .validator((data: { userId: string; productId: string; add: boolean }) =>
    z.object({ userId: z.string().min(1), productId: z.string().min(1), add: z.boolean() }).parse(data),
  )
  .handler(async ({ data }) => {
    return await toggleWishlistInDb(data.userId, data.productId, data.add);
  });

export const getUserWishlistFn = createServerFn({ method: "GET" })
  .validator((userId: string) => z.string().min(1).parse(userId))
  .handler(async ({ data: userId }) => {
    return await getUserWishlist(userId);
  });

export const updateVendorProfileFn = createServerFn({ method: "POST" })
  .validator(
    (data: { vendorId: string; name: string; tagline: string; story: string; city: string }) =>
      z
        .object({
          vendorId: z.string().min(1),
          name: z.string().trim().min(2).max(150),
          tagline: z.string().trim().max(255),
          story: z.string().trim().max(2000),
          city: z.string().trim().min(2).max(100),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const { vendorId, ...profile } = data;
    return await updateVendorProfileInDb(vendorId, profile);
  });

export const toggleCouponFn = createServerFn({ method: "POST" })
  .validator((data: { code: string; isActive: boolean }) =>
    z.object({ code: z.string().min(1), isActive: z.boolean() }).parse(data),
  )
  .handler(async ({ data }) => {
    return await toggleCouponInDb(data.code, data.isActive);
  });

export const updateVendorStatusFn = createServerFn({ method: "POST" })
  .validator((data: { vendorId: string; status: "approved" | "pending" | "suspended" }) =>
    z
      .object({
        vendorId: z.string().min(1),
        status: z.enum(["approved", "pending", "suspended"]),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateVendorStatusInDb(data.vendorId, data.status);
  });

export const updateAdminOrderStatusFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      orderId: string;
      status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled";
    }) =>
      z
        .object({
          orderId: z.string().min(1),
          status: z.enum(["Processing", "Shipped", "Out for delivery", "Delivered", "Cancelled"]),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateAdminOrderStatusInDb(data.orderId, data.status);
  });

export const updateAdminProductFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      productId: string;
      name: string;
      price: number;
      mrp: number;
      stock: number;
      status: "Active" | "Draft" | "Archived";
    }) =>
      z
        .object({
          productId: z.string().min(1),
          name: z.string().trim().min(2).max(255),
          price: z.number().positive(),
          mrp: z.number().positive(),
          stock: z.number().int().min(0).max(100000),
          status: z.enum(["Active", "Draft", "Archived"]),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const { productId, ...patch } = data;
    return await updateAdminProductInDb(productId, patch);
  });

export const deleteAdminProductFn = createServerFn({ method: "POST" })
  .validator((productId: string) => z.string().min(1).parse(productId))
  .handler(async ({ data: productId }) => {
    return await deleteAdminProductInDb(productId);
  });

export const getAdminOrderDetailsFn = createServerFn({ method: "GET" })
  .validator((orderId: string) => z.string().min(1).parse(orderId))
  .handler(async ({ data: orderId }) => {
    return await getAdminOrderDetailsInDb(orderId);
  });

export const updateAdminPaymentStatusFn = createServerFn({ method: "POST" })
  .validator(
    (data: { orderId: string; paymentStatus: "Pending" | "Paid" | "Failed" | "Refunded" }) =>
      z
        .object({
          orderId: z.string().min(1),
          paymentStatus: z.enum(["Pending", "Paid", "Failed", "Refunded"]),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateAdminPaymentStatusInDb(data.orderId, data.paymentStatus);
  });

export const createCouponFn = createServerFn({ method: "POST" })
  .validator(
    (data: { code: string; pct: number; minSpend: number; label: string; expiresAt?: string }) =>
      z
        .object({
          code: z.string().trim().min(2).max(50),
          pct: z.number().int().min(1).max(90),
          minSpend: z.number().nonnegative(),
          label: z.string().trim().min(2).max(255),
          expiresAt: z.string().optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await createCouponInDb(data);
  });

export const deleteCouponFn = createServerFn({ method: "POST" })
  .validator((code: string) => z.string().min(1).parse(code))
  .handler(async ({ data: code }) => {
    return await deleteCouponInDb(code);
  });

export const updateCustomerStatusFn = createServerFn({ method: "POST" })
  .validator((data: { userId: string; status: "active" | "inactive" | "banned" }) =>
    z
      .object({
        userId: z.string().min(1),
        status: z.enum(["active", "inactive", "banned"]),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateCustomerStatusInDb(data.userId, data.status);
  });

export const updateCustomerTierFn = createServerFn({ method: "POST" })
  .validator((data: { userId: string; tier: "Standard" | "Silver" | "Gold" | "Platinum" }) =>
    z
      .object({
        userId: z.string().min(1),
        tier: z.enum(["Standard", "Silver", "Gold", "Platinum"]),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateCustomerTierInDb(data.userId, data.tier);
  });

export const rejectVendorPayoutFn = createServerFn({ method: "POST" })
  .validator((payoutId: string) => z.string().min(1).parse(payoutId))
  .handler(async ({ data: payoutId }) => {
    return await rejectVendorPayoutInDb(payoutId);
  });

export const updateCategoryCommissionFn = createServerFn({ method: "POST" })
  .validator((data: { categoryId: string; commissionRate: number }) =>
    z
      .object({
        categoryId: z.string().min(1),
        commissionRate: z.number().min(0).max(50),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateCategoryCommissionInDb(data.categoryId, data.commissionRate);
  });

export const fetchCategoriesFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getDbCategories();
});

export const createCategoryFn = createServerFn({ method: "POST" })
  .validator(
    (data: { name: string; image?: string; commissionRate?: number; displayOrder?: number }) =>
      z
        .object({
          name: z.string().trim().min(2).max(100),
          image: z.string().trim().max(500).optional(),
          commissionRate: z.number().min(0).max(50).optional(),
          displayOrder: z.number().int().min(0).max(999).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await createCategoryInDb(data);
  });

export const updateCategoryFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id: string;
      name: string;
      image?: string;
      commissionRate?: number;
      displayOrder?: number;
    }) =>
      z
        .object({
          id: z.string().min(1),
          name: z.string().trim().min(2).max(100),
          image: z.string().trim().max(500).optional(),
          commissionRate: z.number().min(0).max(50).optional(),
          displayOrder: z.number().int().min(0).max(999).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const { id, ...patch } = data;
    return await updateCategoryInDb(id, patch);
  });

export const deleteCategoryFn = createServerFn({ method: "POST" })
  .validator((id: string) => z.string().min(1).parse(id))
  .handler(async ({ data: id }) => {
    return await deleteCategoryInDb(id);
  });
