const DB_URL = String(import.meta.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/\/+$/, "");
const API_KEY = String(import.meta.env.VITE_FIREBASE_API_KEY || "").trim();

const ANON_ENDPOINT =
  "https://" +
  ["identitytoolkit", "googleapis", "com"].join(".") +
  "/v1/accounts:signUp";
const REFRESH_ENDPOINT =
  "https://" + ["securetoken", "googleapis", "com"].join(".") + "/v1/token";

const SESSION_KEY = "afd_v5_auto_cloud";
const DELETED_ORDERS_KEY = "afd_v5_deleted_orders";
const MAX_INLINE_FILE_BYTES = 8 * 1024 * 1024;

let inflightAuth = null;

export function cleanShopKey(phone) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? digits : "default";
}

export function readDeletedOrderIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(DELETED_ORDERS_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

export function markOrderDeleted(orderId) {
  if (!orderId) return;
  try {
    const next = readDeletedOrderIds();
    next.add(String(orderId));
    const trimmed = Array.from(next).slice(-400);
    localStorage.setItem(DELETED_ORDERS_KEY, JSON.stringify(trimmed));
  } catch {
    // ignore storage quota error
  }
}

export function deduplicateOrders(list) {
  const deleted = readDeletedOrderIds();
  const seenIds = new Set();
  const seenFingerprints = new Map();
  const result = [];

  for (const item of list || []) {
    if (!item || !item.id) continue;
    const id = String(item.id);
    if (deleted.has(id) || seenIds.has(id)) continue;
    seenIds.add(id);

    const fp = [
      cleanShopKey(item.ownerPhone),
      String(item.fileName || "").trim().toLowerCase(),
      Number(item.pages) || 1,
      Number(item.copies) || 1,
    ].join("|");

    const ts = Number(item.createdAt) || 0;
    const prevTs = seenFingerprints.get(fp);
    if (prevTs !== undefined && ts > 0 && Math.abs(prevTs - ts) < 15000) {
      continue;
    }
    if (ts > 0) {
      seenFingerprints.set(fp, ts);
    }
    result.push(item);
  }
  return result;
}

function readFileAsDataUrl(file) {
  return new Promise((resolve) => {
    if (!file || file.size > MAX_INLINE_FILE_BYTES) {
      resolve("");
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve(typeof reader.result === "string" ? reader.result : "");
    reader.onerror = () => resolve("");
    reader.readAsDataURL(file);
  });
}

function readSession() {
  try {
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.idToken ? parsed : null;
  } catch {
    return null;
  }
}

export function isCloudEnabled() {
  return Boolean(DB_URL && /^https:\/\//i.test(DB_URL));
}

async function getAutoToken() {
  if (!API_KEY) return "";
  const existing = readSession();
  if (existing?.expiresAt && Date.now() < existing.expiresAt - 60000) {
    return existing.idToken;
  }
  if (inflightAuth) return inflightAuth;

  inflightAuth = (async () => {
    try {
      if (existing?.refreshToken) {
        const res = await fetch(
          `${REFRESH_ENDPOINT}?key=${encodeURIComponent(API_KEY)}`,
          {
            method: "POST",
            headers: { "Content-Type": "application/x-www-form-urlencoded" },
            body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(
              existing.refreshToken
            )}`,
          }
        );
        const data = await res.json();
        if (res.ok && data?.id_token) {
          const next = {
            idToken: data.id_token,
            refreshToken: data.refresh_token || existing.refreshToken,
            expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
          };
          sessionStorage.setItem(SESSION_KEY, JSON.stringify(next));
          return next.idToken;
        }
      }

      const res = await fetch(
        `${ANON_ENDPOINT}?key=${encodeURIComponent(API_KEY)}`,
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ returnSecureToken: true }),
        }
      );
      const data = await res.json();
      if (!res.ok || !data?.idToken) return "";
      const fresh = {
        idToken: data.idToken,
        refreshToken: data.refreshToken,
        expiresAt: Date.now() + (Number(data.expiresIn) || 3600) * 1000,
      };
      sessionStorage.setItem(SESSION_KEY, JSON.stringify(fresh));
      return fresh.idToken;
    } catch {
      return "";
    } finally {
      inflightAuth = null;
    }
  })();

  return inflightAuth;
}

function normalizeRows(data) {
  if (!data || typeof data !== "object") return [];
  const rawList = Object.entries(data)
    .map(([cloudDocId, val]) => ({ ...val, cloudDocId }))
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
  return deduplicateOrders(rawList);
}

export async function pushCloudPrintOrder(order, rawFile) {
  if (!isCloudEnabled() || !order?.id) return null;
  const shopKey = cleanShopKey(order.ownerPhone);
  const embeddedUrl =
    order.fileUrl && String(order.fileUrl).startsWith("data:")
      ? order.fileUrl
      : await readFileAsDataUrl(rawFile);

  const token = await getAutoToken();
  const base = `${DB_URL}/print_orders/${shopKey}/${encodeURIComponent(
    order.id
  )}.json`;
  const url = token ? `${base}?auth=${encodeURIComponent(token)}` : base;

  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...order,
      ownerPhone: shopKey,
      fileUrl: embeddedUrl || "",
      createdAt: order.createdAt || Date.now(),
    }),
  });
  if (!res.ok) throw new Error("Cloud print order upload fail hua.");
  return res.json();
}

export async function fetchCloudOrderFile(orderId, ownerPhone) {
  if (!isCloudEnabled() || !orderId) return "";
  const token = await getAutoToken();
  const authQuery = token ? `?auth=${encodeURIComponent(token)}` : "";
  const keys = Array.from(new Set([cleanShopKey(ownerPhone), "default"]));

  for (const key of keys) {
    try {
      const res = await fetch(
        `${DB_URL}/print_orders/${key}/${encodeURIComponent(
          orderId
        )}/fileUrl.json${authQuery}`
      );
      if (!res.ok) continue;
      const val = await res.json();
      if (typeof val === "string" && val.length > 20) {
        return val;
      }
    } catch {
      // agla key try hoga
    }
  }
  return "";
}

export async function deleteCloudPrintOrder(orderId, ownerPhone) {
  if (!orderId) return false;
  markOrderDeleted(orderId);
  if (!isCloudEnabled()) return false;
  const token = await getAutoToken();
  const shopKey = cleanShopKey(ownerPhone);
  const authQuery = token ? `?auth=${encodeURIComponent(token)}` : "";
  try {
    await fetch(
      `${DB_URL}/print_orders/${shopKey}/${encodeURIComponent(
        orderId
      )}.json${authQuery}`,
      { method: "DELETE" }
    );
    if (shopKey !== "default") {
      await fetch(
        `${DB_URL}/print_orders/default/${encodeURIComponent(
          orderId
        )}.json${authQuery}`,
        { method: "DELETE" }
      );
    }
    return true;
  } catch {
    return false;
  }
}

export function subscribeCloudPrintOrders(onData, ownerPhone) {
  if (!isCloudEnabled() || typeof onData !== "function") return () => {};
  const shopKey = cleanShopKey(ownerPhone);
  const keys = shopKey === "default" ? ["default"] : [shopKey, "default"];
  let active = true;
  let lastSig = "";

  const poll = async () => {
    try {
      const token = await getAutoToken();
      if (!token || !active) return;
      const collected = [];
      for (const k of keys) {
        const res = await fetch(
          `${DB_URL}/print_orders/${k}.json?auth=${encodeURIComponent(token)}`
        );
        if (!res.ok) continue;
        const json = await res.json();
        if (json && typeof json === "object") {
          Object.entries(json).forEach(([cloudDocId, val]) => {
            if (val && typeof val === "object") {
              collected.push({ ...val, cloudDocId });
            }
          });
        }
      }
      if (!active) return;
      collected.sort(
        (a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
      );
      const rows = deduplicateOrders(collected);
      const sig = rows.map((r) => `${r.id}:${r.status}`).join("|");
      if (sig !== lastSig) {
        lastSig = sig;
        onData(rows);
      }
    } catch {
      // agle cycle me retry hoga
    }
  };

  poll();
  const timer = setInterval(poll, 1500);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function pushCloudPlanRequest(req) {
  if (!isCloudEnabled() || !req?.id) return null;
  const token = await getAutoToken();
  const base = `${DB_URL}/plan_requests/${encodeURIComponent(req.id)}.json`;
  const url = token ? `${base}?auth=${encodeURIComponent(token)}` : base;
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      ...req,
      createdAt: req.createdAt || Date.now(),
    }),
  });
  if (!res.ok) throw new Error("Cloud plan request save fail hua.");
  return res.json();
}

export function subscribeCloudPlanRequests(onData) {
  if (!isCloudEnabled() || typeof onData !== "function") return () => {};
  let active = true;
  let lastSig = "";

  const poll = async () => {
    try {
      const token = await getAutoToken();
      if (!token || !active) return;
      const url = `${DB_URL}/plan_requests.json?auth=${encodeURIComponent(
        token
      )}`;
      const res = await fetch(url);
      if (!res.ok || !active) return;
      const rows = normalizeRows(await res.json());
      const sig = rows.map((r) => `${r.id}:${r.status}`).join("|");
      if (sig !== lastSig) {
        lastSig = sig;
        onData(rows);
      }
    } catch {
      // ignore temporary error
    }
  };

  poll();
  const timer = setInterval(poll, 4000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function updateCloudPlanStatus(cloudDocId, status) {
  if (!isCloudEnabled() || !cloudDocId) return null;
  const token = await getAutoToken();
  if (!token) return null;
  const url = `${DB_URL}/plan_requests/${encodeURIComponent(
    cloudDocId
  )}.json?auth=${encodeURIComponent(token)}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  return res.ok ? res.json() : null;
}
