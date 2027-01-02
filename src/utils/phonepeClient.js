const PROCESSED_ORDERS_KEY = "afd_v5_pg_processed_orders";
const PENDING_CHECKOUT_KEY = "afd_v5_pg_pending_checkout";

export async function fetchPhonePeGatewayStatus() {
  try {
    const resp = await fetch("/api/phonepe?action=config", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) {
      return { configured: false, mode: "sandbox", provider: "PhonePe PG v2" };
    }
    const data = await resp.json();
    return {
      configured: Boolean(data?.configured),
      mode: data?.mode === "production" ? "production" : "sandbox",
      provider: data?.provider || "PhonePe PG v2",
    };
  } catch {
    return { configured: false, mode: "sandbox", provider: "PhonePe PG v2" };
  }
}

export async function initiatePhonePeCheckout({
  amount,
  purpose,
  phone = "",
  itemId = "",
  itemLabel = "",
  redirectUrl,
  message = "",
}) {
  const resp = await fetch("/api/phonepe?action=initiate", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: Number(amount),
      purpose,
      phone,
      itemId,
      itemLabel,
      redirectUrl,
      message,
    }),
  });

  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }

  if (!resp.ok || !data?.ok || !data?.redirectUrl) {
    const err = new Error(
      data?.error ||
        "PhonePe Gateway abhi active nahi hai. Kripya neeche Manual UPI QR se payment karein."
    );
    err.configured = data?.configured !== false;
    err.status = resp.status;
    throw err;
  }

  return data;
}

export async function verifyPhonePeOrder(merchantOrderId) {
  const cleanId = String(merchantOrderId || "").trim();
  if (!cleanId) {
    throw new Error("Missing merchantOrderId");
  }
  const resp = await fetch(
    `/api/phonepe?action=status&merchantOrderId=${encodeURIComponent(cleanId)}`,
    {
      method: "GET",
      headers: { Accept: "application/json" },
    }
  );
  const text = await resp.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = {};
  }
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || "PhonePe payment status verify nahi ho paya.");
  }
  return data;
}

export function hasProcessedPaymentOrder(merchantOrderId) {
  const cleanId = String(merchantOrderId || "").trim();
  if (!cleanId) return false;
  try {
    const list = JSON.parse(localStorage.getItem(PROCESSED_ORDERS_KEY) || "[]");
    return Array.isArray(list) && list.includes(cleanId);
  } catch {
    return false;
  }
}

export function markPaymentOrderProcessed(merchantOrderId) {
  const cleanId = String(merchantOrderId || "").trim();
  if (!cleanId) return;
  try {
    const list = JSON.parse(localStorage.getItem(PROCESSED_ORDERS_KEY) || "[]");
    const next = Array.isArray(list) ? list : [];
    if (!next.includes(cleanId)) {
      next.unshift(cleanId);
      localStorage.setItem(
        PROCESSED_ORDERS_KEY,
        JSON.stringify(next.slice(0, 120))
      );
    }
  } catch {
    // ignore storage write error
  }
}

export function savePendingCheckout(payload) {
  try {
    sessionStorage.setItem(PENDING_CHECKOUT_KEY, JSON.stringify(payload || null));
  } catch {
    // ignore storage error
  }
}

export function loadPendingCheckout() {
  try {
    const raw = sessionStorage.getItem(PENDING_CHECKOUT_KEY);
    return raw ? JSON.parse(raw) : null;
  } catch {
    return null;
  }
}

export function clearPendingCheckout() {
  try {
    sessionStorage.removeItem(PENDING_CHECKOUT_KEY);
  } catch {
    // ignore storage error
  }
}

export function readPhonePeReturnParams(search = "") {
  const params = new URLSearchParams(
    search || (typeof window !== "undefined" ? window.location.search : "")
  );
  return {
    orderId: String(params.get("pg_order") || "").trim(),
    purpose: String(params.get("pg_purpose") || "").trim().toLowerCase(),
  };
}

export function clearPhonePeReturnParams() {
  if (typeof window === "undefined") return;
  const u = new URL(window.location.href);
  if (!u.searchParams.has("pg_order") && !u.searchParams.has("pg_purpose")) return;
  u.searchParams.delete("pg_order");
  u.searchParams.delete("pg_purpose");
  const cleanPath = `${u.pathname}${u.search}${u.hash}`;
  window.history.replaceState(window.history.state, "", cleanPath);
}
