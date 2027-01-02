const ENV_DEFAULT_UPI = String(import.meta.env?.VITE_DEFAULT_UPI_ID || "").trim();
const ENV_WHATSAPP_PHONE = String(import.meta.env?.VITE_WHATSAPP_PHONE || "").trim();

export const CONFIG = {
  name: "AFD Cyber Cafe & Print Hub",
  upiId: ENV_DEFAULT_UPI || "yourshop@upi",
  adminPin: "1234",
  license: {
    plan: "Monthly Cyber Cafe License (₹499/mo)",
    status: "Active",
  },
  defaultUser: {
    name: "Customer",
    phone: "",
    wallet: 0,
    trialsLeft: 0,
    activePlan: null,
  },
  sponsored: {
    label: "SPONSORED",
    title: "Online Janseva Kendra",
    subtitle:
      "Tax ID Card, Photo ID Print, Passport Photo, Online Form & Color Printing - Best Rates!",
    contactPhone: ENV_WHATSAPP_PHONE || "8007682488",
  },
};

export const INITIAL_SETTINGS = {
  shopName: CONFIG.name,
  upiId: CONFIG.upiId,
  upiQrImage: "",
  whatsappPhone: CONFIG.sponsored.contactPhone,
  adminPassword: CONFIG.adminPin,
  licenseExpiryMs: new Date("2027-01-14T10:12:31+05:30").getTime(),
  sponsorEnabled: true,
  sponsorTitle: CONFIG.sponsored.title,
  sponsorSubtitle: CONFIG.sponsored.subtitle,
  sponsorLink: `https://wa.me/91${CONFIG.sponsored.contactPhone.replace(/\D/g, "").slice(-10)}`,
  sponsorImageUrl: "",
  adsenseEnabled: false,
  adsenseClient: "ca-pub-XXXXXXXXXXXXXXXX",
  adsenseSlotTop: "1234567890",
  adsenseSlotBottom: "0987654321",
};

export const INITIAL_USERS = [];

export const VALID_LICENSE_KEYS = ["CAFE-30DAYS", "MONTHLY499"];

export const CATEGORIES = [
  { id: "all", label: "All Tools" },
  { id: "photo", label: "Photo & Passport" },
  { id: "pdf", label: "PDF Tools" },
  { id: "idcard", label: "ID Card Print" },
  { id: "exam", label: "Govt Exam Tools" },
];

export const INITIAL_TOOLS = [
  { id: "photoSign", icon: "🪪", title: "Photo + Signature Merger", desc: "Combine passport photo & signature in one sheet", price: 30, category: "exam", trial: true, enabled: true },
  { id: "multiId", icon: "📋", title: "Multi-ID Card A4 Sheet", desc: "Place multiple ID cards on single A4 sheet", price: 40, category: "idcard", trial: true, enabled: true },
  { id: "docScanner", icon: "📑", title: "Document Scanner", desc: "Clean high-contrast scan enhancement", price: 15, category: "pdf", trial: true, enabled: true },
  { id: "passport", icon: "📷", title: "12 Photos (4x6)", desc: "Passport photo sheet 3x4 clean grid", price: 50, category: "photo", trial: true, enabled: true },
  { id: "passport6", icon: "🖼️", title: "6 Photos (4x6)", desc: "6 passport photos on 4x6 sheet", price: 30, category: "photo", trial: true, enabled: true },
  { id: "crop", icon: "✂️", title: "Crop Image", desc: "Crop photo freely or fixed ratio", price: 10, category: "photo", trial: true, enabled: true },
  { id: "resize", icon: "📐", title: "Resize Photo", desc: "Resize image to exact pixel width/height", price: 10, category: "photo", trial: true, enabled: true },
  { id: "compressImg", icon: "🗜️", title: "Compress Image", desc: "Reduce image file size by quality %", price: 10, category: "photo", trial: true, enabled: true },
  { id: "mirror", icon: "🪞", title: "Mirror Image", desc: "Flip Image or PDF horizontally (lossless)", price: 10, category: "photo", trial: true, enabled: true },
  { id: "pdfToJpg", icon: "🖼️", title: "PDF to JPG", desc: "Convert PDF pages into JPG images", price: 20, category: "pdf", trial: true, enabled: true },
  { id: "jpgToPdf", icon: "📑", title: "JPG to PDF", desc: "Multiple images merge into single PDF", price: 20, category: "pdf", trial: true, enabled: true },
  { id: "mergePdf", icon: "🔗", title: "Merge PDF", desc: "Combine multiple PDFs into one file", price: 20, category: "pdf", trial: true, enabled: true },
  { id: "splitPdf", icon: "📄", title: "Split PDF", desc: "Apni pasand ke pages nikalein", price: 20, category: "pdf", trial: true, enabled: true },
  { id: "compressPdf", icon: "📉", title: "Compress PDF", desc: "Optimize and compress PDF file", price: 20, category: "pdf", trial: true, enabled: true },
  { id: "idCardPrint", icon: "🆔", title: "ID Card Print", desc: "Front + Back auto/free crop on A4 sheet", price: 20, category: "idcard", trial: true, enabled: true },
  { id: "panEditor", icon: "💳", title: "Form ID Size Editor", desc: "Photo, sign, doc & PDF editor", price: 20, category: "exam", trial: true, enabled: true },
];

export const INITIAL_PLANS = [
  {
    id: "starter",
    name: "Student Saver",
    price: 99,
    validity: "30 Days",
    discountPercent: 20,
    badge: "Popular",
    perks: ["20% off on all utility & print tools", "5 extra free tool trials", "Fast counter pickup"],
  },
  {
    id: "pro",
    name: "Janseva Pro",
    price: 249,
    validity: "90 Days",
    discountPercent: 35,
    badge: "Best Value",
    perks: ["35% off on Passport Photo, PDF & ID tools", "15 extra free tool trials", "Priority WhatsApp & QR print queue"],
  },
  {
    id: "office",
    name: "Cafe & Office Max",
    price: 499,
    validity: "90 Days",
    discountPercent: 50,
    badge: "Max Savings",
    perks: ["50% off on all tools and bulk prints", "Discounted photo crop & resize", "Direct counter support"],
  },
];

export function readStore(key, fallback) {
  try {
    const raw = localStorage.getItem(key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}