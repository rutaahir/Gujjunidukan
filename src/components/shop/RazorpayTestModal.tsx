import { AnimatePresence, motion } from "framer-motion";
import {
  CheckCircle2,
  CreditCard,
  Landmark,
  Lock,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
  AlertTriangle,
} from "lucide-react";
import { useState } from "react";
import { inr } from "@/lib/data";
import { cn } from "@/lib/utils";

export type RazorpaySubMethod = "upi" | "card" | "netbanking";

export type RazorpaySuccessPayload = {
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
  subMethod: RazorpaySubMethod;
};

type RazorpaySdkInstance = {
  open: () => void;
  on: (event: string, cb: (res: { error?: { description?: string } }) => void) => void;
};

declare global {
  interface Window {
    Razorpay?: new (options: Record<string, unknown>) => RazorpaySdkInstance;
  }
}

/**
 * Dynamically loads https://checkout.razorpay.com/v1/checkout.js and opens
 * the official Razorpay checkout dialog when real rzp_test_/rzp_live_ keys are set.
 */
export async function openOfficialRazorpayCheckout(params: {
  keyId: string;
  amountPaise: number;
  razorpayOrderId: string;
  customerName: string;
  customerEmail: string;
  customerPhone: string;
  onSuccess: (payload: RazorpaySuccessPayload) => void;
  onFailure: (message: string) => void;
  onDismiss: () => void;
}) {
  if (!window.Razorpay) {
    await new Promise<void>((resolve, reject) => {
      const existing = document.querySelector<HTMLScriptElement>(
        'script[src="https://checkout.razorpay.com/v1/checkout.js"]',
      );
      if (existing) {
        existing.addEventListener("load", () => resolve(), { once: true });
        existing.addEventListener("error", () => reject(new Error("Failed to load Razorpay SDK")), {
          once: true,
        });
        return;
      }
      const script = document.createElement("script");
      script.src = "https://checkout.razorpay.com/v1/checkout.js";
      script.async = true;
      script.onload = () => resolve();
      script.onerror = () => reject(new Error("Failed to load Razorpay SDK"));
      document.body.appendChild(script);
    });
  }

  if (!window.Razorpay) {
    throw new Error("Razorpay Checkout SDK unavailable");
  }

  const rzp = new window.Razorpay({
    key: params.keyId,
    amount: params.amountPaise,
    currency: "INR",
    name: "Gujju ni Dukan",
    description: "Luxury Marketplace Order",
    order_id: params.razorpayOrderId,
    prefill: {
      name: params.customerName,
      email: params.customerEmail,
      contact: params.customerPhone,
    },
    theme: {
      color: "#171E35",
    },
    modal: {
      ondismiss: params.onDismiss,
    },
    handler: (resp: {
      razorpay_order_id?: string;
      razorpay_payment_id?: string;
      razorpay_signature?: string;
    }) => {
      params.onSuccess({
        razorpayOrderId: resp.razorpay_order_id || params.razorpayOrderId,
        razorpayPaymentId: resp.razorpay_payment_id || "",
        razorpaySignature: resp.razorpay_signature || "",
        subMethod: "card",
      });
    },
  });

  rzp.on("payment.failed", (evt) => {
    params.onFailure(evt.error?.description || "Payment was declined in Razorpay.");
  });

  rzp.open();
}

/**
 * Built-in Razorpay Test Mode simulator modal used while RAZORPAY_KEY_ID /
 * RAZORPAY_KEY_SECRET are left empty in .env.
 */
export function RazorpayTestModal({
  open,
  amountRupees,
  razorpayOrderId,
  customerName,
  customerPhone,
  onSuccess,
  onFailure,
  onClose,
}: {
  open: boolean;
  amountRupees: number;
  razorpayOrderId: string;
  customerName: string;
  customerPhone: string;
  onSuccess: (payload: RazorpaySuccessPayload) => void;
  onFailure: (message: string) => void;
  onClose: () => void;
}) {
  const [tab, setTab] = useState<"upi" | "card" | "netbanking" | "wallet">("upi");
  const [vpa, setVpa] = useState("success@razorpay");
  const [cardNumber, setCardNumber] = useState("4111 1111 1111 1111");
  const [cardExpiry, setCardExpiry] = useState("12/29");
  const [cardCvv, setCardCvv] = useState("123");
  const [bank, setBank] = useState("HDFC Bank");
  const [wallet, setWallet] = useState("PhonePe");
  const [busy, setBusy] = useState(false);

  const handleConfirm = async (simulateFail = false) => {
    setBusy(true);
    await new Promise((r) => setTimeout(r, 650));
    setBusy(false);

    if (simulateFail) {
      onFailure("Simulated Razorpay test payment failure. No amount debited.");
      return;
    }

    const mappedSub: RazorpaySubMethod =
      tab === "upi" || tab === "wallet" ? "upi" : tab === "netbanking" ? "netbanking" : "card";
    const payId = `pay_test_${Math.random().toString(36).slice(2, 12)}`;
    const sig = `sig_test_${Math.random().toString(36).slice(2, 14)}`;

    onSuccess({
      razorpayOrderId,
      razorpayPaymentId: payId,
      razorpaySignature: sig,
      subMethod: mappedSub,
    });
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          className="fixed inset-0 z-[95] grid place-items-center bg-[#0b1020]/70 p-4 backdrop-blur-sm"
          onClick={onClose}
        >
          <motion.div
            initial={{ scale: 0.94, y: 16, opacity: 0 }}
            animate={{ scale: 1, y: 0, opacity: 1 }}
            exit={{ scale: 0.96, y: 10, opacity: 0 }}
            transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
            onClick={(e) => e.stopPropagation()}
            className="w-full max-w-md overflow-hidden rounded-3xl border border-[#2b3963] bg-card shadow-2xl"
          >
            {/* Official-style Razorpay Navy Header */}
            <div className="bg-gradient-to-r from-[#072654] via-[#0d356d] to-[#171E35] p-5 text-white">
              <div className="flex items-start justify-between gap-3">
                <div className="flex items-center gap-3">
                  <span className="grid h-11 w-11 place-items-center rounded-xl bg-white/10 font-display text-xl font-bold text-[#f3d8a3] ring-1 ring-white/20">
                    G
                  </span>
                  <div>
                    <div className="flex items-center gap-2">
                      <p className="font-semibold text-sm">Gujju ni Dukan</p>
                      <span className="rounded bg-amber-400 px-1.5 py-0.5 text-[9px] font-extrabold uppercase tracking-wider text-navy">
                        Test Mode
                      </span>
                    </div>
                    <p className="font-mono text-[11px] text-white/70">{razorpayOrderId}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onClose}
                  aria-label="Close Razorpay window"
                  className="rounded-lg p-1 text-white/70 transition hover:bg-white/10 hover:text-white"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              <div className="mt-4 flex items-baseline justify-between rounded-xl bg-white/10 px-3.5 py-2.5">
                <span className="text-xs text-white/80">Total Payable</span>
                <span className="font-display text-2xl font-bold text-white">
                  {inr(amountRupees)}
                </span>
              </div>
            </div>

            {/* Body */}
            <div className="p-5 space-y-4">
              <div className="flex items-center justify-between text-xs text-muted-foreground">
                <span>
                  Customer: <b className="text-foreground">{customerName}</b>
                </span>
                <span>+91 {customerPhone}</span>
              </div>

              {/* Payment method tabs */}
              <div className="grid grid-cols-4 gap-1.5 rounded-2xl bg-muted/60 p-1 text-[11px] font-semibold">
                {([
                  ["upi", Smartphone, "UPI"],
                  ["card", CreditCard, "Card"],
                  ["netbanking", Landmark, "Bank"],
                  ["wallet", Wallet, "Wallet"],
                ] as const).map(([k, Icon, label]) => (
                  <button
                    type="button"
                    key={k}
                    onClick={() => setTab(k)}
                    className={cn(
                      "flex flex-col items-center gap-1 rounded-xl py-2 transition",
                      tab === k ? "bg-card text-[#072654] shadow-xs ring-1 ring-border" : "text-muted-foreground",
                    )}
                  >
                    <Icon className="h-4 w-4" />
                    {label}
                  </button>
                ))}
              </div>

              {tab === "upi" && (
                <div className="space-y-2 rounded-2xl border border-border bg-background/60 p-3.5">
                  <p className="text-xs font-semibold">UPI ID / VPA (Test)</p>
                  <input
                    value={vpa}
                    onChange={(e) => setVpa(e.target.value)}
                    placeholder="success@razorpay"
                    className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs font-mono"
                  />
                  <p className="text-[11px] text-muted-foreground">
                    Razorpay test VPA: <code>success@razorpay</code>
                  </p>
                </div>
              )}

              {tab === "card" && (
                <div className="space-y-2.5 rounded-2xl border border-border bg-background/60 p-3.5">
                  <p className="text-xs font-semibold">Razorpay Test Card</p>
                  <input
                    value={cardNumber}
                    onChange={(e) => setCardNumber(e.target.value)}
                    placeholder="4111 1111 1111 1111"
                    className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs font-mono"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      value={cardExpiry}
                      onChange={(e) => setCardExpiry(e.target.value)}
                      placeholder="MM/YY"
                      className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-mono"
                    />
                    <input
                      value={cardCvv}
                      onChange={(e) => setCardCvv(e.target.value)}
                      placeholder="CVV"
                      className="rounded-xl border border-border bg-card px-3 py-2 text-xs font-mono"
                    />
                  </div>
                </div>
              )}

              {tab === "netbanking" && (
                <div className="space-y-2 rounded-2xl border border-border bg-background/60 p-3.5">
                  <p className="text-xs font-semibold">Select Test Bank</p>
                  <select
                    value={bank}
                    onChange={(e) => setBank(e.target.value)}
                    className="w-full rounded-xl border border-border bg-card px-3 py-2 text-xs"
                  >
                    {["HDFC Bank", "ICICI Bank", "State Bank of India", "Axis Bank", "Kotak Mahindra"].map(
                      (b) => (
                        <option key={b} value={b}>
                          {b}
                        </option>
                      ),
                    )}
                  </select>
                </div>
              )}

              {tab === "wallet" && (
                <div className="space-y-2 rounded-2xl border border-border bg-background/60 p-3.5">
                  <p className="text-xs font-semibold">Choose Test Wallet</p>
                  <div className="flex flex-wrap gap-2">
                    {["PhonePe", "Paytm", "Amazon Pay", "Freecharge"].map((w) => (
                      <button
                        type="button"
                        key={w}
                        onClick={() => setWallet(w)}
                        className={cn(
                          "rounded-full border px-3 py-1 text-xs font-medium",
                          wallet === w ? "border-[#072654] bg-[#072654] text-white" : "border-border",
                        )}
                      >
                        {w}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              <div className="space-y-2 pt-1">
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirm(false)}
                  className="flex w-full items-center justify-center gap-2 rounded-xl bg-[#072654] py-3 text-sm font-bold text-white shadow-md transition hover:bg-[#0d356d] disabled:opacity-60"
                >
                  <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                  {busy ? "Verifying Test Payment..." : `Pay ${inr(amountRupees)} (Test Success)`}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void handleConfirm(true)}
                  className="flex w-full items-center justify-center gap-1.5 rounded-xl border border-border py-2 text-xs font-medium text-muted-foreground transition hover:border-sale hover:text-sale disabled:opacity-60"
                >
                  <AlertTriangle className="h-3.5 w-3.5" />
                  Simulate Failed Payment
                </button>
              </div>

              <p className="flex items-center justify-center gap-1.5 text-[11px] text-muted-foreground">
                <Lock className="h-3 w-3" />
                Secured by Razorpay Test Gateway · Add <code>RAZORPAY_KEY_ID</code> in <code>.env</code> anytime
              </p>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

export function RazorpayBadgeStrip() {
  return (
    <div className="flex items-center justify-between rounded-2xl border border-[#072654]/15 bg-[#072654]/[0.04] px-4 py-3 text-xs">
      <span className="flex items-center gap-2 font-semibold text-[#072654]">
        <ShieldCheck className="h-4 w-4 text-[#0d356d]" />
        Razorpay Checkout
      </span>
      <span className="rounded-full bg-amber-400/90 px-2 py-0.5 text-[10px] font-bold uppercase tracking-wider text-navy">
        Test Mode Active
      </span>
    </div>
  );
}
