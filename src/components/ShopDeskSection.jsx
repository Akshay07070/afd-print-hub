import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  deleteOrderFile,
  getOrderFile,
  saveOrderFile,
} from "../utils/orderFilesDb";

const escapeHtml = (value) =>
  String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const extractOrderAmount = (order) => {
  if (Number(order.totalAmount) > 0) return Number(order.totalAmount);
  const match = String(order.paymentLabel || "").match(/₹\s*(\d+(?:\.\d+)?)/);
  return match ? Number(match[1]) || 0 : 0;
};

const normalizeBaseUrl = (raw) => {
  const cleaned = String(raw || "").trim().replace(/\/+$/, "");
  if (!cleaned) return window.location.origin;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  const isLocalIp = /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(
    cleaned
  );
  return `${isLocalIp ? "http" : "https"}://${cleaned}`;
};

const isLoopbackHost = (urlStr) => {
  try {
    const host = new URL(urlStr).hostname;
    return host === "localhost" || host === "127.0.0.1" || host === "::1";
  } catch {
    return true;
  }
};

const buildWhatsAppLink = (targetDigits, message) => {
  const qs = new URLSearchParams({ text: message }).toString();
  const base = targetDigits
    ? ["https://wa.me", targetDigits].join("/")
    : "https://wa.me";
  return `${base}?${qs}`;
};

const QUICK_STEPS = [
  {
    id: 1,
    tag: "STEP 1 • LINK & QR SHARE",
    title: "Share customer link or counter QR",
    desc: "Mobile scan ke liye live site URL (https://...) ya PC ka Wi-Fi IP (http://192.168.x.x:5173) save karein.",
  },
  {
    id: 2,
    tag: "STEP 2 • REVIEW & APPROVAL",
    title: "Review and organize uploads",
    desc: "Incoming file row check karein. Permission Mode ON rakhne par aap har file Accept ya Decline kar sakte hain.",
  },
  {
    id: 3,
    tag: "STEP 3 • PRINT & HISAB",
    title: "Print, WhatsApp ready alert, and daily total",
    desc: "Print ke baad customer ko 1-click WhatsApp Ready message bhejein aur upar Cash vs UPI daily total dekhein.",
  },
];

export default function ShopDeskSection({
  user,
  defaultShopName,
  defaultUpiId,
  orders,
  setOrders,
  onSaveShopProfile,
}) {
  const directInputRef = useRef(null);
  const mobileUrlInputRef = useRef(null);
  const printedIdsRef = useRef(new Set());

  const [shopName, setShopName] = useState(
    user.shopName || defaultShopName || ""
  );
  const [upiId, setUpiId] = useState(user.upiId || defaultUpiId || "");
  const [bwRate, setBwRate] = useState(user.bwRate || 2);
  const [colorRate, setColorRate] = useState(user.colorRate || 10);
  const [publicBaseUrl, setPublicBaseUrl] = useState(
    () => user.publicBaseUrl || localStorage.getItem("afd_v5_public_url") || ""
  );
  const [quickUrlInput, setQuickUrlInput] = useState(
    () => user.publicBaseUrl || localStorage.getItem("afd_v5_public_url") || ""
  );
  const [showQuickUrlBox, setShowQuickUrlBox] = useState(false);
  const [showSetup, setShowSetup] = useState(false);

  const [activeStep, setActiveStep] = useState(2);
  const [autoPrint, setAutoPrint] = useState(false);
  const [permissionMode, setPermissionMode] = useState(false);
  const [autoDeleteMins, setAutoDeleteMins] = useState("5");
  const [queueActive, setQueueActive] = useState(true);
  const [queueSearch, setQueueSearch] = useState("");
  const [msg, setMsg] = useState("");

  useEffect(() => {
    const savedUrl =
      user.publicBaseUrl || localStorage.getItem("afd_v5_public_url") || "";
    setShopName(user.shopName || defaultShopName || "");
    setUpiId(user.upiId || defaultUpiId || "");
    setBwRate(user.bwRate || 2);
    setColorRate(user.colorRate || 10);
    setPublicBaseUrl(savedUrl);
    setQuickUrlInput(savedUrl);
  }, [
    user.phone,
    user.shopName,
    user.upiId,
    user.bwRate,
    user.colorRate,
    user.publicBaseUrl,
    defaultShopName,
    defaultUpiId,
  ]);

  const activeShop = (
    shopName.trim() ||
    defaultShopName ||
    "My Print Shop"
  ).trim();
  const activeUpi = (upiId.trim() || defaultUpiId || "").trim();
  const safeBw = Math.max(1, Number(bwRate) || 2);
  const safeColor = Math.max(1, Number(colorRate) || 10);
  const resolvedBaseUrl = normalizeBaseUrl(publicBaseUrl);
  const usingLoopback = isLoopbackHost(resolvedBaseUrl);

  const qrPrintUrl = `${resolvedBaseUrl}/qr-print?shop=${encodeURIComponent(
    activeShop
  )}&upi=${encodeURIComponent(activeUpi)}&owner=${encodeURIComponent(
    user.phone || ""
  )}&bw=${encodeURIComponent(safeBw)}&color=${encodeURIComponent(safeColor)}`;

  const myOrders = orders.filter(
    (o) =>
      o.ownerPhone === user.phone ||
      (!o.ownerPhone &&
        o.shopName &&
        o.shopName.toLowerCase() === activeShop.toLowerCase())
  );

  const visibleOrders = myOrders.filter((o) => {
    const q = queueSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.fileName || "").toLowerCase().includes(q) ||
      String(o.customerName || "").toLowerCase().includes(q) ||
      String(o.customerPhone || "").toLowerCase().includes(q) ||
      String(o.tokenNo || "").toLowerCase().includes(q)
    );
  });

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayOrders = myOrders.filter(
    (o) => !o.createdAt || o.createdAt >= todayStart.getTime()
  );

  let cashTotal = 0;
  let upiTotal = 0;
  let cashCount = 0;
  let upiCount = 0;

  todayOrders.forEach((o) => {
    const label = String(o.paymentLabel || "").toLowerCase();
    const amt = extractOrderAmount(o);
    if (
      label.includes("upi") ||
      label.includes("online") ||
      label.includes("wallet")
    ) {
      upiTotal += amt;
      upiCount += 1;
    } else if (label.includes("cash") || amt > 0) {
      cashTotal += amt;
      cashCount += 1;
    }
  });

  const grandTotal = cashTotal + upiTotal;
  const ownerDigits = String(user.phone || "").replace(/\D/g, "").slice(-10);
  const ownerWaTarget = ownerDigits.length === 10 ? `91${ownerDigits}` : "";
  const todaySummaryText = [
    `*${activeShop} - Daily Hisab (${new Date().toLocaleDateString("en-IN")})*`,
    `Cash: ₹${cashTotal.toFixed(2)} (${cashCount} orders)`,
    `UPI / Wallet: ₹${upiTotal.toFixed(2)} (${upiCount} orders)`,
    `Total Kamai: ₹${grandTotal.toFixed(2)} (${todayOrders.length} orders)`,
  ].join("\n");
  const ownerHisabWaUrl = buildWhatsAppLink(ownerWaTarget, todaySummaryText);

  const handleQuickSaveMobileUrl = (e) => {
    e.preventDefault();
    const raw = quickUrlInput.trim();
    if (!raw) {
      setMsg("Kripya apni live URL (https://...) ya PC Wi-Fi IP daalein.");
      return;
    }
    const normalized = normalizeBaseUrl(raw);
    if (isLoopbackHost(normalized)) {
      setMsg(
        "127.0.0.1 ya localhost mobile par nahi khulega. Live Vercel link (https://...) ya PC IP (192.168.x.x:5173) daalein."
      );
      return;
    }
    localStorage.setItem("afd_v5_public_url", normalized);
    setPublicBaseUrl(normalized);
    setQuickUrlInput(normalized);
    setShowQuickUrlBox(false);
    onSaveShopProfile({
      shopName: activeShop,
      upiId: activeUpi,
      bwRate: safeBw,
      colorRate: safeColor,
      publicBaseUrl: normalized,
    });
    setMsg(`Mobile QR URL save ho gaya: ${normalized}`);
  };

  const resolveOrderUrl = async (order) => {
    try {
      const storedBlob = await getOrderFile(order.id);
      if (storedBlob) return URL.createObjectURL(storedBlob);
    } catch {
      // Fallback neeche check hoga
    }
    if (order.fileUrl && !String(order.fileUrl).startsWith("blob:")) {
      return order.fileUrl;
    }
    return "";
  };

  const handlePrintOrder = async (order) => {
    const src = await resolveOrderUrl(order);
    if (!src) {
      setMsg("File nahi mili. Customer ko dobara upload karne bolein.");
      return;
    }
    setOrders((prev) =>
      prev.map((x) =>
        x.id === order.id ? { ...x, status: "Printing", approved: true } : x
      )
    );
    const isPdfFile =
      order.isPdf || String(order.fileName).toLowerCase().endsWith(".pdf");
    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      setMsg("Browser ne popup block kiya hai. Popups allow karein.");
      return;
    }
    if (isPdfFile) {
      win.document.write(
        `<!doctype html><html><head><title>${escapeHtml(
          order.fileName
        )}</title></head>` +
          `<body style="margin:0"><iframe src="${src}" style="border:0;width:100vw;height:100vh" ` +
          `onload="setTimeout(function(){window.print();},400)"></iframe></body></html>`
      );
      win.document.close();
      return;
    }
    win.document.write(
      `<!doctype html><html><head><title>${escapeHtml(
        order.fileName
      )}</title>` +
        `<style>@page{margin:0}body{margin:0;display:grid;place-items:center;min-height:100vh;background:#fff}` +
        `img{max-width:100%;max-height:100vh;object-fit:contain}</style></head>` +
        `<body><img src="${src}" onload="setTimeout(function(){window.print();},250)" /></body></html>`
    );
    win.document.close();
  };

  useEffect(() => {
    if (!autoPrint || !queueActive || permissionMode) return;
    const nextPending = myOrders.find(
      (o) => o.status === "Pending" && !printedIdsRef.current.has(o.id)
    );
    if (nextPending) {
      printedIdsRef.current.add(nextPending.id);
      handlePrintOrder(nextPending);
    }
  }, [autoPrint, queueActive, permissionMode, myOrders]);

  useEffect(() => {
    const mins = Number(autoDeleteMins);
    if (!mins || mins <= 0) return undefined;
    const timer = setInterval(() => {
      const cutoff = Date.now() - mins * 60 * 1000;
      setOrders((prev) => {
        const removable = prev.filter(
          (o) =>
            o.status === "Completed" &&
            (o.completedAt || o.createdAt || 0) < cutoff
        );
        if (!removable.length) return prev;
        removable.forEach((r) => deleteOrderFile(r.id));
        const ids = new Set(removable.map((r) => r.id));
        return prev.filter((o) => !ids.has(o.id));
      });
    }, 15000);
    return () => clearInterval(timer);
  }, [autoDeleteMins, setOrders]);

  const handleDirectUpload = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    const orderId = `AFD-${Date.now()}`;
    const tokenNo = `D-${String(Date.now()).slice(-3)}`;
    const isPdf =
      picked.type === "application/pdf" ||
      picked.name.toLowerCase().endsWith(".pdf");
    try {
      await saveOrderFile(orderId, picked);
      const newOrder = {
        id: orderId,
        tokenNo,
        ownerPhone: user.phone || "",
        shopName: activeShop,
        toolTitle: "Direct Upload • A4",
        fileName: picked.name,
        isPdf,
        customerName: "Counter Direct",
        customerPhone: user.phone || "Desk",
        orderType: "Direct Upload",
        pages: 1,
        copies: 1,
        totalAmount: safeBw,
        paymentLabel: `Cash at Desk ₹${safeBw}.00`,
        status: permissionMode ? "Awaiting Approval" : "Pending",
        time: new Date().toLocaleTimeString("en-IN"),
        createdAt: Date.now(),
      };
      setOrders((prev) => [newOrder, ...prev]);
      setMsg(`Direct file queue me add ho gayi: ${picked.name}`);
    } catch {
      setMsg("File upload karne me error aaya.");
    }
  };

  const handleDownloadQrPng = () => {
    const svgEl = document.getElementById("desk-qr-svg");
    if (!svgEl) return;
    const xml = new XMLSerializer().serializeToString(svgEl);
    const img = new Image();
    img.onload = () => {
      const canvas = Object.assign(document.createElement("canvas"), {
        width: 900,
        height: 900,
      });
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#ffffff";
      ctx.fillRect(0, 0, 900, 900);
      ctx.drawImage(img, 60, 60, 780, 780);
      const a = document.createElement("a");
      a.href = canvas.toDataURL("image/png");
      a.download = `${activeShop.replace(/\s+/g, "-")}-QR.png`;
      a.click();
      setMsg("QR Code PNG download ho gaya.");
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };

  const handlePrintPosterA4 = () => {
    if (usingLoopback) {
      setShowQuickUrlBox(true);
      setTimeout(() => mobileUrlInputRef.current?.focus(), 60);
      setMsg(
        "QR me 127.0.0.1 / localhost laga hai — upar yellow box me apni live URL ya PC IP save karein."
      );
      return;
    }
    const svgEl = document.getElementById("desk-qr-svg");
    if (!svgEl) {
      setMsg("QR load hone ke baad dobara try karein.");
      return;
    }
    const svgMarkup = new XMLSerializer().serializeToString(svgEl);
    const safeShop = escapeHtml(activeShop);
    const safeUpi = escapeHtml(activeUpi);

    const win = window.open("", "_blank", "width=760,height=980");
    if (!win) {
      setMsg("Browser ne popup block kiya hai. Popups allow karein.");
      return;
    }

    win.document.write(
      `<!doctype html><html><head><meta charset="utf-8" /><title>${safeShop} - A4 QR Poster</title>` +
        `<style>` +
        `@page{size:A4 portrait;margin:0}` +
        `*{box-sizing:border-box;margin:0;padding:0}` +
        `body{width:210mm;height:297mm;margin:0 auto;font-family:"Noto Sans Devanagari",system-ui,-apple-system,sans-serif;background:#fff;color:#0f172a;display:flex;align-items:center;justify-content:center;padding:12mm}` +
        `.poster{width:100%;height:100%;border:4px solid #3730a3;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;text-align:center}` +
        `.head{background:linear-gradient(120deg,#312e81,#4f46e5);color:#fff;padding:24px 20px}` +
        `.badge{display:inline-block;background:#facc15;color:#111827;font-size:12px;font-weight:800;padding:5px 16px;border-radius:999px;margin-bottom:10px}` +
        `.head h1{font-size:28px;font-weight:800;line-height:1.2}` +
        `.head p{font-size:13px;color:#e0e7ff;margin-top:6px}` +
        `.mid{padding:18px 24px;display:flex;flex-direction:column;align-items:center;gap:12px}` +
        `.mr{font-size:22px;font-weight:800;color:#1e1b4b}` +
        `.hi{font-size:18px;font-weight:700;color:#4338ca;margin-top:-6px}` +
        `.qr-wrap{padding:14px;border:3px dashed #4f46e5;border-radius:18px;background:#fff;line-height:0}` +
        `.qr-wrap svg{width:76mm;height:76mm}` +
        `.rates{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:12px}` +
        `.rbox{padding:10px 12px;border-radius:12px;font-size:15px;font-weight:800;border:1.5px solid #cbd5e1;background:#f8fafc}` +
        `.rbox.clr{background:#fef3c7;border-color:#fcd34d;color:#92400e}` +
        `.steps{width:100%;text-align:left;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:12px;padding:14px 18px;font-size:13.5px;line-height:1.7}` +
        `.foot{background:#eef2ff;border-top:1.5px solid #c7d2fe;padding:12px 16px;font-size:13px;color:#1e293b}` +
        `.url{font-family:monospace;font-size:11px;color:#475569;margin-top:4px;word-break:break-all}` +
        `</style></head><body>` +
        `<div class="poster">` +
        `<div class="head"><div class="badge">सेल्फ-सर्व्हिस QR प्रिंट • SELF-SERVICE PRINT</div><h1>${safeShop}</h1><p>PDF • फोटो • आधार • पॅन कार्ड • ऑनलाइन फॉर्म प्रिंट</p></div>` +
        `<div class="mid">` +
        `<div class="mr">QR स्कॅन करा आणि प्रिंट पाठवा</div>` +
        `<div class="hi">QR स्कैन करें और प्रिंट भेजें</div>` +
        `<div class="qr-wrap">${svgMarkup}</div>` +
        `<div class="rates"><div class="rbox">B&amp;W Print: ₹${safeBw} / page</div><div class="rbox clr">Color Print: ₹${safeColor} / page</div></div>` +
        `<div class="steps">` +
        `<div><strong>1.</strong> मोबाईल कॅमेऱ्याने QR कोड स्कॅन करा (फोन कैमरे से स्कैन करें)</div>` +
        `<div><strong>2.</strong> PDF, JPG किंवा PNG फाईल अपलोड करा (B&amp;W / Color निवडा)</div>` +
        `<div><strong>3.</strong> टोकन नंबर घ्या — UPI किंवा काउंटरवर कॅश द्या (ऑनलाइन या नकद दें)</div>` +
        `</div></div>` +
        `<div class="foot"><strong>${safeShop}</strong> • <strong>UPI:</strong> ${safeUpi}<div class="url">${escapeHtml(
          qrPrintUrl
        )}</div></div>` +
        `</div>` +
        `<script>setTimeout(function(){window.print();},250);</script>` +
        `</body></html>`
    );
    win.document.close();
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!activeShop) {
      setMsg("Kripya apni Dukan ka naam daalein.");
      return;
    }
    if (!activeUpi.includes("@")) {
      setMsg("Valid UPI ID daalein (jaise yourshop@upi ya 9876543210@ybl).");
      return;
    }
    const cleanBase = publicBaseUrl.trim()
      ? normalizeBaseUrl(publicBaseUrl)
      : "";
    if (cleanBase) {
      localStorage.setItem("afd_v5_public_url", cleanBase);
    } else {
      localStorage.removeItem("afd_v5_public_url");
    }
    setPublicBaseUrl(cleanBase);
    setQuickUrlInput(cleanBase);
    onSaveShopProfile({
      shopName: activeShop,
      upiId: activeUpi,
      bwRate: safeBw,
      colorRate: safeColor,
      publicBaseUrl: cleanBase,
    });
    setShowSetup(false);
    setShowQuickUrlBox(false);
    setMsg("Dukan naam, UPI ID, rates aur mobile QR URL save ho gaye.");
  };

  const handleSaveOrder = async (order) => {
    const src = await resolveOrderUrl(order);
    if (!src) {
      setMsg("File nahi mili.");
      return;
    }
    const a = document.createElement("a");
    a.href = src;
    a.download = order.fileName || "AFD-Order";
    document.body.appendChild(a);
    a.click();
    a.remove();
  };

  const handleWhatsAppReady = (order) => {
    const phoneDigits = String(order.customerPhone || "")
      .replace(/\D/g, "")
      .slice(-10);
    const customerWaTarget = phoneDigits.length === 10 ? `91${phoneDigits}` : "";
    const tokenPart = order.tokenNo ? `Token ${order.tokenNo}` : "Aapka order";
    const readyText =
      `Namaste ${order.customerName || "Customer"},\n` +
      `*${activeShop}* par ${tokenPart} (${order.fileName}) *Print Ready* hai ✅\n` +
      `Payment: ${order.paymentLabel}\n` +
      `Kripya counter se collect kar lein.`;
    const waUrl = buildWhatsAppLink(customerWaTarget, readyText);
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

  const handleClearCompleted = () => {
    const completed = myOrders.filter((o) => o.status === "Completed");
    if (!completed.length) {
      setMsg("Clear karne ke liye koi Completed job nahi hai.");
      return;
    }
    completed.forEach((c) => deleteOrderFile(c.id));
    const ids = new Set(completed.map((c) => c.id));
    setOrders((prev) => prev.filter((o) => !ids.has(o.id)));
    setMsg(`${completed.length} completed job(s) clear ho gayi.`);
  };

  const currentGuide =
    QUICK_STEPS.find((s) => s.id === activeStep) || QUICK_STEPS[1];

  return (
    <div className="sdesk-wrap">
      <input
        ref={directInputRef}
        type="file"
        accept="application/pdf,image/jpeg,image/png,image/webp"
        hidden
        onChange={handleDirectUpload}
      />

      <div style={{ position: "fixed", left: -9999, top: -9999 }}>
        <QRCodeSVG id="desk-qr-svg" value={qrPrintUrl} size={260} includeMargin />
      </div>

      {usingLoopback && (
        <section
          className="panel"
          style={{
            background: "#fffbeb",
            border: "1.5px solid #f59e0b",
            display: "flex",
            flexDirection: "column",
            gap: 10,
          }}
        >
          <div
            style={{
              display: "flex",
              justifyContent: "space-between",
              alignItems: "center",
              gap: 12,
              flexWrap: "wrap",
            }}
          >
            <div>
              <strong style={{ color: "#92400e", fontSize: "0.88rem" }}>
                ⚠️ QR abhi 127.0.0.1 / localhost par bana hai — customer ke phone me nahi khulega
              </strong>
              <p className="muted" style={{ fontSize: "0.78rem", marginTop: 2 }}>
                Same Wi-Fi testing ke liye PC par{" "}
                <code>npm run dev -- --host</code> chalayein aur PC IP (jaise{" "}
                <code>http://192.168.1.5:5173</code>) ya live domain (jaise{" "}
                <code>https://vercel.app</code>) save karein.
              </p>
            </div>
            <button
              type="button"
              className="btn-amber"
              onClick={() => {
                setShowQuickUrlBox((prev) => !prev);
                setTimeout(() => mobileUrlInputRef.current?.focus(), 50);
              }}
            >
              {showQuickUrlBox ? "Close" : "Set Mobile URL"}
            </button>
          </div>

          {showQuickUrlBox && (
            <form
              onSubmit={handleQuickSaveMobileUrl}
              style={{
                display: "flex",
                gap: 8,
                flexWrap: "wrap",
                alignItems: "center",
              }}
            >
              <input
                ref={mobileUrlInputRef}
                type="text"
                placeholder="https://vercel.app ya http://192.168.1.5:5173"
                value={quickUrlInput}
                onChange={(e) => setQuickUrlInput(e.target.value)}
                style={{ flex: "1 1 260px", background: "#ffffff" }}
              />
              <button type="submit" className="sdesk-btn-primary">
                Save URL
              </button>
            </form>
          )}
        </section>
      )}

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 12,
        }}
      >
        <div className="panel" style={{ borderTop: "3px solid #d97706" }}>
          <span className="muted" style={{ fontSize: "0.7rem", fontWeight: 700 }}>
            AAJ KA CASH
          </span>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: 2 }}>
            ₹{cashTotal.toFixed(2)}
          </div>
          <span className="muted" style={{ fontSize: "0.74rem" }}>
            {cashCount} cash order(s)
          </span>
        </div>

        <div className="panel" style={{ borderTop: "3px solid #0f766e" }}>
          <span className="muted" style={{ fontSize: "0.7rem", fontWeight: 700 }}>
            AAJ KA UPI / WALLET
          </span>
          <div style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: 2 }}>
            ₹{upiTotal.toFixed(2)}
          </div>
          <span className="muted" style={{ fontSize: "0.74rem" }}>
            {upiCount} online order(s)
          </span>
        </div>

        <div
          className="panel"
          style={{
            borderTop: "3px solid #4f46e5",
            display: "flex",
            flexDirection: "column",
            justifyContent: "space-between",
            gap: 8,
          }}
        >
          <div>
            <span
              className="muted"
              style={{ fontSize: "0.7rem", fontWeight: 700 }}
            >
              AAJ KI TOTAL KAMAI
            </span>
            <div style={{ fontSize: "1.35rem", fontWeight: 800, marginTop: 2 }}>
              ₹{grandTotal.toFixed(2)}
            </div>
          </div>
          <a
            href={ownerHisabWaUrl}
            target="_blank"
            rel="noreferrer"
            className="upi-link"
            style={{ padding: "5px 10px", fontSize: "0.74rem" }}
          >
            📲 WhatsApp Hisab Bhejein
          </a>
        </div>
      </section>

      <section className="sdesk-hero">
        <div className="sdesk-head">
          <div className="sdesk-icon-box">🏪</div>
          <div className="sdesk-title-col">
            <h2>{activeShop}</h2>
            <a href={qrPrintUrl} target="_blank" rel="noreferrer">
              🔗 {qrPrintUrl}
            </a>
          </div>
          <button
            type="button"
            className="sdesk-edit-pill"
            onClick={() => setShowSetup((v) => !v)}
          >
            ⚙️ {showSetup ? "Close Setup" : "Shop & UPI Settings"}
          </button>
        </div>

        <div className="sdesk-actions">
          <button
            type="button"
            className="sdesk-btn-primary"
            onClick={() => directInputRef.current?.click()}
            onMouseEnter={() => setActiveStep(2)}
          >
            ☁️ + Direct Upload File
          </button>
          <button
            type="button"
            className="sdesk-btn-light"
            onClick={() => {
              navigator.clipboard?.writeText(qrPrintUrl);
              setMsg("Customer link copy ho gaya!");
            }}
            onMouseEnter={() => setActiveStep(1)}
          >
            📋 Copy Customer Link
          </button>
          <button
            type="button"
            className="sdesk-btn-light"
            onClick={handleDownloadQrPng}
            onMouseEnter={() => setActiveStep(1)}
          >
            ⬇ Download QR Code
          </button>
          <button
            type="button"
            className="sdesk-btn-light"
            onClick={handlePrintPosterA4}
            onMouseEnter={() => setActiveStep(1)}
          >
            🖨️ QR Poster (A4)
          </button>
          <a
            className="sdesk-btn-light"
            href={qrPrintUrl}
            target="_blank"
            rel="noreferrer"
            style={{ textDecoration: "none" }}
          >
            ↗ Open Customer Page
          </a>
        </div>

        {showSetup && (
          <form className="sdesk-setup-grid" onSubmit={handleSaveProfile}>
            <label>
              Dukan ka Naam
              <input
                type="text"
                value={shopName}
                onChange={(e) => setShopName(e.target.value)}
              />
            </label>
            <label>
              Dukan UPI ID
              <input
                type="text"
                placeholder="yourshop@ybl"
                value={upiId}
                onChange={(e) => setUpiId(e.target.value)}
              />
            </label>
            <label>
              B&amp;W (₹/page)
              <input
                type="number"
                min="1"
                value={bwRate}
                onChange={(e) => setBwRate(e.target.value)}
              />
            </label>
            <label>
              Color (₹/page)
              <input
                type="number"
                min="1"
                value={colorRate}
                onChange={(e) => setColorRate(e.target.value)}
              />
            </label>
            <label style={{ gridColumn: "1 / -1" }}>
              Customer Base URL / Wi-Fi IP (Mobile QR Scan ke liye)
              <input
                type="text"
                placeholder="http://192.168.1.5:5173 ya https://vercel.app"
                value={publicBaseUrl}
                onChange={(e) => setPublicBaseUrl(e.target.value)}
              />
            </label>
            <button type="submit" className="sdesk-btn-primary">
              💾 Save Details
            </button>
          </form>
        )}
      </section>

      <section className="sdesk-guide">
        <div className="sdesk-guide-qr">
          <QRCodeSVG value={qrPrintUrl} size={78} includeMargin />
        </div>
        <div className="sdesk-guide-body">
          <span className="sdesk-guide-kicker">{currentGuide.tag}</span>
          <h3>{currentGuide.title}</h3>
          <p>{currentGuide.desc}</p>
          <div className="sdesk-step-tabs">
            {QUICK_STEPS.map((st) => (
              <button
                key={st.id}
                type="button"
                className={
                  activeStep === st.id ? "sdesk-step active" : "sdesk-step"
                }
                onMouseEnter={() => setActiveStep(st.id)}
                onFocus={() => setActiveStep(st.id)}
                onClick={() => setActiveStep(st.id)}
              >
                <span>{st.id}</span>{" "}
                {st.id === 1
                  ? "Share link / QR"
                  : st.id === 2
                  ? "Review the queue"
                  : "Print or manage"}
              </button>
            ))}
          </div>
        </div>
      </section>

      <section className="sdesk-controls">
        <div className="sdesk-ctrl-row">
          <label className="sdesk-toggle">
            <span>Auto-Print Mode</span>
            <input
              type="checkbox"
              checked={autoPrint}
              onChange={(e) => {
                setAutoPrint(e.target.checked);
                setActiveStep(3);
              }}
            />
            <i />
          </label>

          <label className="sdesk-toggle">
            <span>Permission Mode (Approval Required)</span>
            <input
              type="checkbox"
              checked={permissionMode}
              onChange={(e) => {
                setPermissionMode(e.target.checked);
                setActiveStep(2);
              }}
            />
            <i />
          </label>

          <div className="sdesk-autodel">
            <span>↻ Auto-Delete Completed</span>
            <select
              value={autoDeleteMins}
              onChange={(e) => setAutoDeleteMins(e.target.value)}
            >
              <option value="5">5 Minutes (Default)</option>
              <option value="15">15 Minutes</option>
              <option value="60">1 Hour</option>
              <option value="0">Never</option>
            </select>
          </div>

          <button
            type="button"
            className={
              queueActive ? "sdesk-status-pill" : "sdesk-status-pill paused"
            }
            onClick={() => setQueueActive((v) => !v)}
          >
            {queueActive ? "❚❚ Queue Active" : "▶ Queue Paused"}
          </button>
        </div>

        <div className="sdesk-ctrl-row">
          <button
            type="button"
            className="sdesk-clear-btn"
            onClick={handleClearCompleted}
          >
            🧹 Clear Completed Jobs
          </button>
          <input
            className="sdesk-search"
            type="text"
            placeholder="Filter customer, token ya filename..."
            value={queueSearch}
            onChange={(e) => setQueueSearch(e.target.value)}
          />
        </div>
      </section>

      {msg && (
        <div className="toast-bar">
          <span>{msg}</span>
          <button type="button" onClick={() => setMsg("")}>
            ×
          </button>
        </div>
      )}

      <section className="panel adm-table-card">
        <h2 className="adm-card-title">
          🖨️ Incoming Print Queue ({visibleOrders.length})
        </h2>
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>TOKEN / FILE</th>
                <th>CUSTOMER</th>
                <th>PAGES</th>
                <th>PAYMENT</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={6} className="muted">
                    Abhi queue me koi incoming upload nahi hai. Upar se Link/QR share karein ya Direct Upload dabayein.
                  </td>
                </tr>
              ) : (
                visibleOrders.map((o) => (
                  <tr key={o.id}>
                    <td>
                      <strong>
                        {o.tokenNo ? `[${o.tokenNo}] ` : ""}
                        {o.fileName}
                      </strong>
                      <div className="muted">{o.toolTitle}</div>
                    </td>
                    <td>
                      {o.customerName || "Walk-in"} ({o.customerPhone || "Counter"})
                    </td>
                    <td>
                      {o.pages ? `${o.pages}p × ${o.copies || 1}c` : o.copies || 1}
                    </td>
                    <td>{o.paymentLabel}</td>
                    <td>
                      <select
                        value={o.status}
                        onChange={(e) => {
                          const nextStatus = e.target.value;
                          setOrders((prev) =>
                            prev.map((x) =>
                              x.id === o.id
                                ? {
                                    ...x,
                                    status: nextStatus,
                                    completedAt:
                                      nextStatus === "Completed"
                                        ? Date.now()
                                        : x.completedAt,
                                  }
                                : x
                            )
                          );
                        }}
                      >
                        <option value="Awaiting Approval">Awaiting Approval</option>
                        <option value="Pending">Pending</option>
                        <option value="Printing">Printing</option>
                        <option value="Completed">Completed</option>
                      </select>
                    </td>
                    <td>
                      <div className="adm-user-actions">
                        {permissionMode && o.status === "Awaiting Approval" && (
                          <button
                            type="button"
                            className="adm-act-teal"
                            onClick={() =>
                              setOrders((prev) =>
                                prev.map((x) =>
                                  x.id === o.id ? { ...x, status: "Pending" } : x
                                )
                              )
                            }
                          >
                            ✓ Accept
                          </button>
                        )}
                        <button
                          type="button"
                          className="adm-act-teal"
                          onClick={() => handlePrintOrder(o)}
                        >
                          🖨️ Print
                        </button>
                        <button
                          type="button"
                          className="adm-act-teal"
                          onClick={() => handleWhatsAppReady(o)}
                        >
                          💬 Ready
                        </button>
                        <button
                          type="button"
                          className="adm-act-amber"
                          onClick={() => handleSaveOrder(o)}
                        >
                          ⬇ Save
                        </button>
                        <button
                          type="button"
                          className="adm-act-red"
                          onClick={() => {
                            deleteOrderFile(o.id);
                            setOrders((prev) =>
                              prev.filter((x) => x.id !== o.id)
                            );
                          }}
                        >
                          Decline
                        </button>
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
