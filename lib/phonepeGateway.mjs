import crypto from "node:crypto";

const SANDBOX_ENDPOINTS = {
  oauthUrl: "https://api-preprod.phonepe.com/apis/pg-sandbox/v1/oauth/token",
  payUrl: "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/pay",
  statusBaseUrl:
    "https://api-preprod.phonepe.com/apis/pg-sandbox/checkout/v2/order",
};

const PRODUCTION_ENDPOINTS = {
  oauthUrl: "https://api.phonepe.com/apis/identity-manager/v1/oauth/token",
  payUrl: "https://api.phonepe.com/apis/pg/checkout/v2/pay",
  statusBaseUrl: "https://api.phonepe.com/apis/pg/checkout/v2/order",
};

const ALLOWED_PURPOSES = new Set(["wallet", "premium", "qrprint"]);

// In-memory OAuth token cache per (mode + clientId) across warm serverless invocations
const tokenCache = new Map();

export function clearPhonePeTokenCache() {
  tokenCache.clear();
}

export function getPhonePeConfig(env = process.env) {
  const clientId = String(env.PHONEPE_CLIENT_ID || "").trim();
  const clientSecret = String(env.PHONEPE_CLIENT_SECRET || "").trim();
  const clientVersion = String(env.PHONEPE_CLIENT_VERSION || "1").trim() || "1";
  const rawEnv = String(env.PHONEPE_ENV || "sandbox").trim().toLowerCase();
  const mode = rawEnv === "production" || rawEnv === "prod" ? "production" : "sandbox";
  const endpoints = mode === "production" ? PRODUCTION_ENDPOINTS : SANDBOX_ENDPOINTS;

  return {
    clientId,
    clientSecret,
    clientVersion,
    mode,
    configured: Boolean(clientId && clientSecret),
    webhookUsername: String(env.PHONEPE_WEBHOOK_USERNAME || "").trim(),
    webhookPassword: String(env.PHONEPE_WEBHOOK_PASSWORD || "").trim(),
    ...endpoints,
  };
}

export function normalizePurpose(rawPurpose) {
  const clean = String(rawPurpose || "").trim().toLowerCase();
  return ALLOWED_PURPOSES.has(clean) ? clean : "wallet";
}

export function toSafePaise(amountInRupees, { minRupees = 1, maxRupees = 100000 } = {}) {
  const num = Number(amountInRupees);
  if (!Number.isFinite(num)) return null;
  if (num < minRupees || num > maxRupees) return null;
  const paise = Math.round(num * 100);
  return paise >= 100 ? paise : null;
}

export function buildMerchantOrderId(purpose = "wallet", nowMs = Date.now()) {
  const tag = normalizePurpose(purpose).toUpperCase().slice(0, 8);
  const rand = crypto.randomBytes(3).toString("hex").toUpperCase();
  return `AFD_${tag}_${nowMs}_${rand}`;
}

export function isValidMerchantOrderId(orderId) {
  return /^[A-Za-z0-9_-]{8,63}$/.test(String(orderId || "").trim());
}

export function isSafeRedirectUrl(rawUrl, expectedOrigin = "") {
  if (!rawUrl) return false;
  try {
    const parsed = new URL(String(rawUrl).trim());
    const isHttps = parsed.protocol === "https:";
    const isLocalHttp =
      parsed.protocol === "http:" &&
      (parsed.hostname === "localhost" || parsed.hostname === "127.0.0.1");
    if (!isHttps && !isLocalHttp) return false;
    if (expectedOrigin) {
      const expected = new URL(expectedOrigin);
      if (parsed.origin !== expected.origin) return false;
    }
    return true;
  } catch {
    return false;
  }
}

export function appendOrderParamsToRedirectUrl(rawUrl, merchantOrderId, purpose) {
  const u = new URL(String(rawUrl).trim());
  u.searchParams.set("pg_order", merchantOrderId);
  u.searchParams.set("pg_purpose", normalizePurpose(purpose));
  return u.toString();
}

export function computePhonePeWebhookHash(username, password) {
  return crypto
    .createHash("sha256")
    .update(`${String(username || "")}:${String(password || "")}`, "utf8")
    .digest("hex");
}

export function verifyPhonePeWebhookAuth(authHeader, username, password) {
  const cleanUser = String(username || "").trim();
  const cleanPass = String(password || "").trim();
  if (!cleanUser || !cleanPass) return false;

  const incoming = String(authHeader || "")
    .trim()
    .replace(/^SHA256\s+/i, "")
    .toLowerCase();
  if (!/^[0-9a-f]{64}$/.test(incoming)) return false;

  const expected = computePhonePeWebhookHash(cleanUser, cleanPass).toLowerCase();
  try {
    return crypto.timingSafeEqual(
      Buffer.from(incoming, "hex"),
      Buffer.from(expected, "hex")
    );
  } catch {
    return false;
  }
}

export async function fetchPhonePeAccessToken(config, { forceRefresh = false, fetchImpl = fetch } = {}) {
  if (!config?.configured) {
    throw new Error("PhonePe Payment Gateway credentials are not configured on the server.");
  }

  const cacheKey = `${config.mode}:${config.clientId}`;
  const nowSec = Math.floor(Date.now() / 1000);
  const cached = tokenCache.get(cacheKey);
  // Refresh 5 minutes (300s) before expiry per PhonePe PG v2 guidelines
  if (!forceRefresh && cached && cached.expiresAtSec - 300 > nowSec) {
    return cached.accessToken;
  }

  const formBody = new URLSearchParams({
    client_id: config.clientId,
    client_version: config.clientVersion,
    client_secret: config.clientSecret,
    grant_type: "client_credentials",
  });

  const resp = await fetchImpl(config.oauthUrl, {
    method: "POST",
    headers: {
      "Content-Type": "application/x-www-form-urlencoded",
      Accept: "application/json",
    },
    body: formBody.toString(),
  });

  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  if (!resp.ok || !data?.access_token) {
    throw new Error(
      data?.message || data?.error_description || `PhonePe OAuth failed (HTTP ${resp.status})`
    );
  }

  const rawExpiresAt = Number(data.expires_at) || 0;
  // expires_at may be epoch seconds or milliseconds depending on environment
  const expiresAtSec =
    rawExpiresAt > 1e12 ? Math.floor(rawExpiresAt / 1000) : rawExpiresAt || nowSec + 1800;

  tokenCache.set(cacheKey, {
    accessToken: data.access_token,
    expiresAtSec,
  });

  return data.access_token;
}

async function callPhonePeAuthed(config, url, options, fetchImpl = fetch) {
  let token = await fetchPhonePeAccessToken(config, { fetchImpl });
  let resp = await fetchImpl(url, {
    ...options,
    headers: {
      ...(options.headers || {}),
      Authorization: `O-Bearer ${token}`,
      Accept: "application/json",
    },
  });

  // Per PhonePe v2 docs: on 401 refresh OAuth token once and retry once
  if (resp.status === 401) {
    token = await fetchPhonePeAccessToken(config, { forceRefresh: true, fetchImpl });
    resp = await fetchImpl(url, {
      ...options,
      headers: {
        ...(options.headers || {}),
        Authorization: `O-Bearer ${token}`,
        Accept: "application/json",
      },
    });
  }

  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { message: text };
  }

  return { ok: resp.ok, status: resp.status, data };
}

export async function createPhonePePayment(
  config,
  {
    merchantOrderId,
    amountPaise,
    purpose = "wallet",
    phone = "",
    itemId = "",
    itemLabel = "",
    redirectUrl,
    message = "AFD Print Hub Payment",
    expireAfter = 1200,
  },
  { fetchImpl = fetch } = {}
) {
  const cleanPurpose = normalizePurpose(purpose);
  const finalOrderId = merchantOrderId || buildMerchantOrderId(cleanPurpose);
  const cleanPhone = String(phone || "").replace(/\D/g, "").slice(-10);

  const payload = {
    merchantOrderId: finalOrderId,
    amount: amountPaise,
    expireAfter,
    metaInfo: {
      udf1: cleanPurpose,
      udf2: cleanPhone,
      udf3: String(itemId || "").slice(0, 100),
      udf4: String(itemLabel || "").slice(0, 120),
    },
    paymentFlow: {
      type: "PG_CHECKOUT",
      message: String(message || "AFD Print Hub Payment").slice(0, 120),
      merchantUrls: {
        redirectUrl,
      },
    },
  };

  const { ok, status, data } = await callPhonePeAuthed(
    config,
    config.payUrl,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
    },
    fetchImpl
  );

  if (!ok || !data?.redirectUrl) {
    throw new Error(
      data?.message || data?.code || `PhonePe payment initiation failed (HTTP ${status})`
    );
  }

  return {
    merchantOrderId: finalOrderId,
    orderId: data.orderId || "",
    state: data.state || "PENDING",
    expireAt: data.expireAt || null,
    redirectUrl: data.redirectUrl,
    amountPaise,
    amountRupees: Math.round(amountPaise / 100),
    purpose: cleanPurpose,
    mode: config.mode,
  };
}

export function normalizePhonePeStatusResponse(merchantOrderId, data = {}, mode = "sandbox") {
  const state = String(data?.state || "PENDING").toUpperCase();
  const attempts = Array.isArray(data?.paymentDetails) ? data.paymentDetails : [];
  const latestAttempt =
    attempts.find((a) => String(a?.state || "").toUpperCase() === "COMPLETED") ||
    attempts[attempts.length - 1] ||
    null;

  const rail =
    latestAttempt?.rail ||
    (Array.isArray(latestAttempt?.splitInstruments)
      ? latestAttempt.splitInstruments[0]?.rail
      : null) ||
    null;

  const amountPaise = Number(data?.amount || latestAttempt?.amount || 0);
  const utr = String(
    rail?.utr || rail?.upiTransactionId || latestAttempt?.transactionId || ""
  ).trim();

  return {
    merchantOrderId,
    orderId: String(data?.orderId || ""),
    state,
    completed: state === "COMPLETED",
    failed: state === "FAILED",
    pending: state !== "COMPLETED" && state !== "FAILED",
    amountPaise,
    amountRupees: Math.round(amountPaise / 100),
    paymentMode: String(latestAttempt?.paymentMode || ""),
    transactionId: String(latestAttempt?.transactionId || ""),
    utr,
    metaInfo: data?.metaInfo && typeof data.metaInfo === "object" ? data.metaInfo : {},
    errorCode: String(data?.errorCode || latestAttempt?.errorCode || ""),
    mode,
  };
}

export async function checkPhonePeOrderStatus(
  config,
  merchantOrderId,
  { fetchImpl = fetch } = {}
) {
  if (!isValidMerchantOrderId(merchantOrderId)) {
    throw new Error("Invalid merchantOrderId");
  }

  const url = `${config.statusBaseUrl}/${encodeURIComponent(
    merchantOrderId
  )}/status?details=false&errorContext=true`;

  const { ok, status, data } = await callPhonePeAuthed(
    config,
    url,
    { method: "GET" },
    fetchImpl
  );

  if (!ok || !data?.state) {
    throw new Error(
      data?.message || data?.code || `PhonePe order status check failed (HTTP ${status})`
    );
  }

  return normalizePhonePeStatusResponse(merchantOrderId, data, config.mode);
}
