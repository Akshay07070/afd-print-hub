export const config = {
  api: {
    bodyParser: false,
  },
};

const FALLBACK_DB_URL =
  "https://afdprinthub-default-rtdb.asia-southeast1.firebasedatabase.app";

const ALLOWED_ROOTS = new Set([
  "print_orders",
  "print_files",
  "plan_requests",
  "exam_updates",
  "exam_sync_meta",
  "payment_orders",
  "shop_settings",
  "users",
]);

const MAX_BODY_BYTES = 6 * 1024 * 1024;

const envDb = String(process.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "");

const DB_URL =
  envDb && envDb.includes("afdprinthub") ? envDb : FALLBACK_DB_URL;

const ALLOWED_ORIGIN = String(process.env.ALLOWED_ORIGIN || "").trim();
const CLOUD_API_TOKEN = String(process.env.CLOUD_API_TOKEN || "").trim();
const FIREBASE_DB_AUTH = String(process.env.FIREBASE_DB_AUTH || "").trim();

function isAllowedPath(rawPath) {
  if (!rawPath || !rawPath.endsWith(".json")) return false;
  if (rawPath.includes("..") || rawPath.includes("//") || /[?#\\]/.test(rawPath)) {
    return false;
  }
  const root = rawPath.split("/")[0].replace(/\.json$/, "");
  return ALLOWED_ROOTS.has(root);
}

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    let total = 0;
    req.on("data", (chunk) => {
      total += chunk.length;
      if (total > MAX_BODY_BYTES) {
        reject(new Error("Payload too large"));
        req.destroy();
        return;
      }
      chunks.push(chunk);
    });
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export default async function handler(req, res) {
  const originHeader = req.headers?.origin || "";
  if (ALLOWED_ORIGIN) {
    if (originHeader === ALLOWED_ORIGIN) {
      res.setHeader("Access-Control-Allow-Origin", ALLOWED_ORIGIN);
    }
    res.setHeader("Vary", "Origin");
  } else {
    res.setHeader("Access-Control-Allow-Origin", originHeader || "*");
  }
  res.setHeader("Access-Control-Allow-Methods", "GET,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader(
    "Access-Control-Allow-Headers",
    "Content-Type, Authorization, X-Cloud-Token"
  );
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const rawPath = String(req.query.path || "")
    .trim()
    .replace(/^\/+/, "");
  if (!isAllowedPath(rawPath)) {
    return res.status(400).json({ error: "Invalid or disallowed cloud path" });
  }

  const method = ["GET", "PUT", "PATCH", "DELETE"].includes(req.method)
    ? req.method
    : "GET";

  // Enforce optional shared API token for write/delete operations when configured
  if (CLOUD_API_TOKEN && method !== "GET") {
    const bearer = String(req.headers?.authorization || "").replace(/^Bearer\s+/i, "");
    const headerToken = String(req.headers?.["x-cloud-token"] || bearer).trim();
    if (headerToken !== CLOUD_API_TOKEN) {
      return res.status(401).json({ error: "Unauthorized" });
    }
  }

  const authSuffix = FIREBASE_DB_AUTH
    ? `?auth=${encodeURIComponent(FIREBASE_DB_AUTH)}`
    : "";
  const targetUrl = `${DB_URL}/${rawPath}${authSuffix}`;

  try {
    const fetchOpts = { method };
    if (method === "PUT" || method === "PATCH") {
      const rawBuf = await readRawBody(req);
      fetchOpts.headers = { "Content-Type": "application/json; charset=utf-8" };
      fetchOpts.body = rawBuf;
    }

    const upstream = await fetch(targetUrl, fetchOpts);
    const text = await upstream.text();
    res.setHeader("Content-Type", "application/json; charset=utf-8");
    return res.status(upstream.status).send(text);
  } catch (err) {
    const status = err?.message === "Payload too large" ? 413 : 502;
    return res.status(status).json({
      error: err?.message || "Upstream Firebase request failed",
    });
  }
}
