const FALLBACK_DB_URL =
  "https://<project-id>-default-rtdb.asia-southeast1.firebasedatabase.app";

const DB_URL = String(import.meta.env.VITE_FIREBASE_DB_URL || FALLBACK_DB_URL)
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "");

const DELETED_ORDERS_KEY = "afd_v5_deleted_orders";
const CLEARED_BEFORE_KEY = "afd_v5_cleared_before";
const MAX_INLINE_FILE_BYTES = 8 * 1024 * 1024;

let cloudDeletedCache = new Set();
let cloudClearedBefore = 0;

export function cleanShopKey(phone) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? digits : "default";
}

export function getClearedBefore() {
  let localVal = 0;
  try {
    localVal = Number(localStorage.getItem(CLEARED_BEFORE_KEY) || "0") || 0;
  } catch {
    localVal = 0;
  }
  return Math.max(localVal, cloudClearedBefore);
}

export function setClearedBefore(ts) {
  const num = Number(ts) || Date.now();
  cloudClearedBefore = Math.max(cloudClearedBefore, num);
  try {
    localStorage.setItem(CLEARED_BEFORE_KEY, String(cloudClearedBefore));
  } catch {
    // ignore quota error
  }
}

export function readDeletedOrderIds() {
  const merged = new Set(cloudDeletedCache);
  try {
    const raw = JSON.parse(localStorage.getItem(DELETED_ORDERS_KEY) || "[]");
    if (Array.isArray(raw)) {
      raw.forEach((id) => merged.add(String(id)));
    }
  } catch {
    // ignore storage error
  }
  return merged;
}

export function markOrderDeleted(orderId) {
  if (!orderId) return;
  const id = String(orderId);
  cloudDeletedCache.add(id);
  try {
    const next = readDeletedOrderIds();
    next.add(id);
    localStorage.setItem(
      DELETED_ORDERS_KEY,
      JSON.stringify(Array.from(next).slice(-600))
    );
  } catch {
    // ignore quota error
  }
}

export function deduplicateOrders(list) {
  const deleted = readDeletedOrderIds();
  const cutoff = getClearedBefore();
  const seenIds = new Set();
  const result = [];

  for (const item of list || []) {
    if (!item || !item.id) continue;
    const id = String(item.id);
    if (deleted.has(id) || seenIds.has(id)) continue;

    const createdAt = Number(item.createdAt) || 0;
    if (cutoff > 0 && (createdAt === 0 || createdAt <= cutoff)) {
      continue;
    }

    seenIds.add(id);
    result.push(item);
  }
  return result.sort(
    (a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
  );
}

async function fetchWithRetry(url, options = {}, retries = 4) {
  let lastErr = null;
  for (let attempt = 0; attempt < retries; attempt += 1) {
    try {
      return await fetch(url, {
        ...options,
        cache: "no-store",
      });
    } catch (err) {
      lastErr = err;
      if (attempt < retries - 1) {
        await new Promise((r) => setTimeout(r, 700 * (attempt + 1)));
      }
    }
  }
  throw (
    lastErr ||
    new Error("Internet disconnect ya sleep mode me tha. Dobara Send dabayein.")
  );
}

function fileToUploadDataUrl(file) {
  return new Promise((resolve) => {
    if (!file || file.size > MAX_INLINE_FILE_BYTES) {
      resolve("");
      return;
    }
    const isImage =
      String(file.type || "").startsWith("image/") &&
      !/svg/i.test(String(file.type || ""));

    if (!isImage || file.size <= 350 * 1024) {
      const reader = new FileReader();
      reader.onload = () =>
        resolve(typeof reader.result === "string" ? reader.result : "");
      reader.onerror = () => resolve("");
      reader.readAsDataURL(file);
      return;
    }

    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const maxDim = 1400;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objUrl);
        resolve(canvas.toDataURL("image/jpeg", 0.8));
      } catch {
        URL.revokeObjectURL(objUrl);
        resolve("");
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      resolve("");
    };
    img.src = objUrl;
  });
}

export function isCloudEnabled() {
  return Boolean(
    DB_URL &&
      /^https:\/\//i.test(DB_URL) &&
      !DB_URL.includes("<project-id>")
  );
}

export async function pushCloudPrintOrder(order, rawFile) {
  if (!isCloudEnabled() || !order?.id) {
    throw new Error("Database URL configure nahi hai.");
  }
  const shopKey = cleanShopKey(order.ownerPhone);
  const embeddedUrl =
    order.fileUrl && String(order.fileUrl).startsWith("data:")
      ? order.fileUrl
      : await fileToUploadDataUrl(rawFile);

  const nowTs = Math.max(Date.now(), getClearedBefore() + 10);

  const metaPayload = {
    id: String(order.id),
    tokenNo: String(order.tokenNo || ""),
    ownerPhone: shopKey,
    shopName: String(order.shopName || ""),
    toolTitle: String(order.toolTitle || "QR Print"),
    fileName: String(order.fileName || "document").slice(0, 155),
    isPdf: Boolean(order.isPdf),
    customerName: String(order.customerName || "Walk-in"),
    customerPhone: String(order.customerPhone || "Counter"),
    orderType: "QR Print",
    pages: Number(order.pages) || 1,
    copies: Number(order.copies) || 1,
    totalAmount: Number(order.totalAmount) || 0,
    paymentLabel: String(order.paymentLabel || "Cash at Counter"),
    paymentVerified: Boolean(order.paymentVerified),
    status: String(order.status || "Pending"),
    time: String(order.time || new Date().toLocaleTimeString("en-IN")),
    createdAt: nowTs,
  };

  const metaRes = await fetchWithRetry(
    `${DB_URL}/print_orders/${shopKey}/${encodeURIComponent(order.id)}.json`,
    {
      method: "PUT",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(metaPayload),
    }
  );
  if (!metaRes.ok) {
    throw new Error(`Order upload error (${metaRes.status})`);
  }

  if (embeddedUrl) {
    const fileRes = await fetchWithRetry(
      `${DB_URL}/print_files/${encodeURIComponent(order.id)}.json`,
      {
        method: "PUT",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(embeddedUrl),
      }
    );
    if (!fileRes.ok) {
      throw new Error(`File upload error (${fileRes.status})`);
    }
  }

  return metaPayload;
}

export async function fetchCloudOrderFile(orderId, ownerPhone) {
  if (!isCloudEnabled() || !orderId) return "";
  try {
    const res = await fetchWithRetry(
      `${DB_URL}/print_files/${encodeURIComponent(orderId)}.json`
    );
    if (res.ok) {
      const val = await res.json();
      if (typeof val === "string" && val.length > 20) return val;
    }
  } catch {
    // legacy fallback niche
  }

  const keys = Array.from(new Set([cleanShopKey(ownerPhone), "default"]));
  for (const key of keys) {
    try {
      const res = await fetchWithRetry(
        `${DB_URL}/print_orders/${key}/${encodeURIComponent(
          orderId
        )}/fileUrl.json`
      );
      if (!res.ok) continue;
      const val = await res.json();
      if (typeof val === "string" && val.length > 20) return val;
    } catch {
      // ignore
    }
  }
  return "";
}

export async function deleteCloudPrintOrder(orderId, ownerPhone) {
  if (!orderId) return false;
  const cleanId = String(orderId);
  markOrderDeleted(cleanId);
  if (!isCloudEnabled()) return false;
  const shopKey = cleanShopKey(ownerPhone);
  try {
    await Promise.all([
      fetchWithRetry(
        `${DB_URL}/print_orders/${shopKey}/${encodeURIComponent(cleanId)}.json`,
        { method: "DELETE" },
        2
      ).catch(() => null),
      fetchWithRetry(
        `${DB_URL}/print_orders/default/${encodeURIComponent(cleanId)}.json`,
        { method: "DELETE" },
        2
      ).catch(() => null),
      fetchWithRetry(
        `${DB_URL}/print_files/${encodeURIComponent(cleanId)}.json`,
        { method: "DELETE" },
        2
      ).catch(() => null),
      fetchWithRetry(
        `${DB_URL}/print_orders/${shopKey}/_deleted/${encodeURIComponent(
          cleanId
        )}.json`,
        {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: "true",
        },
        2
      ).catch(() => null),
    ]);
    return true;
  } catch {
    return false;
  }
}

export async function purgeAllCloudOrdersForShop(ownerPhone, orderIds = []) {
  const clearStamp = Date.now();
  setClearedBefore(clearStamp);
  orderIds.forEach((id) => markOrderDeleted(id));
  try {
    localStorage.setItem("afd_v5_orders", "[]");
  } catch {
    // ignore
  }
  if (!isCloudEnabled()) return false;
  const shopKey = cleanShopKey(ownerPhone);
  try {
    await Promise.all([
      fetchWithRetry(
        `${DB_URL}/print_orders/${shopKey}.json`,
        {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify({ _clearedBefore: clearStamp }),
        },
        2
      ).catch(() => null),
      fetchWithRetry(
        `${DB_URL}/print_orders/default.json`,
        {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify({ _clearedBefore: clearStamp }),
        },
        2
      ).catch(() => null),
      ...orderIds.map((id) =>
        fetchWithRetry(
          `${DB_URL}/print_files/${encodeURIComponent(id)}.json`,
          { method: "DELETE" },
          2
        ).catch(() => null)
      ),
    ]);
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
  const bucketMap = new Map();

  const emit = () => {
    if (!active) return;
    const all = [];
    bucketMap.forEach((items) => all.push(...items));
    onData(deduplicateOrders(all));
  };

  const fetchAll = async () => {
    try {
      await Promise.all(
        keys.map(async (k) => {
          const res = await fetch(`${DB_URL}/print_orders/${k}.json`, {
            cache: "no-store",
          });
          if (!res.ok) return;
          const json = await res.json();
          const list = [];
          if (json && typeof json === "object") {
            if (Number(json._clearedBefore) > 0) {
              setClearedBefore(Number(json._clearedBefore));
            }
            if (json._deleted && typeof json._deleted === "object") {
              Object.keys(json._deleted).forEach((delId) =>
                markOrderDeleted(delId)
              );
            }
            Object.entries(json).forEach(([cloudDocId, v]) => {
              if (
                cloudDocId.startsWith("_") ||
                !v ||
                typeof v !== "object" ||
                !v.id
              ) {
                return;
              }
              list.push({ ...v, cloudDocId });
            });
          }
          bucketMap.set(k, list);
        })
      );
      emit();
    } catch {
      // retry next cycle
    }
  };

  fetchAll();

  const streams = [];
  if (typeof EventSource !== "undefined") {
    keys.forEach((k) => {
      try {
        const es = new EventSource(`${DB_URL}/print_orders/${k}.json`);
        es.addEventListener("put", fetchAll);
        es.addEventListener("patch", fetchAll);
        streams.push(es);
      } catch {
        // fallback interval active rahega
      }
    });
  }

  const timer = setInterval(fetchAll, 1500);
  return () => {
    active = false;
    clearInterval(timer);
    streams.forEach((s) => s.close());
  };
}

export async function pushCloudPlanRequest(req) {
  if (!isCloudEnabled() || !req?.id) return null;
  const res = await fetchWithRetry(
    `${DB_URL}/plan_requests/${encodeURIComponent(req.id)}.json`,
    {
      method: "PUT",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({
        ...req,
        createdAt: req.createdAt || Date.now(),
      }),
    }
  );
  if (!res.ok) throw new Error("Cloud plan request save fail hua.");
  return res.json();
}

export function subscribeCloudPlanRequests(onData) {
  if (!isCloudEnabled() || typeof onData !== "function") return () => {};
  let active = true;
  const poll = async () => {
    try {
      const res = await fetch(`${DB_URL}/plan_requests.json`, {
        cache: "no-store",
      });
      if (!res.ok || !active) return;
      const data = await res.json();
      const rawList =
        data && typeof data === "object"
          ? Object.entries(data).map(([cloudDocId, val]) => ({
              ...val,
              cloudDocId,
            }))
          : [];
      onData(deduplicateOrders(rawList));
    } catch {
      // ignore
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
  const res = await fetchWithRetry(
    `${DB_URL}/plan_requests/${encodeURIComponent(cloudDocId)}.json`,
    {
      method: "PATCH",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ status }),
    }
  );
  return res.ok ? res.json() : null;
}
