import { Suspense, lazy, useCallback, useEffect, useRef, useState } from "react";
import {
  CONFIG,
  INITIAL_PLANS,
  INITIAL_SETTINGS,
  INITIAL_TOOLS,
  INITIAL_USERS,
  readStore,
} from "./data";
import { saveOrderFile } from "./utils/orderFilesDb";
import {
  deduplicateOrders,
  fetchCloudShopSettings,
  isCloudEnabled,
  subscribeCloudPlanRequests,
  subscribeCloudPrintOrders,
  updateCloudOrder,
  updateCloudPlanStatus,
} from "./utils/cloudBridge";
import { hashSecret, isHashedSecret, verifySecret } from "./utils/security";
import { isValidUpiId } from "./utils/upiHelpers";
import {
  SUPPORTED_LANGS,
  getStoredLang,
  setStoredLang,
  t as tr,
} from "./utils/i18n";
import { parseBhartiPostIdFromLocation } from "./utils/examHelpers";
import {
  clearPendingCheckout,
  clearPhonePeReturnParams,
  fetchPhonePeGatewayStatus,
  hasProcessedPaymentOrder,
  initiatePhonePeCheckout,
  loadPendingCheckout,
  markPaymentOrderProcessed,
  readPhonePeReturnParams,
  savePendingCheckout,
  verifyPhonePeOrder,
} from "./utils/phonepeClient";
import {
  fetchRazorpayGatewayStatus,
  runRazorpayCheckout,
} from "./utils/razorpayClient";
import CustomerAuth from "./components/CustomerAuth";
import ExamUpdatesBoard from "./components/ExamUpdatesBoard";
import ToolsSection from "./components/ToolsSection";
import "./App.css";
import "./theme.css";

const AdminPanel = lazy(() => import("./components/AdminPanel"));
const QrPrintPage = lazy(() => import("./components/QrPrintPage"));
const TokenDisplayScreen = lazy(() => import("./components/TokenDisplayScreen"));
const ShopDeskSection = lazy(() => import("./components/ShopDeskSection"));
const IdCardA4Maker = lazy(() => import("./components/IdCardA4Maker"));
const WalletSection = lazy(() => import("./components/WalletSection"));
const PremiumSection = lazy(() => import("./components/PremiumSection"));
const ToolWorkbenchModal = lazy(() => import("./components/ToolWorkbenchModal"));

const ROUTE_FALLBACK = (
  <div className="panel" style={{ padding: 28, textAlign: "center", margin: 16 }}>
    Loading...
  </div>
);
const CURRENT_YEAR = new Date().getFullYear();

const NAV_IDS = [
  { id: "tools", key: "navHome" },
  { id: "idcard", key: "navIdCard" },
  { id: "shop", key: "navShop" },
  { id: "wallet", key: "navWallet" },
  { id: "premium", key: "navPremium" },
];

const FALLBACK_DB_URL =
  "https://afdprinthub-default-rtdb.asia-southeast1.firebasedatabase.app";
const envSyncDb = String(import.meta.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "");
const SYNC_DB_URL =
  envSyncDb && envSyncDb.includes("afdprinthub") ? envSyncDb : FALLBACK_DB_URL;

async function syncMemberToCloud(record) {
  const cleanPhone = String(record?.phone || "").replace(/\D/g, "").slice(-10);
  if (
    !SYNC_DB_URL ||
    !/^https:\/\//i.test(SYNC_DB_URL) ||
    cleanPhone.length !== 10
  ) {
    return;
  }
  try {
    let token = "";
    try {
      const auto = JSON.parse(
        sessionStorage.getItem("afd_v5_auto_cloud") || "null"
      );
      const fb = JSON.parse(sessionStorage.getItem("afd_v5_fb_auth") || "null");
      token = auto?.idToken || fb?.idToken || "";
    } catch {
      token = "";
    }
    const base = `${SYNC_DB_URL}/users/${encodeURIComponent(cleanPhone)}.json`;
    const url = token ? `${base}?auth=${encodeURIComponent(token)}` : base;
    await fetch(url, {
      method: "PUT",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        id: record.id || `u-${cleanPhone}`,
        name: record.name || `Member ${cleanPhone.slice(-4)}`,
        phone: cleanPhone,
        shopName: record.shopName || "",
        upiId: record.upiId || "",
        bwRate: Number(record.bwRate) || 2,
        colorRate: Number(record.colorRate) || 10,
        wallet: Number(record.wallet) || 0,
        trialsUsed: Number(record.trialsUsed) || 0,
        trialsMax: Number(record.trialsMax) || 2,
        activePlan: record.activePlan || null,
        lastLoginAt: Date.now(),
      }),
    });
  } catch {
    // localStorage fallback pehle se saved hai
  }
}

function unmarkDeletedPhone(cleanPhone) {
  try {
    const raw = JSON.parse(localStorage.getItem("afd_v5_deleted_users") || "[]");
    if (!Array.isArray(raw)) return;
    const next = raw.filter(
      (p) => String(p || "").replace(/\D/g, "").slice(-10) !== cleanPhone
    );
    localStorage.setItem("afd_v5_deleted_users", JSON.stringify(next));
  } catch {
    // ignore storage error
  }
}

export default function App() {
  const isAdmin = window.location.pathname.startsWith("/admin");
  const isQrPrint = window.location.pathname.startsWith("/qr-print");
  const isDisplay = window.location.pathname.startsWith("/display");

  const [tab, setTab] = useState(() => {
    const validTabs = ["home", "tools", "idcard", "shop", "wallet", "premium"];
    const hashTab = window.location.hash.replace("#", "").split("/")[0];
    return validTabs.includes(hashTab) ? hashTab : "home";
  });
  const [lang, setLang] = useState(() => getStoredLang());
  const NAV_ITEMS = NAV_IDS.map((item) => ({
    id: item.id,
    label: tr(lang, item.key),
  }));
  const handleChangeLang = (nextLang) => {
    const saved = setStoredLang(nextLang);
    setLang(saved);
  };
  const [menuOpen, setMenuOpen] = useState(false);
  const [activeExamPostId, setActiveExamPostId] = useState(() =>
    parseBhartiPostIdFromLocation(window.location.hash, window.location.search)
  );
  const [publicBhartiMode, setPublicBhartiMode] = useState(() => {
    try {
      const params = new URLSearchParams(window.location.search);
      return Boolean(
        parseBhartiPostIdFromLocation(window.location.hash, window.location.search) ||
          params.get("view") === "bharti"
      );
    } catch {
      return false;
    }
  });
  const [category, setCategory] = useState("home");
  const [search, setSearch] = useState("");
  const [user, setUser] = useState(() => ({
    ...CONFIG.defaultUser,
    ...readStore("afd_v5_user", {}),
  }));
  const [isCustomerLoggedIn, setIsCustomerLoggedIn] = useState(() =>
    readStore("afd_v5_customer_auth", false)
  );
  const [loginName, setLoginName] = useState("");
  const [loginPhone, setLoginPhone] = useState("");
  const [loginError, setLoginError] = useState("");

  const [tools, setTools] = useState(() =>
    readStore("afd_v5_tools", INITIAL_TOOLS)
  );
  const [plans, setPlans] = useState(() =>
    readStore("afd_v5_plans", INITIAL_PLANS)
  );
  const [orders, setOrders] = useState(() =>
    deduplicateOrders(readStore("afd_v5_orders", []))
  );
  const seenOrderIds = useRef(null);
  const setOrdersSynced = useCallback((update) => {
    setOrders((prev) => {
      const next = typeof update === "function" ? update(prev) : update;
      const before = new Map(prev.map((o) => [o.id, o]));
      next.forEach((o) => {
        const old = before.get(o.id);
        if (!old || o.orderType !== "QR Print") return;
        const patch = {};
        ["status", "paymentVerified", "completedAt"].forEach((k) => {
          if (o[k] !== old[k]) patch[k] = o[k] ?? null;
        });
        if (Object.keys(patch).length) updateCloudOrder(o, patch);
      });
      return next;
    });
  }, []);
  const [walletLogs, setWalletLogs] = useState(() =>
    readStore("afd_v5_logs", [])
  );
  const [topupRequests, setTopupRequests] = useState(() =>
    readStore("afd_v5_topup_reqs", [])
  );
  const [planRequests, setPlanRequests] = useState(() =>
    readStore("afd_v5_plan_reqs", [])
  );
  const [managedUsers, setManagedUsers] = useState(() =>
    readStore("afd_v5_users", INITIAL_USERS)
  );
  const [settings, setSettings] = useState(() => ({
    ...INITIAL_SETTINGS,
    ...readStore("afd_v5_settings", {}),
  }));
  const [draftSettings, setDraftSettings] = useState(() => ({
    ...INITIAL_SETTINGS,
    ...readStore("afd_v5_settings", {}),
  }));
  const [toast, setToast] = useState("");
  const [topupAmount, setTopupAmount] = useState(100);
  const [pgGateway, setPgGateway] = useState({
    configured: false,
    mode: "sandbox",
    provider: "PhonePe PG v2",
  });
  const [rzpGateway, setRzpGateway] = useState({
    configured: false,
    mode: "sandbox",
    provider: "Razorpay",
  });
  const [pgBanner, setPgBanner] = useState(null);
  const pgReturnCheckedRef = useRef(false);

  const [activeTool, setActiveTool] = useState(null);
  const [files, setFiles] = useState([]);
  const [payUsing, setPayUsing] = useState("trial");
  const [cropRatio, setCropRatio] = useState("passport");
  const [customCrop, setCustomCrop] = useState(null);
  const [width, setWidth] = useState(413);
  const [height, setHeight] = useState(531);
  const [quality, setQuality] = useState(65);
  const [panMode, setPanMode] = useState("photo");
  const [passportOpts, setPassportOpts] = useState({
    cropZoom: 1,
    cropX: 50,
    cropY: 25,
    borderWidth: 4,
    borderColor: "#1e293b",
  });
  const [compressOpts, setCompressOpts] = useState({
    compressMode: "quality",
    targetSize: 50,
    targetUnit: "KB",
  });
  const [busy, setBusy] = useState(false);
  const [modalErr, setModalErr] = useState("");
  const [output, setOutput] = useState(null);

  const goToTab = (nextTab) => {
    setMenuOpen(false);
    setActiveExamPostId("");
    if (nextTab === "tools" || nextTab === "home") {
      setCategory("home");
    }
    setTab((prev) => {
      if (prev === nextTab && !window.history.state?.afdExamPostId) return prev;
      window.history.pushState(
        { afdTab: nextTab, afdToolId: null, afdExamPostId: "" },
        "",
        `#${nextTab}`
      );
      return nextTab;
    });
  };

  const openExamPost = useCallback(
    (postId) => {
      const cleanId = String(postId || "").trim();
      if (!cleanId) return;
      setMenuOpen(false);
      setCategory("home");
      setActiveExamPostId(cleanId);
      const baseTab = tab === "tools" ? "tools" : "home";
      const nextUrl = !isCustomerLoggedIn
        ? `/?bharti=${encodeURIComponent(cleanId)}`
        : `/#${baseTab}/bharti/${encodeURIComponent(cleanId)}`;
      window.history.pushState(
        {
          afdTab: baseTab,
          afdToolId: null,
          afdExamPostId: cleanId,
          afdCanGoBack: true,
        },
        "",
        nextUrl
      );
      window.scrollTo({ top: 0, behavior: "smooth" });
    },
    [tab, isCustomerLoggedIn]
  );

  const closeExamPost = useCallback(() => {
    if (window.history.state?.afdExamPostId && window.history.state?.afdCanGoBack) {
      window.history.back();
      return;
    }
    setActiveExamPostId("");
    const baseTab = tab === "tools" ? "tools" : "home";
    const nextUrl = !isCustomerLoggedIn ? "/?view=bharti" : `/#${baseTab}`;
    window.history.replaceState(
      { afdTab: baseTab, afdToolId: null, afdExamPostId: "", afdCanGoBack: false },
      "",
      nextUrl
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  }, [tab, isCustomerLoggedIn]);

  useEffect(() => {
    if (isAdmin || isQrPrint || isDisplay) return;
    const validTabs = ["home", "tools", "idcard", "shop", "wallet", "premium"];
    const hashTab = window.location.hash.replace("#", "").split("/")[0];
    const startTab = validTabs.includes(hashTab) ? hashTab : "home";
    const initialPostId = parseBhartiPostIdFromLocation(
      window.location.hash,
      window.location.search
    );
    const params = new URLSearchParams(window.location.search);
    const hasQueryBharti = Boolean(params.get("bharti") || params.get("view") === "bharti");
    const initialUrl = hasQueryBharti
      ? `${window.location.pathname}${window.location.search}`
      : initialPostId
      ? `/#${startTab}/bharti/${encodeURIComponent(initialPostId)}`
      : `/#${startTab}`;
    window.history.replaceState(
      {
        afdTab: startTab,
        afdToolId: null,
        afdExamPostId: initialPostId,
        afdCanGoBack: false,
      },
      "",
      initialUrl
    );

    const handlePopState = (e) => {
      const state = e.state;
      setMenuOpen(false);
      const nextPostId =
        typeof state?.afdExamPostId === "string"
          ? state.afdExamPostId
          : parseBhartiPostIdFromLocation(
              window.location.hash,
              window.location.search
            );
      setActiveExamPostId(nextPostId);
      if (nextPostId) {
        setCategory("home");
      }
      if (state && validTabs.includes(state.afdTab)) {
        setTab(state.afdTab);
        if (!state.afdToolId) setActiveTool(null);
        return;
      }
      const nextHash = window.location.hash.replace("#", "").split("/")[0];
      setTab(validTabs.includes(nextHash) ? nextHash : "home");
      setActiveTool(null);
    };

    window.addEventListener("popstate", handlePopState);
    return () => window.removeEventListener("popstate", handlePopState);
  }, [isAdmin, isQrPrint, isDisplay]);

  useEffect(() => {
    const playBeep = () => {
      try {
        const ctx = new (window.AudioContext || window.webkitAudioContext)();
        const osc = ctx.createOscillator();
        osc.frequency.value = 880;
        osc.connect(ctx.destination);
        osc.start();
        osc.stop(ctx.currentTime + 0.18);
      } catch {
        // ignore audio autoplay block
      }
    };

    const onStorage = (e) => {
      if (!e.newValue) return;
      try {
        if (e.key === "afd_v5_orders") {
          const updated = deduplicateOrders(JSON.parse(e.newValue));
          setOrders(updated);
          if (
            (isAdmin || tab === "shop") &&
            updated[0]?.orderType === "QR Print"
          ) {
            playBeep();
          }
        } else if (e.key === "afd_v5_plan_reqs") {
          const updatedPlans = JSON.parse(e.newValue);
          setPlanRequests(updatedPlans);
          if (isAdmin && updatedPlans[0]?.status === "Pending Approval") {
            playBeep();
          }
        } else if (e.key === "afd_v5_topup_reqs") {
          const updatedTopups = JSON.parse(e.newValue);
          setTopupRequests(updatedTopups);
          if (isAdmin && updatedTopups[0]?.status === "Pending Verification") {
            playBeep();
          }
        } else if (e.key === "afd_v5_plans") {
          const updatedPlanDefs = JSON.parse(e.newValue);
          if (Array.isArray(updatedPlanDefs)) {
            setPlans(updatedPlanDefs);
          }
        }
      } catch {
        // ignore malformed storage event
      }
    };

    window.addEventListener("storage", onStorage);

    let unsubCloudOrders = () => {};
    let unsubCloudPlans = () => {};
    if (isCloudEnabled() && !isQrPrint && !isDisplay) {
      unsubCloudOrders = subscribeCloudPrintOrders((cloudRows) => {
        setOrders((prev) => {
          const localOnly = prev.filter((item) => item.orderType !== "QR Print");
          return deduplicateOrders([...cloudRows, ...localOnly]);
        });
        const seen = seenOrderIds.current;
        const hasNew = seen && cloudRows.some((o) => !seen.has(o.id));
        seenOrderIds.current = new Set([...(seen || []), ...cloudRows.map((o) => o.id)]);
        if (hasNew && (isAdmin || tab === "shop")) playBeep();
      }, user.phone);
      if (isAdmin) {
        unsubCloudPlans = subscribeCloudPlanRequests((cloudReqs) => {
          if (!cloudReqs.length) return;
          setPlanRequests((prev) => {
            const cloudIds = new Set(cloudReqs.map((r) => r.id));
            const localOnly = prev.filter((p) => !cloudIds.has(p.id));
            return [...cloudReqs, ...localOnly];
          });
          if (cloudReqs[0]?.status === "Pending Approval") playBeep();
        });
      }
    }

    return () => {
      window.removeEventListener("storage", onStorage);
      unsubCloudOrders();
      unsubCloudPlans();
    };
  }, [isAdmin, isQrPrint, isDisplay, tab, user.phone]);

  useEffect(
    () => localStorage.setItem("afd_v5_user", JSON.stringify(user)),
    [user]
  );
  useEffect(
    () =>
      localStorage.setItem(
        "afd_v5_customer_auth",
        JSON.stringify(isCustomerLoggedIn)
      ),
    [isCustomerLoggedIn]
  );
  useEffect(
    () => localStorage.setItem("afd_v5_tools", JSON.stringify(tools)),
    [tools]
  );
  useEffect(
    () => localStorage.setItem("afd_v5_plans", JSON.stringify(plans)),
    [plans]
  );
  useEffect(() => {
    try {
      const liteOrders = orders.slice(0, 80).map((o) => ({
        ...o,
        fileUrl:
          o.fileUrl && String(o.fileUrl).startsWith("data:") ? "" : o.fileUrl,
      }));
      localStorage.setItem("afd_v5_orders", JSON.stringify(liteOrders));
    } catch {
      try {
        localStorage.removeItem("afd_v5_orders");
      } catch {
        // ignore storage cleanup error
      }
    }
  }, [orders]);
  useEffect(
    () => localStorage.setItem("afd_v5_logs", JSON.stringify(walletLogs)),
    [walletLogs]
  );
  useEffect(
    () =>
      localStorage.setItem("afd_v5_topup_reqs", JSON.stringify(topupRequests)),
    [topupRequests]
  );
  useEffect(
    () =>
      localStorage.setItem("afd_v5_plan_reqs", JSON.stringify(planRequests)),
    [planRequests]
  );
  useEffect(
    () => localStorage.setItem("afd_v5_users", JSON.stringify(managedUsers)),
    [managedUsers]
  );
  useEffect(
    () => localStorage.setItem("afd_v5_settings", JSON.stringify(settings)),
    [settings]
  );

  const activeUpiId = (settings.upiId || CONFIG.upiId).trim();

  useEffect(() => {
    let active = true;
    fetchCloudShopSettings().then((cloud) => {
      if (!active || !cloud) return;
      setSettings((prev) => {
        const nextUpi = isValidUpiId(cloud.upiId) ? cloud.upiId : prev.upiId;
        const nextQr = cloud.upiQrImage || prev.upiQrImage || "";
        const nextShop = cloud.shopName || prev.shopName;
        const nextWa = cloud.whatsappPhone || prev.whatsappPhone || "";
        if (
          nextUpi === prev.upiId &&
          nextQr === (prev.upiQrImage || "") &&
          nextShop === prev.shopName &&
          nextWa === (prev.whatsappPhone || "")
        ) {
          return prev;
        }
        return {
          ...prev,
          shopName: nextShop,
          upiId: nextUpi,
          upiQrImage: nextQr,
          whatsappPhone: nextWa,
        };
      });
    });
    return () => {
      active = false;
    };
  }, []);

  const handleCopyUpi = () => {
    navigator.clipboard?.writeText(activeUpiId);
    setToast(`UPI ID copy ho gayi: ${activeUpiId}`);
  };

  const getPrice = (baseOrTool, toolDiscount = 0) => {
    const matchedTool =
      baseOrTool && typeof baseOrTool === "object"
        ? baseOrTool
        : tools.find(
            (t) =>
              Number(t.price) === Number(baseOrTool) && Number(t.discount) > 0
          );
    const rawBase =
      baseOrTool && typeof baseOrTool === "object"
        ? Number(baseOrTool.price) || 0
        : Number(baseOrTool) || 0;
    const rawDiscount = toolDiscount || Number(matchedTool?.discount) || 0;
    const clampedDiscount = Math.max(0, Math.min(100, rawDiscount));
    const afterTool = Math.max(
      0,
      Math.round(rawBase * (1 - clampedDiscount / 100))
    );
    return user.activePlan
      ? Math.max(
          0,
          Math.round(afterTool * (1 - user.activePlan.discountPercent / 100))
        )
      : afterTool;
  };

  const openTool = (tool) => {
    const toolPrice = getPrice(tool.price, tool.discount);
    setMenuOpen(false);
    setActiveTool(tool);
    setFiles([]);
    setOutput(null);
    setCustomCrop(null);
    setModalErr("");
    if (user.trialsLeft > 0) setPayUsing("trial");
    else if (user.wallet >= toolPrice) setPayUsing("wallet");
    else if (rzpGateway.configured) setPayUsing("razorpay");
    else setPayUsing("wallet");
    window.history.pushState(
      { afdTab: tab, afdToolId: tool.id },
      "",
      `#${tab}/${tool.id}`
    );
  };

  function handleSaveShopProfile(profile) {
    setUser((p) => {
      const merged = { ...p, ...profile };
      syncMemberToCloud(merged);
      return merged;
    });
    setManagedUsers((prev) =>
      prev.map((u) => (u.phone === user.phone ? { ...u, ...profile } : u))
    );
  }

  async function handleCustomerLogin({ phone, password }) {
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    if (cleanPhone.length !== 10) {
      setLoginError("Kripya valid 10-digit mobile number daalein.");
      return;
    }

    const existing = managedUsers.find(
      (u) => String(u.phone || "").replace(/\D/g, "") === cleanPhone
    );
    if (!existing) {
      setLoginError(
        "Ye number registered nahi hai. Upar Register tab par click karein."
      );
      return;
    }

    if (existing.password) {
      const ok = await verifySecret(password, existing.password, cleanPhone);
      if (!ok) {
        setLoginError("Galat password hai. Dobara check karein.");
        return;
      }
      if (!isHashedSecret(existing.password)) {
        const migratedHash = await hashSecret(password, cleanPhone);
        setManagedUsers((prev) =>
          prev.map((u) =>
            String(u.phone || "").replace(/\D/g, "") === cleanPhone
              ? { ...u, password: migratedHash }
              : u
          )
        );
      }
    }

    setLoginError("");
    unmarkDeletedPhone(cleanPhone);
    syncMemberToCloud(existing);
    const left = Math.max(0, existing.trialsMax - existing.trialsUsed);
    setUser({
      name: existing.name,
      phone: existing.phone,
      wallet: existing.wallet,
      trialsLeft: left,
      shopName: existing.shopName || "",
      upiId: existing.upiId || "",
      bwRate: existing.bwRate || 2,
      colorRate: existing.colorRate || 10,
      activePlan:
        existing.activePlan ||
        (user.phone === existing.phone ? user.activePlan : null),
    });
    setIsCustomerLoggedIn(true);
    goToTab("home");
    setToast(`Welcome back, ${existing.name}!`);
  }

  async function handleCustomerRegister({ name, phone, password, confirmPassword }) {
    const cleanName = String(name || "").trim();
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    if (cleanName.length < 2) {
      setLoginError("Kripya apna poora naam daalein.");
      return;
    }
    if (cleanPhone.length !== 10) {
      setLoginError("Kripya valid 10-digit mobile number daalein.");
      return;
    }
    if (String(password || "").length < 4) {
      setLoginError("Password kam se kam 4 characters ka rakhein.");
      return;
    }
    if (password !== confirmPassword) {
      setLoginError("Password aur Confirm Password match nahi kar rahe.");
      return;
    }

    const already = managedUsers.find(
      (u) => String(u.phone || "").replace(/\D/g, "") === cleanPhone
    );
    if (already) {
      setLoginError(
        "Ye mobile number pehle se registered hai. Login tab use karein."
      );
      return;
    }

    const passwordHash = await hashSecret(password, cleanPhone);
    const newRecord = {
      id: `u-${Date.now()}`,
      name: cleanName,
      phone: cleanPhone,
      password: passwordHash,
      shopName: `${cleanName} Print Center`,
      upiId: "",
      bwRate: 2,
      colorRate: 10,
      wallet: 0,
      trialsUsed: 0,
      trialsMax: 2,
      expiry: "None",
    };

    setLoginError("");
    setManagedUsers((prev) => [newRecord, ...prev]);
    unmarkDeletedPhone(cleanPhone);
    syncMemberToCloud(newRecord);
    setUser({
      name: cleanName,
      phone: cleanPhone,
      shopName: newRecord.shopName,
      upiId: "",
      bwRate: 2,
      colorRate: 10,
      wallet: 0,
      trialsLeft: 2,
      activePlan: null,
    });
    setIsCustomerLoggedIn(true);
    goToTab("home");
    setToast(`Account ban gaya! Welcome, ${cleanName} (2 Free Trials mile).`);
  }

  async function handleResetPassword({ phone, newPassword }) {
    const cleanPhone = String(phone || "").replace(/\D/g, "");
    const exists = managedUsers.some(
      (u) => String(u.phone || "").replace(/\D/g, "") === cleanPhone
    );
    if (!exists) {
      setLoginError("Ye mobile number registered nahi hai.");
      return false;
    }
    const passwordHash = await hashSecret(newPassword, cleanPhone);
    setManagedUsers((prev) =>
      prev.map((u) =>
        String(u.phone || "").replace(/\D/g, "") === cleanPhone
          ? { ...u, password: passwordHash }
          : u
      )
    );
    setLoginError("");
    setToast("Password update ho gaya. Ab naye password se login karein.");
    return true;
  }

  async function handleGenerate(e) {
    e.preventDefault();
    if (!activeTool) return;
    setModalErr("");
    setBusy(true);
    try {
      const price = getPrice(activeTool.price, activeTool.discount);
      let paymentLabel = `UPI ₹${price}`;

      if (payUsing === "trial") {
        if (user.trialsLeft <= 0)
          throw new Error("Free trials khatam ho chuke hain.");
      } else if (payUsing === "wallet") {
        if (user.wallet < price)
          throw new Error("Wallet balance kam hai. Add Money karein.");
      } else if (payUsing === "razorpay" && price > 0) {
        const verified = await runRazorpayCheckout({
          amount: price,
          purpose: "tool",
          phone: user.phone,
          name: user.name || "Customer",
          shopName: settings.shopName || CONFIG.name,
          itemId: activeTool.id,
          itemLabel: activeTool.title,
        });
        paymentLabel = `Razorpay ₹${verified.amountRupees || price} (Ref: ${
          verified.paymentId || verified.orderId
        })`;
      } else if (price > 0) {
        throw new Error("Payment mode select karein (Wallet ya Online Pay).");
      }

      const { runTool } = await import("./utils/toolProcessor");
      const res = await runTool(activeTool.id, files, {
        cropRatio,
        customCrop,
        width,
        height,
        quality,
        panMode,
        ...passportOpts,
        ...compressOpts,
      });

      if (payUsing === "trial") {
        setUser((p) => ({ ...p, trialsLeft: Math.max(0, p.trialsLeft - 1) }));
        setManagedUsers((prev) =>
          prev.map((u) =>
            u.phone === user.phone
              ? { ...u, trialsUsed: Math.min(u.trialsMax, u.trialsUsed + 1) }
              : u
          )
        );
        paymentLabel = "Free Trial Used";
      } else if (payUsing === "wallet") {
        setUser((p) => ({ ...p, wallet: Math.max(0, p.wallet - price) }));
        setManagedUsers((prev) =>
          prev.map((u) =>
            u.phone === user.phone
              ? { ...u, wallet: Math.max(0, u.wallet - price) }
              : u
          )
        );
        setWalletLogs((p) => [
          {
            id: Date.now(),
            phone: user.phone,
            text: `${activeTool.title} (-₹${price})`,
            status: "Completed",
            time: new Date().toLocaleTimeString("en-IN"),
          },
          ...p,
        ]);
        paymentLabel = `Wallet ₹${price}`;
      }

      const orderId = `AFD-${Date.now()}`;
      try {
        await saveOrderFile(orderId, res.url);
      } catch {
        // IndexedDB unavailable hone par fallback blob URL use hoga
      }

      setOrders((p) =>
        deduplicateOrders([
          {
            id: orderId,
            ownerPhone: user.phone,
            shopName: user.shopName || settings.shopName,
            toolTitle: activeTool.title,
            fileName: res.filename,
            fileUrl: res.url,
            isPdf: Boolean(res.isPdf),
            orderType: "Utility Tool",
            copies: 1,
            paymentLabel,
            status: "Pending",
            time: new Date().toLocaleTimeString("en-IN"),
            createdAt: Date.now(),
          },
          ...p,
        ])
      );
      setOutput(res);
      setToast(`${activeTool.title} ready hai! Neeche se download karein.`);
    } catch (err) {
      setModalErr(err.message || "Error aaya. Dobara try karein.");
    } finally {
      setBusy(false);
    }
  }

  const handleSubmitTopupRequest = (amount, refCode = "") => {
    const reqId = `TOP-${Date.now().toString().slice(-6)}`;
    const now = new Date().toLocaleTimeString("en-IN");
    const cleanRef = String(refCode || reqId).trim();
    setTopupRequests((prev) => [
      {
        id: reqId,
        userName: user.name || "Customer",
        phone: user.phone,
        amount,
        utr: cleanRef,
        status: "Pending Verification",
        time: now,
      },
      ...prev,
    ]);
    setWalletLogs((prev) => [
      {
        id: reqId,
        phone: user.phone,
        text: `Wallet Top-up (+₹${amount} • Ref: ${cleanRef})`,
        status: "Pending Verification",
        time: now,
      },
      ...prev,
    ]);
    setToast(`₹${amount} payment request submit ho gayi!`);
  };

  const handleApproveTopup = (reqId) => {
    const target = topupRequests.find((r) => r.id === reqId);
    if (!target || target.status !== "Pending Verification") return;
    setTopupRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: "Approved" } : r))
    );
    setWalletLogs((prev) =>
      prev.map((l) => (l.id === reqId ? { ...l, status: "Approved" } : l))
    );
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.phone === target.phone ? { ...u, wallet: u.wallet + target.amount } : u
      )
    );
    if (target.phone === user.phone) {
      setUser((p) => ({ ...p, wallet: p.wallet + target.amount }));
    }
  };

  const handleRejectTopup = (reqId) => {
    setTopupRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: "Rejected" } : r))
    );
    setWalletLogs((prev) =>
      prev.map((l) => (l.id === reqId ? { ...l, status: "Rejected" } : l))
    );
  };

  const handleSubmitPlanRequest = (plan, utr) => {
    const reqId = `PLN-${Date.now().toString().slice(-6)}`;
    const now = new Date().toLocaleTimeString("en-IN");
    setPlanRequests((prev) => [
      {
        id: reqId,
        userName: user.name || "Customer",
        phone: user.phone,
        planId: plan.id,
        planName: plan.name,
        price: plan.price,
        discountPercent: plan.discountPercent,
        utr,
        status: "Pending Approval",
        time: now,
      },
      ...prev,
    ]);
    setToast(`${plan.name} request submit ho gayi (Pending Approval).`);
  };

  const handleApprovePlan = (reqId) => {
    const target = planRequests.find((r) => r.id === reqId);
    if (!target || target.status !== "Pending Approval") return;
    const nextPlan = {
      name: target.planName,
      discountPercent: target.discountPercent,
    };
    setPlanRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: "Approved" } : r))
    );
    if (target.cloudDocId) {
      updateCloudPlanStatus(target.cloudDocId, "Approved").catch(() => {});
    }
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.phone === target.phone
          ? { ...u, trialsMax: u.trialsMax + 5, activePlan: nextPlan }
          : u
      )
    );
    if (target.phone === user.phone) {
      setUser((p) => ({
        ...p,
        trialsLeft: p.trialsLeft + 5,
        activePlan: nextPlan,
      }));
    }
  };

  const handleRejectPlan = (reqId) => {
    const target = planRequests.find((r) => r.id === reqId);
    setPlanRequests((prev) =>
      prev.map((r) => (r.id === reqId ? { ...r, status: "Rejected" } : r))
    );
    if (target?.cloudDocId) {
      updateCloudPlanStatus(target.cloudDocId, "Rejected").catch(() => {});
    }
  };

  useEffect(() => {
    let active = true;
    fetchPhonePeGatewayStatus().then((info) => {
      if (active) setPgGateway(info);
    });
    fetchRazorpayGatewayStatus().then((info) => {
      if (active) setRzpGateway(info);
    });
    return () => {
      active = false;
    };
  }, []);

  const verifyPhonePeReturn = useCallback(
    async (orderId, fallbackPurpose = "") => {
      if (!orderId) return;
      if (hasProcessedPaymentOrder(orderId)) {
        clearPhonePeReturnParams();
        clearPendingCheckout();
        setPgBanner({
          kind: "success",
          text: `✅ Payment (${orderId}) pehle hi verify aur account me credit ho chuki hai.`,
          orderId,
          purpose: fallbackPurpose,
        });
        return;
      }

      setPgBanner({
        kind: "pending",
        text: `⏳ PhonePe Payment (${orderId}) verify ho rahi hai...`,
        orderId,
        purpose: fallbackPurpose,
      });

      try {
        const res = await verifyPhonePeOrder(orderId);
        const pending = loadPendingCheckout();
        const purpose = String(
          res.metaInfo?.udf1 || pending?.purpose || fallbackPurpose || "wallet"
        )
          .trim()
          .toLowerCase();

        if (res.completed) {
          markPaymentOrderProcessed(orderId);
          clearPendingCheckout();
          clearPhonePeReturnParams();

          const verifiedAmt = Number(res.amountRupees) || Number(pending?.amount) || 0;
          const now = new Date().toLocaleTimeString("en-IN");
          const refText = res.utr || res.transactionId || orderId;

          if (purpose === "premium") {
            const targetPlanId = String(
              res.metaInfo?.udf3 || pending?.planId || ""
            ).trim();
            const matchedPlan =
              plans.find((p) => p.id === targetPlanId) ||
              plans.find((p) => Number(p.price) === verifiedAmt) ||
              pending?.planSnapshot ||
              null;
            const nextPlan = {
              name:
                matchedPlan?.name ||
                res.metaInfo?.udf4 ||
                `Premium Plan (₹${verifiedAmt})`,
              discountPercent: Number(matchedPlan?.discountPercent) || 20,
            };

            setPlanRequests((prev) => [
              {
                id: orderId,
                userName: user.name || "Customer",
                phone: user.phone,
                planId: matchedPlan?.id || targetPlanId || "phonepe",
                planName: nextPlan.name,
                price: verifiedAmt,
                discountPercent: nextPlan.discountPercent,
                utr: refText,
                status: "Approved",
                time: now,
                paymentGateway: "PhonePe PG",
              },
              ...prev,
            ]);
            setManagedUsers((prev) =>
              prev.map((u) =>
                u.phone === user.phone
                  ? { ...u, trialsMax: (Number(u.trialsMax) || 2) + 5, activePlan: nextPlan }
                  : u
              )
            );
            setUser((prev) => {
              const updated = {
                ...prev,
                trialsLeft: (Number(prev.trialsLeft) || 0) + 5,
                activePlan: nextPlan,
              };
              syncMemberToCloud(updated);
              return updated;
            });
            setTab("premium");
            setPgBanner({
              kind: "success",
              text: `🎉 PhonePe Payment Verified! ${nextPlan.name} instantly activate ho gaya (+5 Bonus Trials • Ref: ${refText}).`,
              orderId,
              purpose,
            });
            setToast(`${nextPlan.name} PhonePe se activate ho gaya!`);
            return;
          }

          // Default: Instant Wallet Credit
          setManagedUsers((prev) =>
            prev.map((u) =>
              u.phone === user.phone
                ? { ...u, wallet: (Number(u.wallet) || 0) + verifiedAmt }
                : u
            )
          );
          setUser((prev) => {
            const updated = {
              ...prev,
              wallet: (Number(prev.wallet) || 0) + verifiedAmt,
            };
            syncMemberToCloud(updated);
            return updated;
          });
          setWalletLogs((prev) => [
            {
              id: orderId,
              phone: user.phone,
              text: `PhonePe Instant Credit (+₹${verifiedAmt} • Ref: ${refText})`,
              status: "Verified",
              time: now,
            },
            ...prev,
          ]);
          setTab("wallet");
          setPgBanner({
            kind: "success",
            text: `✅ PhonePe Payment Verified! ₹${verifiedAmt} aapke wallet me instantly credit ho gaya (Ref: ${refText}).`,
            orderId,
            purpose: "wallet",
          });
          setToast(`₹${verifiedAmt} PhonePe se wallet me credit ho gaya!`);
          return;
        }

        if (res.failed) {
          clearPendingCheckout();
          clearPhonePeReturnParams();
          setPgBanner({
            kind: "error",
            text: `❌ PhonePe payment fail ya cancel ho gayi${
              res.errorCode ? ` (${res.errorCode})` : ""
            }. Koi amount nahi kata ya refund ho jayega — dobara try karein.`,
            orderId,
            purpose,
          });
          return;
        }

        setPgBanner({
          kind: "pending",
          text: `⏳ Payment abhi PENDING hai (${orderId}). Agar bank se paise kat gaye hain to 5 second baad "Dobara Check Karein" dabayein.`,
          orderId,
          purpose,
        });
      } catch (err) {
        setPgBanner({
          kind: "error",
          text:
            err?.message ||
            `Payment (${orderId}) verify karne me problem aayi. Dobara check karein.`,
          orderId,
          purpose: fallbackPurpose,
        });
      }
    },
    [plans, user.name, user.phone]
  );

  useEffect(() => {
    if (isAdmin || isQrPrint || isDisplay || !isCustomerLoggedIn) return;
    if (pgReturnCheckedRef.current) return;
    const { orderId, purpose } = readPhonePeReturnParams();
    if (!orderId) return;
    pgReturnCheckedRef.current = true;
    const timer = setTimeout(() => {
      verifyPhonePeReturn(orderId, purpose);
    }, 0);
    return () => clearTimeout(timer);
  }, [isAdmin, isQrPrint, isDisplay, isCustomerLoggedIn, verifyPhonePeReturn]);

  const handleWalletPhonePePay = async (amount) => {
    const cleanAmt = Math.max(10, Number(amount) || 10);
    const redirectUrl = `${window.location.origin}/#wallet`;
    savePendingCheckout({
      purpose: "wallet",
      amount: cleanAmt,
      phone: user.phone,
      createdAt: Date.now(),
    });
    const res = await initiatePhonePeCheckout({
      amount: cleanAmt,
      purpose: "wallet",
      phone: user.phone,
      itemId: "wallet_topup",
      itemLabel: `Wallet Topup ₹${cleanAmt}`,
      redirectUrl,
      message: `${settings.shopName || "AFD Print Hub"} Wallet Topup ₹${cleanAmt}`,
    });
    window.location.assign(res.redirectUrl);
  };

  const handlePlanPhonePePay = async (plan) => {
    if (!plan) return;
    const cleanAmt = Math.max(10, Number(plan.price) || 99);
    const redirectUrl = `${window.location.origin}/#premium`;
    savePendingCheckout({
      purpose: "premium",
      amount: cleanAmt,
      phone: user.phone,
      planId: plan.id,
      planSnapshot: {
        id: plan.id,
        name: plan.name,
        price: cleanAmt,
        discountPercent: plan.discountPercent,
      },
      createdAt: Date.now(),
    });
    const res = await initiatePhonePeCheckout({
      amount: cleanAmt,
      purpose: "premium",
      phone: user.phone,
      itemId: plan.id,
      itemLabel: plan.name,
      redirectUrl,
      message: `${settings.shopName || "AFD Print Hub"} - ${plan.name}`,
    });
    window.location.assign(res.redirectUrl);
  };

  const handleWalletRazorpayPay = async (amount) => {
    const cleanAmt = Math.max(10, Number(amount) || 10);
    const verified = await runRazorpayCheckout({
      amount: cleanAmt,
      purpose: "wallet",
      phone: user.phone,
      name: user.name || "Customer",
      shopName: settings.shopName || "AFD Print Hub",
      itemId: "wallet_topup",
      itemLabel: `Wallet Topup ₹${cleanAmt}`,
    });

    const verifiedAmt = Number(verified.amountRupees) || cleanAmt;
    const orderKey = verified.paymentId || verified.orderId || `RZP-${Date.now()}`;
    const now = new Date().toLocaleTimeString("en-IN");

    if (!hasProcessedPaymentOrder(orderKey)) {
      markPaymentOrderProcessed(orderKey);
      setManagedUsers((prev) =>
        prev.map((u) =>
          u.phone === user.phone
            ? { ...u, wallet: (Number(u.wallet) || 0) + verifiedAmt }
            : u
        )
      );
      setUser((prev) => {
        const updated = {
          ...prev,
          wallet: (Number(prev.wallet) || 0) + verifiedAmt,
        };
        syncMemberToCloud(updated);
        return updated;
      });
      setWalletLogs((prev) => [
        {
          id: orderKey,
          phone: user.phone,
          text: `Razorpay Instant Credit (+₹${verifiedAmt} • Ref: ${orderKey})`,
          status: "Verified",
          time: now,
        },
        ...prev,
      ]);
      setToast(`✅ ₹${verifiedAmt} Razorpay se wallet me instantly credit ho gaya!`);
    }
    return verified;
  };

  const handlePlanRazorpayPay = async (plan) => {
    if (!plan) return null;
    const cleanAmt = Math.max(10, Number(plan.price) || 99);
    const verified = await runRazorpayCheckout({
      amount: cleanAmt,
      purpose: "premium",
      phone: user.phone,
      name: user.name || "Customer",
      shopName: settings.shopName || "AFD Print Hub",
      itemId: plan.id,
      itemLabel: plan.name,
    });

    const verifiedAmt = Number(verified.amountRupees) || cleanAmt;
    const orderKey = verified.paymentId || verified.orderId || `RZP-${Date.now()}`;
    const now = new Date().toLocaleTimeString("en-IN");
    const nextPlan = {
      name: plan.name,
      discountPercent: Number(plan.discountPercent) || 20,
    };

    if (!hasProcessedPaymentOrder(orderKey)) {
      markPaymentOrderProcessed(orderKey);
      setPlanRequests((prev) => [
        {
          id: orderKey,
          userName: user.name || "Customer",
          phone: user.phone,
          planId: plan.id,
          planName: nextPlan.name,
          price: verifiedAmt,
          discountPercent: nextPlan.discountPercent,
          utr: orderKey,
          status: "Approved",
          time: now,
          paymentGateway: "Razorpay",
        },
        ...prev,
      ]);
      setManagedUsers((prev) =>
        prev.map((u) =>
          u.phone === user.phone
            ? {
                ...u,
                trialsMax: (Number(u.trialsMax) || 2) + 5,
                activePlan: nextPlan,
              }
            : u
        )
      );
      setUser((prev) => {
        const updated = {
          ...prev,
          trialsLeft: (Number(prev.trialsLeft) || 0) + 5,
          activePlan: nextPlan,
        };
        syncMemberToCloud(updated);
        return updated;
      });
      setToast(`🎉 ${nextPlan.name} Razorpay se instantly activate ho gaya!`);
    }
    return verified;
  };

  if (isDisplay) {
    return (
      <Suspense fallback={ROUTE_FALLBACK}>
        <TokenDisplayScreen
          shopName={user.shopName || settings.shopName}
          orders={orders}
        />
      </Suspense>
    );
  }

  if (isQrPrint) {
    const params = new URLSearchParams(window.location.search);
    const paramShop = (params.get("shop") || "").trim();
    const paramUpi = (params.get("upi") || "").trim();
    const paramOwner = (params.get("owner") || "").trim();
    const ownerRecord = managedUsers.find((u) => u.phone === paramOwner);
    const effectiveShop =
      paramShop || ownerRecord?.shopName || settings.shopName;
    const effectiveUpi = paramUpi || ownerRecord?.upiId || activeUpiId;
    const effectiveBw = Math.max(
      1,
      Number(params.get("bw")) || ownerRecord?.bwRate || 2
    );
    const effectiveColor = Math.max(
      1,
      Number(params.get("color")) || ownerRecord?.colorRate || 10
    );
    const qrSettings = {
      ...settings,
      shopName: effectiveShop,
      bwRate: effectiveBw,
      colorRate: effectiveColor,
    };
    return (
      <Suspense fallback={ROUTE_FALLBACK}>
        <QrPrintPage
          settings={qrSettings}
          activeUpiId={effectiveUpi}
          upiQrImage={!paramUpi ? settings.upiQrImage || "" : ""}
          pgGateway={pgGateway}
          rzpGateway={rzpGateway}
          onAddQrOrder={(order) => {
            const fullOrder = {
              ...order,
              shopName: effectiveShop,
              ownerPhone: paramOwner || ownerRecord?.phone || "",
              createdAt: order.createdAt || Date.now(),
            };
            setOrders((prev) => deduplicateOrders([fullOrder, ...prev]));
          }}
        />
      </Suspense>
    );
  }

  if (isAdmin) {
    return (
      <Suspense fallback={ROUTE_FALLBACK}>
        <AdminPanel
          settings={settings}
          setSettings={setSettings}
          draftSettings={draftSettings}
          setDraftSettings={setDraftSettings}
          tools={tools}
          setTools={setTools}
          plans={plans}
          setPlans={setPlans}
          orders={orders}
          setOrders={setOrdersSynced}
          managedUsers={managedUsers}
          setManagedUsers={setManagedUsers}
          user={user}
          setUser={setUser}
          topupRequests={topupRequests}
          onApproveTopup={handleApproveTopup}
          onRejectTopup={handleRejectTopup}
          planRequests={planRequests}
          onApprovePlan={handleApprovePlan}
          onRejectPlan={handleRejectPlan}
        />
      </Suspense>
    );
  }

  if (!isCustomerLoggedIn && publicBhartiMode) {
    return (
      <div
        style={{
          minHeight: "100dvh",
          display: "flex",
          flexDirection: "column",
        }}
      >
        <header className="topbar">
          <div className="topbar-row">
            <div className="topbar-brand">
              <h1 className="brand-title">{settings.shopName}</h1>
              <p className="brand-sub">
                महाराष्ट्र व केंद्र शासन भरती • ऑनलाइन फॉर्म व प्रिंट सेवा
              </p>
            </div>
            <div style={{ display: "flex", gap: 8, alignItems: "center" }}>
              {activeExamPostId && (
                <button
                  type="button"
                  className="btn-amber"
                  style={{ minHeight: 36, padding: "7px 12px", fontSize: "0.78rem" }}
                  onClick={closeExamPost}
                >
                  📋 सर्व भरती
                </button>
              )}
              <button
                type="button"
                className="mobile-menu-btn"
                style={{ display: "inline-flex", alignItems: "center", gap: 4 }}
                onClick={() => setPublicBhartiMode(false)}
              >
                🔐 Login / Tools
              </button>
            </div>
          </div>
        </header>

        <main className="main-container" style={{ flex: "1 0 auto" }}>
          <ExamUpdatesBoard
            user={null}
            activePostId={activeExamPostId}
            onOpenPost={openExamPost}
            onClosePost={closeExamPost}
          />
        </main>
      </div>
    );
  }

  if (!isCustomerLoggedIn) {
    return (
      <CustomerAuth
        shopName={settings.shopName}
        loginName={loginName}
        setLoginName={setLoginName}
        loginPhone={loginPhone}
        setLoginPhone={setLoginPhone}
        loginError={loginError}
        setLoginError={setLoginError}
        onLogin={handleCustomerLogin}
        onRegister={handleCustomerRegister}
        onResetPassword={handleResetPassword}
      />
    );
  }

  const enabledToolsCount = tools.filter((t) => t.enabled !== false).length;
  const filteredTools = tools.filter((t) => {
    if (t.enabled === false) return false;
    const catMatch =
      category === "all" || category === "home" || t.category === category;
    const q = search.trim().toLowerCase();
    return (
      catMatch &&
      (!q ||
        t.title.toLowerCase().includes(q) ||
        t.desc.toLowerCase().includes(q) ||
        t.category.toLowerCase().includes(q))
    );
  });

  const safeTopup = Math.max(10, Number(topupAmount) || 10);
  const isNavActive = (itemId) =>
    itemId === "tools" ? tab === "home" || tab === "tools" : tab === itemId;
  const isToolsView = tab === "home" || tab === "tools";

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexDirection: "column",
      }}
    >
      <header className="topbar">
        <div className="topbar-row">
          <div className="topbar-brand">
            <h1 className="brand-title">{settings.shopName}</h1>
            <p className="brand-sub">
              {user.phone} | ₹{user.wallet} | 🎁 {user.trialsLeft} Trials
              {user.shopName ? ` | 🏪 ${user.shopName}` : ""}
              {user.activePlan ? ` | ✨ ${user.activePlan.name}` : ""}
            </p>
          </div>

          <button
            type="button"
            className="mobile-menu-btn"
            aria-expanded={menuOpen}
            aria-label="Toggle navigation menu"
            onClick={() => setMenuOpen((prev) => !prev)}
          >
            {menuOpen ? "✕ Close" : "☰ Menu"}
          </button>
        </div>

        <div className="top-actions">
          <div
            role="group"
            aria-label="Language switcher"
            style={{
              display: "inline-flex",
              background: "rgba(255,255,255,0.12)",
              borderRadius: 999,
              padding: 2,
              border: "1px solid rgba(255,255,255,0.22)",
            }}
          >
            {SUPPORTED_LANGS.map((l) => (
              <button
                key={l.id}
                type="button"
                onClick={() => handleChangeLang(l.id)}
                style={{
                  border: "none",
                  borderRadius: 999,
                  padding: "4px 9px",
                  minHeight: "auto",
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  background: lang === l.id ? "#ffffff" : "transparent",
                  color: lang === l.id ? "#042a34" : "#f8fafc",
                }}
              >
                {l.label}
              </button>
            ))}
          </div>
          <button
            type="button"
            className="btn-amber"
            onClick={() => goToTab("wallet")}
          >
            + Add Money
          </button>
          <button
            type="button"
            className="btn-purple"
            onClick={() => goToTab("premium")}
          >
            ✦ Premium
          </button>
          <button
            type="button"
            className="btn-red"
            onClick={() => {
              setMenuOpen(false);
              setLoginName(user.name || "");
              setLoginPhone(user.phone || "");
              setIsCustomerLoggedIn(false);
            }}
          >
            {tr(lang, "logout")}
          </button>
        </div>
      </header>

      {menuOpen && (
        <div
          className="mobile-drawer-backdrop"
          onClick={() => setMenuOpen(false)}
        >
          <nav
            className="mobile-drawer"
            aria-label="Mobile menu"
            onClick={(e) => e.stopPropagation()}
          >
            {NAV_ITEMS.map((item) => (
              <button
                key={item.id}
                type="button"
                className={isNavActive(item.id) ? "active" : ""}
                onClick={() => goToTab(item.id)}
              >
                {item.label}
              </button>
            ))}
            <div className="mobile-drawer-divider" />
            <button
              type="button"
              className="btn-amber"
              onClick={() => goToTab("wallet")}
            >
              + Add Money (₹{user.wallet})
            </button>
            <button
              type="button"
              className="btn-purple"
              onClick={() => goToTab("premium")}
            >
              ✦ Premium Plans
            </button>
            <button
              type="button"
              className="btn-red"
              onClick={() => {
                setMenuOpen(false);
                setLoginName(user.name || "");
                setLoginPhone(user.phone || "");
                setIsCustomerLoggedIn(false);
              }}
            >
              Logout
            </button>
          </nav>
        </div>
      )}

      <nav className="desktop-pill-nav" aria-label="Primary navigation">
        {NAV_ITEMS.map((item) => (
          <button
            key={item.id}
            type="button"
            className={isNavActive(item.id) ? "active" : ""}
            onClick={() => goToTab(item.id)}
          >
            {item.label}
          </button>
        ))}
      </nav>

      <main className="main-container" style={{ flex: "1 0 auto" }}>
        {toast && (
          <div className="toast-bar">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast("")}>
              ×
            </button>
          </div>
        )}

        {pgBanner && (
          <div className={`pg-status-banner is-${pgBanner.kind || "pending"}`}>
            <span>{pgBanner.text}</span>
            <div style={{ display: "flex", alignItems: "center", gap: 8 }}>
              {pgBanner.kind !== "success" && pgBanner.orderId && (
                <button
                  type="button"
                  className="pay-copy-btn"
                  onClick={() =>
                    verifyPhonePeReturn(pgBanner.orderId, pgBanner.purpose)
                  }
                >
                  🔄 Dobara Check Karein
                </button>
              )}
              <button
                type="button"
                className="pay-copy-btn"
                onClick={() => setPgBanner(null)}
              >
                ×
              </button>
            </div>
          </div>
        )}

        {isToolsView && !activeExamPostId && (
          <section
            style={{
              background:
                "linear-gradient(125deg, #03252e 0%, #06414d 55%, #0f766e 100%)",
              color: "#ffffff",
              borderRadius: 18,
              padding: "20px 22px",
              boxShadow: "0 12px 28px rgba(3, 37, 46, 0.16)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 16,
            }}
          >
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                maxWidth: 580,
                minWidth: 0,
              }}
            >
              <span
                style={{
                  width: "fit-content",
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "rgba(94, 234, 212, 0.16)",
                  border: "1px solid rgba(94, 234, 212, 0.34)",
                  color: "#5eead4",
                  fontSize: "0.68rem",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                }}
              >
                {enabledToolsCount} READY UTILITIES • INSTANT PRINT DESK
              </span>
              <h2
                style={{
                  fontSize: "clamp(1.18rem, 2.4vw, 1.5rem)",
                  fontWeight: 800,
                  lineHeight: 1.25,
                  letterSpacing: "-0.02em",
                  color: "#ffffff",
                }}
              >
                Namaste {user.name || "Partner"}, aaj kya print ya resize karna hai?
              </h2>
              <p
                style={{
                  fontSize: "0.82rem",
                  lineHeight: 1.5,
                  color: "rgba(226, 232, 240, 0.86)",
                }}
              >
                Passport photo sheets, A4 ID card layouts, PDF tools, aur counter QR print queue sab ek hi workspace me ready hain.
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
              <button
                type="button"
                onClick={() => goToTab("idcard")}
                style={{
                  border: "none",
                  borderRadius: 11,
                  padding: "10px 15px",
                  background: "#ffffff",
                  color: "#042a34",
                  fontSize: "0.82rem",
                  fontWeight: 800,
                }}
              >
                🪪 ID Card A4
              </button>
              <button
                type="button"
                onClick={() => goToTab("shop")}
                style={{
                  border: "1px solid rgba(255, 255, 255, 0.32)",
                  borderRadius: 11,
                  padding: "10px 15px",
                  background: "rgba(255, 255, 255, 0.14)",
                  color: "#ffffff",
                  fontSize: "0.82rem",
                  fontWeight: 700,
                }}
              >
                🏪 Open QR Desk
              </button>
            </div>
          </section>
        )}

        {isToolsView && (
          <ToolsSection
            tab={tab}
            settings={settings}
            user={user}
            search={search}
            setSearch={setSearch}
            category={category}
            setCategory={setCategory}
            filteredTools={filteredTools}
            getPrice={getPrice}
            onOpenTool={openTool}
            activeExamPostId={activeExamPostId}
            onOpenExamPost={openExamPost}
            onCloseExamPost={closeExamPost}
          />
        )}

        {tab === "idcard" && (
          <Suspense fallback={ROUTE_FALLBACK}>
            <IdCardA4Maker shopName={user.shopName || settings.shopName} />
          </Suspense>
        )}

        {tab === "shop" && (
          <Suspense fallback={ROUTE_FALLBACK}>
            <ShopDeskSection
              user={user}
              defaultShopName={settings.shopName}
              defaultUpiId={activeUpiId}
              orders={orders}
              setOrders={setOrdersSynced}
              onSaveShopProfile={handleSaveShopProfile}
              onOpenPremium={() => goToTab("premium")}
            />
          </Suspense>
        )}

        {tab === "wallet" && (
          <Suspense fallback={ROUTE_FALLBACK}>
            <WalletSection
              user={user}
              shopName={settings.shopName}
              topupAmount={topupAmount}
              setTopupAmount={setTopupAmount}
              safeTopup={safeTopup}
              activeUpiId={activeUpiId}
              upiQrImage={settings.upiQrImage || ""}
              whatsappPhone={settings.whatsappPhone || CONFIG.sponsored.contactPhone}
              walletLogs={walletLogs.filter((l) => l.phone === user.phone)}
              onSubmitTopupRequest={handleSubmitTopupRequest}
              onCopyUpi={handleCopyUpi}
              onGoHome={() => goToTab("home")}
              pgGateway={pgGateway}
              rzpGateway={rzpGateway}
              onPayWithPhonePe={handleWalletPhonePePay}
              onPayWithRazorpay={handleWalletRazorpayPay}
            />
          </Suspense>
        )}

        {tab === "premium" && (
          <Suspense fallback={ROUTE_FALLBACK}>
            <PremiumSection
              plans={plans}
              activePlan={user.activePlan}
              shopName={settings.shopName}
              activeUpiId={activeUpiId}
              upiQrImage={settings.upiQrImage || ""}
              whatsappPhone={settings.whatsappPhone || CONFIG.sponsored.contactPhone}
              onCopyUpi={handleCopyUpi}
              onSubmitPlanRequest={handleSubmitPlanRequest}
              onGoHome={() => goToTab("home")}
              pgGateway={pgGateway}
              rzpGateway={rzpGateway}
              onPayPlanWithPhonePe={handlePlanPhonePePay}
              onPayPlanWithRazorpay={handlePlanRazorpayPay}
            />
          </Suspense>
        )}
      </main>

      <footer
        style={{
          width: "100%",
          marginTop: "auto",
          background:
            "linear-gradient(135deg, #03252e 0%, #06414d 60%, #0f766e 100%)",
          color: "#e2e8f0",
          borderTop: "1px solid rgba(255, 255, 255, 0.14)",
          padding: "28px 20px 20px",
        }}
      >
        <div
          style={{
            width: "100%",
            maxWidth: 1140,
            margin: "0 auto",
            display: "flex",
            flexDirection: "column",
            gap: 18,
          }}
        >
          <div
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
              gap: 20,
              alignItems: "start",
            }}
          >
            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <span
                style={{
                  width: "fit-content",
                  padding: "3px 10px",
                  borderRadius: 999,
                  background: "rgba(94, 234, 212, 0.15)",
                  border: "1px solid rgba(94, 234, 212, 0.3)",
                  color: "#5eead4",
                  fontSize: "0.66rem",
                  fontWeight: 800,
                  letterSpacing: "0.08em",
                }}
              >
                SELF-SERVICE PRINT DESK
              </span>
              <strong
                style={{
                  fontSize: "1.08rem",
                  fontWeight: 800,
                  color: "#ffffff",
                  letterSpacing: "-0.015em",
                }}
              >
                {user.shopName || settings.shopName}
              </strong>
              <p
                style={{
                  fontSize: "0.79rem",
                  lineHeight: 1.55,
                  color: "rgba(226, 232, 240, 0.82)",
                }}
              >
                Passport photo sheets, ID card A4 print layout, PDF utilities, aur QR counter print queue.
              </p>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 9 }}>
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  letterSpacing: "0.07em",
                  color: "#99f6e4",
                  textTransform: "uppercase",
                }}
              >
                Quick Navigation
              </span>
              <div style={{ display: "flex", flexWrap: "wrap", gap: 6 }}>
                {NAV_ITEMS.map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      goToTab(item.id);
                      window.scrollTo({ top: 0, behavior: "smooth" });
                    }}
                    style={{
                      border: "1px solid rgba(255, 255, 255, 0.18)",
                      background: "rgba(255, 255, 255, 0.09)",
                      color: "#f8fafc",
                      borderRadius: 999,
                      padding: "6px 12px",
                      fontSize: "0.74rem",
                      fontWeight: 600,
                    }}
                  >
                    {item.label}
                  </button>
                ))}
              </div>
            </div>

            <div style={{ display: "flex", flexDirection: "column", gap: 7 }}>
              <span
                style={{
                  fontSize: "0.7rem",
                  fontWeight: 800,
                  letterSpacing: "0.07em",
                  color: "#99f6e4",
                  textTransform: "uppercase",
                }}
              >
                Privacy &amp; Auto-Delete
              </span>
              <p
                style={{
                  fontSize: "0.78rem",
                  lineHeight: 1.55,
                  color: "rgba(226, 232, 240, 0.84)",
                }}
              >
                Completed print jobs timer ke baad local aur cloud queue se automatically delete ho jati hain.
              </p>
              <span
                style={{
                  fontSize: "0.73rem",
                  color: "#5eead4",
                  fontWeight: 700,
                }}
              >
                ● UPI: {user.upiId || activeUpiId}
              </span>
            </div>
          </div>

          <div
            style={{
              paddingTop: 14,
              borderTop: "1px solid rgba(255, 255, 255, 0.14)",
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
              fontSize: "0.72rem",
              lineHeight: 1.45,
              color: "rgba(203, 213, 225, 0.9)",
            }}
          >
            <span>
              <strong>Disclaimer:</strong> Ye ek private utility aur print portal hai; kisi sarkari sanstha ya bank/UPI brand se juda nahi hai. Upload ki gayi files ki zimmedari user ki hai.
            </span>
            <span
              style={{
                fontWeight: 700,
                color: "#ffffff",
                whiteSpace: "nowrap",
              }}
            >
              © {CURRENT_YEAR} {settings.shopName}
            </span>
          </div>
        </div>
      </footer>

      {activeTool && (
        <Suspense fallback={null}>
          <ToolWorkbenchModal
            activeTool={activeTool}
            onClose={() => {
              if (window.history.state?.afdToolId) {
                window.history.back();
              } else {
                setActiveTool(null);
              }
            }}
            onSubmit={handleGenerate}
            panMode={panMode}
            setPanMode={setPanMode}
            files={files}
            setFiles={setFiles}
            setOutput={setOutput}
            cropRatio={cropRatio}
            setCropRatio={setCropRatio}
            setCustomCrop={setCustomCrop}
            width={width}
            setWidth={setWidth}
            height={height}
            setHeight={setHeight}
            quality={quality}
            setQuality={setQuality}
            passportOpts={passportOpts}
            setPassportOpts={setPassportOpts}
            compressOpts={compressOpts}
            setCompressOpts={setCompressOpts}
            payUsing={payUsing}
            setPayUsing={setPayUsing}
            setModalErr={setModalErr}
            user={user}
            getPrice={getPrice}
            rzpGateway={rzpGateway}
            onOpenWallet={() => {
              setActiveTool(null);
              goToTab("wallet");
            }}
            modalErr={modalErr}
            busy={busy}
            output={output}
          />
        </Suspense>
      )}
    </div>
  );
}