const DB_URL = String(import.meta.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/\/+$/, "");
const API_KEY = String(import.meta.env.VITE_FIREBASE_API_KEY || "").trim();

const SIGN_IN_ENDPOINT = [
  "https://googleapis.com",
  "v1",
  "accounts:signInWithPassword",
].join("/");

const REFRESH_ENDPOINT = [
  "https://googleapis.com",
  "v1",
  "token",
].join("/");

const AUTH_SESSION_KEY = "afd_v5_fb_auth";
const MAX_INLINE_FILE_BYTES = 6 * 1024 * 1024;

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

function readAuthSession() {
  try {
    const raw = sessionStorage.getItem(AUTH_SESSION_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed?.idToken) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function isCloudEnabled() {
  return Boolean(DB_URL && /^https:\/\//i.test(DB_URL));
}

export function isFirebaseAuthConfigured() {
  return Boolean(API_KEY);
}

export function getCloudAuthSession() {
  return readAuthSession();
}

export function signOutCloudAdmin() {
  sessionStorage.removeItem(AUTH_SESSION_KEY);
}

export async function signInCloudAdmin(email, password) {
  if (!API_KEY) {
    throw new Error("VITE_FIREBASE_API_KEY set nahi hai.");
  }
  const url = `${SIGN_IN_ENDPOINT}?key=${encodeURIComponent(API_KEY)}`;
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      email: String(email || "").trim(),
      password: String(password || ""),
      returnSecureToken: true,
    }),
  });
  const data = await res.json();
  if (!res.ok || !data?.idToken) {
    throw new Error(data?.error?.message || "Invalid email ya password.");
  }
  const session = {
    idToken: data.idToken,
    refreshToken: data.refreshToken,
    email: data.email,
    localId: data.localId,
    expiresAt: Date.now() + (Number(data.expiresIn) || 3600) * 1000,
  };
  sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
  return session;
}

async function getValidIdToken() {
  const session = readAuthSession();
  if (!session) return "";
  if (session.expiresAt && Date.now() < session.expiresAt - 60000) {
    return session.idToken;
  }
  if (!API_KEY || !session.refreshToken) return "";
  try {
    const url = `${REFRESH_ENDPOINT}?key=${encodeURIComponent(API_KEY)}`;
    const res = await fetch(url, {
      method: "POST",
      headers: { "Content-Type": "application/x-www-form-urlencoded" },
      body: `grant_type=refresh_token&refresh_token=${encodeURIComponent(
        session.refreshToken
      )}`,
    });
    const data = await res.json();
    if (!res.ok || !data?.id_token) return "";
    const next = {
      ...session,
      idToken: data.id_token,
      refreshToken: data.refresh_token || session.refreshToken,
      expiresAt: Date.now() + (Number(data.expires_in) || 3600) * 1000,
    };
    sessionStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(next));
    return next.idToken;
  } catch {
    return "";
  }
}

async function buildAuthedUrl(path) {
  const token = await getValidIdToken();
  const base = `${DB_URL}/${path}.json`;
  return token ? `${base}?auth=${encodeURIComponent(token)}` : base;
}

function normalizeRows(data) {
  if (!data || typeof data !== "object") return [];
  return Object.entries(data)
    .map(([cloudDocId, val]) => ({
      ...val,
      cloudDocId,
    }))
    .sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
}

export async function pushCloudPrintOrder(order, rawFile) {
  if (!isCloudEnabled() || !order?.id) return null;
  const embeddedUrl =
    order.fileUrl && !String(order.fileUrl).startsWith("blob:")
      ? order.fileUrl
      : await readFileAsDataUrl(rawFile);

  const payload = {
    ...order,
    fileUrl: embeddedUrl || "",
    createdAt: order.createdAt || Date.now(),
  };

  const url = await buildAuthedUrl(`print_orders/${encodeURIComponent(order.id)}`);
  const res = await fetch(url, {
    method: "PUT",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload),
  });
  if (!res.ok) throw new Error("Cloud print order upload fail hua.");
  return res.json();
}

export async function deleteCloudPrintOrder(orderId) {
  if (!isCloudEnabled() || !orderId) return false;
  const token = await getValidIdToken();
  if (!token) return false;
  try {
    const url = `${DB_URL}/print_orders/${encodeURIComponent(
      orderId
    )}.json?auth=${encodeURIComponent(token)}`;
    const res = await fetch(url, { method: "DELETE" });
    return res.ok;
  } catch {
    return false;
  }
}

export function subscribeCloudPrintOrders(onData) {
  if (!isCloudEnabled() || typeof onData !== "function") return () => {};
  let active = true;
  let lastSignature = "";

  const poll = async () => {
    try {
      const token = await getValidIdToken();
      if (!token || !active) return;
      const url = `${DB_URL}/print_orders.json?auth=${encodeURIComponent(token)}`;
      const res = await fetch(url);
      if (!res.ok || !active) return;
      const rows = normalizeRows(await res.json());
      const sig = rows.map((r) => `${r.id}:${r.status}`).join("|");
      if (sig && sig !== lastSignature) {
        lastSignature = sig;
        onData(rows);
      }
    } catch {
      // network offline hone par agle cycle me retry hoga
    }
  };

  poll();
  const timer = setInterval(poll, 3000);
  return () => {
    active = false;
    clearInterval(timer);
  };
}

export async function pushCloudPlanRequest(req) {
  if (!isCloudEnabled() || !req?.id) return null;
  const url = await buildAuthedUrl(`plan_requests/${encodeURIComponent(req.id)}`);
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
  let lastSignature = "";

  const poll = async () => {
    try {
      const token = await getValidIdToken();
      if (!token || !active) return;
      const url = `${DB_URL}/plan_requests.json?auth=${encodeURIComponent(token)}`;
      const res = await fetch(url);
      if (!res.ok || !active) return;
      const rows = normalizeRows(await res.json());
      const sig = rows.map((r) => `${r.id}:${r.status}`).join("|");
      if (sig && sig !== lastSignature) {
        lastSignature = sig;
        onData(rows);
      }
    } catch {
      // ignore temporary network failure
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
  const token = await getValidIdToken();
  if (!token) return null;
  const url = `${DB_URL}/plan_requests/${encodeURIComponent(
    cloudDocId
  )}.json?auth=${encodeURIComponent(token)}`;
  const res = await fetch(url, {
    method: "PATCH",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ status }),
  });
  if (!res.ok) return null;
  return res.json();
}
