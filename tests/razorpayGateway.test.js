import { describe, expect, it, vi } from "vitest";
import {
  buildRazorpayReceipt,
  computeRazorpaySignature,
  createRazorpayOrder,
  fetchRazorpayPaymentDetails,
  getRazorpayConfig,
  toRazorpayPaise,
  verifyRazorpaySignature,
} from "../lib/razorpayGateway.mjs";

describe("razorpayGateway", () => {
  it("detects test vs live Razorpay configuration safely", () => {
    const testCfg = getRazorpayConfig({
      RAZORPAY_KEY_ID: "rzp_test_abc123",
      RAZORPAY_KEY_SECRET: "secret_123",
    });
    expect(testCfg.configured).toBe(true);
    expect(testCfg.mode).toBe("sandbox");

    const liveCfg = getRazorpayConfig({
      RAZORPAY_KEY_ID: "rzp_live_xyz999",
      RAZORPAY_KEY_SECRET: "secret_live",
    });
    expect(liveCfg.configured).toBe(true);
    expect(liveCfg.mode).toBe("production");

    expect(getRazorpayConfig({}).configured).toBe(false);
  });

  it("validates paise conversion, receipt length, and HMAC-SHA256 signature", () => {
    expect(toRazorpayPaise(249)).toBe(24900);
    expect(toRazorpayPaise(2)).toBe(200);
    expect(toRazorpayPaise(0)).toBeNull();
    expect(toRazorpayPaise(150000)).toBeNull();

    const receipt = buildRazorpayReceipt("qrprint", 1798848308220);
    expect(receipt.length).toBeLessThanOrEqual(40);
    expect(receipt.startsWith("AFD_QRPRIN_")).toBe(true);

    const sig = computeRazorpaySignature("order_123", "pay_456", "my_secret");
    expect(
      verifyRazorpaySignature({
        orderId: "order_123",
        paymentId: "pay_456",
        signature: sig,
        keySecret: "my_secret",
      })
    ).toBe(true);
    expect(
      verifyRazorpaySignature({
        orderId: "order_123",
        paymentId: "pay_456",
        signature: sig,
        keySecret: "wrong_secret",
      })
    ).toBe(false);
  });

  it("creates orders and verifies captured payment details via Razorpay REST API", async () => {
    const mockFetch = vi.fn(async (url, opts) => {
      if (url.endsWith("/v1/orders")) {
        expect(opts.method).toBe("POST");
        expect(opts.headers.Authorization).toMatch(/^Basic /);
        const body = JSON.parse(opts.body);
        expect(body.amount).toBe(10000);
        return new Response(
          JSON.stringify({
            id: "order_RzpTest01",
            amount: 10000,
            currency: "INR",
            receipt: body.receipt,
          }),
          { status: 200 }
        );
      }
      if (url.includes("/v1/payments/pay_RzpPay01")) {
        return new Response(
          JSON.stringify({
            id: "pay_RzpPay01",
            order_id: "order_RzpTest01",
            status: "captured",
            amount: 10000,
            method: "upi",
            notes: { purpose: "wallet" },
          }),
          { status: 200 }
        );
      }
      return new Response("Not Found", { status: 404 });
    });

    const cfg = getRazorpayConfig({
      RAZORPAY_KEY_ID: "rzp_test_123",
      RAZORPAY_KEY_SECRET: "sec_123",
    });

    const order = await createRazorpayOrder(
      cfg,
      { amountPaise: 10000, purpose: "wallet", phone: "8007682488" },
      { fetchImpl: mockFetch }
    );
    expect(order.orderId).toBe("order_RzpTest01");
    expect(order.amountRupees).toBe(100);

    const details = await fetchRazorpayPaymentDetails(cfg, "pay_RzpPay01", {
      fetchImpl: mockFetch,
    });
    expect(details.captured).toBe(true);
    expect(details.amountRupees).toBe(100);
    expect(details.method).toBe("upi");
  });
});
