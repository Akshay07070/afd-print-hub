export const config = {
  api: {
    bodyParser: false,
  },
};

const FALLBACK_DB_URL =
  "https://afdprinthub-default-rtdb.asia-southeast1.firebasedatabase.app";

const envDb = String(process.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "");

const DB_URL =
  envDb && envDb.includes("afdprinthub") ? envDb : FALLBACK_DB_URL;

function readRawBody(req) {
  return new Promise((resolve, reject) => {
    const chunks = [];
    req.on("data", (chunk) => chunks.push(chunk));
    req.on("end", () => resolve(Buffer.concat(chunks)));
    req.on("error", reject);
  });
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,PUT,PATCH,DELETE,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const rawPath = String(req.query.path || "")
    .trim()
    .replace(/^\/+/, "");
  if (!rawPath || !rawPath.endsWith(".json") || rawPath.includes("..")) {
    return res.status(400).json({ error: "Invalid cloud path" });
  }

  const targetUrl = `${DB_URL}/${rawPath}`;
  const method = ["GET", "PUT", "PATCH", "DELETE"].includes(req.method)
    ? req.method
    : "GET";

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
    return res.status(502).json({
      error: err?.message || "Upstream Firebase request failed",
    });
  }
}
