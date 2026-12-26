import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function PremiumSection({
  plans = [],
  activePlan,
  activeUpiId,
  buildUpiUrl,
  onCopyUpi,
  onSubmitPlanRequest,
}) {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [utr, setUtr] = useState("");
  const [err, setErr] = useState("");
  const [submittedMsg, setSubmittedMsg] = useState("");

  const handleConfirmUtr = (e) => {
    e.preventDefault();
    if (!selectedPlan) return;
    const cleanUtr = utr.replace(/\D/g, "");
    if (cleanUtr.length !== 12) {
      setErr("Kripya exact 12-digit numeric UTR / Ref ID daalein.");
      return;
    }
    setErr("");
    onSubmitPlanRequest(selectedPlan, cleanUtr);
    setSubmittedMsg(
      `${selectedPlan.name} (UTR: ${cleanUtr}) verification ke liye submit ho gaya.`
    );
    setUtr("");
    setSelectedPlan(null);
  };

  return (
    <div className="stack">
      <section
        className="panel"
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
        }}
      >
        <div>
          <h2 style={{ fontSize: "1.15rem", fontWeight: 800 }}>
            ✨ Premium Plans
          </h2>
          <p className="muted" style={{ marginTop: 3 }}>
            Har photo, PDF aur ID print tool par discount aur extra free trials paayein (UPI QR payment only).
          </p>
        </div>

        {activePlan && (
          <span
            style={{
              background: "#dcfce7",
              color: "#166534",
              border: "1px solid #86efac",
              borderRadius: 999,
              padding: "6px 14px",
              fontSize: "0.78rem",
              fontWeight: 800,
              whiteSpace: "nowrap",
            }}
          >
            ✓ Active: {activePlan.name} ({activePlan.discountPercent}% OFF)
          </span>
        )}
      </section>

      {submittedMsg && (
        <div className="toast-bar" style={{ marginBottom: 0 }}>
          <span>{submittedMsg}</span>
          <button type="button" onClick={() => setSubmittedMsg("")}>
            ×
          </button>
        </div>
      )}

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(250px, 1fr))",
          gap: 16,
          alignItems: "stretch",
        }}
      >
        {plans.map((plan, idx) => {
          const isFeatured =
            String(plan.badge || "").toLowerCase().includes("best") ||
            idx === 1;
          const isCurrent = activePlan?.name === plan.name;
          const isSelected = selectedPlan?.id === plan.id;
          const featureList = Array.isArray(plan.features)
            ? plan.features
            : [
                `${plan.discountPercent}% off on all utility & print tools`,
                `${plan.bonusTrials || 5} extra free tool trials`,
                "Priority QR print queue support",
              ];

          return (
            <article
              key={plan.id}
              className="panel"
              style={{
                display: "flex",
                flexDirection: "column",
                justifyContent: "space-between",
                gap: 16,
                textAlign: "left",
                border: isFeatured
                  ? "2px solid #0f766e"
                  : isSelected
                  ? "2px solid #4f46e5"
                  : "1px solid #e2e8f0",
                boxShadow: isFeatured
                  ? "0 12px 28px rgba(15, 118, 110, 0.12)"
                  : "0 2px 10px rgba(15, 23, 42, 0.04)",
              }}
            >
              <div>
                <div
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    marginBottom: 10,
                  }}
                >
                  <span
                    style={{
                      display: "inline-block",
                      borderRadius: 999,
                      padding: "3px 10px",
                      fontSize: "0.68rem",
                      fontWeight: 800,
                      letterSpacing: "0.04em",
                      background: isFeatured ? "#0f766e" : "#eef2ff",
                      color: isFeatured ? "#ffffff" : "#3730a3",
                    }}
                  >
                    {plan.badge || "Plan"}
                  </span>

                  <span
                    style={{
                      background: "#dcfce7",
                      color: "#166534",
                      borderRadius: 999,
                      padding: "2px 8px",
                      fontSize: "0.68rem",
                      fontWeight: 800,
                    }}
                  >
                    {plan.discountPercent}% OFF
                  </span>
                </div>

                <h3 style={{ fontSize: "1.08rem", fontWeight: 800 }}>
                  {plan.name}
                </h3>

                <div
                  style={{
                    display: "flex",
                    alignItems: "baseline",
                    gap: 6,
                    marginTop: 8,
                    paddingBottom: 12,
                    borderBottom: "1px solid #e2e8f0",
                  }}
                >
                  <strong style={{ fontSize: "1.65rem", color: "#0f172a" }}>
                    ₹{plan.price}
                  </strong>
                  <span className="muted" style={{ fontSize: "0.8rem" }}>
                    / {plan.validity || `${plan.days || 30} Days`}
                  </span>
                </div>

                <ul
                  style={{
                    listStyle: "none",
                    padding: 0,
                    margin: "12px 0 0",
                    display: "flex",
                    flexDirection: "column",
                    gap: 8,
                    textAlign: "left",
                  }}
                >
                  {featureList.map((feat) => (
                    <li
                      key={feat}
                      style={{
                        display: "flex",
                        alignItems: "flex-start",
                        gap: 8,
                        fontSize: "0.83rem",
                        color: "#334155",
                      }}
                    >
                      <span
                        style={{
                          color: "#0f766e",
                          fontWeight: 900,
                          flexShrink: 0,
                        }}
                      >
                        ✓
                      </span>
                      <span>{String(feat).replace(/^[✓✔]\s*/, "")}</span>
                    </li>
                  ))}
                </ul>
              </div>

              <button
                type="button"
                disabled={isCurrent}
                onClick={() => {
                  setSelectedPlan(plan);
                  setErr("");
                  setSubmittedMsg("");
                }}
                style={{
                  width: "100%",
                  border: "none",
                  borderRadius: 10,
                  padding: "11px 14px",
                  fontSize: "0.85rem",
                  fontWeight: 700,
                  cursor: isCurrent ? "default" : "pointer",
                  background: isCurrent
                    ? "#dcfce7"
                    : isFeatured
                    ? "#0f766e"
                    : "#063946",
                  color: isCurrent ? "#166534" : "#ffffff",
                }}
              >
                {isCurrent
                  ? "✓ Current Active Plan"
                  : `Pay ₹${plan.price} via UPI QR`}
              </button>
            </article>
          );
        })}
      </section>

      {selectedPlan && (
        <form className="panel pay-upi-box" onSubmit={handleConfirmUtr}>
          <div className="pay-upi-head">
            <div>
              <strong style={{ fontSize: "0.95rem" }}>
                Pay ₹{selectedPlan.price} for {selectedPlan.name}
              </strong>
              <p className="muted" style={{ fontSize: "0.78rem" }}>
                UPI ID: <strong>{activeUpiId}</strong>
              </p>
            </div>
            <div className="inline-row">
              <button
                type="button"
                className="pay-copy-btn"
                onClick={onCopyUpi}
              >
                Copy UPI ID
              </button>
              <button
                type="button"
                className="btn-red"
                onClick={() => {
                  setSelectedPlan(null);
                  setErr("");
                }}
              >
                Cancel
              </button>
            </div>
          </div>

          <div className="pay-qr-frame">
            <QRCodeSVG
              value={buildUpiUrl(selectedPlan.price, selectedPlan.name)}
              size={165}
              includeMargin
            />
          </div>

          <a
            className="upi-link"
            href={buildUpiUrl(selectedPlan.price, selectedPlan.name)}
          >
            UPI App Open Karein (₹{selectedPlan.price})
          </a>

          <label>
            12-Digit UTR / Transaction Reference ID
            <input
              type="text"
              inputMode="numeric"
              maxLength={12}
              placeholder="Payment ke baad 12-digit UTR daalein"
              value={utr}
              onChange={(e) =>
                setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))
              }
            />
          </label>

          {err && <p className="error-text">{err}</p>}

          <button type="submit" className="qrp-submit-btn">
            Submit UTR for Admin Approval
          </button>
        </form>
      )}
    </div>
  );
}
