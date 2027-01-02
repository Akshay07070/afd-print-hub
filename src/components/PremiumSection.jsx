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
  onGoHome,
  pgGateway = { configured: false, mode: "sandbox" },
  rzpGateway = { configured: false, mode: "sandbox" },
  onPayPlanWithPhonePe,
  onPayPlanWithRazorpay,
}) {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [pgBusy, setPgBusy] = useState(false);
  const [pgError, setPgError] = useState("");
  const [receipt, setReceipt] = useState(null);

  const hasRazorpay = Boolean(rzpGateway?.configured);
  const hasPhonePe = Boolean(pgGateway?.configured);
  const hasAnyGateway = hasRazorpay || hasPhonePe;
  const waNumber = cleanWhatsAppPhone(whatsappPhone, "918007682488");

  const handleGatewayPlanPay = async () => {
    if (!selectedPlan || pgBusy) return;
    setPgError("");
    setPgBusy(true);
    try {
      if (hasRazorpay && typeof onPayPlanWithRazorpay === "function") {
        const verified = await onPayPlanWithRazorpay(selectedPlan);
        if (verified) {
          setReceipt({
            instant: true,
            planName: selectedPlan.name,
            price: verified.amountRupees || selectedPlan.price,
            ref: verified.paymentId || verified.orderId || "Verified",
          });
          setSelectedPlan(null);
        }
        setPgBusy(false);
        return;
      }
      if (hasPhonePe && typeof onPayPlanWithPhonePe === "function") {
        await onPayPlanWithPhonePe(selectedPlan);
        return;
      }
    } catch (e) {
      setPgError(
        e?.message ||
          "Online gateway abhi busy hai. Neeche QR Scan / Copy UPI ID se pay karein."
      );
      setPgBusy(false);
    }
  };

  const handleConfirmDirectPlanPaid = () => {
    if (!selectedPlan) return;
    const refCode = `UPI-${Date.now().toString().slice(-6)}`;
    onSubmitPlanRequest?.(selectedPlan, refCode);
    setReceipt({
      instant: false,
      planName: selectedPlan.name,
      price: selectedPlan.price,
      ref: refCode,
    });
    setSelectedPlan(null);
  };

  if (receipt) {
    const waText = `Maine ${receipt.planName} Plan ke liye ₹${receipt.price} UPI se pay kar diya hai (Ref: ${receipt.ref}). Kripya activate kar dein.`;
    return (
      <section
        className="panel stack"
        style={{ maxWidth: 480, margin: "0 auto", textAlign: "center", gap: 14 }}
      >
        <div
          style={{
            margin: "0 auto",
            padding: "5px 14px",
            borderRadius: 999,
            background: receipt.instant ? "#dcfce7" : "#fef3c7",
            color: receipt.instant ? "#166534" : "#92400e",
            fontSize: "0.75rem",
            fontWeight: 800,
          }}
        >
          {receipt.instant
            ? "🎉 PLAN INSTANTLY ACTIVATED"
            : "✅ PLAN REQUEST CONFIRMED"}
        </div>

        <h2 style={{ margin: 0 }}>{receipt.planName}</h2>

        <p className="muted" style={{ fontSize: "0.84rem", lineHeight: 1.55 }}>
          {receipt.instant ? (
            <>
              ₹{receipt.price} payment verify ho gayi hai (Ref:{" "}
              <code>{receipt.ref}</code>). Aapka Premium Plan + 5 Bonus Trials
              abhi activate ho gaye hain!
            </>
          ) : (
            <>
              ₹{receipt.price} payment request submit ho gayi hai (Ref:{" "}
              <code>{receipt.ref}</code>). Koi UTR daalne ki zaroorat nahi —
              admin confirm karte hi plan activate ho jayega.
            </>
          )}
        </p>

        {!receipt.instant && (
          <a
            className="pay-copy-btn"
            style={{
              textDecoration: "none",
              background: "#f0fdf4",
              borderColor: "#86efac",
              color: "#166534",
              fontWeight: 800,
            }}
            href={`https://wa.me/${waNumber}?text=${encodeURIComponent(waText)}`}
            target="_blank"
            rel="noreferrer"
          >
            💬 WhatsApp Par Screenshot Bhejein (Fast Activation)
          </a>
        )}

        <button
          type="button"
          className="auth-submit-btn"
          onClick={() => {
            setReceipt(null);
            if (typeof onGoHome === "function") onGoHome();
          }}
        >
          🏠 Home Par Jayein
        </button>
      </section>
    );
  }

  return (
    <section className="panel stack">
      <div>
        <h2>✨ Premium Plans</h2>
        <p className="muted">
          {activePlan
            ? `Active Plan: ${activePlan.name} (${activePlan.discountPercent}% off)`
            : "Plan chunein aur bina UTR ke turant payment karein."}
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
                setPgError("");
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
                setPgError("");
                setSelectedPlan(null);
              }}
            >
              Cancel
            </button>
          </div>

          {hasAnyGateway && (
            <>
              <div className="pg-gateway-box">
                <div className="pg-gateway-head">
                  <span className="pg-brand-pill">
                    {hasRazorpay
                      ? "⚡ Razorpay Instant Pay"
                      : "💜 PhonePe Business Gateway"}
                  </span>
                  <span
                    className={`pg-mode-pill ${
                      (hasRazorpay ? rzpGateway.mode : pgGateway.mode) ===
                      "production"
                        ? "is-live"
                        : "is-sandbox"
                    }`}
                  >
                    {(hasRazorpay ? rzpGateway.mode : pgGateway.mode) ===
                    "production"
                      ? "🟢 Live Auto-Activate"
                      : "🟡 Test Mode"}
                  </span>
                </div>
                <button
                  type="button"
                  className="pg-btn-phonepe"
                  disabled={pgBusy}
                  onClick={handleGatewayPlanPay}
                >
                  {pgBusy
                    ? "⏳ Checkout khul raha hai..."
                    : `⚡ Pay ₹${selectedPlan.price} & Instant Activate`}
                </button>
                {pgError && <p className="error-text">{pgError}</p>}
              </div>
              <div className="pg-divider">Ya QR Scan / UPI ID se Pay Karein</div>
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

          <button
            type="button"
            className="auth-submit-btn"
            onClick={handleConfirmDirectPlanPaid}
          >
            ✅ Maine ₹{selectedPlan.price} Pay Kar Diya — Plan Confirm Karein
          </button>
        </div>
      )}
    </section>
  );
}
