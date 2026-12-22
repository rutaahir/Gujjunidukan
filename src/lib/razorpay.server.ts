import crypto from "node:crypto";
import dotenv from "dotenv";

dotenv.config();

export type RazorpayOrderResult = {
  mode: "live_api" | "simulator";
  keyId: string;
  razorpayOrderId: string;
  amountPaise: number;
  currency: "INR";
  isTestKey: boolean;
};

/**
 * Creates a Razorpay order using REST Basic Auth when RAZORPAY_KEY_ID + RAZORPAY_KEY_SECRET
 * are configured in .env, or returns a structured Test-Mode simulator order otherwise.
 */
export async function createRazorpayOrderOnServer(input: {
  amountInRupees: number;
  receiptId: string;
  customerName?: string | undefined;
  customerEmail?: string | undefined;
}): Promise<RazorpayOrderResult> {
  const keyId = process.env["RAZORPAY_KEY_ID"]?.trim() || "";
  const keySecret = process.env["RAZORPAY_KEY_SECRET"]?.trim() || "";
  const amountPaise = Math.max(100, Math.round(input.amountInRupees * 100));

  if (!keyId || !keySecret) {
    return {
      mode: "simulator",
      keyId: "rzp_test_gujju_demo",
      razorpayOrderId: `order_test_${crypto.randomBytes(6).toString("hex")}`,
      amountPaise,
      currency: "INR",
      isTestKey: true,
    };
  }

  const auth = Buffer.from(`${keyId}:${keySecret}`).toString("base64");
  const resp = await fetch("https://api.razorpay.com/v1/orders", {
    method: "POST",
    headers: {
      Authorization: `Basic ${auth}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt: input.receiptId,
      notes: {
        store: "Gujju ni Dukan",
        ...(input.customerName ? { customer: input.customerName } : {}),
        ...(input.customerEmail ? { email: input.customerEmail } : {}),
      },
    }),
  });

  if (!resp.ok) {
    const errText = await resp.text().catch(() => resp.statusText);
    throw new Error(`Razorpay order API failed (${resp.status}): ${errText}`);
  }

  const order = (await resp.json()) as { id: string; amount: number; currency: "INR" };
  return {
    mode: "live_api",
    keyId,
    razorpayOrderId: order.id,
    amountPaise: order.amount || amountPaise,
    currency: order.currency || "INR",
    isTestKey: keyId.startsWith("rzp_test_"),
  };
}

/**
 * Verifies a Razorpay payment signature (HMAC-SHA256) when keys are configured,
 * or validates the simulated pay_test_ token in Test Simulator mode.
 */
export function verifyRazorpayPaymentOnServer(input: {
  mode: "live_api" | "simulator";
  razorpayOrderId: string;
  razorpayPaymentId: string;
  razorpaySignature: string;
}): { verified: boolean; reason?: string } {
  if (input.mode === "simulator") {
    const ok =
      input.razorpayOrderId.startsWith("order_test_") &&
      input.razorpayPaymentId.startsWith("pay_test_");
    return ok ? { verified: true } : { verified: false, reason: "Invalid test payment token" };
  }

  const keySecret = process.env["RAZORPAY_KEY_SECRET"]?.trim() || "";
  if (!keySecret) {
    return { verified: false, reason: "RAZORPAY_KEY_SECRET missing on server" };
  }

  const expected = crypto
    .createHmac("sha256", keySecret)
    .update(`${input.razorpayOrderId}|${input.razorpayPaymentId}`)
    .digest("hex");

  const expectedBuf = Buffer.from(expected, "utf8");
  const actualBuf = Buffer.from(input.razorpaySignature, "utf8");
  const valid =
    expectedBuf.length === actualBuf.length && crypto.timingSafeEqual(expectedBuf, actualBuf);

  return valid ? { verified: true } : { verified: false, reason: "Signature mismatch" };
}
