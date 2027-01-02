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
  walletUtr = "",
  setWalletUtr,
  walletLogs = [],
  onSubmitTopupRequest,
  onCopyUpi,
  pgGateway = { configured: false, mode: "sandbox" },
  onPayWithPhonePe,
}) {
  const [pgBusy, setPgBusy] = useState(false);
  const [pgError, setPgError] = useState("");
  const [utrErr, setUtrErr] = useState("");

  const hasApiGateway = Boolean(pgGateway?.configured);
  const waNumber = cleanWhatsAppPhone(whatsappPhone, "918007682488");
  const message = `Maine ₹${safeTopup} UPI se bheje hain. Mera number: ${user.phone}.${
    walletUtr ? ` UTR: ${walletUtr}.` : ""
  } Payment screenshot bhej raha hoon.`;

  const handlePhonePeClick = async () => {
    if (pgBusy || typeof onPayWithPhonePe !== "function") return;
    setPgError("");
    setPgBusy(true);
    try {
      await onPayWithPhonePe(safeTopup);
    } catch (err) {
      setPgError(
        err?.message ||
          "Online gateway abhi busy hai. Neeche Direct UPI QR / Copy UPI ID se pay karein."
      );
      setPgBusy(false);
    }
  };

  const handleManualUtrSubmit = (e) => {
    e.preventDefault();
    const cleanUtr = String(walletUtr || "").replace(/\D/g, "");
    if (cleanUtr.length !== 12) {
      setUtrErr("Kripya exact 12-digit numeric UTR / Ref number daalein.");
      return;
    }
    setUtrErr("");
    onSubmitTopupRequest?.(safeTopup, cleanUtr);
  };

  return (
    <section
      className="panel stack"
      style={{ maxWidth: 540, margin: "0 auto", gap: 14 }}
    >
      <div style={{ textAlign: "center" }}>
        <h2>💳 Wallet Balance: ₹{user.wallet}</h2>
        <p className="muted" style={{ fontSize: "0.79rem", marginTop: 3 }}>
          Amount chunein, PhonePe / GPay / Paytm se QR scan ya UPI ID copy karke pay karein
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

      {/* Only show API Gateway checkout when PhonePe PG API keys are active on server */}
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
              onClick={handlePhonePeClick}
            >
              {pgBusy
                ? "⏳ PhonePe Checkout khul raha hai..."
                : `⚡ PhonePe Gateway se ₹${safeTopup} Add Karein (Instant)`}
            </button>
            {pgError && <p className="error-text">{pgError}</p>}
          </div>
          <div className="pg-divider">Ya Direct UPI QR / Copy UPI ID se Pay Karein</div>
        </>
      )}

      {/* Primary Zero-API-Key Direct UPI & Official Business QR Payment Card */}
      <UpiPaymentCard
        amount={safeTopup}
        note="Wallet Topup"
        shopName={shopName}
        upiId={activeUpiId}
        upiQrImage={upiQrImage}
        onCopyUpi={onCopyUpi}
      />

      {/* Step 2: 12-Digit UTR Submission + WhatsApp Receipt */}
      <div className="pay-upi-box" style={{ gap: 10 }}>
        {typeof onSubmitTopupRequest === "function" && (
          <form
            onSubmit={handleManualUtrSubmit}
            className="stack"
            style={{ width: "100%", textAlign: "left" }}
          >
            <label>
              Payment ke baad 12-Digit UTR / Ref Number Daalein
              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                placeholder="Example: 600212345678 (12 digits)"
                value={walletUtr}
                onChange={(e) => {
                  setUtrErr("");
                  setWalletUtr?.(e.target.value.replace(/\D/g, "").slice(0, 12));
                }}
              />
            </label>
            {utrErr && <p className="error-text">{utrErr}</p>}
            <button type="submit" className="auth-submit-btn">
              ✅ ₹{safeTopup} Payment Confirm / UTR Submit Karein
            </button>
          </form>
        )}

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
          href={`https://wa.me/${waNumber}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
        >
          💬 Payment Screenshot WhatsApp Par Bhejein
        </a>
      </div>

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