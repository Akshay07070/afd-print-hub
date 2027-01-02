import {
  createRazorpayOrder,
  fetchRazorpayPaymentDetails,
  getRazorpayConfig,
  normalizeRazorpayPurpose,
  toRazorpayPaise,
  verifyRazorpaySignature,
} from "../lib/razorpayGateway.mjs";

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
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");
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

async function recordPaymentAudit(orderId, record) {
  if (!FIREBASE_DB_AUTH || !/^[A-Za-z0-9_-]{6,64}$/.test(String(orderId || ""))) {
    return;
  }
  try {
    const url = `${DB_URL}/payment_orders/${encodeURIComponent(
      orderId
    )}.json?auth=${encodeURIComponent(FIREBASE_DB_AUTH)}`;
    await fetch(url, {
      method: "PATCH",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify({ ...record, updatedAt: Date.now() }),
    });
  } catch {
    // Audit logging is best-effort
  }
}

export default async function handler(req, res) {
  applyCorsHeaders(req, res);
  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const config = getRazorpayConfig(process.env);
  const action = String(req.query?.action || "config").trim().toLowerCase();

  if (req.method === "GET" && action === "config") {
    return res.status(200).json({
      ok: true,
      provider: "Razorpay",
      configured: config.configured,
      mode: config.mode,
      keyId: config.configured ? config.keyId : "",
    });
  }

  if (req.method === "POST" && action === "create-order") {
    if (!config.configured) {
      return res.status(503).json({
        ok: false,
        configured: false,
        error: "Razorpay keys server par configured nahi hain.",
      });
    }

    const body = await parseJsonBody(req);
    const purpose = normalizeRazorpayPurpose(body.purpose);
    const minRupees = purpose === "qrprint" || purpose === "tool" ? 1 : 10;
    const amountPaise = toRazorpayPaise(body.amount, { minRupees, maxRupees: 100000 });
    if (!amountPaise) {
      return res.status(400).json({
        ok: false,
        error: `Amount ₹${minRupees} se ₹1,00,000 ke beech hona chahiye.`,
      });
    }

    try {
      const order = await createRazorpayOrder(config, {
        amountPaise,
        purpose,
        phone: body.phone || "",
        itemId: body.itemId || "",
        itemLabel: body.itemLabel || "",
      });
      await recordPaymentAudit(order.orderId, {
        provider: "Razorpay",
        orderId: order.orderId,
        receipt: order.receipt,
        purpose,
        amountRupees: order.amountRupees,
        state: "CREATED",
        mode: config.mode,
        createdAt: Date.now(),
      });
      return res.status(200).json({ ok: true, ...order });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        error: err?.message || "Razorpay order create nahi ho paya.",
      });
    }
  }

  if (req.method === "POST" && action === "verify") {
    if (!config.configured) {
      return res.status(503).json({
        ok: false,
        error: "Razorpay keys server par configured nahi hain.",
      });
    }

    const body = await parseJsonBody(req);
    const orderId = String(body.razorpay_order_id || "").trim();
    const paymentId = String(body.razorpay_payment_id || "").trim();
    const signature = String(body.razorpay_signature || "").trim();

    const sigValid = verifyRazorpaySignature({
      orderId,
      paymentId,
      signature,
      keySecret: config.keySecret,
    });
    if (!sigValid) {
      return res.status(400).json({
        ok: false,
        verified: false,
        error: "Payment signature verify nahi hui.",
      });
    }

    try {
      const details = await fetchRazorpayPaymentDetails(config, paymentId);
      if (details.orderId && details.orderId !== orderId) {
        return res.status(400).json({
          ok: false,
          verified: false,
          error: "Order ID mismatch.",
        });
      }
      if (!details.captured) {
        return res.status(400).json({
          ok: false,
          verified: false,
          error: `Payment status abhi ${details.status} hai.`,
        });
      }

      await recordPaymentAudit(orderId, {
        provider: "Razorpay",
        orderId,
        paymentId,
        state: "COMPLETED",
        completed: true,
        amountRupees: details.amountRupees,
        paymentMode: details.method,
        mode: config.mode,
      });

      return res.status(200).json({
        ok: true,
        verified: true,
        completed: true,
        orderId,
        paymentId,
        amountRupees: details.amountRupees,
        amountPaise: details.amountPaise,
        paymentMode: details.method,
        notes: details.notes,
        mode: config.mode,
      });
    } catch (err) {
      return res.status(502).json({
        ok: false,
        verified: false,
        error: err?.message || "Payment verify karne me problem aayi.",
      });
    }
  }

  return res.status(405).json({ ok: false, error: "Method or action not allowed" });
}
