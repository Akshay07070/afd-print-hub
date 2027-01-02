const PLACEHOLDER_VPAS = new Set([
  "yourshop@upi",
  "shop@upi",
  "example@upi",
  "test@upi",
  "demo@upi",
  "upi@upi",
]);

const UPI_VPA_REGEX = /^[a-zA-Z0-9._-]{2,64}@[a-zA-Z0-9.-]{2,32}$/;

export function isValidUpiId(rawUpiId) {
  const clean = String(rawUpiId || "").trim();
  if (!clean) return false;
  if (PLACEHOLDER_VPAS.has(clean.toLowerCase())) return false;
  return UPI_VPA_REGEX.test(clean);
}

export function isPlaceholderUpiId(rawUpiId) {
  return !isValidUpiId(rawUpiId);
}

/**
 * NPCI / PhonePe Android UPI intent parser strictly rejects special chars like &, +, /, %
 * inside `pn` (Payee Name) and `tn` (Transaction Note). Keep clean ASCII alphanumeric + spaces.
 */
export function sanitizeUpiText(rawText, fallback = "AFD Print Hub", maxLen = 36) {
  const clean = String(rawText || "")
    .replace(/&/g, " and ")
    .replace(/[^a-zA-Z0-9 ]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, maxLen)
    .trim();
  return clean || fallback;
}

export function buildSafeUpiUrl({
  upiId,
  payeeName = "AFD Print Hub",
  amount,
  note = "Payment",
  includeAmount = true,
} = {}) {
  const cleanVpa = String(upiId || "").trim();
  if (!isValidUpiId(cleanVpa)) return "";

  const safeName = sanitizeUpiText(payeeName, "AFD Print Hub", 36);
  const safeNote = sanitizeUpiText(note, "Print Hub Payment", 40);
  const params = new URLSearchParams();
  params.set("pa", cleanVpa);
  params.set("pn", safeName);
  if (includeAmount) {
    const safeAmt = Math.max(1, Number(amount) || 1).toFixed(2);
    params.set("am", safeAmt);
  }
  params.set("cu", "INR");
  params.set("tn", safeNote);
  return `upi://pay?${params.toString()}`;
}

export function cleanWhatsAppPhone(rawPhone, fallback = "918007682488") {
  const digits = String(rawPhone || "").replace(/\D/g, "");
  if (digits.length === 10) return `91${digits}`;
  if (digits.length === 12 && digits.startsWith("91")) return digits;
  return fallback;
}

function loadImage(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * Generates a crisp branded PNG payment QR card so mobile users on the same phone
 * can save it to Gallery and pay reliably via PhonePe / GPay / Paytm "Scan from Gallery".
 */
export async function downloadUpiQrPng({
  svgElement,
  customImageSrc = "",
  shopName = "AFD Print Hub",
  upiId = "",
  amount = 0,
  filename = "afd-upi-qr.png",
} = {}) {
  if (typeof document === "undefined") return false;

  let qrSourceUrl = "";
  let revokeSvgUrl = false;

  if (customImageSrc) {
    qrSourceUrl = customImageSrc;
  } else if (svgElement) {
    const serialized = new XMLSerializer().serializeToString(svgElement);
    const blob = new Blob([serialized], {
      type: "image/svg+xml;charset=utf-8",
    });
    qrSourceUrl = URL.createObjectURL(blob);
    revokeSvgUrl = true;
  } else {
    return false;
  }

  try {
    const qrImg = await loadImage(qrSourceUrl);
    const width = 640;
    const height = 820;
    const canvas = document.createElement("canvas");
    canvas.width = width;
    canvas.height = height;
    const ctx = canvas.getContext("2d");

    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, width, height);

    // Top teal header bar
    ctx.fillStyle = "#042f3a";
    ctx.fillRect(0, 0, width, 118);

    ctx.fillStyle = "#ffffff";
    ctx.font = "bold 28px system-ui, -apple-system, sans-serif";
    ctx.textAlign = "center";
    ctx.fillText(String(shopName || "AFD Print Hub").slice(0, 32), width / 2, 56);

    ctx.fillStyle = "#5eead4";
    ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
    const amtText = Number(amount) > 0 ? `Pay Rs. ${amount} via PhonePe / GPay / Paytm` : "Scan & Pay via PhonePe / GPay / Paytm";
    ctx.fillText(amtText, width / 2, 94);

    // QR frame
    const boxSize = 460;
    const boxX = Math.round((width - boxSize) / 2);
    const boxY = 148;
    ctx.strokeStyle = "#cbd5e1";
    ctx.lineWidth = 3;
    ctx.strokeRect(boxX - 10, boxY - 10, boxSize + 20, boxSize + 20);

    // Fit QR image preserving aspect ratio
    const scale = Math.min(boxSize / qrImg.width, boxSize / qrImg.height);
    const drawW = Math.round(qrImg.width * scale);
    const drawH = Math.round(qrImg.height * scale);
    const drawX = boxX + Math.round((boxSize - drawW) / 2);
    const drawY = boxY + Math.round((boxSize - drawH) / 2);
    ctx.drawImage(qrImg, drawX, drawY, drawW, drawH);

    // Footer text
    ctx.fillStyle = "#0f172a";
    ctx.font = "bold 22px system-ui, -apple-system, sans-serif";
    if (upiId) {
      ctx.fillText(`UPI ID: ${upiId}`, width / 2, 668);
    }

    ctx.fillStyle = "#475569";
    ctx.font = "18px system-ui, -apple-system, sans-serif";
    ctx.fillText("PhonePe / GPay / Paytm -> Scan QR -> Gallery se select karein", width / 2, 714);
    ctx.fillText("Payment ke baad website par wapas aakar Confirm button dabayein", width / 2, 748);

    const pngUrl = canvas.toDataURL("image/png");
    const link = document.createElement("a");
    link.href = pngUrl;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    return true;
  } finally {
    if (revokeSvgUrl && qrSourceUrl) {
      URL.revokeObjectURL(qrSourceUrl);
    }
  }
}

export function compressQrImageFile(file, maxDim = 760) {
  return new Promise((resolve, reject) => {
    if (!file) {
      reject(new Error("No file selected"));
      return;
    }
    const objUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
        const canvas = document.createElement("canvas");
        canvas.width = Math.max(1, Math.round(img.width * scale));
        canvas.height = Math.max(1, Math.round(img.height * scale));
        const ctx = canvas.getContext("2d");
        ctx.fillStyle = "#ffffff";
        ctx.fillRect(0, 0, canvas.width, canvas.height);
        ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
        URL.revokeObjectURL(objUrl);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      } catch (err) {
        URL.revokeObjectURL(objUrl);
        reject(err);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objUrl);
      reject(new Error("QR image load nahi ho payi."));
    };
    img.src = objUrl;
  });
}
