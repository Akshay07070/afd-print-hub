import { useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { saveOrderFile } from "../utils/orderFilesDb";

export default function QrPrintPage({
  settings,
  activeUpiId,
  buildUpiUrl,
  onAddQrOrder,
}) {
  const bwRate = Math.max(1, Number(settings?.bwRate) || 2);
  const colorRate = Math.max(1, Number(settings?.colorRate) || 10);

  const [file, setFile] = useState(null);
  const [customerName, setCustomerName] = useState("");
  const [customerPhone, setCustomerPhone] = useState("");
  const [colorMode, setColorMode] = useState("bw");
  const [sides, setSides] = useState("single");
  const [pages, setPages] = useState(1);
  const [copies, setCopies] = useState(1);
  const [payMethod, setPayMethod] = useState("cash");
  const [utr, setUtr] = useState("");
  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [receipt, setReceipt] = useState(null);

  const safePages = Math.max(1, Number(pages) || 1);
  const safeCopies = Math.max(1, Number(copies) || 1);
  const ratePerPage = colorMode === "color" ? colorRate : bwRate;
  const sideFactor = sides === "double" ? 0.75 : 1;
  const totalAmount = Math.max(
    1,
    Math.round(safePages * safeCopies * ratePerPage * sideFactor)
  );

  const upiHref = buildUpiUrl(
    totalAmount,
    `QR Print ${safePages}p x ${safeCopies}c`
  );

  const handlePickFile = (e) => {
    const picked = e.target.files?.[0];
    if (!picked) return;
    setFile(picked);
    setErr("");
    setReceipt(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setErr("");

    if (!file) {
      setErr("Pehle PDF, JPG ya PNG file select karein.");
      return;
    }

    const cleanPhone = String(customerPhone || "").replace(/\D/g, "");
    if (cleanPhone && cleanPhone.length !== 10) {
      setErr("Mobile number 10 digits ka daalein ya khali chhodein.");
      return;
    }

    let paymentLabel = `Cash at Counter ₹${totalAmount}.00`;
    if (payMethod === "upi") {
      const cleanUtr = String(utr || "").replace(/\D/g, "");
      if (cleanUtr.length !== 12) {
        setErr("Online payment ke baad exact 12-digit UTR number daalein.");
        return;
      }
      paymentLabel = `Online UPI ₹${totalAmount}.00 (UTR: ${cleanUtr})`;
    }

    setBusy(true);
    try {
      const orderId = `AFD-${Date.now()}`;
      const tokenNo = `Q-${String(Date.now()).slice(-3)}`;
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

      try {
        await saveOrderFile(orderId, file);
      } catch {
        // Cloud sync fallback handle hoga
      }

      const order = {
        id: orderId,
        tokenNo,
        toolTitle: `QR Print • ${
          colorMode === "color" ? "Color" : "B&W"
        } • ${sides === "double" ? "Double Side" : "Single Side"}`,
        fileName: file.name,
        isPdf,
        customerName: customerName.trim() || "Walk-in Customer",
        customerPhone: cleanPhone || "Counter",
        orderType: "QR Print",
        pages: safePages,
        copies: safeCopies,
        totalAmount,
        paymentLabel,
        status: "Pending",
        time: new Date().toLocaleTimeString("en-IN"),
        createdAt: Date.now(),
      };

      onAddQrOrder?.(order, file);
      setReceipt(order);
      setFile(null);
      setUtr("");
    } catch {
      setErr("Order submit karne me error aaya. Dobara try karein.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "#f1f5f9",
        padding: "14px 12px 32px",
        display: "flex",
        justifyContent: "center",
        alignItems: "flex-start",
      }}
    >
      <div
        style={{
          width: "100%",
          maxWidth: 460,
          background: "#ffffff",
          borderRadius: 18,
          overflow: "hidden",
          boxShadow: "0 12px 32px rgba(15, 23, 42, 0.1)",
          border: "1px solid #e2e8f0",
        }}
      >
        <header
          style={{
            background: "linear-gradient(120deg, #063946 0%, #0f766e 100%)",
            color: "#ffffff",
            padding: "18px 16px",
          }}
        >
          <h1 style={{ fontSize: "1.08rem", fontWeight: 800, margin: 0 }}>
            {settings?.shopName || "AFD Print Hub"}
          </h1>
          <p
            style={{
              fontSize: "0.75rem",
              color: "#ccfbf1",
              marginTop: 4,
              marginBottom: 0,
            }}
          >
            Scan &amp; Upload • Instant Token • Online UPI or Cash at Counter
          </p>
        </header>

        <form
          onSubmit={handleSubmit}
          style={{
            padding: 16,
            display: "flex",
            flexDirection: "column",
            gap: 14,
          }}
        >
          {receipt && (
            <div
              style={{
                background: "#dcfce7",
                border: "1.5px solid #86efac",
                color: "#166534",
                borderRadius: 12,
                padding: 12,
                textAlign: "center",
              }}
            >
              <div style={{ fontSize: "0.75rem", fontWeight: 700 }}>
                PRINT ORDER SENT ✅
              </div>
              <div
                style={{
                  fontSize: "1.55rem",
                  fontWeight: 900,
                  margin: "2px 0",
                }}
              >
                Token: {receipt.tokenNo}
              </div>
              <div style={{ fontSize: "0.78rem" }}>
                {receipt.fileName} • {receipt.paymentLabel}
              </div>
            </div>
          )}

          <label className="qrp-dropzone" style={{ cursor: "pointer" }}>
            <strong>
              {file ? `Selected: ${file.name}` : "PDF, JPG ya PNG File Chunein"}
            </strong>
            <span className="muted">PDF, JPG, PNG</span>
            <input
              type="file"
              accept="application/pdf,image/jpeg,image/png,image/webp"
              hidden
              onChange={handlePickFile}
            />
          </label>

          <div className="qrp-two">
            <label>
              NAME
              <input
                type="text"
                placeholder="Optional"
                value={customerName}
                onChange={(e) => setCustomerName(e.target.value)}
              />
            </label>
            <label>
              MOBILE
              <input
                type="tel"
                inputMode="numeric"
                maxLength={10}
                placeholder="10 digits"
                value={customerPhone}
                onChange={(e) =>
                  setCustomerPhone(
                    e.target.value.replace(/\D/g, "").slice(0, 10)
                  )
                }
              />
            </label>
          </div>

          <div>
            <span
              className="muted"
              style={{ fontSize: "0.72rem", fontWeight: 700 }}
            >
              COLOR
            </span>
            <div className="qrp-two" style={{ marginTop: 5 }}>
              <button
                type="button"
                onClick={() => setColorMode("bw")}
                style={{
                  padding: "10px 8px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  border:
                    colorMode === "bw"
                      ? "1.8px solid #0f766e"
                      : "1px solid #cbd5e1",
                  background: colorMode === "bw" ? "#f0fdfa" : "#ffffff",
                  color: colorMode === "bw" ? "#0f766e" : "#334155",
                }}
              >
                Black &amp; White (₹{bwRate})
              </button>
              <button
                type="button"
                onClick={() => setColorMode("color")}
                style={{
                  padding: "10px 8px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  border:
                    colorMode === "color"
                      ? "1.8px solid #0f766e"
                      : "1px solid #cbd5e1",
                  background: colorMode === "color" ? "#f0fdfa" : "#ffffff",
                  color: colorMode === "color" ? "#0f766e" : "#334155",
                }}
              >
                Color (₹{colorRate})
              </button>
            </div>
          </div>

          <div>
            <span
              className="muted"
              style={{ fontSize: "0.72rem", fontWeight: 700 }}
            >
              SIDES
            </span>
            <div className="qrp-two" style={{ marginTop: 5 }}>
              <button
                type="button"
                onClick={() => setSides("single")}
                style={{
                  padding: "10px 8px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  border:
                    sides === "single"
                      ? "1.8px solid #0f766e"
                      : "1px solid #cbd5e1",
                  background: sides === "single" ? "#f0fdfa" : "#ffffff",
                  color: sides === "single" ? "#0f766e" : "#334155",
                }}
              >
                Single Side
              </button>
              <button
                type="button"
                onClick={() => setSides("double")}
                style={{
                  padding: "10px 8px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  border:
                    sides === "double"
                      ? "1.8px solid #0f766e"
                      : "1px solid #cbd5e1",
                  background: sides === "double" ? "#f0fdfa" : "#ffffff",
                  color: sides === "double" ? "#0f766e" : "#334155",
                }}
              >
                Double Side
              </button>
            </div>
          </div>

          <div className="qrp-two">
            <label>
              PAGES
              <input
                type="number"
                min="1"
                value={pages}
                onChange={(e) => setPages(e.target.value)}
              />
            </label>
            <label>
              COPIES
              <input
                type="number"
                min="1"
                value={copies}
                onChange={(e) => setCopies(e.target.value)}
              />
            </label>
          </div>

          <div>
            <span
              className="muted"
              style={{ fontSize: "0.72rem", fontWeight: 700 }}
            >
              PAYMENT METHOD (TOTAL: ₹{totalAmount})
            </span>
            <div className="qrp-two" style={{ marginTop: 5 }}>
              <button
                type="button"
                onClick={() => {
                  setPayMethod("cash");
                  setErr("");
                }}
                style={{
                  padding: "10px 8px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  border:
                    payMethod === "cash"
                      ? "1.8px solid #0f766e"
                      : "1px solid #cbd5e1",
                  background: payMethod === "cash" ? "#f0fdfa" : "#ffffff",
                  color: payMethod === "cash" ? "#0f766e" : "#334155",
                }}
              >
                💵 Cash at Counter
              </button>
              <button
                type="button"
                onClick={() => {
                  setPayMethod("upi");
                  setErr("");
                }}
                style={{
                  padding: "10px 8px",
                  borderRadius: 10,
                  fontWeight: 700,
                  fontSize: "0.8rem",
                  cursor: "pointer",
                  border:
                    payMethod === "upi"
                      ? "1.8px solid #0f766e"
                      : "1px solid #cbd5e1",
                  background: payMethod === "upi" ? "#f0fdfa" : "#ffffff",
                  color: payMethod === "upi" ? "#0f766e" : "#334155",
                }}
              >
                📱 Online UPI Pay
              </button>
            </div>
          </div>

          {payMethod === "upi" && (
            <div className="pay-upi-box">
              <div style={{ textAlign: "center" }}>
                <strong style={{ fontSize: "0.86rem" }}>
                  Pay ₹{totalAmount} to {settings?.shopName}
                </strong>
                <div className="muted" style={{ fontSize: "0.74rem" }}>
                  UPI ID: {activeUpiId}
                </div>
              </div>

              <div className="pay-qr-frame">
                <QRCodeSVG value={upiHref} size={150} includeMargin />
              </div>

              <a className="upi-link" href={upiHref}>
                UPI App se ₹{totalAmount} Pay Karein
              </a>

              <input
                type="text"
                inputMode="numeric"
                maxLength={12}
                placeholder="Payment ke baad 12-digit UTR daalein"
                value={utr}
                onChange={(e) =>
                  setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))
                }
              />
            </div>
          )}

          {err && <p className="error-text">{err}</p>}

          <button type="submit" className="qrp-submit-btn" disabled={busy}>
            {busy
              ? "Sending..."
              : payMethod === "cash"
              ? `Send Print & Pay ₹${totalAmount} at Counter`
              : `Confirm Online Payment (₹${totalAmount})`}
          </button>
        </form>

                <p
  style={{
    margin: 0,
    padding: "10px 16px 14px",
    borderTop: "1px solid #e2e8f0",
    background: "#f8fafc",
    fontSize: "0.69rem",
    lineHeight: 1.45,
    color: "#64748b",
    textAlign: "center",
  }}
>
  <strong>Disclaimer:</strong> Private self-service print page — kisi sarkari sanstha ya UPI brand se juda nahi hai. Upload ki gayi files ki zimmedari user ki hai.
</p>


      </div>
    </div>
  );
}
