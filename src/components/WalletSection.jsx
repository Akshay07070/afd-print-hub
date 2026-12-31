import { QRCodeSVG } from "qrcode.react";

const ADMIN_WHATSAPP = "918007682488";

export default function WalletSection({
  user,
  topupAmount,
  setTopupAmount,
  safeTopup,
  activeUpiId,
  buildUpiUrl,
}) {
  const upiUrl = buildUpiUrl(safeTopup, "Wallet Topup");
  const message = `Maine ₹${safeTopup} UPI se bheje hain. Mera number: ${user.phone}. Payment screenshot bhej raha hoon.`;

  return (
    <section className="panel" style={{ maxWidth: 480, margin: "0 auto", textAlign: "center" }}>
      <h2>Wallet Balance: ₹{user.wallet}</h2>

      <div className="quick-amounts mt-12">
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

      <input
        className="mt-12"
        type="number"
        min="10"
        value={topupAmount}
        onChange={(e) => setTopupAmount(e.target.value)}
      />

      <p className="mt-12">
        <a className="upi-link" href={upiUrl}>📱 UPI App se ₹{safeTopup} Pay karein</a>
      </p>
      <p className="muted mt-12">Computer par ho to phone se QR scan karein</p>
      <QRCodeSVG value={upiUrl} size={180} includeMargin />
      <p className="muted">UPI ID: <strong>{activeUpiId}</strong></p>

      <p className="mt-12">
        <a
          className="upi-link"
          href={`https://wa.me/${ADMIN_WHATSAPP}?text=${encodeURIComponent(message)}`}
          target="_blank"
          rel="noreferrer"
        >
          Payment ke baad WhatsApp par batayein
        </a>
      </p>
    </section>
  );
}