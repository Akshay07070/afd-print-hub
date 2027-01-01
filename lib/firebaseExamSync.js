const FALLBACK_DB_URL =
  "https://afdprinthub-default-rtdb.asia-southeast1.firebasedatabase.app";

export function resolveFirebaseDbUrl(rawUrl) {
  const cleaned = String(rawUrl || "")
    .trim()
    .replace(/^["']|["']$/g, "")
    .replace(/\/+$/, "");
  return cleaned && /^https:\/\//i.test(cleaned) ? cleaned : FALLBACK_DB_URL;
}

export async function syncPayloadToFirebase(
  payload,
  { dbUrl = process.env.VITE_FIREBASE_DB_URL, dbAuth = process.env.FIREBASE_DB_AUTH } = {}
) {
  const baseUrl = resolveFirebaseDbUrl(dbUrl);
  const auth = String(dbAuth || "").trim();
  const authSuffix = auth ? `?auth=${encodeURIComponent(auth)}` : "";

  try {
    // 1. Read existing exam_updates so manual admin posts & manual overrides are preserved
    let existingMap = {};
    const readRes = await fetch(`${baseUrl}/exam_updates.json${authSuffix}`, {
      cache: "no-store",
    });
    if (readRes.ok) {
      const json = await readRes.json();
      if (json && typeof json === "object") {
        existingMap = json;
      }
    } else if (readRes.status === 401 || readRes.status === 403) {
      return {
        synced: false,
        status: readRes.status,
        reason: "Firebase RTDB read/write requires FIREBASE_DB_AUTH or updated rules",
      };
    }

    const nextMap = {};
    // Preserve all manual admin records and manually overridden auto records
    for (const [key, val] of Object.entries(existingMap)) {
      if (!val || typeof val !== "object") continue;
      const isAuto = String(key).startsWith("auto-mh-") || Boolean(val.autoSynced);
      if (!isAuto || val.manualOverride) {
        nextMap[key] = val;
      }
    }

    // Add fresh auto-synced Maharashtra govt recruitment records
    for (const item of payload.items || []) {
      if (!item?.id || !item.title || !item.officialUrl) continue;
      if (nextMap[item.id]?.manualOverride) continue;
      nextMap[item.id] = item;
    }

    const writeRes = await fetch(`${baseUrl}/exam_updates.json${authSuffix}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(nextMap),
    });

    if (!writeRes.ok) {
      return {
        synced: false,
        status: writeRes.status,
        reason: `Firebase write returned HTTP ${writeRes.status}`,
      };
    }

    // Save sync metadata (best-effort)
    const meta = {
      generatedAt: payload.generatedAt,
      generatedAtMs: payload.generatedAtMs,
      generatedAtIST: payload.generatedAtIST,
      region: payload.region,
      sourcesChecked: payload.sourcesChecked,
      sourcesSucceeded: payload.sourcesSucceeded,
      totalItems: payload.totalItems,
      counts: payload.counts,
    };
    await fetch(`${baseUrl}/exam_sync_meta.json${authSuffix}`, {
      method: "PUT",
      headers: { "Content-Type": "application/json; charset=utf-8" },
      body: JSON.stringify(meta),
    }).catch(() => {});

    return {
      synced: true,
      status: writeRes.status,
      totalWritten: Object.keys(nextMap).length,
    };
  } catch (err) {
    return {
      synced: false,
      status: 0,
      reason: err?.message || "Firebase network error",
    };
  }
}
