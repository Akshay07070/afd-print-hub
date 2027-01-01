#!/usr/bin/env node
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { fetchAllMaharashtraBharti } from "../lib/maharashtraBhartiFetcher.js";
import { syncPayloadToFirebase } from "../lib/firebaseExamSync.js";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const ROOT_DIR = path.resolve(__dirname, "..");
const PUBLIC_OUTPUT_FILE = path.join(ROOT_DIR, "public", "data", "maharashtra-bharti.json");
const SRC_SNAPSHOT_FILE = path.join(
  ROOT_DIR,
  "src",
  "data",
  "maharashtraBhartiSnapshot.json"
);

async function main() {
  console.log(
    "🔄 Syncing daily Maharashtra, Central Govt, Banking, Army/Agniveer & Railway recruitment data..."
  );
  const payload = await fetchAllMaharashtraBharti({
    timeoutMs: 12000,
    concurrency: 12,
    includeAllDistricts: true,
    includeNational: true,
    maxItems: 150,
  });

  if (payload.totalItems === 0) {
    console.warn("⚠️ No live items fetched (possibly offline). Keeping previous snapshot.");
    process.exitCode = 1;
    return;
  }

  const serialized = `${JSON.stringify(payload, null, 2)}\n`;
  await mkdir(path.dirname(PUBLIC_OUTPUT_FILE), { recursive: true });
  await mkdir(path.dirname(SRC_SNAPSHOT_FILE), { recursive: true });
  await writeFile(PUBLIC_OUTPUT_FILE, serialized, "utf8");
  await writeFile(SRC_SNAPSHOT_FILE, serialized, "utf8");

  const cc = payload.categoryCounts || {};
  console.log(
    `✅ Saved ${payload.totalItems} updates (${payload.counts.bharti} Bharti, ${payload.counts.hallTicket} Hall Ticket, ${payload.counts.result} Results) from ${payload.sourcesSucceeded}/${payload.sourcesChecked} portals.`
  );
  console.log(
    `📊 Categories: Maharashtra=${cc.Maharashtra || 0}, Central=${cc.Central || 0}, Banking=${cc.Banking || 0}, Defence/Agniveer=${cc.Defence || 0}, Railway=${cc.Railway || 0}`
  );
  console.log(`🕒 Updated IST: ${payload.generatedAtIST}`);
  console.log(`📄 Snapshots: ${PUBLIC_OUTPUT_FILE} & ${SRC_SNAPSHOT_FILE}`);

  const fbResult = await syncPayloadToFirebase(payload);
  if (fbResult.synced) {
    console.log(`☁️ Synced ${fbResult.totalWritten} total items to Firebase RTDB.`);
  } else {
    console.log(`ℹ️ Firebase RTDB push skipped: ${fbResult.reason}`);
  }
}

main().catch((err) => {
  console.error("❌ Sync failed:", err);
  process.exitCode = 1;
});
