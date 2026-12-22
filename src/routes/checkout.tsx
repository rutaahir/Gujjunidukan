import { createFileRoute, Link } from "@tanstack/react-router";
import { AnimatePresence, motion } from "framer-motion";
import { Check, CreditCard, Landmark, Loader2, ShieldCheck, Smartphone, Wallet, Download } from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { inr } from "@/lib/data";
import { resolveImg } from "@/lib/images";
import { cartTotals } from "@/lib/pricing";
import { useStore } from "@/lib/store";
import { useCartGroups } from "@/lib/use-cart";
import { cn } from "@/lib/utils";
import {
  createRazorpayOrderFn,
  getUserAddressesFn,
  submitOrderFn,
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
  const [pay, setPay] = useState<"razorpay" | "card" | "upi" | "netbanking" | "cod">("razorpay");
  const [upiId, setUpiId] = useState("harshil@upi");
  const [bank, setBank] = useState("HDFC Bank");
  const [savedAddresses, setSavedAddresses] = useState<AddressRecord[]>([]);
  const [placing, setPlacing] = useState(false);
  const [rzpSimOrder, setRzpSimOrder] = useState<{
    orderId: string;
    rzpOrderId: string;
  } | null>(null);
  const [completed, setCompleted] = useState<CompletedOrderSnapshot | null>(null);
  const t = cartTotals(subtotal, coupon, method);
  const allowOnline = cart.every((item) => {
    const prod = findProduct(item.id);
    return !prod?.paymentModes?.length || prod.paymentModes.includes("online");
  });
  const allowCod = cart.every((item) => {
    const prod = findProduct(item.id);
    return !prod?.paymentModes?.length || prod.paymentModes.includes("cod");
  });

  useEffect(() => {
    if (!allowOnline && allowCod && pay !== "cod") {
      setPay("cod");
    } else if (allowOnline && !allowCod && pay === "cod") {
      setPay("razorpay");
    }
  }, [allowOnline, allowCod, pay]);

  useEffect(() => {
    if (!user?.id) return;
    getUserAddressesFn({ data: user.id })
      .then((list) => {
        if (Array.isArray(list)) setSavedAddresses(list);
        const def = list.find((a) => a.isDefault) || list[0];
        if (def) {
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
    setStep((s) => s + 1);
  };
  const finalizeOrder = async (
    orderId: string,
    dbPaymentMethod: "card" | "upi" | "netbanking" | "cod",
    paymentLabel: string,
    rzpDetails?: { paymentId: string; rzpOrderId: string },
  ) => {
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
          price: p?.price ?? 0,
        };
      }),
      subtotal: t.subtotal,
      discount: t.discount,
      shipping: t.shipping,
      total: t.total,
      paymentLabel,
      ...(rzpDetails
        ? {
            razorpayPaymentId: rzpDetails.paymentId,
            razorpayOrderId: rzpDetails.rzpOrderId,
          }
        : {}),
    };

    try {
      const ok = await submitOrderFn({
        data: {
          id: orderId,
          ...(user?.id ? { userId: user.id } : {}),
          subtotal: t.subtotal,
          discount: t.discount,
          shippingFee: t.shipping,
          total: t.total,
          ...(coupon ? { couponCode: coupon } : {}),
          status: "Processing",
          shippingMethod: method,
          paymentMethod: dbPaymentMethod,
          address,
          items: cart,
        },
      });
      if (!ok) {
        toast.info("Order saved locally (database offline or guest mode).");
      }
    } catch {
      toast.info("Order saved locally (database offline).");
    }

    useStore.getState().placeOrder({
      id: orderId,
      date: snapshot.date,
      items: cart,
      total: t.total,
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
                  <h2 className="font-display text-2xl sm:col-span-2">Delivery address</h2>
                  {savedAddresses.length > 0 && (
                    <div className="sm:col-span-2 flex flex-wrap gap-2">
                      {savedAddresses.map((a) => (
                        <button
                          key={a.id}
                          type="button"
                          onClick={() =>
                            setAddr({
                              name: a.recipientName,
                              phone: a.phone.replace(/\D/g, "").slice(-10),
                              line: a.streetAddress,
                              city: a.city,
                              pin: a.postalCode,
                            })
                          }
                          className="rounded-full border border-border bg-muted/50 px-3.5 py-1.5 text-xs font-medium hover:border-gold"
                        >
                          {a.addressType}: {a.streetAddress}, {a.city}
                        </button>
                      ))}
                    </div>
                  )}
                  {field("name", "Full name")}
                  {field("phone", "Phone")}
                  <div className="sm:col-span-2">{field("line", "Address")}</div>
                  {field("city", "City")}
                  {field("pin", "PIN code")}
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
                  </div>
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
                disabled={placing}
                className={cn(
                  "flex items-center gap-2 rounded-full px-8 py-3 text-sm font-semibold shadow-gold transition",
                  pay === "razorpay"
                    ? "bg-[#072654] text-white hover:bg-[#0d356d]"
                    : "bg-gold-gradient text-navy",
                )}
              >
                {placing && <Loader2 className="h-4 w-4 animate-spin" />}
                {placing
                  ? "Processing…"
                  : pay === "razorpay"
                    ? `Pay ${inr(t.total)} with Razorpay`
                    : `Pay ${inr(t.total)}`}
              </button>
            )}
          </div>
        </div>
        <aside className="h-fit space-y-3 rounded-3xl bg-card p-6 shadow-luxe ring-1 ring-border">
          <h2 className="font-display text-xl">Order summary</h2>
          {cart.map((c) => {
            const p = findProduct(c.id);
            if (!p) return null;
            return (
              <div key={`${c.id}::${c.variant ?? ""}`} className="flex items-center gap-3 text-sm">
                <img
                  src={resolveImg(p.image)}
                  alt=""
                  className="h-12 w-12 rounded-lg bg-muted object-contain"
                />
                <span className="flex-1 line-clamp-1">
                  {p.name} × {c.qty}
                </span>
                <span>{inr(p.price * c.qty)}</span>
              </div>
            );
          })}
          <div className="space-y-1 border-t border-border pt-3 text-sm">
            <div className="flex justify-between">
              <span>Subtotal</span>
              <span>{inr(t.subtotal)}</span>
            </div>
            {t.discount > 0 && (
              <div className="flex justify-between text-gold-deep">
                <span>Discount</span>
                <span>-{inr(t.discount)}</span>
              </div>
            )}
            <div className="flex justify-between">
              <span>Delivery</span>
              <span>{t.shipping ? inr(t.shipping) : "Free"}</span>
            </div>
          </div>
          <div className="flex justify-between border-t border-border pt-3 text-lg font-bold">
            <span>Total</span>
            <span>{inr(t.total)}</span>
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
