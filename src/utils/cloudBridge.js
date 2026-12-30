const DELETED_ORDERS_KEY = "afd_v5_deleted_orders";
const MAX_INLINE_FILE_BYTES = 4 * 1024 * 1024;

let cloudDeletedCache = new Set();

function cloudUrl(dbPath) {
  const clean = String(dbPath || "").replace(/^\/+/, "");
  return `/api/cloud?path=${encodeURIComponent(clean)}`;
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

    if (!isImage || file.size <= 300 * 1024) {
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
  return true;
}

export async function pushCloudPrintOrder(order, rawFile) {
  if (!order?.id) {
    throw new Error("Order ID missing hai.");
  }
  const shopKey = cleanShopKey(order.ownerPhone);
  const embeddedUrl =
    order.fileUrl && String(order.fileUrl).startsWith("data:")
      ? order.fileUrl
      : await fileToUploadDataUrl(rawFile);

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

  if (embeddedUrl) {
    const fileRes = await fetch(cloudUrl(`print_files/${safeId}.json`), {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(embeddedUrl),
      cache: "no-store",
    });
    if (!fileRes.ok) {
      throw new Error(`File upload error (${fileRes.status})`);
    }
  }

  const metaRes = await fetch(
    cloudUrl(`print_orders/${shopKey}/${safeId}.json`),
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(metaPayload),
      cache: "no-store",
    }
  );
  if (!metaRes.ok) {
    throw new Error(`Order upload error (${metaRes.status})`);
  }

  return metaPayload;
}

export async function fetchCloudOrderFile(orderId, ownerPhone) {
  if (!orderId) return "";
  try {
    const res = await fetch(
      cloudUrl(`print_files/${encodeURIComponent(orderId)}.json`),
      { cache: "no-store" }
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
      const res = await fetch(
        cloudUrl(
          `print_orders/${key}/${encodeURIComponent(orderId)}/fileUrl.json`
        ),
        { cache: "no-store" }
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
      fetch(cloudUrl(`print_orders/${shopKey}/${encodeURIComponent(cleanId)}.json`), {
        method: "DELETE",
        cache: "no-store",
      }).catch(() => null),
      fetch(cloudUrl(`print_orders/default/${encodeURIComponent(cleanId)}.json`), {
        method: "DELETE",
        cache: "no-store",
      }).catch(() => null),
      fetch(cloudUrl(`print_files/${encodeURIComponent(cleanId)}.json`), {
        method: "DELETE",
        cache: "no-store",
      }).catch(() => null),
      fetch(
        cloudUrl(
          `print_orders/${shopKey}/_deleted/${encodeURIComponent(cleanId)}.json`
        ),
        {
          method: "PUT",
          headers: { "Content-Type": "application/json" },
          body: "true",
          cache: "no-store",
        }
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
      fetch(cloudUrl(`print_orders/${shopKey}.json`), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resetNode),
        cache: "no-store",
      }).catch(() => null),
      fetch(cloudUrl("print_orders/default.json"), {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(resetNode),
        cache: "no-store",
      }).catch(() => null),
      ...orderIds.map((id) =>
        fetch(cloudUrl(`print_files/${encodeURIComponent(id)}.json`), {
          method: "DELETE",
          cache: "no-store",
        }).catch(() => null)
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

  const fetchAll = async () => {
    try {
      const collected = [];
      await Promise.all(
        keys.map(async (k) => {
          const res = await fetch(cloudUrl(`print_orders/${k}.json`), {
            cache: "no-store",
          });
          if (!res.ok) return;
          const json = await res.json();
          if (json && typeof json === "object") {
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
              collected.push({ ...v, cloudDocId });
            });
          }
        })
      );
      if (active) {
        onData(deduplicateOrders(collected));
      }
    } catch {
      // retry next cycle
    }
  };

  fetchAll();
  const timer = setInterval(fetchAll, 1500);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function pushCloudPlanRequest(req) {
  if (!req?.id) return null;
  const res = await fetch(
    cloudUrl(`plan_requests/${encodeURIComponent(req.id)}.json`),
    {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...req,
        createdAt: req.createdAt || Date.now(),
      }),
      cache: "no-store",
    }
  );
  if (!res.ok) throw new Error("Cloud plan request save fail hua.");
  return res.json();
}

export function subscribeCloudPlanRequests(onData) {
  if (typeof onData !== "function") return () => {};
  let active = true;
  const poll = async () => {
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
  const timer = setInterval(poll, 4000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function updateCloudPlanStatus(cloudDocId, status) {
  if (!cloudDocId) return null;
  const res = await fetch(
    cloudUrl(`plan_requests/${encodeURIComponent(cloudDocId)}.json`),
    {
      method: "PATCH",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ status }),
      cache: "no-store",
    }
  );
  return res.ok ? res.json() : null;
}
