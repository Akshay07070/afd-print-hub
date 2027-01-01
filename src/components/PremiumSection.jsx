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

  return (
    <section className="panel stack">
      <div>
        <h2>✨ Premium Plans</h2>
        <p className="muted">
          {activePlan
            ? `Active Plan: ${activePlan.name} (${activePlan.discountPercent}% off)`
            : "Plan chunein, UPI QR se payment karein aur 12-digit UTR number submit karein."}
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
                setUtr("");
                setSelectedPlan(plan);
              }}
            >
              {selectedPlan?.id === plan.id ? "Selected" : `Choose ₹${plan.price}`}
            </button>
          </div>
        ))}
      </div>

      {selectedPlan && (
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
                onClick={() => {
                  setErr("");
                  setUtr("");
                  setSelectedPlan(null);
                }}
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
            href={buildUpiUrl(selectedPlan.price, `${selectedPlan.name} Plan`)}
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
    </section>
  );
}
