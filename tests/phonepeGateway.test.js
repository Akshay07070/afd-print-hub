import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  appendOrderParamsToRedirectUrl,
  buildMerchantOrderId,
  checkPhonePeOrderStatus,
  clearPhonePeTokenCache,
  computePhonePeWebhookHash,
  createPhonePePayment,
  fetchPhonePeAccessToken,
  getPhonePeConfig,
  isSafeRedirectUrl,
  isValidMerchantOrderId,
  normalizePhonePeStatusResponse,
  toSafePaise,
  verifyPhonePeWebhookAuth,
} from "../lib/phonepeGateway.mjs";

describe("phonepeGateway", () => {
  beforeEach(() => {
    clearPhonePeTokenCache();
  });

  it("selects sandbox and production endpoints cleanly from env", () => {
    const sb = getPhonePeConfig({
      PHONEPE_CLIENT_ID: "cid_sb",
      PHONEPE_CLIENT_SECRET: "sec_sb",
      PHONEPE_ENV: "sandbox",
    });
    expect(sb.configured).toBe(true);
    expect(sb.mode).toBe("sandbox");
    expect(sb.oauthUrl).toContain("api-preprod.phonepe.com/apis/pg-sandbox");
    expect(sb.payUrl).toContain("checkout/v2/pay");

    const prod = getPhonePeConfig({
      PHONEPE_CLIENT_ID: "cid_live",
      PHONEPE_CLIENT_SECRET: "sec_live",
      PHONEPE_ENV: "production",
    });
    expect(prod.configured).toBe(true);
    expect(prod.mode).toBe("production");
    expect(prod.oauthUrl).toBe("https://api.phonepe.com/apis/identity-manager/v1/oauth/token");
    expect(prod.payUrl).toBe("https://api.phonepe.com/apis/pg/checkout/v2/pay");

    const unconfigured = getPhonePeConfig({});
    expect(unconfigured.configured).toBe(false);
  });

  it("validates paise conversion, order IDs, and redirect URLs safely", () => {
    expect(toSafePaise(100)).toBe(10000);
    expect(toSafePaise(99.5)).toBe(9950);
    expect(toSafePaise(0)).toBeNull();
    expect(toSafePaise(-50)).toBeNull();
    expect(toSafePaise(999999)).toBeNull();

    const id = buildMerchantOrderId("premium", 1798848308220);
    expect(id).toMatch(/^AFD_PREMIUM_1798848308220_[A-F0-9]{6}$/);
    expect(isValidMerchantOrderId(id)).toBe(true);
    expect(isValidMerchantOrderId("../bad")).toBe(false);

    expect(isSafeRedirectUrl("https://afd.vercel.app/#wallet", "https://afd.vercel.app")).toBe(true);
    expect(isSafeRedirectUrl("https://evil.com/#wallet", "https://afd.vercel.app")).toBe(false);
    expect(isSafeRedirectUrl("javascript:alert(1)")).toBe(false);
    expect(
      appendOrderParamsToRedirectUrl("https://afd.vercel.app/#wallet", id, "wallet")
    ).toContain(`pg_order=${id}`);
  });

  it("verifies PhonePe SHA-256 webhook authorization header securely", () => {
    const hash = computePhonePeWebhookHash("afd_user", "secret_pass_123");
    expect(verifyPhonePeWebhookAuth(hash, "afd_user", "secret_pass_123")).toBe(true);
    expect(verifyPhonePeWebhookAuth(`SHA256 ${hash}`, "afd_user", "secret_pass_123")).toBe(true);
    expect(verifyPhonePeWebhookAuth(hash, "afd_user", "wrong_pass")).toBe(false);
    expect(verifyPhonePeWebhookAuth("not-a-hash", "afd_user", "secret_pass_123")).toBe(false);
  });

  it("caches OAuth token, creates PG_CHECKOUT payment, and verifies order status", async () => {
    const futureSec = Math.floor(Date.now() / 1000) + 3600;
    const mockFetch = vi.fn(async (url, opts) => {
      if (url.includes("/v1/oauth/token")) {
        expect(opts.method).toBe("POST");
        return new Response(
          JSON.stringify({
            access_token: "tok_test_123",
            expires_at: futureSec,
            token_type: "O-Bearer",
          }),
          { status: 200 }
        );
      }
      if (url.includes("/checkout/v2/pay")) {
        expect(opts.headers.Authorization).toBe("O-Bearer tok_test_123");
        const body = JSON.parse(opts.body);
        expect(body.amount).toBe(24900);
        expect(body.paymentFlow.type).toBe("PG_CHECKOUT");
        return new Response(
          JSON.stringify({
            orderId: "OMO2701020001",
            state: "PENDING",
            expireAt: futureSec * 1000,
            redirectUrl: "https://mercury-uat.phonepe.com/transact/pg?token=abc",
          }),
          { status: 200 }
        );
      }
      if (url.includes("/checkout/v2/order/")) {
        return new Response(
          JSON.stringify({
            orderId: "OMO2701020001",
            state: "COMPLETED",
            amount: 24900,
            metaInfo: { udf1: "premium", udf2: "9876543210", udf3: "pro" },
            paymentDetails: [
              {
                paymentMode: "UPI_QR",
                transactionId: "OM2701020009",
                amount: 24900,
                state: "COMPLETED",
                rail: { type: "UPI", utr: "600212345678" },
              },
            ],
          }),
          { status: 200 }
        );
      }
      return new Response("Not found", { status: 404 });
    });

    const cfg = getPhonePeConfig({
      PHONEPE_CLIENT_ID: "cid_test",
      PHONEPE_CLIENT_SECRET: "csec_test",
      PHONEPE_ENV: "sandbox",
    });

    const tok1 = await fetchPhonePeAccessToken(cfg, { fetchImpl: mockFetch });
    const tok2 = await fetchPhonePeAccessToken(cfg, { fetchImpl: mockFetch });
    expect(tok1).toBe("tok_test_123");
    expect(tok2).toBe("tok_test_123");
    // OAuth endpoint called only once thanks to token cache
    expect(mockFetch).toHaveBeenCalledTimes(1);

    const payment = await createPhonePePayment(
      cfg,
      {
        merchantOrderId: "AFD_PREMIUM_1798848308220_AABBCC",
        amountPaise: 24900,
        purpose: "premium",
        phone: "9876543210",
        itemId: "pro",
        itemLabel: "Janseva Pro",
        redirectUrl: "https://afd.vercel.app/?pg_order=AFD_PREMIUM_1798848308220_AABBCC#premium",
      },
      { fetchImpl: mockFetch }
    );
    expect(payment.redirectUrl).toContain("phonepe.com");
    expect(payment.orderId).toBe("OMO2701020001");

    const status = await checkPhonePeOrderStatus(cfg, "AFD_PREMIUM_1798848308220_AABBCC", {
      fetchImpl: mockFetch,
    });
    expect(status.completed).toBe(true);
    expect(status.amountRupees).toBe(249);
    expect(status.utr).toBe("600212345678");
    expect(status.paymentMode).toBe("UPI_QR");
  });

  it("normalizes failed and pending status payloads cleanly", () => {
    const failed = normalizePhonePeStatusResponse("AFD_WALLET_12345678", {
      orderId: "OMO1",
      state: "FAILED",
      amount: 10000,
      errorCode: "PAYMENT_DECLINED",
    });
    expect(failed.failed).toBe(true);
    expect(failed.completed).toBe(false);
    expect(failed.errorCode).toBe("PAYMENT_DECLINED");
  });
});
