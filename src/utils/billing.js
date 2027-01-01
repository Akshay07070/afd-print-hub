export const PAPER_SIZES = [
  { id: "A4", label: "A4", multiplier: 1 },
  { id: "Legal", label: "Legal", multiplier: 1.25 },
  { id: "A3", label: "A3", multiplier: 2 },
];

export function getPaperMultiplier(paperSize) {
  const found = PAPER_SIZES.find((p) => p.id === paperSize);
  return found ? found.multiplier : 1;
}

/**
 * Parses a page range string like "1-3, 5, 7-9" against totalPages.
 * Returns { valid: true, pages: number[], count: number } or { valid: false, error: string }.
 */
export function parsePageRange(rangeStr, totalPages) {
  const max = Math.max(1, Number(totalPages) || 1);
  const cleaned = String(rangeStr || "").trim();
  if (!cleaned || /^all$/i.test(cleaned)) {
    const pages = Array.from({ length: max }, (_, i) => i + 1);
    return { valid: true, pages, count: pages.length };
  }

  const chosen = new Set();
  const parts = cleaned.split(",");
  for (const rawPart of parts) {
    const part = rawPart.trim();
    if (!part) continue;
    const rangeMatch = part.match(/^(\d+)\s*-\s*(\d+)$/);
    if (rangeMatch) {
      const start = Number(rangeMatch[1]);
      const end = Number(rangeMatch[2]);
      if (start < 1 || end < 1 || start > end) {
        return { valid: false, error: `Invalid range "${part}".` };
      }
      if (end > max) {
        return {
          valid: false,
          error: `Page ${end} exceeds total pages (${max}).`,
        };
      }
      for (let p = start; p <= end; p += 1) chosen.add(p);
      continue;
    }
    if (/^\d+$/.test(part)) {
      const p = Number(part);
      if (p < 1 || p > max) {
        return {
          valid: false,
          error: `Page ${p} out of range (1–${max}).`,
        };
      }
      chosen.add(p);
      continue;
    }
    return { valid: false, error: `Invalid page syntax "${part}".` };
  }

  if (chosen.size === 0) {
    return { valid: false, error: "Kam se kam 1 valid page number likhein." };
  }

  const sorted = Array.from(chosen).sort((a, b) => a - b);
  return { valid: true, pages: sorted, count: sorted.length };
}

export function getBillableSheets(pageCount, sideMode = "single") {
  const safe = Math.max(1, Number(pageCount) || 1);
  return sideMode === "double" ? Math.ceil(safe / 2) : safe;
}

export function calculateFilePrintAmount({
  pages = 1,
  copies = 1,
  colorMode = "bw",
  sideMode = "single",
  paperSize = "A4",
  bwRate = 2,
  colorRate = 10,
}) {
  const unitRate =
    colorMode === "color"
      ? Math.max(1, Number(colorRate) || 10)
      : Math.max(1, Number(bwRate) || 2);
  const safeCopies = Math.max(1, Number(copies) || 1);
  const sheets = getBillableSheets(pages, sideMode);
  const multiplier = getPaperMultiplier(paperSize);
  return Math.round(sheets * safeCopies * unitRate * multiplier * 100) / 100;
}

export function calculateBatchPrintTotal(items = []) {
  return (
    Math.round(
      items.reduce((sum, item) => sum + (Number(item?.amount) || 0), 0) * 100
    ) / 100
  );
}
