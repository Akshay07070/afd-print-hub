import ExamUpdatesBoard from "./ExamUpdatesBoard";
import { useEffect, useState } from "react";
import { downloadCsv } from "../utils/csvExport";
import { hashSecret, verifySecret } from "../utils/security";
import { pushCloudShopSettings } from "../utils/cloudBridge";
import { compressQrImageFile, isValidUpiId } from "../utils/upiHelpers";

const ADMIN_TABS = [
  { id: "overview", label: "📊 Overview" },
  { id: "upi", label: "💳 UPI Requests" },
  { id: "plans", label: "✨ Premium Plans" },
  { id: "rates", label: "💰 Service Rates" },
  { id: "queue", label: "🖨️ Print Queue" },
  { id: "users", label: "👥 Users & Shops" },
  { id: "exam", label: "📋 Exam & Bharti" },
  { id: "settings", label: "⚙️ Shop & License" },
];

const ADMIN_PIN_STORAGE_KEY = "afd_v5_admin_pin";
const ADMIN_AUTH_SESSION_KEY = "afd_v5_admin_unlocked";
const DELETED_USERS_KEY = "afd_v5_deleted_users";
const DEFAULT_ADMIN_PIN = String(import.meta.env.VITE_ADMIN_PIN || "1234").trim();
const FALLBACK_DB_URL =
  "https://afdprinthub-default-rtdb.asia-southeast1.firebasedatabase.app";
const envDbUrl = String(import.meta.env.VITE_FIREBASE_DB_URL || "")
  .trim()
  .replace(/^["']|["']$/g, "")
  .replace(/\/+$/, "");
const DB_URL =
  envDbUrl && envDbUrl.includes("afdprinthub") ? envDbUrl : FALLBACK_DB_URL;

function normalizePhone(phone) {
  return String(phone || "").replace(/\D/g, "").slice(-10);
}

function readDeletedPhones() {
  try {
    const raw = JSON.parse(localStorage.getItem(DELETED_USERS_KEY) || "[]");
    return new Set(
      Array.isArray(raw) ? raw.map(normalizePhone).filter(Boolean) : []
    );
  } catch {
    return new Set();
  }
}

function saveDeletedPhones(phoneSet) {
  try {
    localStorage.setItem(DELETED_USERS_KEY, JSON.stringify(Array.from(phoneSet)));
  } catch {
    // ignore storage error
  }
}

function mergeUserLists(lists, deletedSet = new Set()) {
  const byPhone = new Map();
  lists.flat().forEach((raw) => {
    if (!raw || typeof raw !== "object") return;
    const cleanPhone = normalizePhone(raw.phone);
    if (!cleanPhone || deletedSet.has(cleanPhone)) return;
    const prev = byPhone.get(cleanPhone) || {};
    const maxT = Number(raw.trialsMax ?? prev.trialsMax ?? 2) || 2;
    const usedT =
      raw.trialsUsed !== undefined
        ? Number(raw.trialsUsed) || 0
        : raw.trialsLeft !== undefined
        ? Math.max(0, maxT - (Number(raw.trialsLeft) || 0))
        : Number(prev.trialsUsed) || 0;

    byPhone.set(cleanPhone, {
      ...prev,
      ...raw,
      id: raw.id || prev.id || `u-${cleanPhone}`,
      name: raw.name || prev.name || `Member ${cleanPhone.slice(-4)}`,
      phone: cleanPhone,
      shopName: raw.shopName || prev.shopName || "",
      wallet:
        raw.wallet !== undefined
          ? Number(raw.wallet) || 0
          : Number(prev.wallet) || 0,
      trialsMax: maxT,
      trialsUsed: usedT,
      activePlan:
        raw.activePlan !== undefined ? raw.activePlan : prev.activePlan ?? null,
    });
  });
  return Array.from(byPhone.values());
}

function readLocalRegisteredUsers(currentUser, deletedSet) {
  let storedUsers = [];
  let storedCurrent = null;
  try {
    const rawList = JSON.parse(localStorage.getItem("afd_v5_users") || "[]");
    if (Array.isArray(rawList)) storedUsers = rawList;
  } catch {
    storedUsers = [];
  }
  try {
    const rawUser = JSON.parse(localStorage.getItem("afd_v5_user") || "null");
    if (rawUser && typeof rawUser === "object") storedCurrent = rawUser;
  } catch {
    storedCurrent = null;
  }
  return mergeUserLists(
    [
      storedUsers,
      storedCurrent ? [storedCurrent] : [],
      currentUser ? [currentUser] : [],
    ],
    deletedSet
  );
}

function getCloudAuthToken() {
  try {
    const auto = JSON.parse(sessionStorage.getItem("afd_v5_auto_cloud") || "null");
    if (auto?.idToken) return auto.idToken;
    const fb = JSON.parse(sessionStorage.getItem("afd_v5_fb_auth") || "null");
    if (fb?.idToken) return fb.idToken;
  } catch {
    return "";
  }
  return "";
}

export default function AdminPanel({
  settings,
  setSettings,
  draftSettings,
  setDraftSettings,
  tools = [],
  setTools,
  plans = [],
  setPlans,
  orders = [],
  setOrders,
  managedUsers = [],
  setManagedUsers,
  user,
  setUser,
  topupRequests = [],
  onApproveTopup,
  onRejectTopup,
  planRequests = [],
  onApprovePlan,
  onRejectPlan,
}) {
  const [adminPin, setAdminPin] = useState(
    () => localStorage.getItem(ADMIN_PIN_STORAGE_KEY) || DEFAULT_ADMIN_PIN
  );
  const [isUnlocked, setIsUnlocked] = useState(
    () => sessionStorage.getItem(ADMIN_AUTH_SESSION_KEY) === "1"
  );
  const [pinInput, setPinInput] = useState("");
  const [showPin, setShowPin] = useState(false);
  const [pinError, setPinError] = useState("");
  const [newPinDraft, setNewPinDraft] = useState("");

  const [section, setSection] = useState("overview");
  const [drawerOpen, setDrawerOpen] = useState(false);
  const [userQuery, setUserQuery] = useState("");
  const [toast, setToast] = useState("");
  const [deletedTick, setDeletedTick] = useState(0);

  const [localPlans, setLocalPlans] = useState(() => {
    if (Array.isArray(plans) && plans.length) return plans;
    try {
      const saved = JSON.parse(localStorage.getItem("afd_v5_plans") || "[]");
      return Array.isArray(saved) ? saved : [];
    } catch {
      return [];
    }
  });

  useEffect(() => {
    if (Array.isArray(plans)) {
      setLocalPlans(plans);
    }
  }, [plans]);

  const updatePlansEverywhere = (updater) => {
    setLocalPlans((prev) => {
      const next = typeof updater === "function" ? updater(prev) : updater;
      if (typeof setPlans === "function") {
        setPlans(next);
      }
      try {
        localStorage.setItem("afd_v5_plans", JSON.stringify(next));
      } catch {
        // ignore storage quota error
      }
      return next;
    });
  };

  const handlePlanFieldChange = (planId, field, value) => {
    updatePlansEverywhere((prev) =>
      prev.map((p) => (p.id === planId ? { ...p, [field]: value } : p))
    );
  };

  const handleAddPlan = () => {
    const newPlan = {
      id: `plan-${Date.now()}`,
      name: "New Shop Plan",
      price: 199,
      discountPercent: 20,
      validity: "30 Days",
      duration: "30 Days",
      desc: "All utility tools discount + Live QR print desk",
    };
    updatePlansEverywhere((prev) => [...prev, newPlan]);
    setToast("Naya plan add ho gaya — naam, price aur discount edit karein.");
  };

  const handleDeletePlan = (targetPlan) => {
    if (!window.confirm(`"${targetPlan.name}" plan delete karein?`)) return;
    updatePlansEverywhere((prev) => prev.filter((p) => p.id !== targetPlan.id));
    setToast(`"${targetPlan.name}" delete ho gaya.`);
  };

  const deletedSet = readDeletedPhones();

  const persistUsers = (nextList) => {
    setManagedUsers(nextList);
    try {
      localStorage.setItem("afd_v5_users", JSON.stringify(nextList));
    } catch {
      // ignore storage error
    }
  };

  const syncRegisteredMembers = async (showFeedback = false) => {
    const latestDeleted = readDeletedPhones();
    const localMerged = mergeUserLists(
      [managedUsers, readLocalRegisteredUsers(user, latestDeleted)],
      latestDeleted
    );

    let cloudUsers = [];
    if (DB_URL && /^https:\/\//i.test(DB_URL)) {
      try {
        const token = getCloudAuthToken();
        const url = token
          ? `${DB_URL}/users.json?auth=${encodeURIComponent(token)}`
          : `${DB_URL}/users.json`;
        const res = await fetch(url);
        if (res.ok) {
          const data = await res.json();
          if (data && typeof data === "object") {
            cloudUsers = Object.entries(data).map(([key, val]) => ({
              ...val,
              phone: val?.phone || key,
            }));
          }
        }
      } catch {
        // local sync fallback active rahega
      }
    }

    const finalUsers = mergeUserLists([localMerged, cloudUsers], latestDeleted);
    persistUsers(finalUsers);
    if (showFeedback) {
      setToast(`Sync complete: ${finalUsers.length} registered member(s).`);
    }
  };

  useEffect(() => {
    if (!isUnlocked) return undefined;
    syncRegisteredMembers(false);

    const onStorage = (e) => {
      if (e.key === "afd_v5_users" || e.key === "afd_v5_user") {
        syncRegisteredMembers(false);
      }
    };
    window.addEventListener("storage", onStorage);
    const timer = setInterval(() => {
      if (typeof document !== "undefined" && document.hidden) return;
      syncRegisteredMembers(false);
    }, 30000);

    return () => {
      window.removeEventListener("storage", onStorage);
      clearInterval(timer);
    };
  }, [isUnlocked]);

  const handleUnlock = async (e) => {
    e.preventDefault();
    const entered = pinInput.trim();
    if (!entered) {
      setPinError("Kripya Admin PIN ya Password daalein.");
      return;
    }
    const ok = await verifySecret(entered, adminPin, "afd-admin");
    if (!ok) {
      setPinError("Galat Admin PIN / Password hai. Dobara try karein.");
      return;
    }
    sessionStorage.setItem(ADMIN_AUTH_SESSION_KEY, "1");
    setIsUnlocked(true);
    setPinInput("");
    setPinError("");
  };

  const handleLockAdmin = () => {
    sessionStorage.removeItem(ADMIN_AUTH_SESSION_KEY);
    setIsUnlocked(false);
    setPinInput("");
    setPinError("");
  };

  if (!isUnlocked) {
    return (
      <div className="auth-screen">
        <form className="auth-card" onSubmit={handleUnlock}>
          <div className="auth-badge">🔒 ADMIN PROTECTED</div>
          <h2>{settings?.shopName || "AFD Cyber Cafe & Print Hub"}</h2>
          <p className="muted">
            Admin Console kholne ke liye apna PIN ya Password daalein.
          </p>

          <label className="mt-8">
            Admin PIN / Password
            <div className="password-field">
              <input
                type={showPin ? "text" : "password"}
                placeholder="PIN / Password daalein"
                value={pinInput}
                onChange={(e) => {
                  setPinInput(e.target.value);
                  setPinError("");
                }}
                autoFocus
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowPin((v) => !v)}
              >
                {showPin ? "Hide" : "Show"}
              </button>
            </div>
          </label>

          {pinError && <p className="error-text">{pinError}</p>}

          <button type="submit" className="auth-submit-btn mt-8">
            Unlock Admin Panel
          </button>

          <a
            href="/"
            className="pay-copy-btn mt-8"
            style={{ width: "100%", textDecoration: "none" }}
          >
            ← Back to Customer Portal
          </a>
        </form>
      </div>
    );
  }

  const allUsers = mergeUserLists(
    [managedUsers, readLocalRegisteredUsers(user, deletedSet)],
    deletedSet
  );
  const pendingTopups = topupRequests.filter(
    (r) => r.status === "Pending Verification"
  );
  const pendingPlans = planRequests.filter(
    (r) => r.status === "Pending Approval"
  );
  const pendingApprovalsCount = pendingTopups.length + pendingPlans.length;
  const activeServicesCount = tools.filter((t) => t.enabled !== false).length;
  const completedOrdersCount = orders.filter(
    (o) => o.status === "Completed"
  ).length;
  const activePremiumUsersCount = allUsers.filter((u) =>
    Boolean(u.activePlan)
  ).length;
  const totalWalletLiability = allUsers.reduce(
    (sum, u) => sum + (Number(u.wallet) || 0),
    0
  );

  const filteredUsers = allUsers.filter((u) => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.name || "").toLowerCase().includes(q) ||
      String(u.phone || "").toLowerCase().includes(q) ||
      String(u.shopName || "").toLowerCase().includes(q)
    );
  });

  const selectSection = (id) => {
    setSection(id);
    setDrawerOpen(false);
  };

  const defaultGrantedPlan = localPlans[0]
    ? {
        name: localPlans[0].name,
        discountPercent: Number(localPlans[0].discountPercent) || 20,
      }
    : { name: "Premium Plan", discountPercent: 20 };

  const handleTogglePremium = (target) => {
    const nextPlan = target.activePlan ? null : defaultGrantedPlan;
    const updated = allUsers.map((u) =>
      u.phone === target.phone ? { ...u, activePlan: nextPlan } : u
    );
    persistUsers(updated);
    if (normalizePhone(user?.phone) === target.phone) {
      setUser((p) => ({ ...p, activePlan: nextPlan }));
    }
    setToast(
      nextPlan
        ? `${target.name} (${target.phone}) ko ${nextPlan.name} (${nextPlan.discountPercent}% OFF) de diya gaya.`
        : `${target.name} (${target.phone}) ka Premium Plan hata diya gaya.`
    );
  };

  const handleAssignSpecificPlan = (target, planId) => {
    if (!planId) {
      const updated = allUsers.map((u) =>
        u.phone === target.phone ? { ...u, activePlan: null } : u
      );
      persistUsers(updated);
      if (normalizePhone(user?.phone) === target.phone) {
        setUser((p) => ({ ...p, activePlan: null }));
      }
      setToast(`${target.name} ko Free plan par set kar diya gaya.`);
      return;
    }
    const chosen = localPlans.find((p) => p.id === planId);
    if (!chosen) return;
    const nextPlan = {
      id: chosen.id,
      name: chosen.name,
      discountPercent: Math.max(0, Math.min(100, Number(chosen.discountPercent) || 0)),
    };
    const updated = allUsers.map((u) =>
      u.phone === target.phone ? { ...u, activePlan: nextPlan } : u
    );
    persistUsers(updated);
    if (normalizePhone(user?.phone) === target.phone) {
      setUser((p) => ({ ...p, activePlan: nextPlan }));
    }
    setToast(
      `${target.name} ko "${nextPlan.name}" (${nextPlan.discountPercent}% OFF) assign ho gaya.`
    );
  };

  const handleAddWallet = (target) => {
    const raw = window.prompt(
      `${target.name} (${target.phone}) ke wallet me kitne ₹ add karein?`,
      "100"
    );
    const amt = Math.round(Number(raw) || 0);
    if (amt <= 0) return;
    const updated = allUsers.map((u) =>
      u.phone === target.phone
        ? { ...u, wallet: (Number(u.wallet) || 0) + amt }
        : u
    );
    persistUsers(updated);
    if (normalizePhone(user?.phone) === target.phone) {
      setUser((p) => ({ ...p, wallet: (Number(p.wallet) || 0) + amt }));
    }
    setToast(`${target.name} ke wallet me ₹${amt} add ho gaye.`);
  };

  const handleResetTrials = (target) => {
    const maxTrials = Number(target.trialsMax) || 2;
    const updated = allUsers.map((u) =>
      u.phone === target.phone ? { ...u, trialsUsed: 0 } : u
    );
    persistUsers(updated);
    if (normalizePhone(user?.phone) === target.phone) {
      setUser((p) => ({ ...p, trialsLeft: maxTrials }));
    }
    setToast(`${target.name} ke free trials reset (${maxTrials}) ho gaye.`);
  };

  const handleDeleteUser = async (target) => {
    if (
      !window.confirm(
        `${target.name} (${target.phone}) ko permanently delete karein?`
      )
    ) {
      return;
    }
    const clean = normalizePhone(target.phone);
    const nextDeleted = readDeletedPhones();
    nextDeleted.add(clean);
    saveDeletedPhones(nextDeleted);

    const remaining = allUsers.filter((u) => u.phone !== clean);
    persistUsers(remaining);

    if (normalizePhone(user?.phone) === clean) {
      try {
        localStorage.removeItem("afd_v5_user");
        localStorage.setItem("afd_v5_customer_auth", JSON.stringify(false));
      } catch {
        // ignore
      }
      setUser((p) => ({ ...p, phone: "", activePlan: null }));
    }

    if (DB_URL && /^https:\/\//i.test(DB_URL)) {
      try {
        const token = getCloudAuthToken();
        const url = token
          ? `${DB_URL}/users/${encodeURIComponent(clean)}.json?auth=${encodeURIComponent(token)}`
          : `${DB_URL}/users/${encodeURIComponent(clean)}.json`;
        await fetch(url, { method: "DELETE" });
      } catch {
        // ignore cloud delete error
      }
    }

    setDeletedTick((t) => t + 1);
    setToast(`${target.name} (${clean}) permanently delete ho gaya.`);
  };

  const handleUploadQrPhoto = async (e) => {
    const file = e.target.files?.[0];
    e.target.value = "";
    if (!file) return;
    try {
      const compressed = await compressQrImageFile(file, 760);
      setDraftSettings((p) => ({ ...p, upiQrImage: compressed }));
      setToast("PhonePe / Business QR photo ready hai — ab 💾 Save Settings dabayein.");
    } catch (err) {
      setToast(err?.message || "QR photo upload nahi ho payi.");
    }
  };

  const handleSaveSettings = async (e) => {
    e.preventDefault();
    const cleanedDraft = {
      ...draftSettings,
      shopName: String(draftSettings?.shopName || "").trim() || "AFD Print Hub",
      upiId: String(draftSettings?.upiId || "").trim(),
      whatsappPhone: String(draftSettings?.whatsappPhone || "")
        .replace(/\D/g, "")
        .slice(-10),
    };
    setDraftSettings(cleanedDraft);
    setSettings(cleanedDraft);

    const cloudSynced = await pushCloudShopSettings(cleanedDraft).catch(() => false);

    const nextPin = newPinDraft.trim();
    if (nextPin) {
      if (nextPin.length < 4) {
        setToast("Naya Admin PIN kam se kam 4 characters ka rakhein.");
        return;
      }
      const hashed = await hashSecret(nextPin, "afd-admin");
      localStorage.setItem(ADMIN_PIN_STORAGE_KEY, hashed);
      setAdminPin(hashed);
      setNewPinDraft("");
      setToast(
        cloudSynced
          ? "Shop settings, UPI QR (Cloud Synced) aur naya Admin PIN save ho gaye."
          : "Shop settings aur naya Admin PIN save ho gaye."
      );
      return;
    }
    setToast(
      cloudSynced
        ? "✅ UPI ID / Business QR & Shop settings sabhi devices par sync ho gayi!"
        : "✅ Shop & Payment settings local save ho gayi."
    );
  };

  const activeTitle =
    ADMIN_TABS.find((t) => t.id === section)?.label || "Admin Console";

  return (
    <div className="adm-shell" data-deleted-tick={deletedTick}>
      <style>{`
        .adm-shell {
          min-height: 100dvh;
          width: 100%;
          display: flex;
          flex-direction: column;
          background: #f1f5f9;
          color: #0f172a;
        }
        .adm-sidebar {
          background: linear-gradient(155deg, #03252e 0%, #06414d 58%, #0b5c5b 100%);
          color: #ffffff;
          padding: 12px 14px;
          display: flex;
          flex-direction: column;
          gap: 10px;
          position: sticky;
          top: 0;
          z-index: 45;
          box-shadow: 0 6px 20px rgba(3, 37, 46, 0.22);
        }
        .adm-side-top {
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 10px;
        }
        .adm-menu-toggle {
          border: 1px solid rgba(255, 255, 255, 0.28);
          background: rgba(255, 255, 255, 0.14);
          color: #ffffff;
          border-radius: 10px;
          padding: 7px 11px;
          font-size: 0.78rem;
          font-weight: 800;
          white-space: nowrap;
        }
        .adm-nav-list {
          display: none;
          flex-direction: column;
          gap: 5px;
        }
        .adm-nav-list.open {
          display: flex;
        }
        .adm-nav-btn {
          width: 100%;
          text-align: left;
          padding: 10px 12px;
          border-radius: 10px;
          border: 1px solid transparent;
          background: transparent;
          color: rgba(226, 232, 240, 0.86);
          font-size: 0.84rem;
          font-weight: 600;
          display: flex;
          align-items: center;
          justify-content: space-between;
          gap: 8px;
        }
        .adm-nav-btn.active {
          background: rgba(255, 255, 255, 0.16);
          border-color: rgba(94, 234, 212, 0.4);
          color: #ffffff;
          font-weight: 700;
        }
        .adm-license-foot {
          display: none;
          background: rgba(0, 0, 0, 0.24);
          border: 1px solid rgba(255, 255, 255, 0.12);
          border-radius: 12px;
          padding: 11px 12px;
          font-size: 0.74rem;
        }
        .adm-license-foot.open {
          display: block;
        }
        .adm-main {
          flex: 1 1 auto;
          width: 100%;
          min-width: 0;
          padding: 14px 12px 32px;
          display: flex;
          flex-direction: column;
          gap: 14px;
        }
        .adm-kpi-grid {
          display: grid;
          grid-template-columns: repeat(2, minmax(0, 1fr));
          gap: 10px;
        }
        .adm-overview-split {
          display: grid;
          grid-template-columns: 1fr;
          gap: 14px;
        }
        .adm-plans-grid {
          display: grid;
          grid-template-columns: repeat(auto-fit, minmax(250px, 1fr));
          gap: 14px;
        }
        @media (min-width: 769px) {
          .adm-shell {
            flex-direction: row;
            align-items: stretch;
          }
          .adm-sidebar {
            width: 256px;
            flex: 0 0 256px;
            height: 100dvh;
            padding: 20px 14px;
            justify-content: space-between;
          }
          .adm-menu-toggle {
            display: none;
          }
          .adm-nav-list {
            display: flex;
          }
          .adm-license-foot {
            display: block;
          }
          .adm-main {
            padding: 22px 26px 36px;
            gap: 16px;
          }
          .adm-kpi-grid {
            grid-template-columns: repeat(4, minmax(0, 1fr));
            gap: 12px;
          }
          .adm-overview-split {
            grid-template-columns: repeat(2, minmax(0, 1fr));
          }
        }
      `}</style>

      <aside className="adm-sidebar">
        <div style={{ display: "flex", flexDirection: "column", gap: 14 }}>
          <div className="adm-side-top">
            <div style={{ minWidth: 0 }}>
              <span
                style={{
                  fontSize: "0.64rem",
                  fontWeight: 800,
                  letterSpacing: "0.1em",
                  color: "#5eead4",
                  display: "block",
                }}
              >
                ADMIN CONSOLE
              </span>
              <h1
                style={{
                  fontSize: "1.02rem",
                  fontWeight: 800,
                  lineHeight: 1.25,
                  marginTop: 2,
                  color: "#ffffff",
                  overflow: "hidden",
                  textOverflow: "ellipsis",
                  whiteSpace: "nowrap",
                }}
              >
                {settings?.shopName || "AFD Cyber Cafe & Print Hub"}
              </h1>
              <p
                style={{
                  fontSize: "0.7rem",
                  color: "rgba(226, 232, 240, 0.78)",
                  marginTop: 2,
                }}
              >
                Monthly License (₹499/mo)
              </p>
            </div>

            <button
              type="button"
              className="adm-menu-toggle"
              onClick={() => setDrawerOpen((v) => !v)}
            >
              {drawerOpen ? "✕ Close" : "☰ Menu"}
            </button>
          </div>

          <nav
            aria-label="Admin sections"
            className={drawerOpen ? "adm-nav-list open" : "adm-nav-list"}
          >
            {ADMIN_TABS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  className={active ? "adm-nav-btn active" : "adm-nav-btn"}
                  onClick={() => selectSection(item.id)}
                >
                  <span>{item.label}</span>
                  {item.id === "upi" && pendingApprovalsCount > 0 && (
                    <span
                      style={{
                        background: "#f59e0b",
                        color: "#0f172a",
                        borderRadius: 999,
                        padding: "1px 7px",
                        fontSize: "0.68rem",
                        fontWeight: 800,
                      }}
                    >
                      {pendingApprovalsCount}
                    </span>
                  )}
                  {item.id === "users" && (
                    <span
                      style={{
                        background: "rgba(255,255,255,0.16)",
                        color: "#e2e8f0",
                        borderRadius: 999,
                        padding: "1px 7px",
                        fontSize: "0.68rem",
                        fontWeight: 700,
                      }}
                    >
                      {allUsers.length}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div
          className={drawerOpen ? "adm-license-foot open" : "adm-license-foot"}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              fontWeight: 700,
            }}
          >
            <span style={{ color: "#34d399" }}>● Active</span>
            <span style={{ color: "#cbd5e1" }}>18d left</span>
          </div>
          <div
            style={{
              color: "#cbd5e1",
              marginTop: 5,
              overflow: "hidden",
              textOverflow: "ellipsis",
              whiteSpace: "nowrap",
            }}
          >
            UPI: {settings?.upiId || "yourshop@upi"}
          </div>
        </div>
      </aside>

      <main className="adm-main">
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
            paddingBottom: 12,
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 5 }}>
            <h2
              style={{
                fontSize: "1.18rem",
                fontWeight: 800,
                letterSpacing: "-0.02em",
                color: "#0f172a",
              }}
            >
              {activeTitle}
            </h2>
            <span
              style={{
                width: "fit-content",
                padding: "4px 10px",
                borderRadius: 999,
                background: "#ecfdf5",
                border: "1px solid #a7f3d0",
                color: "#047857",
                fontSize: "0.71rem",
                fontWeight: 700,
                userSelect: "none",
              }}
            >
              License valid till 14 Jan 2027 (18 days left)
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 7 }}>
            <a
              href="/"
              className="pay-copy-btn"
              style={{ textDecoration: "none" }}
            >
              ↗ Open Portal
            </a>
            <button
              type="button"
              className="pay-copy-btn"
              onClick={() => syncRegisteredMembers(true)}
            >
              ↻ Refresh
            </button>
            <button
              type="button"
              className="btn-red"
              onClick={handleLockAdmin}
            >
              🔒 Lock / Logout
            </button>
          </div>
        </header>

        {toast && (
          <div className="toast-bar">
            <span>{toast}</span>
            <button type="button" onClick={() => setToast("")}>
              ×
            </button>
          </div>
        )}

        <section className="adm-kpi-grid">
          {[
            {
              title: "PENDING UPI",
              value: pendingApprovalsCount,
              sub:
                pendingApprovalsCount === 0
                  ? "All caught up"
                  : `${pendingTopups.length} wallet • ${pendingPlans.length} plan`,
              color: "#f59e0b",
            },
            {
              title: "ACTIVE SERVICES",
              value: `${activeServicesCount} / ${tools.length}`,
              sub: "On customer portal",
              color: "#0f766e",
            },
            {
              title: "PRINT ORDERS",
              value: orders.length,
              sub: `${completedOrdersCount} completed`,
              color: "#4f46e5",
            },
            {
              title: "SHOPS & USERS",
              value: allUsers.length,
              sub: `${activePremiumUsersCount} premium • ₹${totalWalletLiability} wallet`,
              color: "#10b981",
            },
          ].map((card) => (
            <div
              key={card.title}
              className="panel"
              style={{
                borderTop: `3px solid ${card.color}`,
                padding: "13px 14px",
                display: "flex",
                flexDirection: "column",
                gap: 3,
              }}
            >
              <span
                style={{
                  fontSize: "0.66rem",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                  color: "#64748b",
                }}
              >
                {card.title}
              </span>
              <strong
                style={{
                  fontSize: "1.4rem",
                  fontWeight: 800,
                  color: "#0f172a",
                  fontVariantNumeric: "tabular-nums",
                  lineHeight: 1.2,
                }}
              >
                {card.value}
              </strong>
              <span className="muted" style={{ fontSize: "0.72rem" }}>
                {card.sub}
              </span>
            </div>
          ))}
        </section>

        {section === "plans" && (
          <section className="panel stack">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <div>
                <h3 className="adm-card-title" style={{ margin: 0 }}>
                  ✨ Manage Premium Plans ({localPlans.length})
                </h3>
                <p className="muted" style={{ fontSize: "0.76rem", marginTop: 2 }}>
                  Yahan kiye gaye naam, price (₹), aur discount (%) changes seedha customer Premium tab par update hote hain.
                </p>
              </div>
              <button
                type="button"
                className="btn-dark"
                onClick={handleAddPlan}
              >
                + Add New Plan
              </button>
            </div>

            {localPlans.length === 0 ? (
              <p className="muted">
                Abhi koi plan nahi hai. Upar "+ Add New Plan" button dabayein.
              </p>
            ) : (
              <div className="adm-plans-grid">
                {localPlans.map((p) => (
                  <div
                    key={p.id}
                    className="panel stack"
                    style={{
                      borderTop: "3px solid #4f46e5",
                      padding: 15,
                      background: "#f8fafc",
                    }}
                  >
                    <label>
                      Plan Name
                      <input
                        type="text"
                        value={p.name || ""}
                        onChange={(e) =>
                          handlePlanFieldChange(p.id, "name", e.target.value)
                        }
                      />
                    </label>
                    <div className="two-col">
                      <label>
                        Price (₹)
                        <input
                          type="number"
                          min="0"
                          value={p.price ?? 0}
                          onChange={(e) =>
                            handlePlanFieldChange(
                              p.id,
                              "price",
                              Math.max(0, Number(e.target.value) || 0)
                            )
                          }
                        />
                      </label>
                      <label>
                        Discount (%)
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={p.discountPercent ?? 0}
                          onChange={(e) =>
                            handlePlanFieldChange(
                              p.id,
                              "discountPercent",
                              Math.max(
                                0,
                                Math.min(100, Number(e.target.value) || 0)
                              )
                            )
                          }
                        />
                      </label>
                    </div>
                    <label>
                      Validity / Duration
                      <input
                        type="text"
                        placeholder="e.g. 30 Days"
                        value={p.validity ?? p.duration ?? ""}
                        onChange={(e) => {
                          handlePlanFieldChange(p.id, "validity", e.target.value);
                          handlePlanFieldChange(p.id, "duration", e.target.value);
                        }}
                      />
                    </label>
                    <label>
                      Description / Benefits
                      <input
                        type="text"
                        value={p.desc ?? p.tagline ?? ""}
                        onChange={(e) => {
                          handlePlanFieldChange(p.id, "desc", e.target.value);
                          handlePlanFieldChange(p.id, "tagline", e.target.value);
                        }}
                      />
                    </label>
                    <div
                      style={{
                        display: "flex",
                        justifyContent: "space-between",
                        gap: 8,
                        marginTop: 4,
                      }}
                    >
                      <button
                        type="button"
                        className="adm-act-teal"
                        onClick={() =>
                          setToast(`"${p.name}" plan save ho gaya (₹${p.price}).`)
                        }
                      >
                        💾 Save Plan
                      </button>
                      <button
                        type="button"
                        className="adm-act-red"
                        onClick={() => handleDeletePlan(p)}
                      >
                        Delete
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </section>
        )}

        {section === "overview" && (
          <div className="adm-overview-split">
            <section className="panel adm-table-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <h3 className="adm-card-title" style={{ margin: 0 }}>
                  💳 Pending Approvals ({pendingApprovalsCount})
                </h3>
                <button
                  type="button"
                  className="adm-act-teal"
                  onClick={() => selectSection("upi")}
                >
                  View All
                </button>
              </div>
              {pendingApprovalsCount === 0 ? (
                <p className="muted">
                  Abhi koi pending UPI ya plan approval nahi hai.
                </p>
              ) : (
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>USER</th>
                        <th>AMOUNT / UTR</th>
                        <th>ACTION</th>
                      </tr>
                    </thead>
                    <tbody>
                      {pendingTopups.slice(0, 4).map((r) => (
                        <tr key={r.id}>
                          <td>
                            {r.userName} ({r.phone})
                          </td>
                          <td>
                            ₹{r.amount} • {r.utr}
                          </td>
                          <td>
                            <div className="adm-user-actions">
                              <button
                                type="button"
                                className="adm-act-teal"
                                onClick={() => onApproveTopup?.(r.id)}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="adm-act-red"
                                onClick={() => onRejectTopup?.(r.id)}
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                      {pendingPlans.slice(0, 4).map((r) => (
                        <tr key={r.id}>
                          <td>
                            {r.userName} ({r.planName})
                          </td>
                          <td>
                            ₹{r.price} • {r.utr}
                          </td>
                          <td>
                            <div className="adm-user-actions">
                              <button
                                type="button"
                                className="adm-act-teal"
                                onClick={() => onApprovePlan?.(r.id)}
                              >
                                Approve
                              </button>
                              <button
                                type="button"
                                className="adm-act-red"
                                onClick={() => onRejectPlan?.(r.id)}
                              >
                                Reject
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>

            <section className="panel adm-table-card">
              <div
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  marginBottom: 10,
                }}
              >
                <h3 className="adm-card-title" style={{ margin: 0 }}>
                  🖨️ Recent Print Orders ({orders.length})
                </h3>
                <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
                  {orders.length > 0 && (
                    <button
                      type="button"
                      className="pay-copy-btn"
                      onClick={() => {
                        downloadCsv(
                          `afd-all-orders-${new Date().toISOString().slice(0, 10)}.csv`,
                          ["Token", "File", "Shop", "Pages", "Copies", "Payment", "Status", "Time"],
                          orders.map((o) => [
                            o.tokenNo || "",
                            o.fileName || "",
                            o.shopName || "",
                            o.pages || 1,
                            o.copies || 1,
                            o.paymentLabel || "",
                            o.status || "Pending",
                            o.time || "",
                          ])
                        );
                        setToast("Orders CSV export ho gayi.");
                      }}
                    >
                      📊 Export CSV
                    </button>
                  )}
                  <button
                    type="button"
                    className="adm-act-teal"
                    onClick={() => selectSection("queue")}
                  >
                    Open Queue
                  </button>
                </div>
              </div>
              {orders.length === 0 ? (
                <p className="muted">Abhi koi print order queue me nahi hai.</p>
              ) : (
                <div className="adm-table-wrap">
                  <table className="adm-table">
                    <thead>
                      <tr>
                        <th>FILE</th>
                        <th>PAYMENT</th>
                        <th>STATUS</th>
                      </tr>
                    </thead>
                    <tbody>
                      {orders.slice(0, 5).map((o) => (
                        <tr key={o.id}>
                          <td>
                            <strong>{o.fileName}</strong>
                          </td>
                          <td>{o.paymentLabel}</td>
                          <td>{o.status}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </section>
          </div>
        )}

        {(section === "users" || section === "overview") && (
          <section className="panel adm-table-card">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 12,
              }}
            >
              <h3 className="adm-card-title" style={{ margin: 0 }}>
                👥 Users &amp; Shops ({filteredUsers.length})
              </h3>
              <div style={{ display: "flex", gap: 8, flexWrap: "wrap", alignItems: "center", flex: "1 1 260px", justifyContent: "flex-end" }}>
                <input
                  type="search"
                  placeholder="Search name, phone, dukan..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  style={{ flex: "1 1 200px", maxWidth: 280, minHeight: 38 }}
                />
                {filteredUsers.length > 0 && (
                  <button
                    type="button"
                    className="pay-copy-btn"
                    onClick={() => {
                      downloadCsv(
                        `afd-users-${new Date().toISOString().slice(0, 10)}.csv`,
                        ["Name", "Phone", "Shop Name", "Wallet (INR)", "Trials Used", "Plan"],
                        filteredUsers.map((u) => [
                          u.name || "",
                          u.phone || "",
                          u.shopName || "",
                          Number(u.wallet) || 0,
                          Number(u.trialsUsed) || 0,
                          u.activePlan?.name || "Free",
                        ])
                      );
                      setToast("Users CSV export ho gayi.");
                    }}
                  >
                    📊 Export CSV
                  </button>
                )}
              </div>
            </div>

            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>NAME / DUKAN</th>
                    <th>PHONE</th>
                    <th>WALLET</th>
                    <th>FREE TRIALS</th>
                    <th>PLAN</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="muted">
                        Koi matching user ya dukan nahi mili. Register aur Admin dono ek hi domain par kholein.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const maxT = Number(u.trialsMax) || 2;
                      const usedT = Number(u.trialsUsed) || 0;
                      const leftT = Math.max(0, maxT - usedT);
                      return (
                        <tr key={u.phone}>
                          <td>
                            <strong style={{ display: "block" }}>
                              {u.name}
                            </strong>
                            <span
                              className="muted"
                              style={{ fontSize: "0.73rem" }}
                            >
                              {u.shopName || "Dukan set nahi"}
                            </span>
                          </td>
                          <td style={{ fontVariantNumeric: "tabular-nums" }}>
                            {u.phone}
                          </td>
                          <td
                            style={{
                              fontWeight: 700,
                              fontVariantNumeric: "tabular-nums",
                            }}
                          >
                            ₹{Number(u.wallet) || 0}
                          </td>
                          <td>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 10px",
                                borderRadius: 999,
                                background: "#dcfce7",
                                color: "#166534",
                                fontSize: "0.71rem",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {leftT} left ({usedT}/{maxT})
                            </span>
                          </td>
                          <td>
                            <select
                              value={
                                localPlans.find(
                                  (p) =>
                                    p.id === u.activePlan?.id ||
                                    p.name === u.activePlan?.name
                                )?.id || ""
                              }
                              onChange={(e) =>
                                handleAssignSpecificPlan(u, e.target.value)
                              }
                              style={{ minWidth: 135, minHeight: 34 }}
                            >
                              <option value="">Free</option>
                              {localPlans.map((pl) => (
                                <option key={pl.id} value={pl.id}>
                                  {pl.name} ({pl.discountPercent}% OFF)
                                </option>
                              ))}
                            </select>
                          </td>
                          <td>
                            <div className="adm-user-actions">
                              <button
                                type="button"
                                className={
                                  u.activePlan ? "adm-act-amber" : "adm-act-teal"
                                }
                                onClick={() => handleTogglePremium(u)}
                              >
                                {u.activePlan ? "Remove Premium" : "Give Premium"}
                              </button>
                              <button
                                type="button"
                                className="adm-act-teal"
                                onClick={() => handleAddWallet(u)}
                              >
                                Add ₹
                              </button>
                              <button
                                type="button"
                                className="adm-act-amber"
                                onClick={() => handleResetTrials(u)}
                              >
                                Reset {maxT} Trials
                              </button>
                              <button
                                type="button"
                                className="adm-act-red"
                                onClick={() => handleDeleteUser(u)}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {section === "upi" && (
          <section className="panel stack">
            <h3 className="adm-card-title" style={{ margin: 0 }}>
              💳 Wallet Top-up &amp; Plan Approvals
            </h3>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>TYPE</th>
                    <th>USER</th>
                    <th>DETAILS / UTR</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {topupRequests.length === 0 && planRequests.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="muted">
                        Abhi koi pending UPI approval request nahi hai.
                      </td>
                    </tr>
                  ) : (
                    <>
                      {topupRequests.map((r) => (
                        <tr key={r.id}>
                          <td>Wallet Top-up</td>
                          <td>
                            {r.userName} ({r.phone})
                          </td>
                          <td>
                            ₹{r.amount} • UTR: {r.utr}
                          </td>
                          <td>{r.status}</td>
                          <td>
                            {r.status === "Pending Verification" && (
                              <div className="adm-user-actions">
                                <button
                                  type="button"
                                  className="adm-act-teal"
                                  onClick={() => onApproveTopup?.(r.id)}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="adm-act-red"
                                  onClick={() => onRejectTopup?.(r.id)}
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                      {planRequests.map((r) => (
                        <tr key={r.id}>
                          <td>Plan ({r.planName})</td>
                          <td>
                            {r.userName} ({r.phone})
                          </td>
                          <td>
                            ₹{r.price} • UTR: {r.utr}
                          </td>
                          <td>{r.status}</td>
                          <td>
                            {r.status === "Pending Approval" && (
                              <div className="adm-user-actions">
                                <button
                                  type="button"
                                  className="adm-act-teal"
                                  onClick={() => onApprovePlan?.(r.id)}
                                >
                                  Approve
                                </button>
                                <button
                                  type="button"
                                  className="adm-act-red"
                                  onClick={() => onRejectPlan?.(r.id)}
                                >
                                  Reject
                                </button>
                              </div>
                            )}
                          </td>
                        </tr>
                      ))}
                    </>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {section === "rates" && (
          <section className="panel adm-table-card">
            <h3 className="adm-card-title">💰 Service Rates &amp; Status</h3>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>TOOL</th>
                    <th>PRICE (₹)</th>
                    <th>DISCOUNT (%)</th>
                    <th>ENABLED</th>
                  </tr>
                </thead>
                <tbody>
                  {tools.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.title}</strong>
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          value={t.price}
                          onChange={(e) =>
                            setTools((prev) =>
                              prev.map((x) =>
                                x.id === t.id
                                  ? { ...x, price: Number(e.target.value) || 0 }
                                  : x
                              )
                            )
                          }
                          style={{ width: 88, minHeight: 36 }}
                        />
                      </td>
                      <td>
                        <input
                          type="number"
                          min="0"
                          max="100"
                          value={t.discount || 0}
                          onChange={(e) =>
                            setTools((prev) =>
                              prev.map((x) =>
                                x.id === t.id
                                  ? {
                                      ...x,
                                      discount: Number(e.target.value) || 0,
                                    }
                                  : x
                              )
                            )
                          }
                          style={{ width: 88, minHeight: 36 }}
                        />
                      </td>
                      <td>
                        <input
                          type="checkbox"
                          checked={t.enabled !== false}
                          onChange={(e) =>
                            setTools((prev) =>
                              prev.map((x) =>
                                x.id === t.id
                                  ? { ...x, enabled: e.target.checked }
                                  : x
                              )
                            )
                          }
                          style={{ width: "auto", minHeight: "auto" }}
                        />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {section === "queue" && (
          <section className="panel adm-table-card">
            <h3 className="adm-card-title">
              🖨️ All Print Orders ({orders.length})
            </h3>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>FILE</th>
                    <th>SHOP</th>
                    <th>PAYMENT</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={4} className="muted">
                        Abhi koi print order nahi hai.
                      </td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <strong>{o.fileName}</strong>
                        </td>
                        <td>{o.shopName || settings?.shopName}</td>
                        <td>{o.paymentLabel}</td>
                        <td>
                          <select
                            value={o.status}
                            onChange={(e) =>
                              setOrders((prev) =>
                                prev.map((x) =>
                                  x.id === o.id
                                    ? { ...x, status: e.target.value }
                                    : x
                                )
                              )
                            }
                            style={{ width: 150, minHeight: 36 }}
                          >
                            <option value="Awaiting Approval">
                              Awaiting Approval
                            </option>
                            <option value="Pending">Pending</option>
                            <option value="Printing">Printing</option>
                            <option value="Completed">Completed</option>
                          </select>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {section === "settings" && (
          <form className="panel stack" onSubmit={handleSaveSettings}>
            <h3 className="adm-card-title" style={{ margin: 0 }}>
              ⚙️ Shop, UPI Payment &amp; License Settings
            </h3>
            <p className="muted" style={{ fontSize: "0.77rem", margin: 0 }}>
              Yahan apna asli <strong>UPI ID</strong> aur{" "}
              <strong>PhonePe / GPay / Paytm Business QR Photo</strong> save
              karein — sabhi customers ke mobile par yahi QR aur UPI ID dikhega.
            </p>
            <div className="two-col">
              <label>
                Portal / Shop Name
                <input
                  type="text"
                  value={draftSettings?.shopName || ""}
                  onChange={(e) =>
                    setDraftSettings((p) => ({
                      ...p,
                      shopName: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Default UPI ID (Asli UPI ID daalein — jaise 8007682488@ybl)
                <input
                  type="text"
                  placeholder="example: 8007682488@ybl ya yourname@okaxis"
                  value={draftSettings?.upiId || ""}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, upiId: e.target.value }))
                  }
                />
                <span
                  style={{
                    fontSize: "0.72rem",
                    fontWeight: 700,
                    color: isValidUpiId(draftSettings?.upiId)
                      ? "#15803d"
                      : "#b45309",
                  }}
                >
                  {isValidUpiId(draftSettings?.upiId)
                    ? "✅ Valid UPI ID ready hai"
                    : "⚠️ Fake placeholder 'yourshop@upi' hata kar apni asli UPI ID daalein"}
                </span>
              </label>
              <label>
                WhatsApp Number (Payment screenshot receive karne ke liye)
                <input
                  type="tel"
                  inputMode="numeric"
                  maxLength={10}
                  placeholder="10-digit WhatsApp number"
                  value={draftSettings?.whatsappPhone || ""}
                  onChange={(e) =>
                    setDraftSettings((p) => ({
                      ...p,
                      whatsappPhone: e.target.value
                        .replace(/\D/g, "")
                        .slice(0, 10),
                    }))
                  }
                />
              </label>
              <label>
                Change Admin PIN / Password (min 4 chars)
                <input
                  type="password"
                  placeholder="Khali chhodein agar badalna nahi hai"
                  value={newPinDraft}
                  onChange={(e) => setNewPinDraft(e.target.value)}
                />
              </label>
            </div>

            <div
              className="pg-gateway-box"
              style={{ gap: 10, background: "#f8fafc", borderColor: "#cbd5e1" }}
            >
              <div className="pg-gateway-head">
                <strong style={{ fontSize: "0.86rem", color: "#03252e" }}>
                  📸 PhonePe / GPay / Paytm Business QR Photo (Recommended)
                </strong>
                {draftSettings?.upiQrImage && (
                  <button
                    type="button"
                    className="adm-act-red"
                    onClick={() =>
                      setDraftSettings((p) => ({ ...p, upiQrImage: "" }))
                    }
                  >
                    Remove QR Photo
                  </button>
                )}
              </div>
              <p className="muted" style={{ fontSize: "0.75rem", margin: 0 }}>
                Apna PhonePe Business / BharatPe / Paytm Merchant QR photo yahan
                upload kar dein — ye scan hone par <strong>kabhi fail nahi hota</strong>{" "}
                aur bina kisi API key ke 100% kaam karta hai.
              </p>
              <input
                type="file"
                accept="image/png,image/jpeg,image/webp"
                onChange={handleUploadQrPhoto}
              />
              {draftSettings?.upiQrImage && (
                <div style={{ display: "flex", alignItems: "center", gap: 12 }}>
                  <img
                    src={draftSettings.upiQrImage}
                    alt="Uploaded Business QR preview"
                    style={{
                      width: 120,
                      height: 120,
                      objectFit: "contain",
                      background: "#ffffff",
                      border: "1.5px solid #99f6e4",
                      borderRadius: 10,
                      padding: 4,
                    }}
                  />
                  <span style={{ fontSize: "0.76rem", fontWeight: 700, color: "#0f766e" }}>
                    ✅ Official Business QR Preview Ready! Neeche &quot;💾 Save Settings&quot; dabayein.
                  </span>
                </div>
              )}
            </div>

            <div>
              <button type="submit" className="btn-dark">
                💾 Save Settings (Sync to All Devices)
              </button>
            </div>
          </form>
        )}
              
              {section === "exam" && (
          <div style={{ marginTop: 18 }}>
            <ExamUpdatesBoard isEditor />
          </div>
        )}
      </main>
    </div>
  );
}
