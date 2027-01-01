import { fetchAllMaharashtraBharti } from "../lib/maharashtraBhartiFetcher.js";
import { syncPayloadToFirebase } from "../lib/firebaseExamSync.js";

const ALLOWED_ORIGIN = String(process.env.ALLOWED_ORIGIN || "").trim();
const CRON_SECRET = String(process.env.CRON_SECRET || "").trim();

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
  res.setHeader("Access-Control-Allow-Methods", "GET,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }
  if (req.method !== "GET") {
    return res.status(405).json({ error: "Method not allowed" });
  }

  const wantsRefresh = req.query?.refresh === "1" || req.query?.refresh === "true";
  const wantsSync = req.query?.sync === "1" || req.query?.sync === "true";

  if (wantsSync && CRON_SECRET) {
    const bearer = String(req.headers?.authorization || "").replace(/^Bearer\s+/i, "").trim();
    if (bearer !== CRON_SECRET) {
      return res.status(401).json({ error: "Unauthorized sync trigger" });
    }
  }

  try {
    // Bounded parallel fetch + Marathi translation tuned for Vercel serverless budget
    const payload = await fetchAllMaharashtraBharti({
      timeoutMs: 5000,
      concurrency: 20,
      includeAllDistricts: true,
      includeNational: true,
      serverlessFast: true,
      maxItems: 150,
      translateToMarathi: true,
      translateTimeoutMs: 2200,
    });

    let firebaseSync = null;
    if (wantsSync && payload.totalItems > 0) {
      firebaseSync = await syncPayloadToFirebase(payload);
    }

    if (wantsRefresh || wantsSync) {
      res.setHeader("Cache-Control", "no-store");
    } else {
      res.setHeader(
        "Cache-Control",
        "public, s-maxage=3600, stale-while-revalidate=21600"
      );
    }
    res.setHeader("Content-Type", "application/json; charset=utf-8");

    return res.status(200).json({
      ...payload,
      ...(firebaseSync ? { firebaseSync } : {}),
    });
  } catch (err) {
    return res.status(502).json({
      error: err?.message || "Failed to fetch Maharashtra government recruitment updates",
    });
  }
}
