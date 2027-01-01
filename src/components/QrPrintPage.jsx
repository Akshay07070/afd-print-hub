import { useEffect, useMemo, useRef, useState } from "react";
import { PDFDocument } from "pdf-lib";
import { QRCodeSVG } from "qrcode.react";
import { saveOrderFile } from "../utils/orderFilesDb";
import {
  fetchCloudOrderStatus,
  pushCloudPrintOrder,
} from "../utils/cloudBridge";
import {
  PAPER_SIZES,
  calculateBatchPrintTotal,
  calculateFilePrintAmount,
  parsePageRange,
} from "../utils/billing";

const makeFileKey = (f) => `${f.name}-${f.size}-${f.lastModified}`;

const STATUS_BADGE = {
  Pending: { bg: "#fef3c7", color: "#92400e", label: "⏳ Pending" },
  Printing: { bg: "#dbeafe", color: "#1e40af", label: "🖨️ Printing" },
  Completed: { bg: "#dcfce7", color: "#166534", label: "✅ Ready / Done" },
};

export default function QrPrintPage({
  settings,
  activeUpiId,
  buildUpiUrl,
  onAddQrOrder,
}) {
  const fileInputRef = useRef(null);

  const initialTrackParams = useMemo(() => {
    const params = new URLSearchParams(window.location.search);
    const trackId = params.get("track") || "";
    const owner = String(params.get("owner") || "")
      .replace(/\D/g, "")
      .slice(-10);
    return { trackId, owner };
  }, []);

  const [selectedFiles, setSelectedFiles] = useState([]);
  const [filePagesMap, setFilePagesMap] = useState({});
  const [colorMode, setColorMode] = useState("bw");
  const [sideMode, setSideMode] = useState("single");
  const [paperSize, setPaperSize] = useState("A4");
  const [orientation, setOrientation] = useState("portrait");
  const [pageRange, setPageRange] = useState("");
  const [pages, setPages] = useState(1);
  const [copies, setCopies] = useState(1);
  const [payMethod, setPayMethod] = useState("cash");
  const [utr, setUtr] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");
  const [sentBatch, setSentBatch] = useState(() =>
    initialTrackParams.trackId
      ? {
          tokens: [
            {
              orderId: initialTrackParams.trackId,
              tokenNo: "LIVE",
              fileName: initialTrackParams.trackId,
              status: "Pending",
            },
          ],
          ownerPhone: initialTrackParams.owner || "default",
          totalAmount: 0,
          payMethod: "cash",
          isDirectTrack: true,
        }
      : null
  );
  const [liveStatuses, setLiveStatuses] = useState({});

  const bwRate = Math.max(1, Number(settings?.bwRate) || 2);
  const colorRate = Math.max(1, Number(settings?.colorRate) || 10);
  const safePages = Math.max(1, Number(pages) || 1);
  const safeCopies = Math.max(1, Number(copies) || 1);
  const fileCount = Math.max(1, selectedFiles.length);

  // Single-file custom page range parsing (e.g. "1-3, 5")
  const singleRangeResult = useMemo(() => {
    if (selectedFiles.length > 1) return { valid: true, count: safePages };
    return parsePageRange(pageRange, safePages);
  }, [pageRange, safePages, selectedFiles.length]);

  const perFileDetails = selectedFiles.map((f) => {
    const key = makeFileKey(f);
    const detectedPages =
      selectedFiles.length === 1
        ? singleRangeResult.valid
          ? singleRangeResult.count
          : safePages
        : Math.max(1, Number(filePagesMap[key]) || 1);
    const amount = calculateFilePrintAmount({
      pages: detectedPages,
      copies: safeCopies,
      colorMode,
      sideMode,
      paperSize,
      bwRate,
      colorRate,
    });
    return { key, pages: detectedPages, amount };
  });

  const totalAmount =
    selectedFiles.length > 0
      ? calculateBatchPrintTotal(perFileDetails)
      : calculateFilePrintAmount({
          pages: singleRangeResult.valid ? singleRangeResult.count : safePages,
          copies: safeCopies,
          colorMode,
          sideMode,
          paperSize,
          bwRate,
          colorRate,
        });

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

  // Live status polling for submitted or directly tracked orders
  useEffect(() => {
    if (!sentBatch?.tokens?.length) return undefined;
    let active = true;
    const poll = async () => {
      if (typeof document !== "undefined" && document.hidden) return;
      const updates = await Promise.all(
        sentBatch.tokens.map(async (tok) => {
          if (!tok.orderId) return null;
          const info = await fetchCloudOrderStatus(
            tok.orderId,
            sentBatch.ownerPhone
          );
          return info ? [tok.orderId, info] : null;
        })
      );
      if (!active) return;
      setLiveStatuses((prev) => {
        const next = { ...prev };
        for (const entry of updates) {
          if (entry) next[entry[0]] = entry[1];
        }
        return next;
      });
    };
    poll();
    const timer = setInterval(poll, 5000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [sentBatch]);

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

    if (selectedFiles.length === 1 && !singleRangeResult.valid) {
      setError(singleRangeResult.error || "Invalid page range.");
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
      const rangeNote =
        selectedFiles.length === 1 && pageRange.trim()
          ? ` • p.${pageRange.trim()}`
          : "";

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
            amount: colorMode === "color" ? colorRate : bwRate,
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
              sideMode === "double" ? "Double" : "Single"
            } • ${paperSize} ${
              orientation === "landscape" ? "Landscape" : "Portrait"
            }${rangeNote}`,
            paperSize,
            orientation,
            pageRange: selectedFiles.length === 1 ? pageRange.trim() : "",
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
          return { orderId, tokenNo, fileName: rawFile.name, status: "Pending" };
        })
      );

      setSentBatch({
        tokens: createdTokens,
        ownerPhone: ownerPhone || "default",
        totalAmount,
        payMethod,
      });
      setSelectedFiles([]);
      setFilePagesMap({});
      setPages(1);
      setPageRange("");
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
    const firstOrderId = sentBatch.tokens[0]?.orderId || "";
    const trackingUrl = firstOrderId
      ? `${window.location.origin}/qr-print?track=${encodeURIComponent(
          firstOrderId
        )}&owner=${encodeURIComponent(sentBatch.ownerPhone || "")}`
      : "";
    return (
      <div className="auth-screen">
        <div
          className="auth-card"
          style={{ maxWidth: 460, textAlign: "center", gap: 12 }}
        >
          <div className="auth-badge" style={{ margin: "0 auto" }}>
            {sentBatch.isDirectTrack
              ? "📡 LIVE ORDER TRACKING"
              : "✅ PRINT ORDER SENT"}
          </div>
          <h2>{settings?.shopName || "Print Desk"}</h2>
          {!sentBatch.isDirectTrack && (
            <p className="muted">
              {sentBatch.tokens.length} file(s) counter queue me bhej di gayi
              hain. Total: <strong>₹{sentBatch.totalAmount}</strong> (
              {sentBatch.payMethod === "upi" ? "Online UPI" : "Cash at Counter"})
            </p>
          )}
          <p className="muted" style={{ fontSize: "0.74rem" }}>
            Live status har 5 second me auto-update hota hai: Pending → Printing → Ready
          </p>

          <div
            style={{
              display: "flex",
              flexDirection: "column",
              gap: 8,
              textAlign: "left",
              background: "#f8fafc",
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: 10,
            }}
          >
            {sentBatch.tokens.map((item) => {
              const live = liveStatuses[item.orderId];
              const curStatus = live?.status || item.status || "Pending";
              const badge = STATUS_BADGE[curStatus] || STATUS_BADGE.Pending;
              return (
                <div
                  key={item.orderId || item.tokenNo + item.fileName}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                    fontSize: "0.8rem",
                    flexWrap: "wrap",
                  }}
                >
                  <span
                    style={{
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                      maxWidth: 200,
                      fontWeight: 600,
                    }}
                  >
                    {live?.fileName || item.fileName}
                  </span>
                  <div style={{ display: "flex", gap: 6, alignItems: "center" }}>
                    <strong style={{ color: "#0f766e", whiteSpace: "nowrap" }}>
                      {live?.tokenNo || item.tokenNo}
                    </strong>
                    <span
                      style={{
                        background: badge.bg,
                        color: badge.color,
                        borderRadius: 999,
                        padding: "2px 8px",
                        fontSize: "0.68rem",
                        fontWeight: 800,
                        whiteSpace: "nowrap",
                      }}
                    >
                      {badge.label}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {trackingUrl && (
            <button
              type="button"
              className="pay-copy-btn"
              onClick={() => {
                navigator.clipboard?.writeText(trackingUrl).catch(() => {});
              }}
            >
              🔗 Copy Live Tracking Link
            </button>
          )}

          <button
            type="button"
            className="auth-submit-btn"
            onClick={() => {
              setSentBatch(null);
              setLiveStatuses({});
              if (sentBatch.isDirectTrack) {
                window.history.replaceState({}, "", "/qr-print");
              }
            }}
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
          <div
            style={{
              display: "inline-block",
              marginTop: 8,
              padding: "3px 10px",
              borderRadius: 999,
              background: "rgba(153, 246, 228, 0.16)",
              border: "1px solid rgba(153, 246, 228, 0.35)",
              fontSize: "0.68rem",
              fontWeight: 700,
              color: "#ccfbf1",
            }}
          >
            🔒 Privacy Safe: Files print ke baad auto-delete ho jaati hain
          </div>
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
              PAPER SIZE
              <select
                value={paperSize}
                onChange={(e) => setPaperSize(e.target.value)}
              >
                {PAPER_SIZES.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.label}
                    {p.multiplier > 1 ? ` (${p.multiplier}×)` : ""}
                  </option>
                ))}
              </select>
            </label>
            <label>
              ORIENTATION
              <select
                value={orientation}
                onChange={(e) => setOrientation(e.target.value)}
              >
                <option value="portrait">Portrait</option>
                <option value="landscape">Landscape</option>
              </select>
            </label>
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

          {selectedFiles.length <= 1 && (
            <label>
              PAGE RANGE (Optional — e.g. 1-3, 5 ya blank for All)
              <input
                type="text"
                placeholder="All pages (ya jaise: 1-2, 4)"
                value={pageRange}
                onChange={(e) => setPageRange(e.target.value)}
              />
            </label>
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
              <a
                href={upiUrl}
                className="pay-copy-btn"
                style={{ textDecoration: "none", textAlign: "center" }}
              >
                UPI App se Pay Karein (₹{totalAmount})
              </a>
              <label>
                12-Digit UTR / Ref Number
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12-digit UTR number daalein"
                  value={utr}
                  onChange={(e) =>
                    setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))
                  }
                />
              </label>
            </div>
          )}

          {error && <p className="error-text">{error}</p>}
          {selectedFiles.length <= 1 && !singleRangeResult.valid && !error && (
            <p className="error-text">{singleRangeResult.error}</p>
          )}

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={submitting}
          >
            {submitting
              ? "Sending to Counter..."
              : payMethod === "upi"
              ? `Send Print & Verify ₹${totalAmount}`
              : `Send Print & Pay ₹${totalAmount} at Counter`}
          </button>
        </form>
      </div>
    </div>
  );
}