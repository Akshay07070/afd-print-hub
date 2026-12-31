import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

const WALLET_OPTIONS = [
  { id: "phonepe_w", name: "PhonePe Wallet", badge: "पे", color: "#5f259f", scheme: "phonepe" },
  { id: "paytm_w", name: "Paytm Payments Bank Wallet", badge: "P", color: "#00baf2", scheme: "paytm" },
  { id: "amazon_w", name: "Amazon Pay Balance", badge: "pay", color: "#232f3e", scheme: "upi" },
  { id: "airtel_w", name: "Airtel Payments Bank Wallet", badge: "A", color: "#e40000", scheme: "upi" },
  { id: "mobikwik_w", name: "Mobikwik Wallet", badge: "M", color: "#0072bc", scheme: "upi" },
];

export default function PremiumSection({
  plans = [],
  activePlan,
  activeUpiId,
  buildUpiUrl,
  onCopyUpi,
  onSubmitPlanRequest,
}) {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [method, setMethod] = useState("phonepe");
  const [showQr, setShowQr] = useState(false);

  const buildAppPayUrl = (scheme, amount, note) => {
    const cleanUpi = String(activeUpiId || "").trim();
    const safeAmt = Math.max(1, Number(amount) || 1).toFixed(2);
    const qs = new URLSearchParams({
      pa: cleanUpi,
      pn: "Print Desk",
      am: safeAmt,
      cu: "INR",
      tn: note,
    }).toString();

    if (scheme === "phonepe") return `phonepe://pay?${qs}`;
    if (scheme === "gpay") return `tez://upi/pay?${qs}`;
    if (scheme === "paytm") return `paytmmp://pay?${qs}`;
    return typeof buildUpiUrl === "function"
      ? buildUpiUrl(amount, note)
      : `upi://pay?${qs}`;
  };

  const activeScheme =
    method === "phonepe" || method === "phonepe_w"
      ? "phonepe"
      : method === "gpay"
      ? "gpay"
      : method === "paytm_w"
      ? "paytm"
      : "upi";

  const handleConfirmPaid = () => {
    if (!selectedPlan) return;
    if (typeof onSubmitPlanRequest === "function") {
      onSubmitPlanRequest(selectedPlan, `UPI-${method.toUpperCase()}`);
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
            : "Plan chunein aur GPay, PhonePe, UPI ya Wallet se seedha payment karein."}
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
                setSelectedPlan(plan);
                setShowQr(false);
              }}
            >
              {selectedPlan?.id === plan.id ? "Selected" : `Choose ₹${plan.price}`}
            </button>
          </div>
        ))}
      </div>

      {selectedPlan && (
        <div
          style={{
            maxWidth: 460,
            width: "100%",
            margin: "6px auto 0",
            borderRadius: 16,
            overflow: "hidden",
            border: "1px solid #d1d5db",
            background: "#f3f4f6",
          }}
        >
          {/* Top Checkout Header */}
          <div
            style={{
              background: "#063b27",
              color: "#ffffff",
              padding: "14px 16px",
              display: "flex",
              alignItems: "center",
              justifyContent: "space-between",
              gap: 10,
            }}
          >
            <strong style={{ fontSize: "0.96rem" }}>← Payment Methods</strong>
            <button
              type="button"
              onClick={() => setSelectedPlan(null)}
              style={{
                border: "1px solid rgba(255,255,255,0.35)",
                background: "transparent",
                color: "#ffffff",
                borderRadius: 8,
                padding: "4px 10px",
                fontSize: "0.74rem",
                fontWeight: 700,
              }}
            >
              Close
            </button>
          </div>

          {/* Amount Strip */}
          <div
            style={{
              background: "#ffffff",
              padding: "10px 16px",
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              borderBottom: "1px solid #e5e7eb",
            }}
          >
            <div>
              <div style={{ fontSize: "0.75rem", color: "#64748b" }}>
                {selectedPlan.name}
              </div>
              <div style={{ fontSize: "0.72rem", color: "#475569" }}>
                UPI: {activeUpiId}
              </div>
            </div>
            <div style={{ textAlign: "right" }}>
              <div style={{ fontSize: "0.7rem", color: "#64748b" }}>Amount</div>
              <strong style={{ fontSize: "1.08rem", color: "#0f172a" }}>
                ₹{selectedPlan.price}
              </strong>
            </div>
          </div>

          <div style={{ padding: 14, display: "flex", flexDirection: "column", gap: 12 }}>
            {/* UPI Section */}
            <div>
              <div
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "#334155",
                  marginBottom: 8,
                }}
              >
                UPI
              </div>
              <div
                style={{
                  background: "#ffffff",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  padding: 12,
                  display: "flex",
                  flexDirection: "column",
                  gap: 12,
                }}
              >
                <button
                  type="button"
                  onClick={() => setMethod("any_upi")}
                  style={{
                    border: "none",
                    background: "transparent",
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    textAlign: "left",
                    gap: 10,
                  }}
                >
                  <div>
                    <strong style={{ fontSize: "0.88rem", color: "#0f172a" }}>
                      Pay by Any UPI app
                    </strong>
                    <div style={{ fontSize: "0.73rem", color: "#64748b" }}>
                      Use any UPI app on your phone to pay
                    </div>
                  </div>
                  <input
                    type="radio"
                    name="pg_method"
                    checked={method === "any_upi"}
                    onChange={() => setMethod("any_upi")}
                    style={{ width: 18, height: 18, minHeight: 18 }}
                  />
                </button>

                <div style={{ display: "flex", gap: 12, flexWrap: "wrap" }}>
                  <button
                    type="button"
                    onClick={() => setMethod("gpay")}
                    style={{
                      border:
                        method === "gpay"
                          ? "2px solid #1a73e8"
                          : "1px solid #e2e8f0",
                      background: "#ffffff",
                      borderRadius: 12,
                      padding: "8px 14px",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      color: "#1f2937",
                    }}
                  >
                    GPay
                  </button>
                  <button
                    type="button"
                    onClick={() => setMethod("phonepe")}
                    style={{
                      border:
                        method === "phonepe"
                          ? "2px solid #5f259f"
                          : "1px solid #e2e8f0",
                      background: "#ffffff",
                      borderRadius: 12,
                      padding: "8px 14px",
                      fontSize: "0.78rem",
                      fontWeight: 800,
                      color: "#5f259f",
                    }}
                  >
                    पे PhonePe
                  </button>
                  <button
                    type="button"
                    onClick={() => setShowQr((v) => !v)}
                    style={{
                      border: "1px solid #e2e8f0",
                      background: "#f8fafc",
                      borderRadius: 12,
                      padding: "8px 12px",
                      fontSize: "0.76rem",
                      fontWeight: 700,
                      color: "#0f766e",
                    }}
                  >
                    {showQr ? "Hide QR" : "Show QR"}
                  </button>
                  <button
                    type="button"
                    onClick={onCopyUpi}
                    style={{
                      border: "1px solid #e2e8f0",
                      background: "#f8fafc",
                      borderRadius: 12,
                      padding: "8px 12px",
                      fontSize: "0.76rem",
                      fontWeight: 700,
                      color: "#334155",
                    }}
                  >
                    Copy UPI
                  </button>
                </div>

                {showQr && (
                  <div style={{ alignSelf: "center", padding: 6 }}>
                    <QRCodeSVG
                      value={buildAppPayUrl(
                        "upi",
                        selectedPlan.price,
                        `${selectedPlan.name} Plan`
                      )}
                      size={150}
                      includeMargin
                    />
                  </div>
                )}
              </div>
            </div>

            {/* Wallets Section (via UPI app link) */}
            <div>
              <div
                style={{
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  color: "#334155",
                  marginBottom: 8,
                }}
              >
                Wallets (UPI App)
              </div>
              <div
                style={{
                  background: "#ffffff",
                  borderRadius: 12,
                  border: "1px solid #e5e7eb",
                  overflow: "hidden",
                }}
              >
                {WALLET_OPTIONS.map((w, idx) => (
                  <button
                    key={w.id}
                    type="button"
                    onClick={() => setMethod(w.id)}
                    style={{
                      width: "100%",
                      border: "none",
                      borderTop: idx === 0 ? "none" : "1px solid #f1f5f9",
                      background: "#ffffff",
                      padding: "11px 12px",
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 10,
                      textAlign: "left",
                    }}
                  >
                    <span style={{ display: "flex", alignItems: "center", gap: 10 }}>
                      <span
                        style={{
                          width: 28,
                          height: 28,
                          borderRadius: 8,
                          background: w.color,
                          color: "#ffffff",
                          display: "inline-flex",
                          alignItems: "center",
                          justifyContent: "center",
                          fontSize: "0.72rem",
                          fontWeight: 800,
                        }}
                      >
                        {w.badge}
                      </span>
                      <span style={{ fontSize: "0.84rem", color: "#0f172a" }}>
                        {w.name}
                      </span>
                    </span>
                    <input
                      type="radio"
                      name="pg_method"
                      checked={method === w.id}
                      onChange={() => setMethod(w.id)}
                      style={{ width: 18, height: 18, minHeight: 18 }}
                    />
                  </button>
                ))}
              </div>
            </div>

            <a
              href={buildAppPayUrl(
                activeScheme,
                selectedPlan.price,
                `${selectedPlan.name} Plan`
              )}
              className="auth-submit-btn"
              style={{
                textDecoration: "none",
                textAlign: "center",
                background:
                  activeScheme === "phonepe"
                    ? "#5f259f"
                    : activeScheme === "gpay"
                    ? "#1a73e8"
                    : "#063b27",
              }}
            >
              Pay ₹{selectedPlan.price} Now
            </a>

            <button
              type="button"
              className="pay-copy-btn"
              style={{ width: "100%", minHeight: 40 }}
              onClick={handleConfirmPaid}
            >
              Payment Ho Gaya — Request Bhejein
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
