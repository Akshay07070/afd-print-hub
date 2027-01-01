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
    if (activeDetail.feeText) lines.push(`फी: ${activeDetail.feeText}`);
    if (activeDetail.lastDate) {
      lines.push(`शेवटची तारीख: ${formatDateIN(activeDetail.lastDate)}`);
    }
    lines.push(
      `अधिकृत लिंक: ${activeDetail.applyUrl || activeDetail.officialUrl}`
    );
  } else {
    lines.push("*📢 ताज्या भरती, प्रवेशपत्र व निकाल अपडेट्स*");
    (targetList || []).slice(0, 8).forEach((item, i) => {
      const dt = item.lastDate ? ` (अंतिम: ${formatDateIN(item.lastDate)})` : "";
      lines.push(`${i + 1}. *${item.title}*${dt}\n🔗 ${item.officialUrl}`);
    });
  }
  return lines.join("\n");
}
