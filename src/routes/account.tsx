import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Heart,
  MapPin,
  Package,
  Settings,
  Star,
  User as UserIcon,
  Eye,
  LogOut,
  Plus,
  Trash2,
  CheckCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { inr } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { useStore } from "@/lib/store";
import { ProductCard } from "@/components/shop/ProductCard";
import { Switch } from "@/components/ui/switch";
import { cn } from "@/lib/utils";
import {
  getUserAddressesFn,
  addUserAddressFn,
  deleteUserAddressFn,
  updateUserProfileFn,
  getUserOrdersFn,
  cancelOrderFn,
  getUserWishlistFn,
} from "@/lib/api";
import type { AddressRecord } from "@/lib/auth.server";

const tabs = [
  ["profile", UserIcon, "Profile"],
  ["orders", Package, "My orders"],
  ["wishlist", Heart, "Wishlist"],
  ["addresses", MapPin, "Addresses"],
  ["reviews", Star, "Reviews"],
  ["notifications", Bell, "Notifications"],
  ["recent", Eye, "Recently viewed"],
  ["settings", Settings, "Settings"],
] as const;
type Tab = (typeof tabs)[number][0];

export const Route = createFileRoute("/account")({
  validateSearch: (s: Record<string, unknown>): { tab?: Tab | undefined } => ({
    tab: tabs.some((t) => t[0] === s["tab"]) ? (s["tab"] as Tab) : undefined,
  }),
  head: () => ({
    meta: [
      { title: "My Account — Gujju ni Dukan" },
      {
        name: "description",
        content: "Manage orders, wishlist, addresses and preferences on Gujju ni Dukan.",
      },
      { property: "og:title", content: "My Account — Gujju ni Dukan" },
      { property: "og:description", content: "your Gujju ni Dukan account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Account,
});

const statuses = ["Processing", "Shipped", "Out for delivery", "Delivered"] as const;

function Account() {
  const { tab = "profile" } = Route.useSearch();
  const navigate = Route.useNavigate();
  const localOrders = useStore((s) => s.orders);
  type AccountOrder = (typeof localOrders)[number] & {
    courierName?: string | null;
    trackingNumber?: string | null;
    trackingUrl?: string | null;
  };
  const [dbOrders, setDbOrders] = useState<AccountOrder[]>([]);
  const orders: AccountOrder[] = dbOrders.length > 0 ? dbOrders : localOrders;
  const catalogProducts = useStore((s) => s.catalogProducts);
  const findProduct = (id: string) => catalogProducts.find((p) => p.id === id);
  const wishlist = useStore((s) => s.wishlist);
  const recent = useStore((s) => s.recent);
  const user = useStore((s) => s.user);
  const updateUser = useStore((s) => s.updateUser);
  const logout = useStore((s) => s.logout);
  const setAuthModalOpen = useStore((s) => s.setAuthModalOpen);

  const [profile, setProfile] = useState({
    name: user?.fullName || "Harshil Shah",
    email: user?.email || "harshil@example.com",
    phone: user?.phone || "+91 98765 43210",
  });
  const [isUpdatingProfile, setIsUpdatingProfile] = useState(false);

  const [addresses, setAddresses] = useState<AddressRecord[]>([]);
  const [loadingAddresses, setLoadingAddresses] = useState(false);
  const [showAddAddress, setShowAddAddress] = useState(false);
  const [newAddr, setNewAddr] = useState({
    recipientName: user?.fullName || "",
    phone: user?.phone || "",
    streetAddress: "",
    city: "Ahmedabad",
    state: "Gujarat",
    postalCode: "380015",
    addressType: "Home" as "Home" | "Work" | "Other",
    isDefault: false,
  });

  // Keep profile state in sync when user logs in or updates
  useEffect(() => {
    if (user) {
      setProfile({
        name: user.fullName,
        email: user.email,
        phone: user.phone || "",
      });
      fetchAddresses(user.id);
      const refreshOrders = () => {
        getUserOrdersFn({ data: user.id })
          .then((list) => {
            if (Array.isArray(list) && list.length > 0) {
              setDbOrders(
                list.map((o) => ({
                  id: o.id,
                  date: o.date,
                  items: o.items.map((it) => ({
                    id: it.id,
                    qty: it.qty,
                    ...(it.variant ? { variant: it.variant } : {}),
                  })),
                  total: o.total,
                  status: o.status as AccountOrder["status"],
                  address: o.address,
                  courierName: o.courierName ?? null,
                  trackingNumber: o.trackingNumber ?? null,
                  trackingUrl: o.trackingUrl ?? null,
                })),
              );
            }
          })
          .catch(() => {});
      };
      refreshOrders();
      getUserWishlistFn({ data: user.id })
        .then((ids) => {
          if (Array.isArray(ids) && ids.length > 0) {
            const current = useStore.getState().wishlist;
            const merged = [...new Set([...ids, ...current])];
            useStore.setState({ wishlist: merged });
          }
        })
        .catch(() => {});
    } else {
      setProfile({ name: "", email: "", phone: "" });
      setAddresses([]);
      setDbOrders([]);
    }
  }, [user]);

  async function fetchAddresses(userId: string) {
    setLoadingAddresses(true);
    try {
      const res = await getUserAddressesFn({ data: userId });
      if (Array.isArray(res)) {
        setAddresses(res);
      }
    } catch (err) {
      console.error("Failed to fetch addresses:", err);
    } finally {
      setLoadingAddresses(false);
    }
  }

  async function handleProfileSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    setIsUpdatingProfile(true);
    try {
      const success = await updateUserProfileFn({
        data: {
          userId: user.id,
          fullName: profile.name,
          phone: profile.phone,
        },
      });
      if (success) {
        updateUser({
          ...user,
          fullName: profile.name,
          phone: profile.phone,
        });
        toast.success("Profile details updated successfully!");
        getUserWishlistFn({ data: user.id })
        .then((ids) => {
          if (Array.isArray(ids) && ids.length > 0) {
            const current = useStore.getState().wishlist;
            const merged = [...new Set([...ids, ...current])];
            useStore.setState({ wishlist: merged });
          }
        })
        .catch(() => {});
    } else {
        toast.error("Failed to update profile");
      }
    } catch (err) {
      toast.error("Error saving profile changes");
    } finally {
      setIsUpdatingProfile(false);
    }
  }

  async function handleAddAddress(e: React.FormEvent) {
    e.preventDefault();
    if (!user) {
      setAuthModalOpen(true);
      return;
    }
    if (!newAddr.streetAddress.trim() || !newAddr.recipientName.trim()) {
      toast.error("Please fill recipient name and street address");
      return;
    }
    try {
      const created = await addUserAddressFn({
        data: {
          userId: user.id,
          recipientName: newAddr.recipientName,
          phone: newAddr.phone,
          streetAddress: newAddr.streetAddress,
          city: newAddr.city,
          state: newAddr.state,
          postalCode: newAddr.postalCode,
          isDefault: newAddr.isDefault,
          addressType: newAddr.addressType,
        },
      });
      if (created) {
        setAddresses((prev) => [created, ...prev]);
        setShowAddAddress(false);
        setNewAddr({
          recipientName: user.fullName,
          phone: user.phone || "",
          streetAddress: "",
          city: "Ahmedabad",
          state: "Gujarat",
          postalCode: "380015",
          addressType: "Home",
          isDefault: false,
        });
        toast.success("Address added to your account!");
        getUserWishlistFn({ data: user.id })
        .then((ids) => {
          if (Array.isArray(ids) && ids.length > 0) {
            const current = useStore.getState().wishlist;
            const merged = [...new Set([...ids, ...current])];
            useStore.setState({ wishlist: merged });
          }
        })
        .catch(() => {});
    } else {
        toast.error("Failed to add address");
      }
    } catch {
      toast.error("Error creating address record");
    }
  }

  async function handleDeleteAddress(addressId: string) {
    if (!user) return;
    try {
      const success = await deleteUserAddressFn({
        data: { addressId, userId: user.id },
      });
      if (success) {
        setAddresses((prev) => prev.filter((a) => a.id !== addressId));
        toast.success("Address removed");
        getUserWishlistFn({ data: user.id })
        .then((ids) => {
          if (Array.isArray(ids) && ids.length > 0) {
            const current = useStore.getState().wishlist;
            const merged = [...new Set([...ids, ...current])];
            useStore.setState({ wishlist: merged });
          }
        })
        .catch(() => {});
    } else {
        toast.error("Failed to delete address");
      }
    } catch {
      toast.error("Error removing address");
    }
  }

  if (!user) {
    return (
      <div className="mx-auto grid min-h-[70vh] max-w-lg place-items-center px-4 pt-36 text-center">
        <div className="w-full rounded-[2rem] border border-border bg-card p-10 shadow-luxe">
          <h1 className="font-display text-3xl">Sign in to your account</h1>
          <p className="mt-2 text-sm text-muted-foreground">
            View your orders, saved addresses, and wishlist.
          </p>
          <button
            onClick={() => setAuthModalOpen(true)}
            className="mt-6 rounded-full bg-gold-gradient px-8 py-3 text-sm font-bold text-navy shadow-gold"
          >
            Sign In / Register
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="mx-auto max-w-[1300px] px-4 pt-36 md:px-10 md:pt-44">
      {/* Account Hero Banner */}
      <div className="flex flex-wrap items-center gap-5 rounded-[2rem] bg-navy-gradient p-8 text-pearl">
        <div className="grid h-20 w-20 place-items-center rounded-full bg-gold-gradient font-display text-3xl text-navy">
          {profile.name[0]?.toUpperCase() || "N"}
        </div>
        <div>
          <p className="text-xs uppercase tracking-widest text-gold-soft">
            Gujju ni Dukan Member {user?.role ? `(${user.role})` : ""}
          </p>
          <h1 className="font-display text-4xl">
            Hello, {profile.name ? profile.name.split(" ")[0] : "Customer"}
          </h1>
          <p className="text-xs text-pearl/70">{profile.email}</p>
        </div>
        <div className="ml-auto flex items-center gap-6">
          <div className="hidden gap-8 md:flex">
            {[
              [orders.length, "Orders"],
              [wishlist.length, "Wishlist"],
            ].map(([n, l]) => (
              <div key={l} className="text-center">
                <p className="font-display text-3xl text-gold-soft">{n}</p>
                <p className="text-xs text-pearl/60">{l}</p>
              </div>
            ))}
          </div>
          {user ? (
            <button
              onClick={() => logout()}
              className="flex items-center gap-1.5 rounded-full border border-pearl/20 bg-pearl/10 px-4 py-2 text-xs font-semibold hover:bg-rose-500/20 hover:text-rose-200 transition"
            >
              <LogOut className="h-4 w-4" />
              Sign Out
            </button>
          ) : (
            <button
              onClick={() => setAuthModalOpen(true)}
              className="rounded-full bg-gold-gradient px-5 py-2 text-xs font-bold text-navy shadow-luxe transition hover:scale-105"
            >
              Sign In to MySQL Account
            </button>
          )}
        </div>
      </div>

      <div className="mt-8 grid gap-8 lg:grid-cols-[240px_1fr]">
        <nav className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col">
          {tabs.map(([k, I, l]) => (
            <button
              key={k}
              onClick={() => navigate({ search: { tab: k } })}
              className={cn(
                "relative flex shrink-0 items-center gap-3 rounded-xl px-4 py-3 text-sm font-medium",
                tab === k ? "text-pearl" : "hover:bg-muted",
              )}
            >
              {tab === k && (
                <motion.span layoutId="acct" className="absolute inset-0 rounded-xl bg-navy" />
              )}
              <I className="relative h-4 w-4" />
              <span className="relative">{l}</span>
            </button>
          ))}
        </nav>
        <AnimatePresence mode="wait">
          <motion.div
            key={tab}
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0 }}
            className="min-h-[400px]"
          >
            {tab === "profile" && (
              <form
                onSubmit={handleProfileSubmit}
                className="max-w-xl space-y-4 rounded-3xl border border-border bg-card p-8 shadow-sm"
              >
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-2xl">Profile Settings</h2>
                  <span className="rounded-full bg-gold/15 px-3 py-1 text-xs font-semibold text-gold-deep">
                    MySQL Verified
                  </span>
                </div>
                <p className="text-xs text-muted-foreground">
                  Update your contact details and shipping identities stored in the MySQL database.
                </p>
                {(["name", "email", "phone"] as const).map((k) => (
                  <label key={k} className="block text-sm">
                    <span className="mb-1 block capitalize text-muted-foreground">{k}</span>
                    <input
                      disabled={k === "email"}
                      value={profile[k]}
                      onChange={(e) => setProfile({ ...profile, [k]: e.target.value })}
                      className="w-full rounded-xl border border-border bg-background px-4 py-3 disabled:opacity-60 disabled:cursor-not-allowed"
                    />
                  </label>
                ))}
                <button
                  type="submit"
                  disabled={isUpdatingProfile}
                  className="rounded-full bg-navy px-6 py-3 text-sm font-semibold text-pearl shadow-sm hover:bg-navy/90 disabled:opacity-50"
                >
                  {isUpdatingProfile ? "Saving changes..." : "Save changes"}
                </button>
              </form>
            )}

            {tab === "orders" && (
              <div className="space-y-4">
                {orders.length ? (
                  orders.map((o) => {
                    const idx = statuses.indexOf(o.status);
                    return (
                      <div key={o.id} className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                        <div className="flex flex-wrap justify-between gap-2">
                          <div>
                            <p className="font-semibold text-foreground">{o.id}</p>
                            <p className="text-xs text-muted-foreground">
                              {o.date} · {o.address}
                            </p>
                          </div>
                          <div className="flex items-center gap-3">
                            <p className="font-bold text-foreground">{inr(o.total)}</p>
                            {o.status === "Processing" && user && (
                              <button
                                onClick={async () => {
                                  const res = await cancelOrderFn({
                                    data: { orderId: o.id, userId: user.id },
                                  });
                                  if (res.success) {
                                    toast.success(`Order ${o.id} cancelled and stock restored`);
                                    setDbOrders((prev) => prev.filter((x) => x.id !== o.id));
                                    getUserWishlistFn({ data: user.id })
        .then((ids) => {
          if (Array.isArray(ids) && ids.length > 0) {
            const current = useStore.getState().wishlist;
            const merged = [...new Set([...ids, ...current])];
            useStore.setState({ wishlist: merged });
          }
        })
        .catch(() => {});
    } else {
                                    toast.error(res.error || "Could not cancel order in MySQL");
                                  }
                                }}
                                className="rounded-full border border-sale/40 px-3 py-1 text-xs font-semibold text-sale hover:bg-sale/10"
                              >
                                Cancel
                              </button>
                            )}
                          </div>
                        </div>
                        <div className="mt-4 flex gap-3">
                          {o.items.map((i, idx) => {
                            const p = findProduct(i.id);
                            return p ? (
                              <img
                                key={`${i.id}::${i.variant ?? idx}`}
                                src={resolveImg(p.image)}
                                alt={p.name}
                                className="h-14 w-14 rounded-xl bg-muted object-contain"
                              />
                            ) : null;
                          })}
                        </div>
                        {o.status === ("Cancelled" as string) ? (
                          <div className="mt-4 inline-flex items-center rounded-full bg-sale/15 px-3 py-1 text-xs font-semibold text-sale">
                            Order Cancelled
                          </div>
                        ) : (
                          <>
                            <div className="mt-6 grid grid-cols-4 gap-2">
                              {statuses.map((s, i) => (
                                <div key={s}>
                                  <motion.div
                                    initial={{ scaleX: 0 }}
                                    animate={{ scaleX: i <= idx ? 1 : 0 }}
                                    transition={{ delay: i * 0.2 }}
                                    style={{ originX: 0 }}
                                    className="h-1.5 rounded-full bg-gold"
                                  />
                                  <div className="-mt-1.5 h-1.5 rounded-full bg-muted" />
                                  <p
                                    className={cn(
                                      "mt-2 text-xs",
                                      i <= idx ? "font-semibold text-foreground" : "text-muted-foreground",
                                    )}
                                  >
                                    {s}
                                  </p>
                                </div>
                              ))}
                            </div>
                            {(o.courierName || o.trackingNumber || o.trackingUrl) && (
                              <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-gold/30 bg-[#faf6ef] px-4 py-3 text-xs">
                                <div className="space-y-0.5">
                                  {o.courierName && (
                                    <p className="font-semibold text-navy">
                                      Courier: {o.courierName}
                                    </p>
                                  )}
                                  {o.trackingNumber && (
                                    <p className="text-muted-foreground">
                                      Tracking / Order No:{" "}
                                      <span className="font-mono font-semibold text-foreground">
                                        {o.trackingNumber}
                                      </span>
                                    </p>
                                  )}
                                </div>
                                {o.trackingUrl && (
                                  <a
                                    href={o.trackingUrl}
                                    target="_blank"
                                    rel="noopener noreferrer"
                                    className="inline-flex items-center gap-1.5 rounded-full bg-navy px-4 py-2 text-xs font-semibold text-pearl transition hover:bg-navy-soft"
                                  >
                                    Track Shipment →
                                  </a>
                                )}
                              </div>
                            )}
                          </>
                        )}
                      </div>
                    );
                  })
                ) : (
                  <Empty text="You haven't placed any orders yet" />
                )}
              </div>
            )}

            {tab === "wishlist" &&
              (wishlist.length ? (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                  {wishlist.map((id, i) => {
                    const p = findProduct(id);
                    return p ? <ProductCard key={id} product={p} index={i} /> : null;
                  })}
                </div>
              ) : (
                <Empty text="Your wishlist is empty" />
              ))}

            {tab === "addresses" && (
              <div className="space-y-4">
                <div className="flex items-center justify-between">
                  <div>
                    <h2 className="font-display text-2xl">Saved Addresses</h2>
                    <p className="text-xs text-muted-foreground">
                      Stored in MySQL `user_addresses` table.
                    </p>
                  </div>
                  <button
                    onClick={() => setShowAddAddress(!showAddAddress)}
                    className="flex items-center gap-2 rounded-full bg-navy px-4 py-2 text-xs font-semibold text-pearl transition hover:scale-105"
                  >
                    <Plus className="h-4 w-4" />
                    {showAddAddress ? "Close Form" : "Add Address"}
                  </button>
                </div>

                {showAddAddress && (
                  <form
                    onSubmit={handleAddAddress}
                    className="rounded-3xl border border-gold/40 bg-gold-soft/10 p-6 space-y-4 animate-in fade-in slide-in-from-top-4"
                  >
                    <h3 className="font-semibold text-foreground text-sm">Add New Address</h3>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      <div>
                        <label className="text-xs font-medium text-muted-foreground block mb-1">
                          Recipient Name
                        </label>
                        <input
                          type="text"
                          required
                          value={newAddr.recipientName}
                          onChange={(e) => setNewAddr({ ...newAddr, recipientName: e.target.value })}
                          className="w-full rounded-xl border border-border bg-card px-4 py-2 text-sm"
                          placeholder="e.g. Harshil Shah"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground block mb-1">
                          Phone Number
                        </label>
                        <input
                          type="text"
                          required
                          value={newAddr.phone}
                          onChange={(e) => setNewAddr({ ...newAddr, phone: e.target.value })}
                          className="w-full rounded-xl border border-border bg-card px-4 py-2 text-sm"
                          placeholder="+91 98765 43210"
                        />
                      </div>
                    </div>
                    <div>
                      <label className="text-xs font-medium text-muted-foreground block mb-1">
                        Street Address / Apartment / Suite
                      </label>
                      <input
                        type="text"
                        required
                        value={newAddr.streetAddress}
                        onChange={(e) => setNewAddr({ ...newAddr, streetAddress: e.target.value })}
                        className="w-full rounded-xl border border-border bg-card px-4 py-2 text-sm"
                        placeholder="e.g. 402, Titanium City Centre, Prahlad Nagar"
                      />
                    </div>
                    <div className="grid grid-cols-3 gap-3">
                      <div>
                        <label className="text-xs font-medium text-muted-foreground block mb-1">
                          City
                        </label>
                        <input
                          type="text"
                          value={newAddr.city}
                          onChange={(e) => setNewAddr({ ...newAddr, city: e.target.value })}
                          className="w-full rounded-xl border border-border bg-card px-4 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground block mb-1">
                          State
                        </label>
                        <input
                          type="text"
                          value={newAddr.state}
                          onChange={(e) => setNewAddr({ ...newAddr, state: e.target.value })}
                          className="w-full rounded-xl border border-border bg-card px-4 py-2 text-sm"
                        />
                      </div>
                      <div>
                        <label className="text-xs font-medium text-muted-foreground block mb-1">
                          Pincode
                        </label>
                        <input
                          type="text"
                          value={newAddr.postalCode}
                          onChange={(e) => setNewAddr({ ...newAddr, postalCode: e.target.value })}
                          className="w-full rounded-xl border border-border bg-card px-4 py-2 text-sm"
                        />
                      </div>
                    </div>
                    <div className="flex items-center justify-between pt-2">
                      <div className="flex gap-2">
                        {(["Home", "Work", "Other"] as const).map((t) => (
                          <button
                            type="button"
                            key={t}
                            onClick={() => setNewAddr({ ...newAddr, addressType: t })}
                            className={cn(
                              "rounded-lg px-3 py-1.5 text-xs font-medium border",
                              newAddr.addressType === t
                                ? "border-navy bg-navy text-pearl dark:border-gold dark:bg-gold dark:text-navy"
                                : "border-border bg-card text-foreground",
                            )}
                          >
                            {t}
                          </button>
                        ))}
                      </div>
                      <button
                        type="submit"
                        className="rounded-full bg-navy px-6 py-2.5 text-xs font-bold text-pearl shadow-sm hover:bg-navy/90"
                      >
                        Save Address
                      </button>
                    </div>
                  </form>
                )}

                {loadingAddresses ? (
                  <div className="py-12 text-center text-sm text-muted-foreground">
                    Loading addresses from MySQL...
                  </div>
                ) : addresses.length ? (
                  <div className="grid gap-3 sm:grid-cols-2">
                    {addresses.map((a) => (
                      <div
                        key={a.id}
                        className="flex flex-col justify-between rounded-2xl border border-border bg-card p-5 shadow-sm"
                      >
                        <div>
                          <div className="flex items-center justify-between mb-2">
                            <span className="inline-flex items-center gap-1 rounded-full bg-gold/15 px-2.5 py-0.5 text-[10px] font-semibold text-gold-deep">
                              <MapPin className="h-3 w-3" />
                              {a.addressType} {a.isDefault ? "• Default" : ""}
                            </span>
                            <button
                              onClick={() => handleDeleteAddress(a.id)}
                              className="text-xs text-sale hover:underline flex items-center gap-1"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                              Remove
                            </button>
                          </div>
                          <p className="font-semibold text-sm text-foreground">{a.recipientName}</p>
                          <p className="text-xs text-muted-foreground mt-0.5">{a.phone}</p>
                          <p className="text-xs text-foreground/80 mt-2 leading-relaxed">
                            {a.streetAddress}, {a.city}, {a.state} - {a.postalCode}
                          </p>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <Empty text="No addresses saved in MySQL yet" />
                )}
              </div>
            )}

            {tab === "reviews" && (
              <div className="space-y-3">
                {[
                  ["maison-tote", 5, "Absolutely gorgeous leather. Verified purchase from Aurora Luxe."],
                  ["glow-rouge", 4, "Lovely shade, lasts all day. Highly recommended."],
                ].map(([id, r, t]) => {
                  const p = findProduct(id as string);
                  return (
                    <div
                      key={id as string}
                      className="flex gap-4 rounded-2xl border border-border bg-card p-5"
                    >
                      <img
                        src={resolveImg(p?.image)}
                        alt=""
                        className="h-14 w-14 rounded-xl bg-muted object-contain"
                      />
                      <div>
                        <p className="font-semibold">{p?.name}</p>
                        <p className="text-gold">{"★".repeat(r as number)}</p>
                        <p className="text-sm text-muted-foreground">{t as string}</p>
                      </div>
                    </div>
                  );
                })}
              </div>
            )}

            {tab === "notifications" && (
              <div className="space-y-3">
                {[
                  "Your Aurum Pods Pro 2 is out for delivery",
                  "Flash sale: up to 70% off ends tonight",
                  "Maison Elle dropped a new collection",
                ].map((n, i) => (
                  <motion.div
                    key={n}
                    initial={{ opacity: 0, x: 20 }}
                    animate={{ opacity: 1, x: 0 }}
                    transition={{ delay: i * 0.08 }}
                    className="flex items-center gap-3 rounded-2xl border border-border bg-card p-5 text-sm"
                  >
                    <span className="h-2 w-2 rounded-full bg-gold" />
                    {n}
                  </motion.div>
                ))}
              </div>
            )}

            {tab === "recent" &&
              (recent.length ? (
                <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                  {recent.map((id, i) => {
                    const p = findProduct(id);
                    return p ? <ProductCard key={id} product={p} index={i} /> : null;
                  })}
                </div>
              ) : (
                <Empty text="Nothing viewed yet" />
              ))}

            {tab === "settings" && (
              <div className="max-w-xl space-y-4 rounded-3xl border border-border bg-card p-8">
                {[
                  "Order updates by SMS",
                  "Deal alerts by email",
                  "Personalised recommendations",
                ].map((s, i) => {
                  const key = `nexora-cust-pref-${user.id}-${i}`;
                  const initial =
                    typeof window !== "undefined" && localStorage.getItem(key) !== null
                      ? localStorage.getItem(key) === "true"
                      : i !== 1;
                  return (
                    <label key={s} className="flex items-center justify-between text-sm">
                      {s}
                      <Switch
                        defaultChecked={initial}
                        onCheckedChange={(v) => {
                          try {
                            localStorage.setItem(key, String(v));
                          } catch {
                            // ignore
                          }
                          toast(`${s}: ${v ? "on" : "off"}`);
                        }}
                      />
                    </label>
                  );
                })}
              </div>
            )}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-3xl border border-dashed border-border p-16 text-center">
      <p className="font-display text-2xl">{text}</p>
      <Link
        to="/shop"
        className="mt-4 inline-block rounded-full bg-navy px-6 py-3 text-sm text-pearl"
      >
        Explore products
      </Link>
    </div>
  );
}
