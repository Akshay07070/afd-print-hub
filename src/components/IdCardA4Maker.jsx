import { useEffect, useRef, useState } from "react";

const A4_W = 2480;
const A4_H = 3508;
const CARD_W = 1011;
const CARD_H = 638;

const PDFJS_MODULE_URL =
  "https://jsdelivr.net";
const PDFJS_WORKER_URL =
  "https://jsdelivr.net";

const dynamicImport = new Function("u", "return import(u)");

let pdfjsLoader = null;
async function getPdfJs() {
  if (!pdfjsLoader) {
    pdfjsLoader = dynamicImport(PDFJS_MODULE_URL).then((lib) => {
      lib.GlobalWorkerOptions.workerSrc = PDFJS_WORKER_URL;
      return lib;
    });
  }
  return pdfjsLoader;
}

const createEmptySlots = () =>
  Array.from({ length: 4 }, (_, idx) => ({
    id: idx + 1,
    frontUrl: "",
    backUrl: "",
  }));

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

function drawCover(ctx, img, x, y, w, h, zoom = 1) {
  const imgRatio = img.width / img.height;
  const boxRatio = w / h;
  let drawW = w;
  let drawH = h;

  if (imgRatio > boxRatio) {
    drawH = h * zoom;
    drawW = drawH * imgRatio;
  } else {
    drawW = w * zoom;
    drawH = drawW / imgRatio;
  }

  const dx = x + (w - drawW) / 2;
  const dy = y + (h - drawH) / 2;

  ctx.save();
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 24);
  ctx.clip();
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(x, y, w, h);
  ctx.drawImage(img, dx, dy, drawW, drawH);
  ctx.restore();
}

export default function IdCardA4Maker({ shopName = "AFD Print Hub" }) {
  const canvasRef = useRef(null);
  const slotsRef = useRef([]);
  const cropImgRef = useRef(null);
  const dragStartRef = useRef(null);

  const [slots, setSlots] = useState(createEmptySlots);
  const [layout, setLayout] = useState("side");
  const [cardCount, setCardCount] = useState(4);
  const [showBorder, setShowBorder] = useState(true);
  const [grayscale, setGrayscale] = useState(false);
  const [zoom, setZoom] = useState(1);
  const [previewUrl, setPreviewUrl] = useState("");
  const [msg, setMsg] = useState("");

  const [pdfPrompt, setPdfPrompt] = useState(null);
  const [pdfPass, setPdfPass] = useState("");
  const [pdfBusy, setPdfBusy] = useState(false);
  const [pdfErr, setPdfErr] = useState("");

  const [cropTarget, setCropTarget] = useState(null);
  const [cropRect, setCropRect] = useState({ x: 0.08, y: 0.65, w: 0.84, h: 0.28 });

  slotsRef.current = slots;

  useEffect(() => {
    return () => {
      slotsRef.current.forEach((slot) => {
        if (slot.frontUrl) URL.revokeObjectURL(slot.frontUrl);
        if (slot.backUrl) URL.revokeObjectURL(slot.backUrl);
      });
    };
  }, []);

  const maxCards = layout === "side" ? 4 : 2;
  const visibleCount = Math.max(1, Math.min(maxCards, Number(cardCount) || 1));
  const activeSlots = slots.slice(0, visibleCount);
  const filledSlots = activeSlots.filter((s) => s.frontUrl || s.backUrl);
  const hasAnyImage = filledSlots.length > 0;

  const setSlotDataUrl = (slotId, side, url, autoOpenCrop = false) => {
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.id !== slotId) return slot;
        const key = side === "front" ? "frontUrl" : "backUrl";
        if (slot[key]) URL.revokeObjectURL(slot[key]);
        return { ...slot, [key]: url };
      })
    );
    if (autoOpenCrop) {
      setCropTarget({ slotId, side, src: url });
      setCropRect({ x: 0.06, y: 0.64, w: 0.88, h: 0.3 });
    }
  };

  const renderPdfPageToUrl = async (slotId, side, file, password = "") => {
    setPdfBusy(true);
    setPdfErr("");
    try {
      const pdfjs = await getPdfJs();
      const buffer = await file.arrayBuffer();
      const task = pdfjs.getDocument({
        data: new Uint8Array(buffer),
        password: password || undefined,
      });
      const pdf = await task.promise;
      const page = await pdf.getPage(1);
      const viewport = page.getViewport({ scale: 2.5 });
      const off = document.createElement("canvas");
      off.width = viewport.width;
      off.height = viewport.height;
      await page.render({
        canvasContext: off.getContext("2d"),
        viewport,
      }).promise;

      const blob = await new Promise((resolve) =>
        off.toBlob(resolve, "image/png")
      );
      if (!blob) throw new Error("PDF render fail hua.");
      const url = URL.createObjectURL(blob);
      setPdfPrompt(null);
      setPdfPass("");
      setSlotDataUrl(slotId, side, url, true);
      setMsg("PDF unlock ho gaya — ab box drag karke ID card Crop karein.");
    } catch (err) {
      const isPassError =
        err?.name === "PasswordException" ||
        String(err?.message || "").toLowerCase().includes("password");
      if (isPassError) {
        setPdfPrompt({ slotId, side, file });
        setPdfErr(
          password
            ? "Galat PDF password hai. Dobara check karke daalein."
            : "Ye password-protected PDF hai. Neeche password daalkar Unlock karein."
        );
      } else {
        setPdfPrompt(null);
        setMsg("PDF open karne me error aaya. Valid PDF ya JPG/PNG select karein.");
      }
    } finally {
      setPdfBusy(false);
    }
  };

  const handlePick = (slotId, side, file) => {
    if (!file) return;
    setMsg("");
    const isPdf =
      file.type === "application/pdf" ||
      file.name.toLowerCase().endsWith(".pdf");
    if (isPdf) {
      renderPdfPageToUrl(slotId, side, file, "");
      return;
    }
    const nextUrl = URL.createObjectURL(file);
    setSlotDataUrl(slotId, side, nextUrl, false);
  };

  const handleClearSlot = (slotId) => {
    setSlots((prev) =>
      prev.map((slot) => {
        if (slot.id !== slotId) return slot;
        if (slot.frontUrl) URL.revokeObjectURL(slot.frontUrl);
        if (slot.backUrl) URL.revokeObjectURL(slot.backUrl);
        return { ...slot, frontUrl: "", backUrl: "" };
      })
    );
  };

  const handleClearAll = () => {
    slots.forEach((slot) => {
      if (slot.frontUrl) URL.revokeObjectURL(slot.frontUrl);
      if (slot.backUrl) URL.revokeObjectURL(slot.backUrl);
    });
    setSlots(createEmptySlots());
    setPdfPrompt(null);
    setPdfPass("");
    setCropTarget(null);
    setZoom(1);
    setMsg("");
  };

  const getPointerNorm = (e) => {
    const el = cropImgRef.current;
    if (!el) return { x: 0, y: 0 };
    const rect = el.getBoundingClientRect();
    const clientX = e.touches ? e.touches[0].clientX : e.clientX;
    const clientY = e.touches ? e.touches[0].clientY : e.clientY;
    return {
      x: Math.max(0, Math.min(1, (clientX - rect.left) / rect.width)),
      y: Math.max(0, Math.min(1, (clientY - rect.top) / rect.height)),
    };
  };

  const handleCropStart = (e) => {
    dragStartRef.current = getPointerNorm(e);
  };

  const handleCropMove = (e) => {
    if (!dragStartRef.current) return;
    const p = getPointerNorm(e);
    const s = dragStartRef.current;
    const x = Math.min(s.x, p.x);
    const y = Math.min(s.y, p.y);
    const w = Math.max(0.04, Math.abs(p.x - s.x));
    const h = Math.max(0.04, Math.abs(p.y - s.y));
    setCropRect({
      x,
      y,
      w: Math.min(1 - x, w),
      h: Math.min(1 - y, h),
    });
  };

  const handleCropEnd = () => {
    dragStartRef.current = null;
  };

  const applyFreeCrop = async () => {
    if (!cropTarget) return;
    const img = await loadImage(cropTarget.src).catch(() => null);
    if (!img) return;
    const sx = Math.round(cropRect.x * img.width);
    const sy = Math.round(cropRect.y * img.height);
    const sw = Math.max(20, Math.round(cropRect.w * img.width));
    const sh = Math.max(20, Math.round(cropRect.h * img.height));
    const out = document.createElement("canvas");
    out.width = sw;
    out.height = sh;
    out.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
    const blob = await new Promise((resolve) => out.toBlob(resolve, "image/png"));
    if (!blob) return;
    const croppedUrl = URL.createObjectURL(blob);
    setSlotDataUrl(cropTarget.slotId, cropTarget.side, croppedUrl, false);
    setCropTarget(null);
    setMsg("Free crop apply ho gaya.");
  };

  useEffect(() => {
    let cancelled = false;

    async function renderSheet() {
      const canvas = canvasRef.current;
      if (!canvas) return;
      canvas.width = A4_W;
      canvas.height = A4_H;
      const ctx = canvas.getContext("2d");

      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, A4_W, A4_H);

      const loaded = await Promise.all(
        filledSlots.map(async (slot) => ({
          ...slot,
          frontImg: slot.frontUrl
            ? await loadImage(slot.frontUrl).catch(() => null)
            : null,
          backImg: slot.backUrl
            ? await loadImage(slot.backUrl).catch(() => null)
            : null,
        }))
      );

      if (cancelled) return;

      const drawUploaded = (img, x, y) => {
        if (!img) return;
        ctx.filter = grayscale ? "grayscale(100%) contrast(1.08)" : "none";
        drawCover(ctx, img, x, y, CARD_W, CARD_H, zoom);
        ctx.filter = "none";

        if (showBorder) {
          ctx.save();
          ctx.strokeStyle = "#334155";
          ctx.lineWidth = 4;
          ctx.setLineDash([14, 10]);
          ctx.beginPath();
          ctx.roundRect(x, y, CARD_W, CARD_H, 24);
          ctx.stroke();
          ctx.restore();
        }
      };

      if (layout === "side") {
        const gapX = 110;
        const gapY = 120;
        const startY = 180;
        loaded.forEach((slot, i) => {
          const rowY = startY + i * (CARD_H + gapY);
          if (rowY + CARD_H > A4_H - 80) return;
          if (slot.frontImg && slot.backImg) {
            const startX = (A4_W - (CARD_W * 2 + gapX)) / 2;
            drawUploaded(slot.frontImg, startX, rowY);
            drawUploaded(slot.backImg, startX + CARD_W + gapX, rowY);
          } else {
            const singleX = (A4_W - CARD_W) / 2;
            drawUploaded(slot.frontImg || slot.backImg, singleX, rowY);
          }
        });
      } else {
        const gapY = 110;
        const startX = (A4_W - CARD_W) / 2;
        let cursorY = 180;
        loaded.forEach((slot) => {
          if (slot.frontImg) {
            drawUploaded(slot.frontImg, startX, cursorY);
            cursorY += CARD_H + gapY;
          }
          if (slot.backImg) {
            drawUploaded(slot.backImg, startX, cursorY);
            cursorY += CARD_H + gapY;
          }
          cursorY += 60;
        });
      }

      setPreviewUrl(canvas.toDataURL("image/png"));
    }

    renderSheet();
    return () => {
      cancelled = true;
    };
  }, [slots, layout, visibleCount, showBorder, grayscale, zoom]);

  const handlePrint = () => {
    if (!hasAnyImage) {
      setMsg("Pehle kam se kam ek Front ya Back image/PDF upload karein.");
      return;
    }
    const win = window.open("", "_blank", "width=850,height=1000");
    if (!win) {
      setMsg("Browser ne popup block kiya hai. Popups allow karke Print dabayein.");
      return;
    }
    win.document.write(
      `<!doctype html><html><head><title>${shopName} - Multi ID Card A4</title>` +
        `<style>@page{size:A4 portrait;margin:0}body{margin:0;background:#fff;display:grid;place-items:center}` +
        `img{width:210mm;height:297mm;display:block}</style></head>` +
        `<body><img src="${previewUrl}" onload="setTimeout(function(){window.print();},250)" /></body></html>`
    );
    win.document.close();
  };

  const handleDownload = () => {
    if (!hasAnyImage) {
      setMsg("Pehle kam se kam ek ID card image/PDF upload karein.");
      return;
    }
    const a = document.createElement("a");
    a.href = previewUrl;
    a.download = `Multi-ID-Card-A4-${Date.now()}.png`;
    a.click();
  };

  return (
    <section className="panel stack">
      <div>
        <h2>🪪 Multi ID Card A4 Sheet Maker (PDF Password + Free Crop)</h2>
        <p className="muted">
          Sirf upload kiye gaye Front/Back hi A4 par aayenge (khali box nahi dikhega). Password wala e-Photo ID/Form ID PDF bhi yahin unlock aur free crop kar sakte hain.
        </p>
      </div>

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(160px, 1fr))",
          gap: 10,
          alignItems: "end",
        }}
      >
        <label>
          Layout
          <select
            value={layout}
            onChange={(e) => {
              const nextLayout = e.target.value;
              setLayout(nextLayout);
              if (nextLayout === "stack" && cardCount > 2) setCardCount(2);
            }}
          >
            <option value="side">Side by Side (1–4 Alag Cards)</option>
            <option value="stack">Top &amp; Bottom (1–2 Alag Cards)</option>
          </select>
        </label>

        <label>
          Upload Slots
          <select
            value={visibleCount}
            onChange={(e) => setCardCount(Number(e.target.value))}
          >
            <option value={1}>1 Card</option>
            <option value={2}>2 Alag Cards</option>
            {layout === "side" && <option value={3}>3 Alag Cards</option>}
            {layout === "side" && <option value={4}>4 Alag Cards</option>}
          </select>
        </label>

        <label>
          Zoom ({Math.round(zoom * 100)}%)
          <input
            type="range"
            min="0.85"
            max="1.4"
            step="0.05"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
          />
        </label>
      </div>

      {pdfPrompt && (
        <form
          className="pay-upi-box"
          onSubmit={(e) => {
            e.preventDefault();
            renderPdfPageToUrl(
              pdfPrompt.slotId,
              pdfPrompt.side,
              pdfPrompt.file,
              pdfPass
            );
          }}
        >
          <strong>
            🔐 Locked PDF: {pdfPrompt.file.name} (Card {pdfPrompt.slotId}{" "}
            {pdfPrompt.side})
          </strong>
          <div className="inline-row">
            <input
              type="password"
              placeholder="PDF password daalein (jaise NAME1998)"
              value={pdfPass}
              onChange={(e) => setPdfPass(e.target.value)}
              style={{ flex: 1, minWidth: 180 }}
            />
            <button type="submit" className="btn-dark" disabled={pdfBusy}>
              {pdfBusy ? "Opening..." : "Unlock PDF"}
            </button>
            <button
              type="button"
              className="btn-red"
              onClick={() => {
                setPdfPrompt(null);
                setPdfPass("");
                setPdfErr("");
              }}
            >
              Cancel
            </button>
          </div>
          {pdfErr && <p className="error-text">{pdfErr}</p>}
        </form>
      )}

      {cropTarget && (
        <div className="pay-upi-box">
          <div className="pay-upi-head">
            <strong>
              ✂️ Free Crop — Card {cropTarget.slotId} ({cropTarget.side})
            </strong>
            <div className="inline-row">
              <button type="button" className="btn-dark" onClick={applyFreeCrop}>
                Apply Crop
              </button>
              <button
                type="button"
                className="pay-copy-btn"
                onClick={() => setCropTarget(null)}
              >
                Close
              </button>
            </div>
          </div>
          <p className="muted" style={{ fontSize: "0.75rem" }}>
            Image par mouse ya ungli drag karke apni pasand ka hissa select karein.
          </p>
          <div
            style={{
              position: "relative",
              width: "fit-content",
              maxWidth: "100%",
              margin: "0 auto",
              userSelect: "none",
              touchAction: "none",
              cursor: "crosshair",
            }}
            onMouseDown={handleCropStart}
            onMouseMove={handleCropMove}
            onMouseUp={handleCropEnd}
            onMouseLeave={handleCropEnd}
            onTouchStart={handleCropStart}
            onTouchMove={handleCropMove}
            onTouchEnd={handleCropEnd}
          >
            <img
              ref={cropImgRef}
              src={cropTarget.src}
              alt="Crop source"
              draggable={false}
              style={{
                display: "block",
                maxWidth: "100%",
                maxHeight: 420,
                borderRadius: 8,
              }}
            />
            <div
              style={{
                position: "absolute",
                left: `${cropRect.x * 100}%`,
                top: `${cropRect.y * 100}%`,
                width: `${cropRect.w * 100}%`,
                height: `${cropRect.h * 100}%`,
                border: "2.5px solid #0f766e",
                background: "rgba(15, 118, 110, 0.16)",
                boxShadow: "0 0 0 9999px rgba(15, 23, 42, 0.35)",
                pointerEvents: "none",
              }}
            />
          </div>
        </div>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(260px, 1fr))",
          gap: 12,
        }}
      >
        {activeSlots.map((slot) => (
          <div
            key={slot.id}
            style={{
              border: "1px solid #e2e8f0",
              borderRadius: 12,
              padding: 12,
              background: "#f8fafc",
              display: "flex",
              flexDirection: "column",
              gap: 8,
            }}
          >
            <div
              style={{
                display: "flex",
                justifyContent: "space-between",
                alignItems: "center",
                gap: 8,
              }}
            >
              <strong style={{ fontSize: "0.86rem" }}>Card {slot.id}</strong>
              {(slot.frontUrl || slot.backUrl) && (
                <button
                  type="button"
                  className="pay-copy-btn"
                  style={{ padding: "3px 8px", fontSize: "0.7rem" }}
                  onClick={() => handleClearSlot(slot.id)}
                >
                  Clear Row
                </button>
              )}
            </div>

            <div className="qrp-two">
              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label
                  className="qrp-dropzone"
                  style={{ padding: "12px 8px", background: "#ffffff" }}
                >
                  <strong style={{ fontSize: "0.78rem" }}>
                    {slot.frontUrl ? "Front ✅" : "+ Front"}
                  </strong>
                  <span className="muted" style={{ fontSize: "0.68rem" }}>
                    Image / PDF
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    hidden
                    onChange={(e) => {
                      handlePick(slot.id, "front", e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {slot.frontUrl && (
                  <button
                    type="button"
                    className="pay-copy-btn"
                    style={{ padding: "4px 8px", fontSize: "0.72rem" }}
                    onClick={() => {
                      setCropTarget({
                        slotId: slot.id,
                        side: "front",
                        src: slot.frontUrl,
                      });
                      setCropRect({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
                    }}
                  >
                    ✂️ Crop Front
                  </button>
                )}
              </div>

              <div style={{ display: "flex", flexDirection: "column", gap: 6 }}>
                <label
                  className="qrp-dropzone"
                  style={{ padding: "12px 8px", background: "#ffffff" }}
                >
                  <strong style={{ fontSize: "0.78rem" }}>
                    {slot.backUrl ? "Back ✅" : "+ Back"}
                  </strong>
                  <span className="muted" style={{ fontSize: "0.68rem" }}>
                    Image / PDF
                  </span>
                  <input
                    type="file"
                    accept="image/*,application/pdf"
                    hidden
                    onChange={(e) => {
                      handlePick(slot.id, "back", e.target.files?.[0]);
                      e.target.value = "";
                    }}
                  />
                </label>
                {slot.backUrl && (
                  <button
                    type="button"
                    className="pay-copy-btn"
                    style={{ padding: "4px 8px", fontSize: "0.72rem" }}
                    onClick={() => {
                      setCropTarget({
                        slotId: slot.id,
                        side: "back",
                        src: slot.backUrl,
                      });
                      setCropRect({ x: 0.05, y: 0.05, w: 0.9, h: 0.9 });
                    }}
                  >
                    ✂️ Crop Back
                  </button>
                )}
              </div>
            </div>
          </div>
        ))}
      </div>

      <div className="inline-row" style={{ gap: 16 }}>
        <label style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <input
            type="checkbox"
            checked={showBorder}
            onChange={(e) => setShowBorder(e.target.checked)}
            style={{ width: "auto" }}
          />
          <span>Cut Border Dikhayein</span>
        </label>

        <label style={{ flexDirection: "row", alignItems: "center", gap: 6 }}>
          <input
            type="checkbox"
            checked={grayscale}
            onChange={(e) => setGrayscale(e.target.checked)}
            style={{ width: "auto" }}
          />
          <span>B&amp;W Xerox Mode</span>
        </label>
      </div>

      {msg && <p className="error-text">{msg}</p>}

      <div className="inline-row">
        <button type="button" className="btn-dark" onClick={handlePrint}>
          🖨️ Print A4 Sheet
        </button>
        <button type="button" className="pay-copy-btn" onClick={handleDownload}>
          ⬇ Download PNG (300 DPI)
        </button>
        <button type="button" className="btn-red" onClick={handleClearAll}>
          Clear All
        </button>
      </div>

      <canvas ref={canvasRef} style={{ display: "none" }} />

      {hasAnyImage && previewUrl && (
        <div
          style={{
            background: "#e2e8f0",
            padding: 12,
            borderRadius: 12,
            display: "grid",
            placeItems: "center",
          }}
        >
          <img
            src={previewUrl}
            alt="A4 Multi ID Card Preview"
            style={{
              width: "100%",
              maxWidth: 340,
              background: "#ffffff",
              borderRadius: 6,
              boxShadow: "0 8px 24px rgba(15, 23, 42, 0.14)",
            }}
          />
        </div>
      )}
    </section>
  );
}


