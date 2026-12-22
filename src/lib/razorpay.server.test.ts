import crypto from "node:crypto";
import { afterEach, describe, expect, it } from "vitest";
import { createRazorpayOrderOnServer, verifyRazorpayPaymentOnServer } from "./razorpay.server";

describe("razorpay.server test-mode & HMAC signature verification", () => {
  const prevKey = process.env["RAZORPAY_KEY_ID"];
  const prevSecret = process.env["RAZORPAY_KEY_SECRET"];

  afterEach(() => {
    if (prevKey === undefined) delete process.env["RAZORPAY_KEY_ID"];
    else process.env["RAZORPAY_KEY_ID"] = prevKey;
    if (prevSecret === undefined) delete process.env["RAZORPAY_KEY_SECRET"];
    else process.env["RAZORPAY_KEY_SECRET"] = prevSecret;
  });

  it("creates a simulator order in paise when keys are blank", async () => {
    delete process.env["RAZORPAY_KEY_ID"];
    delete process.env["RAZORPAY_KEY_SECRET"];
    const order = await createRazorpayOrderOnServer({
      amountInRupees: 1999,
      receiptId: "NX-10001",
    });
    expect(order.mode).toBe("simulator");
    expect(order.amountPaise).toBe(199900);
    expect(order.isTestKey).toBe(true);
    expect(order.razorpayOrderId.startsWith("order_test_")).toBe(true);
  });

  it("verifies simulator payment tokens and rejects invalid tokens", () => {
    expect(
      verifyRazorpayPaymentOnServer({
        mode: "simulator",
        razorpayOrderId: "order_test_abc123",
        razorpayPaymentId: "pay_test_xyz789",
        razorpaySignature: "sig_test_123",
      }).verified,
    ).toBe(true);

    expect(
      verifyRazorpayPaymentOnServer({
        mode: "simulator",
        razorpayOrderId: "order_bad",
        razorpayPaymentId: "pay_bad",
        razorpaySignature: "sig",
      }).verified,
    ).toBe(false);
  });

  it("verifies valid HMAC-SHA256 signatures when secret is present", () => {
    process.env["RAZORPAY_KEY_SECRET"] = "rzp_secret_unit_test";
    const orderId = "order_live123";
    const paymentId = "pay_live456";
    const validSig = crypto
      .createHmac("sha256", "rzp_secret_unit_test")
      .update(`${orderId}|${paymentId}`)
      .digest("hex");

    expect(
      verifyRazorpayPaymentOnServer({
        mode: "live_api",
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: validSig,
      }).verified,
    ).toBe(true);

    expect(
      verifyRazorpayPaymentOnServer({
        mode: "live_api",
        razorpayOrderId: orderId,
        razorpayPaymentId: paymentId,
        razorpaySignature: "tampered_signature",
      }).verified,
    ).toBe(false);
  });
});
