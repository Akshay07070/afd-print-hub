import {
  appendOrderParamsToRedirectUrl,
  buildMerchantOrderId,
  checkPhonePeOrderStatus,
  createPhonePePayment,
  getPhonePeConfig,
  isSafeRedirectUrl,
  isValidMerchantOrderId,
  normalizePurpose,
  toSafePaise,
  verifyPhonePeWebhookAuth,
} from "../lib/phonepeGateway.mjs";

const FALLBACK_DB_URL =
  "https://afdprinthub-default-rtdb.asia-southeast1.firebasedatabase.app";

const envDb = String(process.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "");
const DB_URL = envDb && envDb.includes("afdprinthub") ? envDb : FALLBACK_DB_URL;
const ALLOWED_ORIGIN = String(process.env.ALLOWED_ORIGIN || "").trim();
const FIREBASE_DB_AUTH = String(process.env.FIREBASE_DB_AUTH || "").trim();

function applyCorsHeaders(req, res) {
  const originHeader = req.headers?.origin || "";
  if (ALLOWED_ORIGIN) {
    if (originHeader === ALLOWED_ORIGIN) {
      res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    }
    res.setHeader("Vary", "Origin");
  } else {
    res.setHeader("Access-Control-Allow-Origin", originHeader || "*");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
  res.setHeader("Cache-Control", "no-store");
}

function getRequestOrigin(req) {
  const proto = String(req.headers?.["x-forwarded-proto"] || "https")
    .split(",")[0]
    .trim();
  const host = String(req.headers?.["x-forwarded-host"] || req.headers?.host || "")
    .split(",")[0]
    .trim();
  return host ? `${proto}://${host}` : "";
}

async function parseJsonBody(req) {
  if (req.body && typeof req.body === "object") return req.body;
  if (typeof req.body === "string") {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  const chunks = [];
  for await (const chunk of req) {
    chunks.push(typeof chunk === "string" ? Buffer.from(chunk) : chunk);
  }
  const raw = Buffer.concat(chunks).toString("utf8").trim();
  if (!raw) return {};
  try {
    return JSON.parse(raw);
  } catch {
    return {};
  }
}

async function recordPaymentAudit(merchantOrderId, record) {
  if (!FIREBASE_DB_AUTH || !isValidMerchantOrderId(merchantOrderId)) return;
  try {
    const url = `${DB_URL}/payment_orders/${encodeURIComponent(
      merchantOrderId
    )}.json?auth=${encodeURIComponent(FIREBASE_DB_AUTH)}`;
    await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({
        ...record,
        updatedAt: Date.now(),
      }),
    });
  } catch {
    // Audit persistence is best-effort and must never break payment verification
  }
}

export default async function handler(req, res) {
  applyCorsHeaders(req, res);
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const config = getPhonePeConfig(process.env);
  const action = String(req.query?.action || "config").trim().toLowerCase();

  // 1) Public capability check — never leaks secrets
  if (req.method === "GET" && action === "config") {
    return res.status(200).json({
      ok: true,
      provider: "PhonePe PG v2",
      configured: config.configured,
      mode: config.mode,
    });
  }

  // 2) Initiate PhonePe Standard Checkout v2 Redirect Payment
  if (req.method === "POST" && action === "initiate") {
    if (!config.configured) {
      return res.status(503).json({
        ok: false,
        configured: false,
        error:
          "PhonePe Payment Gateway keys server par set nahi hain. Kripya Vercel Environment Variables me PHONEPE_CLIENT_ID aur PHONEPE_CLIENT_SECRET add karein, ya Manual UPI QR use karein.",
      });
    }

    const body = await parseJsonBody(req);
    const purpose = normalizePurpose(body.purpose);
    const minRupees = purpose === "qrprint" ? 1 : 10;
    const amountPaise = toSafePaise(body.amount, { minRupees, maxRupees: 100000 });
    if (!amountPaise) {
      return res.status(400).json({
        ok: false,
        error: `Amount ₹${minRupees} se ₹1,00,000 ke beech hona chahiye.`,
      });
    }

    const reqOrigin = ALLOWED_ORIGIN || getRequestOrigin(req);
    const rawRedirect = String(body.redirectUrl || "").trim();
    if (!isSafeRedirectUrl(rawRedirect, reqOrigin)) {
      return res.status(400).json({
        ok: false,
        error: "Invalid redirectUrl.",
      });
    }

    const merchantOrderId = buildMerchantOrderId(purpose);
    const finalRedirectUrl = appendOrderParamsToRedirectUrl(
      rawRedirect,
      merchantOrderId,
      purpose
    );

    try {
      const result = await createPhonePePayment(config, {
        merchantOrderId,
        amountPaise,
        purpose,
        phone: body.phone || "",
        itemId: body.itemId || "",
        itemLabel: body.itemLabel || "",
        redirectUrl: finalRedirectUrl,
        message: body.message || `AFD Print Hub - ${body.itemLabel || purpose}`,
      });

      await recordPaymentAudit(merchantOrderId, {
        merchantOrderId,
        orderId: result.orderId,
        purpose,
        phone: String(body.phone || "").replace(/\D/g, "").slice(-10),
        itemId: String(body.itemId || ""),
        itemLabel: String(body.itemLabel || ""),
        amountRupees: result.amountRupees,
        amountPaise: result.amountPaise,
        state: result.state,
        mode: config.mode,
        createdAt: Date.now(),
      });

      return res.status(200).json({
        ok: true,
        ...result,
      });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        error: err?.message || "PhonePe payment create karne me problem aayi.",
      });
    }
  }

  // 3) Server-side Order Status Verification
  if (req.method === "GET" && action === "status") {
    if (!config.configured) {
      return res.status(503).json({
        ok: false,
        configured: false,
        error: "PhonePe Payment Gateway keys configured nahi hain.",
      });
    }

    const merchantOrderId = String(req.query?.merchantOrderId || "").trim();
    if (!isValidMerchantOrderId(merchantOrderId)) {
      return res.status(400).json({
        ok: false,
        error: "Invalid merchantOrderId.",
      });
    }

    try {
      const verified = await checkPhonePeOrderStatus(config, merchantOrderId);
      await recordPaymentAudit(merchantOrderId, {
        merchantOrderId,
        orderId: verified.orderId,
        state: verified.state,
        completed: verified.completed,
        amountRupees: verified.amountRupees,
        paymentMode: verified.paymentMode,
        transactionId: verified.transactionId,
        utr: verified.utr,
        mode: config.mode,
      });

      return res.status(200).json({
        ok: true,
        ...verified,
      });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        error: err?.message || "PhonePe status verify karne me problem aayi.",
      });
    }
  }

  // 4) PhonePe S2S Webhook Callback (SHA-256 Authorization verified)
  if (req.method === "POST" && action === "webhook") {
    if (!config.webhookUsername || !config.webhookPassword) {
      return res.status(503).json({
        ok: false,
        error: "PhonePe webhook credentials not configured.",
      });
    }

    const authHeader = req.headers?.authorization || "";
    const isValid = verifyPhonePeWebhookAuth(
      authHeader,
      config.webhookUsername,
      config.webhookPassword
    );
    if (!isValid) {
      return res.status(401).json({ ok: false, error: "Invalid webhook authorization" });
    }

    const body = await parseJsonBody(req);
    const event = String(body?.event || "");
    const payload = body?.payload || {};
    const merchantOrderId = String(payload?.merchantOrderId || "").trim();

    if (isValidMerchantOrderId(merchantOrderId)) {
      // Confirm with PhonePe Order Status API when possible (defense-in-depth)
      let verified = null;
      if (config.configured) {
        try {
          verified = await checkPhonePeOrderStatus(config, merchantOrderId);
        } catch {
          verified = null;
        }
      }
      await recordPaymentAudit(merchantOrderId, {
        merchantOrderId,
        webhookEvent: event,
        orderId: verified?.orderId || String(payload?.orderId || ""),
        state: verified?.state || String(payload?.state || "PENDING").toUpperCase(),
        completed:
          verified?.completed ??
          String(payload?.state || "").toUpperCase() === "COMPLETED",
        amountRupees:
          verified?.amountRupees ?? Math.round((Number(payload?.amount) || 0) / 100),
        utr: verified?.utr || "",
        paymentMode: verified?.paymentMode || "",
        mode: config.mode,
      });
    }

    return res.status(200).json({ ok: true, received: true });
  }

  return res.status(405).json({ ok: false, error: "Method or action not allowed" });
}
