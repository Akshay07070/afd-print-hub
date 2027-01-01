import { useEffect, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { QRCodeSVG } from "qrcode.react";
import { saveOrderFile } from "../utils/orderFilesDb";
import { pushCloudPrintOrder } from "../utils/cloudBridge";

const makeFileKey = (f) => `${f.name}-${f.size}-${f.lastModified}`;

export default function QrPrintPage({
  settings,
  activeUpiId,
  buildUpiUrl,
  onAddQrOrder,
}) {
  const fileInputRef = useRef(null);

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePagesMap, setFilePagesMap] = useState({});
  const [colorMode, setColorMode] = useState("bw");
  const [sideMode, setSideMode] = useState("single");
  const [pages, setPages] = useState(1);
  const [copies, setCopies] = useState(1);
  const [payMethod, setPayMethod] = useState("cash");
  const [utr, setUtr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sentBatch, setSentBatch] = useState(null);

  const bwRate = Math.max(1, Number(settings?.bwRate) || 2);
  const colorRate = Math.max(1, Number(settings?.colorRate) || 10);
  const unitRate = colorMode === "color" ? colorRate : bwRate;

  const safePages = Math.max(1, Number(pages) || 1);
  const safeCopies = Math.max(1, Number(copies) || 1);
  const effectiveSides = sideMode === "double" ? 2 : 1;
  const getBillablePages = (count) =>
    sideMode === "double" ? Math.ceil(count / effectiveSides) : count;
  const fileCount = Math.max(1, selectedFiles.length);

  const perFileDetails = selectedFiles.map((f) => {
    const key = makeFileKey(f);
    const detectedPages =
      selectedFiles.length === 1
        ? safePages
        : Math.max(1, Number(filePagesMap[key]) || 1);
    const amount = getBillablePages(detectedPages) * safeCopies * unitRate;
    return { key, pages: detectedPages, amount };
  });

  const totalAmount =
    selectedFiles.length > 0
      ? perFileDetails.reduce((sum, item) => sum + item.amount, 0)
      : getBillablePages(safePages) * safeCopies * unitRate;

  const upiUrl =
    typeof buildUpiUrl === "function"
      ? buildUpiUrl(
          totalAmount,
          `${settings?.shopName || "Print"} (${fileCount} file)`
        )
      : `upi://pay?pa=${encodeURIComponent(activeUpiId || "")}&am=${totalAmount}`;

  const handlePickFiles = (e) => {
    const incoming = Array.from(e.target.files || []);
    e.target.value = "";
    if (!incoming.length) return;
    setError("");
    setSelectedFiles((prev) => {
      const existingKeys = new Set(prev.map(makeFileKey));
      const fresh = incoming.filter((f) => !existingKeys.has(makeFileKey(f)));
      return [...prev, ...fresh];
    });
  };

  // Har PDF ke pages alag se gino (photo = 1 page)
  useEffect(() => {
    if (!selectedFiles.length) return;
    let cancelled = false;
    (async () => {
      const nextMap = {};
      let total = 0;
      for (const item of selectedFiles) {
        const file = item.file || item;
        const key = makeFileKey(file);
        const isPdfFile =
          file.type === "application/pdf" ||
          String(file.name || "").toLowerCase().endsWith(".pdf");
        let count = 1;
        try {
          count = isPdfFile
            ? (
                await PDFDocument.load(await file.arrayBuffer(), {
                  ignoreEncryption: true,
                })
              ).getPageCount()
            : 1;
        } catch {
          count = 1;
        }
        nextMap[key] = Math.max(1, count);
        total += nextMap[key];
      }
      if (!cancelled) {
        setFilePagesMap(nextMap);
        setPages(total);
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [selectedFiles]);

  const handleRemoveFile = (key) => {
    setSelectedFiles((prev) => prev.filter((f) => makeFileKey(f) !== key));
    setFilePagesMap((prev) => {
      const next = { ...prev };
      delete next[key];
      return next;
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;
    setError("");

    if (!selectedFiles.length) {
      setError("Kripya kam se kam 1 PDF, JPG ya PNG file chunein.");
      return;
    }

    const cleanUtr = utr.replace(/\D/g, "");
    if (payMethod === "upi" && cleanUtr.length !== 12) {
      setError("Online UPI payment ke liye exact 12-digit UTR number daalein.");
      return;
    }

    const params = new URLSearchParams(window.location.search);
    const ownerPhone = String(params.get("owner") || "")
      .replace(/\D/g, "")
      .slice(-10);
    const shopName = (
      params.get("shop") ||
      settings?.shopName ||
      "Print Desk"
    ).trim();

    setSubmitting(true);
    try {
      const batchStamp = Date.now();
      const baseTokenNum = Number(String(batchStamp).slice(-3));

      const createdTokens = await Promise.all(
        selectedFiles.map(async (rawFile, i) => {
          const orderId = `QR-${batchStamp}-${i + 1}`;
          const tokenNo = `Q-${String((baseTokenNum + i) % 1000).padStart(
            3,
            "0"
          )}`;
          const isPdf =
            rawFile.type === "application/pdf" ||
            rawFile.name.toLowerCase().endsWith(".pdf");
          const detail = perFileDetails[i] || {
            pages: 1,
            amount: unitRate * safeCopies,
          };

          const paymentLabel =
            payMethod === "upi"
              ? `UPI ₹${detail.amount} (UTR: ${cleanUtr})`
              : `Cash at Counter ₹${detail.amount}`;

          const orderObj = {
            id: orderId,
            tokenNo,
            ownerPhone: ownerPhone || "default",
            shopName,
            fileName: rawFile.name,
            isPdf,
            toolTitle: `${colorMode === "color" ? "Color" : "B&W"} • ${
              sideMode === "double" ? "Double Side" : "Single Side"
            }`,
            customerName: "Walk-in",
            customerPhone: "Counter",
            orderType: "QR Print",
            pages: detail.pages,
            copies: safeCopies,
            totalAmount: detail.amount,
            paymentLabel,
            paymentVerified: false,
            status: "Pending",
            time: new Date().toLocaleTimeString("en-IN"),
            createdAt: batchStamp + i,
          };

          saveOrderFile(orderId, rawFile).catch(() => {});
          await pushCloudPrintOrder(orderObj, rawFile);

          if (typeof onAddQrOrder === "function") {
            onAddQrOrder(orderObj, rawFile);
          }
          return { tokenNo, fileName: rawFile.name };
        })
      );

      setSentBatch({
        tokens: createdTokens,
        totalAmount,
        payMethod,
      });
      setSelectedFiles([]);
      setFilePagesMap({});
      setPages(1);
      setUtr("");
    } catch (err) {
      setError(
        err?.message ||
          "Files counter par bhejne me problem aayi. Dobara try karein."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (sentBatch) {
    return (
      <div className="auth-screen">
        <div
          className="auth-card"
          style={{ maxWidth: 460, textAlign: "center", gap: 12 }}
        >
          <div className="auth-badge" style={{ margin: "0 auto" }}>
            ✅ PRINT ORDER SENT
          </div>
          <h2>{settings?.shopName || "Print Desk"}</h2>
          <p className="muted">
            {sentBatch.tokens.length} file(s) counter queue me bhej di gayi hain.
            Total: <strong>₹{sentBatch.totalAmount}</strong> (
            {sentBatch.payMethod === "upi" ? "Online UPI" : "Cash at Counter"})
          </p>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 6,
              textAlign: "left",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: 10,
            }}
          >
            {sentBatch.tokens.map((item) => (
              <div
                key={item.tokenNo + item.fileName}
                style={{
                  display: "flex",
                  justifyContent: "space-between",
                  alignItems: "center",
                  gap: 8,
                  fontSize: "0.8rem",
                }}
              >
                <span
                  style={{
                    overflow: "hidden",
                    textOverflow: "ellipsis",
                    whiteSpace: "nowrap",
                  }}
                >
                  {item.fileName}
                </span>
                <strong style={{ color: "#0f766e", whiteSpace: "nowrap" }}>
                  {item.tokenNo}
                </strong>
              </div>
            ))}
          </div>

          <button
            type="button"
            className="auth-submit-btn"
            onClick={() => setSentBatch(null)}
          >
            + Aur Files Bhejein
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="auth-screen">
      <div
        className="auth-card"
        style={{ maxWidth: 480, padding: 0, overflow: "hidden" }}
      >
        <div
          style={{
            background: "linear-gradient(125deg, #03252e 0%, #0f766e 100%)",
            color: "#ffffff",
            padding: "16px 20px",
            textAlign: "center",
          }}
        >
          <h2 style={{ color: "#ffffff", fontSize: "1.12rem", fontWeight: 800 }}>
            {settings?.shopName || "Self-Service Print Desk"}
          </h2>
          <p style={{ fontSize: "0.75rem", color: "#ccfbf1", marginTop: 3 }}>
            Ek saath multiple PDF, JPG ya PNG files select karke bhejein
          </p>
        </div>

        <form onSubmit={handleSubmit} className="stack" style={{ padding: 18 }}>
          <input
            ref={fileInputRef}
            type="file"
            multiple
            accept="application/pdf,image/jpeg,image/png,image/webp"
            hidden
            onChange={handlePickFiles}
          />

          <div
            className="qrp-dropzone"
            role="button"
            tabIndex={0}
            onClick={() => fileInputRef.current?.click()}
            onKeyDown={(e) => {
              if (e.key === "Enter" || e.key === " ") {
                fileInputRef.current?.click();
              }
            }}
            style={{ cursor: "pointer" }}
          >
            <strong style={{ fontSize: "0.9rem", color: "#0f172a" }}>
              {selectedFiles.length > 0
                ? `${selectedFiles.length} file(s) selected — + Aur File Jodein`
                : "PDF, JPG ya PNG Files Chunein"}
            </strong>
            <span className="muted" style={{ fontSize: "0.74rem" }}>
              PDF, JPG, PNG (multiple select supported)
            </span>
          </div>

          {selectedFiles.length > 0 && (
            <div
              style={{
                display: "flex",
                flexDirection: "column",
                gap: 6,
                maxHeight: 165,
                overflowY: "auto",
                padding: 8,
                borderRadius: 12,
                background: "#f8fafc",
                border: "1px solid #e2e8f0",
              }}
            >
              {selectedFiles.map((f, idx) => {
                const key = makeFileKey(f);
                const sizeKb = Math.max(1, Math.round(f.size / 1024));
                const pg = perFileDetails[idx]?.pages || 1;
                return (
                  <div
                    key={key}
                    style={{
                      display: "flex",
                      alignItems: "center",
                      justifyContent: "space-between",
                      gap: 8,
                      padding: "6px 9px",
                      borderRadius: 9,
                      background: "#ffffff",
                      border: "1px solid #e2e8f0",
                      fontSize: "0.78rem",
                    }}
                  >
                    <span
                      style={{
                        minWidth: 0,
                        flex: 1,
                        overflow: "hidden",
                        textOverflow: "ellipsis",
                        whiteSpace: "nowrap",
                        fontWeight: 600,
                      }}
                    >
                      {f.name} ({pg}p • {sizeKb} KB)
                    </span>
                    <button
                      type="button"
                      onClick={() => handleRemoveFile(key)}
                      aria-label={`Remove ${f.name}`}
                      style={{
                        border: "none",
                        background: "#fee2e2",
                        color: "#991b1b",
                        borderRadius: 6,
                        padding: "3px 8px",
                        fontSize: "0.75rem",
                        fontWeight: 800,
                        minHeight: "auto",
                      }}
                    >
                      ×
                    </button>
                  </div>
                );
              })}
            </div>
          )}

          <div>
            <span
              style={{
                display: "block",
                textAlign: "center",
                fontSize: "0.73rem",
                fontWeight: 800,
                color: "#334155",
                marginBottom: 6,
              }}
            >
              COLOR
            </span>
            <div className="qrp-two">
              <button
                type="button"
                className={
                  colorMode === "bw" ? "sdesk-step active" : "pay-copy-btn"
                }
                onClick={() => setColorMode("bw")}
                style={{ borderRadius: 10 }}
              >
                Black &amp; White (₹{bwRate})
              </button>
              <button
                type="button"
                className={
                  colorMode === "color" ? "sdesk-step active" : "pay-copy-btn"
                }
                onClick={() => setColorMode("color")}
                style={{ borderRadius: 10 }}
              >
                Color (₹{colorRate})
              </button>
            </div>
          </div>

          <div>
            <span
              style={{
                display: "block",
                textAlign: "center",
                fontSize: "0.73rem",
                fontWeight: 800,
                color: "#334155",
                marginBottom: 6,
              }}
            >
              SIDES
            </span>
            <div className="qrp-two">
              <button
                type="button"
                className={
                  sideMode === "single" ? "sdesk-step active" : "pay-copy-btn"
                }
                onClick={() => setSideMode("single")}
                style={{ borderRadius: 10 }}
              >
                Single Side
              </button>
              <button
                type="button"
                className={
                  sideMode === "double" ? "sdesk-step active" : "pay-copy-btn"
                }
                onClick={() => setSideMode("double")}
                style={{ borderRadius: 10 }}
              >
                Double Side
              </button>
            </div>
          </div>

          <div className="qrp-two">
            <label>
              {selectedFiles.length > 1 ? "TOTAL PAGES (AUTO)" : "PAGES"}
              <input
                type="number"
                min="1"
                value={pages}
                readOnly={selectedFiles.length > 1}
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
              style={{
                display: "block",
                textAlign: "center",
                fontSize: "0.73rem",
                fontWeight: 800,
                color: "#334155",
                marginBottom: 6,
              }}
            >
              PAYMENT METHOD (TOTAL: ₹{totalAmount})
            </span>
            <div className="qrp-two">
              <button
                type="button"
                className={
                  payMethod === "cash" ? "sdesk-step active" : "pay-copy-btn"
                }
                onClick={() => setPayMethod("cash")}
                style={{ borderRadius: 10 }}
              >
                💵 Cash at Counter
              </button>
              <button
                type="button"
                className={
                  payMethod === "upi" ? "sdesk-step active" : "pay-copy-btn"
                }
                onClick={() => setPayMethod("upi")}
                style={{ borderRadius: 10 }}
              >
                📱 Online UPI Pay
              </button>
            </div>
          </div>

          {payMethod === "upi" && (
            <div className="pay-upi-box">
              <div className="pay-qr-frame">
                <QRCodeSVG value={upiUrl} size={140} includeMargin />
              </div>
              <a href={upiUrl} className="upi-link">
                UPI App se Pay Karein (₹{totalAmount})
              </a>
              <label>
                12-Digit UTR / Ref Number
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12 digit UTR daalein"
                  value={utr}
                  onChange={(e) => setUtr(e.target.value.replace(/\D/g, ""))}
                />
              </label>
            </div>
          )}

          {error && <p className="error-text">{error}</p>}

          <button
            type="submit"
            className="qrp-submit-btn"
            disabled={submitting}
          >
            {submitting
              ? "Sending Files..."
              : payMethod === "upi"
              ? `Send ${selectedFiles.length || ""} Print & Verify ₹${totalAmount}`.trim()
              : selectedFiles.length > 1
              ? `Send ${selectedFiles.length} Files & Pay ₹${totalAmount} at Counter`
              : `Send Print & Pay ₹${totalAmount} at Counter`}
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
          <strong>Disclaimer:</strong> Private self-service print page — kisi
          sarkari sanstha ya UPI brand se juda nahi hai. Upload ki gayi files ki
          zimmedari user ki hai.
        </p>
      </div>
    </div>
  );
}