import { AnimatePresence, motion } from "framer-motion";
import { Lock, Mail, Phone, User, X, Check, Store } from "lucide-react";
import { useState } from "react";
import { toast } from "sonner";
import { useStore } from "@/lib/store";
import { loginUserFn, registerUserFn } from "@/lib/api";

export function AuthModal() {
  const open = useStore((s) => s.authModalOpen);
  const { setAuthModalOpen, login } = useStore.getState();

  const [mode, setMode] = useState<"login" | "register">("login");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const [form, setForm] = useState({
    email: "",
    password: "",
    fullName: "",
    phone: "",
    role: "customer" as "customer" | "vendor",
  });

  const isLocalDev =
    import.meta.env.DEV ||
    (typeof window !== "undefined" &&
      (window.location.hostname === "localhost" || window.location.hostname === "127.0.0.1"));

  const quickLocalLogin = async (targetRole: "customer" | "vendor" | "admin") => {
    const presets = {
      customer: {
        email: "harshil@example.com",
        password: "password123",
        user: {
          id: "usr_demo_01",
          email: "harshil@example.com",
          fullName: "Shah Harshil",
          phone: "9876543210",
          role: "customer" as const,
          tier: "Gold" as const,
          points: 2480,
        },
      },
      vendor: {
        email: "seller@aurumtech.com",
        password: "password123",
        user: {
          id: "usr_seller_1",
          email: "seller@aurumtech.com",
          fullName: "Aurum Tech Seller",
          phone: "9876543211",
          role: "vendor" as const,
          tier: "Gold" as const,
          points: 1200,
          vendorId: "aurum-tech",
        },
      },
      admin: {
        email: "admin@nexora.com",
        password: "admin123",
        user: {
          id: "usr_admin_1",
          email: "admin@nexora.com",
          fullName: "Gujju ni Dukan Super Admin",
          phone: "9876543212",
          role: "admin" as const,
          tier: "Platinum" as const,
          points: 5000,
        },
      },
    };
    const preset = presets[targetRole];
    setLoading(true);
    setError("");
    try {
      const res = await loginUserFn({
        data: { email: preset.email, password: preset.password },
      });
      if (res.success && res.user && res.token) {
        login(res.user, res.token);
        toast.success(`Signed in as ${targetRole} (MySQL)`);
        setAuthModalOpen(false);
        setLoading(false);
        return;
      }
    } catch {
      // fallback to local dev session below
    }
    login(preset.user, "demo_token_valid");
    useStore.getState().recordLocalUser(preset.user, preset.password);
    toast.success(`Signed in as ${targetRole} (Local Dev)`);
    setAuthModalOpen(false);
    setLoading(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      if (mode === "login") {
        const res = await loginUserFn({
          data: {
            email: form.email,
            password: form.password,
          },
        });

        if (res.success && res.user && res.token) {
          login(res.user, res.token);
          useStore.getState().recordLocalUser(res.user);
          setForm({ fullName: "", email: "", password: "", phone: "", role: "customer" });
          toast.success(`Welcome back, ${res.user.fullName.split(" ")[0]}!`);
          setAuthModalOpen(false);
          return;
        }

        if (res.dbOffline) {
          const cleanEmail = form.email.trim().toLowerCase();
          const localMatch = useStore
            .getState()
            .localUsers.find((u) => u.email.toLowerCase() === cleanEmail);
          if (!localMatch) {
            setError("No account found with this email (local mode). Please register first.");
            setLoading(false);
            return;
          }
          if (localMatch.password && localMatch.password !== form.password) {
            setError("Incorrect password. Please try again.");
            setLoading(false);
            return;
          }
          const { password: _pw, ...authUser } = localMatch;
          login(authUser, "demo_token_valid");
          setForm({ fullName: "", email: "", password: "", phone: "", role: "customer" });
          toast.success(`Welcome back, ${authUser.fullName.split(" ")[0]}! (Local Mode)`);
          setAuthModalOpen(false);
          return;
        }

        setError(res.error || "Failed to sign in. Please verify your credentials.");
        setLoading(false);
        return;
      } else {
        if (!form.fullName.trim() || !form.email.trim() || !form.password) {
          setError("Please complete all required fields.");
          setLoading(false);
          return;
        }
        if (form.password.length < 6) {
          setError("Password must be at least 6 characters.");
          setLoading(false);
          return;
        }

        const res = await registerUserFn({
          data: {
            email: form.email,
            password: form.password,
            fullName: form.fullName,
            ...(form.phone ? { phone: form.phone } : {}),
            role: form.role,
          },
        });

        if (res.success && res.user && res.token) {
          login(res.user, res.token);
          useStore.getState().recordLocalUser(res.user, form.password);
          setForm({ fullName: "", email: "", password: "", phone: "", role: "customer" });
          toast.success(`Welcome to Gujju ni Dukan, ${res.user.fullName.split(" ")[0]}!`);
          setAuthModalOpen(false);
          return;
        }

        if (res.dbOffline) {
          const cleanEmail = form.email.trim().toLowerCase();
          const exists = useStore
            .getState()
            .localUsers.some((u) => u.email.toLowerCase() === cleanEmail);
          if (exists) {
            setError("An account with this email already exists.");
            setLoading(false);
            return;
          }
          const newId = `usr_loc_${Date.now().toString(36)}`;
          const newUser = {
            id: newId,
            email: cleanEmail,
            fullName: form.fullName.trim(),
            phone: form.phone.trim() || null,
            role: form.role,
            tier: "Standard" as const,
            points: 100,
          };
          useStore.getState().recordLocalUser(newUser, form.password);
          login(newUser, "demo_token_valid");
          setForm({ fullName: "", email: "", password: "", phone: "", role: "customer" });
          toast.success(`Welcome to Gujju ni Dukan, ${newUser.fullName.split(" ")[0]}! (Local Mode)`);
          setAuthModalOpen(false);
          return;
        }

        setError(res.error || "Registration failed. Please try again.");
        setLoading(false);
        return;
      }
    } catch (err: unknown) {
      console.error("[AuthModal] submit error:", err);
      setError("Network or server error. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          className="fixed inset-0 z-[100] grid place-items-center bg-navy/60 p-4 backdrop-blur-md"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setAuthModalOpen(false)}
        >
          <motion.div
            onClick={(e) => e.stopPropagation()}
            initial={{ scale: 0.95, y: 20 }}
            animate={{ scale: 1, y: 0 }}
            exit={{ scale: 0.95, y: 20 }}
            transition={{ type: "spring", damping: 25, stiffness: 300 }}
            className="relative w-full max-w-md overflow-hidden rounded-[2.5rem] border border-border bg-card p-8 shadow-luxe"
          >
            <button
              onClick={() => setAuthModalOpen(false)}
              aria-label="Close"
              className="absolute right-5 top-5 grid h-9 w-9 place-items-center rounded-full bg-muted transition hover:bg-muted/80"
            >
              <X className="h-4 w-4" />
            </button>

            <div className="text-center">
              <img
                src="/logo.png"
                alt="Gujju ni Dukan"
                className="mx-auto h-16 w-auto object-contain"
              />
              <h2 className="mt-3 font-display text-2xl font-bold">
                {mode === "login" ? "Sign In to Gujju ni Dukan" : "Create your Account"}
              </h2>
              <p className="mt-1 text-xs text-muted-foreground">
                {mode === "login"
                  ? "Access your saved bag, orders, and exclusive deals."
                  : "Join verified shoppers and luxury collectors worldwide."}
              </p>
            </div>

            {/* Mode Tabs */}
            <div className="mt-6 flex rounded-full bg-muted p-1">
              <button
                type="button"
                onClick={() => {
                  setMode("login");
                  setError("");
                }}
                className={`flex-1 rounded-full py-2 text-xs font-semibold transition ${
                  mode === "login" ? "bg-navy text-pearl shadow-sm" : "text-muted-foreground"
                }`}
              >
                Sign In
              </button>
              <button
                type="button"
                onClick={() => {
                  setMode("register");
                  setError("");
                }}
                className={`flex-1 rounded-full py-2 text-xs font-semibold transition ${
                  mode === "register" ? "bg-navy text-pearl shadow-sm" : "text-muted-foreground"
                }`}
              >
                Create Account
              </button>
            </div>

            {error && (
              <div className="mt-4 rounded-xl border border-destructive/20 bg-destructive/10 p-3 text-center text-xs font-medium text-destructive">
                {error}
              </div>
            )}

            <form onSubmit={handleSubmit} className="mt-6 space-y-3">
              {mode === "register" && (
                <>
                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Full Name
                    </label>
                    <div className="relative mt-1">
                      <User className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        required
                        type="text"
                        placeholder="Shah Harshil"
                        value={form.fullName}
                        onChange={(e) => setForm({ ...form, fullName: e.target.value })}
                        className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Mobile Number
                    </label>
                    <div className="relative mt-1">
                      <Phone className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                      <input
                        type="tel"
                        placeholder="9876543210"
                        value={form.phone}
                        onChange={(e) => setForm({ ...form, phone: e.target.value })}
                        className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Account Type
                    </label>
                    <div className="mt-1 grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, role: "customer" })}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border p-2 text-xs font-semibold ${
                          form.role === "customer"
                            ? "border-gold bg-gold/10 text-gold-deep"
                            : "border-border text-muted-foreground"
                        }`}
                      >
                        <User className="h-3.5 w-3.5" /> Buyer
                      </button>
                      <button
                        type="button"
                        onClick={() => setForm({ ...form, role: "vendor" })}
                        className={`flex items-center justify-center gap-1.5 rounded-xl border p-2 text-xs font-semibold ${
                          form.role === "vendor"
                            ? "border-gold bg-gold/10 text-gold-deep"
                            : "border-border text-muted-foreground"
                        }`}
                      >
                        <Store className="h-3.5 w-3.5" /> Seller
                      </button>
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Email Address
                </label>
                <div className="relative mt-1">
                  <Mail className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    required
                    type="email"
                    placeholder="name@example.com"
                    value={form.email}
                    onChange={(e) => setForm({ ...form, email: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                  />
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                  Password
                </label>
                <div className="relative mt-1">
                  <Lock className="absolute left-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-muted-foreground" />
                  <input
                    required
                    type="password"
                    placeholder="••••••••"
                    value={form.password}
                    onChange={(e) => setForm({ ...form, password: e.target.value })}
                    className="w-full rounded-xl border border-border bg-background py-2.5 pl-10 pr-4 text-sm outline-none transition focus:border-gold focus:ring-2 focus:ring-gold/20"
                  />
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="shimmer mt-6 w-full rounded-full bg-gold-gradient py-3.5 text-sm font-bold text-navy shadow-gold transition hover:opacity-95 disabled:opacity-50"
              >
                {loading ? "Processing..." : mode === "login" ? "Sign In" : "Register Account"}
              </button>
            </form>

            {isLocalDev && (
              <div className="mt-6 rounded-2xl bg-muted/60 p-3 text-center text-[11px] text-muted-foreground">
                <p className="mb-2 font-semibold text-foreground">
                  Quick Login (Local Testing Only)
                </p>
                <div className="flex flex-wrap justify-center gap-2">
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void quickLocalLogin("customer")}
                    className="rounded-full border border-border bg-background px-3 py-1 text-[11px] font-semibold text-foreground transition hover:border-gold hover:bg-gold/10 disabled:opacity-50"
                  >
                    Customer
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void quickLocalLogin("vendor")}
                    className="rounded-full border border-border bg-background px-3 py-1 text-[11px] font-semibold text-foreground transition hover:border-gold hover:bg-gold/10 disabled:opacity-50"
                  >
                    Vendor
                  </button>
                  <button
                    type="button"
                    disabled={loading}
                    onClick={() => void quickLocalLogin("admin")}
                    className="rounded-full bg-navy px-3 py-1 text-[11px] font-semibold text-pearl transition hover:bg-navy/90 disabled:opacity-50"
                  >
                    Admin
                  </button>
                </div>
              </div>
            )}
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}
