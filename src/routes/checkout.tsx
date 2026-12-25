import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CreditCard, Crosshair, Landmark, Loader2, Lock, ShieldCheck, Smartphone, Tag, Truck, Wallet, Download, X } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { toast } from "sonner";
import { inr } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { cartTotals, COUPONS, EXPRESS_FEE, FREE_SHIPPING_MIN, SHIPPING_FEE } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useCartGroups } from "@/lib/use-cart";
import { cn } from "@/lib/utils";
import {
  addUserAddressFn,
  createRazorpayOrderFn,
  getUserAddressesFn,
  submitOrderFn,
  validateCouponFn,
  verifyRazorpayPaymentFn,
} from "@/lib/api";
import type { AddressRecord } from "@/lib/auth.server";
import {
  openOfficialRazorpayCheckout,
  RazorpayBadgeStrip,
  RazorpayTestModal,
  type RazorpaySuccessPayload,
} from "@/components/shop/RazorpayTestModal";

export const Route = createFileRoute("/checkout")({
  head: () => ({
    meta: [
      { title: "Checkout — Gujju ni Dukan" },
      { name: "description", content: "Secure demo checkout for your Gujju ni Dukan order." },
      { property: "og:title", content: "Checkout — Gujju ni Dukan" },
      { property: "og:description", content: "Complete your Gujju ni Dukan order." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Checkout,
});

const steps = ["Address", "Delivery", "Payment"];

type CompletedOrderSnapshot = {
  id: string;
  date: string;
  items: { id: string; name: string; qty: number; variant?: string; price: number }[];
  subtotal: number;
  discount: number;
  shipping: number;
  total: number;
  paymentLabel: string;
  razorpayPaymentId?: string;
  razorpayOrderId?: string;
};

function Checkout() {
  const { cart, groups, subtotal, findProduct } = useCartGroups();
  const catalogVendors = useStore((s) => s.catalogVendors);
  const findVendor = (id: string) => catalogVendors.find((v) => v.id === id);
  const coupon = useStore((s) => s.coupon);
  const user = useStore((s) => s.user);
  const [step, setStep] = useState(0);
  const [addr, setAddr] = useState({
    name: user?.fullName || "Harshil Shah",
    phone: user?.phone?.replace(/\D/g, "").slice(-10) || "9876543210",
    line: "12, Satellite Road",
    city: "Ahmedabad",
    pin: "380015",
  });
  const [method, setMethod] = useState<"standard" | "express">("standard");
  const [pay, setPay] = useState<"razorpay" | "card" | "upi" | "netbanking" | "cod" | "gujju_cash">("razorpay");
  const [upiId, setUpiId] = useState("harshil@upi");
  const [bank, setBank] = useState("HDFC Bank");
  const [savedAddresses, setSavedAddresses] = useState<AddressRecord[]>([]);
  const [selectedAddressId, setSelectedAddressId] = useState<string>("custom");
  const [detectingLoc, setDetectingLoc] = useState(false);
  const [saveNewAddress, setSaveNewAddress] = useState(false);
  const [pinLookupCity, setPinLookupCity] = useState<string | null>(null);
  const [couponInput, setCouponInput] = useState(coupon ?? "");
  const [applyingCoupon, setApplyingCoupon] = useState(false);
  const [appliedDbCoupon, setAppliedDbCoupon] = useState<{
    code: string;
    pct: number;
    min: number;
    label: string;
    maxDiscountAmount?: number | null;
  } | null>(null);
  const [placing, setPlacing] = useState(false);
  const [rzpSimOrder, setRzpSimOrder] = useState<{
    orderId: string;
    rzpOrderId: string;
  } | null>(null);
  const [completed, setCompleted] = useState<CompletedOrderSnapshot | null>(null);

  const t = useMemo(() => {
    if (coupon && appliedDbCoupon && appliedDbCoupon.code === coupon) {
      const rawDiscount =
        subtotal >= appliedDbCoupon.min
          ? Math.round((subtotal * appliedDbCoupon.pct) / 100)
          : 0;
      const discount =
        appliedDbCoupon.maxDiscountAmount && appliedDbCoupon.maxDiscountAmount > 0
          ? Math.min(rawDiscount, appliedDbCoupon.maxDiscountAmount)
          : rawDiscount;
      const after = Math.max(0, subtotal - discount);
      const shipping =
        subtotal === 0
          ? 0
          : method === "express"
            ? EXPRESS_FEE
            : after >= FREE_SHIPPING_MIN
              ? 0
              : SHIPPING_FEE;
      return { subtotal, discount, shipping, total: after + shipping };
    }
    return cartTotals(subtotal, coupon, method);
  }, [subtotal, coupon, method, appliedDbCoupon]);
  const whatsappOnlyItems = cart.filter((item) => {
    const prod = findProduct(item.id);
    return Boolean(
      prod?.paymentModes?.includes("whatsapp") &&
        !prod?.paymentModes?.includes("online") &&
        !prod?.paymentModes?.includes("cod"),
    );
  });
  const allowOnline =
    whatsappOnlyItems.length === 0 &&
    cart.every((item) => {
      const prod = findProduct(item.id);
      return !prod?.paymentModes?.length || prod.paymentModes.includes("online");
    });
  const allowCod =
    whatsappOnlyItems.length === 0 &&
    cart.every((item) => {
      const prod = findProduct(item.id);
      return !prod?.paymentModes?.length || prod.paymentModes.includes("cod");
    });
  const canPayWithGujjuCash =
    cart.length > 0 &&
    cart.every((item) => {
      const prod = findProduct(item.id);
      return (prod?.gujjuCashPrice ?? 0) > 0;
    });
  const totalGujjuCashCost = cart.reduce((sum, item) => {
    const prod = findProduct(item.id);
    return sum + (prod?.gujjuCashPrice ?? 0) * item.qty;
  }, 0);
  const totalGujjuCashEarn = cart.reduce((sum, item) => {
    const prod = findProduct(item.id);
    return sum + (prod?.gujjuCashEarn ?? 0) * item.qty;
  }, 0);
  const hasEnoughGujjuCash = Boolean(
    canPayWithGujjuCash &&
      user &&
      user.id !== "usr_demo_01" &&
      (user.gujjuCash ?? 0) >= totalGujjuCashCost &&
      totalGujjuCashCost > 0,
  );

  useEffect(() => {
    if (pay === "gujju_cash" && !hasEnoughGujjuCash) {
      setPay(allowOnline ? "razorpay" : allowCod ? "cod" : "razorpay");
      return;
    }
    if (!allowOnline && allowCod && pay !== "cod") {
      setPay("cod");
    } else if (allowOnline && !allowCod && pay === "cod") {
      setPay("razorpay");
    }
  }, [allowOnline, allowCod, pay, hasEnoughGujjuCash]);

  const uniqueSavedAddresses = useMemo(() => {
    const seen = new Set<string>();
    return savedAddresses.filter((a) => {
      const key = `${a.streetAddress.trim().toLowerCase()}|${a.city.trim().toLowerCase()}|${a.postalCode.trim()}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  }, [savedAddresses]);

  const fetchCheckoutLiveLocation = async () => {
    setDetectingLoc(true);
    const applyIpFallback = async (reason?: string) => {
      const providers = [
        async () => {
          const r = await fetch("https://ipwho.is/");
          const d = (await r.json()) as { success?: boolean; city?: string; region?: string; postal?: string };
          if (d.success && d.city) return { city: d.city, pin: (d.postal || "").replace(/\D/g, "").slice(0, 6) };
          return null;
        },
        async () => {
          const r = await fetch("https://get.geojs.io/v1/ip/geo.json");
          const d = (await r.json()) as { city?: string };
          return d.city ? { city: d.city, pin: "" } : null;
        },
      ];
      for (const p of providers) {
        try {
          const hit = await p();
          if (hit?.city) {
            setSelectedAddressId("custom");
            setAddr((prev) => ({
              ...prev,
              line: "",
              city: hit.city,
              pin: hit.pin.length === 6 ? hit.pin : "",
            }));
            toast.info(`City detected: ${hit.city}`, {
              description:
                reason || "Please enter your street address and 6-digit PIN.",
            });
            return;
          }
        } catch {
          // try next
        }
      }
      toast.error("Could not detect live location. Please enter your address manually.");
    };

    if (!navigator.geolocation || !window.isSecureContext) {
      await applyIpFallback(
        !window.isSecureContext
          ? "Phone GPS requires HTTPS (currently on local HTTP). Detected city via IP — enter street & PIN."
          : undefined,
      );
      setDetectingLoc(false);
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
              postcode?: string;
            };
          };
          const a = data.address;
          const pin = (a?.postcode || "").replace(/\D/g, "").slice(0, 6);
          let city = a?.state_district || a?.city || a?.town || a?.village || a?.county || "";
          // Clean suffixes like " District"
          city = city.replace(/\s+District$/i, "").trim();

          // If PIN is a valid 6-digit Indian PIN, resolve exact District from Postal PIN API
          if (pin.length === 6) {
            try {
              const pinRes = await fetch(`https://api.postalpincode.in/pincode/${pin}`);
              const pinJson = (await pinRes.json()) as {
                PostOffice?: { District: string; State: string }[];
              }[];
              const po = pinJson?.[0]?.PostOffice?.[0];
              if (po?.District) city = po.District;
            } catch {
              // keep nominatim city
            }
          }

          const areaParts = [a?.house_number, a?.road, a?.neighbourhood, a?.suburb, a?.city_district]
            .filter(Boolean)
            .filter((part, idx, arr) => {
              const p = String(part).trim();
              return p.toLowerCase() !== city.toLowerCase() && arr.indexOf(part) === idx;
            });
          const street = areaParts.join(", ");

          setSelectedAddressId("custom");
          const isCoarseDesktop = Boolean(accuracy && accuracy > 1000);
          if (isCoarseDesktop) {
            setAddr((prev) => ({
              ...prev,
              line: "",
              ...(city ? { city } : {}),
              pin: "",
            }));
            toast.info(`City detected: ${city || "Ahmedabad"} (±${Math.round((accuracy || 50000) / 1000)} km via PC/ISP)`, {
              description: "Desktop browsers don't have GPS — please enter your street address and 6-digit PIN.",
            });
          } else {
            setAddr((prev) => ({
              ...prev,
              ...(street ? { line: street } : {}),
              ...(city ? { city } : {}),
              ...(pin.length === 6 ? { pin } : {}),
            }));
            toast.success("Live delivery address fetched!", {
              description: [street, city, pin].filter(Boolean).join(", "),
            });
          }
        } catch {
          await applyIpFallback();
        } finally {
          setDetectingLoc(false);
        }
      },
      () => {
        void applyIpFallback().finally(() => setDetectingLoc(false));
      },
      { enableHighAccuracy: true, timeout: 10000, maximumAge: 0 },
    );
  };

  useEffect(() => {
    if (!user?.id) return;
    getUserAddressesFn({ data: user.id })
      .then((list) => {
        if (Array.isArray(list)) setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def) {
          setSelectedAddressId(def.id);
          setAddr({
            name: def.recipientName,
            phone: def.phone.replace(/\D/g, "").slice(-10),
            line: def.streetAddress,
            city: def.city,
            pin: def.postalCode,
          });
        }
      })
      .catch(() => {});
  }, [user?.id]);

  useEffect(() => {
    if (!coupon) {
      setAppliedDbCoupon(null);
      return;
    }
    validateCouponFn({
      data: { code: coupon, subtotal, ...(user?.id ? { userId: user.id } : {}) },
    })
      .then((res) => {
        if (res && res.valid) {
          setAppliedDbCoupon({
            code: res.code,
            pct: res.pct,
            min: res.min,
            label: res.label,
            ...(res.maxDiscountAmount !== undefined
              ? { maxDiscountAmount: res.maxDiscountAmount }
              : {}),
          });
        }
      })
      .catch(() => {});
  }, [coupon, subtotal, user?.id]);

  useEffect(() => {
    const cleanPin = addr.pin.trim();
    if (!/^\d{6}$/.test(cleanPin)) {
      setPinLookupCity(null);
      return;
    }
    let active = true;
    fetch(`https://api.postalpincode.in/pincode/${cleanPin}`)
      .then((r) => r.json())
      .then((json: { PostOffice?: { District: string; State: string }[] }[]) => {
        if (!active) return;
        const po = json?.[0]?.PostOffice?.[0];
        if (po?.District) {
          setPinLookupCity(`${po.District}, ${po.State}`);
          setAddr((prev) => (prev.city.trim() ? prev : { ...prev, city: po.District }));
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [addr.pin]);

  const applyCheckoutCoupon = async () => {
    const code = couponInput.trim().toUpperCase();
    if (!code) {
      toast.error("Enter a coupon code");
      return;
    }
    setApplyingCoupon(true);
    try {
      const dbRes = await validateCouponFn({
        data: { code, subtotal, ...(user?.id ? { userId: user.id } : {}) },
      });
      if (dbRes) {
        if (dbRes.valid) {
          useStore.getState().setCoupon(dbRes.code);
          setAppliedDbCoupon({
            code: dbRes.code,
            pct: dbRes.pct,
            min: dbRes.min,
            label: dbRes.label,
            ...(dbRes.maxDiscountAmount !== undefined
              ? { maxDiscountAmount: dbRes.maxDiscountAmount }
              : {}),
          });
          toast.success(`Coupon ${dbRes.code} applied!`, { description: dbRes.label });
          return;
        }
        toast.error(dbRes.label || "Coupon not eligible");
        return;
      }
    } catch {
      // fallback to static COUPONS
    } finally {
      setApplyingCoupon(false);
    }
    const local = COUPONS[code];
    if (!local) {
      toast.error("Invalid coupon code");
      return;
    }
    if (subtotal < local.min) {
      toast.error(`Minimum spend ₹${local.min.toLocaleString("en-IN")} required`);
      return;
    }
    useStore.getState().setCoupon(code);
    toast.success(`Coupon ${code} applied!`, { description: local.label });
  };

  const next = () => {
    if (
      step === 0 &&
      (!addr.name.trim() ||
        !/^\d{10}$/.test(addr.phone) ||
        !addr.line.trim() ||
        !addr.city.trim() ||
        !/^\d{6}$/.test(addr.pin))
    ) {
      toast.error("Please complete the address with city, 10-digit phone and 6-digit PIN");
      return;
    }
    if (step === 0 && saveNewAddress && user?.id && user.id !== "usr_demo_01") {
      void addUserAddressFn({
        data: {
          userId: user.id,
          recipientName: addr.name.trim(),
          phone: addr.phone.trim(),
          streetAddress: addr.line.trim(),
          city: addr.city.trim(),
          state: pinLookupCity?.split(",")[1]?.trim() || "Gujarat",
          postalCode: addr.pin.trim(),
          addressType: "Home",
          isDefault: savedAddresses.length === 0,
        },
      }).catch(() => {});
    }
    setStep((s) => s + 1);
  };
  const finalizeOrder = async (
    orderId: string,
    dbPaymentMethod: "card" | "upi" | "netbanking" | "cod" | "gujju_cash",
    paymentLabel: string,
    rzpDetails?: { paymentId: string; rzpOrderId: string },
  ) => {
    const isGcPay = dbPaymentMethod === "gujju_cash";
    const address = `${addr.line}, ${addr.city}`;
    const snapshot: CompletedOrderSnapshot = {
      id: orderId,
      date: new Date().toISOString().slice(0, 10),
      items: cart.map((c) => {
        const p = findProduct(c.id);
        return {
          id: c.id,
          name: p?.name ?? c.id,
          qty: c.qty,
          ...(c.variant ? { variant: c.variant } : {}),
          price: isGcPay ? 0 : (p?.price ?? 0),
        };
      }),
      subtotal: isGcPay ? 0 : t.subtotal,
      discount: isGcPay ? 0 : t.discount,
      shipping: isGcPay ? 0 : t.shipping,
      total: isGcPay ? 0 : t.total,
      paymentLabel,
      ...(rzpDetails
        ? {
            razorpayPaymentId: rzpDetails.paymentId,
            razorpayOrderId: rzpDetails.rzpOrderId,
          }
        : {}),
    };

    try {
      const res = await submitOrderFn({
        data: {
          id: orderId,
          ...(user?.id ? { userId: user.id } : {}),
          subtotal: isGcPay ? 0 : t.subtotal,
          discount: isGcPay ? 0 : t.discount,
          shippingFee: isGcPay ? 0 : t.shipping,
          total: isGcPay ? 0 : t.total,
          ...(coupon && !isGcPay ? { couponCode: coupon } : {}),
          status: "Processing",
          shippingMethod: method,
          paymentMethod: dbPaymentMethod,
          ...(isGcPay ? { gujjuCashUsed: totalGujjuCashCost } : {}),
          address,
          items: cart,
        },
      });
      if (!res?.success) {
        if (isGcPay) {
          toast.error(res?.error || "Could not complete Gujju Cash payment.");
          setPlacing(false);
          return;
        }
        toast.info("Order saved locally (database offline or guest mode).");
      } else {
        if (res.gujjuCashBalance !== undefined) {
          useStore.getState().updateUser({ gujjuCash: res.gujjuCashBalance });
        }
        if ((res.gujjuCashEarned ?? 0) > 0) {
          toast.success(
            `You earned +${res.gujjuCashEarned?.toLocaleString("en-IN")} Gujju Cash!`,
            { description: "Reward confirmation sent to your registered email." },
          );
        }
      }
    } catch {
      if (isGcPay) {
        toast.error("Database offline — Gujju Cash payment requires an active connection.");
        setPlacing(false);
        return;
      }
      toast.info("Order saved locally (database offline).");
    }

    useStore.getState().placeOrder({
      id: orderId,
      date: snapshot.date,
      items: cart,
      total: isGcPay ? 0 : t.total,
      status: "Processing",
      address,
    });
    setPlacing(false);
    setCompleted(snapshot);
  };

  const handleRazorpaySuccess = async (
    localOrderId: string,
    mode: "live_api" | "simulator",
    payload: RazorpaySuccessPayload,
  ) => {
    setRzpSimOrder(null);
    setPlacing(true);
    try {
      const verification = await verifyRazorpayPaymentFn({
        data: {
          mode,
          razorpayOrderId: payload.razorpayOrderId,
          razorpayPaymentId: payload.razorpayPaymentId,
          razorpaySignature: payload.razorpaySignature,
        },
      });
      if (!verification.verified) {
        toast.error(verification.reason || "Razorpay payment verification failed");
        setPlacing(false);
        return;
      }
      toast.success("Razorpay Test Payment verified!", {
        description: `Payment ID: ${payload.razorpayPaymentId}`,
      });
      await finalizeOrder(
        localOrderId,
        payload.subMethod,
        `RAZORPAY TEST (${payload.subMethod.toUpperCase()})`,
        {
          paymentId: payload.razorpayPaymentId,
          rzpOrderId: payload.razorpayOrderId,
        },
      );
    } catch (err) {
      toast.error(err instanceof Error ? err.message : "Could not verify Razorpay payment");
      setPlacing(false);
    }
  };

  const place = async () => {
    if (cart.length === 0) return;
    if (whatsappOnlyItems.length > 0) {
      toast.error("Your bag contains WhatsApp-inquiry-only item(s). Remove them from bag to checkout.");
      return;
    }
    if (pay === "upi" && !/^[\w.-]+@[\w.-]+$/.test(upiId.trim())) {
      toast.error("Please enter a valid UPI ID (e.g. name@upi)");
      return;
    }

    setPlacing(true);
    const id = "NX-" + Math.floor(10000 + Math.random() * 89999);

    if (pay === "razorpay") {
      try {
        const orderRes = await createRazorpayOrderFn({
          data: {
            amountInRupees: t.total,
            receiptId: id,
            customerName: addr.name,
            ...(user?.email ? { customerEmail: user.email } : {}),
          },
        });

        if (orderRes.mode === "live_api") {
          setPlacing(false);
          await openOfficialRazorpayCheckout({
            keyId: orderRes.keyId,
            amountPaise: orderRes.amountPaise,
            razorpayOrderId: orderRes.razorpayOrderId,
            customerName: addr.name,
            customerEmail: user?.email || "customer@gujjunidukan.com",
            customerPhone: addr.phone,
            onSuccess: (payload) => void handleRazorpaySuccess(id, "live_api", payload),
            onFailure: (msg) => {
              toast.error("Razorpay payment failed", { description: msg });
              setPlacing(false);
            },
            onDismiss: () => {
              toast.info("Razorpay checkout closed before payment");
              setPlacing(false);
            },
          });
          return;
        }

        // Test simulator mode when RAZORPAY_KEY_ID / RAZORPAY_KEY_SECRET aren't set yet
        setPlacing(false);
        setRzpSimOrder({ orderId: id, rzpOrderId: orderRes.razorpayOrderId });
        return;
      } catch (err) {
        toast.error(err instanceof Error ? err.message : "Could not initialize Razorpay checkout");
        setPlacing(false);
        return;
      }
    }

    if (pay === "gujju_cash") {
      if (!user) {
        useStore.getState().setAuthModalOpen(true);
        toast.info("Please sign in to pay with Gujju Cash");
        setPlacing(false);
        return;
      }
      if ((user.gujjuCash ?? 0) < totalGujjuCashCost) {
        toast.error(
          `Insufficient Gujju Cash: need ${totalGujjuCashCost.toLocaleString("en-IN")}, have ${(user.gujjuCash ?? 0).toLocaleString("en-IN")}.`,
        );
        setPlacing(false);
        return;
      }
      await finalizeOrder(
        id,
        "gujju_cash",
        `GUJJU CASH (${totalGujjuCashCost.toLocaleString("en-IN")} GC)`,
      );
      return;
    }

    await finalizeOrder(id, pay, `${pay.toUpperCase()} (DEMO)`);
  };

  if (completed)
    return (
      <div className="grid min-h-screen place-items-center px-4 pt-32">
        <motion.div
          initial={{ scale: 0.9, opacity: 0 }}
          animate={{ scale: 1, opacity: 1 }}
          className="max-w-lg rounded-[2.5rem] bg-card p-12 text-center shadow-luxe"
        >
          <motion.div
            initial={{ scale: 0, rotate: -90 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ type: "spring", delay: 0.2 }}
            className="mx-auto grid h-24 w-24 place-items-center rounded-full bg-gold-gradient shadow-gold"
          >
            <Check className="h-12 w-12 text-navy" />
          </motion.div>
          <h1 className="mt-6 font-display text-4xl">Order confirmed</h1>
          <p className="mt-2 text-muted-foreground">
            Order <b className="text-foreground">{completed.id}</b> is being prepared. This was a
            test-mode payment — no real money was charged.
          </p>
          {completed.razorpayPaymentId && (
            <p className="mt-3 inline-block rounded-full bg-emerald-500/10 px-4 py-1.5 font-mono text-xs font-semibold text-emerald-700">
              Razorpay Ref: {completed.razorpayPaymentId}
            </p>
          )}
          <div className="mt-8 flex flex-wrap justify-center gap-3">
            <button
              onClick={() => {
                const invoiceContent = `
=========================================
            GUJJU NI DUKAN
        TAX INVOICE & ORDER SUMMARY
=========================================
Order ID:       ${completed.id}
Date:           ${completed.date}
Customer:       ${addr.name}
Phone:          ${addr.phone}
Address:        ${addr.line}, ${addr.city} - ${addr.pin}
Payment Method: ${completed.paymentLabel}
${completed.razorpayPaymentId ? `Razorpay PayID: ${completed.razorpayPaymentId}\nRazorpay OrdID: ${completed.razorpayOrderId}\n` : ""}Payment Status: COMPLETED / PAID (TEST MODE)

-----------------------------------------
ITEMS PURCHASED:
${completed.items
  .map(
    (item, i) =>
      `${i + 1}. ${item.name}${item.variant ? ` (${item.variant})` : ""} | Qty: ${item.qty} | ${inr(item.price * item.qty)}`,
  )
  .join("\n")}
-----------------------------------------
Subtotal:       ${inr(completed.subtotal)}
Discount:      -${inr(completed.discount)}
Delivery:       ${completed.shipping ? inr(completed.shipping) : "Free"}
Incl. GST (18%): ${inr(Math.round((completed.total * 18) / 118))}
TOTAL AMOUNT:   ${inr(completed.total)}
=========================================
Thank you for shopping on Gujju ni Dukan!
Questions? Contact support@gujjunidukan.shop
=========================================
`;
                const blob = new Blob([invoiceContent], { type: "text/plain" });
                const url = URL.createObjectURL(blob);
                const a = document.createElement("a");
                a.href = url;
                a.download = `Invoice-${completed.id}.txt`;
                a.click();
                URL.revokeObjectURL(url);
                toast.success("Tax Invoice downloaded!");
              }}
              className="flex items-center gap-2 rounded-full border border-gold/40 bg-gold/10 px-6 py-3 text-sm font-semibold text-gold-deep hover:bg-gold/20 transition"
            >
              <Download className="h-4 w-4" />
              Download Tax Invoice
            </button>
            <Link
              to="/account"
              search={{ tab: "orders" }}
              className="rounded-full bg-navy px-6 py-3 text-sm text-pearl"
            >
              Track order
            </Link>
            <Link to="/shop" className="rounded-full border border-border px-6 py-3 text-sm">
              Keep shopping
            </Link>
          </div>
        </motion.div>
      </div>
    );

  if (!cart.length)
    return (
      <div className="grid min-h-[70vh] place-items-center pt-32 text-center">
        <div>
          <p className="font-display text-3xl">Nothing to check out</p>
          <Link
            to="/shop"
            className="mt-4 inline-block rounded-full bg-navy px-6 py-3 text-sm text-pearl"
          >
            Shop now
          </Link>
        </div>
      </div>
    );

  const field = (k: keyof typeof addr, label: string) => (
    <label className="block text-sm">
      <span className="mb-1 block text-muted-foreground">{label}</span>
      <input
        value={addr[k]}
        onChange={(e) => setAddr({ ...addr, [k]: e.target.value })}
        className="w-full rounded-xl border border-border bg-background px-4 py-3 outline-none focus:border-gold"
      />
    </label>
  );

  return (
    <div className="mx-auto max-w-[1300px] px-4 pt-36 md:px-10 md:pt-44">
      <h1 className="font-display text-5xl">Checkout</h1>
      <div className="mt-8 flex items-center gap-3">
        {steps.map((s, i) => (
          <div key={s} className="flex items-center gap-3">
            <span
              className={cn(
                "grid h-9 w-9 place-items-center rounded-full text-sm font-bold transition",
                i <= step ? "bg-gold-gradient text-navy" : "bg-muted text-muted-foreground",
              )}
            >
              {i < step ? <Check className="h-4 w-4" /> : i + 1}
            </span>
            <span className={cn("text-sm font-semibold", i > step && "text-muted-foreground")}>
              {s}
            </span>
            {i < 2 && <span className="h-px w-10 bg-border md:w-20" />}
          </div>
        ))}
      </div>
      <div className="mt-10 grid gap-10 lg:grid-cols-[1fr_400px]">
        <div className="rounded-3xl border border-border bg-card p-8">
          <AnimatePresence mode="wait">
            <motion.div
              key={step}
              initial={{ opacity: 0, x: 30 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -30 }}
            >
              {step === 0 && (
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="flex flex-wrap items-center justify-between gap-3 sm:col-span-2">
                    <h2 className="font-display text-2xl">Delivery address</h2>
                    <button
                      type="button"
                      disabled={detectingLoc}
                      onClick={() => void fetchCheckoutLiveLocation()}
                      className="inline-flex items-center gap-2 rounded-full bg-gold-gradient px-4 py-2 text-xs font-bold text-navy shadow-xs transition hover:opacity-95 disabled:opacity-60"
                    >
                      {detectingLoc ? (
                        <Loader2 className="h-3.5 w-3.5 animate-spin" />
                      ) : (
                        <Crosshair className="h-3.5 w-3.5" />
                      )}
                      {detectingLoc ? "Fetching live location..." : "Use Current Live Location"}
                    </button>
                  </div>

                  {uniqueSavedAddresses.length > 0 && (
                    <label className="block text-sm sm:col-span-2">
                      <span className="mb-1 block text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                        Select Delivery Address
                      </span>
                      <select
                        value={selectedAddressId}
                        onChange={(e) => {
                          const val = e.target.value;
                          setSelectedAddressId(val);
                          if (val === "custom") {
                            setAddr((prev) => ({
                              ...prev,
                              line: "",
                              city: "",
                              pin: "",
                            }));
                            return;
                          }
                          const picked = uniqueSavedAddresses.find((a) => a.id === val);
                          if (picked) {
                            setAddr({
                              name: picked.recipientName,
                              phone: picked.phone.replace(/\D/g, "").slice(-10),
                              line: picked.streetAddress,
                              city: picked.city,
                              pin: picked.postalCode,
                            });
                          }
                        }}
                        className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm font-medium outline-none focus:border-gold"
                      >
                        {uniqueSavedAddresses.map((a) => (
                          <option key={a.id} value={a.id}>
                            {a.addressType}: {a.streetAddress}, {a.city} — {a.postalCode}
                          </option>
                        ))}
                        <option value="custom">+ Enter a new delivery address</option>
                      </select>
                    </label>
                  )}
                  {field("name", "Full name")}
                  {field("phone", "Phone")}
                  <div className="sm:col-span-2">{field("line", "Address")}</div>
                  {field("city", "City")}
                  <div>
                    {field("pin", "PIN code")}
                    {pinLookupCity && (
                      <p className="mt-1 text-[11px] font-medium text-emerald-700 dark:text-emerald-400">
                        ✓ Serviceable area: {pinLookupCity}
                      </p>
                    )}
                  </div>
                  {user?.id && user.id !== "usr_demo_01" && (
                    <label className="sm:col-span-2 flex cursor-pointer items-center gap-2 pt-1 text-xs font-medium text-muted-foreground">
                      <input
                        type="checkbox"
                        checked={saveNewAddress}
                        onChange={(e) => setSaveNewAddress(e.target.checked)}
                        className="h-4 w-4 accent-[#c88e5a]"
                      />
                      Save this delivery address to my account for faster checkout
                    </label>
                  )}
                </div>
              )}
              {step === 1 && (
                <div className="space-y-4">
                  <h2 className="font-display text-2xl">Delivery method</h2>
                  {(
                    [
                      ["standard", "Standard", "3–5 days", "Free over ₹999"],
                      ["express", "Express", "Next day", inr(249)],
                    ] as const
                  ).map(([k, l, d, pr]) => (
                    <button
                      key={k}
                      onClick={() => setMethod(k)}
                      className={cn(
                        "flex w-full items-center justify-between rounded-2xl border-2 p-5 text-left transition",
                        method === k ? "border-gold bg-gold/5" : "border-border",
                      )}
                    >
                      <div>
                        <p className="font-semibold">{l}</p>
                        <p className="text-sm text-muted-foreground">{d}</p>
                      </div>
                      <span className="font-semibold">{pr}</span>
                    </button>
                  ))}
                  <div className="mt-6 space-y-3">
                    <p className="text-sm font-semibold">
                      Your order ships in {Object.keys(groups).length} package(s)
                    </p>
                    {Object.entries(groups).map(([v, items]) => (
                      <div key={v} className="rounded-2xl bg-muted p-4 text-sm">
                        <p className="font-semibold">{findVendor(v)?.name}</p>
                        <p className="text-muted-foreground">
                          {items.map((i) => findProduct(i.id)?.name).join(", ")}
                        </p>
                      </div>
                    ))}
                  </div>
                </div>
              )}
              {step === 2 && (
                <div className="space-y-4">
                  <h2 className="font-display text-2xl">Payment</h2>
                  {whatsappOnlyItems.length > 0 && (
                    <div className="rounded-2xl border border-[#25D366]/50 bg-[#25D366]/10 p-4 text-xs text-foreground">
                      <p className="font-bold text-[#128C7E]">
                        WhatsApp Inquiry Only Item(s) in Bag
                      </p>
                      <p className="mt-1 text-muted-foreground">
                        {whatsappOnlyItems
                          .map((i) => findProduct(i.id)?.name ?? i.id)
                          .join(", ")}{" "}
                        can only be ordered via WhatsApp Inquiry. Remove them from your bag to proceed with online/COD checkout.
                      </p>
                    </div>
                  )}
                  <p className="rounded-xl bg-accent px-4 py-2 text-xs">
                    Razorpay Test Mode active — test payments safely without charging real money.
                  </p>
                  <div className="grid grid-cols-2 gap-3 sm:grid-cols-3">
                    {allowOnline && (
                      <button
                        type="button"
                        onClick={() => setPay("razorpay")}
                        className={cn(
                          "col-span-2 flex items-center justify-between gap-3 rounded-2xl border-2 p-4 text-sm font-semibold transition sm:col-span-3",
                          pay === "razorpay"
                            ? "border-[#072654] bg-[#072654]/[0.05]"
                            : "border-border hover:border-[#072654]/40",
                        )}
                      >
                        <span className="flex items-center gap-3">
                          <ShieldCheck className="h-5 w-5 text-[#072654]" />
                          <span>Razorpay (UPI, Cards, Netbanking, Wallets)</span>
                        </span>
                        <span className="rounded-full bg-amber-400 px-2.5 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy">
                          Test Mode
                        </span>
                      </button>
                    )}
                    {(
                      [
                        ...(allowOnline
                          ? ([
                              ["card", CreditCard, "Card (Demo)"],
                              ["upi", Smartphone, "UPI (Demo)"],
                              ["netbanking", Landmark, "Net banking"],
                            ] as const)
                          : []),
                        ...(allowCod ? ([["cod", Wallet, "Cash on delivery"]] as const) : []),
                      ] as const
                    ).map(([k, I, l]) => (
                      <button
                        type="button"
                        key={k}
                        onClick={() => setPay(k)}
                        className={cn(
                          "flex items-center gap-3 rounded-2xl border-2 p-4 text-sm font-semibold transition",
                          pay === k ? "border-gold bg-gold/5" : "border-border",
                        )}
                      >
                        <I className="h-5 w-5 text-gold-deep" />
                        {l}
                      </button>
                    ))}
                    {canPayWithGujjuCash && (
                      <button
                        type="button"
                        disabled={!hasEnoughGujjuCash}
                        onClick={() => {
                          if (!hasEnoughGujjuCash) return;
                          setPay("gujju_cash");
                        }}
                        aria-disabled={!hasEnoughGujjuCash}
                        title={
                          hasEnoughGujjuCash
                            ? "Pay using your Gujju Cash balance"
                            : `Need ${(totalGujjuCashCost - (user?.gujjuCash ?? 0)).toLocaleString("en-IN")} more Gujju Cash`
                        }
                        className={cn(
                          "col-span-2 flex items-center justify-between gap-3 rounded-2xl border-2 p-4 text-sm font-semibold transition sm:col-span-3",
                          !hasEnoughGujjuCash
                            ? "cursor-not-allowed border-border/60 bg-muted/40 opacity-50 blur-[0.6px] select-none"
                            : pay === "gujju_cash"
                              ? "border-amber-500 bg-amber-500/10"
                              : "border-border hover:border-amber-400/60",
                        )}
                      >
                        <span className="flex items-center gap-2.5">
                          <span className="text-lg">🪙</span>
                          <span>Pay with Gujju Cash ({totalGujjuCashCost.toLocaleString("en-IN")} GC)</span>
                        </span>
                        <span className="text-xs font-bold text-amber-700 dark:text-amber-300">
                          {hasEnoughGujjuCash
                            ? `Balance: ${(user?.gujjuCash ?? 0).toLocaleString("en-IN")} GC`
                            : `Insufficient (${(user?.gujjuCash ?? 0).toLocaleString("en-IN")} / ${totalGujjuCashCost.toLocaleString("en-IN")} GC)`}
                        </span>
                      </button>
                    )}
                  </div>
                  {pay !== "gujju_cash" && totalGujjuCashEarn > 0 && (
                    <div className="rounded-2xl border border-amber-400/40 bg-amber-500/10 px-4 py-2.5 text-xs font-semibold text-amber-800 dark:text-amber-200">
                      🪙 You will earn <strong>+{totalGujjuCashEarn.toLocaleString("en-IN")} Gujju Cash</strong> on this order (confirmation sent by email)!
                    </div>
                  )}
                  {pay === "razorpay" && (
                    <div className="space-y-3 pt-1">
                      <RazorpayBadgeStrip />
                      <div className="rounded-2xl border border-border bg-background/60 p-4 text-xs leading-relaxed text-muted-foreground">
                        <p className="font-semibold text-foreground">
                          Ready for Test Checkout ({inr(t.total)})
                        </p>
                        <p className="mt-1">
                          Click <b>Pay {inr(t.total)} with Razorpay</b> below to launch Razorpay Test
                          Mode (supports test UPI <code>success@razorpay</code>, test card{" "}
                          <code>4111 1111 1111 1111</code>, Netbanking &amp; Wallets). Add your{" "}
                          <code>RAZORPAY_KEY_ID</code> &amp; <code>RAZORPAY_KEY_SECRET</code> in{" "}
                          <code>.env</code> anytime to switch to your own Razorpay account keys.
                        </p>
                      </div>
                    </div>
                  )}
                  {pay === "card" && (
                    <div className="relative mt-4 h-48 overflow-hidden rounded-3xl bg-navy-gradient p-6 text-pearl shadow-luxe">
                      <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-gold/30 blur-2xl" />
                      <p className="font-display text-xl">Gujju ni Dukan Black</p>
                      <p className="mt-10 font-mono text-xl tracking-widest">4242 4242 4242 4242</p>
                      <p className="mt-4 text-xs text-pearl/60">
                        {addr.name.toUpperCase()} · 12/29
                      </p>
                    </div>
                  )}
                  {pay === "upi" && (
                    <input
                      value={upiId}
                      onChange={(e) => setUpiId(e.target.value)}
                      placeholder="yourname@upi"
                      className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm"
                      aria-label="UPI ID"
                    />
                  )}
                  {pay === "netbanking" && (
                    <select
                      value={bank}
                      onChange={(e) => setBank(e.target.value)}
                      className="w-full rounded-xl border border-border bg-background px-4 py-3 text-sm"
                      aria-label="Select Bank"
                    >
                      {["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra"].map(
                        (b) => (
                          <option key={b} value={b}>
                            {b}
                          </option>
                        ),
                      )}
                    </select>
                  )}
                </div>
              )}
            </motion.div>
          </AnimatePresence>
          <div className="mt-8 flex justify-between">
            <button
              disabled={step === 0}
              onClick={() => setStep((s) => s - 1)}
              className="rounded-full border border-border px-6 py-3 text-sm disabled:opacity-40"
            >
              Back
            </button>
            {step < 2 ? (
              <button
                onClick={next}
                className="rounded-full bg-navy px-8 py-3 text-sm font-semibold text-pearl"
              >
                Continue
              </button>
            ) : (
              <button
                onClick={place}
                disabled={placing || whatsappOnlyItems.length > 0}
                className={cn(
                  "flex items-center gap-2 rounded-full px-8 py-3 text-sm font-semibold shadow-gold transition disabled:cursor-not-allowed disabled:opacity-50",
                  pay === "razorpay"
                    ? "bg-[#072654] text-white hover:bg-[#0d356d]"
                    : "bg-gold-gradient text-navy",
                )}
              >
                {placing && <Loader2 className="h-4 w-4 animate-spin" />}
                {placing
                  ? "Processing…"
                  : pay === "gujju_cash"
                    ? `Pay ${totalGujjuCashCost.toLocaleString("en-IN")} Gujju Cash`
                    : pay === "razorpay"
                      ? `Pay ${inr(t.total)} with Razorpay`
                      : `Pay ${inr(t.total)}`}
              </button>
            )}
          </div>
        </div>
        <aside className="h-fit space-y-4 rounded-3xl bg-card p-6 shadow-luxe ring-1 ring-border">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl">Order summary</h2>
            <span className="inline-flex items-center gap-1 rounded-full bg-emerald-500/10 px-2.5 py-0.5 text-[10px] font-bold text-emerald-700 dark:text-emerald-300">
              <Lock className="h-3 w-3" />
              Secure
            </span>
          </div>

          <div className="max-h-56 space-y-2.5 overflow-y-auto pr-1">
            {cart.map((c) => {
              const p = findProduct(c.id);
              if (!p) return null;
              return (
                <div key={`${c.id}::${c.variant ?? ""}`} className="flex items-center gap-3 text-sm">
                  <img
                    src={resolveImg(p.image)}
                    alt=""
                    className="h-12 w-12 shrink-0 rounded-lg bg-[#faf6ef] object-contain p-1 dark:bg-[#f4efe6]"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-medium">{p.name}</p>
                    <p className="text-[11px] text-muted-foreground">
                      Qty {c.qty}
                      {c.variant ? ` · ${c.variant}` : ""}
                    </p>
                  </div>
                  <span className="font-semibold">
                    {pay === "gujju_cash"
                      ? `${((p.gujjuCashPrice ?? 0) * c.qty).toLocaleString("en-IN")} GC`
                      : inr(p.price * c.qty)}
                  </span>
                </div>
              );
            })}
          </div>

          {/* Apply Coupon Box */}
          {pay !== "gujju_cash" && (
            <div className="border-t border-border pt-3">
              <p className="mb-1.5 flex items-center gap-1.5 text-xs font-semibold text-foreground">
                <Tag className="h-3.5 w-3.5 text-gold-deep" />
                Apply Coupon
              </p>
              {coupon ? (
                <div className="flex items-center justify-between rounded-xl border border-emerald-400/50 bg-emerald-500/10 px-3 py-2 text-xs">
                  <div>
                    <span className="font-bold text-emerald-700 dark:text-emerald-300">
                      {coupon}
                    </span>
                    <span className="ml-2 text-muted-foreground">
                      (-{inr(t.discount)})
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      useStore.getState().setCoupon(null);
                      setAppliedDbCoupon(null);
                      setCouponInput("");
                      toast.info("Coupon removed");
                    }}
                    aria-label="Remove coupon"
                    className="rounded-full p-1 text-muted-foreground hover:bg-background hover:text-foreground"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ) : (
                <div className="flex gap-2">
                  <input
                    value={couponInput}
                    onChange={(e) => setCouponInput(e.target.value.toUpperCase())}
                    onKeyDown={(e) => {
                      if (e.key === "Enter") {
                        e.preventDefault();
                        void applyCheckoutCoupon();
                      }
                    }}
                    placeholder="Enter coupon code"
                    className="h-9 flex-1 rounded-xl border border-border bg-background px-3 text-xs font-semibold uppercase outline-none focus:border-gold"
                  />
                  <button
                    type="button"
                    disabled={applyingCoupon}
                    onClick={() => void applyCheckoutCoupon()}
                    className="rounded-xl bg-navy px-4 text-xs font-bold text-pearl transition hover:bg-navy-soft disabled:opacity-50"
                  >
                    {applyingCoupon ? "..." : "Apply"}
                  </button>
                </div>
              )}
            </div>
          )}

          <div className="space-y-1.5 border-t border-border pt-3 text-sm">
            {pay === "gujju_cash" ? (
              <>
                <div className="flex justify-between">
                  <span>Gujju Cash Items</span>
                  <span>{totalGujjuCashCost.toLocaleString("en-IN")} GC</span>
                </div>
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span className="text-emerald-600 dark:text-emerald-400">Free</span>
                </div>
              </>
            ) : (
              <>
                <div className="flex justify-between">
                  <span>Subtotal</span>
                  <span>{inr(t.subtotal)}</span>
                </div>
                {t.discount > 0 && (
                  <div className="flex justify-between font-medium text-emerald-700 dark:text-emerald-400">
                    <span>Coupon Discount ({coupon})</span>
                    <span>-{inr(t.discount)}</span>
                  </div>
                )}
                <div className="flex justify-between">
                  <span>Delivery</span>
                  <span>{t.shipping ? inr(t.shipping) : "Free"}</span>
                </div>
                {method === "standard" && t.shipping > 0 && subtotal < FREE_SHIPPING_MIN && (
                  <p className="rounded-lg bg-amber-500/10 px-2.5 py-1.5 text-[11px] text-amber-800 dark:text-amber-300">
                    Add {inr(FREE_SHIPPING_MIN - (subtotal - t.discount))} more for Free Standard Delivery.
                  </p>
                )}
              </>
            )}
          </div>

          <div className="flex justify-between border-t border-border pt-3 text-lg font-bold">
            <span>Total</span>
            <span>
              {pay === "gujju_cash"
                ? `${totalGujjuCashCost.toLocaleString("en-IN")} Gujju Cash`
                : inr(t.total)}
            </span>
          </div>

          <div className="space-y-1.5 rounded-2xl bg-muted/45 p-3 text-[11px] text-muted-foreground">
            <p className="flex items-center gap-1.5 font-semibold text-foreground">
              <ShieldCheck className="h-3.5 w-3.5 text-emerald-600" />
              Server-Verified Checkout Protection
            </p>
            <p className="flex items-center gap-1.5">
              <Truck className="h-3.5 w-3.5 text-gold-deep" />
              Live stock check, encrypted payment &amp; instant tracking.
            </p>
          </div>
        </aside>
      </div>

      <RazorpayTestModal
        open={Boolean(rzpSimOrder)}
        amountRupees={t.total}
        razorpayOrderId={rzpSimOrder?.rzpOrderId ?? ""}
        customerName={addr.name}
        customerPhone={addr.phone}
        onSuccess={(payload) => {
          if (rzpSimOrder) {
            void handleRazorpaySuccess(rzpSimOrder.orderId, "simulator", payload);
          }
        }}
        onFailure={(msg) => {
          setRzpSimOrder(null);
          toast.error("Razorpay test payment failed", { description: msg });
        }}
        onClose={() => {
          setRzpSimOrder(null);
          toast.info("Razorpay window closed");
        }}
      />
    </div>
  );
}
