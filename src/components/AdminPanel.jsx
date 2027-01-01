import { useState } from "react";
import ExamUpdatesBoard from "./ExamUpdatesBoard";
import { deleteOrderFile } from "../utils/orderFilesDb";
import { deleteCloudPrintOrder } from "../utils/cloudBridge";

const SIDEBAR_ITEMS = [
  { id: "overview", label: "📊 Overview" },
  { id: "upi", label: "💳 UPI Requests" },
  { id: "plans", label: "✨ Premium Plans" },
  { id: "rates", label: "💰 Service Rates" },
  { id: "queue", label: "🖨️ Print Queue" },
  { id: "users", label: "👥 Users & Shops" },
  { id: "updates", label: "📋 Bharti & Updates" },
  { id: "license", label: "⚙️ Shop & License" },
];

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
  const [section, setSection] = useState("users");
  const [userSearch, setUserSearch] = useState("");
  const [notice, setNotice] = useState("");

  const pendingTopups = topupRequests.filter(
    (r) => r.status === "Pending Verification"
  );
  const pendingPlans = planRequests.filter(
    (r) => r.status === "Pending Approval"
  );
  const totalPendingUpi = pendingTopups.length + pendingPlans.length;
  const activeServicesCount = tools.filter((t) => t.enabled !== false).length;
  const completedOrdersCount = orders.filter(
    (o) => o.status === "Completed"
  ).length;
  const premiumUsersCount = managedUsers.filter((u) =>
    Boolean(u.activePlan)
  ).length;
  const totalWalletBalance = managedUsers.reduce(
    (sum, u) => sum + (Number(u.wallet) || 0),
    0
  );

  const q = userSearch.trim().toLowerCase();
  const visibleUsers = managedUsers.filter((u) => {
    if (!q) return true;
    return (
      String(u.name || "").toLowerCase().includes(q) ||
      String(u.phone || "").toLowerCase().includes(q) ||
      String(u.shopName || "").toLowerCase().includes(q)
    );
  });

  const handleAssignPlan = (phone, planId) => {
    const picked = plans.find((p) => String(p.id) === String(planId));
    const nextPlan = picked
      ? {
          id: picked.id,
          name: picked.name,
          discountPercent: Number(picked.discountPercent) || 0,
        }
      : null;

    setManagedUsers?.((prev) =>
      prev.map((u) =>
        u.phone === phone ? { ...u, activePlan: nextPlan } : u
      )
    );
    if (user?.phone === phone) {
      setUser?.((prev) => ({ ...prev, activePlan: nextPlan }));
    }
    setNotice(
      nextPlan
        ? `${phone} par ${nextPlan.name} active ho gaya.`
        : `${phone} se Premium hata diya gaya.`
    );
  };

  const handleAddWallet = (phone) => {
    const raw = window.prompt(`${phone} ke wallet me kitne ₹ add karein?`, "100");
    const addAmt = Math.max(0, Number(raw) || 0);
    if (!addAmt) return;
    setManagedUsers?.((prev) =>
      prev.map((u) =>
        u.phone === phone
          ? { ...u, wallet: (Number(u.wallet) || 0) + addAmt }
          : u
      )
    );
    if (user?.phone === phone) {
      setUser?.((prev) => ({
        ...prev,
        wallet: (Number(prev.wallet) || 0) + addAmt,
      }));
    }
    setNotice(`${phone} ke wallet me ₹${addAmt} add ho gaye.`);
  };

  const handleResetTrials = (phone, count) => {
    const targetMax = Math.max(2, Number(count) || 2);
    setManagedUsers?.((prev) =>
      prev.map((u) =>
        u.phone === phone
          ? { ...u, trialsUsed: 0, trialsMax: targetMax }
          : u
      )
    );
    if (user?.phone === phone) {
      setUser?.((prev) => ({ ...prev, trialsLeft: targetMax }));
    }
    setNotice(`${phone} ke ${targetMax} trials reset ho gaye.`);
  };

  const handleDeleteUser = (phone) => {
    if (!window.confirm(`${phone} user ko list se delete karein?`)) return;
    setManagedUsers?.((prev) => prev.filter((u) => u.phone !== phone));
    setNotice(`${phone} delete ho gaya.`);
  };

  const handleSaveLicenseSettings = (e) => {
    e.preventDefault();
    if (draftSettings && typeof setSettings === "function") {
      setSettings((prev) => ({ ...prev, ...draftSettings }));
      setNotice("Shop & License settings save ho gayi.");
    }
  };

  const currentHeading =
    SIDEBAR_ITEMS.find((i) => i.id === section)?.label || "Admin Console";

  return (
    <div
      style={{
        minHeight: "100dvh",
        display: "grid",
        gridTemplateColumns: "repeat(auto-fit, minmax(240px, 1fr))",
        background: "#f1f5f9",
      }}
    >
      {/* Left Admin Sidebar */}
      <aside
        style={{
          background: "linear-gradient(180deg, #03252e 0%, #063b47 100%)",
          color: "#e2e8f0",
          padding: "18px 14px",
          display: "flex",
          flexDirection: "column",
          justifyContent: "space-between",
          gap: 16,
          maxWidth: 270,
          width: "100%",
        }}
      >
        <div className="stack" style={{ gap: 14 }}>
          <div style={{ padding: "4px 6px" }}>
            <div
              style={{
                fontSize: "0.66rem",
                fontWeight: 800,
                letterSpacing: "0.08em",
                color: "#5eead4",
              }}
            >
              ADMIN CONSOLE
            </div>
            <div
              style={{
                fontSize: "0.98rem",
                fontWeight: 800,
                color: "#ffffff",
                marginTop: 2,
                whiteSpace: "nowrap",
                overflow: "hidden",
                textOverflow: "ellipsis",
              }}
            >
              {settings?.shopName || "AFD Cyber Cafe & Print"}
            </div>
            <div style={{ fontSize: "0.7rem", color: "#94a3b8", marginTop: 2 }}>
              Monthly License (₹499/mo)
            </div>
          </div>

          <nav
            style={{ display: "flex", flexDirection: "column", gap: 6 }}
            aria-label="Admin sidebar"
          >
            {SIDEBAR_ITEMS.map((item) => {
              const active = section === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setSection(item.id)}
                  style={{
                    width: "100%",
                    border: "none",
                    borderRadius: 10,
                    padding: "10px 12px",
                    textAlign: "left",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    background: active
                      ? "rgba(94, 234, 212, 0.16)"
                      : "transparent",
                    color: active ? "#ffffff" : "#cbd5e1",
                    fontSize: "0.82rem",
                    fontWeight: active ? 800 : 600,
                  }}
                >
                  <span>{item.label}</span>
                  {item.id === "users" && (
                    <span
                      style={{
                        background: "rgba(255,255,255,0.16)",
                        color: "#ffffff",
                        borderRadius: 999,
                        padding: "1px 8px",
                        fontSize: "0.7rem",
                      }}
                    >
                      {managedUsers.length}
                    </span>
                  )}
                  {item.id === "upi" && totalPendingUpi > 0 && (
                    <span
                      style={{
                        background: "#f59e0b",
                        color: "#0f172a",
                        borderRadius: 999,
                        padding: "1px 8px",
                        fontSize: "0.7rem",
                        fontWeight: 800,
                      }}
                    >
                      {totalPendingUpi}
                    </span>
                  )}
                </button>
              );
            })}
          </nav>
        </div>

        <div
          style={{
            background: "rgba(255,255,255,0.08)",
            border: "1px solid rgba(255,255,255,0.14)",
            borderRadius: 12,
            padding: 10,
            fontSize: "0.72rem",
            display: "flex",
            flexDirection: "column",
            gap: 4,
          }}
        >
          <div style={{ display: "flex", justifyContent: "space-between" }}>
            <span style={{ color: "#5eead4", fontWeight: 800 }}>● Active</span>
            <span>18d left</span>
          </div>
          <div style={{ color: "#cbd5e1", wordBreak: "break-all" }}>
            UPI: {settings?.upiId || "Not set"}
          </div>
        </div>
      </aside>

      {/* Main Content Area */}
      <main
        style={{
          padding: 18,
          display: "flex",
          flexDirection: "column",
          gap: 14,
          minWidth: 0,
        }}
      >
        <header
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 10,
          }}
        >
          <div>
            <h1 style={{ fontSize: "1.22rem", fontWeight: 800 }}>
              {currentHeading}
            </h1>
            <span
              style={{
                display: "inline-block",
                marginTop: 4,
                padding: "3px 10px",
                borderRadius: 999,
                background: "#dcfce7",
                color: "#166534",
                fontSize: "0.71rem",
                fontWeight: 700,
              }}
            >
              License valid till 14 Jan 2027 (18 days left)
            </span>
          </div>

          <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
            <a
              href="/"
              className="pay-copy-btn"
              style={{
                textDecoration: "none",
                display: "inline-flex",
                alignItems: "center",
              }}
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
              🔒 Lock / Logout
            </a>
          </div>
        </header>

        {/* Top Summary Cards */}
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fit, minmax(175px, 1fr))",
            gap: 12,
          }}
        >
          <div
            className="panel"
            style={{ borderTop: "3px solid #f59e0b", textAlign: "center" }}
          >
            <div className="muted">PENDING UPI</div>
            <div style={{ fontSize: "1.4rem", fontWeight: 800 }}>
              {totalPendingUpi}
            </div>
            <div className="muted">
              {totalPendingUpi === 0 ? "All caught up" : "Needs approval"}
            </div>
          </div>

          <div
            className="panel"
            style={{ borderTop: "3px solid #0f766e", textAlign: "center" }}
          >
            <div className="muted">ACTIVE SERVICES</div>
            <div style={{ fontSize: "1.4rem", fontWeight: 800 }}>
              {activeServicesCount} / {tools.length}
            </div>
            <div className="muted">On customer portal</div>
          </div>

          <div
            className="panel"
            style={{ borderTop: "3px solid #4f46e5", textAlign: "center" }}
          >
            <div className="muted">PRINT ORDERS</div>
            <div style={{ fontSize: "1.4rem", fontWeight: 800 }}>
              {orders.length}
            </div>
            <div className="muted">{completedOrdersCount} completed</div>
          </div>

          <div
            className="panel"
            style={{ borderTop: "3px solid #64748b", textAlign: "center" }}
          >
            <div className="muted">SHOPS &amp; USERS</div>
            <div style={{ fontSize: "1.4rem", fontWeight: 800 }}>
              {managedUsers.length}
            </div>
            <div className="muted">
              {premiumUsersCount} premium • ₹{totalWalletBalance} wallet
            </div>
          </div>
        </section>

        {notice && (
          <div className="toast-bar">
            <span>{notice}</span>
            <button type="button" onClick={() => setNotice("")}>
              ×
            </button>
          </div>
        )}

        {/* Bharti, Hall Ticket & Result Admin Editor */}
        {section === "updates" && <ExamUpdatesBoard isEditor />}

        {/* Users & Shops Section */}
        {(section === "users" || section === "overview") && (
          <section className="panel adm-table-card stack">
            <div
              style={{
                display: "flex",
                flexWrap: "wrap",
                alignItems: "center",
                justifyContent: "space-between",
                gap: 10,
              }}
            >
              <h2 className="adm-card-title">
                👥 Users &amp; Shops ({visibleUsers.length})
              </h2>
              <input
                type="text"
                placeholder="Search name, phone, dukan..."
                value={userSearch}
                onChange={(e) => setUserSearch(e.target.value)}
                style={{ width: 240 }}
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
                  {visibleUsers.map((u) => {
                    const maxT = Number(u.trialsMax) || 2;
                    const usedT = Number(u.trialsUsed) || 0;
                    const leftT = Math.max(0, maxT - usedT);
                    const hasPremium = Boolean(u.activePlan);
                    return (
                      <tr key={u.id || u.phone}>
                        <td>
                          <strong>{u.name}</strong>
                          <div className="muted">{u.shopName || "Shop"}</div>
                        </td>
                        <td>{u.phone}</td>
                        <td>₹{u.wallet || 0}</td>
                        <td>
                          {leftT} left ({usedT}/{maxT})
                        </td>
                        <td>
                          <select
                            value={u.activePlan?.id || ""}
                            onChange={(e) =>
                              handleAssignPlan(u.phone, e.target.value)
                            }
                            style={{ minWidth: 165 }}
                          >
                            <option value="">Free</option>
                            {plans.map((p) => (
                              <option key={p.id} value={p.id}>
                                {p.name} ({p.discountPercent}% OFF)
                              </option>
                            ))}
                          </select>
                        </td>
                        <td>
                          <div className="adm-user-actions">
                            {hasPremium ? (
                              <button
                                type="button"
                                className="adm-act-amber"
                                onClick={() => handleAssignPlan(u.phone, "")}
                              >
                                Remove Premium
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="adm-act-teal"
                                onClick={() =>
                                  handleAssignPlan(
                                    u.phone,
                                    plans[0]?.id || "pro"
                                  )
                                }
                              >
                                Give Premium
                              </button>
                            )}
                            <button
                              type="button"
                              className="adm-act-teal"
                              onClick={() => handleAddWallet(u.phone)}
                            >
                              Add ₹
                            </button>
                            <button
                              type="button"
                              className="pay-copy-btn"
                              onClick={() =>
                                handleResetTrials(u.phone, hasPremium ? 7 : 2)
                              }
                            >
                              Reset {hasPremium ? 7 : 2} Trials
                            </button>
                            <button
                              type="button"
                              className="adm-act-red"
                              onClick={() => handleDeleteUser(u.phone)}
                            >
                              Delete
                            </button>
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* UPI Requests */}
        {section === "upi" && (
          <section className="panel adm-table-card stack">
            <h2 className="adm-card-title">
              💳 Pending Plan &amp; Wallet Requests
            </h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>TYPE</th>
                    <th>USER</th>
                    <th>DETAILS</th>
                    <th>UTR</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {planRequests.map((r) => (
                    <tr key={r.id}>
                      <td>Plan</td>
                      <td>
                        <strong>{r.userName}</strong>
                        <div className="muted">{r.phone}</div>
                      </td>
                      <td>
                        {r.planName} (₹{r.price})
                      </td>
                      <td>{r.utr}</td>
                      <td>{r.status}</td>
                      <td>
                        {r.status === "Pending Approval" ? (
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
                        ) : (
                          <span className="muted">Done</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {topupRequests.map((r) => (
                    <tr key={r.id}>
                      <td>Wallet</td>
                      <td>
                        <strong>{r.userName}</strong>
                        <div className="muted">{r.phone}</div>
                      </td>
                      <td>₹{r.amount}</td>
                      <td>{r.utr}</td>
                      <td>{r.status}</td>
                      <td>
                        {r.status === "Pending Verification" ? (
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
                        ) : (
                          <span className="muted">Done</span>
                        )}
                      </td>
                    </tr>
                  ))}
                  {planRequests.length === 0 && topupRequests.length === 0 && (
                    <tr>
                      <td colSpan={6} className="muted">
                        Abhi koi pending UPI request nahi hai.
                      </td>
                    </tr>
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Premium Plans Pricing */}
        {section === "plans" && (
          <section className="panel stack">
            <h2 className="adm-card-title">✨ Premium Plans Configuration</h2>
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
                gap: 12,
              }}
            >
              {plans.map((p) => (
                <div key={p.id} className="panel stack">
                  <strong>{p.name}</strong>
                  <label>
                    Price (₹)
                    <input
                      type="number"
                      min="1"
                      value={p.price}
                      onChange={(e) =>
                        setPlans?.((prev) =>
                          prev.map((x) =>
                            x.id === p.id
                              ? {
                                  ...x,
                                  price: Math.max(1, Number(e.target.value) || 1),
                                }
                              : x
                          )
                        )
                      }
                    />
                  </label>
                  <label>
                    Discount (%)
                    <input
                      type="number"
                      min="0"
                      max="90"
                      value={p.discountPercent}
                      onChange={(e) =>
                        setPlans?.((prev) =>
                          prev.map((x) =>
                            x.id === p.id
                              ? {
                                  ...x,
                                  discountPercent: Math.max(
                                    0,
                                    Math.min(90, Number(e.target.value) || 0)
                                  ),
                                }
                              : x
                          )
                        )
                      }
                    />
                  </label>
                </div>
              ))}
            </div>
          </section>
        )}

        {/* Service Rates */}
        {section === "rates" && (
          <section className="panel adm-table-card stack">
            <h2 className="adm-card-title">💰 Service Rates &amp; Status</h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>SERVICE</th>
                    <th>RATE (₹)</th>
                    <th>STATUS</th>
                  </tr>
                </thead>
                <tbody>
                  {tools.map((t) => (
                    <tr key={t.id}>
                      <td>
                        <strong>{t.title}</strong>
                      </td>
                      <td style={{ maxWidth: 120 }}>
                        <input
                          type="number"
                          min="0"
                          value={t.price}
                          onChange={(e) =>
                            setTools?.((prev) =>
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
                        <button
                          type="button"
                          className={
                            t.enabled === false ? "adm-act-red" : "adm-act-teal"
                          }
                          onClick={() =>
                            setTools?.((prev) =>
                              prev.map((x) =>
                                x.id === t.id
                                  ? { ...x, enabled: x.enabled === false }
                                  : x
                              )
                            )
                          }
                        >
                          {t.enabled === false ? "Disabled" : "Active"}
                        </button>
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
          <section className="panel adm-table-card stack">
            <h2 className="adm-card-title">
              🖨️ Print Orders ({orders.length})
            </h2>
            <div className="adm-table-wrap">
              <table className="adm-table">
                <thead>
                  <tr>
                    <th>TOKEN / FILE</th>
                    <th>SHOP</th>
                    <th>PAYMENT</th>
                    <th>STATUS</th>
                    <th>ACTION</th>
                  </tr>
                </thead>
                <tbody>
                  {orders.length === 0 ? (
                    <tr>
                      <td colSpan={5} className="muted">
                        Abhi koi print order nahi hai.
                      </td>
                    </tr>
                  ) : (
                    orders.map((o) => (
                      <tr key={o.id}>
                        <td>
                          <strong>
                            {o.tokenNo ? `[${o.tokenNo}] ` : ""}
                            {o.fileName}
                          </strong>
                        </td>
                        <td>{o.shopName || "-"}</td>
                        <td>{o.paymentLabel}</td>
                        <td>{o.status}</td>
                        <td>
                          <button
                            type="button"
                            className="adm-act-red"
                            onClick={() => {
                              deleteOrderFile(o.id);
                              deleteCloudPrintOrder(o.id, o.ownerPhone);
                              setOrders?.((prev) =>
                                prev.filter((x) => x.id !== o.id)
                              );
                            }}
                          >
                            Delete
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        )}

        {/* Shop & License */}
        {section === "license" && (
          <section className="panel stack">
            <h2 className="adm-card-title">⚙️ Shop &amp; License Settings</h2>
            <form
              className="sdesk-setup-grid"
              onSubmit={handleSaveLicenseSettings}
            >
              <label>
                Portal Name
                <input
                  type="text"
                  value={draftSettings?.shopName || ""}
                  onChange={(e) =>
                    setDraftSettings?.((p) => ({
                      ...p,
                      shopName: e.target.value,
                    }))
                  }
                />
              </label>
              <label>
                Admin UPI ID
                <input
                  type="text"
                  value={draftSettings?.upiId || ""}
                  onChange={(e) =>
                    setDraftSettings?.((p) => ({ ...p, upiId: e.target.value }))
                  }
                />
              </label>
              <button type="submit" className="sdesk-btn-primary">
                💾 Save Settings
              </button>
            </form>
          </section>
        )}
      </main>
    </div>
  );
}
