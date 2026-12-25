import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import {
  Bell,
  Crosshair,
  Heart,
  Loader2,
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
  Search,
  Truck,
  ExternalLink,
  ShoppingBag,
  Sparkles,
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

const statuses = ["Processing", "Packed", "Shipped", "Out for delivery", "Delivered"] as const;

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
  const [orderFilter, setOrderFilter] = useState<string>("all");
  const [orderSearch, setOrderSearch] = useState("");
  const [lastOrderSync, setLastOrderSync] = useState<string>("");
  const [refreshingOrders, setRefreshingOrders] = useState(false);
  const [userReviews, setUserReviews] = useState<
    Record<string, { rating: number; comment: string; date: string }>
  >({});
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, { rating: number; comment: string }>
  >({});
  const [detectingAccountLoc, setDetectingAccountLoc] = useState(false);

  const fetchAccountLiveLocation = async () => {
    setDetectingAccountLoc(true);
    const applyIpFallback = async (reason?: string) => {
      const providers = [
        async () => {
          const r = await fetch("https://ipwho.is/");
          const d = (await r.json()) as { success?: boolean; city?: string; region?: string; postal?: string };
          if (d.success && (d.city || d.region)) {
            return {
              city: d.city || "",
              state: d.region || "",
              pin: (d.postal || "").replace(/\D/g, "").slice(0, 6),
            };
          }
          return null;
        },
        async () => {
          const r = await fetch("https://get.geojs.io/v1/ip/geo.json");
          const d = (await r.json()) as { city?: string; region?: string };
          if (d.city || d.region) return { city: d.city || "", state: d.region || "", pin: "" };
          return null;
        },
      ];
      for (const p of providers) {
        try {
          const hit = await p();
          if (hit) {
            setNewAddr((prev) => ({
              ...prev,
              ...(hit.city ? { city: hit.city } : {}),
              ...(hit.state ? { state: hit.state } : {}),
              ...(hit.pin.length === 6 ? { postalCode: hit.pin } : {}),
            }));
            toast.info(`City detected: ${[hit.city, hit.state].filter(Boolean).join(", ")}`, {
              description:
                reason || "Please enter your street address and pincode.",
            });
            return;
          }
        } catch {
          // try next
        }
      }
      toast.error("Could not detect live location. Please enter manually.");
    };

    if (!navigator.geolocation || !window.isSecureContext) {
      await applyIpFallback(
        !window.isSecureContext
          ? "Phone GPS requires HTTPS (currently on local HTTP). Detected city via IP — enter street & pincode."
          : undefined,
      );
      setDetectingAccountLoc(false);
      return;
    }

    navigator.geolocation.getCurrentPosition(
      async (pos) => {
        try {
          const { latitude, longitude, accuracy } = pos.coords;
          const res = await fetch(
            `https://nominatim.openstreetmap.org/reverse?format=json&addressdetails=1&zoom=18&lat=${latitude}&lon=${longitude}`,
          );
          const data = (await res.json()) as {
            address?: {
              house_number?: string;
              road?: string;
              neighbourhood?: string;
              suburb?: string;
              city_district?: string;
              city?: string;
              town?: string;
              village?: string;
              state_district?: string;
              county?: string;
              state?: string;
              postcode?: string;
            };
          };
          const a = data.address;
          const pin = (a?.postcode || "").replace(/\D/g, "").slice(0, 6);
          let city = (a?.state_district || a?.city || a?.town || a?.village || a?.county || "")
            .replace(/\s+District$/i, "")
            .trim();
          let stateName = a?.state || "";

          if (pin.length === 6) {
            try {
              const pinRes = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
              const pinJson = (await pinRes.json()) as {
                PostOffice?: { District: string; State: string }[];
              }[];
              const po = pinJson?.[0]?.PostOffice?.[0];
              if (po?.District) city = po.District;
              if (po?.State) stateName = po.State;
            } catch {
              // keep nominatim values
            }
          }

          const isCoarseDesktop = Boolean(accuracy && accuracy > 1000);
          if (isCoarseDesktop) {
            setNewAddr((prev) => ({
              ...prev,
              streetAddress: "",
              ...(city ? { city } : {}),
              ...(stateName ? { state: stateName } : {}),
              postalCode: "",
            }));
            toast.info(
              `City detected: ${city || "Ahmedabad"} (±${Math.round((accuracy || 50000) / 1000)} km via PC/ISP)`,
              {
                description: "Desktop browsers don't have GPS — please enter your street address and pincode.",
              },
            );
          } else {
            const street = [
              a?.house_number,
              a?.road,
              a?.neighbourhood,
              a?.suburb,
              a?.city_district,
            ]
              .filter(Boolean)
              .filter((p, idx, arr) => {
                const s = String(p).trim();
                return s.toLowerCase() !== city.toLowerCase() && arr.indexOf(p) === idx;
              })
              .join(", ");
            setNewAddr((prev) => ({
              ...prev,
              ...(street ? { streetAddress: street } : {}),
              ...(city ? { city } : {}),
              ...(stateName ? { state: stateName } : {}),
              ...(pin.length === 6 ? { postalCode: pin } : {}),
            }));
            toast.success("Live location fetched!", {
              description: [street, city, stateName, pin].filter(Boolean).join(", "),
            });
          }
        } catch {
          await applyIpFallback();
        } finally {
          setDetectingAccountLoc(false);
        }
      },
      () => {
        void applyIpFallback().finally(() => setDetectingAccountLoc(false));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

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
      try {
        const savedReviews = localStorage.getItem(`gujju-reviews-${user.id}`);
        if (savedReviews) setUserReviews(JSON.parse(savedReviews));
      } catch {}
      fetchAddresses(user.id);
      const refreshOrders = (manual = false) => {
        if (manual) setRefreshingOrders(true);
        getUserOrdersFn({ data: user.id })
          .then((list) => {
            if (Array.isArray(list)) {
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
              setLastOrderSync(
                new Date().toLocaleTimeString("en-IN", {
                  hour: "2-digit",
                  minute: "2-digit",
                  second: "2-digit",
                }),
              );
            }
          })
          .catch(() => {})
          .finally(() => {
            if (manual) setRefreshingOrders(false);
          });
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

      const onFocus = () => refreshOrders();
      const onVis = () => {
        if (document.visibilityState === "visible") refreshOrders();
      };
      window.addEventListener("focus", onFocus);
      document.addEventListener("visibilitychange", onVis);
      let ch: BroadcastChannel | null = null;
      try {
        ch = new BroadcastChannel("gujju-orders-live");
        ch.onmessage = () => refreshOrders();
      } catch {}
      const timer = window.setInterval(() => {
        if (document.visibilityState === "visible") {
          refreshOrders();
        }
      }, 5000);
      return () => {
        window.removeEventListener("focus", onFocus);
        document.removeEventListener("visibilitychange", onVis);
        window.clearInterval(timer);
        ch?.close();
      };
    } else {
      setProfile({ name: "", email: "", phone: "" });
      setAddresses([]);
      setDbOrders([]);
      return undefined;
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
    <div className="mx-auto max-w-[1360px] px-4 pb-12 pt-28 sm:px-6 md:px-8 md:pt-32">
      {/* Account Hero Banner */}
      <div className="flex flex-wrap items-center gap-4 rounded-3xl bg-navy-gradient p-5 text-pearl sm:p-6">
        <div className="grid h-14 w-14 shrink-0 place-items-center rounded-full bg-gold-gradient font-display text-2xl text-navy sm:h-16 sm:w-16 sm:text-3xl">
          {profile.name[0]?.toUpperCase() || "N"}
        </div>
        <div>
          <p className="text-[10px] uppercase tracking-widest text-gold-soft">
            Gujju ni Dukan Member
          </p>
          <h1 className="font-display text-2xl sm:text-3xl">
            Hello, {profile.name ? profile.name.split(" ")[0] : "Customer"}
          </h1>
          <p className="text-xs text-pearl/70">{profile.email}</p>
        </div>
        <div className="ml-auto flex items-center gap-5 sm:gap-6">
          <div className="flex gap-5 sm:gap-7">
            {[
              [orders.length, "Orders"],
              [wishlist.length, "Wishlist"],
              [addresses.length, "Addresses"],
            ].map(([n, l]) => (
              <div key={String(l)} className="text-center">
                <p className="font-display text-xl sm:text-2xl text-gold-soft">{n}</p>
                <p className="text-[11px] text-pearl/60">{l}</p>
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

      <div className="mt-6 grid gap-6 lg:grid-cols-[210px_1fr]">
        <nav className="no-scrollbar flex gap-1 overflow-x-auto lg:flex-col">
          {tabs.map(([k, I, l]) => (
            <button
              key={k}
              onClick={() => navigate({ search: { tab: k } })}
              className={cn(
                "relative flex shrink-0 items-center gap-2.5 rounded-xl px-3.5 py-2.5 text-sm font-medium",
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
              <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <form
                  onSubmit={handleProfileSubmit}
                  className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm"
                >
                  <div className="flex items-center justify-between">
                    <h2 className="font-display text-2xl">Profile Settings</h2>
                    <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/15 px-3 py-1 text-xs font-semibold text-emerald-700">
                      <CheckCircle className="h-3.5 w-3.5" />
                      Verified Account
                    </span>
                  </div>
                  <p className="text-xs text-muted-foreground">
                    Keep your contact details up to date for order updates and faster delivery.
                  </p>
                  {(["name", "email", "phone"] as const).map((k) => (
                    <label key={k} className="block text-sm">
                      <span className="mb-1.5 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        {k}
                      </span>
                      <input
                        disabled={k === "email"}
                        value={profile[k]}
                        onChange={(e) => setProfile({ ...profile, [k]: e.target.value })}
                        className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm outline-none transition focus:border-gold disabled:cursor-not-allowed disabled:opacity-60"
                      />
                    </label>
                  ))}
                  <button
                    type="submit"
                    disabled={isUpdatingProfile}
                    className="rounded-full bg-navy px-6 py-3 text-sm font-semibold text-pearl shadow-sm transition hover:bg-navy/90 disabled:opacity-50"
                  >
                    {isUpdatingProfile ? "Saving changes..." : "Save changes"}
                  </button>
                </form>

                <div className="space-y-4">
                  <div className="rounded-3xl border border-border bg-card p-6 shadow-sm">
                    <h3 className="font-display text-xl">Account Overview</h3>
                    <div className="mt-4 grid grid-cols-2 gap-3 text-xs">
                      <button
                        type="button"
                        onClick={() => navigate({ search: { tab: "orders" } })}
                        className="rounded-2xl border border-border bg-background/60 p-4 text-left transition hover:border-gold"
                      >
                        <Package className="h-4 w-4 text-gold-deep" />
                        <p className="mt-2 font-display text-2xl text-foreground">{orders.length}</p>
                        <p className="text-muted-foreground">Total Orders</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate({ search: { tab: "wishlist" } })}
                        className="rounded-2xl border border-border bg-background/60 p-4 text-left transition hover:border-gold"
                      >
                        <Heart className="h-4 w-4 text-gold-deep" />
                        <p className="mt-2 font-display text-2xl text-foreground">
                          {wishlist.length}
                        </p>
                        <p className="text-muted-foreground">Saved Wishlist</p>
                      </button>
                      <button
                        type="button"
                        onClick={() => navigate({ search: { tab: "addresses" } })}
                        className="rounded-2xl border border-border bg-background/60 p-4 text-left transition hover:border-gold"
                      >
                        <MapPin className="h-4 w-4 text-gold-deep" />
                        <p className="mt-2 font-display text-2xl text-foreground">
                          {addresses.length}
                        </p>
                        <p className="text-muted-foreground">Saved Addresses</p>
                      </button>
                      <Link
                        to="/shop"
                        className="rounded-2xl border border-gold/40 bg-[#faf6ef] p-4 text-left transition hover:border-gold"
                      >
                        <ShoppingBag className="h-4 w-4 text-navy" />
                        <p className="mt-2 font-display text-lg text-navy">Shop Now</p>
                        <p className="text-muted-foreground">Browse catalog →</p>
                      </Link>
                    </div>
                  </div>

                  {addresses.length > 0 && (
                    <div className="rounded-3xl border border-border bg-card p-6 shadow-sm text-xs">
                      <div className="flex items-center justify-between">
                        <span className="font-bold uppercase tracking-wider text-muted-foreground">
                          Primary Delivery Address
                        </span>
                        <button
                          type="button"
                          onClick={() => navigate({ search: { tab: "addresses" } })}
                          className="font-semibold text-navy underline"
                        >
                          Manage
                        </button>
                      </div>
                      {(() => {
                        const def = addresses.find((a) => a.isDefault) ?? addresses[0]!;
                        return (
                          <div className="mt-2.5 space-y-0.5">
                            <p className="font-semibold text-foreground">{def.recipientName}</p>
                            <p className="text-muted-foreground">
                              {def.streetAddress}, {def.city}, {def.state} - {def.postalCode}
                            </p>
                            <p className="text-muted-foreground">{def.phone}</p>
                          </div>
                        );
                      })()}
                    </div>
                  )}
                </div>
              </div>
            )}

            {tab === "orders" && (
              <div className="space-y-3.5">
                <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-2xl border border-border bg-card p-3.5 shadow-sm">
                  <div className="relative min-w-[200px] flex-1 max-w-xs">
                    <Search className="absolute left-3 top-1/2 h-3.5 w-3.5 -translate-y-1/2 text-muted-foreground" />
                    <input
                      value={orderSearch}
                      onChange={(e) => setOrderSearch(e.target.value)}
                      placeholder="Search by Order ID..."
                      className="w-full rounded-xl border border-border bg-background py-1.5 pl-8 pr-3 text-xs outline-none focus:border-gold"
                    />
                  </div>
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-700">
                      <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-emerald-500" />
                      Live{lastOrderSync ? ` · ${lastOrderSync}` : ""}
                    </span>
                    <button
                      type="button"
                      disabled={refreshingOrders}
                      onClick={() => {
                        if (!user) return;
                        setRefreshingOrders(true);
                        getUserOrdersFn({ data: user.id })
                          .then((list) => {
                            if (Array.isArray(list)) {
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
                              setLastOrderSync(
                                new Date().toLocaleTimeString("en-IN", {
                                  hour: "2-digit",
                                  minute: "2-digit",
                                  second: "2-digit",
                                }),
                              );
                            }
                          })
                          .catch(() => {})
                          .finally(() => setRefreshingOrders(false));
                      }}
                      className="rounded-full border border-border px-3 py-1 text-[11px] font-semibold text-navy transition hover:border-gold disabled:opacity-50"
                    >
                      {refreshingOrders ? "Syncing..." : "Refresh"}
                    </button>
                  </div>
                  <div className="flex w-full flex-wrap gap-1.5 text-[11px]">
                    {["all", ...statuses, "Cancelled"].map((st) => (
                      <button
                        key={st}
                        type="button"
                        onClick={() => setOrderFilter(st)}
                        className={cn(
                          "rounded-full border px-2.5 py-1 font-semibold transition",
                          orderFilter === st
                            ? "border-navy bg-navy text-pearl"
                            : "border-border bg-background text-foreground hover:border-gold",
                        )}
                      >
                        {st === "all" ? `All (${orders.length})` : st}
                      </button>
                    ))}
                  </div>
                </div>

                {(() => {
                  const filteredOrders = orders.filter((o) => {
                    if (orderFilter !== "all" && o.status !== orderFilter) return false;
                    const q = orderSearch.trim().toLowerCase();
                    if (!q) return true;
                    return (
                      o.id.toLowerCase().includes(q) ||
                      o.address.toLowerCase().includes(q)
                    );
                  });

                  if (filteredOrders.length === 0) {
                    return (
                      <Empty
                        text={
                          orders.length
                            ? "No orders match your filter"
                            : "You haven't placed any orders yet"
                        }
                      />
                    );
                  }

                  return (
                    <div className="grid gap-4 md:grid-cols-2">
                      {filteredOrders.map((o) => {
                        const idx = statuses.indexOf(o.status as (typeof statuses)[number]);
                        return (
                          <div
                            key={o.id}
                            className="flex flex-col justify-between rounded-2xl border border-border bg-card p-4 shadow-sm"
                          >
                            <div>
                              <div className="flex flex-wrap items-start justify-between gap-2 border-b border-border/70 pb-2.5">
                                <div className="min-w-0">
                                  <p className="font-mono text-xs font-bold text-foreground">
                                    {o.id}
                                  </p>
                                  <p className="mt-0.5 truncate text-[11px] text-muted-foreground">
                                    {o.date} · {o.address}
                                  </p>
                                </div>
                                <div className="flex items-center gap-2">
                                  <span
                                    className={cn(
                                      "rounded-full px-2.5 py-0.5 text-[10px] font-bold",
                                      o.status === "Delivered"
                                        ? "bg-emerald-500/15 text-emerald-700"
                                        : o.status === ("Cancelled" as string)
                                          ? "bg-sale/15 text-sale"
                                          : "bg-gold/20 text-gold-deep",
                                    )}
                                  >
                                    {o.status}
                                  </span>
                                  <p className="font-display text-base font-bold text-navy">
                                    {inr(o.total)}
                                  </p>
                                  {o.status === "Processing" && user && (
                                    <button
                                      onClick={async () => {
                                        const res = await cancelOrderFn({
                                          data: { orderId: o.id, userId: user.id },
                                        });
                                        if (res.success) {
                                          toast.success(
                                            `Order ${o.id} cancelled and stock restored`,
                                          );
                                          setDbOrders((prev) => prev.filter((x) => x.id !== o.id));
                                        } else {
                                          toast.error(res.error || "Could not cancel order");
                                        }
                                      }}
                                      className="rounded-full border border-sale/40 px-2.5 py-0.5 text-[10px] font-semibold text-sale hover:bg-sale/10"
                                    >
                                      Cancel
                                    </button>
                                  )}
                                </div>
                              </div>

                              <div className="mt-3 space-y-2">
                                {o.items.map((i, itemIdx) => {
                                  const p = findProduct(i.id);
                                  return (
                                    <Link
                                      key={`${i.id}::${i.variant ?? itemIdx}`}
                                      to="/product/$id"
                                      params={{ id: i.id }}
                                      className="flex items-center gap-2.5 rounded-xl border border-border/80 bg-background/60 p-2 transition hover:border-gold"
                                    >
                                      {p?.image ? (
                                        <img
                                          src={resolveImg(p.image)}
                                          alt={p.name}
                                          className="h-10 w-10 shrink-0 rounded-lg bg-muted object-contain"
                                        />
                                      ) : (
                                        <div className="grid h-10 w-10 shrink-0 place-items-center rounded-lg bg-muted">
                                          <Package className="h-4 w-4 text-muted-foreground" />
                                        </div>
                                      )}
                                      <div className="min-w-0 text-xs">
                                        <p className="truncate font-semibold text-foreground">
                                          {p?.name || `Product #${i.id}`}
                                        </p>
                                        <p className="text-[11px] text-muted-foreground">
                                          Qty: <b>{i.qty}</b>
                                          {i.variant ? ` · ${i.variant}` : ""}
                                        </p>
                                      </div>
                                    </Link>
                                  );
                                })}
                              </div>
                            </div>

                            {o.status === ("Cancelled" as string) ? (
                              <div className="mt-3 inline-flex w-fit items-center rounded-full bg-sale/15 px-2.5 py-1 text-[11px] font-semibold text-sale">
                                Order Cancelled
                              </div>
                            ) : (
                              <div className="mt-3.5">
                                <div className="grid grid-cols-5 gap-1.5">
                                  {statuses.map((s, stepIdx) => (
                                    <div key={s}>
                                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-muted">
                                        <motion.div
                                          initial={{ scaleX: 0 }}
                                          animate={{ scaleX: stepIdx <= idx ? 1 : 0 }}
                                          transition={{ duration: 0.35, delay: stepIdx * 0.08 }}
                                          style={{ originX: 0 }}
                                          className="h-full w-full rounded-full bg-gold-gradient"
                                        />
                                      </div>
                                      <p
                                        className={cn(
                                          "mt-1 truncate text-[10px]",
                                          stepIdx <= idx
                                            ? "font-semibold text-foreground"
                                            : "text-muted-foreground",
                                        )}
                                      >
                                        {s}
                                      </p>
                                    </div>
                                  ))}
                                </div>
                                {(o.courierName || o.trackingNumber || o.trackingUrl) && (
                                  <div className="mt-3 flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/30 bg-[#faf6ef] px-3 py-2 text-[11px]">
                                    <div className="flex items-center gap-2">
                                      <Truck className="h-3.5 w-3.5 shrink-0 text-navy" />
                                      <div>
                                        {o.courierName && (
                                          <p className="font-semibold text-navy">
                                            {o.courierName}
                                          </p>
                                        )}
                                        {o.trackingNumber && (
                                          <p className="font-mono text-[10px] text-muted-foreground">
                                            {o.trackingNumber}
                                          </p>
                                        )}
                                      </div>
                                    </div>
                                    {o.trackingUrl && (
                                      <a
                                        href={o.trackingUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex items-center gap-1 rounded-full bg-navy px-3 py-1 text-[10px] font-semibold text-pearl transition hover:bg-navy-soft"
                                      >
                                        Track
                                        <ExternalLink className="h-3 w-3" />
                                      </a>
                                    )}
                                  </div>
                                )}
                              </div>
                            )}
                          </div>
                        );
                      })}
                    </div>
                  );
                })()}
              </div>
            )}

            {tab === "wishlist" &&
              (wishlist.length ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
                    <div>
                      <h2 className="font-display text-2xl">My Wishlist ({wishlist.length})</h2>
                      <p className="text-xs text-muted-foreground">
                        Saved items ready to add to your bag anytime.
                      </p>
                    </div>
                    <Link
                      to="/shop"
                      className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-navy transition hover:border-gold"
                    >
                      Explore More →
                    </Link>
                  </div>
                  <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                    {wishlist.map((id, i) => {
                      const p = findProduct(id);
                      return p ? <ProductCard key={id} product={p} index={i} /> : null;
                    })}
                  </div>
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
                      Manage your delivery addresses for faster checkout.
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
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h3 className="font-semibold text-foreground text-sm">Add New Address</h3>
                      <button
                        type="button"
                        disabled={detectingAccountLoc}
                        onClick={() => void fetchAccountLiveLocation()}
                        className="inline-flex items-center gap-1.5 rounded-full bg-gold-gradient px-3.5 py-1.5 text-xs font-bold text-navy shadow-xs transition hover:opacity-95 disabled:opacity-60"
                      >
                        {detectingAccountLoc ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <Crosshair className="h-3.5 w-3.5" />
                        )}
                        {detectingAccountLoc ? "Fetching..." : "Use Current Live Location"}
                      </button>
                    </div>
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
                  <Empty text="No addresses saved yet" />
                )}
              </div>
            )}

            {tab === "reviews" && (() => {
              const orderedProductIds = Array.from(
                new Set(
                  orders
                    .filter((o) => o.status !== ("Cancelled" as string))
                    .flatMap((o) => o.items.map((i) => i.id)),
                ),
              );
              const reviewableProducts = orderedProductIds
                .map((id) => ({ id, product: findProduct(id) }))
                .filter((x) => Boolean(x.product));

              return (
                <div className="space-y-4">
                  <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
                    <h2 className="font-display text-2xl">My Product Reviews</h2>
                    <p className="text-xs text-muted-foreground">
                      Rate and review products from your orders.
                    </p>
                  </div>

                  {reviewableProducts.length === 0 ? (
                    <Empty text="Place an order to review your purchased products" />
                  ) : (
                    reviewableProducts.map(({ id, product: p }) => {
                      const saved = userReviews[id];
                      const draft = reviewDrafts[id] ?? { rating: 5, comment: "" };
                      return (
                        <div
                          key={id}
                          className="rounded-3xl border border-border bg-card p-5 shadow-sm"
                        >
                          <div className="flex flex-wrap items-start justify-between gap-4">
                            <Link
                              to="/product/$id"
                              params={{ id }}
                              className="flex items-center gap-4"
                            >
                              <img
                                src={resolveImg(p?.image)}
                                alt={p?.name || ""}
                                className="h-14 w-14 rounded-xl bg-muted object-contain"
                              />
                              <div>
                                <p className="font-semibold text-foreground hover:text-navy">
                                  {p?.name}
                                </p>
                                <p className="text-xs text-muted-foreground">Verified Purchase</p>
                              </div>
                            </Link>
                            {saved && (
                              <span className="rounded-full bg-emerald-500/15 px-3 py-1 text-[11px] font-semibold text-emerald-700">
                                Reviewed on {saved.date}
                              </span>
                            )}
                          </div>

                          {saved ? (
                            <div className="mt-3 rounded-2xl border border-border/70 bg-background/60 p-4 text-sm">
                              <p className="text-gold">
                                {"★".repeat(saved.rating)}
                                {"☆".repeat(Math.max(0, 5 - saved.rating))}
                              </p>
                              <p className="mt-1 text-foreground">{saved.comment}</p>
                            </div>
                          ) : (
                            <div className="mt-4 space-y-3 border-t border-border/60 pt-4 text-xs">
                              <div className="flex items-center gap-1.5">
                                <span className="mr-2 font-semibold text-muted-foreground">
                                  Your Rating:
                                </span>
                                {[1, 2, 3, 4, 5].map((star) => (
                                  <button
                                    key={star}
                                    type="button"
                                    onClick={() =>
                                      setReviewDrafts((prev) => ({
                                        ...prev,
                                        [id]: { ...draft, rating: star },
                                      }))
                                    }
                                    className={cn(
                                      "text-lg transition",
                                      star <= draft.rating ? "text-gold" : "text-muted-foreground/40",
                                    )}
                                  >
                                    ★
                                  </button>
                                ))}
                              </div>
                              <div className="flex flex-wrap gap-2">
                                <input
                                  value={draft.comment}
                                  onChange={(e) =>
                                    setReviewDrafts((prev) => ({
                                      ...prev,
                                      [id]: { ...draft, comment: e.target.value },
                                    }))
                                  }
                                  placeholder="Share your experience with this product..."
                                  className="min-w-[220px] flex-1 rounded-xl border border-border bg-background px-3.5 py-2 text-xs outline-none focus:border-gold"
                                />
                                <button
                                  type="button"
                                  onClick={() => {
                                    if (!draft.comment.trim()) {
                                      toast.error("Please write a short review comment.");
                                      return;
                                    }
                                    const next = {
                                      ...userReviews,
                                      [id]: {
                                        rating: draft.rating,
                                        comment: draft.comment.trim(),
                                        date: new Date().toISOString().slice(0, 10),
                                      },
                                    };
                                    setUserReviews(next);
                                    try {
                                      localStorage.setItem(
                                        `gujju-reviews-${user.id}`,
                                        JSON.stringify(next),
                                      );
                                    } catch {}
                                    toast.success("Thank you! Your review has been saved.");
                                  }}
                                  className="rounded-full bg-navy px-5 py-2 text-xs font-semibold text-pearl transition hover:bg-navy-soft"
                                >
                                  Submit Review
                                </button>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })
                  )}
                </div>
              );
            })()}

            {tab === "notifications" && (() => {
              const orderNotifications = orders.map((o) => {
                const courierInfo = o.courierName ? ` via ${o.courierName}` : "";
                const trackInfo = o.trackingNumber ? ` (Tracking: ${o.trackingNumber})` : "";
                return {
                  id: o.id,
                  date: o.date,
                  title:
                    o.status === "Delivered"
                      ? `Order ${o.id} has been delivered`
                      : o.status === ("Cancelled" as string)
                        ? `Order ${o.id} was cancelled`
                        : `Order ${o.id} is ${o.status}${courierInfo}${trackInfo}`,
                  trackingUrl: o.trackingUrl ?? null,
                };
              });

              return (
                <div className="space-y-3">
                  <div className="rounded-3xl border border-border bg-card p-5 shadow-sm">
                    <h2 className="font-display text-2xl">Notifications</h2>
                    <p className="text-xs text-muted-foreground">
                      Live order status and delivery updates for your account.
                    </p>
                  </div>
                  {orderNotifications.length === 0 ? (
                    <Empty text="No order notifications yet" />
                  ) : (
                    orderNotifications.map((n, i) => (
                      <motion.div
                        key={n.id}
                        initial={{ opacity: 0, x: 16 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.05 }}
                        className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-border bg-card p-5 text-sm shadow-sm"
                      >
                        <div className="flex items-center gap-3">
                          <span className="h-2.5 w-2.5 shrink-0 rounded-full bg-gold" />
                          <div>
                            <p className="font-medium text-foreground">{n.title}</p>
                            <p className="text-xs text-muted-foreground">{n.date}</p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2">
                          {n.trackingUrl ? (
                            <a
                              href={n.trackingUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="rounded-full bg-navy px-4 py-1.5 text-xs font-semibold text-pearl"
                            >
                              Track →
                            </a>
                          ) : (
                            <button
                              type="button"
                              onClick={() => navigate({ search: { tab: "orders" } })}
                              className="rounded-full border border-border px-3.5 py-1.5 text-xs font-semibold text-navy hover:border-gold"
                            >
                              View Order
                            </button>
                          )}
                        </div>
                      </motion.div>
                    ))
                  )}
                </div>
              );
            })()}

            {tab === "recent" &&
              (recent.length ? (
                <div className="space-y-4">
                  <div className="flex flex-wrap items-center justify-between gap-3 rounded-3xl border border-border bg-card p-5 shadow-sm">
                    <div>
                      <h2 className="font-display text-2xl">
                        Recently Viewed ({recent.length})
                      </h2>
                      <p className="text-xs text-muted-foreground">
                        Products you explored recently.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        useStore.setState({ recent: [] });
                        toast.success("Cleared recently viewed history");
                      }}
                      className="rounded-full border border-border px-4 py-2 text-xs font-semibold text-muted-foreground transition hover:border-sale hover:text-sale"
                    >
                      Clear History
                    </button>
                  </div>
                  <div className="grid grid-cols-2 gap-4 md:grid-cols-3">
                    {recent.map((id, i) => {
                      const p = findProduct(id);
                      return p ? <ProductCard key={id} product={p} index={i} /> : null;
                    })}
                  </div>
                </div>
              ) : (
                <Empty text="Nothing viewed yet" />
              ))}

            {tab === "settings" && (
              <div className="grid gap-6 lg:grid-cols-[1.2fr_0.8fr]">
                <div className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm">
                  <div>
                    <h2 className="font-display text-2xl">Notification &amp; Store Preferences</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Control how you receive order updates and offers.
                    </p>
                  </div>
                  <div className="space-y-4 pt-2">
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
                        <label
                          key={s}
                          className="flex items-center justify-between rounded-2xl border border-border/70 bg-background/60 px-4 py-3 text-sm"
                        >
                          <span>{s}</span>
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
                </div>

                <div className="space-y-4 rounded-3xl border border-border bg-card p-6 sm:p-8 shadow-sm">
                  <div className="flex items-center gap-2">
                    <Sparkles className="h-4 w-4 text-gold-deep" />
                    <h3 className="font-display text-xl">Account Security</h3>
                  </div>
                  <div className="space-y-2 text-xs text-muted-foreground">
                    <p>
                      Signed in as <b className="text-foreground">{profile.email}</b>
                    </p>
                    <p>All orders, saved addresses, and wishlist items sync automatically.</p>
                  </div>
                  <button
                    type="button"
                    onClick={() => logout()}
                    className="inline-flex items-center gap-2 rounded-full border border-sale/40 px-5 py-2.5 text-xs font-semibold text-sale transition hover:bg-sale/10"
                  >
                    <LogOut className="h-3.5 w-3.5" />
                    Sign Out of Account
                  </button>
                </div>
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
