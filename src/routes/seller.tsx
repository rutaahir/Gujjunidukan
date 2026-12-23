import { createFileRoute, Link } from "@tanstack/react-router";
import { motion } from "framer-motion";
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  Check,
  CheckCircle2,
  Crown,
  FileText,
  Landmark,
  MapPin,
  ShieldCheck,
  XCircle,
} from "lucide-react";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { inr } from "@/lib/data";
import { img } from "@/lib/images";
import {
  calculatePlanTotalWithBanners,
  type CategoryBannerMode,
} from "@/lib/pricing";
import { Reveal } from "@/components/shop/bits";
import {
  RazorpayTestModal,
  openOfficialRazorpayCheckout,
} from "@/components/shop/RazorpayTestModal";
import {
  createRazorpayOrderFn,
  fetchSellerPlansFn,
  submitSellerAppFn,
  verifyRazorpayPaymentFn,
} from "@/lib/api";
import type { SellerPlanRecord } from "@/lib/marketplace.server";
import { cn } from "@/lib/utils";

export const Route = createFileRoute("/seller")({
  head: () => ({
    meta: [
      { title: "Become a Seller — Gujju ni Dukan" },
      {
        name: "description",
        content: "Register your business and launch your store on Gujju ni Dukan.",
      },
      { property: "og:title", content: "Become a Seller — Gujju ni Dukan" },
      { property: "og:description", content: "Sell on Gujju ni Dukan marketplace." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Seller,
});

const BUSINESS_TYPES = [
  "Individual / Proprietorship",
  "Partnership / LLP",
  "Private Limited Company",
  "Manufacturer / Brand Owner",
  "Wholesaler / Distributor",
] as const;

const INDIAN_STATES = [
  "Gujarat",
  "Maharashtra",
  "Rajasthan",
  "Delhi",
  "Karnataka",
  "Tamil Nadu",
  "Telangana",
  "Uttar Pradesh",
  "Madhya Pradesh",
  "West Bengal",
  "Punjab",
  "Haryana",
  "Kerala",
  "Andhra Pradesh",
  "Bihar",
  "Odisha",
  "Other",
] as const;

function Seller() {
  const [step, setStep] = useState<1 | 2 | 3 | 4>(1);
  const [submitting, setSubmitting] = useState(false);
  const [sent, setSent] = useState(false);
  const [plans, setPlans] = useState<SellerPlanRecord[]>([]);
  const [selectedPlanId, setSelectedPlanId] = useState<string>("");
  const [includeHomeBanner, setIncludeHomeBanner] = useState(false);
  const [categoryBannerMode, setCategoryBannerMode] = useState<CategoryBannerMode>("none");
  const [rzpSim, setRzpSim] = useState<{
    rzpOrderId: string;
    amountRupees: number;
  } | null>(null);

  useEffect(() => {
    const refreshPlans = () => {
      void fetchSellerPlansFn()
        .then((list) => {
          const active = list.filter((p) => p.isActive);
          const fallback: SellerPlanRecord[] = active.length
            ? active
            : [
                {
                  id: "base-plan",
                  name: "Base Plan",
                  price: 100,
                  durationDays: 30,
                  baseProductLimit: 5,
                  isFixedLimit: true,
                  allowExtraProducts: false,
                  extraTiers: [],
                  isDefault: true,
                  isActive: true,
                  description:
                    "Default 30-day starter plan with 5 fixed product slots. Zero per-product commission.",
                  allowHomeBanner: false,
                  homeBannerPrice: 0,
                  allowCategoryBanner: false,
                  categoryBannerSinglePrice: 0,
                  categoryBannerMultiPrice: 0,
                },
              ];
          setPlans(fallback);
          setSelectedPlanId((prev) => {
            if (prev && fallback.some((p) => p.id === prev)) return prev;
            const def =
              fallback.find((p) => p.isDefault) ??
              [...fallback].sort((a, b) => a.price - b.price)[0];
            return def?.id ?? "";
          });
        })
        .catch(() => {});
    };

    refreshPlans();
    const onFocus = () => refreshPlans();
    const onVis = () => {
      if (document.visibilityState === "visible") refreshPlans();
    };
    window.addEventListener("focus", onFocus);
    document.addEventListener("visibilitychange", onVis);
    let ch: BroadcastChannel | null = null;
    try {
      ch = new BroadcastChannel("gujju-seller-plans");
      ch.onmessage = () => refreshPlans();
    } catch {}
    return () => {
      window.removeEventListener("focus", onFocus);
      document.removeEventListener("visibilitychange", onVis);
      ch?.close();
    };
  }, []);

  const [form, setForm] = useState({
    // Step 1: Business & Contact
    store: "",
    owner: "",
    businessType: BUSINESS_TYPES[0] as string,
    phone: "",
    email: "",
    tagline: "",
    // Step 2: KYC, Tax & Pickup Address
    gstin: "",
    pan: "",
    address: "",
    city: "",
    state: "Gujarat",
    pincode: "",
    // Step 3: Bank Payout & Terms
    accountHolder: "",
    bankName: "",
    accountNumber: "",
    confirmAccountNumber: "",
    ifsc: "",
    website: "",
    agreed: false,
  });

  const set = <K extends keyof typeof form>(key: K, value: (typeof form)[K]) =>
    setForm((prev) => ({ ...prev, [key]: value }));

  const validateStep = (target: 1 | 2 | 3 | 4) => {
    if (target === 1) {
      if (!form.store.trim()) {
        toast.error("Please enter your Store / Brand Name.");
        return false;
      }
      if (!form.owner.trim()) {
        toast.error("Please enter the Owner / Signatory Name.");
        return false;
      }
      if (!/^\d{10}$/.test(form.phone.replace(/\D/g, ""))) {
        toast.error("Please enter a valid 10-digit mobile number.");
        return false;
      }
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
        toast.error("Please enter a valid business email address.");
        return false;
      }
      return true;
    }
    if (target === 2) {
      if (form.pan.trim() && !/^[A-Z]{5}\d{4}[A-Z]$/i.test(form.pan.trim())) {
        toast.error("PAN format should be 10 characters (e.g. ABCDE1234F).");
        return false;
      }
      if (!form.address.trim() || !form.city.trim()) {
        toast.error("Please enter your pickup address and city.");
        return false;
      }
      if (!/^\d{6}$/.test(form.pincode.trim())) {
        toast.error("Please enter a valid 6-digit PIN code.");
        return false;
      }
      return true;
    }
    if (target === 3) {
      if (!form.accountHolder.trim() || !form.bankName.trim() || !form.accountNumber.trim()) {
        toast.error("Please complete your bank account details.");
        return false;
      }
      if (form.accountNumber.trim() !== form.confirmAccountNumber.trim()) {
        toast.error("Account numbers do not match.");
        return false;
      }
      if (!/^[A-Z]{4}0[A-Z0-9]{6}$/i.test(form.ifsc.trim())) {
        toast.error("Please enter a valid 11-character IFSC code (e.g. HDFC0001234).");
        return false;
      }
      if (!form.agreed) {
        toast.error("Please accept the Seller Terms & Policies to continue.");
        return false;
      }
      return true;
    }
    return true;
  };

  const handleNext = () => {
    if (!validateStep(step)) return;
    setStep((s) => (s === 1 ? 2 : s === 2 ? 3 : 4));
  };

  const selectedPlan =
    plans.find((p) => p.id === selectedPlanId) ?? plans[0] ?? null;

  const effectiveIncludeHomeBanner = Boolean(selectedPlan?.allowHomeBanner && includeHomeBanner);
  const effectiveCategoryMode: CategoryBannerMode = selectedPlan?.allowCategoryBanner
    ? categoryBannerMode
    : "none";

  const planPricing = selectedPlan
    ? calculatePlanTotalWithBanners(
        selectedPlan.price,
        {
          allowHomeBanner: selectedPlan.allowHomeBanner,
          homeBannerPrice: selectedPlan.homeBannerPrice,
          allowCategoryBanner: selectedPlan.allowCategoryBanner,
          categoryBannerSinglePrice: selectedPlan.categoryBannerSinglePrice,
          categoryBannerMultiPrice: selectedPlan.categoryBannerMultiPrice,
        },
        {
          includeHomeBanner: effectiveIncludeHomeBanner,
          categoryBannerMode: effectiveCategoryMode,
        },
      )
    : null;

  const completeRegistrationAfterPayment = async (paymentRef: string) => {
    setSubmitting(true);
    try {
      await submitSellerAppFn({
        data: {
          storeName: form.store.trim(),
          ownerName: form.owner.trim(),
          email: form.email.trim(),
          category: form.businessType,
          details: {
            businessType: form.businessType,
            phone: form.phone.trim(),
            tagline: form.tagline.trim(),
            gstin: form.gstin.trim(),
            pan: form.pan.trim(),
            address: form.address.trim(),
            city: form.city.trim(),
            state: form.state,
            pincode: form.pincode.trim(),
            accountHolder: form.accountHolder.trim(),
            bankName: form.bankName.trim(),
            accountNumber: form.accountNumber.trim(),
            ifsc: form.ifsc.trim(),
            website: form.website.trim(),
            ...(selectedPlan && planPricing
              ? {
                  selectedPlanId: selectedPlan.id,
                  selectedPlanName: selectedPlan.name,
                  planPricePaid: planPricing.totalPayable,
                  planPaymentRef: paymentRef,
                  includeHomeBanner: effectiveIncludeHomeBanner,
                  categoryBannerMode: effectiveCategoryMode,
                }
              : {}),
          },
        },
      });
      toast.success("Plan payment verified & seller application submitted!");
      setSent(true);
    } catch (err) {
      console.warn("[MySQL] Seller application sync skipped:", err);
      toast.error("Could not submit application. Please try again.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (step < 4) {
      handleNext();
      return;
    }
    if (!selectedPlan || !planPricing) {
      toast.error("Please select a seller plan to continue.");
      return;
    }

    setSubmitting(true);
    try {
      const receiptId = `SELL-${Date.now().toString(36).toUpperCase()}`;
      const order = await createRazorpayOrderFn({
        data: {
          amountInRupees: planPricing.totalPayable,
          receiptId,
          customerName: form.owner.trim(),
          customerEmail: form.email.trim(),
        },
      });
      setSubmitting(false);

      if (order.mode === "live_api" && order.keyId) {
        await openOfficialRazorpayCheckout({
          keyId: order.keyId,
          amountPaise: order.amountPaise,
          razorpayOrderId: order.razorpayOrderId,
          customerName: form.owner.trim(),
          customerEmail: form.email.trim(),
          customerPhone: form.phone.trim(),
          onSuccess: async (payload) => {
            const ver = await verifyRazorpayPaymentFn({
              data: {
                mode: "live_api",
                razorpayOrderId: payload.razorpayOrderId,
                razorpayPaymentId: payload.razorpayPaymentId,
                razorpaySignature: payload.razorpaySignature,
              },
            });
            if (ver.verified) {
              await completeRegistrationAfterPayment(payload.razorpayPaymentId);
            } else {
              toast.error("Payment verification failed.");
            }
          },
          onFailure: (msg) => toast.error(msg),
          onDismiss: () => toast.info("Payment cancelled"),
        });
      } else {
        setRzpSim({
          rzpOrderId: order.razorpayOrderId,
          amountRupees: planPricing.totalPayable,
        });
      }
    } catch {
      setSubmitting(false);
      toast.error("Could not initiate plan payment.");
    }
  };

  const stepsMeta = [
    [1, Building2, "Business Details"],
    [2, MapPin, "Tax & Address"],
    [3, Landmark, "Bank & Review"],
    [4, Crown, "Choose & Pay Plan"],
  ] as const;

  return (
    <div>
      <section className="relative overflow-hidden bg-navy-gradient pb-20 pt-36 text-pearl md:pt-44">
        <img
          src={img.bannerFashion}
          alt=""
          className="absolute inset-0 h-full w-full object-cover opacity-20"
        />
        <div className="relative mx-auto grid w-full max-w-[1380px] items-start gap-10 px-4 md:px-8 lg:grid-cols-[0.85fr_1.15fr] lg:gap-14">
          {/* Left: Clean Brand Headline & Onboarding Guide */}
          <Reveal className="lg:sticky lg:top-28">
            <p className="text-xs font-bold uppercase tracking-[0.3em] text-gold-soft">
              Partner with Gujju ni Dukan
            </p>
            <h1 className="mt-4 font-display text-5xl leading-tight md:text-6xl">
              Your brand,
              <br />
              <i className="text-gold-gradient">beyond limits</i>
            </h1>

            <div className="mt-10 max-w-sm space-y-3">
              {stepsMeta.map(([num, Icon, label]) => {
                const active = step === num && !sent;
                const done = sent || step > num;
                return (
                  <div
                    key={num}
                    className={cn(
                      "flex items-center gap-3.5 rounded-2xl border px-4 py-3.5 transition",
                      active
                        ? "border-gold/60 bg-pearl/10 text-pearl"
                        : done
                          ? "border-emerald-400/30 bg-emerald-500/10 text-pearl/90"
                          : "border-pearl/10 bg-pearl/5 text-pearl/60",
                    )}
                  >
                    <span
                      className={cn(
                        "grid h-9 w-9 shrink-0 place-items-center rounded-xl",
                        done
                          ? "bg-emerald-500 text-white"
                          : active
                            ? "bg-gold-gradient text-navy"
                            : "bg-pearl/10 text-pearl/70",
                      )}
                    >
                      {done ? <Check className="h-4 w-4" /> : <Icon className="h-4 w-4" />}
                    </span>
                    <div>
                      <p className="text-[10px] font-bold uppercase tracking-widest opacity-70">
                        Step 0{num}
                      </p>
                      <p className="text-sm font-semibold">{label}</p>
                    </div>
                  </div>
                );
              })}
            </div>

            <div className="mt-6 flex max-w-sm items-start gap-2.5 rounded-2xl border border-pearl/10 bg-pearl/5 px-4 py-3 text-xs text-pearl/75">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-gold" />
              <p>
                Keep your <b>PAN</b>, optional <b>GSTIN</b>, pickup address, and <b>bank passbook / IFSC</b> handy for faster verification.
              </p>
            </div>
          </Reveal>

          {/* Right: Complete 3-Step Vendor Registration Form */}
          <motion.form
            initial={{ opacity: 0, y: 24 }}
            animate={{ opacity: 1, y: 0 }}
            onSubmit={handleSubmit}
            className="rounded-[2rem] border border-border/60 bg-card p-6 text-foreground shadow-luxe sm:p-8 md:p-9"
          >
            {sent ? (
              <div className="py-10 text-center">
                <div className="mx-auto grid h-16 w-16 place-items-center rounded-full bg-gold-gradient shadow-gold">
                  <Check className="h-8 w-8 text-navy" />
                </div>
                <h2 className="mt-5 font-display text-3xl">Application Submitted</h2>
                <p className="mx-auto mt-2 max-w-md text-sm text-muted-foreground">
                  Thank you, <b>{form.owner}</b>. Your application for <b>{form.store}</b> has been
                  sent to our Admin team for verification. Once approved, your{" "}
                  <b>auto-generated login password</b> will be emailed to <b>{form.email}</b>.
                </p>

                <div className="mx-auto mt-6 grid max-w-md grid-cols-2 gap-3 rounded-2xl border border-border bg-background/70 p-4 text-left text-xs">
                  <div>
                    <span className="text-muted-foreground">Business Type</span>
                    <p className="mt-0.5 font-semibold">{form.businessType}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Location</span>
                    <p className="mt-0.5 font-semibold">
                      {form.city}, {form.state}
                    </p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Contact</span>
                    <p className="mt-0.5 font-semibold">{form.phone}</p>
                  </div>
                  <div>
                    <span className="text-muted-foreground">Bank</span>
                    <p className="mt-0.5 font-semibold">{form.bankName}</p>
                  </div>
                </div>

                <Link
                  to="/vendor-dashboard"
                  className="mt-7 inline-flex items-center gap-2 rounded-full bg-navy px-7 py-3 text-sm font-semibold text-pearl transition hover:bg-navy-soft"
                >
                  Open Seller Dashboard
                  <ArrowRight className="h-4 w-4" />
                </Link>
              </div>
            ) : (
              <>
                {/* Form Header + Compact Stepper */}
                <div className="mb-6 flex flex-wrap items-center justify-between gap-3 border-b border-border/80 pb-4">
                  <div>
                    <h2 className="font-display text-2xl sm:text-3xl">Vendor Registration</h2>
                    <p className="mt-0.5 text-xs text-muted-foreground">
                      Step {step} of 3 — {stepsMeta[step - 1]?.[2]}
                    </p>
                  </div>
                  <div className="flex items-center gap-1.5">
                    {([1, 2, 3] as const).map((n) => (
                      <button
                        key={n}
                        type="button"
                        onClick={() => {
                          if (n < step || validateStep(step)) setStep(n);
                        }}
                        className={cn(
                          "h-2 rounded-full transition-all",
                          step === n
                            ? "w-7 bg-gold-gradient"
                            : step > n
                              ? "w-3.5 bg-emerald-500"
                              : "w-3.5 bg-border",
                        )}
                        aria-label={`Step ${n}`}
                      />
                    ))}
                  </div>
                </div>

                {/* STEP 1: Business & Contact Details */}
                {step === 1 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs sm:col-span-2">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Store / Brand Name *
                      </span>
                      <input
                        value={form.store}
                        onChange={(e) => set("store", e.target.value)}
                        placeholder="e.g. Kathiyawad Silk House"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Owner / Signatory Name *
                      </span>
                      <input
                        value={form.owner}
                        onChange={(e) => set("owner", e.target.value)}
                        placeholder="Full legal name"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Business Type *
                      </span>
                      <select
                        value={form.businessType}
                        onChange={(e) => set("businessType", e.target.value)}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      >
                        {BUSINESS_TYPES.map((t) => (
                          <option key={t} value={t}>
                            {t}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Mobile Number (WhatsApp) *
                      </span>
                      <input
                        type="tel"
                        maxLength={10}
                        value={form.phone}
                        onChange={(e) => set("phone", e.target.value.replace(/\D/g, ""))}
                        placeholder="10-digit mobile number"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Business Email *
                      </span>
                      <input
                        type="email"
                        value={form.email}
                        onChange={(e) => set("email", e.target.value)}
                        placeholder="store@business.com"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs sm:col-span-2">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        About Your Store (Optional)
                      </span>
                      <textarea
                        rows={2}
                        value={form.tagline}
                        onChange={(e) => set("tagline", e.target.value)}
                        placeholder="Briefly describe the products you sell, manufacturing capacity, or brand story..."
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>
                  </div>
                )}

                {/* STEP 2: KYC, Tax & Pickup Address */}
                {step === 2 && (
                  <div className="grid gap-4 sm:grid-cols-2">
                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        GSTIN Number (Optional)
                      </span>
                      <input
                        maxLength={15}
                        value={form.gstin}
                        onChange={(e) => set("gstin", e.target.value.toUpperCase())}
                        placeholder="e.g. 24ABCDE1234F1Z5"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-mono uppercase outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        PAN Card Number
                      </span>
                      <input
                        maxLength={10}
                        value={form.pan}
                        onChange={(e) => set("pan", e.target.value.toUpperCase())}
                        placeholder="e.g. ABCDE1234F"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-mono uppercase outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs sm:col-span-2">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        Pickup / Warehouse Address *
                      </span>
                      <textarea
                        rows={2}
                        value={form.address}
                        onChange={(e) => set("address", e.target.value)}
                        placeholder="Shop / Floor / Building, Street, Area, Landmark"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        City *
                      </span>
                      <input
                        value={form.city}
                        onChange={(e) => set("city", e.target.value)}
                        placeholder="e.g. Ahmedabad"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>

                    <label className="text-xs">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        State *
                      </span>
                      <select
                        value={form.state}
                        onChange={(e) => set("state", e.target.value)}
                        className="w-full rounded-xl border border-border bg-background px-3.5 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      >
                        {INDIAN_STATES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </label>

                    <label className="text-xs sm:col-span-2">
                      <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                        PIN Code *
                      </span>
                      <input
                        maxLength={6}
                        value={form.pincode}
                        onChange={(e) => set("pincode", e.target.value.replace(/\D/g, ""))}
                        placeholder="6-digit PIN code (e.g. 380015)"
                        className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </label>
                  </div>
                )}

                {/* STEP 3: Bank Payout Details & Declaration */}
                {step === 3 && (
                  <div className="space-y-4">
                    <div className="grid gap-4 sm:grid-cols-2">
                      <label className="text-xs">
                        <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                          Account Holder Name *
                        </span>
                        <input
                          value={form.accountHolder}
                          onChange={(e) => set("accountHolder", e.target.value)}
                          placeholder="Name as on bank passbook"
                          className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                        />
                      </label>

                      <label className="text-xs">
                        <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                          Bank Name *
                        </span>
                        <input
                          value={form.bankName}
                          onChange={(e) => set("bankName", e.target.value)}
                          placeholder="e.g. HDFC Bank, SBI, ICICI"
                          className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                        />
                      </label>

                      <label className="text-xs">
                        <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                          Bank Account Number *
                        </span>
                        <input
                          type="password"
                          value={form.accountNumber}
                          onChange={(e) => set("accountNumber", e.target.value.replace(/\D/g, ""))}
                          placeholder="Enter account number"
                          className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                        />
                      </label>

                      <label className="text-xs">
                        <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                          Confirm Account Number *
                        </span>
                        <input
                          value={form.confirmAccountNumber}
                          onChange={(e) =>
                            set("confirmAccountNumber", e.target.value.replace(/\D/g, ""))
                          }
                          placeholder="Re-enter account number"
                          className={cn(
                            "w-full rounded-xl border bg-background px-4 py-2.5 text-sm outline-none transition focus:ring-2 focus:ring-gold/20",
                            form.confirmAccountNumber &&
                              form.confirmAccountNumber !== form.accountNumber
                              ? "border-rose-400"
                              : "border-border focus:border-gold",
                          )}
                        />
                      </label>

                      <label className="text-xs">
                        <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                          IFSC Code *
                        </span>
                        <input
                          maxLength={11}
                          value={form.ifsc}
                          onChange={(e) => set("ifsc", e.target.value.toUpperCase())}
                          placeholder="e.g. HDFC0001234"
                          className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm font-mono uppercase outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                        />
                      </label>

                      <label className="text-xs">
                        <span className="mb-1.5 block font-semibold uppercase tracking-wider text-muted-foreground">
                          Website / Instagram (Optional)
                        </span>
                        <input
                          value={form.website}
                          onChange={(e) => set("website", e.target.value)}
                          placeholder="https:// or @handle"
                          className="w-full rounded-xl border border-border bg-background px-4 py-2.5 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                        />
                      </label>
                    </div>

                    <div className="flex items-start gap-2.5 rounded-2xl border border-border/80 bg-pearl-gradient/40 p-3.5 text-xs">
                      <FileText className="mt-0.5 h-4 w-4 shrink-0 text-gold-deep" />
                      <label className="flex cursor-pointer items-start gap-2.5">
                        <input
                          type="checkbox"
                          checked={form.agreed}
                          onChange={(e) => set("agreed", e.target.checked)}
                          className="mt-0.5 h-4 w-4 accent-gold"
                        />
                        <span className="leading-relaxed text-muted-foreground">
                          I confirm that all business, tax, and bank details provided are accurate
                          and agree to the <b className="text-foreground">Gujju ni Dukan Seller Policy</b>.
                        </span>
                      </label>
                    </div>
                  </div>
                )}

                {/* STEP 4: Mandatory Seller Plan Selection & Payment */}
                {step === 4 && (
                  <div className="space-y-4">
                    <div className="rounded-2xl border border-gold/40 bg-[#faf6ef] p-3.5 text-xs">
                      <p className="font-bold text-navy">
                        Select a Seller Plan to Complete Registration *
                      </p>
                      <p className="mt-0.5 text-muted-foreground">
                        Every new seller starts with at least the Base Plan (₹100 / 30 days) or can upgrade right away to unlock replaceable slots &amp; extra product tiers.
                      </p>
                    </div>

                    <div className="grid gap-3 sm:grid-cols-2">
                      {plans.map((pl) => {
                        const isSelected = selectedPlan?.id === pl.id;
                        return (
                          <button
                            key={pl.id}
                            type="button"
                            onClick={() => {
                              setSelectedPlanId(pl.id);
                              if (!pl.allowHomeBanner) setIncludeHomeBanner(false);
                              if (!pl.allowCategoryBanner) setCategoryBannerMode("none");
                            }}
                            className={cn(
                              "flex flex-col justify-between rounded-2xl border p-4 text-left text-xs transition",
                              isSelected
                                ? "border-navy bg-navy/[0.04] ring-2 ring-gold/60"
                                : "border-border bg-background hover:border-gold",
                            )}
                          >
                            <div>
                              <div className="flex items-center justify-between gap-2">
                                <span className="font-display text-lg text-foreground">
                                  {pl.name}
                                </span>
                                {pl.isDefault && (
                                  <span className="rounded-full bg-gold/20 px-2 py-0.5 text-[10px] font-bold text-gold-deep">
                                    Required Min
                                  </span>
                                )}
                              </div>
                              <p className="mt-1 font-display text-2xl text-navy">
                                {inr(pl.price)}{" "}
                                <span className="font-sans text-[11px] font-normal text-muted-foreground">
                                  / {pl.durationDays} days
                                </span>
                              </p>
                              <div className="mt-2.5 space-y-1 text-[11px]">
                                <p className="flex items-center gap-1.5">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  {pl.baseProductLimit} products included
                                </p>
                                <p className="flex items-center gap-1.5">
                                  <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  {pl.isFixedLimit
                                    ? "Fixed limit (out-of-stock counts)"
                                    : "Out-of-stock can be replaced"}
                                </p>
                                <p className="flex items-center gap-1.5">
                                  {pl.allowExtraProducts ? (
                                    <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" />
                                  ) : (
                                    <XCircle className="h-3.5 w-3.5 text-muted-foreground" />
                                  )}
                                  {pl.allowExtraProducts
                                    ? "Extra product tiers unlocked"
                                    : "No extra product add-ons"}
                                </p>
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>

                    {selectedPlan &&
                      (selectedPlan.allowHomeBanner || selectedPlan.allowCategoryBanner) && (
                        <div className="space-y-3 rounded-2xl border border-border bg-card p-4 text-xs">
                          <div>
                            <p className="font-bold text-navy">
                              Optional Banner Placement Add-ons
                            </p>
                            <p className="mt-0.5 text-[11px] text-muted-foreground">
                              Feature your store banner directly on the storefront. You can upload and manage your banners from your Vendor Dashboard once approved.
                            </p>
                          </div>

                          {selectedPlan.allowHomeBanner && (
                            <label className="flex cursor-pointer items-center justify-between gap-3 rounded-xl border border-border bg-background/70 px-3.5 py-2.5 transition hover:border-gold">
                              <span className="flex items-center gap-2.5">
                                <input
                                  type="checkbox"
                                  checked={includeHomeBanner}
                                  onChange={(e) => setIncludeHomeBanner(e.target.checked)}
                                  className="h-4 w-4 accent-gold"
                                />
                                <span>
                                  <b className="block text-foreground">
                                    Show Banner on Homepage
                                  </b>
                                  <span className="text-[11px] text-muted-foreground">
                                    Display your promotional banner on the main Homepage
                                  </span>
                                </span>
                              </span>
                              <span className="font-mono text-xs font-bold text-navy">
                                +{inr(selectedPlan.homeBannerPrice ?? 0)}
                              </span>
                            </label>
                          )}

                          {selectedPlan.allowCategoryBanner && (
                            <div className="space-y-2 rounded-xl border border-border bg-background/70 px-3.5 py-2.5">
                              <label className="flex cursor-pointer items-center justify-between gap-3">
                                <span className="flex items-center gap-2.5">
                                  <input
                                    type="checkbox"
                                    checked={categoryBannerMode !== "none"}
                                    onChange={(e) =>
                                      setCategoryBannerMode(e.target.checked ? "single" : "none")
                                    }
                                    className="h-4 w-4 accent-gold"
                                  />
                                  <span>
                                    <b className="block text-foreground">
                                      Show Banner on Category Pages
                                    </b>
                                    <span className="text-[11px] text-muted-foreground">
                                      Appear inside category hero banners (Single or Multiple categories)
                                    </span>
                                  </span>
                                </span>
                              </label>

                              {categoryBannerMode !== "none" && (
                                <div className="grid gap-2 pl-6 pt-1 sm:grid-cols-2">
                                  <button
                                    type="button"
                                    onClick={() => setCategoryBannerMode("single")}
                                    className={cn(
                                      "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] transition",
                                      categoryBannerMode === "single"
                                        ? "border-navy bg-navy/[0.05] font-semibold text-navy"
                                        : "border-border bg-card text-foreground hover:border-gold",
                                    )}
                                  >
                                    <span>Single Category</span>
                                    <span className="font-mono font-bold">
                                      +{inr(selectedPlan.categoryBannerSinglePrice ?? 0)}
                                    </span>
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => setCategoryBannerMode("multiple")}
                                    className={cn(
                                      "flex items-center justify-between rounded-xl border px-3 py-2 text-left text-[11px] transition",
                                      categoryBannerMode === "multiple"
                                        ? "border-navy bg-navy/[0.05] font-semibold text-navy"
                                        : "border-border bg-card text-foreground hover:border-gold",
                                    )}
                                  >
                                    <span>Multiple Categories</span>
                                    <span className="font-mono font-bold">
                                      +{inr(selectedPlan.categoryBannerMultiPrice ?? 0)}
                                    </span>
                                  </button>
                                </div>
                              )}
                            </div>
                          )}

                          {planPricing && (
                            <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-gold/40 bg-[#faf6ef] px-3.5 py-2.5 text-[11px]">
                              <span className="text-muted-foreground">
                                Plan ({inr(planPricing.basePrice)})
                                {planPricing.homeBannerFee > 0
                                  ? ` + Home Banner (${inr(planPricing.homeBannerFee)})`
                                  : ""}
                                {planPricing.categoryBannerFee > 0
                                  ? ` + Category (${effectiveCategoryMode === "multiple" ? "Multi" : "Single"} ${inr(planPricing.categoryBannerFee)})`
                                  : ""}
                              </span>
                              <span className="font-display text-base font-bold text-navy">
                                Total: {inr(planPricing.totalPayable)}
                              </span>
                            </div>
                          )}
                        </div>
                      )}
                  </div>
                )}

                {/* Footer Navigation */}
                <div className="mt-7 flex items-center justify-between gap-3 border-t border-border/80 pt-5">
                  <button
                    type="button"
                    disabled={step === 1}
                    onClick={() => setStep((s) => (s === 4 ? 3 : s === 3 ? 2 : 1))}
                    className="inline-flex items-center gap-1.5 rounded-full border border-border px-5 py-2.5 text-xs font-semibold transition hover:border-gold disabled:opacity-40"
                  >
                    <ArrowLeft className="h-3.5 w-3.5" />
                    Back
                  </button>

                  {step < 4 ? (
                    <button
                      key="seller-next"
                      type="button"
                      onClick={handleNext}
                      className="inline-flex items-center gap-1.5 rounded-full bg-navy px-7 py-3 text-xs font-semibold text-pearl transition hover:bg-navy-soft"
                    >
                      Continue
                      <ArrowRight className="h-3.5 w-3.5" />
                    </button>
                  ) : (
                    <button
                      key="seller-submit"
                      type="submit"
                      disabled={submitting || !selectedPlan}
                      className="shimmer inline-flex items-center gap-2 rounded-full bg-gold-gradient px-7 py-3 text-xs font-bold text-navy shadow-gold transition hover:opacity-95 disabled:opacity-50"
                    >
                      {submitting
                        ? "Processing..."
                        : planPricing
                          ? `Pay ${inr(planPricing.totalPayable)} & Complete Registration`
                          : "Select a Plan"}
                      <Check className="h-4 w-4" />
                    </button>
                  )}
                </div>
              </>
            )}
          </motion.form>
        </div>
      </section>

      {rzpSim && (
        <RazorpayTestModal
          open={Boolean(rzpSim)}
          amountRupees={rzpSim.amountRupees}
          razorpayOrderId={rzpSim.rzpOrderId}
          customerName={form.owner.trim() || form.store.trim()}
          customerPhone={form.phone.trim()}
          onClose={() => setRzpSim(null)}
          onFailure={(msg) => {
            setRzpSim(null);
            toast.error(msg || "Payment failed");
          }}
          onSuccess={async (payload) => {
            setRzpSim(null);
            const ver = await verifyRazorpayPaymentFn({
              data: {
                mode: "simulator",
                razorpayOrderId: payload.razorpayOrderId,
                razorpayPaymentId: payload.razorpayPaymentId,
                razorpaySignature: payload.razorpaySignature,
              },
            });
            if (ver.verified) {
              await completeRegistrationAfterPayment(payload.razorpayPaymentId);
            } else {
              toast.error("Payment verification failed.");
            }
          }}
        />
      )}
    </div>
  );
}
