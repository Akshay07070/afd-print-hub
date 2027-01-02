import { useState } from "react";
import UpiPaymentCard from "./UpiPaymentCard";
import { cleanWhatsAppPhone } from "../utils/upiHelpers";

export default function PremiumSection({
  plans = [],
  activePlan,
  shopName = "AFD Print Hub",
  activeUpiId,
  upiQrImage = "",
  whatsappPhone = "8007682488",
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

  const hasApiGateway = Boolean(pgGateway?.configured);
  const waNumber = cleanWhatsAppPhone(whatsappPhone, "918007682488");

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
          "Online gateway abhi busy hai. Neeche Direct UPI QR / Copy UPI ID se pay karein."
      );
      setPgBusy(false);
    }
  };

  return (
    <section className="panel stack">
      <div>
        <h2>✨ Premium Plans</h2>
        <p className="muted">
          {activePlan
            ? `Active Plan: ${activePlan.name} (${activePlan.discountPercent}% off)`
            : "Plan chunein, PhonePe / GPay / Paytm QR ya UPI ID se payment karein aur 12-digit UTR submit karein."}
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
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 8,
              padding: "10px 14px",
              borderRadius: 12,
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
            }}
          >
            <div style={{ fontSize: "0.88rem", color: "#0f172a" }}>
              Selected: <strong>{selectedPlan.name}</strong> —{" "}
              <strong style={{ color: "#5f259f" }}>₹{selectedPlan.price}</strong>
            </div>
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

          {hasApiGateway && (
            <>
              <div className="pg-gateway-box">
                <div className="pg-gateway-head">
                  <span className="pg-brand-pill">💜 PhonePe Business Gateway</span>
                  <span
                    className={`pg-mode-pill ${
                      pgGateway.mode === "production" ? "is-live" : "is-sandbox"
                    }`}
                  >
                    {pgGateway.mode === "production"
                      ? "🟢 Live Active"
                      : "🟡 Sandbox Test"}
                  </span>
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
                {pgError && <p className="error-text">{pgError}</p>}
              </div>
              <div className="pg-divider">Ya Direct UPI QR / Copy UPI ID se Pay Karein</div>
            </>
          )}

          <UpiPaymentCard
            amount={selectedPlan.price}
            note={`${selectedPlan.name} Plan`}
            shopName={shopName}
            upiId={activeUpiId}
            upiQrImage={upiQrImage}
            onCopyUpi={onCopyUpi}
          />

          <form className="pay-upi-box" onSubmit={handleSubmit}>
            <label style={{ width: "100%", textAlign: "left" }}>
              Payment ke baad 12-Digit UTR / Ref Number Daalein
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                placeholder="Example: 600212345678 (12 digits)"
                value={utr}
                onChange={(e) => {
                  setErr("");
                  setUtr(e.target.value.replace(/\D/g, "").slice(0, 12));
                }}
              />
            </label>

            {err && <p className="error-text">{err}</p>}

            <button type="submit" className="auth-submit-btn">
              ✅ Submit UTR for Plan Activation
            </button>

            <a
              className="pay-copy-btn"
              style={{
                textDecoration: "none",
                width: "100%",
                textAlign: "center",
                background: "#f0fdf4",
                borderColor: "#86efac",
                color: "#166534",
                fontWeight: 800,
              }}
              href={`https://wa.me/${waNumber}?text=${encodeURIComponent(
                `Maine ${selectedPlan.name} Plan ke liye ₹${selectedPlan.price} UPI se bheje hain.${
                  utr ? ` UTR: ${utr}.` : ""
                } Plan activate kijiye.`
              )}`}
              target="_blank"
              rel="noreferrer"
            >
              💬 Screenshot WhatsApp Par Bhejein
            </a>
          </form>
        </div>
      )}
    </section>
  );
}
