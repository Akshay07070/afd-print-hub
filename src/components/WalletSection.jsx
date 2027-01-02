import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

const ADMIN_WHATSAPP = "918007682488";

export default function WalletSection({
  user,
  topupAmount,
  setTopupAmount,
  safeTopup,
  activeUpiId,
  buildUpiUrl,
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
  const [showManualUpi, setShowManualUpi] = useState(!pgGateway?.configured);

  const upiUrl = buildUpiUrl(safeTopup, "Wallet Topup");
  const message = `Maine ₹${safeTopup} UPI se bheje hain. Mera number: ${user.phone}. Payment screenshot bhej raha hoon.`;

  const handlePhonePeClick = async () => {
    if (pgBusy || typeof onPayWithPhonePe !== "function") return;
    setPgError("");
    setPgBusy(true);
    try {
      await onPayWithPhonePe(safeTopup);
    } catch (err) {
      setPgError(
        err?.message ||
          "PhonePe Gateway abhi active nahi hai. Neeche Manual UPI QR se pay karein."
      );
      setShowManualUpi(true);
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
    <section
      className="panel stack"
      style={{ maxWidth: 540, margin: "0 auto", gap: 14 }}
    >
      <div style={{ textAlign: "center" }}>
        <h2>💳 Wallet Balance: ₹{user.wallet}</h2>
        <p className="muted" style={{ fontSize: "0.79rem", marginTop: 3 }}>
          PhonePe Gateway se turant online balance add karein (UPI, GPay, Paytm, Cards)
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

      {/* Primary PhonePe Business Payment Gateway Card */}
      <div className="pg-gateway-box">
        <div className="pg-gateway-head">
          <span className="pg-brand-pill">💜 PhonePe Business Gateway</span>
          <span className={`pg-mode-pill ${modeClass}`}>{modeLabel}</span>
        </div>

        <div className="pg-methods-row">
          <span className="pg-method-chip">UPI</span>
          <span className="pg-method-chip">PhonePe</span>
          <span className="pg-method-chip">Google Pay</span>
          <span className="pg-method-chip">Paytm</span>
          <span className="pg-method-chip">Debit / Credit Card</span>
          <span className="pg-method-chip">NetBanking</span>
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

        <p className="muted" style={{ fontSize: "0.73rem", lineHeight: 1.45 }}>
          Payment verify hote hi ₹{safeTopup} aapke wallet me automatically credit ho
          jayega (bina UTR ya admin approval wait kiye).
        </p>

        {pgError && <p className="error-text">{pgError}</p>}
      </div>

      <div className="pg-divider">Ya Manual UPI QR / UTR Fallback</div>

      <button
        type="button"
        className="pay-copy-btn"
        style={{ width: "100%" }}
        onClick={() => setShowManualUpi((prev) => !prev)}
      >
        {showManualUpi
          ? "▲ Manual UPI QR Options Chhupayein"
          : "▼ Manual UPI QR / WhatsApp se Pay Karein"}
      </button>

      {showManualUpi && (
        <div className="pay-upi-box" style={{ textAlign: "center" }}>
          <p className="muted" style={{ fontSize: "0.76rem" }}>
            Computer par ho to phone se QR scan karein ya UPI App se pay karein
          </p>
          <div className="pay-qr-frame">
            <QRCodeSVG value={upiUrl} size={165} includeMargin />
          </div>
          <p className="muted" style={{ fontSize: "0.78rem" }}>
            UPI ID: <strong>{activeUpiId}</strong>
          </p>
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              justifyContent: "center",
              gap: 8,
            }}
          >
            <a className="upi-link" href={upiUrl}>
              📱 UPI App se ₹{safeTopup} Pay Karein
            </a>
            {typeof onCopyUpi === "function" && (
              <button type="button" className="pay-copy-btn" onClick={onCopyUpi}>
                Copy UPI ID
              </button>
            )}
          </div>

          {typeof onSubmitTopupRequest === "function" && (
            <form
              onSubmit={handleManualUtrSubmit}
              className="stack"
              style={{ width: "100%", textAlign: "left", marginTop: 8 }}
            >
              <label>
                12-Digit UTR / Ref Number (Manual Approval)
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12-digit UTR number daalein"
                  value={walletUtr}
                  onChange={(e) =>
                    setWalletUtr?.(e.target.value.replace(/\D/g, "").slice(0, 12))
                  }
                />
              </label>
              {utrErr && <p className="error-text">{utrErr}</p>}
              <button type="submit" className="auth-submit-btn">
                Submit UTR for Verification
              </button>
            </form>
          )}

          <a
            className="pay-copy-btn"
            style={{ textDecoration: "none", marginTop: 4 }}
            href={`https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(
              message
            )}`}
            target="_blank"
            rel="noreferrer"
          >
            💬 Payment Screenshot WhatsApp Par Bhejein
          </a>
        </div>
      )}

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