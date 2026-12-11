import { createServerFn } from "@tanstack/react-start";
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
} from "./marketplace.server";
import type { CategoryId } from "./data";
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

export const submitOrderFn = createServerFn({ method: "POST" })
  .validator(
    (order: {
      id: string;
      userId?: string;
      subtotal?: number;
      discount?: number;
      shippingFee?: number;
      total: number;
      couponCode?: string;
      status: string;
      shippingMethod?: "standard" | "express";
      paymentMethod?: "card" | "upi" | "netbanking" | "cod";
      address: string;
      items: { id: string; qty: number; variant?: string }[];
    }) => order,
  )
  .handler(async ({ data: order }) => {
    return await saveOrderToDb(order);
  });

export const submitSellerAppFn = createServerFn({ method: "POST" })
  .validator((app: { storeName: string; ownerName: string; email: string; category: string }) => app)
  .handler(async ({ data: app }) => {
    return await saveSellerAppToDb(app);
  });

// --- AUTHENTICATION & USER SERVER FUNCTIONS ---

export const registerUserFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      email: string;
      password: string;
      fullName: string;
      phone?: string;
      role?: "customer" | "vendor";
    }) => data,
  )
  .handler(async ({ data }) => {
    return await registerUser(data);
  });

export const loginUserFn = createServerFn({ method: "POST" })
  .validator((data: { email: string; password: string }) => data)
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
  .validator((data: { productId: string; newStock: number }) => data)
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
    }) => data,
  )
  .handler(async ({ data }) => {
    return await updateVendorOrderItemStatus(data.itemId, data.status);
  });

export const createVendorProductFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      vendorId: string;
      name: string;
      description: string;
      category: CategoryId;
      price: number;
      mrp: number;
      stock: number;
      brand?: string;
      image?: string;
      variants?: string[];
    }) => data,
  )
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
  .validator((data: { vendorId: string; commissionRate: number }) => data)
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

export const submitProductReviewFn = createServerFn({ method: "POST" })
  .validator(
    (data: {
      productId: string;
      userId: string;
      rating: number;
      title: string;
      body: string;
    }) => data,
  )
  .handler(async ({ data }) => {
    return await submitProductReview(data);
  });
