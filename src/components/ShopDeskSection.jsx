import { useEffect, useRef, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import {
  deleteOrderFile,
  getOrderFile,
  saveOrderFile,
} from "../utils/orderFilesDb";
import {
  deduplicateOrders,
  deleteCloudPrintOrder,
  fetchCloudOrderFile,
  purgeAllCloudOrdersForShop,
  subscribeCloudPrintOrders,
  updateCloudOrder,
} from "../utils/cloudBridge";
import { downloadCsv } from "../utils/csvExport";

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

const isUpiOrder = (order) =>
  /upi|online|utr/i.test(String(order.paymentLabel || ""));

const isLikelyIdCardOrder = (order) =>
  /\b(id|card|front|back|dl|licen[cs]e|identity|smart)\b/i.test(
    `${order?.fileName || ""} ${order?.toolTitle || ""}`
  );

const normalizeBaseUrl = (raw) => {
  const cleaned = String(raw || "").trim().replace(/\/+$/, "");
  if (!cleaned) return window.location.origin;
  if (/^https?:\/\//i.test(cleaned)) return cleaned;
  const isLocalIp =
    /^(localhost|127\.|10\.|192\.168\.|172\.(1[6-9]|2\d|3[0-1])\.)/i.test(
      cleaned
    );
  return `${isLocalIp ? "http" : "https"}://${cleaned}`;
};

const buildWhatsAppLink = (targetDigits, message) => {
  const qs = new URLSearchParams({ text: message }).toString();
  const base = targetDigits
    ? ["https://wa.me", targetDigits].join("/")
    : "https://wa.me";
  return `${base}?${qs}`;
};

function dataUrlToBlob(dataUrl, fallbackMime = "application/pdf") {
  const str = String(dataUrl || "");
  if (!str.startsWith("data:")) return null;
  const commaIdx = str.indexOf(",");
  if (commaIdx === -1) return null;
  const header = str.slice(5, commaIdx);
  const body = str.slice(commaIdx + 1);
  const mimeMatch = header.match(/^([^;]+)/);
  const mime = mimeMatch ? mimeMatch[1] : fallbackMime;
  const isBase64 = /;base64/i.test(header);

  if (isBase64) {
    const binary = atob(body.replace(/\s+/g, ""));
    const bytes = new Uint8Array(binary.length);
    for (let i = 0; i < binary.length; i += 1) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  }
  return new Blob([decodeURIComponent(body)], { type: mime });
}

function loadImageElement(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

async function normalizeImageForPrint(src, forceLandscape = false) {
  try {
    const img = await loadImageElement(src);
    const natW = img.naturalWidth || img.width;
    const natH = img.naturalHeight || img.height;
    if (!natW || !natH) return src;

    const shouldRotate = forceLandscape && natH > natW * 1.08;
    const targetW = shouldRotate ? natH : natW;
    const targetH = shouldRotate ? natW : natH;

    const maxEdge = 2200;
    const scale = Math.min(1, maxEdge / Math.max(targetW, targetH));
    const canvasW = Math.max(1, Math.round(targetW * scale));
    const canvasH = Math.max(1, Math.round(targetH * scale));

    const canvas = document.createElement("canvas");
    canvas.width = canvasW;
    canvas.height = canvasH;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, canvasW, canvasH);
    ctx.filter = "contrast(1.05) brightness(1.02)";

    ctx.translate(canvasW / 2, canvasH / 2);
    if (shouldRotate) {
      ctx.rotate(Math.PI / 2);
      ctx.drawImage(img, -canvasH / 2, -canvasW / 2, canvasH, canvasW);
    } else {
      ctx.drawImage(img, -canvasW / 2, -canvasH / 2, canvasW, canvasH);
    }
    return canvas.toDataURL("image/jpeg", 0.94);
  } catch {
    return src;
  }
}

export default function ShopDeskSection({
  user,
  defaultShopName,
  defaultUpiId,
  orders,
  setOrders,
  onSaveShopProfile,
  onOpenPremium,
}) {
  const directInputRef = useRef(null);
  const printedIdsRef = useRef(new Set());
  const handlePrintOrderRef = useRef(null);
  const ordersRef = useRef(orders);

  const [shopName, setShopName] = useState(
    user.shopName || defaultShopName || ""
  );
  const [upiId, setUpiId] = useState(user.upiId || defaultUpiId || "");
  const [bwRate, setBwRate] = useState(user.bwRate || 2);
  const [colorRate, setColorRate] = useState(user.colorRate || 10);
  const [publicBaseUrl, setPublicBaseUrl] = useState(
    () => user.publicBaseUrl || localStorage.getItem("afd_v5_public_url") || ""
  );
  const [showSetup, setShowSetup] = useState(false);
  const [showQrModal, setShowQrModal] = useState(false);
  const [statusFilter, setStatusFilter] = useState("All");
  const [autoPrint, setAutoPrint] = useState(false);
  const [autoDeleteMins, setAutoDeleteMins] = useState("5");
  const [queueSearch, setQueueSearch] = useState("");
  const [lastSyncedAt, setLastSyncedAt] = useState("");
  const [syncNonce, setSyncNonce] = useState(0);
  const [msg, setMsg] = useState("");

  useEffect(() => {
    ordersRef.current = orders;
  }, [orders]);

  useEffect(() => {
    const savedUrl =
      user.publicBaseUrl || localStorage.getItem("afd_v5_public_url") || "";
    setShopName(user.shopName || defaultShopName || "");
    setUpiId(user.upiId || defaultUpiId || "");
    setBwRate(user.bwRate || 2);
    setColorRate(user.colorRate || 10);
    setPublicBaseUrl(savedUrl);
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

  // Direct shop-level live cloud subscription taaki tab khulte hi turant orders sync hon
  useEffect(() => {
    if (!user?.activePlan) return undefined;
    const unsub = subscribeCloudPrintOrders((cloudRows) => {
      setLastSyncedAt(new Date().toLocaleTimeString("en-IN"));
      setOrders((prev) => {
        const localOnly = prev.filter((item) => item.orderType !== "QR Print");
        return deduplicateOrders([...cloudRows, ...localOnly]);
      });
    }, user.phone);
    return () => unsub();
  }, [user?.activePlan, user.phone, setOrders, syncNonce]);

  const myPhoneKey = String(user.phone || "").replace(/\D/g, "").slice(-10);
  const myOrders = orders.filter((o) => {
    const orderOwnerKey = String(o.ownerPhone || "")
      .replace(/\D/g, "")
      .slice(-10);
    if (myPhoneKey) {
      return orderOwnerKey === myPhoneKey;
    }
    return !orderOwnerKey || o.ownerPhone === "default";
  });

  useEffect(() => {
    if (!user?.activePlan || !autoPrint) return;
    const nextPending = myOrders.find(
      (o) =>
        o.status === "Pending" &&
        (!isUpiOrder(o) || o.paymentVerified) &&
        !printedIdsRef.current.has(o.id)
    );
    if (nextPending && typeof handlePrintOrderRef.current === "function") {
      printedIdsRef.current.add(nextPending.id);
      handlePrintOrderRef.current(nextPending);
    }
  }, [user?.activePlan, autoPrint, myOrders]);

  useEffect(() => {
    if (!user?.activePlan) return undefined;
    const mins = Number(autoDeleteMins);
    if (!mins || mins <= 0) return undefined;
    const sweepOld = () => {
      const cutoff = Date.now() - mins * 60 * 1000;
      const removable = (ordersRef.current || []).filter((o) => {
        const isDone = o.status === "Completed" || o.status === "Printing";
        const stamp = Number(o.completedAt || o.createdAt || 0);
        return isDone && (stamp === 0 || stamp < cutoff);
      });
      if (!removable.length) return;
      const ids = new Set(removable.map((r) => r.id));
      removable.forEach((r) => {
        deleteOrderFile(r.id);
        deleteCloudPrintOrder(r.id, r.ownerPhone || user.phone);
      });
      setOrders((prev) => prev.filter((o) => !ids.has(o.id)));
    };
    sweepOld();
    const timer = setInterval(sweepOld, 10000);
    return () => clearInterval(timer);
  }, [user?.activePlan, autoDeleteMins, setOrders, user.phone]);

  const activeShop = (
    shopName.trim() ||
    defaultShopName ||
    "My Print Shop"
  ).trim();
  const activeUpi = (upiId.trim() || defaultUpiId || "").trim();
  const safeBw = Math.max(1, Number(bwRate) || 2);
  const safeColor = Math.max(1, Number(colorRate) || 10);
  const resolvedBaseUrl = normalizeBaseUrl(publicBaseUrl);

  const qrPrintUrl = `${resolvedBaseUrl}/qr-print?shop=${encodeURIComponent(
    activeShop
  )}&upi=${encodeURIComponent(activeUpi)}&owner=${encodeURIComponent(
    user.phone || ""
  )}&bw=${encodeURIComponent(safeBw)}&color=${encodeURIComponent(safeColor)}`;

  const visibleOrders = myOrders.filter((o) => {
    if (statusFilter !== "All" && o.status !== statusFilter) return false;
    const q = queueSearch.trim().toLowerCase();
    if (!q) return true;
    return (
      String(o.fileName || "").toLowerCase().includes(q) ||
      String(o.customerName || "").toLowerCase().includes(q) ||
      String(o.customerPhone || "").toLowerCase().includes(q) ||
      String(o.tokenNo || "").toLowerCase().includes(q)
    );
  });

  const pendingCount = myOrders.filter((o) => o.status === "Pending").length;
  const printingCount = myOrders.filter((o) => o.status === "Printing").length;
  const completedCount = myOrders.filter(
    (o) => o.status === "Completed"
  ).length;

  const todayStart = new Date();
  todayStart.setHours(0, 0, 0, 0);
  const todayOrders = myOrders.filter(
    (o) => !o.createdAt || o.createdAt >= todayStart.getTime()
  );

  let cashTotal = 0;
  let upiTotal = 0;
  todayOrders.forEach((o) => {
    const label = String(o.paymentLabel || "").toLowerCase();
    const amt = extractOrderAmount(o);
    if (
      label.includes("upi") ||
      label.includes("online") ||
      label.includes("wallet")
    ) {
      upiTotal += amt;
    } else if (label.includes("cash") || amt > 0) {
      cashTotal += amt;
    }
  });

  const ownerWaTarget = myPhoneKey.length === 10 ? `91${myPhoneKey}` : "";
  const ownerHisabWaUrl = buildWhatsAppLink(
    ownerWaTarget,
    `*${activeShop} - Daily Hisab (${new Date().toLocaleDateString("en-IN")})*\nCash: ₹${cashTotal.toFixed(
      2
    )}\nUPI: ₹${upiTotal.toFixed(2)}\nTotal: ₹${(cashTotal + upiTotal).toFixed(
      2
    )}`
  );

  const handleDeleteAllOldOrders = async () => {
    if (!myOrders.length) {
      setMsg("Queue pehle se khali hai.");
      return;
    }
    if (
      !window.confirm(
        `Saare ${myOrders.length} orders permanently delete karein?`
      )
    ) {
      return;
    }
    const ids = myOrders.map((o) => o.id);
    const idSet = new Set(ids);
    ids.forEach((id) => deleteOrderFile(id));
    setOrders((prev) => prev.filter((o) => !idSet.has(o.id)));
    await purgeAllCloudOrdersForShop(user.phone, ids);
    setMsg("Saare orders permanently delete ho gaye.");
  };

  const resolveOriginalBlobOrUrl = async (order) => {
    const isPdfFile =
      Boolean(order.isPdf) ||
      String(order.fileName || "").toLowerCase().endsWith(".pdf") ||
      String(order.fileUrl || "").startsWith("data:application/pdf");

    try {
      const stored = await getOrderFile(order.id);
      if (stored instanceof Blob) {
        const typedBlob =
          isPdfFile && stored.type !== "application/pdf"
            ? new Blob([stored], { type: "application/pdf" })
            : stored;
        return {
          url: URL.createObjectURL(typedBlob),
          isPdfFile,
          revocable: true,
        };
      }
      if (typeof stored === "string" && stored.startsWith("data:")) {
        const converted = dataUrlToBlob(
          stored,
          isPdfFile ? "application/pdf" : "image/jpeg"
        );
        if (converted) {
          return {
            url: URL.createObjectURL(converted),
            isPdfFile: isPdfFile || converted.type === "application/pdf",
            revocable: true,
          };
        }
      }
    } catch {
      // cloud fallback neeche
    }

    if (order.fileUrl && String(order.fileUrl).startsWith("data:")) {
      const converted = dataUrlToBlob(
        order.fileUrl,
        isPdfFile ? "application/pdf" : "image/jpeg"
      );
      if (converted) {
        return {
          url: URL.createObjectURL(converted),
          isPdfFile: isPdfFile || converted.type === "application/pdf",
          revocable: true,
        };
      }
    }

    const cloudDataUrl = await fetchCloudOrderFile(
      order.id,
      order.ownerPhone || user.phone
    );
    if (cloudDataUrl && cloudDataUrl.startsWith("data:")) {
      const converted = dataUrlToBlob(
        cloudDataUrl,
        isPdfFile ? "application/pdf" : "image/jpeg"
      );
      if (converted) {
        return {
          url: URL.createObjectURL(converted),
          isPdfFile: isPdfFile || converted.type === "application/pdf",
          revocable: true,
        };
      }
    }

    if (order.fileUrl && !String(order.fileUrl).startsWith("blob:")) {
      return { url: order.fileUrl, isPdfFile, revocable: false };
    }

    return { url: "", isPdfFile, revocable: false };
  };

  const handlePrintIdCardSheet = async (primaryOrder) => {
    const batchTs = Number(primaryOrder.createdAt) || 0;
    const siblingOrder = myOrders.find((other) => {
      if (other.id === primaryOrder.id) return false;
      const isOtherPdf =
        Boolean(other.isPdf) ||
        String(other.fileName || "").toLowerCase().endsWith(".pdf");
      if (isOtherPdf) return false;
      const otherTs = Number(other.createdAt) || 0;
      const closeInTime =
        batchTs > 0 && otherTs > 0 && Math.abs(otherTs - batchTs) < 90000;
      return closeInTime && isLikelyIdCardOrder(other);
    });

    const frontResolved = await resolveOriginalBlobOrUrl(primaryOrder);
    if (!frontResolved.url || frontResolved.isPdfFile) {
      setMsg("ID Card A4 sheet ke liye JPG/PNG image chahiye.");
      return;
    }
    const frontReady = await normalizeImageForPrint(frontResolved.url, true);
    if (frontResolved.revocable) URL.revokeObjectURL(frontResolved.url);

    let backReady = "";
    if (siblingOrder) {
      const backResolved = await resolveOriginalBlobOrUrl(siblingOrder);
      if (backResolved.url && !backResolved.isPdfFile) {
        backReady = await normalizeImageForPrint(backResolved.url, true);
      }
      if (backResolved.revocable) URL.revokeObjectURL(backResolved.url);
    }

    const markIds = new Set(
      [primaryOrder.id, siblingOrder?.id].filter(Boolean)
    );
    setOrders((prev) =>
      prev.map((x) => (markIds.has(x.id) ? { ...x, status: "Printing" } : x))
    );

    const win = window.open("", "_blank", "width=820,height=980");
    if (!win) {
      setMsg("Browser popup allow karein.");
      return;
    }

    win.document.write(
      `<!doctype html><html><head><meta charset="utf-8" /><title>ID Card A4 - ${escapeHtml(
        primaryOrder.fileName
      )}</title>` +
        `<style>` +
        `@page{size:A4 portrait;margin:12mm}` +
        `*{box-sizing:border-box;margin:0;padding:0}` +
        `body{background:#fff;display:flex;flex-direction:column;align-items:center;justify-content:flex-start;padding-top:8mm;gap:10mm;font-family:system-ui,sans-serif}` +
        `.row{display:flex;align-items:center;justify-content:center;gap:8mm;flex-wrap:wrap}` +
        `.card-box{width:85.6mm;height:54mm;border:1px dashed #64748b;border-radius:3mm;overflow:hidden;display:flex;align-items:center;justify-content:center;background:#fff;padding:1.2mm}` +
        `.card-box img{width:100%;height:100%;object-fit:contain;display:block}` +
        `.cap{font-size:9px;color:#64748b;text-align:center;margin-top:2mm}` +
        `</style></head><body>` +
        `<div class="row">` +
        `<div><div class="card-box"><img src="${frontReady}" alt="Front" /></div><div class="cap">Front Side (85.6 × 54 mm)</div></div>` +
        (backReady
          ? `<div><div class="card-box"><img src="${backReady}" alt="Back" /></div><div class="cap">Back Side (85.6 × 54 mm)</div></div>`
          : "") +
        `</div>` +
        `<script>setTimeout(function(){window.focus();window.print();},320);</script>` +
        `</body></html>`
    );
    win.document.close();
  };

  const handlePrintOrder = async (order) => {
    if (isUpiOrder(order) && !order.paymentVerified) {
      setMsg(
        `Pehle UPI app me ₹${extractOrderAmount(
          order
        )} credit check karein aur '✓ Paid' dabayein.`
      );
      return;
    }

    setMsg(`"${order.fileName}" print ke liye load ho rahi hai...`);
    const { url, isPdfFile, revocable } = await resolveOriginalBlobOrUrl(order);
    if (!url) {
      setMsg(
        "File abhi upload ho rahi hai — 2 second baad dobara Print dabayein."
      );
      return;
    }

    if (!isPdfFile && isLikelyIdCardOrder(order)) {
      if (revocable) URL.revokeObjectURL(url);
      await handlePrintIdCardSheet(order);
      return;
    }

    setOrders((prev) =>
      prev.map((x) => (x.id === order.id ? { ...x, status: "Printing" } : x))
    );

    if (isPdfFile) {
      const pdfTab = window.open(url, "_blank");
      if (!pdfTab) {
        setMsg("Browser popup allow karein.");
        return;
      }
      setMsg(
        `Original PDF "${order.fileName}" naye tab me khul gayi hai — Print karne ke liye Ctrl + P dabayein.`
      );
      if (revocable) {
        setTimeout(() => URL.revokeObjectURL(url), 180000);
      }
      return;
    }

    const straightenedSrc = await normalizeImageForPrint(url, false);
    if (revocable) {
      URL.revokeObjectURL(url);
    }

    const win = window.open("", "_blank", "width=900,height=700");
    if (!win) {
      setMsg("Browser popup allow karein.");
      return;
    }
    win.document.write(
      `<!doctype html><html><head><meta charset="utf-8" /><title>${escapeHtml(
        order.fileName
      )}</title>` +
        `<style>@page{size:A4 portrait;margin:8mm}*{box-sizing:border-box;margin:0;padding:0}` +
        `html,body{width:100%;height:100%;background:#fff;display:flex;align-items:center;justify-content:center}` +
        `img{max-width:100%;max-height:100vh;width:auto;height:auto;object-fit:contain;display:block}</style></head>` +
        `<body><img id="origImg" src="${straightenedSrc}" alt="${escapeHtml(
          order.fileName
        )}" />` +
        `<script>` +
        `const im=document.getElementById("origImg");` +
        `const run=()=>setTimeout(()=>{window.focus();window.print();},300);` +
        `if(im.complete && im.naturalWidth>0){run();}else{im.onload=run;}` +
        `</script></body></html>`
    );
    win.document.close();
  };

  useEffect(() => {
    handlePrintOrderRef.current = handlePrintOrder;
  });

  if (!user?.activePlan) {
    return (
      <section
        className="panel stack"
        style={{ textAlign: "center", padding: "36px 20px" }}
      >
        <h2>🏪 My Shop &amp; Live QR Desk</h2>
        <p className="muted">
          Premium Plan activate karte hi aapki dukan ka live QR poster, instant 4G/5G customer print queue, ID Card A4 auto-layout, aur daily cash/UPI hisab seedha chalu ho jayega.
        </p>
        <div>
          <button
            type="button"
            className="sdesk-btn-primary"
            onClick={() => {
              if (typeof onOpenPremium === "function") {
                onOpenPremium();
              } else {
                window.location.hash = "#premium";
              }
            }}
          >
            ✨ Premium Plan Activate Karein
          </button>
        </div>
      </section>
    );
  }

  const handleDirectUpload = async (e) => {
    const picked = e.target.files?.[0];
    e.target.value = "";
    if (!picked) return;
    const orderId = `AFD-${Date.now()}`;
    const isPdf =
      picked.type === "application/pdf" ||
      picked.name.toLowerCase().endsWith(".pdf");
    try {
      await saveOrderFile(orderId, picked);
      setOrders((prev) => [
        {
          id: orderId,
          tokenNo: `D-${String(Date.now()).slice(-3)}`,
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
          paymentVerified: true,
          status: "Pending",
          time: new Date().toLocaleTimeString("en-IN"),
          createdAt: Date.now(),
        },
        ...prev,
      ]);
      setMsg(`File queue me add ho gayi: ${picked.name}`);
    } catch {
      setMsg("File upload karne me error aaya.");
    }
  };

  const handleSaveProfile = (e) => {
    e.preventDefault();
    if (!activeUpi.includes("@")) {
      setMsg("Valid UPI ID daalein (jaise yourshop@ybl).");
      return;
    }
    const cleanBase = publicBaseUrl.trim()
      ? normalizeBaseUrl(publicBaseUrl)
      : "";
    if (cleanBase) localStorage.setItem("afd_v5_public_url", cleanBase);
    else localStorage.removeItem("afd_v5_public_url");
    setPublicBaseUrl(cleanBase);
    onSaveShopProfile({
      shopName: activeShop,
      upiId: activeUpi,
      bwRate: safeBw,
      colorRate: safeColor,
      publicBaseUrl: cleanBase,
    });
    setShowSetup(false);
    setMsg("Dukan details save ho gayi.");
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
    };
    img.src = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(xml)}`;
  };

  const handlePrintPosterA4 = () => {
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
        `.poster{width:100%;height:100%;border:4px solid #0f766e;border-radius:18px;overflow:hidden;display:flex;flex-direction:column;justify-content:space-between;text-align:center}` +
        `.head{background:linear-gradient(120deg,#03252e,#0f766e);color:#fff;padding:24px 20px}` +
        `.badge{display:inline-block;background:#facc15;color:#111827;font-size:12px;font-weight:800;padding:5px 16px;border-radius:999px;margin-bottom:10px}` +
        `.head h1{font-size:28px;font-weight:800;line-height:1.2}` +
        `.head p{font-size:13px;color:#ccfbf1;margin-top:6px}` +
        `.mid{padding:18px 24px;display:flex;flex-direction:column;align-items:center;gap:12px}` +
        `.mr{font-size:22px;font-weight:800;color:#042a34}` +
        `.hi{font-size:18px;font-weight:700;color:#0f766e;margin-top:-6px}` +
        `.qr-wrap{padding:14px;border:3px dashed #0f766e;border-radius:18px;background:#fff;line-height:0}` +
        `.qr-wrap svg{width:76mm;height:76mm}` +
        `.rates{width:100%;display:grid;grid-template-columns:1fr 1fr;gap:12px}` +
        `.rbox{padding:10px 12px;border-radius:12px;font-size:15px;font-weight:800;border:1.5px solid #cbd5e1;background:#f8fafc}` +
        `.rbox.clr{background:#fef3c7;border-color:#fcd34d;color:#92400e}` +
        `.steps{width:100%;text-align:left;background:#f8fafc;border:1.5px solid #cbd5e1;border-radius:12px;padding:14px 18px;font-size:13.5px;line-height:1.7}` +
        `.foot{background:#f0fdfa;border-top:1.5px solid #99f6e4;padding:12px 16px;font-size:13px;color:#0f172a}` +
        `.url{font-family:monospace;font-size:11px;color:#475569;margin-top:4px;word-break:break-all}` +
        `</style></head><body>` +
        `<div class="poster">` +
        `<div class="head"><div class="badge">सेल्फ-सर्व्हिस QR प्रिंट • SELF-SERVICE PRINT</div><h1>${safeShop}</h1><p>PDF • फोटो • फोटो ID • फॉर्म प्रिंट</p></div>` +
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

  const handleWhatsAppReady = (order) => {
    const phoneDigits = String(order.customerPhone || "")
      .replace(/\D/g, "")
      .slice(-10);
    const target = phoneDigits.length === 10 ? `91${phoneDigits}` : "";
    const url = buildWhatsAppLink(
      target,
      `Namaste ${order.customerName || "Customer"}, *${activeShop}* par Token ${
        order.tokenNo || ""
      } (${order.fileName}) Print Ready hai ✅`
    );
    window.open(url, "_blank", "noopener,noreferrer");
  };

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

      {/* Top Hisab Cards */}
      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(190px, 1fr))",
          gap: 12,
        }}
      >
        <div className="panel" style={{ borderLeft: "4px solid #d97706" }}>
          <span className="muted">AAJ KA CASH</span>
          <div style={{ fontSize: "1.4rem", fontWeight: 800, marginTop: 2 }}>
            ₹{cashTotal.toFixed(2)}
          </div>
        </div>
        <div className="panel" style={{ borderLeft: "4px solid #0f766e" }}>
          <span className="muted">AAJ KA UPI</span>
          <div style={{ fontSize: "1.4rem", fontWeight: 800, marginTop: 2 }}>
            ₹{upiTotal.toFixed(2)}
          </div>
        </div>
        <div
          className="panel"
          style={{
            borderLeft: "4px solid #4f46e5",
            display: "flex",
            flexDirection: "column",
            gap: 6,
          }}
        >
          <span className="muted">TOTAL KAMAI</span>
          <div style={{ fontSize: "1.4rem", fontWeight: 800 }}>
            ₹{(cashTotal + upiTotal).toFixed(2)}
          </div>
          <a
            href={ownerHisabWaUrl}
            target="_blank"
            rel="noreferrer"
            className="upi-link"
          >
            📲 Share Daily Hisab
          </a>
        </div>
      </section>

      {/* Modern Counter Header & QR Actions */}
      <section className="sdesk-hero">
        <div className="sdesk-head">
          <div className="sdesk-icon-box">🏪</div>
          <div className="sdesk-title-col">
            <h2>{activeShop}</h2>
            <a href={qrPrintUrl} target="_blank" rel="noreferrer">
              🔗 {qrPrintUrl}
            </a>
            <span style={{ fontSize: "0.7rem", color: "#5eead4", marginTop: 2 }}>
              ● Live Cloud Sync Active
              {lastSyncedAt ? ` (Updated ${lastSyncedAt})` : ""}
            </span>
          </div>
          <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
            <button
              type="button"
              className="sdesk-edit-pill"
              onClick={() => setShowQrModal((v) => !v)}
            >
              📱 {showQrModal ? "Hide QR" : "Show QR"}
            </button>
            <button
              type="button"
              className="sdesk-edit-pill"
              onClick={() => setShowSetup((v) => !v)}
            >
              ⚙️ {showSetup ? "Close Setup" : "Shop & UPI Settings"}
            </button>
          </div>
        </div>

        <div className="sdesk-actions">
          <button
            type="button"
            className="sdesk-btn-primary"
            onClick={() => directInputRef.current?.click()}
          >
            + Direct Upload
          </button>
          <button
            type="button"
            className="sdesk-btn-light"
            onClick={() => {
              navigator.clipboard?.writeText(qrPrintUrl);
              setMsg("Customer QR link copy ho gaya!");
            }}
          >
            📋 Copy QR Link
          </button>
          <button
            type="button"
            className="sdesk-btn-light"
            onClick={handleDownloadQrPng}
          >
            ⬇ Download QR PNG
          </button>
          <button
            type="button"
            className="sdesk-btn-light"
            onClick={handlePrintPosterA4}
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

        {showQrModal && (
          <div
            style={{
              marginTop: 12,
              padding: 16,
              borderRadius: 14,
              background: "#ffffff",
              color: "#0f172a",
              display: "flex",
              flexDirection: "column",
              alignItems: "center",
              gap: 8,
            }}
          >
            <QRCodeSVG value={qrPrintUrl} size={180} includeMargin />
            <strong style={{ fontSize: "0.86rem" }}>
              B&amp;W: ₹{safeBw}/page • Color: ₹{safeColor}/page
            </strong>
            <span style={{ fontSize: "0.73rem", color: "#475569" }}>
              Customer phone camera se scan karke seedha file bhej sakta hai
            </span>
          </div>
        )}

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
              Live Website URL (Mobile Scan ke liye)
              <input
                type="text"
                placeholder="https://vercel.app"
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

      {/* Controls & Status Tabs */}
      <section className="sdesk-controls">
        <div className="sdesk-ctrl-row">
          <label className="sdesk-toggle">
            <span>Auto-Print</span>
            <input
              type="checkbox"
              checked={autoPrint}
              onChange={(e) => setAutoPrint(e.target.checked)}
            />
          </label>
          <div className="sdesk-autodel">
            <span>Auto-Delete</span>
            <select
              value={autoDeleteMins}
              onChange={(e) => setAutoDeleteMins(e.target.value)}
            >
              <option value="5">5 Min</option>
              <option value="15">15 Min</option>
              <option value="60">1 Hour</option>
              <option value="0">Never</option>
            </select>
          </div>
          <input
            className="sdesk-search"
            type="text"
            placeholder="Filter token, file ya customer..."
            value={queueSearch}
            onChange={(e) => setQueueSearch(e.target.value)}
          />
          <button
            type="button"
            className="adm-act-teal"
            onClick={() => {
              setSyncNonce((n) => n + 1);
              setMsg("Live queue refresh ho gayi.");
            }}
          >
            🔄 Sync
          </button>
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

      {/* Live Print Queue */}
      <section className="panel adm-table-card">
        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            justifyContent: "space-between",
            gap: 8,
            marginBottom: 12,
          }}
        >
          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 6,
            }}
          >
            <h2 className="adm-card-title" style={{ margin: "0 8px 0 0" }}>
              🖨️ Live Print Queue ({visibleOrders.length})
            </h2>
            {[
              { id: "All", label: `All (${myOrders.length})` },
              { id: "Pending", label: `Pending (${pendingCount})` },
              { id: "Printing", label: `Printing (${printingCount})` },
              { id: "Completed", label: `Done (${completedCount})` },
            ].map((pill) => (
              <button
                key={pill.id}
                type="button"
                className={
                  statusFilter === pill.id ? "adm-act-teal" : "pay-copy-btn"
                }
                style={{ padding: "4px 10px", fontSize: "0.73rem" }}
                onClick={() => setStatusFilter(pill.id)}
              >
                {pill.label}
              </button>
            ))}
          </div>

          {myOrders.length > 0 && (
            <div style={{ display: "flex", gap: 6, flexWrap: "wrap" }}>
              <button
                type="button"
                className="pay-copy-btn"
                onClick={() => {
                  const rows = visibleOrders.map((o) => [
                    o.tokenNo || "",
                    o.fileName || "",
                    o.toolTitle || "",
                    o.pages || 1,
                    o.copies || 1,
                    extractOrderAmount(o),
                    o.paymentLabel || "",
                    o.paymentVerified ? "Yes" : "No",
                    o.status || "Pending",
                    o.time || "",
                  ]);
                  const dateTag = new Date().toISOString().slice(0, 10);
                  downloadCsv(
                    `afd-print-hisab-${dateTag}.csv`,
                    [
                      "Token",
                      "File",
                      "Options",
                      "Pages",
                      "Copies",
                      "Amount (INR)",
                      "Payment",
                      "Verified",
                      "Status",
                      "Time",
                    ],
                    rows
                  );
                  setMsg("Hisab CSV file download ho gayi.");
                }}
              >
                📊 Export CSV
              </button>
              <button
                type="button"
                className="adm-act-red"
                onClick={handleDeleteAllOldOrders}
              >
                🗑️ Clear All ({myOrders.length})
              </button>
            </div>
          )}
        </div>

        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>TOKEN / FILE</th>
                <th>TYPE</th>
                <th>PAYMENT</th>
                <th>STATUS</th>
                <th>ACTION</th>
              </tr>
            </thead>
            <tbody>
              {visibleOrders.length === 0 ? (
                <tr>
                  <td colSpan={5} className="muted">
                    Abhi queue me koi order nahi hai — customer QR scan karke send karte hi 1 second me yahan dikhega.
                  </td>
                </tr>
              ) : (
                visibleOrders.map((o) => {
                  const needsUpiCheck = isUpiOrder(o) && !o.paymentVerified;
                  const isPdfRow =
                    Boolean(o.isPdf) ||
                    String(o.fileName || "").toLowerCase().endsWith(".pdf");
                  return (
                    <tr key={o.id}>
                      <td>
                        <strong>
                          {o.tokenNo ? `[${o.tokenNo}] ` : ""}
                          {o.fileName}
                        </strong>
                        <div style={{ fontSize: "0.72rem", color: "#64748b" }}>
                          {o.time || ""}
                        </div>
                      </td>
                      <td>
                        <div style={{ fontSize: "0.78rem" }}>
                          {o.toolTitle || "Print"}
                        </div>
                        <div style={{ fontSize: "0.72rem", color: "#64748b" }}>
                          {o.pages || 1}p × {o.copies || 1} copy
                        </div>
                      </td>
                      <td>{o.paymentLabel}</td>
                      <td>
                        <select
                          value={o.status}
                          onChange={(e) => {
                            const nextStatus = e.target.value;
                            const completedAt =
                              nextStatus === "Completed"
                                ? Date.now()
                                : o.completedAt;
                            setOrders((prev) =>
                              prev.map((x) =>
                                x.id === o.id
                                  ? {
                                      ...x,
                                      status: nextStatus,
                                      completedAt,
                                    }
                                  : x
                              )
                            );
                            updateCloudOrder(o.id, o.ownerPhone || user.phone, {
                              status: nextStatus,
                              ...(completedAt ? { completedAt } : {}),
                            });
                          }}
                        >
                          <option value="Pending">Pending</option>
                          <option value="Printing">Printing</option>
                          <option value="Completed">Completed</option>
                        </select>
                      </td>
                      <td>
                        <div className="adm-user-actions">
                          {needsUpiCheck && (
                            <button
                              type="button"
                              className="adm-act-amber"
                              onClick={() => {
                                setOrders((prev) =>
                                  prev.map((x) =>
                                    x.id === o.id
                                      ? { ...x, paymentVerified: true }
                                      : x
                                  )
                                );
                                updateCloudOrder(
                                  o.id,
                                  o.ownerPhone || user.phone,
                                  { paymentVerified: true }
                                );
                              }}
                            >
                              ✓ Paid
                            </button>
                          )}
                          <button
                            type="button"
                            className="adm-act-teal"
                            onClick={() => handlePrintOrder(o)}
                          >
                            🖨️ Print
                          </button>
                          {!isPdfRow && (
                            <button
                              type="button"
                              className="adm-act-teal"
                              onClick={() => handlePrintIdCardSheet(o)}
                            >
                              🪪 ID A4
                            </button>
                          )}
                          <button
                            type="button"
                            className="adm-act-teal"
                            onClick={() => handleWhatsAppReady(o)}
                          >
                            💬 Ready
                          </button>
                          <button
                            type="button"
                            className="adm-act-red"
                            onClick={() => {
                              deleteOrderFile(o.id);
                              deleteCloudPrintOrder(
                                o.id,
                                o.ownerPhone || user.phone
                              );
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
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
