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
      if (/^[#>]\s*/.test(line)) {
        const groupName = line.replace(/^[#>]\s*/, "").trim();
        return groupName ? { isGroup: true, name: groupName, count: "" } : null;
      }
      const parts = line.split(/[|:-]/);
      const name = String(parts[0] || "").trim();
      const count = String(parts.slice(1).join("-") || "-").trim();
      return name ? { name, count: count || "-" } : null;
    })
    .filter(Boolean);
}

export function rowsToTextarea(postRows) {
  if (!Array.isArray(postRows) || postRows.length === 0) return "";
  return postRows
    .map((r) => (r?.isGroup ? `# ${r.name}` : `${r.name} | ${r.count}`))
    .join("\n");
}

export function computeTotalPosts(postRows, fallbackText) {
  if (Array.isArray(postRows) && postRows.length > 0) {
    let sum = 0;
    let foundNum = false;
    postRows.forEach((r) => {
      if (r?.isGroup) return;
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

export function cleanSiteBaseUrl(rawBaseUrl = "") {
  const candidate =
    String(rawBaseUrl || "").trim() ||
    (typeof window !== "undefined" && window.location?.origin
      ? window.location.origin
      : "");
  if (!candidate) return "";
  try {
    const parsed = new URL(candidate);
    if (parsed.protocol !== "https:" && parsed.protocol !== "http:") return "";
    return parsed.origin;
  } catch {
    return "";
  }
}

export function buildWebsiteBhartiUrl(siteBaseUrl = "", postId = "") {
  const base = cleanSiteBaseUrl(siteBaseUrl);
  if (!base) return "";
  const cleanId = String(postId || "").trim();
  if (cleanId) {
    return `${base}/?bharti=${encodeURIComponent(cleanId)}`;
  }
  return `${base}/?view=bharti`;
}

export function buildWhatsAppText(targetList, activeDetail, siteBaseUrl = "") {
  const base = cleanSiteBaseUrl(siteBaseUrl);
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
    const shareLink =
      buildWebsiteBhartiUrl(base, activeDetail.id) ||
      activeDetail.applyUrl ||
      activeDetail.officialUrl;
    if (shareLink) {
      lines.push(`🌐 सविस्तर जाहिरात व अर्ज लिंक: ${shareLink}`);
    }
  } else {
    lines.push("*📢 ताज्या महाराष्ट्र व केंद्र शासन, बँकिंग, आर्मी/अग्निवीर व रेल्वे भरती अपडेट्स*");
    (targetList || []).slice(0, 8).forEach((item, i) => {
      const dt = item.lastDate ? ` (अंतिम: ${formatDateIN(item.lastDate)})` : "";
      const itemLink =
        buildWebsiteBhartiUrl(base, item.id) || item.officialUrl || "";
      lines.push(
        itemLink
          ? `${i + 1}. *${item.title}*${dt}\n🔗 ${itemLink}`
          : `${i + 1}. *${item.title}*${dt}`
      );
    });
    const portalLink = buildWebsiteBhartiUrl(base);
    if (portalLink) {
      lines.push(`\n🌐 सर्व ताज्या भरती अपडेट्स पहा:\n${portalLink}`);
    }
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

export function parseBhartiPostIdFromLocation(hash = "", search = "") {
  try {
    const params = new URLSearchParams(String(search || ""));
    const fromQuery = String(params.get("bharti") || "").trim();
    if (fromQuery) return fromQuery;
  } catch {
    // ignore invalid query string
  }
  return parseBhartiHashPostId(hash);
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

const POST_NAME_MATCHERS = [
  { re: /ssc\s*ऑफिसर|ssc\s+officer|short\s+service\s+commission|एसएससी\s*ऑफिसर/i, label: "SSC ऑफिसर (Short Service Commission)" },
  { re: /\bnda\b|एनडीए|राष्ट्रीय संरक्षण प्रबोधिनी/i, label: "NDA (राष्ट्रीय संरक्षण प्रबोधिनी)" },
  { re: /\bcds\b|सीडीएस|संयुक्त संरक्षण सेवा/i, label: "CDS (संयुक्त संरक्षण सेवा)" },
  { re: /afcat|एफकॅट/i, label: "AFCAT अधिकारी (Flying व Ground Duty)" },
  { re: /अग्निवीर|agniveer/i, label: "अग्निवीर (Agniveer)" },
  { re: /पॅरामेडिकल|paramedical/i, label: "पॅरामेडिकल स्टाफ (विविध पदे)" },
  { re: /प्रयोगशाळा\s*तंत्रज्ञ|लॅब\s*टेक|lab(?:oratory|oratary)?\s*tech/i, label: "प्रयोगशाळा तंत्रज्ञ (Lab Technician)" },
  { re: /वैद्यकीय\s*अधिकारी|medical\s*officer|डॉक्टर/i, label: "वैद्यकीय अधिकारी (Medical Officer)" },
  { re: /समुपदेशक|counsell?or/i, label: "समुपदेशक (Counsellor)" },
  { re: /स्टाफ\s*नर्स|परिचारिका|staff\s*nurse|\bgnm\b|\banm\b/i, label: "स्टाफ नर्स / परिचारिका" },
  { re: /पोलीस\s*पाटील|police\s*patil/i, label: "पोलीस पाटील" },
  { re: /कोतवाल|महसूल\s*सेवक|kotwal/i, label: "महसूल सेवक (कोतवाल)" },
  { re: /अशासकीय\s*सदस्य|non-government\s*member/i, label: "अशासकीय सदस्य" },
  { re: /तलाठी|talathi/i, label: "तलाठी" },
  { re: /ग्रामसेवक|gram\s*sevak/i, label: "ग्रामसेवक" },
  { re: /पोलीस\s*शिपाई|कॉन्स्टेबल|constable/i, label: "कॉन्स्टेबल / पोलीस शिपाई" },
  { re: /उपनिरीक्षक|sub[-\s]*inspector|\bpsi\b/i, label: "उपनिरीक्षक (Sub-Inspector)" },
  { re: /गट\s*डी|गट\s*ड|group[\s-]*d|स्तर\s*1|level[\s-]*1/i, label: "गट ड (Level-1 विविध पदे)" },
  { re: /\bntpc\b|एनटीपीसी/i, label: "RRB NTPC (विविध पदे)" },
  { re: /\balp\b|लोको\s*पायलट|loco\s*pilot/i, label: "सहायक लोको पायलट (ALP)" },
  { re: /प्रोजेक्ट\s*सायंटिस्ट|project\s*scientist/i, label: "प्रोजेक्ट सायंटिस्ट" },
  { re: /रिसर्च\s*सायंटिस्ट|research\s*scientist/i, label: "रिसर्च सायंटिस्ट" },
  { re: /ज्युनियर\s*रिसर्च\s*फेलो|\bjrf\b|junior\s*research\s*fellow/i, label: "ज्युनियर रिसर्च फेलो (JRF)" },
  { re: /प्रोजेक्ट\s*असोसिएट|project\s*associate/i, label: "प्रोजेक्ट असोसिएट" },
  { re: /अप्रेंटिस|apprentice|शिकाऊ\s*उमेदवार/i, label: "अप्रेंटिस / शिकाऊ उमेदवार" },
  { re: /इंटर्नशिप|intern(?:ship)?/i, label: "इंटर्नशिप (Internship)" },
  { re: /प्रशासकीय\s*अधिकारी|administrative\s*officer/i, label: "प्रशासकीय अधिकारी (Administrative Officer)" },
  { re: /लेखाधिकारी|accounts?\s*officer/i, label: "लेखाधिकारी (Accounts Officer)" },
  { re: /अंतर्गत\s*लोकपाल|internal\s*ombudsman/i, label: "अंतर्गत लोकपाल (Internal Ombudsman)" },
  { re: /मुख्य\s*डिजिटल\s*अधिकारी|chief\s*digital\s*officer/i, label: "मुख्य डिजिटल अधिकारी (CDO)" },
  { re: /मुख्य\s*हिंदी\s*अधिकारी|chief\s*hindi\s*officer/i, label: "मुख्य हिंदी अधिकारी" },
  { re: /कार्यकारी\s*सचिव|executive\s*secretary/i, label: "कार्यकारी सचिव" },
  { re: /प्रोफेसर|प्राध्यापक|professor/i, label: "प्रोफेसर / प्राध्यापक" },
  { re: /डेप्युटी\s*मॅनेजर|व्यवस्थापक|deputy\s*manager/i, label: "डेप्युटी मॅनेजर / व्यवस्थापक" },
  { re: /वरिष्ठ\s*विश्लेषक|senior\s*analyst/i, label: "अधिकारी (वरिष्ठ विश्लेषक श्रेणी)" },
  { re: /कनिष्ठ\s*अभियंता|junior\s*engineer|\bje\b/i, label: "कनिष्ठ अभियंता (Junior Engineer)" },
  { re: /सहायक\s*अभियंता|assistant\s*engineer/i, label: "सहायक अभियंता (Assistant Engineer)" },
  { re: /प्रोबेशनरी\s*ऑफिसर|probationary\s*officer|\bibps\s*po\b|\bsbi\s*po\b/i, label: "प्रोबेशनरी ऑफिसर (PO)" },
  { re: /लिपिक|clerk|कनिष्ठ\s*सहायक/i, label: "लिपिक / कनिष्ठ सहायक (Clerk)" },
  { re: /सहाय्यक|सहायक|assistant/i, label: "सहायक (Assistant)" },
  { re: /गट[\s-]*अ|group[\s-]*a/i, label: "गट-अ (Group-A) पदे" },
  { re: /गट[\s-]*ब|group[\s-]*b/i, label: "गट-ब (Group-B) पदे" },
  { re: /शिक्षक|शिक्षण\s*सेवक|teacher/i, label: "शिक्षक / शिक्षण सेवक" },
  { re: /अधिकारी\s*\(वित्त\)|officer\s*\(finance\)/i, label: "अधिकारी (वित्त / Finance)" },
];

export function deriveDisplayPostRows(item) {
  if (!item) return [];
  if (Array.isArray(item.postRows) && item.postRows.length > 0) {
    return item.postRows;
  }

  const combined = `${item.title || ""} ${item.originalTitle || ""}`;
  const matched = [];
  const seen = new Set();
  for (const rule of POST_NAME_MATCHERS) {
    if (rule.re.test(combined) && !seen.has(rule.label)) {
      seen.add(rule.label);
      matched.push(rule.label);
    }
  }

  const totalLabel = item.posts || "जाहिरातीनुसार";
  if (matched.length === 1) {
    return [{ name: matched[0], count: totalLabel }];
  }
  if (matched.length > 1) {
    return matched.slice(0, 8).map((name) => ({
      name,
      count: "जाहिरातीनुसार",
    }));
  }

  const dept = item.department || getMarathiCategoryLabel(item.category);
  const fallbackName =
    item.section === "Bharti"
      ? `${dept} — संबंधित विविध पदे`
      : `${dept} — ${getMarathiSectionLabel(item.section)}`;
  return [{ name: fallbackName, count: totalLabel }];
}

export function getOfficialDomainLabel(rawUrl) {
  if (!rawUrl) return "-";
  try {
    const u = new URL(String(rawUrl).trim());
    return u.hostname.replace(/^www\./i, "");
  } catch {
    return "-";
  }
}

export function getDocumentChecklistForCategory(category) {
  if (category === "Defence") {
    return [
      "पासपोर्ट साईझ रंगीत फोटो व सही (स्पष्ट पांढऱ्या पार्श्वभूमीवर)",
      "आधार कार्ड किंवा अधिकृत ओळखपत्र",
      "10वी / 12वी / पदवी गुणपत्रक व उत्तीर्ण प्रमाणपत्र",
      "अधिवास (Domicile) व जात प्रमाणपत्र (लागू असल्यास)",
      "NCC / खेळाडू / माजी सैनिक प्रमाणपत्र (लागू असल्यास)",
      "सक्रिय ई-मेल आयडी आणि मोबाईल क्रमांक",
    ];
  }
  if (category === "Banking") {
    return [
      "पासपोर्ट साईझ फोटो व काळ्या शाईने सही",
      "डाव्या अंगठ्याचा ठसा व हस्तलिखित घोषणापत्र (Handwritten Declaration)",
      "पदवी / अंतिम वर्षाचे गुणपत्रक व प्रमाणपत्र",
      "आधार कार्ड / पॅन कार्ड (अधिकृत ओळखपत्र)",
      "जात / OBC-NCL / EWS / दिव्यांग प्रमाणपत्र (लागू असल्यास)",
      "सक्रिय ई-मेल आयडी आणि मोबाईल क्रमांक",
    ];
  }
  return [
    "अलीकडील पासपोर्ट साईझ फोटो व सही (AFD Photo + Sign Merger ने तयार करा)",
    "आधार कार्ड / पॅन कार्ड / मतदार ओळखपत्र",
    "शैक्षणिक पात्रता प्रमाणपत्रे (10वी, 12वी, पदविका / पदवी गुणपत्रक)",
    "जात प्रमाणपत्र, नॉन-क्रिमीलेअर (NCL) किंवा EWS प्रमाणपत्र (लागू असल्यास)",
    "महाराष्ट्र अधिवास (Domicile) व जन्मदिनांक पुरावा (LC / दाखला)",
    "सक्रिय मोबाईल क्रमांक व ई-मेल आयडी",
  ];
}
