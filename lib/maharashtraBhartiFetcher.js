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
    category: "Maharashtra",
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
    category: "Maharashtra",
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
    category: "Maharashtra",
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
    category: "Maharashtra",
    name: "NHM महाराष्ट्र (आरोग्य अभियान)",
    department: "National Health Mission Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    url: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
    officialUrl: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
  },
];

// Direct Official Central Government & Banking Portals
export const NATIONAL_AGENCY_SOURCES = [
  {
    id: "isro-official",
    parser: "isro",
    category: "Central",
    subCategory: "CentralPSU",
    name: "ISRO (भारतीय अंतराळ संशोधन संस्था)",
    department: "Indian Space Research Organisation (Department of Space)",
    location: "संपूर्ण भारत",
    url: "https://www.isro.gov.in/Careers.html",
    officialUrl: "https://www.isro.gov.in/Careers.html",
  },
  {
    id: "ibps-official",
    parser: "ibps",
    category: "Banking",
    subCategory: "Banking",
    name: "IBPS (बँकिंग कार्मिक निवड संस्था)",
    department: "Institute of Banking Personnel Selection",
    location: "संपूर्ण भारत",
    url: "https://www.ibps.in/",
    officialUrl: "https://www.ibps.in/",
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
  category: "Maharashtra",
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
    rssVendor: "google",
    category: "Maharashtra",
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
    rssVendor: "google",
    category: "Maharashtra",
    name: "Maharashtra Govt Exam & Bharti Alert",
    department: "Maharashtra State Recruitment Updates",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    url: "https://news.google.com/rss/search?q=(MPSC+OR+MAHATRANSCO+OR+MAHADISCOM+OR+MAHAGENCO+OR+%22Maharashtra+Police+Bharti%22+OR+%22Bombay+High+Court%22+OR+MSRTC+OR+%22Arogya+Vibhag%22)+(recruitment+OR+notification+OR+admit+card+OR+result+OR+exam+date)+when:14d&hl=en-IN&gl=IN&ceid=IN:en",
    officialUrl: "https://mpsc.gov.in",
  },
];

// Fast concurrent Bing News RSS feeds for Central Govt, Banking, Army/Agniveer/Defence & Railway
export const NATIONAL_BING_RSS_SOURCES = [
  {
    id: "bing-central-ssc",
    parser: "rss",
    rssVendor: "bing",
    category: "Central",
    subCategory: "Central",
    name: "SSC (कर्मचारी निवड आयोग) अलर्ट",
    department: "Staff Selection Commission (Central Govt)",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=SSC+recruitment+notification+admit+card+2027&format=rss&mkt=en-IN",
    officialUrl: "https://ssc.gov.in",
  },
  {
    id: "bing-central-upsc",
    parser: "rss",
    rssVendor: "bing",
    category: "Central",
    subCategory: "Central",
    name: "UPSC (केंद्रीय लोकसेवा आयोग) अलर्ट",
    department: "Union Public Service Commission",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=UPSC+recruitment+notification+exam+2027&format=rss&mkt=en-IN",
    officialUrl: "https://upsc.gov.in",
  },
  {
    id: "bing-central-psu",
    parser: "rss",
    rssVendor: "bing",
    category: "Central",
    subCategory: "Central",
    name: "केंद्र शासन (DRDO / AIIMS / India Post) अलर्ट",
    department: "Central Government Recruitment Updates",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=Central+Government+recruitment+India+Post+DRDO+AIIMS+2027&format=rss&mkt=en-IN",
    officialUrl: "https://www.ncs.gov.in",
  },
  {
    id: "bing-bank-ibps",
    parser: "rss",
    rssVendor: "bing",
    category: "Banking",
    subCategory: "Banking",
    name: "IBPS बँकिंग भरती अलर्ट",
    department: "IBPS Banking Recruitment Updates",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=IBPS+recruitment+vacancy+admit+card&format=rss&mkt=en-IN",
    officialUrl: "https://www.ibps.in",
  },
  {
    id: "bing-bank-sbi",
    parser: "rss",
    rssVendor: "bing",
    category: "Banking",
    subCategory: "Banking",
    name: "SBI बँकिंग भरती अलर्ट",
    department: "State Bank of India Careers",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=SBI+recruitment+notification+2027&format=rss&mkt=en-IN",
    officialUrl: "https://sbi.co.in/web/careers",
  },
  {
    id: "bing-bank-rbi",
    parser: "rss",
    rssVendor: "bing",
    category: "Banking",
    subCategory: "Banking",
    name: "RBI / NABARD / Bank of Maharashtra अलर्ट",
    department: "RBI, NABARD & Public Sector Bank Updates",
    location: "महाराष्ट्र व संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=RBI+NABARD+Bank+of+Maharashtra+recruitment+2027&format=rss&mkt=en-IN",
    officialUrl: "https://www.ibps.in",
  },
  {
    id: "bing-def-agniveer",
    parser: "rss",
    rssVendor: "bing",
    category: "Defence",
    subCategory: "Defence",
    name: "भारतीय लष्कर / वायुदल / नौदल अग्निवीर अलर्ट",
    department: "Indian Army, Navy & Air Force Agniveer Updates",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=Indian+Navy+Air+Force+Agniveer+recruitment+2027&format=rss&mkt=en-IN",
    officialUrl: "https://joinindianarmy.nic.in",
  },
  {
    id: "bing-def-capf",
    parser: "rss",
    rssVendor: "bing",
    category: "Defence",
    subCategory: "Defence",
    name: "BSF / CRPF / CISF निमलष्करी भरती अलर्ट",
    department: "BSF, CRPF & CISF Recruitment Updates",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=BSF+CRPF+CISF+recruitment+bharti&format=rss&mkt=en-IN",
    officialUrl: "https://rectt.bsf.gov.in",
  },
  {
    id: "bing-def-ndacds",
    parser: "rss",
    rssVendor: "bing",
    category: "Defence",
    subCategory: "Defence",
    name: "UPSC NDA / CDS / AFCAT संरक्षण अलर्ट",
    department: "Defence Officer Examinations (NDA / CDS / AFCAT)",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=UPSC+NDA+CDS+AFCAT+notification+exam+2027&format=rss&mkt=en-IN",
    officialUrl: "https://upsc.gov.in",
  },
  {
    id: "bing-rail-rrb",
    parser: "rss",
    rssVendor: "bing",
    category: "Railway",
    subCategory: "Railway",
    name: "भारतीय रेल्वे (RRB / RPF) भरती अलर्ट",
    department: "Railway Recruitment Boards (RRB / RPF)",
    location: "संपूर्ण भारत",
    url: "https://www.bing.com/news/search?q=RRB+NTPC+OR+RRB+Group+D+OR+RRB+ALP+OR+RPF+Railway+recruitment+2027&format=rss&mkt=en-IN",
    officialUrl: "https://www.rrbapply.gov.in",
  },
];

// Staggered Google News RSS feeds (last 21 days) for Central, Banking, Army/Agniveer & Railway
export const NATIONAL_GOOGLE_RSS_SOURCES = [
  {
    id: "rss-central-en",
    parser: "rss",
    rssVendor: "google",
    category: "Central",
    subCategory: "Central",
    name: "केंद्र शासन भरती अलर्ट (SSC / UPSC / DRDO / GDS)",
    department: "Central Government Recruitment Updates",
    location: "संपूर्ण भारत",
    url: "https://news.google.com/rss/search?q=(%22SSC+CGL%22+OR+%22SSC+CHSL%22+OR+%22SSC+GD%22+OR+%22SSC+MTS%22+OR+UPSC+OR+DRDO+OR+ISRO+OR+%22India+Post+GDS%22+OR+AIIMS+OR+EPFO)+(recruitment+OR+notification+OR+vacancy+OR+admit+card+OR+result)+when:21d&hl=en-IN&gl=IN&ceid=IN:en",
    officialUrl: "https://ssc.gov.in",
  },
  {
    id: "rss-bank-en",
    parser: "rss",
    rssVendor: "google",
    category: "Banking",
    subCategory: "Banking",
    name: "बँकिंग भरती अलर्ट (IBPS / SBI / RBI / NABARD)",
    department: "All India Banking Recruitment Updates",
    location: "संपूर्ण भारत",
    url: "https://news.google.com/rss/search?q=(IBPS+OR+SBI+OR+RBI+OR+NABARD+OR+%22Bank+of+Maharashtra%22)+(recruitment+OR+notification+OR+vacancy+OR+admit+card+OR+result)+when:21d&hl=en-IN&gl=IN&ceid=IN:en",
    officialUrl: "https://www.ibps.in",
  },
  {
    id: "rss-def-en",
    parser: "rss",
    rssVendor: "google",
    category: "Defence",
    subCategory: "Defence",
    name: "आर्मी / अग्निवीर / संरक्षण भरती अलर्ट",
    department: "Indian Army, Agniveer, Navy, Air Force & CAPF Updates",
    location: "संपूर्ण भारत",
    url: "https://news.google.com/rss/search?q=(%22Indian+Army%22+OR+Agniveer+OR+%22Air+Force+Agniveer%22+OR+%22Indian+Navy%22+OR+BSF+OR+CRPF+OR+CISF+OR+NDA+OR+CDS)+(recruitment+OR+bharti+OR+notification+OR+admit+card+OR+result)+when:21d&hl=en-IN&gl=IN&ceid=IN:en",
    officialUrl: "https://joinindianarmy.nic.in",
  },
  {
    id: "rss-rail-en",
    parser: "rss",
    rssVendor: "google",
    category: "Railway",
    subCategory: "Railway",
    name: "रेल्वे भरती अलर्ट (RRB NTPC / Group D / ALP / RPF)",
    department: "Indian Railways RRB Recruitment Updates",
    location: "संपूर्ण भारत",
    url: "https://news.google.com/rss/search?q=(%22RRB+NTPC%22+OR+%22RRB+Group+D%22+OR+%22RRB+ALP%22+OR+%22RRB+JE%22+OR+RPF+OR+%22Railway+Recruitment%22)+(notification+OR+vacancy+OR+exam+date+OR+admit+card+OR+result+OR+calendar)+when:21d&hl=en-IN&gl=IN&ceid=IN:en",
    officialUrl: "https://www.rrbapply.gov.in",
  },
];

// Official portal directory mapped to keywords for RSS alerts.
// IMPORTANT: Check Defence (Indian Army / Navy SSC / Air Force Agniveer / NDA / CDS / CAPF)
// and Banking (including Bank of Maharashtra) BEFORE Maharashtra and Central (SSC / UPSC).
const OFFICIAL_PORTAL_MAP = [
  // 1. Defence — Army, Agniveer, Air Force, Navy, Coast Guard, NDA, CDS, CAPF
  {
    re: /agniveer\s*vayu|air\s*force\s*agniveer|iaf\s*(?:agniveer|intake|recruitment)|indian\s*air\s*force|\bafcat\b|भारतीय\s*वायुदल|वायुदल\s*अग्निवीर/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "भारतीय वायुदल / अग्निवीर वायू (IAF)",
    officialUrl: "https://agnipathvayu.cdac.in",
    applyUrl: "https://agnipathvayu.cdac.in",
  },
  {
    re: /indian\s*navy|navy\s*(?:agniveer|ssr|mr|ssc|officer|recruitment)|भारतीय\s*नौदल|नौदल\s*भरती/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "भारतीय नौदल (Indian Navy)",
    officialUrl: "https://www.joinindiannavy.gov.in",
    applyUrl: "https://www.joinindiannavy.gov.in",
  },
  {
    re: /indian\s*army|army\s*(?:agniveer|bharti|rally|recruitment|cee)|agniveer|agnipath|भारतीय\s*लष्कर|लष्कर\s*भरती|अग्निवीर/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "भारतीय लष्कर / अग्निवीर (Indian Army)",
    officialUrl: "https://joinindianarmy.nic.in",
    applyUrl: "https://joinindianarmy.nic.in",
  },
  {
    re: /coast\s*guard|\bicg\b|तटरक्षक\s*दल/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "भारतीय तटरक्षक दल (Indian Coast Guard)",
    officialUrl: "https://joinindiancoastguard.cdac.in",
    applyUrl: "https://joinindiancoastguard.cdac.in",
  },
  {
    re: /\bnda\b|\bcds\b|national\s*defence\s*academy|combined\s*defence/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "UPSC NDA / CDS (संरक्षण परीक्षा)",
    officialUrl: "https://upsc.gov.in",
    applyUrl: "https://upsconline.nic.in",
  },
  {
    re: /\bbsf\b|border\s*security\s*force|सीमा\s*सुरक्षा\s*दल/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "BSF (सीमा सुरक्षा दल)",
    officialUrl: "https://rectt.bsf.gov.in",
    applyUrl: "https://rectt.bsf.gov.in",
  },
  {
    re: /\bcrpf\b|central\s*reserve\s*police/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "CRPF (केंद्रीय राखीव पोलीस दल)",
    officialUrl: "https://rect.crpf.gov.in",
    applyUrl: "https://rect.crpf.gov.in",
  },
  {
    re: /\bcisf\b|central\s*industrial\s*security/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "CISF (केंद्रीय औद्योगिक सुरक्षा दल)",
    officialUrl: "https://cisfrectt.cisf.gov.in",
    applyUrl: "https://cisfrectt.cisf.gov.in",
  },
  {
    re: /\bitbp\b|\bcapf\b|assam\s*rifles|ssc\s*gd\b|paramilitary/i,
    category: "Defence",
    subCategory: "Defence",
    location: "संपूर्ण भारत",
    sourceName: "CAPF / SSC GD (निमलष्करी दल)",
    officialUrl: "https://ssc.gov.in",
    applyUrl: "https://ssc.gov.in",
  },

  // 2. Banking — Bank of Maharashtra, IBPS, SBI, RBI, NABARD, PSU Banks
  {
    re: /bank\s*of\s*maharashtra|बँक\s*ऑफ\s*महाराष्ट्र/i,
    category: "Banking",
    subCategory: "Banking",
    location: "महाराष्ट्र व संपूर्ण भारत",
    sourceName: "बँक ऑफ महाराष्ट्र (Bank of Maharashtra)",
    officialUrl: "https://bankofmaharashtra.in/current-openings",
    applyUrl: "https://bankofmaharashtra.in/current-openings",
  },
  {
    re: /\bibps\b|crp[\s-]*(?:po|clerk|csa|rrb|so)/i,
    category: "Banking",
    subCategory: "Banking",
    location: "संपूर्ण भारत",
    sourceName: "IBPS (बँकिंग कार्मिक निवड संस्था)",
    officialUrl: "https://www.ibps.in",
    applyUrl: "https://www.ibps.in",
  },
  {
    re: /\bsbi\b|state\s*bank\s*of\s*india|स्टेट\s*बँक\s*ऑफ\s*इंडिया/i,
    category: "Banking",
    subCategory: "Banking",
    location: "संपूर्ण भारत",
    sourceName: "SBI (स्टेट बँक ऑफ इंडिया)",
    officialUrl: "https://sbi.co.in/web/careers",
    applyUrl: "https://sbi.co.in/web/careers",
  },
  {
    re: /\brbi\b|reserve\s*bank\s*of\s*india|रिझर्व्ह\s*बँक/i,
    category: "Banking",
    subCategory: "Banking",
    location: "संपूर्ण भारत",
    sourceName: "RBI (रिझर्व्ह बँक ऑफ इंडिया)",
    officialUrl: "https://opportunities.rbi.org.in",
    applyUrl: "https://opportunities.rbi.org.in",
  },
  {
    re: /\bnabard\b|नाबार्ड/i,
    category: "Banking",
    subCategory: "Banking",
    location: "संपूर्ण भारत",
    sourceName: "NABARD (राष्ट्रीय कृषी व ग्रामीण विकास बँक)",
    officialUrl: "https://www.nabard.org",
    applyUrl: "https://www.nabard.org",
  },
  {
    re: /\bnabfid\b|\boicl\b|bank\s*of\s*baroda|punjab\s*national\s*bank|canara\s*bank|union\s*bank|bank\s*(?:clerk|po|vacancy|recruitment)/i,
    category: "Banking",
    subCategory: "Banking",
    location: "संपूर्ण भारत",
    sourceName: "सार्वजनिक क्षेत्र बँक भरती (Banking)",
    officialUrl: "https://www.ibps.in",
    applyUrl: "https://www.ibps.in",
  },

  // 3. Railway — RRB / RRC / RPF
  {
    re: /\brrb\b|\brrc\b|\brpf\b|railway\s*recruitment|indian\s*railways?|रेल्वे\s*भरती/i,
    category: "Railway",
    subCategory: "Railway",
    location: "संपूर्ण भारत",
    sourceName: "भारतीय रेल्वे भरती मंडळ (RRB / RPF)",
    officialUrl: "https://www.rrbapply.gov.in",
    applyUrl: "https://www.rrbapply.gov.in",
  },

  // 4. Maharashtra State Agencies & PSUs
  {
    re: /\bmpsc\b|राज्यसेवा|संयुक्त पूर्व|महाराष्ट्र लोकसेवा/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "MPSC (महाराष्ट्र लोकसेवा आयोग)",
    officialUrl: "https://mpsc.gov.in",
    applyUrl: "https://mpsconline.gov.in",
  },
  {
    re: /\bmahatransco\b|\bmsetcl\b|महापारेषण/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "महापारेषण (MAHATRANSCO)",
    officialUrl: "https://www.mahatransco.in",
    applyUrl: "https://www.mahatransco.in",
  },
  {
    re: /\bmahadiscom\b|\bmsedcl\b|महावितरण/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "महावितरण (MSEDCL)",
    officialUrl: "https://www.mahadiscom.in/en/recruitment-career-options/",
    applyUrl: "https://www.mahadiscom.in/en/recruitment-career-options/",
  },
  {
    re: /\bmahagenco\b|\bmspgcl\b|महानिर्मिती/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "महानिर्मिती (MAHAGENCO)",
    officialUrl: "https://www.mahagenco.in/career-advertisement",
    applyUrl: "https://www.mahagenco.in/career-advertisement",
  },
  {
    re: /\bmsrtc\b|एसटी महामंडळ|राज्य परिवहन/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "MSRTC (महाराष्ट्र राज्य परिवहन)",
    officialUrl: "https://msrtc.maharashtra.gov.in",
    applyUrl: "https://msrtc.maharashtra.gov.in",
  },
  {
    re: /police bharti|पोलीस भरती|mahapolice|पोलीस शिपाई/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "महाराष्ट्र पोलीस भरती",
    officialUrl: "https://www.mahapolice.gov.in/police-recruitment/",
    applyUrl: "https://www.mahapolice.gov.in/police-recruitment/",
  },
  {
    re: /bombay high court|मुंबई उच्च न्यायालय|उच्च न्यायालयात/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "मुंबई उच्च न्यायालय (Bombay HC)",
    officialUrl: "https://bombayhighcourt.nic.in",
    applyUrl: "https://bombayhighcourt.nic.in",
  },
  {
    re: /arogya\s*vibhag|आरोग्य विभाग|महाराष्ट्र.*डॉक्टर|\bnhm\b|\bdmer\b/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "महाराष्ट्र आरोग्य विभाग / NHM",
    officialUrl: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
    applyUrl: "https://nhm.maharashtra.gov.in/en/notice_category/recruitment/",
  },
  {
    re: /cet cell|mahacet|mht-?cet/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
    sourceName: "State CET Cell महाराष्ट्र",
    officialUrl: "https://cetcell.mahacet.org",
    applyUrl: "https://cetcell.mahacet.org",
  },
  {
    re: /mmrda|mmmocl|मुंबई\s*मेट्रो/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "मुंबई, महाराष्ट्र",
    sourceName: "MMRDA मुंबई",
    officialUrl: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
    applyUrl: "https://mmrda.maharashtra.gov.in/mr/recruitment-data",
  },
  {
    re: /\bbmc\b|\bmcgm\b|बृहन्मुंबई महानगरपालिका/i,
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "मुंबई, महाराष्ट्र",
    sourceName: "BMC मुंबई महानगरपालिका",
    officialUrl: "https://portal.mcgm.gov.in",
    applyUrl: "https://portal.mcgm.gov.in",
  },
  {
    re: /zilla parishad|\bzp\b|जिल्हा परिषद|talathi|तलाठी|kotwal|कोतवाल/i,
    category: "Maharashtra",
    subCategory: "District",
    location: "महाराष्ट्र",
    sourceName: "महाराष्ट्र शासन (ZP / महसूल भरती)",
    officialUrl: "https://maharashtra.gov.in",
    applyUrl: "https://maharashtra.gov.in",
  },

  // 5. Central Government — ISRO, DRDO, India Post GDS, AIIMS, EPFO, UPSC, SSC
  {
    re: /\bisro\b|icrb|ursc|istrac|department\s*of\s*space/i,
    category: "Central",
    subCategory: "CentralPSU",
    location: "संपूर्ण भारत",
    sourceName: "ISRO (भारतीय अंतराळ संशोधन संस्था)",
    officialUrl: "https://www.isro.gov.in/Careers.html",
    applyUrl: "https://www.isro.gov.in/Careers.html",
  },
  {
    re: /\bdrdo\b|ceptam/i,
    category: "Central",
    subCategory: "CentralPSU",
    location: "संपूर्ण भारत",
    sourceName: "DRDO (संरक्षण संशोधन व विकास संस्था)",
    officialUrl: "https://www.drdo.gov.in/drdo/careers",
    applyUrl: "https://www.drdo.gov.in/drdo/careers",
  },
  {
    re: /india\s*post|\bgds\b|gramin\s*dak\s*sevak|भारतीय\s*डाक/i,
    category: "Central",
    subCategory: "Central",
    location: "संपूर्ण भारत",
    sourceName: "भारतीय डाक विभाग (India Post GDS)",
    officialUrl: "https://indiapostgdsonline.gov.in",
    applyUrl: "https://indiapostgdsonline.gov.in",
  },
  {
    re: /\baiims\b|norcet/i,
    category: "Central",
    subCategory: "Central",
    location: "संपूर्ण भारत",
    sourceName: "AIIMS (अखिल भारतीय आयुर्विज्ञान संस्था)",
    officialUrl: "https://www.aiimsexams.ac.in",
    applyUrl: "https://www.aiimsexams.ac.in",
  },
  {
    re: /\bepfo\b|\besic\b/i,
    category: "Central",
    subCategory: "Central",
    location: "संपूर्ण भारत",
    sourceName: "EPFO / ESIC (केंद्र शासन)",
    officialUrl: "https://www.epfindia.gov.in",
    applyUrl: "https://upsc.gov.in",
  },
  {
    re: /\bupsc\b|geo[\s-]*scientist|civil\s*services|केंद्रीय\s*लोकसेवा/i,
    category: "Central",
    subCategory: "Central",
    location: "संपूर्ण भारत",
    sourceName: "UPSC (केंद्रीय लोकसेवा आयोग)",
    officialUrl: "https://upsc.gov.in",
    applyUrl: "https://upsconline.nic.in",
  },
  {
    re: /\bssc\b|staff\s*selection\s*commission|कर्मचारी\s*निवड\s*आयोग/i,
    category: "Central",
    subCategory: "Central",
    location: "संपूर्ण भारत",
    sourceName: "SSC (कर्मचारी निवड आयोग)",
    officialUrl: "https://ssc.gov.in",
    applyUrl: "https://ssc.gov.in",
  },
  {
    re: /central\s*government|केंद्र\s*शासन|\bntpc\b|\bongc\b|\bbhel\b|\bgail\b|\bhal\b|\bbel\b|\bbarc\b|sarkari\s*naukri/i,
    category: "Central",
    subCategory: "Central",
    location: "संपूर्ण भारत",
    sourceName: "केंद्र शासन भरती (Central Govt)",
    officialUrl: "https://www.ncs.gov.in",
    applyUrl: "",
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

  // DD Month YYYY or DD-Mon-YYYY or DD-Mon-YY (e.g., 30-Jan-2027, 23-Dec-26)
  m = text.match(/\b(\d{1,2})[\s-]+([A-Za-z]+)[\s,-]+(20\d{2}|\d{2})\b/);
  if (m) {
    const mo = MONTHS_MAP[m[2].toLowerCase()];
    const dNum = Number(m[1]);
    const yearStr = m[3].length === 2 ? `20${m[3]}` : m[3];
    if (mo && dNum >= 1 && dNum <= 31) {
      return `${yearStr}-${mo}-${String(dNum).padStart(2, "0")}`;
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
    /\b(?:ISRO:ICRB|URSC|ISTRAC|VSSC|SDSC|LPSC):[A-Za-z0-9()/_:-]{3,28}/i,
    /\b(?:CRP[\s-]*(?:RRBs?|PO|Clerk|CSA|SO)[\s–-]*[IVX0-9]+|CEN\s*(?:No\.?)?\s*[0-9]{1,2}\/20\d{2}|Intake\s*0?[0-9]\/20\d{2})\b/i,
    /(?:MSEBHCL|MSEDCL|MSPGCL|MSETCL|MPSC|Advt\.?|Advertisement|Public\s+Notice|Notification|जाहिरात)\s*(?:No\.?|क्र\.?)?\s*[:#-]?\s*([A-Z0-9]{1,8}\s*\/\s*20\d{2}(?:\s*(?:to|&|-)\s*[A-Z0-9]{1,8}\s*\/\s*20\d{2})?)/i,
    /\b(?:Advt\.?\s*No\.?|CEN\s*No\.?|जाहिरात\s*क्र\.?)\s*[:#-]?\s*([A-Za-z0-9/._:-]{3,28})/i,
  ];
  for (const re of patterns) {
    const m = s.match(re);
    if (m) {
      const val = m[1] || m[0];
      if (val) return val.replace(/\s+/g, " ").trim();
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
  // Mask out exam/pay level markers like "Level 1", "Tier 2", "Paper 1", "Grade A" before counting vacancies
  const s = normalizeDigits(text).replace(
    /\b(?:level|tier|paper|phase|stage|scale|part|shift|round|batch|intake)\s*[-:]?\s*\d{1,2}\b/gi,
    " "
  );
  const m1 = s.match(
    /(?:^|[^\d])(\d{1,3}(?:,\d{2,3})+|\d{1,6})\s*(?:\+?\s*)?(?:(?:more|new|total|defence|assistant|manager|administrative|medical|technical|clerical|staff|officer|driver|group\s*[a-d]|grade\s*[a-d])\s+){0,3}(?:posts?\b|positions?\b|vacanc(?:y|ies)\b|seats?\b|officers?\b|पदे|पदांची|पदांसाठी|जागा|जागांवर|जागांसाठी|डॉक्टरांची|वाहन\s*चालक)/i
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
    /admit\s*card|hall\s*ticket|प्रवेशपत्र|call\s*letter|city\s*(?:intimation\s*)?slip|exam\s*city|exam\s*date|exam\s*schedule|exam\s*calendar|timetable|वेळापत्रक|interview\s*schedule|written\s*exam|cbt.*scheduled|scheduled\s+on|examination\s+for.*held\s+on|to\s+be\s+held\s+on|schedule\s+for/i.test(
      hay
    )
  ) {
    return "HallTicket";
  }
  if (
    /\bresult\b|\bresults\b|निकाल|merit\s*list|selection\s*(?:list|panel)|select\s*list|waiting\s*list|provisional\s*allotment|shortlisted|score\s*card|\bmarks\b\s*20\d{2}|\bmarks\b.*released|response\s*sheet|eligible\s*(?:&|and|\/)?\s*(?:non[\s-]*eligible|ineligible)\s*list|list\s+of\s+eligible|provisional\s+list|final\s+(?:selection|merit|list)|cut[\s-]*off|answer\s*key|document\s+verification|गुणयादी|निवड\s*यादी|प्रतीक्षा\s*यादी|पात्र[\s/-]*अपात्र/i.test(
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
    /fair\s*price\s*shop|ration\s*shop|aaple\s*sarkar.*service\s*centre|seva\s*kendra.*licen|allocation\s+of\s+works|dpdc\/scp\s+scheme|e-?tender|\btender\b|quotation|auction|immovable\s+propert|annual\s+property|annexure-?a|persons\s+with\s+disabilities.*publishing|citizen\s+charter|electoral\s+roll|voter\s+list|swachh|smart\s+meter|solar\s+pump|empanelment\s+of\s+agency|policies,\s*rules|social\s+responsibility|\bcsr\b|archived\s+advertisements/i;
  if (blocked.test(hay)) return false;

  if (sourceType === "mahadiscom" || sourceType === "ibps" || sourceType === "isro") {
    return /advt|advertisement|recruitment|exam|examination|proficiency|result|selection|select\s*list|waiting\s*list|provisional\s*allotment|apprentice|trainee|verification|interview|bharti|cadre|post\s+of|registration|apply\s+online|cbt|call\s*letter|admit\s*card|vacancy|जाहिरात|भरती|परीक्षा|निकाल/i.test(
      hay
    );
  }

  return true;
}

export function isRelevantRssAlert(
  title,
  sourcePublisher = "",
  expectedCategory = "Maharashtra"
) {
  const hay = `${title || ""} ${sourcePublisher || ""}`.trim();
  if (hay.length < 15) return false;

  // Hard block crime, scams, practice papers, school/college board exams, clickbait & non-MH state boards
  const blocked =
    /\bscam\b|\bfraud\b|cyber\s*fraud|siphoned|बनावट|बडतर्फ|dismissed|suspended|arrested|\barrest\b|murder|accident|suicide|protest|morcha|आंदोलन|घोटाळा|फसवणूक|लाच|\bbribe\b|duty\s*meet|instagram|facebook|youtube|reels|viral|cricket|ipl|bollywood|weather|rain\s*alert|stock\s*market|share\s*price|सराव\s*पेपर|practice\s*paper|mock\s*test|question\s*paper|model\s*paper|पेपरफुटी|paper\s*leak|चौकशी\s*आयोग|नाराजी|मंत्रिमंडळाचे.*निर्णय|cabinet\s*decision|plans\s+upsc-style|रखडणार|difference\s+between|check\s+their\s+salar|salary\s+comparison|year[\s-]*wise\s+vacancy|recruitment\s+strategy|important\s+books|best\s+books|preparation\s+tips|how\s+to\s+prepare|may\s+be\s+paused|make\s+strides|jobs\s+in\s+\d+\s+years|defends.*result|malpractice|maharashtra\s+board|msbshse|\bhsc\b|class(?:es)?\s*10|class\s*12|10th\s+board|12th\s+board|cbse\s+board|icse\s+board|\bxat\b|\bcat\s+20\d{2}\b|\bneet\b|\bjee\s+(?:main|advanced)\b|\bcuet\b|\bgate\s+20\d{2}\b|top\s+\d*\s*government\s+(?:exams|jobs)|high[\s-]*paying|\bosssc\b|\bupsssc\b|\bbpsc\b|\bwbssc\b|\btnpsc\b|\bapsc\b|\bhssc\b|\brsmssb\b|\bmppsc\b|\bukpsc\b|\bjpsc\b|\bkpsc\b|\btspsc\b|\bappsc\b|\bopsc\b|\bcgpsc\b|\bgsssb\b|j\s*&\s*k\s*bank|no\s+candidates\s+are\s+qualified|aadhaar\s+biometric\s+advisory|football|nfl|premier\s+league|social\s+security\s+payroll|adhd/i;
  if (blocked.test(hay)) return false;

  const hasRecruitmentAction =
    /bharti|भरती|recruitment|recruit\s+for|vacancy|vacancies|notification|जाहिरात|admit\s*card|hall\s*ticket|call\s*letter|city\s*(?:intimation\s*)?slip|प्रवेशपत्र|\bresult\b|\bresults\b|निकाल|exam\s*date|exam\s*schedule|exam\s*calendar|timetable|वेळापत्रक|mega\s*bharti|मेगा\s*भरती|\bposts?\b|\bpositions?\b|पदांची|पदांसाठी|पदे|merit\s*list|provisional\s*allotment|shortlisted|cut[\s-]*off|answer\s*key|score\s*card|\bmarks\b.*released|apply\s*online|registration\s+(?:begins|starts|open|closes|from)|application\s+deadline|intake\s+0?\d\/20\d{2}/i.test(
      hay
    );
  if (!hasRecruitmentAction) return false;

  if (expectedCategory === "Maharashtra") {
    const hasMaharashtraEntity =
      /maharashtra|महाराष्ट्र|\bmpsc\b|mahatransco|महापारेषण|mahadiscom|महावितरण|mahagenco|महानिर्मिती|\bmsrtc\b|एसटी महामंडळ|परिवहन\s*विभाग|मोटार\s*वाहन\s*विभाग|police\s*bharti|पोलीस\s*भरती|arogya\s*vibhag|आरोग्य\s*विभाग|talathi|तलाठी|zilla\s*parishad|जिल्हा\s*परिषद|bombay\s*high\s*court|उच्च\s*न्यायालय|\bmahacet\b|cet\s*cell|\bmmrda\b|\bbmc\b|saralseva|सरळसेवा|राज्यसेवा|kotwal|कोतवाल|vanrakshak|वनरक्षक|anganwadi|अंगणवाडी/i.test(
        hay
      );
    return hasMaharashtraEntity;
  }

  const hasNationalEntity =
    /\bssc\b|staff\s*selection|\bupsc\b|\bisro\b|\bdrdo\b|india\s*post|\bgds\b|gramin\s*dak|\baiims\b|\bepfo\b|\besic\b|central\s*government|केंद्र\s*शासन|\bibps\b|\bsbi\b|state\s*bank\s*of\s*india|\brbi\b|\bnabard\b|\bnabfid\b|\boicl\b|bank\s*of\s*maharashtra|bank\s*(?:clerk|po|vacancy|recruitment)|indian\s*army|army\s*agniveer|agniveer|agnipath|indian\s*navy|navy\s*(?:ssc|officer|agniveer)|air\s*force|iaf\s*(?:agniveer|intake)|coast\s*guard|\bbsf\b|\bcrpf\b|\bcisf\b|\bitbp\b|\bcapf\b|\bnda\b|\bcds\b|\bafcat\b|\brrb\b|\brrc\b|\brpf\b|railway\s*recruitment|indian\s*railways?|लष्कर|अग्निवीर|नौदल|वायुदल|रेल्वे|बँक/i.test(
      hay
    );
  return hasNationalEntity;
}

export function mapOfficialPortalForAlert(text, fallbackCategory = "Maharashtra") {
  const s = String(text || "");
  for (const entry of OFFICIAL_PORTAL_MAP) {
    if (entry.re.test(s)) return entry;
  }
  if (fallbackCategory === "Banking") {
    return {
      category: "Banking",
      subCategory: "Banking",
      location: "संपूर्ण भारत",
      sourceName: "सार्वजनिक क्षेत्र बँक भरती (Banking)",
      officialUrl: "https://www.ibps.in",
      applyUrl: "https://www.ibps.in",
    };
  }
  if (fallbackCategory === "Defence") {
    return {
      category: "Defence",
      subCategory: "Defence",
      location: "संपूर्ण भारत",
      sourceName: "भारतीय संरक्षण / आर्मी अग्निवीर भरती",
      officialUrl: "https://joinindianarmy.nic.in",
      applyUrl: "https://joinindianarmy.nic.in",
    };
  }
  if (fallbackCategory === "Railway") {
    return {
      category: "Railway",
      subCategory: "Railway",
      location: "संपूर्ण भारत",
      sourceName: "भारतीय रेल्वे भरती मंडळ (RRB / RPF)",
      officialUrl: "https://www.rrbapply.gov.in",
      applyUrl: "https://www.rrbapply.gov.in",
    };
  }
  if (fallbackCategory === "Central") {
    return {
      category: "Central",
      subCategory: "Central",
      location: "संपूर्ण भारत",
      sourceName: "केंद्र शासन भरती (Central Govt)",
      officialUrl: "https://www.ncs.gov.in",
      applyUrl: "",
    };
  }
  return {
    category: "Maharashtra",
    subCategory: "StatePSU",
    location: "महाराष्ट्र",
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

export function inferAgeLimitMarathi(
  title,
  desc = "",
  section = "Bharti",
  category = ""
) {
  const titleRaw = normalizeDigits(title || "");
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

  // 2. Defence — check specific post in title first so generic descriptions never override
  if (/agniveer|agnipath|अग्निवीर/i.test(titleRaw)) {
    return "17.5 ते 21 वर्षे (अग्निवीर योजनेनुसार — मूळ जाहिरात पहा)";
  }
  if (/\bnda\b|national\s*defence\s*academy/i.test(titleRaw)) {
    return "16.5 ते 19.5 वर्षे (अविवाहित उमेदवारांसाठी — UPSC जाहिरातीनुसार)";
  }
  if (/\bcds\b|combined\s*defence|\bafcat\b|indian\s*navy.*officer|navy\s*ssc/i.test(titleRaw)) {
    return "19 ते 25 वर्षे (अकादमी / शाखेनुसार — अधिकृत जाहिरात पहा)";
  }
  if (/\bbsf\b|\bcrpf\b|\bcisf\b|\bitbp\b|\bcapf\b|coast\s*guard|ssc\s*gd\b|indian\s*army/i.test(titleRaw)) {
    return "खुला प्रवर्ग: 18 ते 25 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट (पदानुसार)";
  }

  // 3. Banking — RBI, NABARD, IBPS, SBI, Bank of Maharashtra
  if (/\brbi\b|\bnabard\b|\bnabfid\b|\boicl\b/i.test(raw)) {
    return "खुला प्रवर्ग: 21 ते 30 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट";
  }
  if (
    /\bibps\b|\bsbi\b|bank\s*of\s*maharashtra|bank\s*(?:clerk|po|recruitment|vacancy)|crp[\s-]*(?:po|clerk|csa|rrb|so)/i.test(
      raw
    ) ||
    category === "Banking"
  ) {
    return "खुला प्रवर्ग: 20 ते 28/30 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट";
  }

  // 4. Railway — RRB NTPC, Group D, ALP, JE, RPF
  if (/\brrb\b|\brrc\b|\brpf\b|railway|रेल्वे/i.test(raw) || category === "Railway") {
    return "खुला प्रवर्ग: 18 ते 33/36 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट";
  }

  // 5. Central Government — India Post GDS, UPSC, SSC, ISRO, DRDO, AIIMS
  if (/india\s*post|\bgds\b|gramin\s*dak/i.test(raw)) {
    return "खुला प्रवर्ग: 18 ते 40 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट";
  }
  if (/\bupsc\b|\bepfo\b|geo[\s-]*scientist/i.test(raw)) {
    return "खुला प्रवर्ग: 21 ते 32 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट";
  }
  if (/\bssc\b|staff\s*selection/i.test(raw)) {
    return "खुला प्रवर्ग: 18 ते 27/30 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट";
  }
  if (/\bisro\b|\bdrdo\b|department\s*of\s*space|\baiims\b|norcet/i.test(raw)) {
    return "खुला प्रवर्ग: 18 ते 30/35 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट";
  }

  // 6. Role-accurate Maharashtra Government recruitment age limits in Marathi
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
  if (category === "Central") {
    return "खुला प्रवर्ग: 18 ते 30/35 वर्षे | OBC: +3 वर्षे, SC/ST: +5 वर्षे सूट (केंद्र शासन नियम)";
  }
  if (category === "Defence") {
    return "17.5 ते 25 वर्षे (पदानुसार — अधिकृत संरक्षण जाहिरात पहा)";
  }
  return "खुला प्रवर्ग: 18 ते 38 वर्षे | मागासवर्ग (SC/ST/OBC): 18 ते 43 वर्षे (5 वर्षे सूट)";
}

export function inferQualificationMarathi(
  title,
  desc = "",
  section = "Bharti",
  category = ""
) {
  if (section !== "Bharti") return "";
  const titleRaw = String(title || "");
  const raw = `${title || ""} ${desc || ""}`;

  // Defence — check title first so generic descriptions never override
  if (/agniveer|agnipath|अग्निवीर/i.test(titleRaw)) {
    return "10वी / 12वी उत्तीर्ण (GD / Technical / Clerk / SSR / MR पदानुसार)";
  }
  if (/\bnda\b|national\s*defence\s*academy/i.test(titleRaw)) {
    return "12वी उत्तीर्ण (आर्मी / नेव्ही / एअर फोर्स विंगनुसार)";
  }
  if (/\bcds\b|combined\s*defence|\bafcat\b|indian\s*navy.*officer|navy\s*ssc/i.test(titleRaw)) {
    return "संबंधित शाखेतील पदवी / B.E. / B.Tech (अधिकृत जाहिरातीनुसार)";
  }
  if (/\bbsf\b|\bcrpf\b|\bcisf\b|\bitbp\b|\bcapf\b|coast\s*guard|ssc\s*gd\b/i.test(titleRaw)) {
    return "10वी / 12वी / पदवी / संबंधित तांत्रिक पात्रता (जाहिरातीनुसार)";
  }

  // Banking
  if (/\brbi\b|\bnabard\b|\bnabfid\b|\boicl\b/i.test(raw)) {
    return "संबंधित शाखेतील पदवी / पदव्युत्तर पदवी (जाहिरातीनुसार)";
  }
  if (
    /\bibps\b|\bsbi\b|bank\s*of\s*maharashtra|bank\s*(?:clerk|po|recruitment|vacancy)/i.test(
      raw
    ) ||
    category === "Banking"
  ) {
    return "कोणत्याही शाखेतील पदवी (Graduate) — अधिकृत जाहिरातीनुसार";
  }

  // Railway
  if (/\brrb\b|\brrc\b|\brpf\b|railway|रेल्वे/i.test(raw) || category === "Railway") {
    return "10वी / 12वी / ITI / पदवी (RRB CEN पदानुसार)";
  }

  // Central Govt
  if (/india\s*post|\bgds\b|gramin\s*dak/i.test(raw)) {
    return "10वी उत्तीर्ण व स्थानिक भाषेचे ज्ञान (जाहिरातीनुसार)";
  }
  if (/\bupsc\b|\bepfo\b|geo[\s-]*scientist/i.test(raw)) {
    return "मान्यताप्राप्त विद्यापीठाची पदवी / संबंधित पात्रता (UPSC जाहिरातीनुसार)";
  }
  if (/\bssc\b|staff\s*selection/i.test(raw)) {
    return "10वी / 12वी / पदवी (SSC परीक्षेनुसार — अधिकृत जाहिरात पहा)";
  }
  if (/\bisro\b|\bdrdo\b|department\s*of\s*space/i.test(raw)) {
    return "ITI / डिप्लोमा / B.Sc / B.E. / B.Tech (पदानुसार)";
  }

  // Maharashtra & General Role-Based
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
  [/\bIndian Army\b/gi, "भारतीय लष्कर"],
  [/\bIndian Navy\b/gi, "भारतीय नौदल"],
  [/\bIndian Air Force\b/gi, "भारतीय वायुदल"],
  [/\bAirforce\b/gi, "वायुदल"],
  [/\bAgniveer\s*Vayu\b/gi, "अग्निवीर वायू"],
  [/\bAgniveer\b/gi, "अग्निवीर"],
  [/\bCentral Government\b/gi, "केंद्र शासन"],
  [/\bGovernment Jobs\b/gi, "सरकारी नोकऱ्या"],
  [/\bBank of Maharashtra\b/gi, "बँक ऑफ महाराष्ट्र"],
  [/\bState Bank of India\b/gi, "स्टेट बँक ऑफ इंडिया"],
  [/\bReserve Bank of India\b/gi, "रिझर्व्ह बँक ऑफ इंडिया"],
  [/\bIndia Post\b/gi, "भारतीय डाक विभाग"],
  [/\bRailway Recruitment\b/gi, "रेल्वे भरती"],
  [/\bRailway\b/gi, "रेल्वे"],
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
  [/\bAssistant Manager\b/gi, "सहाय्यक व्यवस्थापक"],
  [/\bAdministrative Officers?\b/gi, "प्रशासकीय अधिकारी"],
  [/\bHigh School Teacher\b/gi, "माध्यमिक शिक्षक"],
  [/\bContractual\b/gi, "कंत्राटी"],
  [/\bon Contract Basis\b/gi, "कंत्राटी तत्त्वावर"],
  [/\bDirect Recruitment\b/gi, "थेट भरती"],
  [/\bRecruitment\b/gi, "भरती"],
  [/\bAdvertisement\b/gi, "जाहिरात"],
  [/\bNotification\b/gi, "अधिसूचना"],
  [/\bPublic Notice\b/gi, "जाहीर सूचना"],
  [/\bCorrigendum\b/gi, "शुद्धीपत्रक"],
  [/\bProvisional Allotment\b/gi, "तात्पुरते वाटप यादी"],
  [/\bSelection Panel\b/gi, "निवड यादी"],
  [/\bFinal Selection and Waiting List\b/gi, "अंतिम निवड व प्रतीक्षा यादी"],
  [/\bFinal Selection List\b/gi, "अंतिम निवड यादी"],
  [/\bFinal Waiting List\b/gi, "अंतिम प्रतीक्षा यादी"],
  [/\bWaiting List\b/gi, "प्रतीक्षा यादी"],
  [/\bSelection List\b/gi, "निवड यादी"],
  [/\bMerit List\b/gi, "गुणवत्ता यादी"],
  [/\bDocument Verification\b/gi, "कागदपत्र पडताळणी"],
  [/\bList of eligible candidates\b/gi, "पात्र उमेदवारांची यादी"],
  [/\bAdmit Card\b/gi, "प्रवेशपत्र"],
  [/\bHall Ticket\b/gi, "प्रवेशपत्र"],
  [/\bCall Letter\b/gi, "प्रवेशपत्र"],
  [/\bCity Intimation Slip\b/gi, "परीक्षा शहर सूचना"],
  [/\bCity Slip\b/gi, "परीक्षा शहर स्लिप"],
  [/\bExam Calendar\b/gi, "परीक्षा वेळापत्रक"],
  [/\bRevised Schedule\b/gi, "सुधारित वेळापत्रक"],
  [/\bSchedule\b/gi, "वेळापत्रक"],
  [/\bExamination\b/gi, "परीक्षा"],
  [/\bExam Date\b/gi, "परीक्षा दिनांक"],
  [/\bResult\b/gi, "निकाल"],
  [/\bVacancy|Vacancies\b/gi, "रिक्त पदे"],
  [/\bPosts?\b/gi, "पदे"],
  [/\bRegistration\b/gi, "नोंदणी"],
  [/\bApply Online\b/gi, "ऑनलाइन अर्ज करा"],
  [/\bDistrict\b/gi, "जिल्हा"],
  [/\bTaluka\b/gi, "तालुका"],
  [/\bSubDivision|Sub-Division\b/gi, "उपविभाग"],
  [/\bMaharashtra\b/gi, "महाराष्ट्र"],
];

export function cleanTranslatedMarathiTitle(text) {
  let out = String(text || "").trim();
  if (!out) return "";
  out = out
    .replace(/भर्ती/g, "भरती")
    .replace(/ॲडमिट\s*कार्ड|एडमिट\s*कार्ड|हॉल\s*तिकीट/g, "प्रवेशपत्र")
    .replace(/\(\s*(?:OUT|रिलीझ)\s*\)/gi, "")
    .replace(/\s+(?:बाहेर|आऊट|आउट)(?=[\s,:;—–.-]|$)/g, " जाहीर")
    .replace(/\s*,\s*येथे\s+थेट\s+लिंक.*$/u, "")
    .replace(/\s*;\s*येथे\s+थेट\s+लिंक.*$/u, "")
    .replace(/\s*[:;—–,-]+\s*$/u, "")
    .replace(/\s{2,}/g, " ")
    .trim();
  return out;
}

export function sanitizeRssHeadline(rawTitle, { section = "Bharti", posts = "" } = {}) {
  let out = stripHtml(rawTitle);
  if (!out) return "";

  const hadMpsc = /\bmpsc\b/i.test(out);

  // 1. Remove publisher hype prefixes & politician speaker prefixes
  out = out
    .replace(/^\s*\(\s*OUT\s*\)\s*/i, "")
    .replace(
      /^\s*(?:good\s+news|big\s+update|breaking(?:\s+news)?|latest\s+update|alert|exclusive|watch|read)\s*[:!\-–—]\s*/i,
      ""
    )
    .replace(/^\s*[A-Za-z0-9\s]{2,24}\bExclusive\s*[:\-–—]\s*/i, "")
    .replace(/^\s*[A-Z][a-z]{2,15}\s+[A-Z][a-z]{2,15}\s*:\s*(?=[\u0900-\u097f])/u, "")
    .replace(/स्पर्धा\s*परीक्षार्थींना\s*मोठा\s*दिलासा!\s*/gu, "")
    .replace(/(?:मोठी\s*बातमी|खुशखबर|चांगली\s*बातमी)\s*[:!—–-]\s*/gu, "");

  // 2. Replace urgency/clickbait phrasing with factual wording
  out = out
    .replace(
      /\bonly\s+\d+\s+days?\s+left\s+to\s+apply\s+for\s+(\d[\d,]*)\s+(?:posts?|vacancies|positions?)/i,
      "$1 Posts"
    )
    .replace(/\ba\s+massive\s+recruitment\s+drive\s+for\s+/i, "Recruitment for ")
    .replace(/\bwill\s+take\s+place\s+at\s+/i, "at ")
    .replace(/\blink\s+activat(?:ed|e)\b/gi, "Released")
    .replace(/\(\s*OUT\s*\)/gi, "Released")
    .replace(
      /\bOUT\b(?=[\s,:;—–.-]|$)/gi,
      section === "Result" ? "Declared" : "Released"
    )
    .replace(/मोठी\s*संधी/gu, "भरती");

  // 3. Remove embedded third-party/portal domains inside news headlines (official URL is shown separately)
  out = out.replace(
    /\s*(?:at|on|@)\s+(?:https?:\/\/)?(?:www\.)?[a-z0-9.-]+\.(?:gov\.in|nic\.in|ac\.in|co\.in|org|in|com)\b/gi,
    ""
  );

  // 4. Strip trailing clickbait / CTA clauses (Download PDF, Check direct link, Steps, Syllabus, truncated RSS tails)
  const trailingJunkPatterns = [
    /\s*[,;|–—:-]\s*(?:direct\s+)?(?:download\s+)?link(?:\s+to\s+\w+)?(?:\s+active|\s+here)?\b.*$/i,
    /\s*[,;|–—:-]\s*check\s+(?:all|full|direct|your|steps|schedule|vacancies|application|bank|exam|chte|how|more|details|eligibility|updates|notification|here)\b.*$/i,
    /\s*[,;|–—:-]\s*download\s+(?:steps|[a-z0-9/&-]{1,18}(?:\s+[a-z0-9/&-]{1,18}){0,3}\s+(?:admit\s*card|hall\s*ticket|call\s*letter|e-?admit\s*card|pdf|merit\s*list|result|score\s*card)|admit\s*card|hall\s*ticket|call\s*letter|e-?admit\s*card|pdf|merit\s*list|result|score\s*card)\b.*$/i,
    /\s*[,;|–—:-]\s*(?:here['’]?s\s+how|know\s+(?:more|how|details)|how\s+to\s+(?:apply|download|check)|steps\s+to\s+\w+)\b.*$/i,
    /\s*[,;|–—:-]\s*(?:syllabus|exam\s*pattern|selection\s*process|salary)\b.*$/i,
    /\s*[,;|–—:-]\s*apply\s+online\s+(?:here|now)\s*$/i,
    /\s*\|\s*[A-Za-z0-9\s]+(?:Bharti|Recruitment)\s*20\d{2}\s*$/i,
    /\s*;\s*[A-Za-z]{1,6}\s*$/,
  ];
  for (let pass = 0; pass < 3; pass += 1) {
    const before = out;
    for (const re of trailingJunkPatterns) {
      out = out.replace(re, "");
    }
    if (out === before) break;
  }

  // 5. Clean leftover standalone punctuation & whitespace
  out = out
    .replace(/\s*\(\s*Released\s*\)/gi, " Released")
    .replace(/\bReleased\s+Released\b/gi, "Released")
    .replace(/\bDeclared\s+Declared\b/gi, "Declared")
    .replace(/\s*[,;|–—:-]+\s*$/g, "")
    .replace(/\s{2,}/g, " ")
    .trim();

  if (hadMpsc && !/\bmpsc\b/i.test(out)) {
    out = `MPSC ${out}`;
  }

  // Ensure factual post count isn't lost if clickbait trimming removed it
  const cleanPosts = String(posts || "").trim();
  const alreadyHasThousandCount =
    cleanPosts.endsWith(",000+") && /हजार|thousand/i.test(out);
  if (
    cleanPosts &&
    cleanPosts !== "जाहिरातीनुसार" &&
    !alreadyHasThousandCount &&
    !normalizeDigits(out).replace(/,/g, "").includes(cleanPosts.replace(/,/g, ""))
  ) {
    out = `${out} (${cleanPosts} ${isMostlyMarathi(out) ? "पदे" : "Posts"})`;
  }

  return out.slice(0, 200).trim();
}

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
      return {
        ...item,
        title: cleanTranslatedMarathiTitle(item.title),
      };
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
      title: cleanTranslatedMarathiTitle(translatedTitle || item.title),
      summary:
        translatedSummary ||
        `${item.department || "अधिकृत विभाग"} मार्फत प्रकाशित अधिकृत सूचना. अर्ज करण्यापूर्वी मूळ जाहिरात PDF व अधिकृत पोर्टल तपासा.`,
    };
  });
}

function buildRecord({
  source,
  title,
  desc = "",
  category = "",
  subCategory = "",
  jobLocation = "",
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
  const resolvedCategory = category || source.category || "Maharashtra";
  const resolvedSubCategory =
    subCategory ||
    source.subCategory ||
    (resolvedCategory === "Maharashtra" ? "StatePSU" : resolvedCategory);
  const resolvedLocation =
    jobLocation ||
    source.location ||
    (resolvedCategory === "Maharashtra" ? "महाराष्ट्र" : "संपूर्ण भारत");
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
    category: resolvedCategory,
    subCategory: resolvedSubCategory,
    department: sourceName || source.name,
    title: cleanTitle,
    advtNo,
    summary: hasDistinctDesc
      ? cleanDesc
      : `${sourceName || source.name} मार्फत प्रकाशित अधिकृत सूचना. अर्ज करण्यापूर्वी मूळ जाहिरात PDF व अधिकृत पोर्टल अवश्य तपासा.`,
    postRows: [],
    posts: posts || (section === "Bharti" ? "जाहिरातीनुसार" : ""),
    qualification: inferQualificationMarathi(
      cleanTitle,
      cleanDesc,
      section,
      resolvedCategory
    ),
    ageLimit: inferAgeLimitMarathi(
      cleanTitle,
      cleanDesc,
      section,
      resolvedCategory
    ),
    jobLocation: resolvedLocation,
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

export function parseIsroHtml(html, source, nowMs = Date.now()) {
  const results = [];
  const src = String(html || "");
  for (const tdMatch of src.matchAll(/<td[^>]*class="[^"]*\bnews\b[^"]*"[^>]*>([\s\S]*?)<\/td>/gi)) {
    const cell = tdMatch[1];
    const linkMatch = cell.match(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/i);
    if (!linkMatch) continue;
    const href = linkMatch[1];
    const title = stripHtml(linkMatch[2]).replace(/\s*Read\s*More\s*$/i, "").trim();
    if (!title || title.length < 18) continue;
    if (/no\s+candidates\s+are\s+qualified/i.test(title)) continue;
    if (!isRelevantOfficialNotice(title, "", "isro")) continue;

    // Extract "dated: DD.MM.YYYY" or "dated DD-MM-YYYY"
    const datedMatch = title.match(/dated\s*:?\s*(\d{1,2}[-/.]\d{1,2}[-/.]20\d{2})/i);
    const postDate = datedMatch ? parseIndianDateToIso(datedMatch[1]) : "";
    const isPdf = /\.pdf(?:$|\?)/i.test(href);
    const resolvedLink = toSafeHttpsUrl(href, source.url) || source.officialUrl;

    results.push(
      buildRecord({
        source,
        category: "Central",
        subCategory: "CentralPSU",
        jobLocation: "संपूर्ण भारत",
        title,
        desc: "ISRO (भारतीय अंतराळ संशोधन संस्था — केंद्र शासन) अधिकृत भरती व परीक्षा सूचना.",
        postDate,
        pdfUrl: isPdf ? resolvedLink : "",
        shortNoticeUrl: !isPdf ? resolvedLink : "",
        officialUrl: resolvedLink,
        nowMs,
      })
    );
    if (results.length >= 10) break;
  }
  return results;
}

export function parseIbpsHtml(html, source, nowMs = Date.now()) {
  const results = [];
  const src = String(html || "");
  const seenHref = new Set();

  for (const m of src.matchAll(/<a[^>]+href=["']([^"']+)["'][^>]*>([\s\S]*?)<\/a>/gi)) {
    const href = m[1];
    const title = stripHtml(m[2]);
    if (!title || title.length < 20 || title.length > 210) continue;

    const safeHref = toSafeHttpsUrl(href, source.url);
    if (!safeHref || seenHref.has(safeHref)) continue;

    const isApplyPortal = /ibpsreg\.ibps\.in/i.test(safeHref);
    const isPdf = /\.pdf(?:$|\?)/i.test(safeHref);
    const isSpecificNotice =
      /provisional\s+allotment|advertisement\s+for|recruitment\s+of|apply\s+online|call\s+letter|admit\s+card|result\s+of|score\s*card|registration\s+from/i.test(
        title
      );
    if (!isApplyPortal && !isPdf && !isSpecificNotice) continue;
    if (!isRelevantOfficialNotice(title, "", "ibps")) continue;

    seenHref.add(safeHref);
    const regDateMatch = title.match(
      /(?:from|dated?)\s*:?\s*(\d{1,2}[\s-]+[A-Za-z]+[\s,-]+(?:20\d{2}|\d{2})|\d{1,2}[-/.]\d{1,2}[-/.]20\d{2})/i
    );
    const startDate = regDateMatch ? parseIndianDateToIso(regDateMatch[1]) : "";
    const portal = mapOfficialPortalForAlert(title, "Banking");

    results.push(
      buildRecord({
        source,
        category: "Banking",
        subCategory: "Banking",
        jobLocation: "संपूर्ण भारत",
        title,
        desc: "IBPS (बँकिंग कार्मिक निवड संस्था) अधिकृत बँकिंग व संलग्न संस्था पोर्टल सूचना.",
        startDate,
        postDate: startDate,
        pdfUrl: isPdf ? safeHref : "",
        applyUrl: isApplyPortal ? safeHref : "",
        shortNoticeUrl: !isPdf && !isApplyPortal ? safeHref : "",
        officialUrl: isApplyPortal || isPdf ? source.officialUrl : safeHref,
        sourceName: portal.sourceName,
        nowMs,
      })
    );
    if (results.length >= 12) break;
  }
  return results;
}

export function parseGoogleNewsRss(xml, source, nowMs = Date.now()) {
  const results = [];
  const src = String(xml || "");
  const expectedCategory = source.category || "Maharashtra";

  for (const itemMatch of src.matchAll(/<item>([\s\S]*?)<\/item>/gi)) {
    const block = itemMatch[1];
    const rawTitle = stripHtml(block.match(/<title>([\s\S]*?)<\/title>/i)?.[1]);
    const rawPubDate = stripHtml(block.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.[1]);
    const publisher = stripHtml(
      block.match(/<(?:news:)?source[^>]*>([\s\S]*?)<\/(?:news:)?source>/i)?.[1]
    );

    // Remove trailing " - Publisher" suffix added by Google News / Bing News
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
    cleanTitle = cleanTitle
      .replace(/\s*[-–—]\s*[a-z0-9.-]+\.(?:in|com|org|net)\s*$/i, "")
      .trim();

    if (!isRelevantRssAlert(cleanTitle, publisher, expectedCategory)) continue;

    const detectedSection = detectSection(cleanTitle);
    const detectedPosts = extractPostCount(cleanTitle);
    const factualTitle = sanitizeRssHeadline(cleanTitle, {
      section: detectedSection,
      posts: detectedPosts,
    });
    if (factualTitle.length < 12) continue;

    const postDate = parseIndianDateToIso(rawPubDate);
    const portal = mapOfficialPortalForAlert(cleanTitle, expectedCategory);
    const resolvedCategory = portal.category || expectedCategory;
    const regionLabel =
      resolvedCategory === "Maharashtra"
        ? "महाराष्ट्र भरती / परीक्षा अपडेट"
        : resolvedCategory === "Banking"
        ? "बँकिंग भरती / परीक्षा अपडेट"
        : resolvedCategory === "Defence"
        ? "संरक्षण दल भरती / परीक्षा अपडेट"
        : resolvedCategory === "Railway"
        ? "भारतीय रेल्वे (RRB) भरती / परीक्षा अपडेट"
        : "केंद्र शासन भरती / परीक्षा अपडेट";

    results.push(
      buildRecord({
        source,
        category: resolvedCategory,
        subCategory: portal.subCategory || source.subCategory || resolvedCategory,
        jobLocation: portal.location || source.location || "संपूर्ण भारत",
        title: factualTitle,
        desc: `${portal.sourceName} संदर्भित ताजी ${regionLabel}. अचूक अटी, वयोमर्यादा व ऑनलाइन अर्जासाठी खालील अधिकृत शासकीय पोर्टल तपासा.`,
        postDate,
        shortNoticeUrl: "",
        applyUrl: portal.applyUrl,
        officialUrl: portal.officialUrl,
        sourceName: portal.sourceName,
        isRssAlert: true,
        nowMs,
      })
    );
    if (results.length >= 12) break;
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
  if (!a.department || !b.department) return false;
  if (
    a.category !== b.category ||
    a.department !== b.department ||
    a.section !== b.section
  ) {
    return false;
  }
  // Same agency + same numeric post count (e.g., 35,600 vs 35600) => same recruitment news
  if (a.posts && b.posts && a.posts !== "जाहिरातीनुसार") {
    const numA = String(a.posts).replace(/,/g, "").trim();
    const numB = String(b.posts).replace(/,/g, "").trim();
    if (numA && numA === numB) return true;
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

export function mergeAndDeduplicateUpdates(records, nowMs = Date.now(), maxItems = 150) {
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

  // Sort: active upcoming deadlines & official state/central/banking/defence updates first, then newest
  const rank = (item) => {
    const isExpired = item.tag === "Expired";
    const isOfficial = item.sourceType !== "rss";
    const isMajorAgency =
      item.subCategory === "StatePSU" ||
      item.subCategory === "CentralPSU" ||
      item.category === "Banking" ||
      item.category === "Defence" ||
      item.category === "Central" ||
      item.category === "Railway";
    const isClosingSoon = item.tag === "Last Day" || item.tag === "Closing Soon";
    let score = 0;
    if (!isExpired) score += 1000;
    if (isClosingSoon) score += 220;
    if (isOfficial) score += 100;
    if (isMajorAgency) score += 70;
    return score;
  };

  kept.sort((a, b) => {
    const rDiff = rank(b) - rank(a);
    if (rDiff !== 0) return rDiff;
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });

  if (kept.length <= maxItems) {
    return kept;
  }

  // Guarantee fair representation for Central, Banking, Defence, and Railway alongside Maharashtra
  const selected = [];
  const selectedIds = new Set();
  const reservedCategories = ["Central", "Banking", "Defence", "Railway"];
  const perCategoryReserve = Math.max(8, Math.floor(maxItems * 0.16));

  for (const cat of reservedCategories) {
    let added = 0;
    for (const item of kept) {
      if (item.category === cat && !selectedIds.has(item.id)) {
        selected.push(item);
        selectedIds.add(item.id);
        added += 1;
        if (added >= perCategoryReserve || selected.length >= maxItems) break;
      }
    }
  }

  for (const item of kept) {
    if (selected.length >= maxItems) break;
    if (!selectedIds.has(item.id)) {
      selected.push(item);
      selectedIds.add(item.id);
    }
  }

  selected.sort((a, b) => {
    const rDiff = rank(b) - rank(a);
    if (rDiff !== 0) return rDiff;
    return (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0);
  });

  return selected;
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
    } else if (source.parser === "isro") {
      items = parseIsroHtml(body, source, nowMs);
    } else if (source.parser === "ibps") {
      items = parseIbpsHtml(body, source, nowMs);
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

function sleep(ms) {
  return new Promise((resolve) => setTimeout(resolve, ms));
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
  concurrency = 12,
  includeAllDistricts = true,
  includeNational = true,
  serverlessFast = false,
  googleRssDelayMs = 650,
  maxItems = 150,
  translateToMarathi = true,
  translateTimeoutMs = 4500,
  nowMs = Date.now(),
} = {}) {
  const districtSubset = includeAllDistricts
    ? DISTRICT_S3WAAS_SOURCES
    : DISTRICT_S3WAAS_SOURCES.slice(0, 12);

  // Direct official portals + Bing News RSS can run safely in parallel (zero 429 rate-limits)
  const parallelSources = [
    ...STATE_AGENCY_SOURCES,
    ...(includeNational ? NATIONAL_AGENCY_SOURCES : []),
    ...(includeNational ? NATIONAL_BING_RSS_SOURCES : []),
    ...districtSubset,
  ];

  // Google News RSS feeds are staggered sequentially to prevent HTTP 429 throttling
  const googleRssSources = [
    ...STATE_EXAM_RSS_SOURCES,
    ...(includeNational && !serverlessFast ? NATIONAL_GOOGLE_RSS_SOURCES : []),
  ];

  const [parallelResults, googleResults] = await Promise.all([
    runWithConcurrency(parallelSources, concurrency, (src) =>
      fetchSource(src, timeoutMs, nowMs)
    ),
    (async () => {
      const out = [];
      const gapMs = serverlessFast ? Math.min(googleRssDelayMs, 250) : googleRssDelayMs;
      for (let i = 0; i < googleRssSources.length; i += 1) {
        if (i > 0 && gapMs > 0) await sleep(gapMs);
        out.push(await fetchSource(googleRssSources[i], timeoutMs, nowMs));
      }
      return out;
    })(),
  ]);

  const sources = [...parallelSources, ...googleRssSources];
  const sourceResults = [...parallelResults, ...googleResults];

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

  const categoryCounts = {
    Maharashtra: items.filter((i) => i.category === "Maharashtra").length,
    Central: items.filter((i) => i.category === "Central").length,
    Banking: items.filter((i) => i.category === "Banking").length,
    Defence: items.filter((i) => i.category === "Defence").length,
    Railway: items.filter((i) => i.category === "Railway").length,
  };

  return {
    generatedAt: new Date(nowMs).toISOString(),
    generatedAtMs: nowMs,
    generatedAtIST: formatDateTimeIST(nowMs),
    language: "mr",
    region: "महाराष्ट्र व केंद्र शासन (Maharashtra + Central, Banking, Army/Agniveer, Railway)",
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
    categoryCounts,
    items,
  };
}
