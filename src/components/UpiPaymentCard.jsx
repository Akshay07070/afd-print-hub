import { useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  buildSafeUpiUrl,
  downloadUpiQrPng,
  isValidUpiId,
} from "../utils/upiHelpers";

export default function UpiPaymentCard({
  amount = 0,
  note = "Payment",
  shopName = "AFD Print Hub",
  upiId = "",
  upiQrImage = "",
  onCopyUpi,
  compact = false,
}) {
  const qrWrapRef = useRef(null);
  const [copied, setCopied] = useState(false);
  const [savingQr, setSavingQr] = useState(false);
  const [savedMsg, setSavedMsg] = useState("");

  const cleanAmount = Math.max(1, Number(amount) || 1);
  const cleanVpa = String(upiId || "").trim();
  const hasValidUpi = isValidUpiId(cleanVpa);
  const hasCustomQr = Boolean(String(upiQrImage || "").trim());
  const isReady = hasValidUpi || hasCustomQr;

  // Dynamic UPI QR (with clean sanitized pn/tn, zero '&' bugs)
  const upiIntentUrl = hasValidUpi
    ? buildSafeUpiUrl({
        upiId: cleanVpa,
        payeeName: shopName,
        amount: cleanAmount,
        note,
        includeAmount: true,
      })
    : "";

  const handleCopy = () => {
    if (!hasValidUpi) return;
    navigator.clipboard?.writeText(cleanVpa).catch(() => {});
    if (typeof onCopyUpi === "function") onCopyUpi();
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleDownloadQr = async () => {
    if (savingQr || !isReady) return;
    setSavingQr(true);
    setSavedMsg("");
    try {
      const svgEl = qrWrapRef.current?.querySelector("svg") || null;
      const ok = await downloadUpiQrPng({
        svgElement: svgEl,
        customImageSrc: hasCustomQr ? upiQrImage : "",
        shopName,
        upiId: hasValidUpi ? cleanVpa : "",
        amount: cleanAmount,
        filename: `afd-pay-${cleanAmount}.png`,
      });
      if (ok) {
        setSavedMsg("✅ QR Gallery me save ho gaya! Ab PhonePe/GPay me Scan from Gallery karein.");
      }
    } catch {
      setSavedMsg("QR save nahi ho paya — screen se direct scan ya UPI ID copy karein.");
    } finally {
      setSavingQr(false);
    }
  };

  if (!isReady) {
    return (
      <div
        className="pg-status-banner is-pending"
        style={{ flexDirection: "column", alignItems: "flex-start", gap: 6 }}
      >
        <strong>⚠️ Shop Owner UPI ID / Business QR Set Nahi Hai</strong>
        <span style={{ fontSize: "0.78rem", fontWeight: 600, lineHeight: 1.5 }}>
          Abhi default placeholder (<code>{cleanVpa || "empty"}</code>) laga hai,
          isliye PhonePe / GPay app me <em>&quot;Something went wrong&quot;</em> error
          aata hai. Admin Panel (<code>/admin</code>) → <strong>⚙️ Settings</strong>{" "}
          me apni asli UPI ID ya <strong>PhonePe Business QR photo</strong> save
          karein.
        </span>
      </div>
    );
  }

  return (
    <div
      className="pg-gateway-box"
      style={{
        padding: compact ? 13 : 16,
        gap: compact ? 10 : 12,
        textAlign: "center",
      }}
    >
      <div className="pg-gateway-head">
        <span className="pg-brand-pill">💜 PhonePe / UPI Direct Pay</span>
        <span className="pg-mode-pill is-live">₹{cleanAmount} • Zero Fee</span>
      </div>

      <div className="pg-methods-row" style={{ justifyContent: "center" }}>
        <span className="pg-method-chip">PhonePe</span>
        <span className="pg-method-chip">Google Pay</span>
        <span className="pg-method-chip">Paytm</span>
        <span className="pg-method-chip">BHIM UPI</span>
      </div>

      <div
        ref={qrWrapRef}
        className="pay-qr-frame"
        style={{
          margin: "0 auto",
          padding: 10,
          background: "#ffffff",
          borderRadius: 14,
          border: "1.5px solid #d8b4fe",
          display: "inline-flex",
          flexDirection: "column",
          alignItems: "center",
          gap: 6,
        }}
      >
        {hasCustomQr ? (
          <img
            src={upiQrImage}
            alt={`${shopName} Official Business UPI QR`}
            style={{
              width: compact ? 168 : 204,
              maxWidth: "100%",
              height: "auto",
              borderRadius: 8,
              display: "block",
            }}
          />
        ) : (
          <QRCodeSVG
            value={upiIntentUrl}
            size={compact ? 156 : 182}
            includeMargin
          />
        )}
        <span
          style={{
            fontSize: "0.72rem",
            fontWeight: 800,
            color: "#0f766e",
          }}
        >
          {hasCustomQr
            ? `Official Business QR • ₹${cleanAmount} Pay Karein`
            : `Scan & Pay ₹${cleanAmount}`}
        </span>
      </div>

      {hasValidUpi && (
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "center",
            gap: 8,
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 10,
            padding: "7px 12px",
            fontSize: "0.82rem",
          }}
        >
          <span className="muted">UPI ID:</span>
          <strong style={{ color: "#03252e", wordBreak: "break-all" }}>
            {cleanVpa}
          </strong>
        </div>
      )}

      {/* Primary reliable actions that NEVER throw PhonePe browser intent errors */}
      <div
        style={{
          display: "grid",
          gridTemplateColumns: hasValidUpi
            ? "repeat(auto-fit, minmax(150px, 1fr))"
            : "1fr",
          gap: 8,
        }}
      >
        <button
          type="button"
          className="pg-btn-phonepe"
          style={{ minHeight: 42, fontSize: "0.82rem", padding: "9px 12px" }}
          disabled={savingQr}
          onClick={handleDownloadQr}
        >
          {savingQr ? "⏳ Saving QR..." : "📥 QR Save (Gallery Scan)"}
        </button>

        {hasValidUpi && (
          <button
            type="button"
            className="auth-submit-btn"
            style={{
              minHeight: 42,
              fontSize: "0.82rem",
              padding: "9px 12px",
              margin: 0,
            }}
            onClick={handleCopy}
          >
            {copied ? "✅ UPI ID Copied!" : "📋 Copy UPI ID"}
          </button>
        )}
      </div>

      {savedMsg && (
        <p
          style={{
            fontSize: "0.75rem",
            fontWeight: 700,
            color: "#065f46",
            background: "#ecfdf5",
            border: "1px solid #a7f3d0",
            borderRadius: 9,
            padding: "7px 10px",
          }}
        >
          {savedMsg}
        </p>
      )}

      {hasValidUpi && upiIntentUrl && (
        <div className="stack" style={{ gap: 5 }}>
          <a
            href={upiIntentUrl}
            className="pay-copy-btn"
            style={{
              textDecoration: "none",
              textAlign: "center",
              fontWeight: 800,
              color: "#5f259f",
              borderColor: "#d8b4fe",
              background: "#ffffff",
            }}
          >
            📱 UPI App Direct Open Karein (₹{cleanAmount})
          </a>
          <p
            className="muted"
            style={{ fontSize: "0.71rem", lineHeight: 1.45, textAlign: "center" }}
          >
            💡 Mobile par agar direct UPI link me error aaye (PhonePe/NPCI limit),
            to <strong>📥 QR Save</strong> karke PhonePe/GPay me{" "}
            <strong>Scan from Gallery</strong> ya <strong>📋 Copy UPI ID</strong>{" "}
            se ₹{cleanAmount} bhejein — 100% kaam karega.
          </p>
        </div>
      )}
    </div>
  );
}
