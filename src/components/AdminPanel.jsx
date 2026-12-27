import { useState } from "react";

const ADMIN_TABS = [
  { id: "overview", label: "📊 Overview" },
  { id: "upi", label: "💳 UPI Requests" },
  { id: "rates", label: "💰 Service Rates" },
  { id: "queue", label: "🖨️ Print Queue" },
  { id: "users", label: "👥 Users & Shops" },
  { id: "settings", label: "⚙️ Shop & License" },
];

export default function AdminPanel({
  settings,
  setSettings,
  draftSettings,
  setDraftSettings,
  tools = [],
  setTools,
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
  const [section, setSection] = useState("users");
  const [userQuery, setUserQuery] = useState("");
  const [toast, setToast] = useState("");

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
  const activePremiumUsersCount = managedUsers.filter(
    (u) => Boolean(u.activePlan)
  ).length;

  const filteredUsers = managedUsers.filter((u) => {
    const q = userQuery.trim().toLowerCase();
    if (!q) return true;
    return (
      String(u.name || "").toLowerCase().includes(q) ||
      String(u.phone || "").toLowerCase().includes(q) ||
      String(u.shopName || "").toLowerCase().includes(q)
    );
  });

  const handleGrantPlan = (target) => {
    const planObj = { name: "Pro Plan", discountPercent: 20 };
    setManagedUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, activePlan: planObj } : u))
    );
    if (user?.phone === target.phone) {
      setUser((p) => ({ ...p, activePlan: planObj }));
    }
    setToast(`${target.name} ko Pro Plan (20% OFF) grant ho gaya.`);
  };

  const handleAddWallet = (target) => {
    const raw = window.prompt(
      `${target.name} (${target.phone}) ke wallet me kitne ₹ add karein?`,
      "100"
    );
    const amt = Math.round(Number(raw) || 0);
    if (amt <= 0) return;
    setManagedUsers((prev) =>
      prev.map((u) =>
        u.id === target.id ? { ...u, wallet: (Number(u.wallet) || 0) + amt } : u
      )
    );
    if (user?.phone === target.phone) {
      setUser((p) => ({ ...p, wallet: (Number(p.wallet) || 0) + amt }));
    }
    setToast(`${target.name} ke wallet me ₹${amt} add ho gaye.`);
  };

  const handleResetTrials = (target) => {
    const maxTrials = Number(target.trialsMax) || 2;
    setManagedUsers((prev) =>
      prev.map((u) => (u.id === target.id ? { ...u, trialsUsed: 0 } : u))
    );
    if (user?.phone === target.phone) {
      setUser((p) => ({ ...p, trialsLeft: maxTrials }));
    }
    setToast(`${target.name} ke free trials reset (${maxTrials}) ho gaye.`);
  };

  const handleDeleteUser = (target) => {
    if (!window.confirm(`${target.name} (${target.phone}) ko delete karein?`)) {
      return;
    }
    setManagedUsers((prev) => prev.filter((u) => u.id !== target.id));
    setToast(`${target.name} remove ho gaya.`);
  };

  const handleSaveSettings = (e) => {
    e.preventDefault();
    setSettings({ ...draftSettings });
    setToast("Shop & License settings save ho gayi.");
  };

  const activeTitle =
    ADMIN_TABS.find((t) => t.id === section)?.label || "Admin Console";

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "flex",
        flexWrap: "wrap",
        background: "#f1f5f9",
        color: "#0f172a",
      }}
    >
      {/* Left Sidebar */}
      <aside
        style={{
          flex: "1 1 240px",
          maxWidth: 260,
          background:
            "linear-gradient(180deg, #03252e 0%, #06414d 60%, #0b5c5b 100%)",
          color: "#ffffff",
          padding: "20px 14px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 18,
        }}
      >
        <div style={{ display: "flex", flexDirection: "column", gap: 16 }}>
          <div style={{ padding: "0 6px" }}>
            <span
              style={{
                fontSize: "0.66rem",
                fontWeight: 800,
                letterSpacing: "0.1em",
                color: "#5eead4",
              }}
            >
              ADMIN CONSOLE
            </span>
            <h1
              style={{
                fontSize: "1.1rem",
                fontWeight: 800,
                lineHeight: 1.25,
                marginTop: 4,
                color: "#ffffff",
              }}
            >
              {settings?.shopName || "AFD Cyber Cafe & Print Hub"}
            </h1>
            <p
              style={{
                fontSize: "0.74rem",
                color: "rgba(226, 232, 240, 0.8)",
                marginTop: 6,
                lineHeight: 1.35,
              }}
            >
              Monthly Cyber Cafe License (₹499/mo)
            </p>
          </div>

          <nav
            aria-label="Admin sections"
            style={{ display: "flex", flexDirection: "column", gap: 5 }}
          >
            {ADMIN_TABS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  style={{
                    width: "100%",
                    textAlign: "left",
                    padding: "10px 12px",
                    borderRadius: 10,
                    border: active
                      ? "1px solid rgba(94, 234, 212, 0.35)"
                      : "1px solid transparent",
                    background: active
                      ? "rgba(255, 255, 255, 0.14)"
                      : "transparent",
                    color: active ? "#ffffff" : "rgba(226, 232, 240, 0.82)",
                    fontSize: "0.84rem",
                    fontWeight: active ? 700 : 600,
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 8,
                  }}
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
                </button>
              );
            })}
          </nav>
        </div>

        <div
          style={{
            background: "rgba(0, 0, 0, 0.22)",
            border: "1px solid rgba(255, 255, 255, 0.12)",
            borderRadius: 12,
            padding: "11px 12px",
            fontSize: "0.74rem",
          }}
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

      {/* Main Content */}
      <main
        style={{
          flex: "999 1 320px",
          minWidth: 0,
          padding: "20px 22px 32px",
          display: "flex",
          flexDirection: "column",
          gap: 16,
        }}
      >
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 12,
            paddingBottom: 14,
            borderBottom: "1px solid #e2e8f0",
          }}
        >
          <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
            <h2
              style={{
                fontSize: "1.25rem",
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
                fontSize: "0.73rem",
                fontWeight: 700,
                userSelect: "none",
              }}
            >
              License valid till 14 Jan 2027 (18 days left)
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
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
              onClick={() => window.location.reload()}
            >
              ↻ Refresh
            </button>
            <a
              href="/"
              className="btn-red"
              style={{
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
            >
              Logout
            </a>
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

        {/* KPI Strip */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(195px, 1fr))",
            gap: 12,
          }}
        >
          {[
            {
              title: "PENDING UPI APPROVALS",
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
              sub: "Enabled on customer portal",
              color: "#0f766e",
            },
            {
              title: "PRINT QUEUE ORDERS",
              value: orders.length,
              sub: `${completedOrdersCount} completed`,
              color: "#4f46e5",
            },
            {
              title: "REGISTERED SHOPS & USERS",
              value: managedUsers.length,
              sub: `${activePremiumUsersCount} active premium`,
              color: "#10b981",
            },
          ].map((card) => (
            <div
              key={card.title}
              className="panel"
              style={{
                borderTop: `3px solid ${card.color}`,
                padding: "16px 18px",
                display: "flex",
                flexDirection: "column",
                gap: 4,
              }}
            >
              <span
                style={{
                  fontSize: "0.68rem",
                  fontWeight: 800,
                  letterSpacing: "0.05em",
                  color: "#64748b",
                }}
              >
                {card.title}
              </span>
              <strong
                style={{
                  fontSize: "1.55rem",
                  fontWeight: 800,
                  color: "#0f172a",
                  fontVariantNumeric: "tabular-nums",
                  lineHeight: 1.2,
                }}
              >
                {card.value}
              </strong>
              <span className="muted" style={{ fontSize: "0.74rem" }}>
                {card.sub}
              </span>
            </div>
          ))}
        </section>

        {/* Users & Overview */}
        {(section === "users" || section === "overview") && (
          <section className="panel adm-table-card">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
                marginBottom: 14,
              }}
            >
              <h3 className="adm-card-title" style={{ margin: 0 }}>
                👥 Users &amp; Registered Shops ({filteredUsers.length})
              </h3>
              <input
                type="search"
                placeholder="Search name, phone, dukan..."
                value={userQuery}
                onChange={(e) => setUserQuery(e.target.value)}
                style={{ width: "min(290px, 100%)", minHeight: 38 }}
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
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredUsers.length === 0 ? (
                    <tr>
                      <td colSpan={6} className="muted">
                        Koi matching user ya dukan nahi mili.
                      </td>
                    </tr>
                  ) : (
                    filteredUsers.map((u) => {
                      const maxT = Number(u.trialsMax) || 2;
                      const usedT = Number(u.trialsUsed) || 0;
                      const leftT = Math.max(0, maxT - usedT);
                      return (
                        <tr key={u.id}>
                          <td>
                            <strong style={{ display: "block" }}>
                              {u.name}
                            </strong>
                            <span
                              className="muted"
                              style={{ fontSize: "0.74rem" }}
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
                                fontSize: "0.72rem",
                                fontWeight: 700,
                                whiteSpace: "nowrap",
                              }}
                            >
                              {leftT} left ({usedT}/{maxT})
                            </span>
                          </td>
                          <td>
                            <span
                              style={{
                                display: "inline-block",
                                padding: "3px 9px",
                                borderRadius: 999,
                                background: u.activePlan ? "#ede9fe" : "#f1f5f9",
                                color: u.activePlan ? "#5b21b6" : "#475569",
                                fontSize: "0.72rem",
                                fontWeight: 700,
                              }}
                            >
                              {u.activePlan ? u.activePlan.name : "Free"}
                            </span>
                          </td>
                          <td>
                            <div className="adm-user-actions">
                              <button
                                type="button"
                                className="adm-act-teal"
                                onClick={() => handleGrantPlan(u)}
                              >
                                Grant Plan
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

        {/* UPI Requests */}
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

        {/* Service Rates */}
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
                          style={{ width: 90, minHeight: 36 }}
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
                          style={{ width: 90, minHeight: 36 }}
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

        {/* Print Queue */}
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

        {/* Shop & License Settings */}
        {section === "settings" && (
          <form className="panel stack" onSubmit={handleSaveSettings}>
            <h3 className="adm-card-title" style={{ margin: 0 }}>
              ⚙️ Shop &amp; License Settings
            </h3>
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
                Default UPI ID
                <input
                  type="text"
                  value={draftSettings?.upiId || ""}
                  onChange={(e) =>
                    setDraftSettings((p) => ({ ...p, upiId: e.target.value }))
                  }
                />
              </label>
            </div>
            <div>
              <button type="submit" className="btn-dark">
                💾 Save Settings
              </button>
            </div>
          </form>
        )}
      </main>
    </div>
  );
}
