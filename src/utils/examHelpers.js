export function formatDateIN(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || "-";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export function isSafeHttps(rawUrl) {
  if (!rawUrl) return false;
  try {
    const u = new URL(String(rawUrl).trim());
    return u.protocol === "https:" && Boolean(u.hostname);
  } catch {
    return false;
  }
}

export function parsePostRows(text) {
  return String(text || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean)
    .map((line) => {
      const parts = line.split(/[|:-]/);
      const name = String(parts[0] || "").trim();
      const count = String(parts.slice(1).join("-") || "-").trim();
      return name ? { name, count: count || "-" } : null;
    })
    .filter(Boolean);
}

export function rowsToTextarea(postRows) {
  if (!Array.isArray(postRows) || postRows.length === 0) return "";
  return postRows.map((r) => `${r.name} | ${r.count}`).join("\n");
}

export function computeTotalPosts(postRows, fallbackText) {
  if (Array.isArray(postRows) && postRows.length > 0) {
    let sum = 0;
    let foundNum = false;
    postRows.forEach((r) => {
      const digits = String(r.count || "").replace(/,/g, "").match(/\d+/);
      if (digits) {
        sum += Number(digits[0]) || 0;
        foundNum = true;
      }
    });
    if (foundNum && sum > 0) return sum.toLocaleString("en-IN");
  }
  return fallbackText || "अधिकृत सूचनेनुसार";
}

export function daysUntilDate(isoDate, nowMs = Date.now()) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return null;
  const target = new Date(`${isoDate}T23:59:59+05:30`).getTime();
  if (Number.isNaN(target)) return null;
  const diff = target - nowMs;
  if (diff < 0) return Math.floor(diff / (24 * 60 * 60 * 1000));
  return Math.ceil(diff / (24 * 60 * 60 * 1000));
}

export function isExpiredUpdate(row, nowMs = Date.now()) {
  const days = daysUntilDate(row?.lastDate, nowMs);
  return days !== null && days < 0;
}

export function isClosingSoonUpdate(row, withinDays = 7, nowMs = Date.now()) {
  const days = daysUntilDate(row?.lastDate, nowMs);
  return days !== null && days >= 0 && days <= withinDays;
}

export function buildWhatsAppText(targetList, activeDetail) {
  const lines = [];
  if (activeDetail) {
    lines.push(`*📢 ${activeDetail.title}*`);
    if (activeDetail.advtNo) lines.push(`जाहिरात क्र.: ${activeDetail.advtNo}`);
    if (activeDetail.posts) lines.push(`एकूण जागा: ${activeDetail.posts}`);
    if (activeDetail.qualification) {
      lines.push(`पात्रता: ${activeDetail.qualification}`);
    }
    if (activeDetail.ageLimit) {
      lines.push(`वयाची अट: ${activeDetail.ageLimit}`);
    }
    if (activeDetail.feeText) lines.push(`फी: ${activeDetail.feeText}`);
    if (activeDetail.lastDate) {
      lines.push(`शेवटची तारीख: ${formatDateIN(activeDetail.lastDate)}`);
    }
    lines.push(
      `अधिकृत लिंक: ${activeDetail.applyUrl || activeDetail.officialUrl}`
    );
  } else {
    lines.push("*📢 ताज्या महाराष्ट्र व केंद्र शासन, बँकिंग, आर्मी/अग्निवीर व रेल्वे भरती अपडेट्स*");
    (targetList || []).slice(0, 8).forEach((item, i) => {
      const dt = item.lastDate ? ` (अंतिम: ${formatDateIN(item.lastDate)})` : "";
      lines.push(`${i + 1}. *${item.title}*${dt}\n🔗 ${item.officialUrl}`);
    });
  }
  return lines.join("\n");
}

export function getMarathiTagLabel(tag) {
  const map = {
    Active: "अर्ज सुरू",
    "Closing Soon": "लवकरच बंद",
    "Last Day": "आज शेवटची तारीख",
    Extended: "मुदतवाढ",
    Expired: "मुदत संपली",
    Updated: "ताजी अपडेट",
  };
  return map[tag] || tag || "";
}

export function getMarathiSectionLabel(section) {
  const map = {
    Bharti: "भरती जाहिरात",
    HallTicket: "प्रवेशपत्र / वेळापत्रक",
    Result: "निकाल / निवड यादी",
  };
  return map[section] || section || "";
}

export function getMarathiCategoryLabel(category) {
  const map = {
    Maharashtra: "महाराष्ट्र शासन",
    Central: "केंद्र शासन",
    Banking: "बँकिंग",
    Defence: "आर्मी / अग्निवीर",
    Railway: "रेल्वे (RRB)",
  };
  return map[category] || category || "शासकीय भरती";
}

export function getDefaultAgeLimitForCategory(category) {
  const map = {
    Central: "खुला प्रवर्ग: 18 ते 30/35 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट",
    Banking: "खुला प्रवर्ग: 20 ते 28/30 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट",
    Defence: "17.5 ते 25 वर्षे (अग्निवीर: 17.5–21 वर्षे | पदानुसार अधिकृत जाहिरात पहा)",
    Railway: "खुला प्रवर्ग: 18 ते 33/36 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट",
    Maharashtra:
      "खुला प्रवर्ग: 18 ते 38 वर्षे | मागासवर्ग (SC/ST/OBC): 18 ते 43 वर्षे (5 वर्षे सूट)",
  };
  return map[category] || map.Maharashtra;
}

function normalizeTitleKey(title) {
  return String(title || "")
    .toLowerCase()
    .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
    .trim()
    .slice(0, 75);
}

export function mergeExamUpdateFeeds({
  cloudItems = [],
  liveItems = [],
  snapshotItems = [],
  fallbackItems = [],
  hiddenIds = new Set(),
  nowMs = Date.now(),
} = {}) {
  const hidden =
    hiddenIds instanceof Set ? hiddenIds : new Set(Array.isArray(hiddenIds) ? hiddenIds : []);
  const byId = new Map();
  const seenTitles = new Set();

  // Priority: cloud/admin items first, then live API, then daily static snapshot
  const orderedSources = [cloudItems, liveItems, snapshotItems];
  for (const list of orderedSources) {
    for (const item of list || []) {
      if (!item || !item.id || !item.title) continue;
      if (hidden.has(item.id)) continue;
      if (byId.has(item.id)) continue;
      const tKey = normalizeTitleKey(item.title);
      if (tKey && seenTitles.has(tKey)) continue;
      byId.set(item.id, item);
      if (tKey) seenTitles.add(tKey);
    }
  }

  // Only fall back to built-in defaults if no real feed items loaded
  if (byId.size === 0) {
    for (const item of fallbackItems || []) {
      if (!item || !item.id || !item.title || hidden.has(item.id)) continue;
      byId.set(item.id, item);
    }
  }

  const merged = Array.from(byId.values());
  const score = (row) => {
    let s = 0;
    const expired = isExpiredUpdate(row, nowMs);
    if (!expired) s += 1000;
    if (!row.autoSynced) s += 300; // Manual admin posts stay prominent
    if (isClosingSoonUpdate(row, 7, nowMs)) s += 180;
    if (
      row.subCategory === "StatePSU" ||
      row.subCategory === "CentralPSU" ||
      row.category === "Banking" ||
      row.category === "Defence" ||
      row.category === "Central" ||
      row.category === "Railway"
    ) {
      s += 60;
    }
    return s;
  };

  merged.sort((a, b) => {
    const diff = score(b) - score(a);
    if (diff !== 0) return diff;
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });

  return merged;
}

export function formatSyncStampIN(isoOrMs) {
  if (!isoOrMs) return "";
  const dt = new Date(isoOrMs);
  if (Number.isNaN(dt.getTime())) return String(isoOrMs);
  return new Intl.DateTimeFormat("en-IN", {
    timeZone: "Asia/Kolkata",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
    hour12: true,
  }).format(dt);
}

export function parseBhartiHashPostId(hash) {
  const raw = String(hash || "").trim();
  const match = raw.match(/^#(?:home|tools)\/bharti\/([^/?#]+)/i);
  if (!match || !match[1]) return "";
  try {
    return decodeURIComponent(match[1]);
  } catch {
    return match[1];
  }
}

export function paginateItems(list, page = 1, pageSize = 10) {
  const safeList = Array.isArray(list) ? list : [];
  const safeSize = Math.max(1, Number(pageSize) || 10);
  const totalItems = safeList.length;
  const totalPages = Math.max(1, Math.ceil(totalItems / safeSize));
  const safePage = Math.min(Math.max(1, Math.floor(Number(page) || 1)), totalPages);
  const sliceStart = (safePage - 1) * safeSize;
  const items = safeList.slice(sliceStart, sliceStart + safeSize);

  return {
    page: safePage,
    pageSize: safeSize,
    totalItems,
    totalPages,
    startIndex: totalItems === 0 ? 0 : sliceStart + 1,
    endIndex: totalItems === 0 ? 0 : sliceStart + items.length,
    hasPrev: safePage > 1,
    hasNext: safePage < totalPages,
    items,
  };
}

export function buildPageNumbers(currentPage, totalPages) {
  const total = Math.max(1, Math.floor(Number(totalPages) || 1));
  const current = Math.min(Math.max(1, Math.floor(Number(currentPage) || 1)), total);
  if (total <= 7) {
    return Array.from({ length: total }, (_, idx) => idx + 1);
  }
  const pages = [1];
  const left = Math.max(2, current - 1);
  const right = Math.min(total - 1, current + 1);
  if (left > 2) pages.push("...");
  for (let p = left; p <= right; p += 1) {
    pages.push(p);
  }
  if (right < total - 1) pages.push("...");
  pages.push(total);
  return pages;
}
