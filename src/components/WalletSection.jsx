import { useState } from "react";
import UpiPaymentCard from "./UpiPaymentCard";
import { cleanWhatsAppPhone } from "../utils/upiHelpers";

export default function WalletSection({
  user,
  shopName = "AFD Print Hub",
  topupAmount,
  setTopupAmount,
  safeTopup,
  activeUpiId,
  upiQrImage = "",
  whatsappPhone = "8007682488",
  walletLogs = [],
  onSubmitTopupRequest,
  onCopyUpi,
  onGoHome,
  pgGateway = { configured: false, mode: "sandbox" },
  rzpGateway = { configured: false, mode: "sandbox" },
  onPayWithPhonePe,
  onPayWithRazorpay,
}) {
  const [pgBusy, setPgBusy] = useState(false);
  const [pgError, setPgError] = useState("");
  const [submittedReceipt, setSubmittedReceipt] = useState(null);

  const hasRazorpay = Boolean(rzpGateway?.configured);
  const hasPhonePe = Boolean(pgGateway?.configured);
  const hasAnyGateway = hasRazorpay || hasPhonePe;
  const waNumber = cleanWhatsAppPhone(whatsappPhone, "918007682488");

  const handleGatewayPay = async () => {
    if (pgBusy) return;
    setPgError("");
    setPgBusy(true);
    try {
      if (hasRazorpay && typeof onPayWithRazorpay === "function") {
        const verified = await onPayWithRazorpay(safeTopup);
        if (verified) {
          setSubmittedReceipt({
            instant: true,
            amount: verified.amountRupees || safeTopup,
            ref: verified.paymentId || verified.orderId || "Verified",
            provider: "Razorpay",
          });
        }
        setPgBusy(false);
        return;
      }
      if (hasPhonePe && typeof onPayWithPhonePe === "function") {
        await onPayWithPhonePe(safeTopup);
        return;
      }
    } catch (err) {
      setPgError(
        err?.message ||
          "Online gateway abhi busy hai. Neeche QR Scan / Copy UPI ID se pay karein."
      );
      setPgBusy(false);
    }
  };

  const handleConfirmDirectPaid = () => {
    const refCode = `UPI-${Date.now().toString().slice(-6)}`;
    onSubmitTopupRequest?.(safeTopup, refCode);
    setSubmittedReceipt({
      instant: false,
      amount: safeTopup,
      ref: refCode,
      provider: "Direct UPI",
    });
  };

  // Dedicated Redirect / Receipt Confirmation View after payment
  if (submittedReceipt) {
    const waText = `Maine Wallet Topup ke liye ₹${submittedReceipt.amount} UPI se pay kar diya hai. Mera number: ${user.phone} (Ref: ${submittedReceipt.ref}).`;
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
            background: submittedReceipt.instant ? "#dcfce7" : "#fef3c7",
            color: submittedReceipt.instant ? "#166534" : "#92400e",
            fontSize: "0.75rem",
            fontWeight: 800,
          }}
        >
          {submittedReceipt.instant
            ? "✅ PAYMENT VERIFIED & CREDITED"
            : "✅ PAYMENT REQUEST RECEIVED"}
        </div>

        <h2 style={{ margin: 0 }}>
          {submittedReceipt.instant
            ? `₹${submittedReceipt.amount} Wallet me Add Ho Gaya!`
            : `₹${submittedReceipt.amount} Payment Confirm Ho Gaya`}
        </h2>

        <p className="muted" style={{ fontSize: "0.84rem", lineHeight: 1.55 }}>
          {submittedReceipt.instant ? (
            <>
              Aapka naya Wallet Balance: <strong>₹{user.wallet}</strong> (Ref:{" "}
              <code>{submittedReceipt.ref}</code>).
            </>
          ) : (
            <>
              Aapki payment confirmation admin queue me bhej di gayi hai (Ref:{" "}
              <code>{submittedReceipt.ref}</code>). Fast credit ke liye aap
              WhatsApp par screenshot bhej sakte hain — koi UTR daalne ki zaroorat
              nahi.
            </>
          )}
        </p>

        {!submittedReceipt.instant && (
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
            💬 WhatsApp Par Screenshot Bhejein (Fast Credit)
          </a>
        )}

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8, justifyContent: "center" }}>
          <button
            type="button"
            className="auth-submit-btn"
            style={{ flex: "1 1 160px" }}
            onClick={() => {
              setSubmittedReceipt(null);
              if (typeof onGoHome === "function") onGoHome();
            }}
          >
            🏠 Home Par Jayein
          </button>
          <button
            type="button"
            className="pay-copy-btn"
            style={{ flex: "1 1 160px" }}
            onClick={() => setSubmittedReceipt(null)}
          >
            + Aur Balance Add Karein
          </button>
        </div>
      </section>
    );
  }

  return (
    <section
      className="panel stack"
      style={{ maxWidth: 540, margin: "0 auto", gap: 14 }}
    >
      <div style={{ textAlign: "center" }}>
        <h2>💳 Wallet Balance: ₹{user.wallet}</h2>
        <p className="muted" style={{ fontSize: "0.79rem", marginTop: 3 }}>
          Amount chunein aur bina UTR ke turant online payment karein
        </p>
      </div>

      <div className="quick-amounts" style={{ justifyContent: "center" }}>
        {[50, 100, 200, 500].map((amt) => (
          <button
            key={amt}
            type="button"
            className={Number(safeTopup) === amt ? "cat-chip active" : "cat-chip"}
            onClick={() => setTopupAmount(amt)}
          >
            ₹{amt}
          </button>
        ))}
      </div>

      <label style={{ textAlign: "left" }}>
        Amount (₹ — min ₹10)
        <input
          type="number"
          min="10"
          max="100000"
          value={topupAmount}
          onChange={(e) => setTopupAmount(e.target.value)}
        />
      </label>

      {hasAnyGateway && (
        <>
          <div className="pg-gateway-box">
            <div className="pg-gateway-head">
              <span className="pg-brand-pill">
                {hasRazorpay ? "⚡ Razorpay Instant Pay" : "💜 PhonePe Business Gateway"}
              </span>
              <span
                className={`pg-mode-pill ${
                  (hasRazorpay ? rzpGateway.mode : pgGateway.mode) === "production"
                    ? "is-live"
                    : "is-sandbox"
                }`}
              >
                {(hasRazorpay ? rzpGateway.mode : pgGateway.mode) === "production"
                  ? "🟢 Live Auto-Verify"
                  : "🟡 Test Mode"}
              </span>
            </div>
            <div className="pg-methods-row">
              <span className="pg-method-chip">PhonePe</span>
              <span className="pg-method-chip">Google Pay</span>
              <span className="pg-method-chip">Paytm</span>
              <span className="pg-method-chip">Cards / NetBanking</span>
            </div>
            <button
              type="button"
              className="pg-btn-phonepe"
              disabled={pgBusy}
              onClick={handleGatewayPay}
            >
              {pgBusy
                ? "⏳ Payment Checkout khul raha hai..."
                : `⚡ Online Pay ₹${safeTopup} (Auto-Redirect & Instant Credit)`}
            </button>
            {pgError && <p className="error-text">{pgError}</p>}
          </div>
          <div className="pg-divider">Ya QR Scan / UPI ID se Pay Karein</div>
        </>
      )}

      <UpiPaymentCard
        amount={safeTopup}
        note="Wallet Topup"
        shopName={shopName}
        upiId={activeUpiId}
        upiQrImage={upiQrImage}
        onCopyUpi={onCopyUpi}
      />

      <button
        type="button"
        className="auth-submit-btn"
        onClick={handleConfirmDirectPaid}
      >
        ✅ Maine ₹{safeTopup} Pay Kar Diya — Confirm Karein
      </button>

      {walletLogs.length > 0 && (
        <div className="stack" style={{ gap: 6, textAlign: "left" }}>
          <strong style={{ fontSize: "0.84rem", color: "#03252e" }}>
            Recent Wallet Transactions
          </strong>
          {walletLogs.slice(0, 6).map((log) => (
            <div
              key={log.id}
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
                flexWrap: "wrap",
                padding: "8px 11px",
                borderRadius: 10,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
                fontSize: "0.77rem",
              }}
            >
              <span style={{ fontWeight: 600, color: "#0f172a" }}>{log.text}</span>
              <span
                style={{
                  fontWeight: 800,
                  color:
                    log.status === "Approved" || log.status === "Verified"
                      ? "#15803d"
                      : log.status === "Rejected"
                        ? "#b91c1c"
                        : "#b45309",
                }}
              >
                {log.status} • {log.time}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}