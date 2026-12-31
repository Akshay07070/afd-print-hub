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
  const [err, setErr] = useState("");

  const buildPhonePeUrl = (amount, note) => {
    const cleanUpi = String(activeUpiId || "").trim();
    const safeAmt = Math.max(1, Number(amount) || 1).toFixed(2);
    const params = new URLSearchParams({
      pa: cleanUpi,
      pn: "Print Desk",
      am: safeAmt,
      cu: "INR",
      tn: note,
    });
    return `phonepe://pay?${params.toString()}`;
  };

  const handleConfirmPaid = (e) => {
    e.preventDefault();
    if (!selectedPlan) return;
    setErr("");
    if (typeof onSubmitPlanRequest === "function") {
      onSubmitPlanRequest(selectedPlan, "UPI-DIRECT");
    }
    setSelectedPlan(null);
  };

  return (
    <section className="panel stack">
      <div>
        <h2>✨ Premium Plans</h2>
        <p className="muted">
          {activePlan
            ? `Active Plan: ${activePlan.name} (${activePlan.discountPercent}% off)`
            : "Plan chunein aur seedha PhonePe ya kisi bhi UPI app se payment karein."}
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
                  ? "2px solid #0f766e"
                  : "1px solid #e2e8f0",
            }}
          >
            <strong>{plan.name}</strong>
            <div style={{ fontSize: "1.35rem", fontWeight: 800 }}>
              ₹{plan.price}
            </div>
            <span className="muted">
              Tools par {plan.discountPercent}% discount + Live Shop &amp; QR Desk
            </span>
            <button
              type="button"
              className="auth-submit-btn"
              onClick={() => {
                setErr("");
                setSelectedPlan(plan);
              }}
            >
              {selectedPlan?.id === plan.id ? "Selected" : `Choose ₹${plan.price}`}
            </button>
          </div>
        ))}
      </div>

      {selectedPlan && (
        <form className="pay-upi-box" onSubmit={handleConfirmPaid}>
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
            <div style={{ display: "flex", gap: 6 }}>
              <button
                type="button"
                className="pay-copy-btn"
                onClick={onCopyUpi}
              >
                Copy UPI ID
              </button>
              <button
                type="button"
                className="adm-act-red"
                onClick={() => setSelectedPlan(null)}
              >
                Cancel
              </button>
            </div>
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
            href={buildPhonePeUrl(
              selectedPlan.price,
              `${selectedPlan.name} Plan`
            )}
            className="auth-submit-btn"
            style={{
              textDecoration: "none",
              textAlign: "center",
              background: "#5f259f",
            }}
          >
            🟣 PhonePe se Pay Karein (₹{selectedPlan.price})
          </a>

          <a
            href={buildUpiUrl(selectedPlan.price, `${selectedPlan.name} Plan`)}
            className="auth-submit-btn"
            style={{
              textDecoration: "none",
              textAlign: "center",
              background: "#1d4ed8",
            }}
          >
            UPI App Open Karein (₹{selectedPlan.price})
          </a>

          {err && <p className="error-text">{err}</p>}

          <button type="submit" className="auth-submit-btn">
            Payment Ho Gaya — Admin Approval Bhejein
          </button>
        </form>
      )}
    </section>
  );
}
