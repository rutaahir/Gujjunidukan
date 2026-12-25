import { create } from "zustand";
import { persist } from "zustand/middleware";
import type { CommissionSettings } from "./pricing";
import { img } from "./images";
import {
  categories as seedCategories,
  products as seedProducts,
  vendors as seedVendors,
  type Product,
  type Vendor,
} from "./data";

export type CatalogCategory = {
  id: string;
  name: string;
  image: string;
  commissionRate?: number;
  displayOrder?: number;
  productCount?: number;
};

export type CartItem = { id: string; qty: number; variant?: string };
const sameCartItem = (c: CartItem, id: string, variant?: string) =>
  c.id === id && (variant === undefined || (c.variant ?? "") === (variant ?? ""));
export type Order = {
  id: string;
  date: string;
  items: CartItem[];
  total: number;
  status: "Processing" | "Shipped" | "Out for delivery" | "Delivered";
  address: string;
};
export type VendorProduct = {
  id: string;
  name: string;
  category: string;
  price: number;
  stock: number;
  status: "Active" | "Draft";
};

export type PromoBanner = {
  id: string;
  title: string;
  subtitle: string;
  image: string;
  ctaText: string;
  showButton: boolean;
  redirectUrl: string;
  dark: boolean;
  active: boolean;
};

export type FlashSaleConfig = {
  active: boolean;
  badgeText: string;
  title: string;
  highlight: string;
  subtitle: string;
  ctaText: string;
  endsAt: string;
  productIds: string[];
  maxProducts: number;
};

export const defaultFlashSale: FlashSaleConfig = {
  active: true,
  badgeText: "Flash Sale",
  title: "Exclusive",
  highlight: "Deals",
  subtitle: "Ends tonight at midnight.",
  ctaText: "Shop all deals",
  endsAt: "",
  productIds: [],
  maxProducts: 5,
};

const defaultPromoBanners: PromoBanner[] = [
  {
    id: "banner-1",
    title: "Phone 17 Pro",
    subtitle: "Bigger. Brighter. Bolder.",
    image: img.bannerPhone,
    ctaText: "Shop Now",
    showButton: true,
    redirectUrl: "/product/nexora-phone-17",
    dark: true,
    active: true,
  },
  {
    id: "banner-2",
    title: "Fashion Collection",
    subtitle: "Upto 60% OFF",
    image: img.bannerFashion,
    ctaText: "Explore Collection",
    showButton: true,
    redirectUrl: "/shop?cat=fashion",
    dark: false,
    active: true,
  },
  {
    id: "banner-3",
    title: "Smart Living Made Easy",
    subtitle: "Upto 50% OFF",
    image: img.bannerLiving,
    ctaText: "Shop Smart",
    showButton: true,
    redirectUrl: "/product/nexora-living-trio",
    dark: true,
    active: true,
  },
];

export type AuthUser = {
  id: string;
  email: string;
  fullName: string;
  phone: string | null;
  role: "customer" | "vendor" | "admin" | "support";
  tier: "Standard" | "Silver" | "Gold" | "Platinum";
  points: number;
  gujjuCash?: number;
  vendorId?: string | null;
};

export type LocalUserRecord = AuthUser & { password?: string };

export type QaSubmission = {
  id: string;
  vendorId: string;
  vendorName: string;
  product: Product;
  qaStatus: "Pending" | "Approved" | "Rejected";
  qaNotes?: string;
  submittedAt: string;
};

type State = {
  user: AuthUser | null;
  token: string | null;
  authModalOpen: boolean;
  localUsers: LocalUserRecord[];
  catalogProducts: Product[];
  catalogVendors: Vendor[];
  catalogCategories: CatalogCategory[];
  cart: CartItem[];
  saved: CartItem[];
  wishlist: string[];
  recent: string[];
  compare: string[];
  coupon: string | null;
  orders: Order[];
  cartOpen: boolean;
  location: string;
  commission: CommissionSettings;
  vendorStatus: Record<string, Vendor["status"]>;
  vendorProducts: VendorProduct[];
  promoBanners: PromoBanner[];
  addPromoBanner: (b: PromoBanner) => void;
  updatePromoBanner: (id: string, patch: Partial<PromoBanner>) => void;
  deletePromoBanner: (id: string) => void;
  resetPromoBanners: () => void;
  qaQueue: QaSubmission[];
  submitForQa: (item: QaSubmission) => void;
  reviewQaProduct: (id: string, qaStatus: "Approved" | "Rejected", qaNotes?: string) => void;
  flashSale: FlashSaleConfig;
  updateFlashSale: (patch: Partial<FlashSaleConfig>) => void;
  resetFlashSale: () => void;
  snowEnabled: boolean;
  setSnowEnabled: (enabled: boolean) => void;
  christmasEnabled: boolean;
  setChristmasEnabled: (enabled: boolean) => void;
  theme: "light" | "dark";
  setTheme: (theme: "light" | "dark") => void;
  toggleTheme: () => void;
  setCatalog: (products: Product[], vendors?: Vendor[]) => void;
  setCatalogCategories: (categories: CatalogCategory[]) => void;
  getProductById: (id: string) => Product | undefined;
  getVendorById: (id: string) => Vendor | undefined;
  login: (user: AuthUser, token: string) => void;
  logout: () => void;
  recordLocalUser: (user: AuthUser, password?: string) => void;
  updateUser: (patch: Partial<AuthUser>) => void;
  setAuthModalOpen: (b: boolean) => void;
  add: (id: string, qty?: number, variant?: string, maxStock?: number) => void;
  setQty: (id: string, qty: number, variant?: string, maxStock?: number) => void;
  remove: (id: string, variant?: string) => void;
  saveForLater: (id: string, variant?: string) => void;
  moveToCart: (id: string, variant?: string) => void;
  toggleWish: (id: string) => boolean;
  toggleCompare: (id: string) => void;
  view: (id: string) => void;
  setCoupon: (c: string | null) => void;
  placeOrder: (o: Order) => void;
  setCartOpen: (b: boolean) => void;
  setLocation: (l: string) => void;
  setCommission: (c: CommissionSettings) => void;
  setVendorStatus: (id: string, s: Vendor["status"]) => void;
  addVendorProduct: (p: VendorProduct) => void;
  removeVendorProduct: (id: string) => void;
  updateVendorProduct: (id: string, patch: Partial<VendorProduct>) => void;
};

export const useStore = create<State>()(
  persist(
    (set, get) => ({
      user: {
        id: "usr_demo_01",
        email: "harshil@example.com",
        fullName: "Shah Harshil",
        phone: "9876543210",
        role: "customer",
        tier: "Gold",
        points: 2480,
      },
      token: "demo_token_valid",
      authModalOpen: false,
      localUsers: [
        {
          id: "usr_demo_01",
          email: "harshil@example.com",
          fullName: "Shah Harshil",
          phone: "9876543210",
          role: "customer",
          tier: "Gold",
          points: 2480,
          password: "password123",
        },
      ],
      catalogProducts: seedProducts,
      catalogVendors: seedVendors,
      catalogCategories: seedCategories.map((c, idx) => ({
        id: c.id,
        name: c.name,
        image: c.image,
        commissionRate: 10,
        displayOrder: idx,
        productCount: seedProducts.filter((p) => p.category === c.id).length,
      })),
      setCatalog: (catalogProducts, catalogVendors) =>
        set((s) => ({
          catalogProducts: catalogProducts.length > 0 ? catalogProducts : s.catalogProducts,
          catalogVendors:
            catalogVendors && catalogVendors.length > 0 ? catalogVendors : s.catalogVendors,
        })),
      setCatalogCategories: (catalogCategories) =>
        set({
          catalogCategories: [...catalogCategories].sort(
            (a, b) =>
              (a.displayOrder ?? 0) - (b.displayOrder ?? 0) || a.name.localeCompare(b.name),
          ),
        }),
      getProductById: (id) => get().catalogProducts.find((p) => p.id === id),
      getVendorById: (id) => get().catalogVendors.find((v) => v.id === id),
      login: (user, token) => set({ user, token, authModalOpen: false }),
      logout: () => set({ user: null, token: null }),
      recordLocalUser: (user, password) =>
        set((s) => {
          const exists = s.localUsers.some(
            (u) => u.email.toLowerCase() === user.email.toLowerCase(),
          );
          if (exists) {
            return {
              localUsers: s.localUsers.map((u) =>
                u.email.toLowerCase() === user.email.toLowerCase()
                  ? { ...u, ...user, ...(password ? { password } : {}) }
                  : u,
              ),
            };
          }
          return {
            localUsers: [...s.localUsers, { ...user, ...(password ? { password } : {}) }],
          };
        }),
      updateUser: (patch) => set((s) => ({ user: s.user ? { ...s.user, ...patch } : null })),
      setAuthModalOpen: (authModalOpen) => set({ authModalOpen }),
      cart: [],
      saved: [],
      wishlist: [],
      recent: [],
      compare: [],
      coupon: null,
      cartOpen: false,
      location: "Ahmedabad",
      orders: [
        {
          id: "NX-48211",
          date: "2026-11-18",
          items: [{ id: "aurum-pods-pro", qty: 1 }],
          total: 12999,
          status: "Out for delivery",
          address: "Satellite, Ahmedabad",
        },
        {
          id: "NX-47102",
          date: "2026-10-30",
          items: [
            { id: "maison-tote", qty: 1 },
            { id: "glow-rouge", qty: 2 },
          ],
          total: 13497,
          status: "Delivered",
          address: "Satellite, Ahmedabad",
        },
      ],
      commission: {
        defaultRate: 10,
        vendorRates: { "aurum-tech": 8, "maison-elle": 15 },
        categoryRates: { electronics: 7, fashion: 12 },
      },
      vendorStatus: Object.fromEntries(seedVendors.map((v) => [v.id, v.status])),
      vendorProducts: [
        {
          id: "VP-1",
          name: "Aurum Chrono S9 Smartwatch",
          category: "Electronics",
          price: 17999,
          stock: 34,
          status: "Active",
        },
        {
          id: "VP-2",
          name: "Aurum Pods Pro 2",
          category: "Electronics",
          price: 12999,
          stock: 120,
          status: "Active",
        },
        {
          id: "VP-3",
          name: "Aurum Studio ANC Headphones",
          category: "Electronics",
          price: 24990,
          stock: 4,
          status: "Active",
        },
        {
          id: "VP-4",
          name: "Lumen R6 Mirrorless Camera",
          category: "Electronics",
          price: 154999,
          stock: 6,
          status: "Active",
        },
        {
          id: "VP-5",
          name: "Aurum Mini Speaker",
          category: "Electronics",
          price: 6999,
          stock: 0,
          status: "Draft",
        },
      ],
      promoBanners: defaultPromoBanners,
      addPromoBanner: (b) => set((s) => ({ promoBanners: [...s.promoBanners, b] })),
      updatePromoBanner: (id, patch) =>
        set((s) => ({
          promoBanners: s.promoBanners.map((b) => (b.id === id ? { ...b, ...patch } : b)),
        })),
      deletePromoBanner: (id) =>
        set((s) => ({ promoBanners: s.promoBanners.filter((b) => b.id !== id) })),
      resetPromoBanners: () => set({ promoBanners: defaultPromoBanners }),
      qaQueue: [],
      submitForQa: (item) =>
        set((s) => ({ qaQueue: [item, ...s.qaQueue.filter((q) => q.id !== item.id)] })),
      reviewQaProduct: (id, qaStatus, qaNotes) =>
        set((s) => {
          const item = s.qaQueue.find((q) => q.id === id);
          const nextQueue = s.qaQueue.map((q) =>
            q.id === id ? { ...q, qaStatus, ...(qaNotes ? { qaNotes } : {}) } : q,
          );
          if (qaStatus === "Approved" && item) {
            const exists = s.catalogProducts.some((p) => p.id === item.product.id);
            return {
              qaQueue: nextQueue,
              catalogProducts: exists ? s.catalogProducts : [item.product, ...s.catalogProducts],
            };
          }
          return { qaQueue: nextQueue };
        }),
      flashSale: defaultFlashSale,
      updateFlashSale: (patch) =>
        set((s) => ({ flashSale: { ...s.flashSale, ...patch } })),
      resetFlashSale: () => set({ flashSale: defaultFlashSale }),
      snowEnabled: true,
      setSnowEnabled: (enabled) => {
        set({ snowEnabled: enabled });
        try {
          const ch = new BroadcastChannel("gujju-snow-mode");
          ch.postMessage({ snowEnabled: enabled });
          ch.close();
        } catch { }
      },
      christmasEnabled: true,
      setChristmasEnabled: (enabled) => {
        set({ christmasEnabled: enabled });
        try {
          const ch = new BroadcastChannel("gujju-snow-mode");
          ch.postMessage({ christmasEnabled: enabled });
          ch.close();
        } catch { }
      },
      theme: "light",
      setTheme: (theme) => set({ theme }),
      toggleTheme: () =>
        set((s) => ({ theme: s.theme === "dark" ? "light" : "dark" })),
      add: (id, qty = 1, variant, maxStock = 10) =>
        set((s) => {
          const cap = Math.max(1, Math.min(10, maxStock));
          const ex = s.cart.find((c) => c.id === id && (c.variant ?? "") === (variant ?? ""));
          return {
            cart: ex
              ? s.cart.map((c) =>
                c.id === id && (c.variant ?? "") === (variant ?? "")
                  ? { ...c, qty: Math.min(cap, c.qty + qty) }
                  : c,
              )
              : [...s.cart, variant ? { id, qty: Math.min(cap, qty), variant } : { id, qty: Math.min(cap, qty) }],
          };
        }),
      setQty: (id, qty, variant, maxStock = 10) =>
        set((s) => {
          const cap = Math.max(1, Math.min(10, maxStock));
          return {
            cart: s.cart.map((c) =>
              sameCartItem(c, id, variant) ? { ...c, qty: Math.max(1, Math.min(cap, qty)) } : c,
            ),
          };
        }),
      remove: (id, variant) =>
        set((s) => ({ cart: s.cart.filter((c) => !sameCartItem(c, id, variant)) })),
      saveForLater: (id, variant) =>
        set((s) => {
          const it = s.cart.find((c) => sameCartItem(c, id, variant));
          return it
            ? {
              cart: s.cart.filter((c) => !sameCartItem(c, id, variant)),
              saved: [...s.saved.filter((x) => !sameCartItem(x, id, variant)), it],
            }
            : {};
        }),
      moveToCart: (id, variant) =>
        set((s) => {
          const it = s.saved.find((c) => sameCartItem(c, id, variant));
          return it
            ? {
              saved: s.saved.filter((c) => !sameCartItem(c, id, variant)),
              cart: [...s.cart.filter((x) => !sameCartItem(x, id, variant)), it],
            }
            : {};
        }),
      toggleWish: (id) => {
        const has = get().wishlist.includes(id);
        set((s) => ({ wishlist: has ? s.wishlist.filter((w) => w !== id) : [...s.wishlist, id] }));
        return !has;
      },
      toggleCompare: (id) =>
        set((s) => ({
          compare: s.compare.includes(id)
            ? s.compare.filter((c) => c !== id)
            : [...s.compare, id].slice(-3),
        })),
      view: (id) => set((s) => ({ recent: [id, ...s.recent.filter((r) => r !== id)].slice(0, 8) })),
      setCoupon: (coupon) => set({ coupon }),
      placeOrder: (o) => set((s) => ({ orders: [o, ...s.orders], cart: [], coupon: null })),
      setCartOpen: (cartOpen) => set({ cartOpen }),
      setLocation: (location) => set({ location }),
      setCommission: (commission) => set({ commission }),
      setVendorStatus: (id, st) => set((s) => ({ vendorStatus: { ...s.vendorStatus, [id]: st } })),
      addVendorProduct: (p) => set((s) => ({ vendorProducts: [p, ...s.vendorProducts] })),
      removeVendorProduct: (id) =>
        set((s) => ({ vendorProducts: s.vendorProducts.filter((p) => p.id !== id) })),
      updateVendorProduct: (id, patch) =>
        set((s) => ({
          vendorProducts: s.vendorProducts.map((p) => (p.id === id ? { ...p, ...patch } : p)),
        })),
    }),
    {
      name: "nexora-store",
      version: 1,
      skipHydration: true,
      migrate: (persisted, version) => {
        const state = (persisted ?? {}) as State;
        if (version < 1 && state.flashSale && state.flashSale.maxProducts === 4) {
          return {
            ...state,
            flashSale: { ...state.flashSale, maxProducts: 5 },
          };
        }
        return state;
      },
      partialize: ({
        cartOpen: _c,
        authModalOpen: _a,
        catalogProducts: _cp,
        catalogVendors: _cv,
        catalogCategories: _cc,
        ...rest
      }) => rest,
    },
  ),
);
