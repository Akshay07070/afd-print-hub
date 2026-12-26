import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";

export default function WalletSection({
  user,
  topupAmount,
  setTopupAmount,
  safeTopup,
  activeUpiId,
  buildUpiUrl,
  walletUtr,
  setWalletUtr,
  walletLogs,
  onSubmitTopupRequest,
  onCopyUpi,
}) {
  const [showQr, setShowQr] = useState(false);
  const [utrErr, setUtrErr] = useState("");
  const upiUrl = buildUpiUrl(safeTopup, "Wallet Topup");

  const handleRequestSubmit = (e) => {
    e.preventDefault();
    const digits = walletUtr.replace(/\D/g, "");
    if (digits.length !== 12) {
      setUtrErr("Kripya exact 12-digit numeric UTR / Transaction Ref ID daalein.");
      return;
    }
    setUtrErr("");
    onSubmitTopupRequest(safeTopup, digits);
    setShowQr(false);
  };

  return (
    <section className="two-col">
      <div className="panel">
        <h2>My Wallet Balance: ₹{user.wallet}</h2>
        <p className="muted mt-6">
          Amount chunein, UPI QR scan karein aur 12-digit UTR submit karein. Admin verify karte hi balance add hoga.
        </p>

        <div className="quick-amounts mt-12">
          {[50, 100, 200, 500].map((amt) => (
            <button
              key={amt}
              type="button"
              className={Number(safeTopup) === amt ? "cat-chip active" : "cat-chip"}
              onClick={() => {
                setTopupAmount(amt);
                setUtrErr("");
              }}
            >
              ₹{amt}
            </button>
          ))}
        </div>

        <div className="inline-row mt-12">
          <input
            type="number"
            min="10"
            value={topupAmount}
            onChange={(e) => {
              setTopupAmount(e.target.value);
              setUtrErr("");
            }}
          />
          <button
            type="button"
            className="btn-dark"
            onClick={() => {
              setShowQr(true);
              setUtrErr("");
            }}
          >
            Show UPI QR to Pay
          </button>
        </div>

        {showQr && (
          <form className="pay-upi-box mt-12" onSubmit={handleRequestSubmit}>
            <div className="pay-upi-head">
              <strong>Scan &amp; Pay ₹{safeTopup.toFixed(2)}</strong>
              <button type="button" className="pay-copy-btn" onClick={onCopyUpi}>
                Copy UPI ID
              </button>
            </div>
            <p className="muted">
              UPI ID: <strong>{activeUpiId}</strong>
            </p>
            <div className="pay-qr-frame">
              <QRCodeSVG value={upiUrl} size={170} includeMargin />
            </div>
            <a className="upi-link" href={upiUrl}>
              UPI App Open Karein (₹{safeTopup})
            </a>
            <input
              type="text"
              inputMode="numeric"
              maxLength={12}
              placeholder="12-digit numeric UTR / Ref ID daalein"
              value={walletUtr}
              onChange={(e) => {
                setWalletUtr(e.target.value.replace(/\D/g, "").slice(0, 12));
                setUtrErr("");
              }}
            />
            {utrErr && <p className="error-text">{utrErr}</p>}
            <button type="submit" className="btn-dark">
              Submit Payment Request
            </button>
          </form>
        )}
      </div>

      <div className="panel">
        <h2>Recent Wallet Activity</h2>
        {walletLogs.length === 0 ? (
          <p className="muted mt-12">Abhi koi transaction nahi hua hai.</p>
        ) : (
          <div className="stack mt-12">
            {walletLogs.map((l) => (
              <div key={l.id} className="list-card">
                <div>
                  <div>{l.text}</div>
                  <small className="muted">{l.time}</small>
                </div>
                {l.status && (
                  <span
                    className={
                      l.status === "Pending Verification"
                        ? "status-badge pending"
                        : l.status === "Rejected"
                        ? "status-badge rejected"
                        : "status-badge approved"
                    }
                  >
                    {l.status}
                  </span>
                )}
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  );
}
