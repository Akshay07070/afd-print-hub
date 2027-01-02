const FALLBACK_DB_URL =
  "https://afdprinthub-default-rtdb.asia-southeast1.firebasedatabase.app";

const envDb = String(import.meta.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "");

const DB_URL =
  envDb && envDb.includes("afdprinthub") ? envDb : FALLBACK_DB_URL;

const DELETED_ORDERS_KEY = "afd_v5_deleted_orders";
const MAX_INLINE_FILE_BYTES = 5 * 1024 * 1024;
const CHUNK_SIZE = 180 * 1024;

let cloudDeletedCache = new Set();

function cloudUrl(dbPath) {
  const clean = String(dbPath || "").replace(/^\/+/, "");
  return `${DB_URL}/${clean}`;
}

async function safeFetch(url, options = {}, retries = 3) {
  let lastErr = null;
  for (let i = 0; i < retries; i += 1) {
    try {
      return await fetch(url, { ...options, cache: "no-store" });
    } catch (err) {
      lastErr = err;
      if (i < retries - 1) {
        await new Promise((r) => setTimeout(r, 300 * (i + 1)));
      }
    }
  }
  throw lastErr || new Error("Network drop hua. Dobara try karein.");
}

export function cleanShopKey(phone) {
  const digits = String(phone || "").replace(/\D/g, "").slice(-10);
  return digits.length === 10 ? digits : "default";
}

export function getClearedBefore() {
  return 0;
}

export function setClearedBefore() {}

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
  const seenIds = new Set();
  const result = [];

  for (const item of list || []) {
    if (!item || !item.id) continue;
    const id = String(item.id);
    if (deleted.has(id) || seenIds.has(id)) continue;
    seenIds.add(id);
    result.push(item);
  }
  return result.sort(
    (a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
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

    if (!isImage || file.size <= 220 * 1024) {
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
        const maxDim = 1350;
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objUrl);
        resolve(canvas.toDataURL("image/jpeg", 0.78));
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
  return Boolean(DB_URL && /^https:\/\//i.test(DB_URL));
}

export async function pushCloudPrintOrder(order, rawFile) {
  if (!order?.id) {
    throw new Error("Order ID missing hai.");
  }
  const shopKey = cleanShopKey(order.ownerPhone);
  const safeId = encodeURIComponent(String(order.id));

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
    createdAt: Number(order.createdAt) || Date.now(),
  };

  const metaRes = await safeFetch(
    cloudUrl(`print_orders/${shopKey}/${safeId}.json`),
    {
      method: "PUT",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(metaPayload),
    }
  );
  if (!metaRes.ok) {
    throw new Error(`Order upload error (${metaRes.status})`);
  }

  const embeddedUrl =
    order.fileUrl && String(order.fileUrl).startsWith("data:")
      ? order.fileUrl
      : await fileToUploadDataUrl(rawFile);

  if (embeddedUrl) {
    const parts = [];
    for (let pos = 0; pos < embeddedUrl.length; pos += CHUNK_SIZE) {
      parts.push(embeddedUrl.slice(pos, pos + CHUNK_SIZE));
    }
    await Promise.all(
      parts.map((part, idx) =>
        safeFetch(cloudUrl(`print_files/${safeId}/chunks/${idx}.json`), {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify({ d: part }),
        })
      )
    );
    await safeFetch(cloudUrl(`print_files/${safeId}/count.json`), {
      method: "PUT",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify(parts.length),
    });
  }

  return metaPayload;
}

export async function fetchCloudOrderFile(orderId, ownerPhone) {
  if (!orderId) return "";
  const safeId = encodeURIComponent(String(orderId));
  try {
    const res = await safeFetch(cloudUrl(`print_files/${safeId}.json`));
    if (res.ok) {
      const val = await res.json();
      if (typeof val === "string" && val.length > 20) return val;
      if (val && typeof val === "object" && val.chunks) {
        const total = Number(val.count) || Object.keys(val.chunks).length;
        let joined = "";
        for (let i = 0; i < total; i += 1) {
          const entry = val.chunks[i];
          joined += typeof entry === "string" ? entry : entry?.d || "";
        }
        if (joined.length > 20) return joined;
      }
    }
  } catch {
    // legacy fallback niche
  }

  const keys = Array.from(new Set([cleanShopKey(ownerPhone), "default"]));
  for (const key of keys) {
    try {
      const res = await safeFetch(
        cloudUrl(`print_orders/${key}/${safeId}/fileUrl.json`)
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
  const shopKey = cleanShopKey(ownerPhone);
  try {
    await Promise.all([
      safeFetch(
        cloudUrl(`print_orders/${shopKey}/${encodeURIComponent(cleanId)}.json`),
        { method: "DELETE" },
        2
      ).catch(() => null),
      safeFetch(
        cloudUrl(`print_files/${encodeURIComponent(cleanId)}.json`),
        { method: "DELETE" },
        2
      ).catch(() => null),
      safeFetch(
        cloudUrl(
          `print_orders/${shopKey}/_deleted/${encodeURIComponent(cleanId)}.json`
        ),
        {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify(true),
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
  const deletedMap = {};
  orderIds.forEach((id) => {
    const cleanId = String(id);
    markOrderDeleted(cleanId);
    deletedMap[cleanId] = true;
  });
  try {
    localStorage.setItem("afd_v5_orders", "[]");
  } catch {
    // ignore
  }
  const shopKey = cleanShopKey(ownerPhone);
  const resetNode = Object.keys(deletedMap).length
    ? { _deleted: deletedMap }
    : null;
  try {
    await Promise.all([
      safeFetch(
        cloudUrl(`print_orders/${shopKey}.json`),
        {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify(resetNode),
        },
        2
      ).catch(() => null),
      ...orderIds.map((id) =>
        safeFetch(
          cloudUrl(`print_files/${encodeURIComponent(id)}.json`),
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
  if (typeof onData !== "function") return () => {};
  const shopKey = cleanShopKey(ownerPhone);
  const keys = shopKey === "default" ? ["default"] : [shopKey, "default"];
  let active = true;
  let loading = false;

  const fetchAll = async () => {
    if (loading) return;
    if (typeof document !== "undefined" && document.hidden) return;
    loading = true;
    try {
      const collected = [];
      await Promise.all(
        keys.map(async (k) => {
          const res = await fetch(cloudUrl(`print_orders/${k}.json`), {
            cache: "no-store",
          });
          if (!res.ok) throw new Error("Orders load nahi hue");
          const json = await res.json();
          if (!json || typeof json !== "object") return;
          Object.keys(json._deleted || {}).forEach((id) => markOrderDeleted(id));
          Object.entries(json).forEach(([cloudDocId, v]) => {
            if (cloudDocId.startsWith("_") || !v?.id) return;
            collected.push({ ...v, cloudDocId });
          });
        })
      );
      if (active) {
        onData(deduplicateOrders(collected));
      }
    } catch (e) {
      console.warn(e);
    } finally {
      loading = false;
    }
  };

  fetchAll();
  const timer = setInterval(fetchAll, 15000); // pehle 1000 tha
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function pushCloudPlanRequest(req) {
  if (!req?.id) return null;
  const res = await safeFetch(
    cloudUrl(`plan_requests/${encodeURIComponent(req.id)}.json`),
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
  if (typeof onData !== "function") return () => {};
  let active = true;
  const poll = async () => {
    if (typeof document !== "undefined" && document.hidden) return;
    try {
      const res = await fetch(cloudUrl("plan_requests.json"), {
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
  const timer = setInterval(poll, 6000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function updateCloudPlanStatus(cloudDocId, status) {
  if (!cloudDocId) return null;
  const res = await safeFetch(
    cloudUrl(`plan_requests/${encodeURIComponent(cloudDocId)}.json`),
    {
      method: "PATCH",
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
      body: JSON.stringify({ status }),
    }
  );
  return res.ok ? res.json() : null;
}

export async function updateCloudOrder(orderId, ownerPhone, patch) {
  if (!orderId || !patch || typeof patch !== "object") return null;
  const shopKey = cleanShopKey(ownerPhone);
  const safeId = encodeURIComponent(String(orderId));
  try {
    const res = await safeFetch(
      cloudUrl(`print_orders/${shopKey}/${safeId}.json`),
      {
        method: "PATCH",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(patch),
      }
    );
    return res.ok ? res.json() : null;
  } catch {
    return null;
  }
}

export async function fetchCloudOrderStatus(orderId, ownerPhone) {
  if (!orderId) return null;
  const shopKey = cleanShopKey(ownerPhone);
  const safeId = encodeURIComponent(String(orderId));
  try {
    const res = await fetch(
      cloudUrl(`print_orders/${shopKey}/${safeId}.json`),
      { cache: "no-store" }
    );
    if (!res.ok) return null;
    const data = await res.json();
    if (!data || typeof data !== "object") return null;
    return {
      id: data.id || orderId,
      tokenNo: data.tokenNo || "",
      fileName: data.fileName || "Document",
      status: data.status || "Pending",
      paymentVerified: Boolean(data.paymentVerified),
    };
  } catch {
    return null;
  }
}

export async function fetchCloudShopSettings() {
  const endpoints = ["/api/cloud?path=shop_settings.json", cloudUrl("shop_settings.json")];
  for (const url of endpoints) {
    try {
      const res = await fetch(url, { cache: "no-store" });
      if (!res.ok) continue;
      const data = await res.json();
      if (data && typeof data === "object" && !data.error) {
        return {
          shopName: String(data.shopName || "").trim(),
          upiId: String(data.upiId || "").trim(),
          upiQrImage: String(data.upiQrImage || "").trim(),
          whatsappPhone: String(data.whatsappPhone || "").trim(),
          updatedAt: Number(data.updatedAt) || 0,
        };
      }
    } catch {
      // try next endpoint
    }
  }
  return null;
}

export async function pushCloudShopSettings(publicSettings) {
  if (!publicSettings || typeof publicSettings !== "object") return false;
  const payload = {
    shopName: String(publicSettings.shopName || "").trim(),
    upiId: String(publicSettings.upiId || "").trim(),
    upiQrImage: String(publicSettings.upiQrImage || "").trim(),
    whatsappPhone: String(publicSettings.whatsappPhone || "").trim(),
    updatedAt: Date.now(),
  };

  // Try server proxy first (uses FIREBASE_DB_AUTH when configured), then direct RTDB
  const attempts = [
    {
      url: "/api/cloud?path=shop_settings.json",
      headers: { "Content-Type": "application/json; charset=utf-8" },
    },
    {
      url: cloudUrl("shop_settings.json"),
      headers: { "Content-Type": "text/plain;charset=UTF-8" },
    },
  ];

  for (const attempt of attempts) {
    try {
      const res = await fetch(attempt.url, {
        method: "PUT",
        headers: attempt.headers,
        body: JSON.stringify(payload),
      });
      if (res.ok) return true;
    } catch {
      // try next endpoint
    }
  }
  return false;
}
