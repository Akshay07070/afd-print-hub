import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function PremiumSection({
  plans = [],
  activePlan,
  activeUpiId,
  buildUpiUrl,
  onCopyUpi,
  onSubmitPlanRequest,
  pgGateway = { configured: false, mode: "sandbox" },
  onPayPlanWithPhonePe,
}) {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [utr, setUtr] = useState("");
  const [err, setErr] = useState("");
  const [pgBusy, setPgBusy] = useState(false);
  const [pgError, setPgError] = useState("");
  const [showManualUpi, setShowManualUpi] = useState(false);

  const handleSubmit = (e) => {
    e.preventDefault();
    if (!selectedPlan) return;
    const cleanUtr = utr.replace(/\D/g, "");
    if (cleanUtr.length !== 12) {
      setErr("Kripya exact 12-digit numeric UTR / Ref number daalein.");
      return;
    }
    setErr("");
    if (typeof onSubmitPlanRequest === "function") {
      onSubmitPlanRequest(selectedPlan, cleanUtr);
    }
    setUtr("");
    setSelectedPlan(null);
  };

  const handlePhonePePlanPay = async () => {
    if (!selectedPlan || pgBusy || typeof onPayPlanWithPhonePe !== "function") {
      return;
    }
    setPgError("");
    setPgBusy(true);
    try {
      await onPayPlanWithPhonePe(selectedPlan);
    } catch (e) {
      setPgError(
        e?.message ||
          "PhonePe Gateway abhi active nahi hai. Neeche Manual UPI QR + UTR use karein."
      );
      setShowManualUpi(true);
      setPgBusy(false);
    }
  };

  const modeClass = pgGateway?.configured
    ? pgGateway.mode === "production"
      ? "is-live"
      : "is-sandbox"
    : "is-setup";
  const modeLabel = pgGateway?.configured
    ? pgGateway.mode === "production"
      ? "🟢 Live Active"
      : "🟡 Sandbox Test Mode"
    : "⚙️ Keys Pending (UPI Fallback)";

  return (
    <section className="panel stack">
      <div>
        <h2>✨ Premium Plans</h2>
        <p className="muted">
          {activePlan
            ? `Active Plan: ${activePlan.name} (${activePlan.discountPercent}% off)`
            : "Plan chunein aur PhonePe Payment Gateway se turant activate karein (ya Manual UPI QR + UTR use karein)."}
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
        }}
      >
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="panel stack"
            style={{
              border:
                selectedPlan?.id === plan.id
                  ? "2px solid #5f259f"
                  : "1px solid #e2e8f0",
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 6,
              }}
            >
              <strong>{plan.name}</strong>
              {plan.badge && (
                <span className="pg-method-chip">{plan.badge}</span>
              )}
            </div>
            <div style={{ fontSize: "1.35rem", fontWeight: 800 }}>
              ₹{plan.price}
              {plan.validity ? (
                <span
                  className="muted"
                  style={{ fontSize: "0.75rem", fontWeight: 600 }}
                >
                  {" "}
                  / {plan.validity}
                </span>
              ) : null}
            </div>
            <span className="muted">
              Tools par {plan.discountPercent}% discount + Live Shop &amp; QR Desk +
              5 Bonus Trials
            </span>
            <button
              type="button"
              className="auth-submit-btn"
              onClick={() => {
                setErr("");
                setPgError("");
                setUtr("");
                setShowManualUpi(!pgGateway?.configured);
                setSelectedPlan(plan);
              }}
            >
              {selectedPlan?.id === plan.id ? "Selected" : `Choose ₹${plan.price}`}
            </button>
          </div>
        ))}
      </div>

      {selectedPlan && (
        <div className="stack" style={{ gap: 12 }}>
          {/* Primary PhonePe Instant Plan Activation */}
          <div className="pg-gateway-box">
            <div className="pg-gateway-head">
              <span className="pg-brand-pill">💜 PhonePe Business Gateway</span>
              <div style={{ display: "flex", alignItems: "center", gap: 6 }}>
                <span className={`pg-mode-pill ${modeClass}`}>{modeLabel}</span>
                <button
                  type="button"
                  className="adm-act-red"
                  onClick={() => {
                    setErr("");
                    setPgError("");
                    setUtr("");
                    setSelectedPlan(null);
                  }}
                >
                  Cancel
                </button>
              </div>
            </div>

            <div style={{ fontSize: "0.86rem", color: "#0f172a" }}>
              <strong>
                {selectedPlan.name} — ₹{selectedPlan.price}
              </strong>{" "}
              ({selectedPlan.discountPercent}% Off + 5 Bonus Trials)
            </div>

            <div className="pg-methods-row">
              <span className="pg-method-chip">UPI</span>
              <span className="pg-method-chip">PhonePe</span>
              <span className="pg-method-chip">GPay / Paytm</span>
              <span className="pg-method-chip">Cards / NetBanking</span>
            </div>

            <button
              type="button"
              className="pg-btn-phonepe"
              disabled={pgBusy}
              onClick={handlePhonePePlanPay}
            >
              {pgBusy
                ? "⏳ PhonePe Checkout khul raha hai..."
                : `⚡ PhonePe se ₹${selectedPlan.price} Pay & Instant Activate`}
            </button>

            <p className="muted" style={{ fontSize: "0.73rem" }}>
              Online payment complete hote hi aapka plan automatically activate ho
              jayega.
            </p>
            {pgError && <p className="error-text">{pgError}</p>}
          </div>

          <div className="pg-divider">Ya Manual UPI QR + 12-Digit UTR</div>

          <button
            type="button"
            className="pay-copy-btn"
            onClick={() => setShowManualUpi((prev) => !prev)}
          >
            {showManualUpi
              ? "▲ Manual UPI QR Chhupayein"
              : "▼ Manual UPI QR + UTR se Pay Karein (Admin Approval)"}
          </button>

          {showManualUpi && (
            <form className="pay-upi-box" onSubmit={handleSubmit}>
              <div
                style={{
                  width: "100%",
                  display: "flex",
                  flexWrap: "wrap",
                  alignItems: "center",
                  justifyContent: "space-between",
                  gap: 8,
                }}
              >
                <div>
                  <strong>
                    Pay ₹{selectedPlan.price} for {selectedPlan.name}
                  </strong>
                  <div className="muted">UPI ID: {activeUpiId}</div>
                </div>
                <button
                  type="button"
                  className="pay-copy-btn"
                  onClick={onCopyUpi}
                >
                  Copy UPI ID
                </button>
              </div>

              <div className="pay-qr-frame">
                <QRCodeSVG
                  value={buildUpiUrl(
                    selectedPlan.price,
                    `${selectedPlan.name} Plan`
                  )}
                  size={156}
                  includeMargin
                />
              </div>

              <a
                href={buildUpiUrl(
                  selectedPlan.price,
                  `${selectedPlan.name} Plan`
                )}
                className="upi-link"
              >
                UPI App se Pay Karein (₹{selectedPlan.price})
              </a>

              <label style={{ width: "100%" }}>
                12-Digit UTR / Ref Number
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12 digit UTR daalein"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.replace(/\D/g, ""))}
                />
              </label>

              {err && <p className="error-text">{err}</p>}

              <button type="submit" className="auth-submit-btn">
                Submit UTR for Admin Approval
              </button>
            </form>
          )}
        </div>
      )}
    </section>
  );
}
