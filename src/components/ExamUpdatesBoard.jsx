import { useCallback, useEffect, useRef, useState } from "react";
import bundledSnapshot from "../data/maharashtraBhartiSnapshot.json";
import {
  buildPageNumbers,
  buildWhatsAppText,
  computeTotalPosts,
  formatDateIN,
  formatSyncStampIN,
  getDefaultAgeLimitForCategory,
  getMarathiCategoryLabel,
  getMarathiSectionLabel,
  getMarathiTagLabel,
  isClosingSoonUpdate,
  isExpiredUpdate,
  isSafeHttps,
  mergeExamUpdateFeeds,
  paginateItems,
  parsePostRows,
  rowsToTextarea,
} from "../utils/examHelpers";

const DB_URL =
  "https://" +
  "afdprinthub-default-rtdb.asia-southeast1." +
  "firebasedatabase.app";

const AUTO_FEED_CACHE_KEY = "afd_v5_all_gov_bharti_mr_v4";
const HIDDEN_AUTO_IDS_KEY = "afd_v5_hidden_auto_exam_ids";
const DAILY_SNAPSHOT_URL = "/data/maharashtra-bharti.json";
const LIVE_API_URL = "/api/maharashtra-bharti";
const JAHIRAT_PER_PAGE = 10;
const DEFAULT_MH_AGE_LIMIT =
  "खुला प्रवर्ग: 18 ते 38 वर्षे | मागासवर्ग (SC/ST/OBC): 18 ते 43 वर्षे (5 वर्षे सूट)";

const CATEGORY_CHIPS = [
  { id: "All", label: "सर्व (All)" },
  { id: "ClosingSoon", label: "⏰ लवकरच बंद" },
  { id: "Central", label: "🇮🇳 केंद्र शासन" },
  { id: "Banking", label: "🏦 बँकिंग" },
  { id: "Defence", label: "🪖 आर्मी / अग्निवीर" },
  { id: "Railway", label: "🚆 रेल्वे" },
  { id: "Maharashtra", label: "महाराष्ट्र" },
  { id: "StatePSU", label: "🏛️ राज्य व महामंडळे" },
  { id: "District", label: "📍 जिल्हा भरती" },
];

const EMPTY_FORM = {
  id: "",
  section: "Bharti",
  category: "Maharashtra",
  title: "",
  advtNo: "",
  summary: "",
  postRowsText: "",
  posts: "",
  qualification: "",
  ageLimit: DEFAULT_MH_AGE_LIMIT,
  jobLocation: "महाराष्ट्र",
  feeText: "",
  applyMode: "ऑनलाइन अर्ज",
  startDate: "",
  lastDate: "",
  examDateText: "नंतर कळविण्यात येईल",
  tag: "Active",
  shortNoticeUrl: "",
  pdfUrl: "",
  applyUrl: "",
  officialUrl: "https://",
};

const DEFAULT_UPDATES = [
  {
    id: "mh-mpsc-portal",
    section: "Bharti",
    category: "Maharashtra",
    title: "MPSC राज्यसेवा व गट ब/क — अधिकृत भरती माहिती",
    advtNo: "अधिकृत सूचना पहा",
    summary:
      "महाराष्ट्र लोकसेवा आयोगामार्फत विविध संवर्ग पदांसाठी ऑनलाइन अर्ज प्रक्रिया राबविली जाते. अर्ज करण्यापूर्वी मूळ जाहिरात तपासा.",
    postRows: [{ name: "विविध संवर्ग पदे", count: "जाहिरातीनुसार" }],
    posts: "जाहिरातीनुसार",
    qualification: "पदवी किंवा जाहिरातीनुसार पात्रता",
    ageLimit: "18 ते 38 वर्षे (राखीव प्रवर्गास सूट)",
    jobLocation: "महाराष्ट्र",
    feeText: "खुला प्रवर्ग / मागासवर्ग: अधिकृत सूचनेनुसार",
    applyMode: "Online",
    postDate: "2026-12-31",
    updatedDate: "2027-01-01",
    startDate: "",
    lastDate: "2027-02-10",
    examDateText: "नंतर कळविण्यात येईल",
    tag: "Active",
    shortNoticeUrl: "https://mpsc.gov.in",
    pdfUrl: "",
    applyUrl: "https://mpsconline.gov.in",
    officialUrl: "https://mpsc.gov.in",
  },
  {
    id: "rrb-apply-portal",
    section: "Bharti",
    category: "Railway",
    title: "रेल्वे भरती मंडळ (RRB) — गट ड व तांत्रिक पदे माहिती",
    advtNo: "अधिकृत CEN सूचना पहा",
    summary:
      "भारतीय रेल्वेतील विविध पदांसाठी ऑनलाइन अर्ज मागविले जातात. अचूक पदसंख्या व अटी अधिकृत पोर्टलवर पहाव्यात.",
    postRows: [
      { name: "पॉइंट्समन / ट्रॅक मेंटेनर", count: "जाहिरातीनुसार" },
      { name: "तांत्रिक सहाय्यक पदे", count: "जाहिरातीनुसार" },
    ],
    posts: "अधिकृत सूचनेनुसार",
    qualification: "10वी / ITI (अधिकृत सूचनेनुसार)",
    ageLimit: "अधिकृत सूचनेनुसार",
    jobLocation: "संपूर्ण भारत",
    feeText: "सर्वसाधारण व राखीव प्रवर्ग: सूचनेनुसार",
    applyMode: "Online",
    postDate: "2026-12-31",
    updatedDate: "2027-01-01",
    startDate: "2027-01-05",
    lastDate: "2027-02-03",
    examDateText: "नंतर कळविण्यात येईल",
    tag: "Active",
    shortNoticeUrl: "https://rrbapply.gov.in",
    pdfUrl: "",
    applyUrl: "https://rrbapply.gov.in",
    officialUrl: "https://rrbapply.gov.in",
  },
  {
    id: "ht-rrb",
    section: "HallTicket",
    category: "Railway",
    title: "RRB परीक्षा प्रवेशपत्र व सिटी स्लिप — अधिकृत पोर्टल",
    advtNo: "",
    summary:
      "नोंदणी क्रमांक व जन्मतारीख वापरून अधिकृत पोर्टलवरून प्रवेशपत्र डाउनलोड करा.",
    postRows: [],
    posts: "",
    qualification: "",
    ageLimit: "",
    jobLocation: "",
    feeText: "",
    applyMode: "Online",
    postDate: "2026-12-31",
    updatedDate: "2027-01-01",
    startDate: "",
    lastDate: "",
    examDateText: "",
    tag: "",
    shortNoticeUrl: "",
    pdfUrl: "",
    applyUrl: "https://rrbapply.gov.in",
    officialUrl: "https://rrbapply.gov.in",
  },
  {
    id: "res-upsc",
    section: "Result",
    category: "Central",
    title: "UPSC लेखी व अंतिम निकाल PDF — अधिकृत संकेतस्थळ",
    advtNo: "",
    summary:
      "केंद्रीय लोकसेवा आयोगाचे ताजे निकाल अधिकृत वेबसाइटवर उपलब्ध आहेत.",
    postRows: [],
    posts: "",
    qualification: "",
    ageLimit: "",
    jobLocation: "",
    feeText: "",
    applyMode: "Online",
    postDate: "2026-12-31",
    updatedDate: "2027-01-01",
    startDate: "",
    lastDate: "",
    examDateText: "",
    tag: "",
    shortNoticeUrl: "",
    pdfUrl: "",
    applyUrl: "https://upsc.gov.in",
    officialUrl: "https://upsc.gov.in",
  },
];

function getTagStyle(tag) {
  if (tag === "Last Day" || tag === "Closing Soon") {
    return {
      bg: "#fef2f2",
      border: "#fecaca",
      color: "#b91c1c",
    };
  }
  if (tag === "Extended") {
    return {
      bg: "#fffbeb",
      border: "#fde68a",
      color: "#b45309",
    };
  }
  return {
    bg: "#ecfdf5",
    border: "#a7f3d0",
    color: "#047857",
  };
}

function getCategoryBadgeStyle(category) {
  if (category === "Central") {
    return { bg: "#eef2ff", border: "#c7d2fe", color: "#3730a3", accent: "#4338ca" };
  }
  if (category === "Banking") {
    return { bg: "#ecfdf5", border: "#a7f3d0", color: "#065f46", accent: "#059669" };
  }
  if (category === "Defence") {
    return { bg: "#fefce8", border: "#fde047", color: "#854d0e", accent: "#a16207" };
  }
  if (category === "Railway") {
    return { bg: "#f0f9ff", border: "#bae6fd", color: "#0369a1", accent: "#0284c7" };
  }
  return { bg: "#f0fdfa", border: "#99f6e4", color: "#0f766e", accent: "#0f766e" };
}

function checkStoredPremium() {
  try {
    const rawUser = JSON.parse(localStorage.getItem("afd_v5_user") || "null");
    return Boolean(rawUser && rawUser.activePlan);
  } catch {
    return false;
  }
}

function buildWhatsAppUrl(targetList, activeDetail, targetPhone = "") {
  const text = buildWhatsAppText(targetList, activeDetail);
  const digits = String(targetPhone || "")
    .replace(/\D/g, "")
    .slice(-10);
  const recipient = digits.length === 10 ? `91${digits}` : "";
  const qs = new URLSearchParams({ text }).toString();
  const base = recipient
    ? ["https://wa.me", recipient].join("/")
    : "https://wa.me";
  return `${base}?${qs}`;
}

function readCachedAutoFeed() {
  try {
    const raw = JSON.parse(localStorage.getItem(AUTO_FEED_CACHE_KEY) || "null");
    if (raw && Array.isArray(raw.items) && raw.items.length > 0) return raw;
  } catch {
    // ignore storage errors
  }
  return null;
}

function saveCachedAutoFeed(payload) {
  try {
    if (!payload || !Array.isArray(payload.items) || payload.items.length === 0) return;
    localStorage.setItem(
      AUTO_FEED_CACHE_KEY,
      JSON.stringify({
        generatedAt: payload.generatedAt || new Date().toISOString(),
        generatedAtIST: payload.generatedAtIST || formatSyncStampIN(payload.generatedAt || Date.now()),
        sourcesSucceeded: Number(payload.sourcesSucceeded) || 0,
        sourcesChecked: Number(payload.sourcesChecked) || 0,
        items: payload.items.slice(0, 150),
      })
    );
  } catch {
    // ignore storage quota errors
  }
}

function readHiddenAutoIds() {
  try {
    const raw = JSON.parse(localStorage.getItem(HIDDEN_AUTO_IDS_KEY) || "[]");
    return new Set(Array.isArray(raw) ? raw.map(String) : []);
  } catch {
    return new Set();
  }
}

function markHiddenAutoId(id) {
  if (!id) return;
  try {
    const next = readHiddenAutoIds();
    next.add(String(id));
    localStorage.setItem(
      HIDDEN_AUTO_IDS_KEY,
      JSON.stringify(Array.from(next).slice(-400))
    );
  } catch {
    // ignore storage errors
  }
}

function isValidFeedPayload(data) {
  return Boolean(data && typeof data === "object" && Array.isArray(data.items) && data.items.length > 0);
}

function pickNewerSnapshot(a, b) {
  const validA = isValidFeedPayload(a);
  const validB = isValidFeedPayload(b);
  if (validA && !validB) return a;
  if (!validA && validB) return b;
  if (!validA && !validB) return null;
  const tsA = Date.parse(a.generatedAt || "") || Number(a.generatedAtMs) || 0;
  const tsB = Date.parse(b.generatedAt || "") || Number(b.generatedAtMs) || 0;
  return tsA >= tsB ? a : b;
}

export default function ExamUpdatesBoard({
  isEditor = false,
  user = null,
  activePostId,
  onOpenPost,
  onClosePost,
}) {
  const initialSnapshot = pickNewerSnapshot(readCachedAutoFeed(), bundledSnapshot);
  const [items, setItems] = useState(() =>
    mergeExamUpdateFeeds({
      snapshotItems: initialSnapshot?.items || [],
      fallbackItems: DEFAULT_UPDATES,
      hiddenIds: readHiddenAutoIds(),
    })
  );
  const [syncMeta, setSyncMeta] = useState(() =>
    initialSnapshot
      ? {
          generatedAtIST:
            initialSnapshot.generatedAtIST ||
            formatSyncStampIN(initialSnapshot.generatedAt),
          sourcesSucceeded: Number(initialSnapshot.sourcesSucceeded) || 0,
          sourcesChecked: Number(initialSnapshot.sourcesChecked) || 0,
          mode: "daily",
        }
      : {
          generatedAtIST: "",
          sourcesSucceeded: 0,
          sourcesChecked: 0,
          mode: "loading",
        }
  );
  const [syncing, setSyncing] = useState(false);
  const [selectedCat, setSelectedCat] = useState("All");
  const [searchText, setSearchText] = useState("");
  const [internalActiveId, setInternalActiveId] = useState("");
  const [showForm, setShowForm] = useState(isEditor);
  const [waNumber, setWaNumber] = useState(
    () => localStorage.getItem("afd_v5_exam_wa") || ""
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [note, setNote] = useState("");
  const [showExpired, setShowExpired] = useState(false);
  const [copiedWa, setCopiedWa] = useState(false);
  const [bhartiPage, setBhartiPage] = useState(1);
  const [hallPage, setHallPage] = useState(1);
  const [resultPage, setResultPage] = useState(1);
  const mountedRef = useRef(true);
  const bhartiListTopRef = useRef(null);

  const resetPages = () => {
    setBhartiPage(1);
    setHallPage(1);
    setResultPage(1);
  };

  const isControlledPost = typeof onOpenPost === "function";
  const activeId = isControlledPost ? String(activePostId || "") : internalActiveId;

  const openPostPage = (id) => {
    const cleanId = String(id || "").trim();
    if (!cleanId) return;
    if (isControlledPost) {
      onOpenPost(cleanId);
    } else {
      setInternalActiveId(cleanId);
      if (isEditor) setShowForm(false);
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const closePostPage = () => {
    if (typeof onClosePost === "function") {
      onClosePost();
    } else {
      setInternalActiveId("");
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  };

  const hasPremium =
    Boolean(isEditor) || Boolean(user?.activePlan) || checkStoredPremium();

  const loadAllFeeds = useCallback(
    async ({ forceLive = false, pushCloud = false } = {}) => {
      const hiddenIds = readHiddenAutoIds();
      let snapshotPayload = pickNewerSnapshot(readCachedAutoFeed(), bundledSnapshot);
      let livePayload = null;
      let cloudItems = [];

      const applyMerged = (mode) => {
        if (!mountedRef.current) return;
        const merged = mergeExamUpdateFeeds({
          cloudItems,
          liveItems: livePayload?.items || [],
          snapshotItems: snapshotPayload?.items || [],
          fallbackItems: DEFAULT_UPDATES,
          hiddenIds,
        });
        const primaryAuto = livePayload || snapshotPayload;
        if (primaryAuto && isValidFeedPayload(primaryAuto)) {
          const bestSourcesSucceeded = Math.max(
            Number(livePayload?.sourcesSucceeded) || 0,
            Number(snapshotPayload?.sourcesSucceeded) || 0
          );
          const bestSourcesChecked = Math.max(
            Number(livePayload?.sourcesChecked) || 0,
            Number(snapshotPayload?.sourcesChecked) || 0
          );
          const generatedAtIST =
            primaryAuto.generatedAtIST || formatSyncStampIN(primaryAuto.generatedAt);
          const mergedAutoItems = merged.filter((x) => x.autoSynced);
          saveCachedAutoFeed({
            generatedAt: primaryAuto.generatedAt,
            generatedAtIST,
            sourcesSucceeded: bestSourcesSucceeded,
            sourcesChecked: bestSourcesChecked,
            items: mergedAutoItems.length > 0 ? mergedAutoItems : primaryAuto.items,
          });
          setSyncMeta({
            generatedAtIST,
            sourcesSucceeded: bestSourcesSucceeded,
            sourcesChecked: bestSourcesChecked,
            mode,
          });
        }
        if (merged.length > 0) {
          setItems(merged);
        }
      };

      const fetchSnapshot = fetch(DAILY_SNAPSHOT_URL, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (isValidFeedPayload(data)) {
            snapshotPayload = pickNewerSnapshot(data, snapshotPayload);
            applyMerged(livePayload ? "live" : "daily");
          }
        })
        .catch(() => null);

      const fetchCloud = fetch(`${DB_URL}/exam_updates.json`, { cache: "no-store" })
        .then((res) => (res.ok ? res.json() : null))
        .then((data) => {
          if (data && typeof data === "object") {
            cloudItems = Object.values(data).filter((x) => x && x.id && x.title);
            applyMerged(livePayload ? "live" : snapshotPayload ? "daily" : "cloud");
          }
        })
        .catch(() => null);

      const liveQuery = new URLSearchParams();
      if (forceLive) liveQuery.set("refresh", "1");
      if (pushCloud) liveQuery.set("sync", "1");
      const liveUrl = liveQuery.toString()
        ? `${LIVE_API_URL}?${liveQuery.toString()}`
        : LIVE_API_URL;

      const fetchLive = fetch(liveUrl, { cache: "no-store" })
        .then((res) => {
          const ct = res.headers.get("content-type") || "";
          if (!res.ok || !ct.includes("application/json")) return null;
          return res.json();
        })
        .then((data) => {
          if (isValidFeedPayload(data)) {
            livePayload = data;
            applyMerged("live");
          }
        })
        .catch(() => null);

      await Promise.allSettled([fetchSnapshot, fetchCloud, fetchLive]);
      return {
        liveCount: livePayload?.items?.length || 0,
        snapshotCount: snapshotPayload?.items?.length || 0,
        cloudCount: cloudItems.length,
        syncedFirebase: Boolean(livePayload?.firebaseSync?.synced),
      };
    },
    []
  );

  useEffect(() => {
    mountedRef.current = true;
    loadAllFeeds({ forceLive: false, pushCloud: false });
    return () => {
      mountedRef.current = false;
    };
  }, [loadAllFeeds]);

  const handleRefreshLive = async () => {
    if (syncing) return;
    setSyncing(true);
    try {
      const result = await loadAllFeeds({ forceLive: true, pushCloud: isEditor });
      if (result.liveCount > 0) {
        setNote(
          `✅ महाराष्ट्र व केंद्र शासन, बँकिंग, आर्मी/अग्निवीर व रेल्वेचे ${result.liveCount} ताजे अपडेट्स लाइव्ह सिंक झाले!${
            result.syncedFirebase ? " (Cloud DB अपडेट झाले)" : ""
          }`
        );
      } else if (result.snapshotCount > 0) {
        setNote(
          `✅ दैनिक ऑटो-फीडमधील ${result.snapshotCount} सरकारी भरती व परीक्षा अपडेट्स अद्यतनित आहेत.`
        );
      } else {
        setNote("इंटरनेट तपासा — जतन केलेली यादी दाखवली आहे.");
      }
    } finally {
      if (mountedRef.current) setSyncing(false);
    }
  };

  const handleSave = async (e) => {
    e.preventDefault();
    if (!isEditor) return;
    const cleanTitle = form.title.trim();
    const cleanOfficial = form.officialUrl.trim();
    if (cleanTitle.length < 5) {
      setNote("Kripya apne shabdon me kam se kam 5 akshar ka title likhein.");
      return;
    }
    if (!isSafeHttps(cleanOfficial)) {
      setNote("Sirf valid https:// official portal URL daalein.");
      return;
    }

    const parsedRows = parsePostRows(form.postRowsText);
    const todayIso = new Date().toISOString().slice(0, 10);
    const isEditing = Boolean(form.id);
    const recordId = isEditing ? form.id : `upd-${Date.now()}`;
    const existing = items.find((x) => x.id === recordId);

    const record = {
      id: recordId,
      section: form.section,
      category: form.category,
      subCategory: existing?.subCategory || (form.category === "Maharashtra" ? "StatePSU" : form.category),
      department: existing?.department || "",
      title: cleanTitle,
      advtNo: form.advtNo.trim(),
      summary: form.summary.trim(),
      postRows: parsedRows,
      posts: form.posts.trim() || computeTotalPosts(parsedRows, ""),
      qualification: form.qualification.trim(),
      ageLimit: form.ageLimit.trim(),
      jobLocation: form.jobLocation.trim(),
      feeText: form.feeText.trim(),
      applyMode: form.applyMode.trim() || "Online",
      postDate: existing?.postDate || todayIso,
      updatedDate: todayIso,
      startDate: form.startDate.trim(),
      lastDate: form.lastDate.trim(),
      examDateText: form.examDateText.trim(),
      tag: form.tag,
      shortNoticeUrl: isSafeHttps(form.shortNoticeUrl)
        ? form.shortNoticeUrl.trim()
        : "",
      pdfUrl: isSafeHttps(form.pdfUrl) ? form.pdfUrl.trim() : "",
      applyUrl: isSafeHttps(form.applyUrl) ? form.applyUrl.trim() : "",
      officialUrl: cleanOfficial,
      autoSynced: false,
      manualOverride: Boolean(existing?.autoSynced),
      createdAt: Date.now(),
    };

    setItems((prev) =>
      isEditing
        ? prev.map((r) => (r.id === recordId ? record : r))
        : [record, ...prev]
    );
    openPostPage(recordId);
    setForm(EMPTY_FORM);
    setNote(
      isEditing
        ? "Update save hua aur naye page par khul gaya."
        : "Naya update publish hua aur naye page par khul gaya."
    );

    try {
      await fetch(
        `${DB_URL}/exam_updates/${encodeURIComponent(recordId)}.json`,
        {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify(record),
        }
      );
    } catch {
      setNote("Local list me save hua — internet check karke dobara save karein.");
    }
  };

  const handleEdit = (row) => {
    if (!isEditor || !row) return;
    setForm({
      id: row.id,
      section: row.section || "Bharti",
      category: row.category || "Maharashtra",
      title: row.title || "",
      advtNo: row.advtNo || "",
      summary: row.summary || "",
      postRowsText: rowsToTextarea(row.postRows),
      posts: row.posts || "",
      qualification: row.qualification || "",
      ageLimit: row.ageLimit || "",
      jobLocation: row.jobLocation || "",
      feeText: row.feeText || "",
      applyMode: row.applyMode || "Online",
      startDate: row.startDate || "",
      lastDate: row.lastDate || "",
      examDateText: row.examDateText || "",
      tag: row.tag || "Active",
      shortNoticeUrl: row.shortNoticeUrl || "",
      pdfUrl: row.pdfUrl || "",
      applyUrl: row.applyUrl || "",
      officialUrl: row.officialUrl || "https://",
    });
    setShowForm(true);
    setNote(`Editing: ${row.title}`);
  };

  const handleDelete = async (id) => {
    if (!isEditor || !id) return;
    const target = items.find((item) => item.id === id);
    if (target?.autoSynced || String(id).startsWith("auto-mh-")) {
      markHiddenAutoId(id);
    }
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (activeId === id) closePostPage();
    if (form.id === id) setForm(EMPTY_FORM);
    setNote("Update list se remove ho gaya.");
    try {
      await fetch(`${DB_URL}/exam_updates/${encodeURIComponent(id)}.json`, {
        method: "DELETE",
      });
    } catch {
      // ignore
    }
  };

  const expiredCount = items.filter((row) => isExpiredUpdate(row)).length;
  const visiblePool = showExpired
    ? items
    : items.filter((row) => !isExpiredUpdate(row));

  const matchesCategory = (row, catId) =>
    catId === "All"
      ? true
      : catId === "ClosingSoon"
      ? isClosingSoonUpdate(row, 7)
      : catId === "StatePSU"
      ? row.category === "Maharashtra" && row.subCategory === "StatePSU"
      : catId === "District"
      ? row.category === "Maharashtra" && row.subCategory === "District"
      : row.category === catId;

  const chipCounts = CATEGORY_CHIPS.reduce((acc, chip) => {
    acc[chip.id] = visiblePool.filter((row) => matchesCategory(row, chip.id)).length;
    return acc;
  }, {});

  const q = searchText.trim().toLowerCase();
  const matches = (row) => {
    if (!showExpired && isExpiredUpdate(row)) return false;
    const catOk = matchesCategory(row, selectedCat);
    const textOk =
      !q ||
      row.title.toLowerCase().includes(q) ||
      String(row.originalTitle || "").toLowerCase().includes(q) ||
      String(row.category || "").toLowerCase().includes(q) ||
      getMarathiCategoryLabel(row.category).toLowerCase().includes(q) ||
      String(row.department || "").toLowerCase().includes(q) ||
      String(row.sourceName || "").toLowerCase().includes(q) ||
      String(row.jobLocation || "").toLowerCase().includes(q) ||
      String(row.advtNo || "").toLowerCase().includes(q) ||
      String(row.ageLimit || "").toLowerCase().includes(q) ||
      String(row.qualification || "").toLowerCase().includes(q);
    return catOk && textOk;
  };

  const filteredAll = items.filter(matches);
  const bhartiRows = filteredAll.filter((i) => i.section === "Bharti");
  const hallTickets = filteredAll.filter((i) => i.section === "HallTicket");
  const results = filteredAll.filter((i) => i.section === "Result");
  const bhartiPager = paginateItems(bhartiRows, bhartiPage, JAHIRAT_PER_PAGE);
  const hallPager = paginateItems(hallTickets, hallPage, JAHIRAT_PER_PAGE);
  const resultPager = paginateItems(results, resultPage, JAHIRAT_PER_PAGE);
  const bhartiPageNumbers = buildPageNumbers(bhartiPager.page, bhartiPager.totalPages);

  const goToBhartiPage = (nextPage) => {
    const clamped = Math.min(Math.max(1, nextPage), bhartiPager.totalPages);
    setBhartiPage(clamped);
    bhartiListTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const activeItem = items.find((i) => i.id === activeId) || null;
  const isPostPageView = Boolean(activeId) && !(isEditor && showForm);

  const relatedPosts = activeItem
    ? items
        .filter(
          (item) =>
            item.id !== activeItem.id &&
            item.section === activeItem.section &&
            !isExpiredUpdate(item)
        )
        .sort((a, b) => {
          const sameCatA = a.category === activeItem.category ? 1 : 0;
          const sameCatB = b.category === activeItem.category ? 1 : 0;
          return sameCatB - sameCatA;
        })
        .slice(0, 4)
    : [];

  const totalBharti = items.filter((i) => i.section === "Bharti").length;
  const totalHall = items.filter((i) => i.section === "HallTicket").length;
  const totalResults = items.filter((i) => i.section === "Result").length;

  const handleCopyWhatsApp = async () => {
    const text = buildWhatsAppText(filteredAll, activeItem);
    try {
      await navigator.clipboard.writeText(text);
      setCopiedWa(true);
      setNote("WhatsApp message copy ho gaya!");
      setTimeout(() => setCopiedWa(false), 2000);
    } catch {
      setNote("Copy nahi ho saka — browser permission check karein.");
    }
  };

  const handleSingleWhatsApp = () => {
    if (!hasPremium) {
      setNote(
        "WhatsApp share sirf Premium Plan buy karne ke baad unlock hota hai."
      );
      window.location.hash = "#premium";
      return;
    }
    const targetPhone = waNumber || user?.phone || "";
    const url = buildWhatsAppUrl(filteredAll, activeItem, targetPhone);
    window.open(url, "_blank", "noopener,noreferrer");
  };

  // Dedicated Next-Page View when a Bharti / Hall Ticket / Result post is opened
  if (isPostPageView) {
    return (
      <section
        className="panel stack"
        style={{
          padding: 18,
          borderRadius: 20,
          border: "1px solid #d5e6e4",
          background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
          gap: 16,
        }}
      >
        {/* Top Next-Page Navigation & Share Bar */}
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            paddingBottom: 10,
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
            <button
              type="button"
              onClick={closePostPage}
              style={{
                border: "1.5px solid #0f766e",
                background: "#0f766e",
                color: "#ffffff",
                borderRadius: 10,
                padding: "8px 15px",
                minHeight: 38,
                fontSize: "0.82rem",
                fontWeight: 800,
                cursor: "pointer",
              }}
            >
              ← सर्व भरती यादी (Back)
            </button>
            <span style={{ fontSize: "0.76rem", color: "#475569", fontWeight: 700 }}>
              Exam &amp; Form ›{" "}
              <strong style={{ color: "#0f766e" }}>
                {activeItem?.department || activeItem?.category || "महाराष्ट्र शासन"}
              </strong>
            </span>
          </div>

          {activeItem && (
            <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
              <button
                type="button"
                className="pay-copy-btn"
                style={{ minHeight: 36, padding: "7px 12px" }}
                onClick={handleCopyWhatsApp}
              >
                {copiedWa ? "✅ Copied!" : "📋 Copy Message"}
              </button>
              <button
                type="button"
                onClick={handleSingleWhatsApp}
                style={{
                  border: "none",
                  borderRadius: 10,
                  padding: "7px 13px",
                  minHeight: 36,
                  background: hasPremium ? "#16a34a" : "#64748b",
                  color: "#ffffff",
                  fontSize: "0.77rem",
                  fontWeight: 800,
                  cursor: "pointer",
                }}
              >
                {hasPremium ? "📲 WhatsApp वर पाठवा" : "🔒 WhatsApp (Premium)"}
              </button>
            </div>
          )}
        </div>

        {note && (
          <div className="toast-bar">
            <span>{note}</span>
            <button type="button" onClick={() => setNote("")}>
              ×
            </button>
          </div>
        )}

        {!activeItem ? (
          <div
            className="panel stack"
            style={{ textAlign: "center", padding: 28, alignItems: "center", gap: 12 }}
          >
            <strong style={{ color: "#0f172a", fontSize: "1rem" }}>
              ही पोस्ट सध्या यादीत उपलब्ध नाही किंवा काढून टाकली आहे.
            </strong>
            <button
              type="button"
              onClick={closePostPage}
              className="sdesk-btn-primary"
            >
              ← सर्व भरती यादी पहा
            </button>
          </div>
        ) : (
          <>
            <article
              style={{
                border: "1.5px solid #5eead4",
                borderRadius: 18,
                overflow: "hidden",
                background: "#ffffff",
                boxShadow: "0 14px 32px rgba(3, 37, 46, 0.1)",
              }}
            >
              <div
                style={{
                  background: "linear-gradient(125deg, #03252e 0%, #0f766e 100%)",
                  color: "#ffffff",
                  padding: "20px 22px",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 12,
                }}
              >
                <div style={{ maxWidth: 740 }}>
                  <div style={{ display: "flex", flexWrap: "wrap", gap: 6, marginBottom: 8 }}>
                    <span
                      style={{
                        display: "inline-block",
                        background: "rgba(255,255,255,0.18)",
                        borderRadius: 999,
                        padding: "3px 10px",
                        fontSize: "0.72rem",
                        fontWeight: 700,
                      }}
                    >
                      {activeItem.department || activeItem.category} •{" "}
                      {getMarathiSectionLabel(activeItem.section)}
                    </span>
                    {activeItem.autoSynced && (
                      <span
                        style={{
                          display: "inline-block",
                          background: "rgba(94, 234, 212, 0.22)",
                          border: "1px solid rgba(94, 234, 212, 0.45)",
                          color: "#ccfbf1",
                          borderRadius: 999,
                          padding: "3px 9px",
                          fontSize: "0.69rem",
                          fontWeight: 800,
                        }}
                      >
                        🤖 दररोज ऑटो-अपडेट (मराठी)
                      </span>
                    )}
                    {activeItem.tag && (
                      <span
                        style={{
                          display: "inline-block",
                          background: "#ffffff",
                          color: "#03252e",
                          borderRadius: 999,
                          padding: "3px 9px",
                          fontSize: "0.69rem",
                          fontWeight: 800,
                        }}
                      >
                        {getMarathiTagLabel(activeItem.tag)}
                      </span>
                    )}
                  </div>
                  <h2 style={{ fontSize: "1.28rem", fontWeight: 800, lineHeight: 1.35, color: "#ffffff" }}>
                    {activeItem.title}
                  </h2>
                </div>
                {isEditor && (
                  <div style={{ display: "flex", gap: 6 }}>
                    <button
                      type="button"
                      className="adm-act-amber"
                      onClick={() => handleEdit(activeItem)}
                    >
                      संपादित करा (Edit)
                    </button>
                  </div>
                )}
              </div>

              <div
                style={{
                  display: "flex",
                  flexWrap: "wrap",
                  justifyContent: "space-between",
                  gap: 8,
                  padding: "10px 22px",
                  background: "#f0fdfa",
                  borderBottom: "1px solid #ccfbf1",
                  fontSize: "0.78rem",
                  color: "#0f766e",
                  fontWeight: 700,
                }}
              >
                <span>प्रकाशित दिनांक: {formatDateIN(activeItem.postDate)}</span>
                <span>शेवटचे अद्यतन: {formatDateIN(activeItem.updatedDate)}</span>
              </div>

              <div className="stack" style={{ padding: 22, gap: 16 }}>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 10 }}>
                  {activeItem.advtNo && (
                    <span
                      style={{
                        padding: "6px 13px",
                        borderRadius: 10,
                        background: "#f8fafc",
                        border: "1px solid #cbd5e1",
                        fontSize: "0.82rem",
                        fontWeight: 700,
                      }}
                    >
                      जाहिरात क्र.:{" "}
                      <strong style={{ color: "#0f766e" }}>
                        {activeItem.advtNo}
                      </strong>
                    </span>
                  )}
                  {activeItem.posts && (
                    <span
                      style={{
                        padding: "6px 13px",
                        borderRadius: 10,
                        background: "#ecfeff",
                        border: "1px solid #99f6e4",
                        fontSize: "0.82rem",
                        fontWeight: 800,
                        color: "#03252e",
                      }}
                    >
                      एकूण जागा: {activeItem.posts}
                    </span>
                  )}
                  {(activeItem.ageLimit || activeItem.section === "Bharti") && (
                    <span
                      style={{
                        padding: "6px 13px",
                        borderRadius: 10,
                        background: "#fffbeb",
                        border: "1px solid #fde68a",
                        fontSize: "0.82rem",
                        fontWeight: 800,
                        color: "#92400e",
                      }}
                    >
                      🎂 वयाची अट:{" "}
                      {activeItem.ageLimit ||
                        getDefaultAgeLimitForCategory(activeItem.category)}
                    </span>
                  )}
                </div>

                {activeItem.summary && (
                  <p
                    style={{
                      fontSize: "0.88rem",
                      lineHeight: 1.7,
                      color: "#334155",
                    }}
                  >
                    {activeItem.summary}
                  </p>
                )}

                {Array.isArray(activeItem.postRows) &&
                  activeItem.postRows.length > 0 && (
                    <div
                      className="adm-table-wrap"
                      style={{
                        border: "1px solid #e2e8f0",
                        borderRadius: 12,
                        overflow: "hidden",
                      }}
                    >
                      <table className="adm-table">
                        <thead>
                          <tr>
                            <th>पद क्र.</th>
                            <th>पदाचे नाव</th>
                            <th>पद संख्या</th>
                          </tr>
                        </thead>
                        <tbody>
                          {activeItem.postRows.map((pr, idx) => (
                            <tr key={`${pr.name}-${idx}`}>
                              <td>{idx + 1}</td>
                              <td>{pr.name}</td>
                              <td>
                                <strong>{pr.count}</strong>
                              </td>
                            </tr>
                          ))}
                          <tr style={{ background: "#f0fdfa" }}>
                            <td colSpan={2}>
                              <strong>एकूण (Total)</strong>
                            </td>
                            <td>
                              <strong>
                                {computeTotalPosts(
                                  activeItem.postRows,
                                  activeItem.posts
                                )}
                              </strong>
                            </td>
                          </tr>
                        </tbody>
                      </table>
                    </div>
                  )}

                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                    gap: 10,
                  }}
                >
                  {activeItem.qualification && (
                    <div
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: 12,
                        padding: 13,
                        fontSize: "0.82rem",
                      }}
                    >
                      <div className="muted">🎓 शैक्षणिक पात्रता</div>
                      <strong style={{ color: "#0f172a" }}>
                        {activeItem.qualification}
                      </strong>
                    </div>
                  )}
                  {(activeItem.ageLimit || activeItem.section === "Bharti") && (
                    <div
                      style={{
                        background: "#fffbeb",
                        border: "1.5px solid #fde68a",
                        borderRadius: 12,
                        padding: 13,
                        fontSize: "0.82rem",
                      }}
                    >
                      <div style={{ color: "#92400e", fontWeight: 700, marginBottom: 2 }}>
                        🎂 वयाची अट (Age Limit)
                      </div>
                      <strong style={{ color: "#0f172a" }}>
                        {activeItem.ageLimit ||
                          getDefaultAgeLimitForCategory(activeItem.category)}
                      </strong>
                    </div>
                  )}
                  {activeItem.jobLocation && (
                    <div
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: 12,
                        padding: 13,
                        fontSize: "0.82rem",
                      }}
                    >
                      <div className="muted">📍 नोकरी ठिकाण</div>
                      <strong style={{ color: "#0f172a" }}>
                        {activeItem.jobLocation}
                      </strong>
                    </div>
                  )}
                  {activeItem.feeText && (
                    <div
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: 12,
                        padding: 13,
                        fontSize: "0.82rem",
                      }}
                    >
                      <div className="muted">💳 अर्जाची फी</div>
                      <strong style={{ color: "#0f172a" }}>
                        {activeItem.feeText}
                      </strong>
                    </div>
                  )}
                  {activeItem.applyMode && (
                    <div
                      style={{
                        background: "#f8fafc",
                        border: "1px solid #e2e8f0",
                        borderRadius: 12,
                        padding: 13,
                        fontSize: "0.82rem",
                      }}
                    >
                      <div className="muted">📝 अर्ज पद्धत</div>
                      <strong style={{ color: "#0f172a" }}>
                        {activeItem.applyMode}
                      </strong>
                    </div>
                  )}
                </div>

                {(activeItem.startDate ||
                  activeItem.lastDate ||
                  activeItem.examDateText) && (
                  <div
                    style={{
                      borderLeft: "4px solid #0f766e",
                      background: "#f0fdfa",
                      padding: "14px 18px",
                      borderRadius: 12,
                      fontSize: "0.84rem",
                    }}
                  >
                    <strong style={{ color: "#03252e" }}>महत्वाच्या तारखा</strong>
                    <ul style={{ marginTop: 6, paddingLeft: 18, lineHeight: 1.8 }}>
                      {activeItem.startDate && (
                        <li>
                          अर्ज सुरू दिनांक:{" "}
                          <strong>{formatDateIN(activeItem.startDate)}</strong>
                        </li>
                      )}
                      {activeItem.lastDate && (
                        <li>
                          अर्ज करण्याची शेवटची तारीख:{" "}
                          <strong style={{ color: "#b91c1c" }}>
                            {formatDateIN(activeItem.lastDate)}
                          </strong>
                        </li>
                      )}
                      {activeItem.examDateText && (
                        <li>परीक्षा: {activeItem.examDateText}</li>
                      )}
                    </ul>
                  </div>
                )}

                {/* Official Action Link Cards */}
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
                    gap: 10,
                  }}
                >
                  {activeItem.shortNoticeUrl && (
                    <a
                      href={activeItem.shortNoticeUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        textDecoration: "none",
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "#f8fafc",
                        border: "1.5px solid #cbd5e1",
                        color: "#0f172a",
                        fontSize: "0.83rem",
                        fontWeight: 800,
                        textAlign: "center",
                      }}
                    >
                      संक्षिप्त सूचना ↗
                    </a>
                  )}
                  {activeItem.pdfUrl && (
                    <a
                      href={activeItem.pdfUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        textDecoration: "none",
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "#f0fdfa",
                        border: "1.5px solid #5eead4",
                        color: "#0f766e",
                        fontSize: "0.83rem",
                        fontWeight: 800,
                        textAlign: "center",
                      }}
                    >
                      जाहिरात PDF ↗
                    </a>
                  )}
                  {activeItem.applyUrl && (
                    <a
                      href={activeItem.applyUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      style={{
                        textDecoration: "none",
                        padding: "12px 14px",
                        borderRadius: 12,
                        background: "#b91c1c",
                        color: "#ffffff",
                        fontSize: "0.83rem",
                        fontWeight: 800,
                        textAlign: "center",
                      }}
                    >
                      ऑनलाइन अर्ज करा ↗
                    </a>
                  )}
                  <a
                    href={activeItem.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{
                      textDecoration: "none",
                      padding: "12px 14px",
                      borderRadius: 12,
                      background: "#03252e",
                      color: "#ffffff",
                      fontSize: "0.83rem",
                      fontWeight: 800,
                      textAlign: "center",
                    }}
                  >
                    अधिकृत वेबसाइट ↗
                  </a>
                </div>
              </div>
            </article>

            {relatedPosts.length > 0 && (
              <div className="stack" style={{ gap: 10 }}>
                <h4 style={{ fontSize: "0.92rem", fontWeight: 800, color: "#03252e" }}>
                  इतर ताज्या भरती व परीक्षा अपडेट्स (More Posts)
                </h4>
                <div
                  style={{
                    display: "grid",
                    gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
                    gap: 10,
                  }}
                >
                  {relatedPosts.map((rel) => (
                    <button
                      key={rel.id}
                      type="button"
                      onClick={() => openPostPage(rel.id)}
                      style={{
                        textAlign: "left",
                        border: "1px solid #dbe6e4",
                        borderLeft: `3px solid ${getCategoryBadgeStyle(rel.category).accent}`,
                        borderRadius: 12,
                        padding: "11px 13px",
                        background: "#ffffff",
                        display: "flex",
                        flexDirection: "column",
                        gap: 5,
                        cursor: "pointer",
                      }}
                    >
                      <span style={{ fontSize: "0.68rem", fontWeight: 800, color: "#0f766e" }}>
                        {rel.department || getMarathiCategoryLabel(rel.category)}
                      </span>
                      <strong style={{ fontSize: "0.82rem", color: "#03252e", lineHeight: 1.35 }}>
                        {rel.title} →
                      </strong>
                      <span style={{ fontSize: "0.71rem", color: "#64748b" }}>
                        {rel.lastDate
                          ? `अंतिम दिनांक: ${formatDateIN(rel.lastDate)}`
                          : `प्रकाशित: ${formatDateIN(rel.postDate)}`}
                      </span>
                    </button>
                  ))}
                </div>
              </div>
            )}
          </>
        )}

        <p style={{ fontSize: "0.71rem", color: "#64748b", textAlign: "center" }}>
          Disclaimer: हे खाजगी सायबर-कॅफे माहिती केंद्र आहे; कोणत्याही शासकीय
          विभागाशी संलग्न नाही. अर्ज करण्यापूर्वी अधिकृत संकेतस्थळावरील मूळ
          जाहिरात अवश्य वाचा.
        </p>
      </section>
    );
  }

  return (
    <section
      className="panel stack"
      style={{
        padding: 18,
        borderRadius: 20,
        border: "1px solid #d5e6e4",
        background: "linear-gradient(180deg, #ffffff 0%, #f8fafc 100%)",
        gap: 16,
      }}
    >
      {/* Hero Banner */}
      <div
        style={{
          background:
            "linear-gradient(125deg, #03252e 0%, #064e59 58%, #0f766e 100%)",
          color: "#ffffff",
          borderRadius: 16,
          padding: "18px 20px",
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 14,
          boxShadow: "0 12px 26px rgba(3, 37, 46, 0.16)",
        }}
      >
        <div style={{ maxWidth: 560 }}>
          <span
            style={{
              display: "inline-block",
              padding: "3px 10px",
              borderRadius: 999,
              background: "rgba(94, 234, 212, 0.18)",
              border: "1px solid rgba(94, 234, 212, 0.35)",
              color: "#99f6e4",
              fontSize: "0.7rem",
              fontWeight: 800,
              marginBottom: 6,
            }}
          >
            महाराष्ट्र + केंद्र शासन • बँकिंग • आर्मी/अग्निवीर • रेल्वे • दररोज ऑटो-अपडेट (मराठी)
          </span>
          <h3 style={{ fontSize: "1.2rem", fontWeight: 800, lineHeight: 1.25, color: "#ffffff" }}>
            सरकारी भरती, परीक्षा फॉर्म, प्रवेशपत्र व निकाल केंद्र
          </h3>
          <p
            style={{
              fontSize: "0.78rem",
              color: "rgba(226, 232, 240, 0.9)",
              marginTop: 4,
            }}
          >
            महाराष्ट्र शासन (MPSC, जिल्हा भरती, महावितरण), केंद्र शासन (SSC, UPSC, ISRO, DRDO, India Post),
            बँकिंग (IBPS, SBI, RBI, NABARD), आर्मी / अग्निवीर (Army, Air Force, Navy, BSF, CRPF, NDA/CDS)
            व रेल्वे (RRB) च्या अधिकृत जाहिराती दररोज आपोआप मराठीत अद्यतनित होतात.
          </p>
        </div>

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
          }}
        >
          <div
            style={{
              padding: "8px 12px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.12)",
              textAlign: "center",
              minWidth: 74,
            }}
          >
            <div style={{ fontSize: "1.08rem", fontWeight: 800 }}>
              {totalBharti}
            </div>
            <div style={{ fontSize: "0.66rem", color: "#ccfbf1" }}>भरती</div>
          </div>
          <div
            style={{
              padding: "8px 12px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.12)",
              textAlign: "center",
              minWidth: 74,
            }}
          >
            <div style={{ fontSize: "1.08rem", fontWeight: 800 }}>
              {totalHall}
            </div>
            <div style={{ fontSize: "0.66rem", color: "#ccfbf1" }}>
              प्रवेशपत्र
            </div>
          </div>
          <div
            style={{
              padding: "8px 12px",
              borderRadius: 12,
              background: "rgba(255,255,255,0.12)",
              textAlign: "center",
              minWidth: 74,
            }}
          >
            <div style={{ fontSize: "1.08rem", fontWeight: 800 }}>
              {totalResults}
            </div>
            <div style={{ fontSize: "0.66rem", color: "#ccfbf1" }}>निकाल</div>
          </div>
        </div>
      </div>

      {/* Daily Auto-Sync Status Strip */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
          padding: "10px 14px",
          borderRadius: 12,
          background: "#f0fdfa",
          border: "1px solid #99f6e4",
          fontSize: "0.76rem",
          color: "#0f766e",
        }}
      >
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 8,
            fontWeight: 700,
          }}
        >
          <span
            style={{
              width: 9,
              height: 9,
              borderRadius: "50%",
              background: syncing ? "#f59e0b" : "#10b981",
              display: "inline-block",
              boxShadow: syncing
                ? "0 0 0 3px rgba(245, 158, 11, 0.25)"
                : "0 0 0 3px rgba(16, 185, 129, 0.22)",
            }}
          />
          <span>
            दैनिक ऑटो-सिंक सक्रिय (महाराष्ट्र + केंद्र शासन • बँकिंग • आर्मी/अग्निवीर • रेल्वे)
          </span>
          {syncMeta.generatedAtIST && (
            <span style={{ color: "#334155", fontWeight: 600 }}>
              • शेवटचे अद्यतन: <strong>{syncMeta.generatedAtIST} IST</strong>
            </span>
          )}
          {syncMeta.sourcesSucceeded > 0 && (
            <span
              style={{
                padding: "2px 8px",
                borderRadius: 999,
                background: "#ffffff",
                border: "1px solid #99f6e4",
                fontSize: "0.69rem",
                color: "#03252e",
              }}
            >
              🏛️ {syncMeta.sourcesSucceeded} अधिकृत पोर्टल्स व फीड्स
            </span>
          )}
        </div>

        <button
          type="button"
          onClick={handleRefreshLive}
          disabled={syncing}
          style={{
            border: "1px solid #0f766e",
            borderRadius: 9,
            padding: "6px 12px",
            minHeight: 34,
            background: syncing ? "#ccfbf1" : "#ffffff",
            color: "#0f766e",
            fontSize: "0.75rem",
            fontWeight: 800,
            cursor: syncing ? "wait" : "pointer",
          }}
        >
          {syncing
            ? "⏳ ताजे अपडेट्स आणत आहे..."
            : isEditor
            ? "🔄 Live Sync Now"
            : "🔄 आत्ता रिफ्रेश करा"}
        </button>
      </div>

      {/* Filter Pills + Search + Single Premium WhatsApp Action */}
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
          {CATEGORY_CHIPS.map((chip) => {
            const active = selectedCat === chip.id;
            const count = chipCounts[chip.id] || 0;
            return (
              <button
                key={chip.id}
                type="button"
                onClick={() => {
                  setSelectedCat(chip.id);
                  resetPages();
                }}
                style={{
                  border: active
                    ? "1.5px solid #0f766e"
                    : "1px solid #cbd5e1",
                  background: active ? "#0f766e" : "#ffffff",
                  color: active ? "#ffffff" : "#1e293b",
                  borderRadius: 999,
                  padding: "6px 12px",
                  minHeight: 34,
                  fontSize: "0.75rem",
                  fontWeight: 700,
                  display: "inline-flex",
                  alignItems: "center",
                  gap: 5,
                }}
              >
                <span>{chip.label}</span>
                <span
                  style={{
                    fontSize: "0.68rem",
                    fontWeight: 800,
                    padding: "1px 6px",
                    borderRadius: 999,
                    background: active
                      ? "rgba(255,255,255,0.2)"
                      : "#f1f5f9",
                    color: active ? "#ffffff" : "#475569",
                  }}
                >
                  {count}
                </span>
              </button>
            );
          })}
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "center" }}>
          <input
            type="text"
            placeholder="महाराष्ट्र, केंद्र, बँक, आर्मी, अग्निवीर शोधा..."
            value={searchText}
            onChange={(e) => {
              setSearchText(e.target.value);
              resetPages();
            }}
            style={{ width: 235, minHeight: 38 }}
          />
          {expiredCount > 0 && (
            <label
              style={{
                display: "flex",
                alignItems: "center",
                gap: 5,
                fontSize: "0.74rem",
                fontWeight: 700,
                color: "#475569",
                cursor: "pointer",
                whiteSpace: "nowrap",
              }}
            >
              <input
                type="checkbox"
                checked={showExpired}
                onChange={(e) => {
                  setShowExpired(e.target.checked);
                  resetPages();
                }}
                style={{ width: "auto", minHeight: "auto" }}
              />
              Expired ({expiredCount})
            </label>
          )}
          <button
            type="button"
            className="pay-copy-btn"
            style={{ minHeight: 38, padding: "8px 12px" }}
            onClick={handleCopyWhatsApp}
          >
            {copiedWa ? "✅ Copied!" : "📋 Copy Message"}
          </button>
          <button
            type="button"
            onClick={handleSingleWhatsApp}
            style={{
              border: "none",
              borderRadius: 10,
              padding: "8px 14px",
              minHeight: 38,
              background: hasPremium ? "#16a34a" : "#64748b",
              color: "#ffffff",
              fontSize: "0.78rem",
              fontWeight: 800,
            }}
          >
            {hasPremium
              ? "📲 WhatsApp वर पाठवा"
              : "🔒 WhatsApp (Premium)"}
          </button>
          {isEditor && (
            <button
              type="button"
              className="adm-act-teal"
              style={{ minHeight: 38, padding: "8px 14px" }}
              onClick={() => {
                if (showForm && form.id) setForm(EMPTY_FORM);
                setShowForm((v) => !v);
              }}
            >
              {showForm ? "Hide Form" : "+ Add Bharti Page"}
            </button>
          )}
        </div>
      </div>

      {note && (
        <div className="toast-bar">
          <span>{note}</span>
          <button type="button" onClick={() => setNote("")}>
            ×
          </button>
        </div>
      )}

      {/* Admin Add / Edit Full Bharti Detail Form */}
      {isEditor && showForm && (
        <form
          className="sdesk-setup-grid"
          style={{
            border: "1.5px solid #99f6e4",
            boxShadow: "0 8px 20px rgba(3, 37, 46, 0.06)",
          }}
          onSubmit={handleSave}
        >
          <label>
            Section
            <select
              value={form.section}
              onChange={(e) =>
                setForm((p) => ({ ...p, section: e.target.value }))
              }
            >
              <option value="Bharti">Bharti Detail Page</option>
              <option value="HallTicket">प्रवेशपत्र (Hall Ticket)</option>
              <option value="Result">निकाल (Result)</option>
            </select>
          </label>
          <label>
            Category
            <select
              value={form.category}
              onChange={(e) => {
                const nextCat = e.target.value;
                setForm((p) => ({
                  ...p,
                  category: nextCat,
                  ageLimit: !p.id ? getDefaultAgeLimitForCategory(nextCat) : p.ageLimit,
                  jobLocation: !p.id
                    ? nextCat === "Maharashtra"
                      ? "महाराष्ट्र"
                      : "संपूर्ण भारत"
                    : p.jobLocation,
                }));
              }}
            >
              <option value="Maharashtra">Maharashtra (महाराष्ट्र शासन)</option>
              <option value="Central">Central (केंद्र शासन)</option>
              <option value="Banking">Banking (बँकिंग)</option>
              <option value="Defence">Defence (आर्मी / अग्निवीर / संरक्षण)</option>
              <option value="Railway">Railway (रेल्वे)</option>
            </select>
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            Apna Original Title (Doosri website ka text copy na karein)
            <input
              type="text"
              placeholder="Udaharan: रेल्वे गट ड भरती 2027 — अधिकृत तपशील"
              value={form.title}
              onChange={(e) =>
                setForm((p) => ({ ...p, title: e.target.value }))
              }
            />
          </label>
          <label>
            जाहिरात क्र. (Advt No.)
            <input
              type="text"
              placeholder="CEN No. 10/2026"
              value={form.advtNo}
              onChange={(e) =>
                setForm((p) => ({ ...p, advtNo: e.target.value }))
              }
            />
          </label>
          <label>
            एकूण जागा (Total Posts)
            <input
              type="text"
              placeholder="Auto-total if blank"
              value={form.posts}
              onChange={(e) =>
                setForm((p) => ({ ...p, posts: e.target.value }))
              }
            />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            संक्षिप्त माहिती (Apne shabdon me 1–2 line)
            <textarea
              rows={2}
              placeholder="Apni bhasha me short facts likhein..."
              value={form.summary}
              onChange={(e) =>
                setForm((p) => ({ ...p, summary: e.target.value }))
              }
            />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            पदाचे नाव व पद संख्या (Har line par: पदाचे नाव | संख्या)
            <textarea
              rows={3}
              placeholder={
                "पॉइंट्समन | 12000\nअसिस्टंट TL & AC | 500\nऑफिस असिस्टंट | 100"
              }
              value={form.postRowsText}
              onChange={(e) =>
                setForm((p) => ({ ...p, postRowsText: e.target.value }))
              }
            />
          </label>
          <label>
            शैक्षणिक पात्रता
            <input
              type="text"
              placeholder="10वी उत्तीर्ण / ITI / पदवी"
              value={form.qualification}
              onChange={(e) =>
                setForm((p) => ({ ...p, qualification: e.target.value }))
              }
            />
          </label>
          <label>
            वयाची अट
            <input
              type="text"
              placeholder="18 ते 33 वर्षे"
              value={form.ageLimit}
              onChange={(e) =>
                setForm((p) => ({ ...p, ageLimit: e.target.value }))
              }
            />
          </label>
          <label>
            नोकरी ठिकाण
            <input
              type="text"
              placeholder="संपूर्ण भारत / महाराष्ट्र"
              value={form.jobLocation}
              onChange={(e) =>
                setForm((p) => ({ ...p, jobLocation: e.target.value }))
              }
            />
          </label>
          <label>
            अर्जाची फी
            <input
              type="text"
              placeholder="GEN ₹500 | SC/ST ₹250"
              value={form.feeText}
              onChange={(e) =>
                setForm((p) => ({ ...p, feeText: e.target.value }))
              }
            />
          </label>
          <label>
            Online अर्ज सुरू तारीख
            <input
              type="date"
              value={form.startDate}
              onChange={(e) =>
                setForm((p) => ({ ...p, startDate: e.target.value }))
              }
            />
          </label>
          <label>
            Online अर्ज शेवटची तारीख
            <input
              type="date"
              value={form.lastDate}
              onChange={(e) =>
                setForm((p) => ({ ...p, lastDate: e.target.value }))
              }
            />
          </label>
          <label>
            परीक्षा दिनांक / टीप
            <input
              type="text"
              placeholder="नंतर कळविण्यात येईल"
              value={form.examDateText}
              onChange={(e) =>
                setForm((p) => ({ ...p, examDateText: e.target.value }))
              }
            />
          </label>
          <label>
            Status Tag
            <select
              value={form.tag}
              onChange={(e) => setForm((p) => ({ ...p, tag: e.target.value }))}
            >
              <option value="Active">Active</option>
              <option value="Extended">मुदतवाढ (Extended)</option>
              <option value="Closing Soon">लवकरच बंद</option>
              <option value="Last Day">आज शेवटची तारीख</option>
            </select>
          </label>
          <label>
            Short Notice Link (Optional https://)
            <input
              type="url"
              placeholder="https://..."
              value={form.shortNoticeUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, shortNoticeUrl: e.target.value }))
              }
            />
          </label>
          <label>
            जाहिरात PDF Link (Optional https://)
            <input
              type="url"
              placeholder="https://..."
              value={form.pdfUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, pdfUrl: e.target.value }))
              }
            />
          </label>
          <label>
            Apply Online Link (Optional https://)
            <input
              type="url"
              placeholder="https://..."
              value={form.applyUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, applyUrl: e.target.value }))
              }
            />
          </label>
          <label>
            अधिकृत वेबसाइट URL (Required https://)
            <input
              type="url"
              placeholder="https://mpsc.gov.in"
              value={form.officialUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, officialUrl: e.target.value }))
              }
            />
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            Premium WhatsApp Number (Optional — khali rakhne par group/contact picker khulega)
            <input
              type="tel"
              maxLength={12}
              placeholder="8888536918"
              value={waNumber}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(-10);
                setWaNumber(digits);
                localStorage.setItem("afd_v5_exam_wa", digits);
              }}
            />
          </label>
          <button
            type="submit"
            className="sdesk-btn-primary"
            style={{ gridColumn: "1 / -1", justifyContent: "center" }}
          >
            {form.id
              ? "💾 Update Save Karein & Preview Dekhein"
              : "💾 Publish Bharti Detail Page"}
          </button>
        </form>
      )}

      {/* Main Feed Cards + Right Sidebar */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: 14,
          alignItems: "start",
        }}
      >
        <div ref={bhartiListTopRef} className="stack" style={{ gap: 10 }}>
          {bhartiPager.totalItems > 0 && (
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "8px 12px",
                borderRadius: 11,
                background: "#f8fafc",
                border: "1px solid #dbe6e4",
                fontSize: "0.75rem",
                fontWeight: 700,
                color: "#334155",
              }}
            >
              <span>
                📋 जाहिराती: <strong>{bhartiPager.startIndex}–{bhartiPager.endIndex}</strong> (एकूण {bhartiPager.totalItems})
              </span>
              <span
                style={{
                  padding: "2px 9px",
                  borderRadius: 999,
                  background: "#f0fdfa",
                  border: "1px solid #99f6e4",
                  color: "#0f766e",
                  fontWeight: 800,
                }}
              >
                पान {bhartiPager.page} / {bhartiPager.totalPages}
              </span>
            </div>
          )}

          {bhartiPager.items.length === 0 ? (
            <div className="panel muted">Is filter me koi bharti nahi mili.</div>
          ) : (
            bhartiPager.items.map((row) => {
              const badge = getTagStyle(row.tag);
              const catBadge = getCategoryBadgeStyle(row.category);
              return (
                <article
                  key={row.id}
                  onClick={() => openPostPage(row.id)}
                  style={{
                    border: "1px solid #dbe6e4",
                    borderLeft: `4px solid ${catBadge.accent}`,
                    borderRadius: 14,
                    padding: "13px 15px",
                    background: "#ffffff",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    boxShadow: "0 4px 12px rgba(15, 23, 42, 0.04)",
                    cursor: "pointer",
                  }}
                >
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 6,
                    }}
                  >
                    <div style={{ display: "flex", flexWrap: "wrap", gap: 5, alignItems: "center" }}>
                      <span
                        style={{
                          padding: "2px 9px",
                          borderRadius: 999,
                          background: catBadge.bg,
                          border: `1px solid ${catBadge.border}`,
                          color: catBadge.color,
                          fontSize: "0.69rem",
                          fontWeight: 800,
                        }}
                      >
                        {getMarathiCategoryLabel(row.category)}
                      </span>
                      {row.department && (
                        <span
                          style={{
                            padding: "2px 9px",
                            borderRadius: 999,
                            background: "#f8fafc",
                            border: "1px solid #e2e8f0",
                            color: "#334155",
                            fontSize: "0.68rem",
                            fontWeight: 700,
                          }}
                        >
                          {row.department}
                        </span>
                      )}
                      {row.autoSynced && (
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: "#eff6ff",
                            border: "1px solid #bfdbfe",
                            color: "#1d4ed8",
                            fontSize: "0.64rem",
                            fontWeight: 800,
                          }}
                        >
                          दररोज ऑटो
                        </span>
                      )}
                      {row.pdfUrl && (
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: "#fef2f2",
                            border: "1px solid #fecaca",
                            color: "#b91c1c",
                            fontSize: "0.64rem",
                            fontWeight: 800,
                          }}
                        >
                          PDF
                        </span>
                      )}
                    </div>
                    {row.tag && (
                      <span
                        style={{
                          padding: "2px 9px",
                          borderRadius: 999,
                          background: badge.bg,
                          border: `1px solid ${badge.border}`,
                          color: badge.color,
                          fontSize: "0.69rem",
                          fontWeight: 800,
                        }}
                      >
                        {getMarathiTagLabel(row.tag)}
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      openPostPage(row.id);
                    }}
                    style={{
                      border: "none",
                      background: "transparent",
                      padding: 0,
                      textAlign: "left",
                      color: "#03252e",
                      fontSize: "0.94rem",
                      fontWeight: 800,
                      lineHeight: 1.35,
                      cursor: "pointer",
                    }}
                  >
                    {row.title} →
                  </button>

                  <div
                    style={{
                      fontSize: "0.73rem",
                      color: "#92400e",
                      background: "#fffbeb",
                      border: "1px solid #fde68a",
                      borderRadius: 8,
                      padding: "4px 9px",
                      fontWeight: 700,
                    }}
                  >
                    🎂 वयाची अट:{" "}
                    {row.ageLimit || getDefaultAgeLimitForCategory(row.category)}
                  </div>

                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      fontSize: "0.75rem",
                      color: "#475569",
                    }}
                  >
                    <span>
                      {row.posts ? `जागा: ${row.posts}` : "अधिकृत माहिती पहा"}
                    </span>
                    <strong style={{ color: "#0f766e" }}>
                      {row.lastDate
                        ? `अंतिम दिनांक: ${formatDateIN(row.lastDate)}`
                        : `प्रकाशित: ${formatDateIN(row.postDate)}`}
                    </strong>
                  </div>

                  {isEditor && (
                    <div
                      className="adm-user-actions"
                      onClick={(e) => e.stopPropagation()}
                    >
                      <button
                        type="button"
                        className="adm-act-amber"
                        onClick={() => handleEdit(row)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="adm-act-red"
                        onClick={() => handleDelete(row.id)}
                      >
                        Delete
                      </button>
                    </div>
                  )}
                </article>
              );
            })
          )}

          {bhartiPager.totalPages > 1 && (
            <nav
              aria-label="जाहिरात पान नेव्हिगेशन"
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 8,
                padding: "12px 14px",
                borderRadius: 14,
                background: "#f8fafc",
                border: "1px solid #cbd5e1",
                marginTop: 4,
              }}
            >
              <button
                type="button"
                disabled={!bhartiPager.hasPrev}
                onClick={() => goToBhartiPage(bhartiPager.page - 1)}
                style={{
                  border: "1px solid #cbd5e1",
                  borderRadius: 10,
                  padding: "8px 13px",
                  minHeight: 38,
                  background: bhartiPager.hasPrev ? "#ffffff" : "#f1f5f9",
                  color: bhartiPager.hasPrev ? "#03252e" : "#94a3b8",
                  fontSize: "0.78rem",
                  fontWeight: 800,
                  cursor: bhartiPager.hasPrev ? "pointer" : "not-allowed",
                }}
              >
                ← मागील (Prev)
              </button>

              <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 5 }}>
                {bhartiPageNumbers.map((num, idx) =>
                  num === "..." ? (
                    <span
                      key={`dots-${idx}`}
                      style={{ padding: "0 4px", color: "#64748b", fontWeight: 700 }}
                    >
                      …
                    </span>
                  ) : (
                    <button
                      key={`page-${num}`}
                      type="button"
                      aria-current={bhartiPager.page === num ? "page" : undefined}
                      onClick={() => goToBhartiPage(num)}
                      style={{
                        border:
                          bhartiPager.page === num
                            ? "1.5px solid #0f766e"
                            : "1px solid #cbd5e1",
                        borderRadius: 9,
                        minWidth: 34,
                        minHeight: 34,
                        padding: "4px 8px",
                        background: bhartiPager.page === num ? "#0f766e" : "#ffffff",
                        color: bhartiPager.page === num ? "#ffffff" : "#1e293b",
                        fontSize: "0.76rem",
                        fontWeight: 800,
                        cursor: "pointer",
                      }}
                    >
                      {num}
                    </button>
                  )
                )}
              </div>

              <button
                type="button"
                disabled={!bhartiPager.hasNext}
                onClick={() => goToBhartiPage(bhartiPager.page + 1)}
                style={{
                  border: "none",
                  borderRadius: 10,
                  padding: "8px 15px",
                  minHeight: 38,
                  background: bhartiPager.hasNext ? "#0f766e" : "#cbd5e1",
                  color: "#ffffff",
                  fontSize: "0.79rem",
                  fontWeight: 800,
                  cursor: bhartiPager.hasNext ? "pointer" : "not-allowed",
                }}
              >
                पुढील पान (Next) →
              </button>
            </nav>
          )}
        </div>

        <div className="stack" style={{ gap: 12 }}>
          <div
            style={{
              border: "1px solid #d5e6e4",
              borderRadius: 14,
              padding: 14,
              background: "#ffffff",
              boxShadow: "0 4px 12px rgba(15, 23, 42, 0.03)",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  display: "inline-block",
                  background: "#0f766e",
                  color: "#ffffff",
                  borderRadius: 999,
                  padding: "4px 12px",
                  fontSize: "0.76rem",
                  fontWeight: 800,
                }}
              >
                प्रवेशपत्र व परीक्षा वेळापत्रक (Hall Ticket / Exam)
              </div>
              {hallPager.totalPages > 1 && (
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#475569" }}>
                  पान {hallPager.page}/{hallPager.totalPages}
                </span>
              )}
            </div>
            {hallPager.items.length === 0 ? (
              <div className="muted" style={{ fontSize: "0.78rem" }}>
                या फिल्टरमध्ये सध्या प्रवेशपत्र / वेळापत्रक सूचना नाही.
              </div>
            ) : (
              <>
                <ul
                  style={{
                    listStyle: "none",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {hallPager.items.map((ht) => (
                    <li
                      key={ht.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        paddingBottom: 7,
                        fontSize: "0.8rem",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => openPostPage(ht.id)}
                        style={{
                          border: "none",
                          background: "transparent",
                          padding: 0,
                          textAlign: "left",
                          color: "#0f172a",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        » {ht.title}
                        {ht.department && (
                          <span
                            style={{
                              display: "block",
                              fontSize: "0.69rem",
                              color: "#0f766e",
                              fontWeight: 600,
                              marginTop: 2,
                            }}
                          >
                            {ht.department}
                            {ht.postDate ? ` • ${formatDateIN(ht.postDate)}` : ""}
                          </span>
                        )}
                      </button>
                      {isEditor && (
                        <div style={{ display: "flex", gap: 4 }}>
                          <button
                            type="button"
                            className="adm-act-amber"
                            onClick={() => handleEdit(ht)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-act-red"
                            onClick={() => handleDelete(ht.id)}
                          >
                            ×
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {hallPager.totalPages > 1 && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <button
                      type="button"
                      disabled={!hallPager.hasPrev}
                      onClick={() => setHallPage((p) => Math.max(1, p - 1))}
                      style={{
                        border: "1px solid #cbd5e1",
                        borderRadius: 8,
                        padding: "5px 10px",
                        background: hallPager.hasPrev ? "#ffffff" : "#f1f5f9",
                        color: hallPager.hasPrev ? "#03252e" : "#94a3b8",
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        cursor: hallPager.hasPrev ? "pointer" : "not-allowed",
                      }}
                    >
                      ← मागील
                    </button>
                    <span style={{ fontSize: "0.71rem", color: "#475569", fontWeight: 700 }}>
                      {hallPager.startIndex}–{hallPager.endIndex} / {hallPager.totalItems}
                    </span>
                    <button
                      type="button"
                      disabled={!hallPager.hasNext}
                      onClick={() =>
                        setHallPage((p) => Math.min(hallPager.totalPages, p + 1))
                      }
                      style={{
                        border: "none",
                        borderRadius: 8,
                        padding: "5px 11px",
                        background: hallPager.hasNext ? "#0f766e" : "#cbd5e1",
                        color: "#ffffff",
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        cursor: hallPager.hasNext ? "pointer" : "not-allowed",
                      }}
                    >
                      पुढील →
                    </button>
                  </div>
                )}
              </>
            )}
          </div>

          <div
            style={{
              border: "1px solid #d5e6e4",
              borderRadius: 14,
              padding: 14,
              background: "#ffffff",
              boxShadow: "0 4px 12px rgba(15, 23, 42, 0.03)",
            }}
          >
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 6,
                marginBottom: 10,
              }}
            >
              <div
                style={{
                  display: "inline-block",
                  background: "#03252e",
                  color: "#ffffff",
                  borderRadius: 999,
                  padding: "4px 12px",
                  fontSize: "0.76rem",
                  fontWeight: 800,
                }}
              >
                निकाल व निवड यादी (Results / Merit List)
              </div>
              {resultPager.totalPages > 1 && (
                <span style={{ fontSize: "0.7rem", fontWeight: 700, color: "#475569" }}>
                  पान {resultPager.page}/{resultPager.totalPages}
                </span>
              )}
            </div>
            {resultPager.items.length === 0 ? (
              <div className="muted" style={{ fontSize: "0.78rem" }}>
                या फिल्टरमध्ये सध्या निकाल / निवड यादी सूचना नाही.
              </div>
            ) : (
              <>
                <ul
                  style={{
                    listStyle: "none",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                  }}
                >
                  {resultPager.items.map((resItem) => (
                    <li
                      key={resItem.id}
                      style={{
                        borderBottom: "1px solid #f1f5f9",
                        paddingBottom: 7,
                        fontSize: "0.8rem",
                        display: "flex",
                        justifyContent: "space-between",
                        alignItems: "center",
                        gap: 8,
                      }}
                    >
                      <button
                        type="button"
                        onClick={() => openPostPage(resItem.id)}
                        style={{
                          border: "none",
                          background: "transparent",
                          padding: 0,
                          textAlign: "left",
                          color: "#0f172a",
                          fontWeight: 700,
                          cursor: "pointer",
                        }}
                      >
                        » {resItem.title}
                        {resItem.department && (
                          <span
                            style={{
                              display: "block",
                              fontSize: "0.69rem",
                              color: "#475569",
                              fontWeight: 600,
                              marginTop: 2,
                            }}
                          >
                            {resItem.department}
                            {resItem.postDate ? ` • ${formatDateIN(resItem.postDate)}` : ""}
                          </span>
                        )}
                      </button>
                      {isEditor && (
                        <div style={{ display: "flex", gap: 4 }}>
                          <button
                            type="button"
                            className="adm-act-amber"
                            onClick={() => handleEdit(resItem)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-act-red"
                            onClick={() => handleDelete(resItem.id)}
                          >
                            ×
                          </button>
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
                {resultPager.totalPages > 1 && (
                  <div
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      marginTop: 10,
                    }}
                  >
                    <button
                      type="button"
                      disabled={!resultPager.hasPrev}
                      onClick={() => setResultPage((p) => Math.max(1, p - 1))}
                      style={{
                        border: "1px solid #cbd5e1",
                        borderRadius: 8,
                        padding: "5px 10px",
                        background: resultPager.hasPrev ? "#ffffff" : "#f1f5f9",
                        color: resultPager.hasPrev ? "#03252e" : "#94a3b8",
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        cursor: resultPager.hasPrev ? "pointer" : "not-allowed",
                      }}
                    >
                      ← मागील
                    </button>
                    <span style={{ fontSize: "0.71rem", color: "#475569", fontWeight: 700 }}>
                      {resultPager.startIndex}–{resultPager.endIndex} / {resultPager.totalItems}
                    </span>
                    <button
                      type="button"
                      disabled={!resultPager.hasNext}
                      onClick={() =>
                        setResultPage((p) => Math.min(resultPager.totalPages, p + 1))
                      }
                      style={{
                        border: "none",
                        borderRadius: 8,
                        padding: "5px 11px",
                        background: resultPager.hasNext ? "#03252e" : "#cbd5e1",
                        color: "#ffffff",
                        fontSize: "0.72rem",
                        fontWeight: 800,
                        cursor: resultPager.hasNext ? "pointer" : "not-allowed",
                      }}
                    >
                      पुढील →
                    </button>
                  </div>
                )}
              </>
            )}
          </div>
        </div>
      </div>

      <p style={{ fontSize: "0.71rem", color: "#64748b", textAlign: "center" }}>
        Disclaimer: हे खाजगी सायबर-कॅफे माहिती केंद्र आहे; कोणत्याही शासकीय
        विभागाशी संलग्न नाही. अर्ज करण्यापूर्वी अधिकृत संकेतस्थळावरील मूळ
        जाहिरात अवश्य वाचा.
      </p>
    </section>
  );
}
