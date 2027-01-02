import crypto from "node:crypto";

const RAZORPAY_API_BASE = "https://api.razorpay.com/v1";
const ALLOWED_PURPOSES = new Set(["wallet", "premium", "qrprint", "tool"]);

export function getRazorpayConfig(env = process.env) {
  const keyId = String(env.RAZORPAY_KEY_ID || "").trim();
  const keySecret = String(env.RAZORPAY_KEY_SECRET || "").trim();
  const mode = keyId.startsWith("rzp_live_") ? "production" : "sandbox";
  return {
    keyId,
    keySecret,
    mode,
    configured: Boolean(keyId && keySecret),
  };
}

export function normalizeRazorpayPurpose(raw) {
  const clean = String(raw || "").trim().toLowerCase();
  return ALLOWED_PURPOSES.has(clean) ? clean : "wallet";
}

export function toRazorpayPaise(amountInRupees, { minRupees = 1, maxRupees = 100000 } = {}) {
  const num = Number(amountInRupees);
  if (!Number.isFinite(num) || num < minRupees || num > maxRupees) return null;
  const paise = Math.round(num * 100);
  return paise >= 100 ? paise : null;
}

export function buildRazorpayReceipt(purpose = "wallet", nowMs = Date.now()) {
  const tag = normalizeRazorpayPurpose(purpose).toUpperCase().slice(0, 6);
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  // Razorpay receipt max length is 40 chars
  return `AFD_${tag}_${nowMs}_${rand}`.slice(0, 40);
}

export function computeRazorpaySignature(orderId, paymentId, keySecret) {
  return crypto
    .createHmac("sha256", String(keySecret || ""))
    .update(`${String(orderId || "")}|${String(paymentId || "")}`, "utf8")
    .digest("hex");
}

export function verifyRazorpaySignature({
  orderId,
  paymentId,
  signature,
  keySecret,
}) {
  const cleanOrder = String(orderId || "").trim();
  const cleanPay = String(paymentId || "").trim();
  const cleanSig = String(signature || "").trim().toLowerCase();
  const cleanSecret = String(keySecret || "").trim();

  if (!cleanOrder || !cleanPay || !cleanSecret) return false;
  if (!/^[0-9a-f]{64}$/.test(cleanSig)) return false;

  const expected = computeRazorpaySignature(cleanOrder, cleanPay, cleanSecret);
  try {
    return crypto.timingSafeEqual(
      Buffer.from(cleanSig, "hex"),
      Buffer.from(expected, "hex")
    );
  } catch {
    return false;
  }
}

function basicAuthHeader(keyId, keySecret) {
  return `Basic ${Buffer.from(`${keyId}:${keySecret}`, "utf8").toString("base64")}`;
}

export async function createRazorpayOrder(
  config,
  { amountPaise, purpose = "wallet", phone = "", itemId = "", itemLabel = "" },
  { fetchImpl = fetch } = {}
) {
  if (!config?.configured) {
    throw new Error("Razorpay keys are not configured on the server.");
  }
  const cleanPurpose = normalizeRazorpayPurpose(purpose);
  const receipt = buildRazorpayReceipt(cleanPurpose);
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);

  const resp = await fetchImpl(`${RAZORPAY_API_BASE}/orders`, {
    method: "POST",
    headers: {
      Authorization: basicAuthHeader(config.keyId, config.keySecret),
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: amountPaise,
      currency: "INR",
      receipt,
      notes: {
        purpose: cleanPurpose,
        phone: cleanPhone,
        itemId: String(itemId || "").slice(0, 80),
        itemLabel: String(itemLabel || "").slice(0, 120),
      },
    }),
  });

  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!resp.ok || !data?.id) {
    throw new Error(
      data?.error?.description ||
        data?.error?.reason ||
        `Razorpay order creation failed (HTTP ${resp.status})`
    );
  }

  return {
    keyId: config.keyId,
    orderId: data.id,
    receipt: data.receipt || receipt,
    amountPaise: Number(data.amount) || amountPaise,
    amountRupees: Math.round((Number(data.amount) || amountPaise) / 100),
    currency: data.currency || "INR",
    purpose: cleanPurpose,
    mode: config.mode,
  };
}

export async function fetchRazorpayPaymentDetails(
  config,
  paymentId,
  { fetchImpl = fetch } = {}
) {
  const cleanId = String(paymentId || "").trim();
  if (!/^pay_[A-Za-z0-9]{6,40}$/.test(cleanId)) {
    throw new Error("Invalid Razorpay paymentId");
  }
  const resp = await fetchImpl(
    `${RAZORPAY_API_BASE}/payments/${encodeURIComponent(cleanId)}`,
    {
      method: "GET",
      headers: {
        Authorization: basicAuthHeader(config.keyId, config.keySecret),
        Accept: "application/json",
      },
    }
  );
  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!resp.ok || !data?.id) {
    throw new Error(
      data?.error?.description || `Razorpay payment lookup failed (HTTP ${resp.status})`
    );
  }
  const amountPaise = Number(data.amount) || 0;
  return {
    paymentId: data.id,
    orderId: String(data.order_id || ""),
    status: String(data.status || "").toLowerCase(),
    captured: data.status === "captured" || data.status === "authorized",
    amountPaise,
    amountRupees: Math.round(amountPaise / 100),
    method: String(data.method || ""),
    notes: data.notes && typeof data.notes === "object" ? data.notes : {},
  };
}
