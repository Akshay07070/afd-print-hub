import crypto from "node:crypto";

const DEFAULT_USER_AGENT =
  "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36";

const MONTHS_MAP = {
  jan: "01",
  january: "01",
  feb: "02",
  february: "02",
  mar: "03",
  march: "03",
  apr: "04",
  april: "04",
  may: "05",
  jun: "06",
  june: "06",
  jul: "07",
  july: "07",
  aug: "08",
  august: "08",
  sep: "09",
  sept: "09",
  september: "09",
  oct: "10",
  october: "10",
  nov: "11",
  november: "11",
  dec: "12",
  december: "12",
};

// Official Maharashtra State Agencies & PSUs
export const STATE_AGENCY_SOURCES = [
  {
    id: "mahadiscom",
    parser: "mahadiscom",
    name: "महावितरण (MSEDCL)",
    department: "Maharashtra State Electricity Distribution Co. Ltd.",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    url: "https://www.mahadiscom.in/en/recruitment-career-options/",
    officialUrl: "https://www.mahadiscom.in/en/recruitment-career-options/",
  },
  {
    id: "mahagenco",
    parser: "mahagenco",
    name: "महानिर्मिती (MAHAGENCO)",
    department: "Maharashtra State Power Generation Co. Ltd.",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    url: "https://www.mahagenco.in/career-advertisement",
    officialUrl: "https://www.mahagenco.in/career-advertisement",
  },
  {
    id: "mmrda",
    parser: "mmrda",
    name: "MMRDA मुंबई",
    department: "Mumbai Metropolitan Region Development Authority",
    subCategory: "StatePSU",
    location: "मुंबई, महाराष्ट्र",
    url: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
    officialUrl: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
  },
  {
    id: "nhm-mh",
    parser: "s3waas",
    name: "NHM महाराष्ट्र (आरोग्य अभियान)",
    department: "National Health Mission Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    url: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
    officialUrl: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
  },
];

// Official Maharashtra District Collector / Zilla Parishad S3WaaS Recruitment Portals
export const DISTRICT_S3WAAS_SOURCES = [
  { id: "dist-nagpur", name: "नागपूर जिल्हा (Nagpur)", location: "नागपूर, महाराष्ट्र", url: "https://nagpur.gov.in/notice_category/recruitment/" },
  { id: "dist-pune", name: "पुणे जिल्हा (Pune)", location: "पुणे, महाराष्ट्र", url: "https://pune.gov.in/notice_category/recruitment/" },
  { id: "dist-thane", name: "ठाणे जिल्हा (Thane)", location: "ठाणे, महाराष्ट्र", url: "https://thane.nic.in/notice_category/recruitment/" },
  { id: "dist-mumbaicity", name: "मुंबई शहर (Mumbai City)", location: "मुंबई, महाराष्ट्र", url: "https://mumbaicity.gov.in/notice_category/recruitment/" },
  { id: "dist-mumbaisuburban", name: "मुंबई उपनगर (Mumbai Suburban)", location: "मुंबई, महाराष्ट्र", url: "https://mumbaisuburban.gov.in/notice_category/recruitment/" },
  { id: "dist-sambhajinagar", name: "छ. संभाजीनगर जिल्हा", location: "छ. संभाजीनगर, महाराष्ट्र", url: "https://chhatrapatisambhajinagar.maharashtra.gov.in/en/notice_category/recruitment/" },
  { id: "dist-ahilyanagar", name: "अहिल्यानगर जिल्हा", location: "अहिल्यानगर, महाराष्ट्र", url: "https://ahilyanagar.maharashtra.gov.in/en/notice_category/recruitment-en/" },
  { id: "dist-nashik", name: "नाशिक जिल्हा (Nashik)", location: "नाशिक, महाराष्ट्र", url: "https://nashik.gov.in/notice_category/recruitment-en/" },
  { id: "dist-dharashiv", name: "धाराशिव जिल्हा (Dharashiv)", location: "धाराशिव, महाराष्ट्र", url: "https://dharashiv.maharashtra.gov.in/notice_category/recruitment/" },
  { id: "dist-solapur", name: "सोलापूर जिल्हा (Solapur)", location: "सोलापूर, महाराष्ट्र", url: "https://solapur.gov.in/notice_category/recruitment/" },
  { id: "dist-jalgaon", name: "जळगाव जिल्हा (Jalgaon)", location: "जळगाव, महाराष्ट्र", url: "https://jalgaon.gov.in/notice_category/recruitment/" },
  { id: "dist-amravati", name: "अमरावती जिल्हा (Amravati)", location: "अमरावती, महाराष्ट्र", url: "https://amravati.gov.in/notice_category/recruitment/" },
  { id: "dist-raigad", name: "रायगड जिल्हा (Raigad)", location: "रायगड, महाराष्ट्र", url: "https://raigad.gov.in/notice_category/recruitment/" },
  { id: "dist-kolhapur", name: "कोल्हापूर जिल्हा (Kolhapur)", location: "कोल्हापूर, महाराष्ट्र", url: "https://kolhapur.gov.in/notice_category/recruitment/" },
  { id: "dist-sangli", name: "सांगली जिल्हा (Sangli)", location: "सांगली, महाराष्ट्र", url: "https://sangli.gov.in/en/notice_category/recruitment/" },
  { id: "dist-nanded", name: "नांदेड जिल्हा (Nanded)", location: "नांदेड, महाराष्ट्र", url: "https://nanded.gov.in/notice_category/recruitment/" },
  { id: "dist-latur", name: "लातूर जिल्हा (Latur)", location: "लातूर, महाराष्ट्र", url: "https://latur.gov.in/notice_category/recruitment/" },
  { id: "dist-palghar", name: "पालघर जिल्हा (Palghar)", location: "पालघर, महाराष्ट्र", url: "https://palghar.gov.in/notice_category/recruitment/" },
  { id: "dist-bhandara", name: "भंडारा जिल्हा (Bhandara)", location: "भंडारा, महाराष्ट्र", url: "https://bhandara.gov.in/notice_category/recruitment/" },
  { id: "dist-gadchiroli", name: "गडचिरोली जिल्हा (Gadchiroli)", location: "गडचिरोली, महाराष्ट्र", url: "https://gadchiroli.gov.in/notice_category/recruitment/" },
  { id: "dist-buldhana", name: "बुलढाणा जिल्हा (Buldhana)", location: "बुलढाणा, महाराष्ट्र", url: "https://buldhana.nic.in/notice_category/recruitment/" },
  { id: "dist-beed", name: "बीड जिल्हा (Beed)", location: "बीड, महाराष्ट्र", url: "https://beed.gov.in/notice_category/recruitment/" },
  { id: "dist-washim", name: "वाशिम जिल्हा (Washim)", location: "वाशिम, महाराष्ट्र", url: "https://washim.gov.in/notice_category/recruitment/" },
  { id: "dist-yavatmal", name: "यवतमाळ जिल्हा (Yavatmal)", location: "यवतमाळ, महाराष्ट्र", url: "https://yavatmal.gov.in/notice_category/recruitment/" },
  { id: "dist-jalna", name: "जालना जिल्हा (Jalna)", location: "जालना, महाराष्ट्र", url: "https://jalna.gov.in/notice_category/recruitment/" },
  { id: "dist-gondia", name: "गोंदिया जिल्हा (Gondia)", location: "गोंदिया, महाराष्ट्र", url: "https://gondia.gov.in/notice_category/recruitment/" },
  { id: "dist-hingoli", name: "हिंगोली जिल्हा (Hingoli)", location: "हिंगोली, महाराष्ट्र", url: "https://hingoli.nic.in/notice_category/recruitment/" },
  { id: "dist-akola", name: "अकोला जिल्हा (Akola)", location: "अकोला, महाराष्ट्र", url: "https://akola.gov.in/notice_category/recruitment/" },
  { id: "dist-parbhani", name: "परभणी जिल्हा (Parbhani)", location: "परभणी, महाराष्ट्र", url: "https://parbhani.gov.in/notice_category/recruitment/" },
  { id: "dist-wardha", name: "वर्धा जिल्हा (Wardha)", location: "वर्धा, महाराष्ट्र", url: "https://wardha.gov.in/notice_category/recruitment/" },
  { id: "dist-dhule", name: "धुळे जिल्हा (Dhule)", location: "धुळे, महाराष्ट्र", url: "https://dhule.gov.in/notice_category/recruitment/" },
  { id: "dist-nandurbar", name: "नंदुरबार जिल्हा (Nandurbar)", location: "नंदुरबार, महाराष्ट्र", url: "https://nandurbar.gov.in/notice_category/recruitment/" },
  { id: "dist-sindhudurg", name: "सिंधुदुर्ग जिल्हा (Sindhudurg)", location: "सिंधुदुर्ग, महाराष्ट्र", url: "https://sindhudurg.nic.in/notice_category/recruitment/" },
  { id: "dist-ratnagiri", name: "रत्नागिरी जिल्हा (Ratnagiri)", location: "रत्नागिरी, महाराष्ट्र", url: "https://ratnagiri.gov.in/notice_category/recruitment/" },
].map((d) => ({
  ...d,
  parser: "s3waas",
  department: `${d.name} अधिकृत संकेतस्थळ`,
  subCategory: "District",
  officialUrl: d.url,
}));

// Strictly filtered Marathi & English RSS alerts for major statewide Maharashtra exams
// (MPSC, Police Bharti, MahaTransco, MSRTC, Talathi, Arogya Vibhag, Bombay HC, CET Cell)
export const STATE_EXAM_RSS_SOURCES = [
  {
    id: "rss-mh-mr",
    parser: "rss",
    name: "महाराष्ट्र राज्य भरती अलर्ट (मराठी)",
    department: "महाराष्ट्र शासन राज्यस्तरीय परीक्षा व भरती",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    url: "https://news.google.com/rss/search?q=%E0%A4%AE%E0%A4%B9%E0%A4%BE%E0%A4%B0%E0%A4%BE%E0%A4%B7%E0%A5%8D%E0%A4%9F%E0%A5%8D%E0%A4%B0+%E0%A4%B6%E0%A4%BE%E0%A4%B8%E0%A4%A8+%E0%A4%AD%E0%A4%B0%E0%A4%A4%E0%A5%80+OR+MPSC+%E0%A4%AD%E0%A4%B0%E0%A4%A4%E0%A5%80+OR+%E0%A4%AA%E0%A5%8B%E0%A4%B2%E0%A5%80%E0%A4%B8+%E0%A4%AD%E0%A4%B0%E0%A4%A4%E0%A5%80+OR+MSRTC+%E0%A4%AD%E0%A4%B0%E0%A4%A4%E0%A5%80+OR+%E0%A4%AE%E0%A4%B9%E0%A4%BE%E0%A4%AA%E0%A4%BE%E0%A4%B0%E0%A5%87%E0%A4%B7%E0%A4%A3+when:14d&hl=mr&gl=IN&ceid=IN:mr",
    officialUrl: "https://mpsc.gov.in",
  },
  {
    id: "rss-mh-en",
    parser: "rss",
    name: "Maharashtra Govt Exam & Bharti Alert",
    department: "Maharashtra State Recruitment Updates",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    url: "https://news.google.com/rss/search?q=(MPSC+OR+MAHATRANSCO+OR+MAHADISCOM+OR+MAHAGENCO+OR+%22Maharashtra+Police+Bharti%22+OR+%22Bombay+High+Court%22+OR+MSRTC+OR+%22Arogya+Vibhag%22)+(recruitment+OR+notification+OR+admit+card+OR+result+OR+exam+date)+when:14d&hl=en-IN&gl=IN&ceid=IN:en",
    officialUrl: "https://mpsc.gov.in",
  },
];

// Official Maharashtra portal directory mapped to keywords for RSS alerts
const OFFICIAL_PORTAL_MAP = [
  {
    re: /\bmpsc\b|राज्यसेवा|संयुक्त पूर्व|महाराष्ट्र लोकसेवा/i,
    sourceName: "MPSC (महाराष्ट्र लोकसेवा आयोग)",
    officialUrl: "https://mpsc.gov.in",
    applyUrl: "https://mpsconline.gov.in",
  },
  {
    re: /\bmahatransco\b|\bmsetcl\b|महापारेषण/i,
    sourceName: "महापारेषण (MAHATRANSCO)",
    officialUrl: "https://www.mahatransco.in",
    applyUrl: "https://www.mahatransco.in",
  },
  {
    re: /\bmahadiscom\b|\bmsedcl\b|महावितरण/i,
    sourceName: "महावितरण (MSEDCL)",
    officialUrl: "https://www.mahadiscom.in/en/recruitment-career-options/",
    applyUrl: "https://www.mahadiscom.in/en/recruitment-career-options/",
  },
  {
    re: /\bmahagenco\b|\bmspgcl\b|महानिर्मिती/i,
    sourceName: "महानिर्मिती (MAHAGENCO)",
    officialUrl: "https://www.mahagenco.in/career-advertisement",
    applyUrl: "https://www.mahagenco.in/career-advertisement",
  },
  {
    re: /\bmsrtc\b|एसटी महामंडळ|राज्य परिवहन/i,
    sourceName: "MSRTC (महाराष्ट्र राज्य परिवहन)",
    officialUrl: "https://msrtc.maharashtra.gov.in",
    applyUrl: "https://msrtc.maharashtra.gov.in",
  },
  {
    re: /police bharti|पोलीस भरती|mahapolice|कॉन्स्टेबल|पोलीस शिपाई/i,
    sourceName: "महाराष्ट्र पोलीस भरती",
    officialUrl: "https://www.mahapolice.gov.in/police-recruitment/",
    applyUrl: "https://www.mahapolice.gov.in/police-recruitment/",
  },
  {
    re: /bombay high court|मुंबई उच्च न्यायालय|उच्च न्यायालयात/i,
    sourceName: "मुंबई उच्च न्यायालय (Bombay HC)",
    officialUrl: "https://bombayhighcourt.nic.in",
    applyUrl: "https://bombayhighcourt.nic.in",
  },
  {
    re: /arogya|आरोग्य विभाग|डॉक्टर|medical officer|\bnhm\b|\bdmer\b/i,
    sourceName: "महाराष्ट्र आरोग्य विभाग / NHM",
    officialUrl: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
    applyUrl: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
  },
  {
    re: /cet cell|mahacet|mht-?cet/i,
    sourceName: "State CET Cell महाराष्ट्र",
    officialUrl: "https://cetcell.mahacet.org",
    applyUrl: "https://cetcell.mahacet.org",
  },
  {
    re: /mmrda|mmmocl|मेट्रो/i,
    sourceName: "MMRDA मुंबई",
    officialUrl: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
    applyUrl: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
  },
  {
    re: /\bbmc\b|\bmcgm\b|बृहन्मुंबई महानगरपालिका/i,
    sourceName: "BMC मुंबई महानगरपालिका",
    officialUrl: "https://portal.mcgm.gov.in",
    applyUrl: "https://portal.mcgm.gov.in",
  },
  {
    re: /zilla parishad|\bzp\b|जिल्हा परिषद|talathi|तलाठी|kotwal|कोतवाल/i,
    sourceName: "महाराष्ट्र शासन (ZP / महसूल भरती)",
    officialUrl: "https://maharashtra.gov.in",
    applyUrl: "https://maharashtra.gov.in",
  },
];

export function decodeHtmlEntities(input) {
  return String(input || "")
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1")
    .replace(/&#x([0-9a-fA-F]+);/g, (_, hex) => {
      const code = Number.parseInt(hex, 16);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&#(\d+);/g, (_, dec) => {
      const code = Number.parseInt(dec, 10);
      return Number.isFinite(code) ? String.fromCodePoint(code) : "";
    })
    .replace(/&amp;/gi, "&")
    .replace(/&lt;/gi, "<")
    .replace(/&gt;/gi, ">")
    .replace(/&quot;/gi, '"')
    .replace(/&apos;/gi, "'")
    .replace(/&nbsp;/gi, " ")
    .replace(/&ndash;/gi, "–")
    .replace(/&mdash;/gi, "—")
    .replace(/&rsquo;/gi, "'")
    .replace(/&lsquo;/gi, "'")
    .replace(/&rdquo;/gi, '"')
    .replace(/&ldquo;/gi, '"');
}

export function stripHtml(input) {
  return decodeHtmlEntities(String(input || "").replace(/<[^>]+>/g, " "))
    .replace(/\s+/g, " ")
    .trim();
}

export function toSafeHttpsUrl(rawUrl, baseUrl = "") {
  if (!rawUrl) return "";
  try {
    const cleaned = String(rawUrl).trim().replace(/\s+/g, "%20");
    const resolved = baseUrl ? new URL(cleaned, baseUrl) : new URL(cleaned);
    if (resolved.protocol === "http:") {
      resolved.protocol = "https:";
    }
    if (resolved.protocol !== "https:" || !resolved.hostname) return "";
    return resolved.href;
  } catch {
    return "";
  }
}

export function formatIsoDateIST(dateObj) {
  const dt = dateObj instanceof Date ? dateObj : new Date(dateObj);
  if (Number.isNaN(dt.getTime())) return "";
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Kolkata",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(dt);
  const y = parts.find((p) => p.type === "year")?.value;
  const m = parts.find((p) => p.type === "month")?.value;
  const d = parts.find((p) => p.type === "day")?.value;
  return y && m && d ? `${y}-${m}-${d}` : "";
}

export function formatDateTimeIST(ms = Date.now()) {
  const dt = new Date(ms);
  if (Number.isNaN(dt.getTime())) return "";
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

export function parseIndianDateToIso(raw) {
  const text = stripHtml(raw);
  if (!text) return "";

  // YYYY-MM-DD
  let m = text.match(/\b(20\d{2})[-/.](\d{1,2})[-/.](\d{1,2})\b/);
  if (m) {
    const [, y, mo, d] = m;
    const moNum = Number(mo);
    const dNum = Number(d);
    if (moNum >= 1 && moNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${y}-${String(moNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
    }
  }

  // DD/MM/YYYY or DD-MM-YYYY or DD.MM.YYYY
  m = text.match(/\b(\d{1,2})[-/.](\d{1,2})[-/.](20\d{2})\b/);
  if (m) {
    const [, d, mo, y] = m;
    const moNum = Number(mo);
    const dNum = Number(d);
    if (moNum >= 1 && moNum <= 12 && dNum >= 1 && dNum <= 31) {
      return `${y}-${String(moNum).padStart(2, "0")}-${String(dNum).padStart(2, "0")}`;
    }
  }

  // Month DD, YYYY (e.g., December 18, 2026)
  m = text.match(/\b([A-Za-z]+)\s+(\d{1,2}),?\s+(20\d{2})\b/);
  if (m) {
    const mo = MONTHS_MAP[m[1].toLowerCase()];
    const dNum = Number(m[2]);
    if (mo && dNum >= 1 && dNum <= 31) {
      return `${m[3]}-${mo}-${String(dNum).padStart(2, "0")}`;
    }
  }

  // DD Month YYYY or DD-Mon-YYYY (e.g., 30-Jan-2027)
  m = text.match(/\b(\d{1,2})[\s-]+([A-Za-z]+)[\s,-]+(20\d{2})\b/);
  if (m) {
    const mo = MONTHS_MAP[m[2].toLowerCase()];
    const dNum = Number(m[1]);
    if (mo && dNum >= 1 && dNum <= 31) {
      return `${m[3]}-${mo}-${String(dNum).padStart(2, "0")}`;
    }
  }

  // RFC-2822 / ISO timestamp (e.g., RSS pubDate)
  const parsed = Date.parse(text);
  if (!Number.isNaN(parsed)) {
    return formatIsoDateIST(parsed);
  }

  return "";
}

export function extractAdvtNo(text) {
  const s = String(text || "");
  const patterns = [
    /(?:MSEBHCL|MSEDCL|MSPGCL|MSETCL|MPSC|Advt\.?|Advertisement|Public\s+Notice|Notification|जाहिरात)\s*(?:No\.?|क्र\.?)?\s*[:#-]?\s*([A-Z0-9]{1,8}\s*\/\s*20\d{2}(?:\s*(?:to|&|-)\s*[A-Z0-9]{1,8}\s*\/\s*20\d{2})?)/i,
    /\b(?:Advt\.?\s*No\.?|CEN\s*No\.?|जाहिरात\s*क्र\.?)\s*[:#-]?\s*([A-Za-z0-9/._-]{3,28})/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m && m[1]) {
      return m[1].replace(/\s+/g, " ").trim();
    }
  }
  return "";
}

const DEVANAGARI_DIGITS = "०१२३४५६७८९";

function normalizeDigits(str) {
  return String(str || "").replace(/[०-९]/g, (ch) => {
    const idx = DEVANAGARI_DIGITS.indexOf(ch);
    return idx >= 0 ? String(idx) : ch;
  });
}

export function extractPostCount(text) {
  const s = normalizeDigits(text);
  const m1 = s.match(
    /(?:^|[^\d])(\d{1,3}(?:,\d{2,3})+|\d{1,6})\s*(?:\+?\s*)?(?:posts?\b|vacanc(?:y|ies)\b|seats?\b|पदे|पदांची|पदांसाठी|जागा|जागांवर|जागांसाठी|डॉक्टरांची|वाहन\s*चालक)/i
  );
  if (m1) return m1[1];

  const m2 = s.match(/(?:^|[^\d])(\d{1,3})\s*(?:हजार|thousand\b)/i);
  if (m2) return `${m2[1]},000+`;

  return "";
}

export function extractApplyUrlFromText(text) {
  const m = String(text || "").match(/https?:\/\/[^\s<>"')]+/i);
  if (!m) return "";
  return toSafeHttpsUrl(m[0].replace(/[.,;]+$/, ""));
}

export function detectSection(title, desc = "") {
  const hay = `${title || ""} ${desc || ""}`.toLowerCase();
  if (
    /admit\s*card|hall\s*ticket|प्रवेशपत्र|call\s*letter|city\s*slip|exam\s*date|exam\s*schedule|timetable|वेळापत्रक|interview\s*schedule|written\s*exam|examination\s+for.*held\s+on|to\s+be\s+held\s+on|schedule\s+for/i.test(
      hay
    )
  ) {
    return "HallTicket";
  }
  if (
    /\bresult\b|\bresults\b|निकाल|merit\s*list|selection\s*list|select\s*list|waiting\s*list|eligible\s*(?:&|and|\/)?\s*(?:non[\s-]*eligible|ineligible)\s*list|list\s+of\s+eligible|provisional\s+list|final\s+(?:selection|merit|list)|cut[\s-]*off|answer\s*key|document\s+verification|गुणयादी|निवड\s*यादी|प्रतीक्षा\s*यादी|पात्र[\s/-]*अपात्र/i.test(
      hay
    )
  ) {
    return "Result";
  }
  return "Bharti";
}

export function isRelevantOfficialNotice(title, desc = "", sourceType = "s3waas") {
  const hay = `${title || ""} ${desc || ""}`.trim();
  if (hay.length < 10) return false;

  // Reject non-recruitment administrative notices that occasionally appear in district boards
  const blocked =
    /fair\s*price\s*shop|ration\s*shop|aaple\s*sarkar.*service\s*centre|seva\s*kendra.*licen|allocation\s+of\s+works|dpdc\/scp\s+scheme|e-?tender|\btender\b|quotation|auction|immovable\s+propert|annual\s+property|annexure-?a|persons\s+with\s+disabilities.*publishing|citizen\s+charter|electoral\s+roll|voter\s+list|swachh|smart\s+meter|solar\s+pump|empanelment\s+of\s+agency/i;
  if (blocked.test(hay)) return false;

  if (sourceType === "mahadiscom") {
    return /advt|advertisement|recruitment|exam|examination|proficiency|result|selection|select\s*list|waiting\s*list|apprentice|trainee|verification|interview|bharti|cadre|post\s+of|जाहिरात|भरती|परीक्षा|निकाल/i.test(
      hay
    );
  }

  return true;
}

export function isRelevantRssAlert(title, sourcePublisher = "") {
  const hay = `${title || ""} ${sourcePublisher || ""}`.trim();
  if (hay.length < 15) return false;

  // Hard block crime, scams, practice papers, cabinet/political roundups, and social media noise
  const blocked =
    /\bscam\b|\bfraud\b|cyber\s*fraud|siphoned|बनावट|बडतर्फ|dismissed|suspended|arrested|\barrest\b|murder|accident|suicide|protest|morcha|आंदोलन|घोटाळा|फसवणूक|लाच|\bbribe\b|duty\s*meet|instagram|facebook|youtube|reels|viral|cricket|ipl|bollywood|weather|rain\s*alert|stock\s*market|share\s*price|सराव\s*पेपर|practice\s*paper|mock\s*test|question\s*paper|model\s*paper|पेपरफुटी|paper\s*leak|चौकशी\s*आयोग|नाराजी|मंत्रिमंडळाचे.*निर्णय|cabinet\s*decision|plans\s+upsc-style|रखडणार/i;
  if (blocked.test(hay)) return false;

  const hasMaharashtraEntity =
    /maharashtra|महाराष्ट्र|\bmpsc\b|mahatransco|महापारेषण|mahadiscom|महावितरण|mahagenco|महानिर्मिती|\bmsrtc\b|एसटी महामंडळ|परिवहन\s*विभाग|मोटार\s*वाहन\s*विभाग|police\s*bharti|पोलीस\s*भरती|arogya\s*vibhag|आरोग्य\s*विभाग|talathi|तलाठी|zilla\s*parishad|जिल्हा\s*परिषद|bombay\s*high\s*court|उच्च\s*न्यायालय|\bmahacet\b|cet\s*cell|\bmmrda\b|\bbmc\b|saralseva|सरळसेवा|राज्यसेवा|kotwal|कोतवाल|vanrakshak|वनरक्षक|anganwadi|अंगणवाडी/i.test(
      hay
    );
  if (!hasMaharashtraEntity) return false;

  const hasRecruitmentAction =
    /bharti|भरती|recruitment|vacancy|vacancies|notification|जाहिरात|admit\s*card|hall\s*ticket|प्रवेशपत्र|\bresult\b|निकाल|exam\s*date|exam\s*schedule|timetable|वेळापत्रक|mega\s*bharti|मेगा\s*भरती|\bposts?\b|पदांची|पदांसाठी|पदे|merit\s*list|cut[\s-]*off|answer\s*key|apply\s*online/i.test(
      hay
    );
  return hasRecruitmentAction;
}

export function mapOfficialPortalForAlert(text) {
  const s = String(text || "");
  for (const entry of OFFICIAL_PORTAL_MAP) {
    if (entry.re.test(s)) return entry;
  }
  return {
    sourceName: "महाराष्ट्र शासन भरती",
    officialUrl: "https://maharashtra.gov.in",
    applyUrl: "",
  };
}

export function makeDeterministicId(sourceId, title, extra = "") {
  const norm = `${sourceId}|${String(title || "").toLowerCase().replace(/\s+/g, " ").trim()}|${String(extra || "").trim()}`;
  const hash = crypto.createHash("sha1").update(norm).digest("hex").slice(0, 12);
  return `auto-mh-${sourceId.replace(/[^a-z0-9]/gi, "").slice(0, 12)}-${hash}`;
}

export function computeStatusTag(lastDate, section = "Bharti", nowMs = Date.now()) {
  if (section !== "Bharti") return "Updated";
  if (!lastDate || !/^\d{4}-\d{2}-\d{2}$/.test(lastDate)) return "Active";
  const target = new Date(`${lastDate}T23:59:59+05:30`).getTime();
  if (Number.isNaN(target)) return "Active";
  const diffDays = Math.ceil((target - nowMs) / (24 * 60 * 60 * 1000));
  if (diffDays <= 0) return "Expired";
  if (diffDays <= 1) return "Last Day";
  if (diffDays <= 7) return "Closing Soon";
  return "Active";
}

export function inferAgeLimitMarathi(title, desc = "", section = "Bharti") {
  const raw = normalizeDigits(`${title || ""} ${desc || ""}`);
  // 1. Extract explicit age range if mentioned in source notice
  const rangeMatch = raw.match(
    /(?:age\s*(?:limit)?|वयोमर्यादा|वयाची\s*अट|वय)\s*[:\-–]?\s*(\d{2})\s*(?:to|ते|-|–)\s*(\d{2})\s*(?:years?|yrs?|वर्षे)?/i
  );
  if (rangeMatch) {
    return `${rangeMatch[1]} ते ${rangeMatch[2]} वर्षे (मागासवर्गास शासकीय नियमानुसार सूट)`;
  }
  const maxMatch = raw.match(
    /(?:max(?:imum)?\s*age|upper\s*age|कमाल\s*वय)\s*[:\-–]?\s*(\d{2})\s*(?:years?|yrs?|वर्षे)?/i
  );
  if (maxMatch) {
    return `कमाल ${maxMatch[1]} वर्षे (राखीव प्रवर्गास नियमानुसार सूट)`;
  }

  if (section !== "Bharti") {
    return "";
  }

  // 2. Role-accurate Maharashtra Government recruitment age limits in Marathi
  if (/police\s*patil|पोलीस\s*पाटील/i.test(raw)) {
    return "25 ते 45 वर्षे (मूळ जाहिरातीनुसार)";
  }
  if (/police\s*bharti|पोलीस\s*भरती|पोलीस\s*शिपाई|constable/i.test(raw)) {
    return "खुला प्रवर्ग: 18 ते 28 वर्षे | मागासवर्ग (SC/ST/OBC): 18 ते 33 वर्षे (5 वर्षे सूट)";
  }
  if (/kotwal|कोतवाल|revenue\s*(?:servant|attendant)|महसूल\s*सेवक/i.test(raw)) {
    return "18 ते 40 वर्षे (अधिकृत जाहिरातीनुसार)";
  }
  if (/\bmsrtc\b|एसटी\s*महामंडळ|चालक[\s-]*वाहक|वाहन\s*चालक|driver|conductor/i.test(raw)) {
    return "खुला प्रवर्ग: 24 ते 38 वर्षे | मागासवर्ग: 43 वर्षे (5 वर्षे सूट)";
  }
  if (
    /executive\s*director|director\s*\(|company\s*secretary|chief\s*security|chief\s*fire|general\s*manager|वरिष्ठ\s*अधिकारी/i.test(
      raw
    )
  ) {
    return "कमाल 45 ते 57 वर्षे (पदानुसार — अधिकृत जाहिरात पहा)";
  }
  if (
    /medical\s*officer|specialist|mbbs|bams|ayush|doctor|डॉक्टर|वैद्यकीय\s*अधिकारी|nurse|staff\s*nurse|परिचारिका/i.test(
      raw
    )
  ) {
    return "18 ते 38 वर्षे (मागासवर्ग: 43 वर्षे | कंत्राटी वैद्यकीय पदांसाठी कमाल 45–65 वर्षे)";
  }
  if (/\bmpsc\b|राज्यसेवा|संयुक्त|teaching|teacher|शिक्षक/i.test(raw)) {
    return "खुला प्रवर्ग: 18 ते 38 वर्षे | मागासवर्ग (SC/ST/OBC/EWS): 18 ते 43 वर्षे (5 वर्षे सूट)";
  }
  return "खुला प्रवर्ग: 18 ते 38 वर्षे | मागासवर्ग (SC/ST/OBC): 18 ते 43 वर्षे (5 वर्षे सूट)";
}

export function inferQualificationMarathi(title, desc = "", section = "Bharti") {
  if (section !== "Bharti") return "";
  const raw = `${title || ""} ${desc || ""}`;
  if (/mbbs|bams|medical\s*officer|specialist|doctor|डॉक्टर|वैद्यकीय\s*अधिकारी|ayush/i.test(raw)) {
    return "MBBS / BAMS / संबंधित वैद्यकीय पदवी (जाहिरातीनुसार)";
  }
  if (/counsel(?:l)?or|समुपदेशक/i.test(raw)) {
    return "मानसशास्त्र / समाजकार्य (MSW) पदवी व अनुभव (जाहिरातीनुसार)";
  }
  if (/lab(?:oratory|oratary)?\s*tech|प्रयोगशाळा\s*तंत्रज्ञ/i.test(raw)) {
    return "B.Sc / DMLT / प्रयोगशाळा तंत्रज्ञ पदविका (जाहिरातीनुसार)";
  }
  if (/kotwal|कोतवाल|revenue\s*(?:servant|attendant)|महसूल\s*सेवक/i.test(raw)) {
    return "किमान 4थी / 10वी उत्तीर्ण व स्थानिक रहिवासी (जाहिरातीनुसार)";
  }
  if (/police\s*patil|पोलीस\s*पाटील/i.test(raw)) {
    return "किमान 10वी उत्तीर्ण व स्थानिक गाव रहिवासी";
  }
  if (/engineer|अभियंता|\bae\b|\bee\b|technical|तांत्रिक|mahatransco|mahagenco/i.test(raw)) {
    return "संबंधित शाखेतील अभियांत्रिकी पदवी (B.E./B.Tech) / पदविका";
  }
  if (/clerk|लिपिक|data\s*entry|billing|account|लेखा|assistant/i.test(raw)) {
    return "पदवी / टायपिंग / MS-CIT (मूळ जाहिरातीनुसार)";
  }
  if (/driver|चालक|conductor|वाहक|motor\s*vehicle|मोटार\s*वाहन/i.test(raw)) {
    return "10वी उत्तीर्ण + वैध वाहन परवाना (मूळ जाहिरातीनुसार)";
  }
  if (/teacher|teaching|शिक्षक/i.test(raw)) {
    return "संबंधित विषयातील पदवी + B.Ed / D.Ed (जाहिरातीनुसार)";
  }
  if (/legal\s*officer|law|विधी/i.test(raw)) {
    return "LLB / विधी पदवी व अनुभव (जाहिरातीनुसार)";
  }
  return "अधिकृत जाहिरातीनुसार शैक्षणिक पात्रता";
}

export function isMostlyMarathi(text) {
  const s = String(text || "");
  const devanagariCount = (s.match(/[\u0900-\u097f]/g) || []).length;
  const latinCount = (s.match(/[A-Za-z]/g) || []).length;
  if (latinCount < 6) return true;
  return devanagariCount >= latinCount * 0.6;
}

const FALLBACK_MARATHI_TERMS = [
  [/\bZilla Parishad\b/gi, "जिल्हा परिषद"],
  [/\bHealth Department\b/gi, "आरोग्य विभाग"],
  [/\bDistrict Selection Committee\b/gi, "जिल्हा निवड समिती"],
  [/\bDistrict Collector['’]?s? Office\b/gi, "जिल्हाधिकारी कार्यालय"],
  [/\bDistrict Hospital\b/gi, "जिल्हा रुग्णालय"],
  [/\bDistrict Civil Hospital\b/gi, "जिल्हा सामान्य रुग्णालय"],
  [/\bNational Health Mission\b/gi, "राष्ट्रीय आरोग्य अभियान (NHM)"],
  [/\bMaharashtra State AIDS Control Society\b/gi, "महाराष्ट्र राज्य एड्स नियंत्रण संस्था"],
  [/\bRevenue Servant\b/gi, "महसूल सेवक"],
  [/\bRevenue Attendant\b/gi, "महसूल सेवक"],
  [/\bKotwal\b/gi, "कोतवाल"],
  [/\bPolice Patil\b/gi, "पोलीस पाटील"],
  [/\bMedical Officer\b/gi, "वैद्यकीय अधिकारी"],
  [/\bLaborat(?:o|a)ry Technicians?\b/gi, "प्रयोगशाळा तंत्रज्ञ"],
  [/\bLab Tech\b/gi, "प्रयोगशाळा तंत्रज्ञ"],
  [/\bCounsell?or\b/gi, "समुपदेशक"],
  [/\bData Entry Operator\b/gi, "डाटा एन्ट्री ऑपरेटर"],
  [/\bLegal Officer\b/gi, "विधी अधिकारी"],
  [/\bExecutive Director\b/gi, "कार्यकारी संचालक"],
  [/\bCompany Secretary\b/gi, "कंपनी सचिव"],
  [/\bChief Security Officer\b/gi, "मुख्य सुरक्षा अधिकारी"],
  [/\bAssistant Engineer\b/gi, "सहाय्यक अभियंता"],
  [/\bHigh School Teacher\b/gi, "माध्यमिक शिक्षक"],
  [/\bContractual\b/gi, "कंत्राटी"],
  [/\bon Contract Basis\b/gi, "कंत्राटी तत्त्वावर"],
  [/\bDirect Recruitment\b/gi, "थेट भरती"],
  [/\bRecruitment\b/gi, "भरती"],
  [/\bAdvertisement\b/gi, "जाहिरात"],
  [/\bNotification\b/gi, "अधिसूचना"],
  [/\bPublic Notice\b/gi, "जाहीर सूचना"],
  [/\bCorrigendum\b/gi, "शुद्धीपत्रक"],
  [/\bFinal Selection and Waiting List\b/gi, "अंतिम निवड व प्रतीक्षा यादी"],
  [/\bFinal Selection List\b/gi, "अंतिम निवड यादी"],
  [/\bFinal Waiting List\b/gi, "अंतिम प्रतीक्षा यादी"],
  [/\bWaiting List\b/gi, "प्रतीक्षा यादी"],
  [/\bSelection List\b/gi, "निवड यादी"],
  [/\bMerit List\b/gi, "गुणवत्ता यादी"],
  [/\bDocument Verification\b/gi, "कागदपत्र पडताळणी"],
  [/\bList of eligible candidates\b/gi, "पात्र उमेदवारांची यादी"],
  [/\bRevised Schedule\b/gi, "सुधारित वेळापत्रक"],
  [/\bSchedule\b/gi, "वेळापत्रक"],
  [/\bExamination\b/gi, "परीक्षा"],
  [/\bExam Date\b/gi, "परीक्षा दिनांक"],
  [/\bResult\b/gi, "निकाल"],
  [/\bVacancy|Vacancies\b/gi, "रिक्त पदे"],
  [/\bPosts?\b/gi, "पदे"],
  [/\bApply Online\b/gi, "ऑनलाइन अर्ज करा"],
  [/\bDistrict\b/gi, "जिल्हा"],
  [/\bTaluka\b/gi, "तालुका"],
  [/\bSubDivision|Sub-Division\b/gi, "उपविभाग"],
  [/\bMaharashtra\b/gi, "महाराष्ट्र"],
];

export function fallbackTranslateToMarathi(text) {
  let out = String(text || "").trim();
  if (!out || isMostlyMarathi(out)) return out;
  for (const [re, replacement] of FALLBACK_MARATHI_TERMS) {
    out = out.replace(re, replacement);
  }
  return out.replace(/\s+/g, " ").trim();
}

export async function translateTextToMarathi(text, { timeoutMs = 4500 } = {}) {
  const input = String(text || "").trim();
  if (!input || isMostlyMarathi(input)) return input;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const url = `https://translate.googleapis.com/translate_a/single?client=gtx&sl=en&tl=mr&dt=t&q=${encodeURIComponent(
      input
    )}`;
    const res = await fetch(url, {
      signal: controller.signal,
      headers: { "User-Agent": DEFAULT_USER_AGENT },
    });
    if (!res.ok) return fallbackTranslateToMarathi(input);
    const json = await res.json();
    const translated = Array.isArray(json?.[0])
      ? json[0]
          .map((seg) => (Array.isArray(seg) && typeof seg[0] === "string" ? seg[0] : ""))
          .join("")
          .replace(/\s+डॉ\.?\s*$/u, "")
          .replace(/\s+/g, " ")
          .trim()
      : "";
    return translated || fallbackTranslateToMarathi(input);
  } catch {
    return fallbackTranslateToMarathi(input);
  } finally {
    clearTimeout(timer);
  }
}

export async function translateRecordsToMarathi(
  items,
  { enableNetwork = true, timeoutMs = 4500, concurrency = 10 } = {}
) {
  const list = Array.isArray(items) ? items : [];
  if (list.length === 0) return [];

  return runWithConcurrency(list, concurrency, async (item) => {
    const titleNeedsMr = item.title && !isMostlyMarathi(item.title);
    const summaryNeedsMr = item.summary && !isMostlyMarathi(item.summary);
    if (!titleNeedsMr && !summaryNeedsMr) {
      return item;
    }

    const translatedTitle = titleNeedsMr
      ? enableNetwork
        ? await translateTextToMarathi(item.title, { timeoutMs })
        : fallbackTranslateToMarathi(item.title)
      : item.title;

    let translatedSummary = item.summary;
    if (summaryNeedsMr) {
      translatedSummary = enableNetwork
        ? await translateTextToMarathi(item.summary, { timeoutMs })
        : fallbackTranslateToMarathi(item.summary);
    }

    return {
      ...item,
      originalTitle: titleNeedsMr ? item.title : item.originalTitle || "",
      title: translatedTitle || item.title,
      summary:
        translatedSummary ||
        `${item.department || "महाराष्ट्र शासन"} मार्फत प्रकाशित अधिकृत सूचना. अर्ज करण्यापूर्वी मूळ जाहिरात PDF व अधिकृत पोर्टल तपासा.`,
    };
  });
}

function buildRecord({
  source,
  title,
  desc = "",
  startDate = "",
  lastDate = "",
  postDate = "",
  pdfUrl = "",
  applyUrl = "",
  shortNoticeUrl = "",
  officialUrl = "",
  sourceName = "",
  isRssAlert = false,
  nowMs = Date.now(),
}) {
  const cleanTitle = stripHtml(title).slice(0, 220);
  const cleanDesc = stripHtml(desc).slice(0, 320);
  const section = detectSection(cleanTitle, cleanDesc);
  const advtNo = extractAdvtNo(`${cleanTitle} ${cleanDesc}`);
  const posts = extractPostCount(`${cleanTitle} ${cleanDesc}`);
  const todayIso = formatIsoDateIST(nowMs);
  const effectivePostDate = postDate || startDate || todayIso;
  const effectiveOfficialUrl =
    toSafeHttpsUrl(officialUrl || source.officialUrl || source.url) ||
    "https://maharashtra.gov.in";
  const safePdf = toSafeHttpsUrl(pdfUrl, source.url);
  const safeApply =
    toSafeHttpsUrl(applyUrl, source.url) ||
    extractApplyUrlFromText(cleanDesc) ||
    "";
  const safeShortNotice = toSafeHttpsUrl(shortNoticeUrl, source.url);
  const createdMs = effectivePostDate
    ? Date.parse(`${effectivePostDate}T09:00:00+05:30`) || nowMs
    : nowMs;

  const hasDistinctDesc =
    cleanDesc &&
    cleanDesc.toLowerCase() !== cleanTitle.toLowerCase() &&
    !/^https?:\/\/\S+$/i.test(cleanDesc);

  return {
    id: makeDeterministicId(source.id, cleanTitle, safePdf || effectivePostDate),
    section,
    category: "Maharashtra",
    subCategory: source.subCategory || "StatePSU",
    department: sourceName || source.name,
    title: cleanTitle,
    advtNo,
    summary: hasDistinctDesc
      ? cleanDesc
      : `${sourceName || source.name} मार्फत प्रकाशित अधिकृत सूचना. अर्ज करण्यापूर्वी मूळ जाहिरात PDF व अधिकृत पोर्टल अवश्य तपासा.`,
    postRows: [],
    posts: posts || (section === "Bharti" ? "जाहिरातीनुसार" : ""),
    qualification: inferQualificationMarathi(cleanTitle, cleanDesc, section),
    ageLimit: inferAgeLimitMarathi(cleanTitle, cleanDesc, section),
    jobLocation: source.location || "महाराष्ट्र",
    feeText: section === "Bharti" ? "मूळ जाहिरातीनुसार" : "",
    applyMode: safeApply ? "ऑनलाइन अर्ज" : "अधिकृत पोर्टल / PDF",
    postDate: effectivePostDate,
    updatedDate: todayIso,
    startDate: startDate || "",
    lastDate: lastDate || "",
    examDateText:
      section === "HallTicket"
        ? "अधिकृत सूचनेतील वेळापत्रक पहा"
        : section === "Bharti"
        ? "नंतर कळविण्यात येईल"
        : "",
    tag: computeStatusTag(lastDate, section, nowMs),
    shortNoticeUrl: safeShortNotice,
    pdfUrl: safePdf,
    applyUrl: safeApply,
    officialUrl: effectiveOfficialUrl,
    sourceName: sourceName || source.name,
    sourceUrl: source.url,
    sourceType: isRssAlert ? "rss" : "official",
    autoSynced: true,
    createdAt: createdMs,
  };
}

export function parseS3WaasHtml(html, source, nowMs = Date.now()) {
  const results = [];
  const tbody = String(html || "").match(/<tbody[\s\S]*?<\/tbody>/i)?.[0] || "";
  if (!tbody) return results;

  for (const trMatch of tbody.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const tds = [...trMatch[0].matchAll(/<td[\s\S]*?<\/td>/gi)].map((m) => m[0]);
    if (tds.length < 4) continue;

    const title = stripHtml(tds[0]);
    const desc = stripHtml(tds[1]);
    if (!isRelevantOfficialNotice(title, desc, "s3waas")) continue;

    const startDate = parseIndianDateToIso(tds[2]);
    const lastDate = parseIndianDateToIso(tds[3]);
    const fileCell = tds[4] || tds[tds.length - 1];
    const pdfHref =
      fileCell.match(/href=["']([^"']+\.pdf[^"']*)["']/i)?.[1] ||
      fileCell.match(/href=["']([^"']+)["']/i)?.[1] ||
      "";
    const applyUrl = extractApplyUrlFromText(`${tds[1]} ${desc}`);

    results.push(
      buildRecord({
        source,
        title,
        desc,
        startDate,
        lastDate,
        postDate: startDate,
        pdfUrl: pdfHref,
        applyUrl,
        officialUrl: source.officialUrl,
        nowMs,
      })
    );
  }
  return results;
}

export function parseMahadiscomHtml(html, source, nowMs = Date.now()) {
  const results = [];
  const table =
    String(html || "").match(
      /<table[^>]*myplugin-post-table[^>]*>[\s\S]*?<\/table>/i
    )?.[0] || "";
  const tbody = table.match(/<tbody[\s\S]*?<\/tbody>/i)?.[0] || "";
  if (!tbody) return results;

  for (const trMatch of tbody.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const tds = [...trMatch[0].matchAll(/<td[\s\S]*?<\/td>/gi)].map((m) => m[0]);
    if (tds.length < 2) continue;

    const linkMatch = tds[0].match(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    const title = stripHtml(linkMatch ? linkMatch[2] : tds[0]);
    const href = linkMatch ? linkMatch[1] : "";
    if (!isRelevantOfficialNotice(title, "", "mahadiscom")) continue;

    const postDate = parseIndianDateToIso(tds[1]);
    const isPdf = /\.pdf(?:$|\?)/i.test(href);

    results.push(
      buildRecord({
        source,
        title,
        desc: `महावितरण (MSEDCL) अधिकृत करिअर सूचना (${stripHtml(tds[1]) || "ताजी अपडेट"}).`,
        postDate,
        pdfUrl: isPdf ? href : "",
        shortNoticeUrl: !isPdf ? href : "",
        officialUrl: toSafeHttpsUrl(href, source.url) || source.officialUrl,
        nowMs,
      })
    );
    if (results.length >= 15) break;
  }
  return results;
}

export function parseMahagencoHtml(html, source, nowMs = Date.now()) {
  const results = [];
  const src = String(html || "");
  const cardRe =
    /<span[^>]*class="[^"]*\bitem\b[^"]*"[^>]*>([\s\S]*?)<\/span>[\s\S]{0,600}?<a[^>]+href="([^"]*\/uploade\/[^"]+\.pdf[^"]*)"/gi;

  for (const match of src.matchAll(cardRe)) {
    const title = stripHtml(match[1]);
    const href = match[2];
    if (!isRelevantOfficialNotice(title, "", "mahagenco")) continue;

    // Extract upload timestamp from filename like _2026113017573011.pdf
    let postDate = "";
    const fnMatch = href.match(/_(20\d{2})(\d{2})(\d{2})\d{4,}/);
    if (fnMatch) {
      postDate = `${fnMatch[1]}-${fnMatch[2]}-${fnMatch[3]}`;
    } else {
      const dmMatch = href.match(/_(\d{2})(\d{2})(20\d{2})/);
      if (dmMatch) {
        postDate = `${dmMatch[3]}-${dmMatch[2]}-${dmMatch[1]}`;
      }
    }

    results.push(
      buildRecord({
        source,
        title,
        desc: "महानिर्मिती (MAHAGENCO / MSEBHCL) अधिकृत भरती जाहिरात PDF.",
        postDate,
        pdfUrl: href,
        officialUrl: source.officialUrl,
        nowMs,
      })
    );
    if (results.length >= 12) break;
  }
  return results;
}

export function parseMmrdaHtml(html, source, nowMs = Date.now()) {
  const results = [];
  const tbody = String(html || "").match(/<tbody[\s\S]*?<\/tbody>/i)?.[0] || "";
  if (!tbody) return results;

  for (const trMatch of tbody.matchAll(/<tr[\s\S]*?<\/tr>/gi)) {
    const tds = [...trMatch[0].matchAll(/<td[\s\S]*?<\/td>/gi)].map((m) => m[0]);
    if (tds.length < 2) continue;

    const title = stripHtml(tds[1] || tds[0]);
    if (!isRelevantOfficialNotice(title, "", "mmrda")) continue;

    const pdfHref = trMatch[0].match(/href=["']([^"']+\.pdf[^"']*)["']/i)?.[1] || "";
    let postDate = "";
    const ymMatch = pdfHref.match(/\/(20\d{2})-(\d{2})\//);
    if (ymMatch) {
      postDate = `${ymMatch[1]}-${ymMatch[2]}-01`;
    }

    results.push(
      buildRecord({
        source,
        title,
        desc: "मुंबई महानगर प्रदेश विकास प्राधिकरण (MMRDA / MMMOCL) अधिकृत भरती सूचना.",
        postDate,
        pdfUrl: pdfHref,
        officialUrl: source.officialUrl,
        nowMs,
      })
    );
    if (results.length >= 10) break;
  }
  return results;
}

export function parseGoogleNewsRss(xml, source, nowMs = Date.now()) {
  const results = [];
  const src = String(xml || "");
  for (const itemMatch of src.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = itemMatch[1];
    const rawTitle = stripHtml(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1]);
    const rawLink = stripHtml(block.match(/<link>([\s\S]*?)<\/link>/i)?.[1]);
    const rawPubDate = stripHtml(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1]);
    const publisher = stripHtml(block.match(/<source[^>]*>([\s\S]*?)<\/source>/i)?.[1]);

    // Remove trailing " - Publisher" suffix added by Google News
    let cleanTitle = publisher
      ? rawTitle
          .replace(
            new RegExp(
              `\\s*[-–—]\\s*${publisher.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")}\\s*$`,
              "i"
            ),
            ""
          )
          .trim()
      : rawTitle;
    cleanTitle = cleanTitle.replace(/\s*[-–—]\s*[a-z0-9.-]+\.(?:in|com|org|net)\s*$/i, "").trim();

    if (!isRelevantRssAlert(cleanTitle, publisher)) continue;

    const postDate = parseIndianDateToIso(rawPubDate);
    const portal = mapOfficialPortalForAlert(cleanTitle);

    results.push(
      buildRecord({
        source,
        title: cleanTitle,
        desc: `${portal.sourceName} संदर्भित ताजी महाराष्ट्र भरती / परीक्षा अपडेट${publisher ? ` (स्रोत: ${publisher})` : ""}. अर्ज करण्यापूर्वी अधिकृत पोर्टलवरील मूळ जाहिरात तपासा.`,
        postDate,
        shortNoticeUrl: rawLink,
        applyUrl: portal.applyUrl,
        officialUrl: portal.officialUrl,
        sourceName: portal.sourceName,
        isRssAlert: true,
        nowMs,
      })
    );
    if (results.length >= 14) break;
  }
  return results;
}

export function isFreshEnough(record, nowMs = Date.now()) {
  const dayMs = 24 * 60 * 60 * 1000;
  // Keep RSS news alerts strictly fresh (last 30 days only)
  if (record.sourceType === "rss" && record.postDate && /^\d{4}-\d{2}-\d{2}$/.test(record.postDate)) {
    const postMs = new Date(`${record.postDate}T00:00:00+05:30`).getTime();
    if (!Number.isNaN(postMs) && nowMs - postMs > 30 * dayMs) {
      return false;
    }
  }
  // If explicit lastDate exists, drop notices that expired more than 35 days ago
  if (record.lastDate && /^\d{4}-\d{2}-\d{2}$/.test(record.lastDate)) {
    const endMs = new Date(`${record.lastDate}T23:59:59+05:30`).getTime();
    if (!Number.isNaN(endMs) && nowMs - endMs > 35 * dayMs) {
      return false;
    }
    return true;
  }
  // Without lastDate, keep official agency notices from the last 120 days
  if (record.postDate && /^\d{4}-\d{2}-\d{2}$/.test(record.postDate)) {
    const postMs = new Date(`${record.postDate}T00:00:00+05:30`).getTime();
    if (!Number.isNaN(postMs) && nowMs - postMs > 120 * dayMs) {
      return false;
    }
  }
  return true;
}

function titleTokenSet(title) {
  return new Set(
    String(title || "")
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
      .split(/\s+/)
      .filter((w) => w.length >= 3)
  );
}

function isNearDuplicateRss(a, b) {
  if (a.sourceType !== "rss" || b.sourceType !== "rss") return false;
  if (a.department !== b.department || a.section !== b.section) return false;
  // Same agency + same numeric post count (e.g., 12,000+ MSRTC posts) => same recruitment news
  if (a.posts && b.posts && a.posts !== "जाहिरातीनुसार" && a.posts === b.posts) {
    return true;
  }
  const setA = titleTokenSet(a.title);
  const setB = titleTokenSet(b.title);
  if (setA.size === 0 || setB.size === 0) return false;
  let overlap = 0;
  for (const w of setA) {
    if (setB.has(w)) overlap += 1;
  }
  const ratio = overlap / Math.min(setA.size, setB.size);
  return ratio >= 0.45;
}

export function mergeAndDeduplicateUpdates(records, nowMs = Date.now(), maxItems = 120) {
  const seenKeys = new Set();
  const kept = [];

  // Process newest items first so near-duplicate RSS collapsing keeps the latest report
  const sortedRaw = [...(records || [])].sort(
    (a, b) => (Number(b?.createdAt) || 0) - (Number(a?.createdAt) || 0)
  );

  for (const rec of sortedRaw) {
    if (!rec || !rec.title || !rec.officialUrl) continue;
    if (!isFreshEnough(rec, nowMs)) continue;

    const titleKey = rec.title
      .toLowerCase()
      .replace(/[^\p{L}\p{N}\p{M}]+/gu, " ")
      .trim()
      .slice(0, 75);
    const pdfKey = rec.pdfUrl ? rec.pdfUrl.toLowerCase() : "";
    if (seenKeys.has(titleKey) || (pdfKey && seenKeys.has(pdfKey))) {
      continue;
    }
    if (rec.sourceType === "rss" && kept.some((existing) => isNearDuplicateRss(existing, rec))) {
      continue;
    }
    seenKeys.add(titleKey);
    if (pdfKey) seenKeys.add(pdfKey);
    kept.push(rec);
  }

  // Sort: active upcoming deadlines & official state/district updates first, then newest
  const rank = (item) => {
    const isExpired = item.tag === "Expired";
    const isOfficial = item.sourceType !== "rss";
    const isState = item.subCategory === "StatePSU";
    const isClosingSoon = item.tag === "Last Day" || item.tag === "Closing Soon";
    let score = 0;
    if (!isExpired) score += 1000;
    if (isClosingSoon) score += 220;
    if (isOfficial) score += 120;
    if (isState) score += 80;
    return score;
  };

  kept.sort((a, b) => {
    const rDiff = rank(b) - rank(a);
    if (rDiff !== 0) return rDiff;
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });

  return kept.slice(0, maxItems);
}

async function fetchSource(source, timeoutMs = 8000, nowMs = Date.now()) {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(source.url, {
      signal: controller.signal,
      headers: {
        "User-Agent": DEFAULT_USER_AGENT,
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "en-IN,en;q=0.9,mr;q=0.8",
      },
    });
    if (!res.ok) {
      return { id: source.id, name: source.name, ok: false, status: res.status, items: [] };
    }
    const body = await res.text();
    let items = [];
    if (source.parser === "s3waas") {
      items = parseS3WaasHtml(body, source, nowMs);
    } else if (source.parser === "mahadiscom") {
      items = parseMahadiscomHtml(body, source, nowMs);
    } else if (source.parser === "mahagenco") {
      items = parseMahagencoHtml(body, source, nowMs);
    } else if (source.parser === "mmrda") {
      items = parseMmrdaHtml(body, source, nowMs);
    } else if (source.parser === "rss") {
      items = parseGoogleNewsRss(body, source, nowMs);
    }
    return {
      id: source.id,
      name: source.name,
      ok: true,
      status: res.status,
      items,
    };
  } catch (err) {
    return {
      id: source.id,
      name: source.name,
      ok: false,
      error: err?.cause?.code || err?.message || "fetch_failed",
      items: [],
    };
  } finally {
    clearTimeout(timer);
  }
}

async function runWithConcurrency(list, concurrency, worker) {
  const results = new Array(list.length);
  let idx = 0;
  const runners = Array.from(
    { length: Math.min(concurrency, list.length) },
    async () => {
      while (idx < list.length) {
        const current = idx;
        idx += 1;
        results[current] = await worker(list[current]);
      }
    }
  );
  await Promise.all(runners);
  return results;
}

export async function fetchAllMaharashtraBharti({
  timeoutMs = 8000,
  concurrency = 10,
  includeAllDistricts = true,
  maxItems = 120,
  translateToMarathi = true,
  translateTimeoutMs = 4500,
  nowMs = Date.now(),
} = {}) {
  const districtSubset = includeAllDistricts
    ? DISTRICT_S3WAAS_SOURCES
    : DISTRICT_S3WAAS_SOURCES.slice(0, 12);

  const sources = [
    ...STATE_AGENCY_SOURCES,
    ...STATE_EXAM_RSS_SOURCES,
    ...districtSubset,
  ];

  const sourceResults = await runWithConcurrency(sources, concurrency, (src) =>
    fetchSource(src, timeoutMs, nowMs)
  );

  const rawItems = sourceResults.flatMap((r) => r.items || []);
  const deduped = mergeAndDeduplicateUpdates(rawItems, nowMs, maxItems);
  const items = translateToMarathi
    ? await translateRecordsToMarathi(deduped, {
        enableNetwork: true,
        timeoutMs: translateTimeoutMs,
        concurrency: 10,
      })
    : deduped;

  const okCount = sourceResults.filter((r) => r.ok).length;
  const activeSources = sourceResults
    .filter((r) => r.ok && r.items.length > 0)
    .map((r) => ({ id: r.id, name: r.name, count: r.items.length }));

  return {
    generatedAt: new Date(nowMs).toISOString(),
    generatedAtMs: nowMs,
    generatedAtIST: formatDateTimeIST(nowMs),
    language: "mr",
    region: "महाराष्ट्र शासन (Maharashtra Government)",
    schedule: "दैनिक ऑटो-सिंक (Daily Automatic Sync)",
    sourcesChecked: sources.length,
    sourcesSucceeded: okCount,
    activeSources,
    totalItems: items.length,
    counts: {
      bharti: items.filter((i) => i.section === "Bharti").length,
      hallTicket: items.filter((i) => i.section === "HallTicket").length,
      result: items.filter((i) => i.section === "Result").length,
    },
    items,
  };
}
