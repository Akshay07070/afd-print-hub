const LANG_KEY = "afd_v5_lang";

export const SUPPORTED_LANGS = [
  { id: "hi", label: "HI" },
  { id: "mr", label: "मराठी" },
  { id: "en", label: "EN" },
];

export const TRANSLATIONS = {
  hi: {
    navHome: "🏠 Home",
    navIdCard: "🪪 ID Card A4",
    navShop: "🏪 My Shop & QR",
    navWallet: "💳 My Wallet",
    navPremium: "✨ Premium Plans",
    logout: "Logout",
    privacyBadge: "🔒 Privacy Safe: Files print hone ke baad auto-delete ho jaati hain",
    closingSoon: "⏰ Closing Soon",
    showExpired: "Expired dikhayein",
    copyWa: "📋 Copy Message",
    copiedWa: "✅ Copied!",
  },
  mr: {
    navHome: "🏠 मुख्यपृष्ठ",
    navIdCard: "🪪 ओळखपत्र A4",
    navShop: "🏪 माझे दुकान व QR",
    navWallet: "💳 माझे वॉलेट",
    navPremium: "✨ प्रीमियम प्लॅन्स",
    logout: "बाहेर पडा",
    privacyBadge: "🔒 गोपनीयता सुरक्षित: प्रिंटनंतर फाइल्स आपोआप डिलीट होतात",
    closingSoon: "⏰ अंतिम तारीख जवळ",
    showExpired: "मुदत संपलेल्या दाखवा",
    copyWa: "📋 संदेश कॉपी करा",
    copiedWa: "✅ कॉपी झाले!",
  },
  en: {
    navHome: "🏠 Home",
    navIdCard: "🪪 ID Card A4",
    navShop: "🏪 My Shop & QR",
    navWallet: "💳 My Wallet",
    navPremium: "✨ Premium Plans",
    logout: "Logout",
    privacyBadge: "🔒 Privacy Safe: Uploaded files auto-delete after printing",
    closingSoon: "⏰ Closing Soon",
    showExpired: "Show Expired",
    copyWa: "📋 Copy Message",
    copiedWa: "✅ Copied!",
  },
};

export function getStoredLang() {
  try {
    const val = localStorage.getItem(LANG_KEY);
    return TRANSLATIONS[val] ? val : "hi";
  } catch {
    return "hi";
  }
}

export function setStoredLang(lang) {
  const valid = TRANSLATIONS[lang] ? lang : "hi";
  try {
    localStorage.setItem(LANG_KEY, valid);
  } catch {
    // ignore storage errors
  }
  return valid;
}

export function t(lang, key) {
  return TRANSLATIONS[lang]?.[key] || TRANSLATIONS.hi[key] || key;
}
