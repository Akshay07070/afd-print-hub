import { useState } from "react";
import {
  CONFIG,
  INITIAL_SETTINGS,
  INITIAL_TOOLS,
  INITIAL_USERS,
  VALID_LICENSE_KEYS,
  readStore,
} from "../data";
import { deleteOrderFile, getOrderFile } from "../utils/orderFilesDb";

const badgeStyle = (status) => {
  const s = String(status || "").toLowerCase();
  if (s.includes("approved") || s.includes("completed") || s.includes("active")) {
    return {
      background: "#dcfce7",
      color: "#166534",
      border: "1px solid #86efac",
    };
  }
  if (s.includes("reject") || s.includes("over")) {
    return {
      background: "#fee2e2",
      color: "#b91c1c",
      border: "1px solid #fecaca",
    };
  }
  if (s.includes("printing")) {
    return {
      background: "#dbeafe",
      color: "#1d4ed8",
      border: "1px solid #93c5fd",
    };
  }
  return {
    background: "#fef3c7",
    color: "#92400e",
    border: "1px solid #fcd34d",
  };
};

export default function AdminPanel({
  settings,
  setSettings,
  draftSettings,
  setDraftSettings,
  tools,
  setTools,
  orders,
  setOrders,
  managedUsers,
  setManagedUsers,
  user,
  setUser,
  topupRequests,
  onApproveTopup,
  onRejectTopup,
  planRequests,
  onApprovePlan,
  onRejectPlan,
}) {
  const [adminPin, setAdminPin] = useState("");
  const [showAdminPin, setShowAdminPin] = useState(false);
  const [adminErr, setAdminErr] = useState("");
  const [adminOk, setAdminOk] = useState(
    () => sessionStorage.getItem("afd_adm_ok") === "1"
  );
  const [activeNav, setActiveNav] = useState("overview");
  const [adminMsg, setAdminMsg] = useState("");
  const [newAdminPass, setNewAdminPass] = useState("");
  const [licenseKeyInput, setLicenseKeyInput] = useState("");

  const [onlyPendingPay, setOnlyPendingPay] = useState(false);
  const [toolQuery, setToolQuery] = useState("");
  const [bulkDiscount, setBulkDiscount] = useState("");
  const [userQuery, setUserQuery] = useState("");
  const [queueQuery, setQueueQuery] = useState("");

  const daysLeft = Math.max(
    0,
    Math.ceil((settings.licenseExpiryMs - Date.now()) / (1000 * 60 * 60 * 24))
  );
  const formattedExpiry =
    new Date(settings.licenseExpiryMs).toLocaleDateString("en-GB", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    }) + ` (${daysLeft} days left)`;

  if (!adminOk) {
    return (
      <div className="auth-screen">
        <form
          className="auth-card"
          onSubmit={(e) => {
            e.preventDefault();
            if (adminPin === (settings.adminPassword || CONFIG.adminPin)) {
              sessionStorage.setItem("afd_adm_ok", "1");
              setAdminOk(true);
              setAdminErr("");
            } else {
              setAdminErr("Galat PIN / Password hai. Default PIN: 1234");
            }
          }}
        >
          <div className="auth-badge">ADMIN CONSOLE</div>
          <h2>{settings.shopName}</h2>
          <p className="muted">Ye console sirf shop owner ke liye hai.</p>

          <label className="mt-8">
            Admin PIN / Password
            <div className="password-field">
              <input
                type={showAdminPin ? "text" : "password"}
                placeholder="Enter Admin PIN"
                value={adminPin}
                onChange={(e) => setAdminPin(e.target.value)}
              />
              <button
                type="button"
                className="eye-btn"
                onClick={() => setShowAdminPin((v) => !v)}
              >
                {showAdminPin ? "Hide" : "Show"}
              </button>
            </div>
          </label>

          {adminErr && <p className="error-text">{adminErr}</p>}

          <button type="submit" className="auth-submit-btn mt-8">
            Unlock Admin Console
          </button>
          <a href="/" className="auth-back-link">
            Customer Portal par wapas jayein
          </a>
        </form>
      </div>
    );
  }

  const pendingTopups = topupRequests.filter(
    (r) => r.status === "Pending Verification"
  );
  const pendingPlans = planRequests.filter(
    (r) => r.status === "Pending Approval"
  );
  const shownTopups = onlyPendingPay ? pendingTopups : topupRequests;
  const shownPlans = onlyPendingPay ? pendingPlans : planRequests;

  const pendingCount = pendingTopups.length + pendingPlans.length;
  const activeToolsCount = tools.filter((t) => t.enabled !== false).length;
  const completedOrdersCount = orders.filter(
    (o) => o.status === "Completed"
  ).length;
  const paidShopsCount = managedUsers.filter((u) => Boolean(u.activePlan)).length;
  const showSection = (name) => activeNav === "overview" || activeNav === name;

  const filteredTools = tools.filter((t) => {
    const q = toolQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(t.title || "").toLowerCase().includes(q) ||
      String(t.id || "").toLowerCase().includes(q)
    );
  });

  const filteredOrders = orders.filter((o) => {
    const q = queueQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.fileName || "").toLowerCase().includes(q) ||
      String(o.tokenNo || "").toLowerCase().includes(q) ||
      String(o.customerName || "").toLowerCase().includes(q) ||
      String(o.customerPhone || "").toLowerCase().includes(q)
    );
  });

  const filteredUsers = managedUsers.filter((u) => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.name || "").toLowerCase().includes(q) ||
      String(u.phone || "").toLowerCase().includes(q) ||
      String(u.shopName || "").toLowerCase().includes(q)
    );
  });

  const resolveOrderUrl = async (order) => {
    try {
      const storedBlob = await getOrderFile(order.id);
      if (storedBlob) return URL.createObjectURL(storedBlob);
    } catch {
      // Fallback neeche check hoga
    }
    if (order.fileUrl && !String(order.fileUrl).startsWith("blob:")) {
      return order.fileUrl;
    }
    return "";
  };

  const handlePrintOrder = async (order) => {
    const src = await resolveOrderUrl(order);
    if (!src) {
      setAdminMsg(
        "Ye purana order update se pehle bana tha. Ise Delete karke 1 naya order generate karein — Print turant chalega."
      );
      return;
    }

    setOrders((prev) =>
      prev.map((x) => (x.id === order.id ? { ...x, status: "Printing" } : x))
    );

    const isPdfFile =
      order.isPdf || String(order.fileName).toLowerCase().endsWith(".pdf");

    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      const iframe = document.createElement("iframe");
      iframe.style.position = "fixed";
      iframe.style.width = "0";
      iframe.style.height = "0";
      iframe.style.border = "0";
      iframe.src = src;
      iframe.onload = () => {
        setTimeout(() => {
          iframe.contentWindow?.focus();
          iframe.contentWindow?.print();
        }, 300);
      };
      document.body.appendChild(iframe);
      return;
    }

    if (isPdfFile) {
      win.document.write(
        `<!doctype html><html><head><title>${order.fileName}</title></head>` +
          `<body style="margin:0"><iframe src="${src}" style="border:0;width:100vw;height:100vh" ` +
          `onload="setTimeout(function(){window.print();},400)"></iframe></body></html>`
      );
      win.document.close();
      return;
    }

    win.document.write(
      `<!doctype html><html><head><title>${order.fileName}</title>` +
        `<style>@page{margin:0}body{margin:0;display:grid;place-items:center;min-height:100vh;background:#fff}` +
        `img{max-width:100%;max-height:100vh;object-fit:contain}</style></head>` +
        `<body><img src="${src}" onload="setTimeout(function(){window.print();},250)" /></body></html>`
    );
    win.document.close();
  };

  const handleSaveOrder = async (order) => {
    const src = await resolveOrderUrl(order);
    if (!src) {
      setAdminMsg(
        "Ye purana order update se pehle bana tha. Naya order generate karein."
      );
      return;
    }
    const a = document.createElement("a");
    a.href = src;
    a.download = order.fileName || "AFD-Order";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleApprovePlanWithOwner = (req) => {
    onApprovePlan(req.id);
    const nextPlan = {
      name: req.planName,
      discountPercent: req.discountPercent || 10,
    };
    setManagedUsers((prev) =>
      prev.map((u) =>
        String(u.phone) === String(req.phone)
          ? { ...u, activePlan: nextPlan }
          : u
      )
    );
    if (String(user.phone) === String(req.phone)) {
      setUser((p) => ({ ...p, activePlan: nextPlan }));
    }
    setAdminMsg(
      `${req.planName} approve ho gaya aur ${req.phone} ke QR page par active ho gaya.`
    );
  };

  const handleToggleUserPlan = (u) => {
    const nextPlan = u.activePlan
      ? null
      : { name: "Monthly Premium (30 Days)", discountPercent: 25 };
    setManagedUsers((prev) =>
      prev.map((x) => (x.id === u.id ? { ...x, activePlan: nextPlan } : x))
    );
    if (String(u.phone) === String(user.phone)) {
      setUser((p) => ({ ...p, activePlan: nextPlan }));
    }
    setAdminMsg(
      nextPlan
        ? `${u.name} (${u.phone}) ke liye QR Premium ON ho gaya.`
        : `${u.name} (${u.phone}) ka QR Premium OFF (revoke) ho gaya.`
    );
  };

  const handleRefresh = () => {
    const reloaded = {
      ...INITIAL_SETTINGS,
      ...readStore("afd_v5_settings", {}),
    };
    setTools(readStore("afd_v5_tools", INITIAL_TOOLS));
    setOrders(readStore("afd_v5_orders", []));
    setManagedUsers(readStore("afd_v5_users", INITIAL_USERS));
    setSettings(reloaded);
    setDraftSettings(reloaded);
    setAdminMsg("Live data refresh ho gaya.");
  };

  const navItems = [
    { id: "overview", icon: "📊", label: "Overview" },
    {
      id: "payments",
      icon: "💳",
      label: "UPI Requests",
      badge: pendingCount > 0 ? pendingCount : null,
    },
    { id: "rates", icon: "💰", label: "Service Rates" },
    {
      id: "queue",
      icon: "🖨️",
      label: "Print Queue",
      badge: orders.length > 0 ? orders.length : null,
    },
    { id: "users", icon: "👥", label: "Users & Shops" },
    { id: "settings", icon: "⚙️", label: "Shop & License" },
  ];

  const activeNavMeta =
    navItems.find((n) => n.id === activeNav) || navItems[0];

  const pillStyle = (status) => ({
    ...badgeStyle(status),
    display: "inline-block",
    padding: "3px 10px",
    borderRadius: 999,
    fontSize: "0.72rem",
    fontWeight: 700,
    whiteSpace: "nowrap",
  });

  const sectionHeadStyle = {
    display: "flex",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 10,
    flexWrap: "wrap",
    marginBottom: 12,
    paddingBottom: 10,
    borderBottom: "1px solid #e2e8f0",
  };

  return (
    <div
      style={{
        minHeight: "100dvh",
        width: "100%",
        background: "#f1f5f9",
        display: "flex",
        flexWrap: "wrap",
      }}
    >
      <aside
        style={{
          flex: "1 1 240px",
          maxWidth: 260,
          background: "#063946",
          color: "#ffffff",
          padding: "20px 14px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 18,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
          <div style={{ padding: "0 6px", textAlign: "left" }}>
            <span
              style={{
                display: "inline-block",
                fontSize: "0.64rem",
                fontWeight: 800,
                letterSpacing: "0.09em",
                color: "#99f6e4",
                marginBottom: 4,
              }}
            >
              ADMIN CONSOLE
            </span>
            <h2
              style={{
                color: "#ffffff",
                fontSize: "1.05rem",
                lineHeight: 1.25,
                fontWeight: 800,
              }}
            >
              {settings.shopName}
            </h2>
            <p style={{ fontSize: "0.74rem", color: "#cbd5e1", marginTop: 3 }}>
              {CONFIG.license.plan}
            </p>
          </div>

          <nav
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 5,
            }}
          >
            {navItems.map((item) => {
              const isActive = activeNav === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveNav(item.id)}
                  style={{
                    width: "100%",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: "none",
                    cursor: "pointer",
                    fontSize: "0.84rem",
                    fontWeight: isActive ? 700 : 600,
                    background: isActive
                      ? "rgba(255, 255, 255, 0.14)"
                      : "transparent",
                    color: isActive ? "#ffffff" : "#cbd5e1",
                    textAlign: "left",
                  }}
                >
                  <span>
                    {item.icon} &nbsp;{item.label}
                  </span>
                  {item.badge !== null && item.badge !== undefined && (
                    <span
                      style={{
                        background:
                          item.id === "payments" ? "#facc15" : "#0f766e",
                        color: item.id === "payments" ? "#111827" : "#ffffff",
                        fontSize: "0.68rem",
                        fontWeight: 800,
                        padding: "2px 7px",
                        borderRadius: 999,
                      }}
                    >
                      {item.badge}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div
          style={{
            background: "rgba(255, 255, 255, 0.08)",
            border: "1px solid rgba(255, 255, 255, 0.14)",
            borderRadius: 12,
            padding: 12,
            textAlign: "left",
          }}
        >
          <div
            style={{
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 6,
            }}
          >
            <span
              style={{ fontSize: "0.7rem", color: "#99f6e4", fontWeight: 700 }}
            >
              ● {CONFIG.license.status}
            </span>
            <span style={{ fontSize: "0.68rem", color: "#e2e8f0" }}>
              {daysLeft}d left
            </span>
          </div>
          <p style={{ fontSize: "0.72rem", color: "#cbd5e1", marginTop: 4 }}>
            UPI: {settings.upiId || CONFIG.upiId}
          </p>
        </div>
      </aside>

      <div
        style={{
          flex: "999 1 560px",
          minWidth: 0,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <header
          style={{
            position: "sticky",
            top: 0,
            zIndex: 20,
            background: "#ffffff",
            borderBottom: "1px solid #e2e8f0",
            padding: "14px 24px",
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            flexWrap: "wrap",
          }}
        >
          <div style={{ textAlign: "left" }}>
            <h1
              style={{ fontSize: "1.18rem", fontWeight: 800, color: "#0f172a" }}
            >
              {activeNavMeta.icon} {activeNavMeta.label}
            </h1>
            <p className="muted" style={{ fontSize: "0.76rem" }}>
              License valid till {formattedExpiry}
            </p>
          </div>

          <div className="top-actions">
            <a
              href="/"
              className="adm-refresh-btn"
              style={{ textDecoration: "none" }}
            >
              ↗ Open Portal
            </a>
            <button
              type="button"
              className="adm-refresh-btn"
              onClick={handleRefresh}
            >
              🔄 Refresh
            </button>
            <button
              type="button"
              className="adm-logout-btn"
              onClick={() => {
                sessionStorage.removeItem("afd_adm_ok");
                setAdminOk(false);
                setAdminPin("");
              }}
            >
              Logout
            </button>
          </div>
        </header>

        <main
          style={{
            width: "100%",
            padding: "20px 24px 36px",
            display: "flex",
            flexDirection: "column",
            gap: 16,
          }}
        >
          {adminMsg && (
            <div className="toast-bar" style={{ marginBottom: 0 }}>
              <span>{adminMsg}</span>
              <button type="button" onClick={() => setAdminMsg("")}>
                ×
              </button>
            </div>
          )}

          <section
            style={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
              gap: 12,
            }}
          >
            {[
              {
                label: "PENDING UPI APPROVALS",
                value: pendingCount,
                note: pendingCount > 0 ? "Needs review" : "All caught up",
                accent: pendingCount > 0 ? "#d97706" : "#0f766e",
                tab: "payments",
              },
              {
                label: "ACTIVE SERVICES",
                value: `${activeToolsCount} / ${tools.length}`,
                note: "Enabled on customer portal",
                accent: "#0f766e",
                tab: "rates",
              },
              {
                label: "PRINT QUEUE ORDERS",
                value: orders.length,
                note: `${completedOrdersCount} completed`,
                accent: "#4f46e5",
                tab: "queue",
              },
              {
                label: "REGISTERED SHOPS & USERS",
                value: managedUsers.length,
                note: `${paidShopsCount} active premium`,
                accent: "#063946",
                tab: "users",
              },
            ].map((card) => {
              const isSelected = activeNav === card.tab;
              return (
                <button
                  key={card.label}
                  type="button"
                  className="panel"
                  onClick={() => setActiveNav(card.tab)}
                  style={{
                    cursor: "pointer",
                    padding: "15px 16px",
                    display: "flex",
                    flexDirection: "column",
                    gap: 4,
                    borderTop: `3px solid ${card.accent}`,
                    borderColor: isSelected ? card.accent : "#e2e8f0",
                  }}
                >
                  <span
                    style={{
                      fontSize: "0.66rem",
                      fontWeight: 700,
                      color: "#64748b",
                      letterSpacing: "0.05em",
                    }}
                  >
                    {card.label}
                  </span>
                  <strong style={{ fontSize: "1.4rem", color: "#0f172a" }}>
                    {card.value}
                  </strong>
                  <span className="muted" style={{ fontSize: "0.74rem" }}>
                    {card.note}
                  </span>
                </button>
              );
            })}
          </section>

          {showSection("payments") && (
            <section className="panel adm-table-card">
              <div style={sectionHeadStyle}>
                <h2 className="adm-card-title" style={{ marginBottom: 0 }}>
                  💳 Wallet Top-up &amp; Premium Plan Requests
                </h2>
                <div className="inline-row">
                  <button
                    type="button"
                    className={onlyPendingPay ? "cat-chip active" : "cat-chip"}
                    onClick={() => setOnlyPendingPay((v) => !v)}
                  >
                    {onlyPendingPay
                      ? `Showing Pending (${pendingCount})`
                      : "Pending Only"}
                  </button>
                  <span className="muted" style={{ fontSize: "0.75rem" }}>
                    {shownTopups.length + shownPlans.length} records
                  </span>
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>TYPE</th>
                      <th>CUSTOMER / SHOP</th>
                      <th>AMOUNT / PLAN</th>
                      <th>12-DIGIT UTR</th>
                      <th>STATUS</th>
                      <th style={{ textAlign: "right" }}>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {shownTopups.length === 0 && shownPlans.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="muted">
                          {onlyPendingPay
                            ? "Koi pending UPI request nahi hai."
                            : "Abhi koi UPI top-up ya plan request nahi hai."}
                        </td>
                      </tr>
                    ) : (
                      <>
                        {shownTopups.map((req) => (
                          <tr key={req.id}>
                            <td>
                              <strong>Wallet Top-up</strong>
                            </td>
                            <td>
                              <div>{req.userName}</div>
                              <div
                                className="muted"
                                style={{ fontSize: "0.74rem" }}
                              >
                                {req.phone}
                              </div>
                            </td>
                            <td>
                              <strong>₹{req.amount}</strong>
                            </td>
                            <td className="adm-mono">{req.utr}</td>
                            <td>
                              <span style={pillStyle(req.status)}>
                                {req.status}
                              </span>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {req.status === "Pending Verification" ? (
                                <div
                                  className="adm-user-actions"
                                  style={{ justifyContent: "flex-end" }}
                                >
                                  <button
                                    type="button"
                                    className="adm-act-teal"
                                    onClick={() => {
                                      onApproveTopup(req.id);
                                      setAdminMsg(
                                        `₹${req.amount} top-up approve ho gaya.`
                                      );
                                    }}
                                  >
                                    Approve (+₹)
                                  </button>
                                  <button
                                    type="button"
                                    className="adm-act-red"
                                    onClick={() => {
                                      onRejectTopup(req.id);
                                      setAdminMsg(
                                        "Top-up request reject ho gayi."
                                      );
                                    }}
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span
                                  className="muted"
                                  style={{ fontSize: "0.76rem" }}
                                >
                                  Done
                                </span>
                              )}
                            </td>
                          </tr>
                        ))}
                        {shownPlans.map((req) => (
                          <tr key={req.id}>
                            <td>
                              <strong>Premium Plan</strong>
                            </td>
                            <td>
                              <div>{req.userName}</div>
                              <div
                                className="muted"
                                style={{ fontSize: "0.74rem" }}
                              >
                                {req.phone}
                              </div>
                            </td>
                            <td>
                              <div>{req.planName}</div>
                              <strong style={{ fontSize: "0.8rem" }}>
                                ₹{req.price}
                              </strong>
                            </td>
                            <td className="adm-mono">{req.utr}</td>
                            <td>
                              <span style={pillStyle(req.status)}>
                                {req.status}
                              </span>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              {req.status === "Pending Approval" ? (
                                <div
                                  className="adm-user-actions"
                                  style={{ justifyContent: "flex-end" }}
                                >
                                  <button
                                    type="button"
                                    className="adm-act-amber"
                                    onClick={() =>
                                      handleApprovePlanWithOwner(req)
                                    }
                                  >
                                    Approve Plan
                                  </button>
                                  <button
                                    type="button"
                                    className="adm-act-red"
                                    onClick={() => {
                                      onRejectPlan(req.id);
                                      setAdminMsg(
                                        "Plan request reject ho gayi."
                                      );
                                    }}
                                  >
                                    Reject
                                  </button>
                                </div>
                              ) : (
                                <span
                                  className="muted"
                                  style={{ fontSize: "0.76rem" }}
                                >
                                  Done
                                </span>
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

          {showSection("rates") && (
            <section className="panel adm-table-card">
              <div style={sectionHeadStyle}>
                <div>
                  <h2 className="adm-card-title" style={{ marginBottom: 2 }}>
                    💰 Service Price &amp; Discount Manager
                  </h2>
                  <span className="muted" style={{ fontSize: "0.74rem" }}>
                    {activeToolsCount} of {tools.length} active
                  </span>
                </div>

                <div className="inline-row">
                  <input
                    type="text"
                    placeholder="Search service..."
                    value={toolQuery}
                    onChange={(e) => setToolQuery(e.target.value)}
                    style={{ width: 170, padding: "6px 10px" }}
                  />
                  <input
                    type="number"
                    min="0"
                    max="100"
                    placeholder="All % off"
                    value={bulkDiscount}
                    onChange={(e) => setBulkDiscount(e.target.value)}
                    style={{ width: 92, padding: "6px 8px" }}
                  />
                  <button
                    type="button"
                    className="adm-act-amber"
                    onClick={() => {
                      const pct = Math.max(
                        0,
                        Math.min(100, Number(bulkDiscount) || 0)
                      );
                      setTools((prev) =>
                        prev.map((x) => ({ ...x, discount: pct }))
                      );
                      setAdminMsg(
                        `Sabhi services par ${pct}% discount set ho gaya.`
                      );
                    }}
                  >
                    Apply %
                  </button>
                  <button
                    type="button"
                    className="adm-act-teal"
                    onClick={() => {
                      setTools((prev) =>
                        prev.map((x) => ({ ...x, enabled: true }))
                      );
                      setAdminMsg("Sabhi services ON ho gayi.");
                    }}
                  >
                    All ON
                  </button>
                  <button
                    type="button"
                    className="adm-act-red"
                    onClick={() => {
                      setTools((prev) =>
                        prev.map((x) => ({ ...x, enabled: false }))
                      );
                      setAdminMsg("Sabhi services OFF ho gayi.");
                    }}
                  >
                    All OFF
                  </button>
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>TOOL ID</th>
                      <th>SERVICE</th>
                      <th>PRICE (₹)</th>
                      <th>DISCOUNT (%)</th>
                      <th>FINAL (₹)</th>
                      <th style={{ textAlign: "right" }}>STATUS</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredTools.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="muted">
                          Is naam se koi service nahi mili.
                        </td>
                      </tr>
                    ) : (
                      filteredTools.map((t) => {
                        const basePrice = Math.max(0, Number(t.price) || 0);
                        const discount = Math.max(
                          0,
                          Math.min(100, Number(t.discount) || 0)
                        );
                        const finalPrice = Math.max(
                          0,
                          Math.round(basePrice * (1 - discount / 100))
                        );
                        const isEnabled = t.enabled !== false;
                        return (
                          <tr key={t.id}>
                            <td className="adm-mono" style={{ color: "#64748b" }}>
                              {t.id}
                            </td>
                            <td>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 8,
                                }}
                              >
                                <span
                                  style={{
                                    width: 28,
                                    height: 28,
                                    borderRadius: 8,
                                    background: "#f1f5f9",
                                    border: "1px solid #e2e8f0",
                                    display: "inline-grid",
                                    placeItems: "center",
                                    fontSize: "0.9rem",
                                    flexShrink: 0,
                                  }}
                                >
                                  {t.icon}
                                </span>
                                <strong>{t.title}</strong>
                              </div>
                            </td>
                            <td>
                              <input
                                className="adm-price-input"
                                type="number"
                                min="0"
                                value={t.price}
                                onChange={(e) =>
                                  setTools((prev) =>
                                    prev.map((x) =>
                                      x.id === t.id
                                        ? {
                                            ...x,
                                            price: Math.max(
                                              0,
                                              Number(e.target.value) || 0
                                            ),
                                          }
                                        : x
                                    )
                                  )
                                }
                              />
                            </td>
                            <td>
                              <input
                                className="adm-price-input"
                                type="number"
                                min="0"
                                max="100"
                                value={discount}
                                onChange={(e) =>
                                  setTools((prev) =>
                                    prev.map((x) =>
                                      x.id === t.id
                                        ? {
                                            ...x,
                                            discount: Math.max(
                                              0,
                                              Math.min(
                                                100,
                                                Number(e.target.value) || 0
                                              )
                                            ),
                                          }
                                        : x
                                    )
                                  )
                                }
                              />
                            </td>
                            <td>
                              <div
                                style={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 6,
                                }}
                              >
                                <strong>₹{finalPrice}</strong>
                                {discount > 0 && (
                                  <span
                                    style={{
                                      background: "#dcfce7",
                                      color: "#166534",
                                      fontSize: "0.68rem",
                                      fontWeight: 700,
                                      padding: "2px 6px",
                                      borderRadius: 999,
                                    }}
                                  >
                                    -{discount}%
                                  </span>
                                )}
                              </div>
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <button
                                type="button"
                                onClick={() =>
                                  setTools((prev) =>
                                    prev.map((x) =>
                                      x.id === t.id
                                        ? { ...x, enabled: !isEnabled }
                                        : x
                                    )
                                  )
                                }
                                style={{
                                  borderRadius: 999,
                                  padding: "4px 12px",
                                  fontSize: "0.72rem",
                                  fontWeight: 800,
                                  cursor: "pointer",
                                  border: isEnabled
                                    ? "1px solid #86efac"
                                    : "1px solid #cbd5e1",
                                  background: isEnabled ? "#dcfce7" : "#f1f5f9",
                                  color: isEnabled ? "#166534" : "#64748b",
                                }}
                              >
                                {isEnabled ? "ON" : "OFF"}
                              </button>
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

          {showSection("queue") && (
            <section className="panel adm-table-card">
              <div style={sectionHeadStyle}>
                <h2 className="adm-card-title" style={{ marginBottom: 0 }}>
                  🖨️ Print Queue ({filteredOrders.length})
                </h2>
                <div className="inline-row">
                  <input
                    type="text"
                    placeholder="Search token, file, phone..."
                    value={queueQuery}
                    onChange={(e) => setQueueQuery(e.target.value)}
                    style={{ width: 190, padding: "6px 10px" }}
                  />
                  {completedOrdersCount > 0 && (
                    <button
                      type="button"
                      className="adm-act-red"
                      onClick={() => {
                        const done = orders.filter(
                          (o) => o.status === "Completed"
                        );
                        done.forEach((d) => deleteOrderFile(d.id));
                        const doneIds = new Set(done.map((d) => d.id));
                        setOrders((prev) =>
                          prev.filter((o) => !doneIds.has(o.id))
                        );
                        setAdminMsg(
                          `${done.length} completed orders clear ho gaye.`
                        );
                      }}
                    >
                      Clear Completed ({completedOrdersCount})
                    </button>
                  )}
                </div>
              </div>

              <div className="adm-table-wrap">
                <table className="adm-table">
                  <thead>
                    <tr>
                      <th>FILE / TOOL</th>
                      <th>TYPE</th>
                      <th>COPIES</th>
                      <th>PAYMENT</th>
                      <th>STATUS</th>
                      <th style={{ textAlign: "right" }}>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredOrders.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="muted">
                          Abhi queue me koi matching print order nahi hai.
                        </td>
                      </tr>
                    ) : (
                      filteredOrders.map((o) => (
                        <tr key={o.id}>
                          <td>
                            <strong>
                              {o.tokenNo ? `[${o.tokenNo}] ` : ""}
                              {o.fileName}
                            </strong>
                            <div
                              className="muted"
                              style={{ fontSize: "0.74rem" }}
                            >
                              {o.toolTitle}
                              {o.customerName ? ` • ${o.customerName}` : ""}
                              {o.customerPhone ? ` (${o.customerPhone})` : ""}
                            </div>
                          </td>
                          <td>{o.orderType || "Utility Tool"}</td>
                          <td>
                            {o.pages
                              ? `${o.pages}p × ${o.copies || 1}c`
                              : o.copies || 1}
                          </td>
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
                            >
                              <option value="Pending">Pending</option>
                              <option value="Printing">Printing</option>
                              <option value="Completed">Completed</option>
                            </select>
                          </td>
                          <td style={{ textAlign: "right" }}>
                            <div
                              className="adm-user-actions"
                              style={{ justifyContent: "flex-end" }}
                            >
                              <button
                                type="button"
                                className="adm-act-teal"
                                onClick={() => handlePrintOrder(o)}
                              >
                                🖨️ Print
                              </button>
                              <button
                                type="button"
                                className="adm-act-amber"
                                onClick={() => handleSaveOrder(o)}
                              >
                                ⬇ Save
                              </button>
                              <button
                                type="button"
                                className="adm-act-red"
                                onClick={() => {
                                  deleteOrderFile(o.id);
                                  setOrders((prev) =>
                                    prev.filter((x) => x.id !== o.id)
                                  );
                                }}
                              >
                                Delete
                              </button>
                            </div>
                          </td>
                        </tr>
                      ))
                    )}
                  </tbody>
                </table>
              </div>
            </section>
          )}

          {showSection("users") && (
            <section className="panel adm-table-card">
              <div style={sectionHeadStyle}>
                <h2 className="adm-card-title" style={{ marginBottom: 0 }}>
                  👥 Users &amp; Registered Shops ({filteredUsers.length})
                </h2>
                <input
                  type="text"
                  placeholder="Search name, phone, dukan..."
                  value={userQuery}
                  onChange={(e) => setUserQuery(e.target.value)}
                  style={{ width: 210, padding: "6px 10px" }}
                />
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
                      <th style={{ textAlign: "right" }}>ACTION</th>
                    </tr>
                  </thead>
                  <tbody>
                    {filteredUsers.length === 0 ? (
                      <tr>
                        <td colSpan={6} className="muted">
                          Koi matching user record nahi mila.
                        </td>
                      </tr>
                    ) : (
                      filteredUsers.map((u) => {
                        const left = Math.max(0, u.trialsMax - u.trialsUsed);
                        const isOver = left === 0;
                        return (
                          <tr key={u.id}>
                            <td>
                              <strong>{u.name}</strong>
                              <div
                                className="muted"
                                style={{ fontSize: "0.74rem" }}
                              >
                                {u.shopName
                                  ? `🏪 ${u.shopName}`
                                  : "Dukan set nahi"}
                              </div>
                            </td>
                            <td>{u.phone}</td>
                            <td>
                              <strong>₹{u.wallet}</strong>
                            </td>
                            <td>
                              <span
                                style={pillStyle(
                                  isOver ? "rejected" : "approved"
                                )}
                              >
                                {isOver
                                  ? `Over (${u.trialsUsed}/${u.trialsMax})`
                                  : `${left} left (${u.trialsUsed}/${u.trialsMax})`}
                              </span>
                            </td>
                            <td>
                              {u.activePlan ? (
                                <span style={pillStyle("approved")}>
                                  ✦ {u.activePlan.name}
                                </span>
                              ) : (
                                <span
                                  className="muted"
                                  style={{ fontSize: "0.76rem" }}
                                >
                                  Free
                                </span>
                              )}
                            </td>
                            <td style={{ textAlign: "right" }}>
                              <div
                                className="adm-user-actions"
                                style={{ justifyContent: "flex-end" }}
                              >
                                <button
                                  type="button"
                                  className={
                                    u.activePlan
                                      ? "adm-act-red"
                                      : "adm-act-teal"
                                  }
                                  onClick={() => handleToggleUserPlan(u)}
                                >
                                  {u.activePlan ? "Revoke Plan" : "Grant Plan"}
                                </button>
                                <button
                                  type="button"
                                  className="adm-act-teal"
                                  onClick={() => {
                                    const raw = window.prompt(
                                      `${u.name} ke wallet me kitne ₹ add karne hain?`,
                                      "50"
                                    );
                                    if (raw === null) return;
                                    const addVal = Math.max(
                                      0,
                                      Number(raw) || 0
                                    );
                                    if (!addVal) return;
                                    setManagedUsers((prev) =>
                                      prev.map((x) =>
                                        x.id === u.id
                                          ? { ...x, wallet: x.wallet + addVal }
                                          : x
                                      )
                                    );
                                    if (u.phone === user.phone) {
                                      setUser((p) => ({
                                        ...p,
                                        wallet: p.wallet + addVal,
                                      }));
                                    }
                                    setAdminMsg(
                                      `${u.name} ke wallet me ₹${addVal} add ho gaye.`
                                    );
                                  }}
                                >
                                  Add ₹
                                </button>
                                <button
                                  type="button"
                                  className="adm-act-amber"
                                  onClick={() => {
                                    setManagedUsers((prev) =>
                                      prev.map((x) =>
                                        x.id === u.id
                                          ? { ...x, trialsUsed: 0 }
                                          : x
                                      )
                                    );
                                    if (u.phone === user.phone) {
                                      setUser((p) => ({
                                        ...p,
                                        trialsLeft: u.trialsMax,
                                      }));
                                    }
                                    setAdminMsg(
                                      `${u.name} ke ${u.trialsMax} free trials reset ho gaye.`
                                    );
                                  }}
                                >
                                  Reset {u.trialsMax} Trials
                                </button>
                                <button
                                  type="button"
                                  className="adm-act-red"
                                  onClick={() => {
                                    setManagedUsers((prev) =>
                                      prev.filter((x) => x.id !== u.id)
                                    );
                                    setAdminMsg(
                                      `User ${u.name} delete ho gaya.`
                                    );
                                  }}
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

          {showSection("settings") && (
            <section className="panel adm-settings-card">
              <div style={sectionHeadStyle}>
                <h2 className="adm-card-title" style={{ marginBottom: 0 }}>
                  ⚙️ Shop &amp; License Settings
                </h2>
                <span className="muted" style={{ fontSize: "0.74rem" }}>
                  {daysLeft} days remaining
                </span>
              </div>

              <div className="adm-settings-grid">
                <div className="adm-settings-col">
                  <label>
                    Cafe / Shop Name:
                    <input
                      type="text"
                      value={draftSettings.shopName}
                      onChange={(e) =>
                        setDraftSettings((p) => ({
                          ...p,
                          shopName: e.target.value,
                        }))
                      }
                    />
                  </label>

                  <label>
                    Shop UPI ID (QR &amp; Payments):
                    <input
                      type="text"
                      placeholder="yourshop@upi"
                      value={draftSettings.upiId || ""}
                      onChange={(e) =>
                        setDraftSettings((p) => ({
                          ...p,
                          upiId: e.target.value,
                        }))
                      }
                    />
                  </label>

                  <label>
                    New Admin Password (optional):
                    <input
                      type="password"
                      placeholder="Khali chhodein to same rahega"
                      value={newAdminPass}
                      onChange={(e) => setNewAdminPass(e.target.value)}
                    />
                  </label>
                </div>

                <div className="adm-settings-col">
                  <div
                    className="adm-renew-box"
                    style={{
                      background: "#f8fafc",
                      border: "1px solid #e2e8f0",
                      borderRadius: 12,
                      padding: 14,
                    }}
                  >
                    <strong>🔑 License Renewal (+30 Days)</strong>
                    <small className="muted">
                      Valid Keys: CAFE-30DAYS ya MONTHLY499
                    </small>
                    <div className="adm-renew-row">
                      <input
                        type="text"
                        placeholder="Enter License Key"
                        value={licenseKeyInput}
                        onChange={(e) => setLicenseKeyInput(e.target.value)}
                        style={{ flex: 1 }}
                      />
                      <button
                        type="button"
                        className="adm-renew-btn"
                        onClick={() => {
                          const cleanKey = licenseKeyInput.trim().toUpperCase();
                          if (!VALID_LICENSE_KEYS.includes(cleanKey)) {
                            setAdminMsg(
                              "Invalid License Key! Valid: CAFE-30DAYS ya MONTHLY499"
                            );
                            return;
                          }
                          const baseMs = Math.max(
                            Date.now(),
                            settings.licenseExpiryMs
                          );
                          const updatedExpiry =
                            baseMs + 30 * 24 * 60 * 60 * 1000;
                          setSettings((p) => ({
                            ...p,
                            licenseExpiryMs: updatedExpiry,
                          }));
                          setDraftSettings((p) => ({
                            ...p,
                            licenseExpiryMs: updatedExpiry,
                          }));
                          setLicenseKeyInput("");
                          setAdminMsg("License +30 Days ke liye renew ho gaya.");
                        }}
                      >
                        Renew +30 Days
                      </button>
                    </div>
                  </div>
                </div>
              </div>

              <div className="adm-save-row">
                <button
                  type="button"
                  className="adm-save-btn"
                  onClick={() => {
                    const next = {
                      ...draftSettings,
                      shopName: draftSettings.shopName.trim() || CONFIG.name,
                      upiId: (draftSettings.upiId || "").trim() || CONFIG.upiId,
                      adminPassword: newAdminPass.trim()
                        ? newAdminPass.trim()
                        : settings.adminPassword,
                    };
                    setSettings(next);
                    setDraftSettings(next);
                    setNewAdminPass("");
                    setAdminMsg(
                      "Settings save ho gayi aur live site par update ho gayi."
                    );
                  }}
                >
                  💾 Save Settings
                </button>
              </div>
            </section>
          )}

          <footer className="adm-footer">
            © 2026 {settings.shopName}. All Rights Reserved.
          </footer>
        </main>
      </div>
    </div>
  );
}
