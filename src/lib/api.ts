import { createServerFn } from "@tanstack/react-start";
import { z } from "zod";
import {
  getDbProducts,
  getDbProductById,
  getDbProductByIdAnyStatus,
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
  getAllAdminProductsInDb,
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
  getCourierServicesInDb,
  createCourierServiceInDb,
  deleteCourierServiceInDb,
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
  sendVendorPasswordOtpInDb,
  resetVendorPasswordWithOtpInDb,
  updateVendorRegistrationDetailsInDb,
  getSellerPlansInDb,
  saveSellerPlanInDb,
  deleteSellerPlanInDb,
  getVendorPlanStatusInDb,
  subscribeVendorPlanInDb,
  purchaseVendorExtraSlotsInDb,
  purchaseVendorBannerAddonInDb,
  getAllVendorSubscriptionsInDb,
  logWhatsappInquiryInDb,
  getWhatsappInquiryLogsInDb,
  getCategoryBannersInDb,
  saveCategoryBannerInDb,
  deleteCategoryBannerInDb,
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
import {
  createRazorpayOrderOnServer,
  verifyRazorpayPaymentOnServer,
} from "./razorpay.server";

export const fetchProductsFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getDbProducts();
});

export const fetchProductByIdFn = createServerFn({ method: "GET" })
  .validator((id: string) => id)
  .handler(async ({ data: id }) => {
    return await getDbProductById(id);
  });

export const fetchAdminProductByIdFn = createServerFn({ method: "GET" })
  .validator((id: string) => z.string().min(1).parse(id))
  .handler(async ({ data: id }) => {
    return await getDbProductByIdAnyStatus(id);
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
  paymentMethod: z.enum(["card", "upi", "netbanking", "cod", "gujju_cash"]).optional(),
  gujjuCashUsed: z.number().nonnegative().optional(),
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
  category: z.string().trim().max(100).optional(),
  details: z
    .object({
      businessType: z.string().max(120).optional(),
      phone: z.string().max(25).optional(),
      tagline: z.string().max(1000).optional(),
      gstin: z.string().max(30).optional(),
      pan: z.string().max(20).optional(),
      address: z.string().max(500).optional(),
      city: z.string().max(100).optional(),
      state: z.string().max(100).optional(),
      pincode: z.string().max(12).optional(),
      accountHolder: z.string().max(150).optional(),
      bankName: z.string().max(150).optional(),
      accountNumber: z.string().max(40).optional(),
      ifsc: z.string().max(20).optional(),
      website: z.string().max(255).optional(),
      selectedPlanId: z.string().max(64).optional(),
      selectedPlanName: z.string().max(120).optional(),
      planPricePaid: z.number().min(0).optional(),
      planPaymentRef: z.string().max(120).optional(),
      includeHomeBanner: z.boolean().optional(),
      categoryBannerMode: z.enum(["none", "single", "multiple"]).optional(),
    })
    .optional(),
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
      status: "Processing" | "Packed" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled";
      awbNumber?: string;
      courierName?: string;
      trackingNumber?: string;
      trackingUrl?: string;
    }) =>
      z
        .object({
          itemId: z.string().min(1),
          status: z.enum(["Processing", "Packed", "Shipped", "Out for delivery", "Delivered", "Cancelled"]),
          awbNumber: z.string().max(120).optional(),
          courierName: z.string().max(120).optional(),
          trackingNumber: z.string().max(120).optional(),
          trackingUrl: z.string().max(600).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await updateVendorOrderItemStatus(data.itemId, data.status, {
      awbNumber: data.awbNumber,
      courierName: data.courierName,
      trackingNumber: data.trackingNumber,
      trackingUrl: data.trackingUrl,
    });
  });

const productVariantSchema = z.object({
  skuCode: z.string().trim().max(100).optional(),
  color: z.string().trim().max(50).optional(),
  size: z.string().trim().max(50).optional(),
  price: z.number().positive(),
  mrp: z.number().positive(),
  stock: z.number().int().min(0).max(100000),
  image: z.string().trim().max(2000000).optional(),
  images: z.array(z.string().trim().max(2000000)).max(12).optional(),
  available: z.boolean().optional(),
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
  images: z.array(z.string().trim().max(2000000)).max(16).optional(),
  colors: z.array(z.string().trim().min(1).max(50)).optional(),
  sizes: z.array(z.string().trim().min(1).max(50)).optional(),
  variants: z.array(productVariantSchema).max(100).optional(),
  specs: z.record(z.string(), z.string()).optional(),
  tag: z.string().trim().max(50).optional(),
  status: z.enum(["Active", "Draft"]).optional(),
  gujjuCashEarn: z.number().nonnegative().optional(),
  gujjuCashPrice: z.number().nonnegative().optional(),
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
export const fetchAllAdminProductsFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getAllAdminProductsInDb();
});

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
  .validator((data: { code: string; subtotal: number; userId?: string }) =>
    z
      .object({
        code: z.string().trim().min(1).max(50),
        subtotal: z.number().nonnegative(),
        userId: z.string().max(64).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    const dbRes = await validateCouponInDb(data.code, data.subtotal, data.userId);
    if (dbRes !== null) return dbRes;
    const clean = data.code.trim().toUpperCase();
    const fallback = COUPONS[clean];
    if (!fallback) {
      return { valid: false, code: clean, pct: 0, min: 0, label: "Invalid coupon code", maxDiscountAmount: null };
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
      maxDiscountAmount: null,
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

export const fetchCourierServicesFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getCourierServicesInDb();
});

export const createCourierServiceFn = createServerFn({ method: "POST" })
  .validator((data: { name: string; trackingUrl: string }) =>
    z
      .object({
        name: z.string().trim().min(2).max(120),
        trackingUrl: z.string().trim().url().max(500),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await createCourierServiceInDb(data.name, data.trackingUrl);
  });

export const deleteCourierServiceFn = createServerFn({ method: "POST" })
  .validator((id: string) => z.string().min(1).parse(id))
  .handler(async ({ data: id }) => {
    return await deleteCourierServiceInDb(id);
  });

export const updateAdminOrderStatusFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      orderId: string;
      status: "Processing" | "Shipped" | "Out for delivery" | "Delivered" | "Cancelled";
      courierName?: string;
      trackingNumber?: string;
      trackingUrl?: string;
    }) =>
      z
        .object({
          orderId: z.string().min(1),
          status: z.enum(["Processing", "Shipped", "Out for delivery", "Delivered", "Cancelled"]),
          courierName: z.string().max(120).optional(),
          trackingNumber: z.string().max(120).optional(),
          trackingUrl: z.string().max(600).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const { orderId, status, courierName, trackingNumber, trackingUrl } = data;
    return await updateAdminOrderStatusInDb(orderId, status, {
      courierName,
      trackingNumber,
      trackingUrl,
    });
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
      description?: string;
      category?: string;
      image?: string;
      images?: string[];
      tag?: string;
      gujjuCashEarn?: number;
      gujjuCashPrice?: number;
      specs?: Record<string, string>;
      variants?: {
        skuCode?: string;
        color?: string;
        size?: string;
        price: number;
        mrp?: number;
        stock: number;
        image?: string;
        images?: string[];
        available?: boolean;
      }[];
    }) =>
      z
        .object({
          productId: z.string().min(1),
          name: z.string().trim().min(2).max(255),
          price: z.number().positive(),
          mrp: z.number().positive(),
          stock: z.number().int().min(0).max(100000),
          status: z.enum(["Active", "Draft", "Archived"]),
          description: z.string().max(4000).optional(),
          category: z.string().min(1).max(64).optional(),
          image: z.string().max(2_000_000).optional(),
          images: z.array(z.string().max(2_000_000)).max(30).optional(),
          tag: z.string().max(80).optional(),
          gujjuCashEarn: z.number().nonnegative().optional(),
          gujjuCashPrice: z.number().nonnegative().optional(),
          specs: z.record(z.string(), z.string()).optional(),
          variants: z
            .array(
              z.object({
                skuCode: z.string().max(120).optional(),
                color: z.string().max(80).optional(),
                size: z.string().max(80).optional(),
                price: z.number().positive(),
                mrp: z.number().positive().optional(),
                stock: z.number().int().min(0).max(100000),
                image: z.string().max(2_000_000).optional(),
                images: z.array(z.string().max(2_000_000)).max(12).optional(),
                available: z.boolean().optional(),
              }),
            )
            .max(30)
            .optional(),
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
    (data: {
      code: string;
      pct: number;
      minSpend: number;
      label: string;
      expiresAt?: string;
      maxTotalUses?: number | null;
      perUserLimit?: number;
      firstOrderOnly?: boolean;
      newUserDays?: number | null;
      maxDiscountAmount?: number | null;
    }) =>
      z
        .object({
          code: z.string().trim().min(2).max(50),
          pct: z.number().int().min(1).max(90),
          minSpend: z.number().nonnegative(),
          label: z.string().trim().min(2).max(255),
          expiresAt: z.string().optional(),
          maxTotalUses: z.number().int().positive().nullable().optional(),
          perUserLimit: z.number().int().min(0).max(100).optional(),
          firstOrderOnly: z.boolean().optional(),
          newUserDays: z.number().int().positive().nullable().optional(),
          maxDiscountAmount: z.number().int().positive().nullable().optional(),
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
          image: z.string().trim().max(400000).optional(),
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
          image: z.string().trim().max(400000).optional(),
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

/**
 * Razorpay Test / Live Order Creation & Signature Verification RPCs
 */
export const createRazorpayOrderFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      amountInRupees: number;
      receiptId: string;
      customerName?: string;
      customerEmail?: string;
    }) =>
      z
        .object({
          amountInRupees: z.number().positive(),
          receiptId: z.string().min(1).max(64),
          customerName: z.string().max(150).optional(),
          customerEmail: z.string().max(255).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await createRazorpayOrderOnServer(data);
  });

export const verifyRazorpayPaymentFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      mode: "live_api" | "simulator";
      razorpayOrderId: string;
      razorpayPaymentId: string;
      razorpaySignature: string;
    }) =>
      z
        .object({
          mode: z.enum(["live_api", "simulator"]),
          razorpayOrderId: z.string().min(1),
          razorpayPaymentId: z.string().min(1),
          razorpaySignature: z.string(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return verifyRazorpayPaymentOnServer(data);
  });

export const sendVendorPasswordOtpFn = createServerFn({ method: "POST" })
  .validator((data: { vendorId: string; emailHint?: string }) =>
    z
      .object({
        vendorId: z.string().min(1),
        emailHint: z.string().optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await sendVendorPasswordOtpInDb(data.vendorId, data.emailHint);
  });

export const resetVendorPasswordWithOtpFn = createServerFn({ method: "POST" })
  .validator((data: { vendorId: string; otp: string; newPassword: string }) =>
    z
      .object({
        vendorId: z.string().min(1),
        otp: z.string().trim().min(4).max(10),
        newPassword: z.string().min(6).max(128),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await resetVendorPasswordWithOtpInDb(data.vendorId, data.otp, data.newPassword);
  });

export const updateVendorRegistrationDetailsFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      vendorId: string;
      storeName: string;
      ownerName?: string;
      email?: string;
      phone?: string;
      city?: string;
      address?: string;
      state?: string;
      pincode?: string;
      website?: string;
      businessType?: string;
      gstin?: string;
      pan?: string;
      accountHolder?: string;
      bankName?: string;
      accountNumber?: string;
      ifsc?: string;
    }) =>
      z
        .object({
          vendorId: z.string().min(1),
          storeName: z.string().trim().min(2).max(150),
          ownerName: z.string().max(150).optional(),
          email: z.string().max(255).optional(),
          phone: z.string().max(40).optional(),
          city: z.string().max(100).optional(),
          address: z.string().max(500).optional(),
          state: z.string().max(100).optional(),
          pincode: z.string().max(20).optional(),
          website: z.string().max(255).optional(),
          businessType: z.string().max(100).optional(),
          gstin: z.string().max(40).optional(),
          pan: z.string().max(40).optional(),
          accountHolder: z.string().max(150).optional(),
          bankName: z.string().max(150).optional(),
          accountNumber: z.string().max(60).optional(),
          ifsc: z.string().max(30).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    const { vendorId, ...rest } = data;
    return await updateVendorRegistrationDetailsInDb(vendorId, rest);
  });

export const fetchSellerPlansFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getSellerPlansInDb();
});

export const saveSellerPlanFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id?: string;
      name: string;
      price: number;
      durationDays: number;
      baseProductLimit: number;
      isFixedLimit: boolean;
      allowExtraProducts: boolean;
      extraTiers: { minQty: number; maxQty: number | null; pricePerProduct: number }[];
      allowHomeBanner?: boolean;
      homeBannerPrice?: number;
      allowCategoryBanner?: boolean;
      categoryBannerSinglePrice?: number;
      categoryBannerMultiPrice?: number;
      isDefault: boolean;
      isActive: boolean;
      description?: string;
    }) =>
      z
        .object({
          id: z.string().optional(),
          name: z.string().trim().min(2).max(120),
          price: z.number().min(0),
          durationDays: z.number().int().min(1).max(3650),
          baseProductLimit: z.number().int().min(1).max(10000),
          isFixedLimit: z.boolean(),
          allowExtraProducts: z.boolean(),
          extraTiers: z.array(
            z.object({
              minQty: z.number().int().min(1),
              maxQty: z.number().int().min(1).nullable(),
              pricePerProduct: z.number().min(0),
            }),
          ),
          allowHomeBanner: z.boolean().optional(),
          homeBannerPrice: z.number().min(0).optional(),
          allowCategoryBanner: z.boolean().optional(),
          categoryBannerSinglePrice: z.number().min(0).optional(),
          categoryBannerMultiPrice: z.number().min(0).optional(),
          isDefault: z.boolean(),
          isActive: z.boolean(),
          description: z.string().max(500).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await saveSellerPlanInDb(data);
  });

export const deleteSellerPlanFn = createServerFn({ method: "POST" })
  .validator((id: string) => z.string().min(1).parse(id))
  .handler(async ({ data: id }) => {
    return await deleteSellerPlanInDb(id);
  });

export const fetchVendorPlanStatusFn = createServerFn({ method: "GET" })
  .validator((vendorId: string) => z.string().min(1).parse(vendorId))
  .handler(async ({ data: vendorId }) => {
    return await getVendorPlanStatusInDb(vendorId);
  });

export const subscribeVendorPlanFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      vendorId: string;
      planId: string;
      paymentRef?: string;
      includeHomeBanner?: boolean;
      categoryBannerMode?: "none" | "single" | "multiple";
    }) =>
      z
        .object({
          vendorId: z.string().min(1),
          planId: z.string().min(1),
          paymentRef: z.string().max(120).optional(),
          includeHomeBanner: z.boolean().optional(),
          categoryBannerMode: z.enum(["none", "single", "multiple"]).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await subscribeVendorPlanInDb(data.vendorId, data.planId, data.paymentRef, {
      includeHomeBanner: Boolean(data.includeHomeBanner),
      categoryBannerMode: data.categoryBannerMode ?? "none",
    });
  });

export const purchaseVendorExtraSlotsFn = createServerFn({ method: "POST" })
  .validator((data: { vendorId: string; extraCount: number; paymentRef?: string }) =>
    z
      .object({
        vendorId: z.string().min(1),
        extraCount: z.number().int().min(1).max(1000),
        paymentRef: z.string().max(120).optional(),
      })
      .parse(data),
  )
  .handler(async ({ data }) => {
    return await purchaseVendorExtraSlotsInDb(data.vendorId, data.extraCount, data.paymentRef);
  });

export const purchaseVendorBannerAddonFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      vendorId: string;
      includeHomeBanner?: boolean;
      categoryBannerMode?: "none" | "single" | "multiple";
      paymentRef?: string;
    }) =>
      z
        .object({
          vendorId: z.string().min(1),
          includeHomeBanner: z.boolean().optional(),
          categoryBannerMode: z.enum(["none", "single", "multiple"]).optional(),
          paymentRef: z.string().max(120).optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await purchaseVendorBannerAddonInDb(
      data.vendorId,
      {
        ...(data.includeHomeBanner !== undefined ? { includeHomeBanner: data.includeHomeBanner } : {}),
        ...(data.categoryBannerMode !== undefined ? { categoryBannerMode: data.categoryBannerMode } : {}),
      },
      data.paymentRef,
    );
  });

export const fetchAllVendorSubscriptionsFn = createServerFn({ method: "GET" }).handler(
  async () => {
    return await getAllVendorSubscriptionsInDb();
  },
);

export const logWhatsappInquiryFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      productId: string;
      productName: string;
      vendorId: string;
      vendorName: string;
      variant?: string;
      quantity: number;
      price: number;
      customerName: string;
      customerPhone: string;
      vendorWhatsapp: string;
    }) =>
      z
        .object({
          productId: z.string().min(1),
          productName: z.string().min(1).max(255),
          vendorId: z.string().min(1),
          vendorName: z.string().min(1).max(150),
          variant: z.string().max(150).optional(),
          quantity: z.number().int().min(1),
          price: z.number().min(0),
          customerName: z.string().trim().min(1).max(150),
          customerPhone: z.string().trim().min(8).max(30),
          vendorWhatsapp: z.string().trim().min(8).max(30),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await logWhatsappInquiryInDb(data);
  });

export const fetchWhatsappInquiryLogsFn = createServerFn({ method: "GET" }).handler(async () => {
  return await getWhatsappInquiryLogsInDb();
});

export const fetchCategoryBannersFn = createServerFn({ method: "GET" })
  .validator((categoryId?: string) => (categoryId ? z.string().parse(categoryId) : undefined))
  .handler(async ({ data: categoryId }) => {
    return await getCategoryBannersInDb(categoryId);
  });

export const saveCategoryBannerFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      id?: string;
      categoryId: string;
      vendorId?: string;
      title?: string;
      subtitle?: string;
      image: string;
      ctaText?: string;
      redirectUrl?: string;
      displayOrder?: number;
      isActive?: boolean;
    }) =>
      z
        .object({
          id: z.string().optional(),
          categoryId: z.string().trim().min(1).max(64),
          vendorId: z.string().max(64).optional(),
          title: z.string().max(180).optional(),
          subtitle: z.string().max(300).optional(),
          image: z.string().trim().min(1).max(3000000),
          ctaText: z.string().max(80).optional(),
          redirectUrl: z.string().max(300).optional(),
          displayOrder: z.number().int().optional(),
          isActive: z.boolean().optional(),
        })
        .parse(data),
  )
  .handler(async ({ data }) => {
    return await saveCategoryBannerInDb(data);
  });

export const deleteCategoryBannerFn = createServerFn({ method: "POST" })
  .validator((id: string) => z.string().min(1).parse(id))
  .handler(async ({ data: id }) => {
    return await deleteCategoryBannerInDb(id);
  });
