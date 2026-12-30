import { PDFDocument } from "pdf-lib";
import * as pdfjsLib from "pdfjs-dist";
import workerUrl from "pdfjs-dist/build/pdf.worker.min.mjs?url";

pdfjsLib.GlobalWorkerOptions.workerSrc = workerUrl;

const loadImg = (file) =>
  new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      URL.revokeObjectURL(url);
      resolve(img);
    };
    img.onerror = () => {
      URL.revokeObjectURL(url);
      reject(new Error("Valid JPG/PNG image select karein."));
    };
    img.src = url;
  });

const drawCover = (ctx, img, x, y, w, h, crop = {}) => {
  const ir = img.width / img.height;
  const br = w / h;
  const baseW = ir > br ? img.height * br : img.width;
  const baseH = ir > br ? img.height : img.width / br;
  const zoom = Math.max(1, Math.min(2.5, Number(crop.zoom) || 1));
  const sw = baseW / zoom;
  const sh = baseH / zoom;
  const maxShiftX = Math.max(0, img.width - sw);
  const maxShiftY = Math.max(0, img.height - sh);
  const px = Math.max(0, Math.min(100, crop.posX ?? 50)) / 100;
  const py = Math.max(0, Math.min(100, crop.posY ?? 30)) / 100;
  const sx = maxShiftX * px;
  const sy = maxShiftY * py;
  ctx.drawImage(img, sx, sy, sw, sh, x, y, w, h);
};

const canvasToBlob = (canvas, quality = 0.92) =>
  new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (!blob) reject(new Error("Image export fail ho gaya."));
        else resolve(blob);
      },
      "image/jpeg",
      quality
    );
  });

const toFileOutput = async (canvas, filename, quality = 0.92) => {
  const blob = await canvasToBlob(canvas, quality);
  return {
    url: URL.createObjectURL(blob),
    filename,
    sizeKB: Math.max(1, Math.round(blob.size / 1024)),
    isPdf: false,
  };
};

const bytesToPdfOutput = (bytes, filename) => {
  const blob = new Blob([bytes], { type: "application/pdf" });
  return {
    url: URL.createObjectURL(blob),
    filename,
    sizeKB: Math.max(1, Math.round(blob.size / 1024)),
    isPdf: true,
  };
};

async function renderPdfPagesToCanvases(file, scale = 1.6) {
  const buf = await file.arrayBuffer();
  const pdf = await pdfjsLib.getDocument({ data: buf }).promise;
  const canvases = [];
  for (let pageNo = 1; pageNo <= pdf.numPages; pageNo++) {
    const page = await pdf.getPage(pageNo);
    const viewport = page.getViewport({ scale });
    const canvas = Object.assign(document.createElement("canvas"), {
      width: Math.max(1, Math.round(viewport.width)),
      height: Math.max(1, Math.round(viewport.height)),
    });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    await page.render({ canvasContext: ctx, viewport }).promise;
    canvases.push(canvas);
  }
  return canvases;
}

async function canvasesToPdfBytes(canvases, quality = 0.85, flipX = false) {
  const doc = await PDFDocument.create();
  for (const srcCanvas of canvases) {
    let target = srcCanvas;
    if (flipX) {
      const flipped = Object.assign(document.createElement("canvas"), {
        width: srcCanvas.width,
        height: srcCanvas.height,
      });
      const fctx = flipped.getContext("2d");
      fctx.translate(flipped.width, 0);
      fctx.scale(-1, 1);
      fctx.drawImage(srcCanvas, 0, 0);
      target = flipped;
    }
    const jpgBlob = await canvasToBlob(target, quality);
    const jpgBytes = new Uint8Array(await jpgBlob.arrayBuffer());
    const embedded = await doc.embedJpg(jpgBytes);
    const page = doc.addPage([embedded.width, embedded.height]);
    page.drawImage(embedded, {
      x: 0,
      y: 0,
      width: embedded.width,
      height: embedded.height,
    });
  }
  return doc.save();
}

export async function runTool(toolId, files, opts = {}) {
  const list = Array.from(files || []);
  if (!list.length) throw new Error("Kripya file select karein.");

  if (toolId === "photoSign") {
    const photo = await loadImg(list[0]);
    const sign = list[1] ? await loadImg(list[1]) : photo;
    const canvas = Object.assign(document.createElement("canvas"), { width: 420, height: 560 });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 420, 560);
    drawCover(ctx, photo, 20, 20, 380, 400);
    drawCover(ctx, sign, 20, 435, 380, 105);
    ctx.strokeStyle = "#94a3b8";
    ctx.strokeRect(20, 435, 380, 105);
    return toFileOutput(canvas, "AFD-Photo-Sign-Merged.jpg");
  }

  if (toolId === "multiId") {
    const loaded = await Promise.all(list.slice(0, 6).map(loadImg));
    const canvas = Object.assign(document.createElement("canvas"), { width: 1240, height: 1754 });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 1240, 1754);
    loaded.forEach((img, idx) => {
      const col = idx % 2;
      const row = Math.floor(idx / 2);
      const x = 95 + col * 545;
      const y = 160 + row * 380;
      drawCover(ctx, img, x, y, 505, 319);
      ctx.strokeStyle = "#334155";
      ctx.lineWidth = 3;
      ctx.strokeRect(x, y, 505, 319);
    });
    return toFileOutput(canvas, "AFD-Multi-ID-A4.jpg");
  }

  if (toolId === "docScanner") {
    const img = await loadImg(list[0]);
    const canvas = Object.assign(document.createElement("canvas"), {
      width: img.width,
      height: img.height,
    });
    const ctx = canvas.getContext("2d");
    ctx.filter = "grayscale(100%) contrast(165%) brightness(112%)";
    ctx.drawImage(img, 0, 0);
    return toFileOutput(canvas, "AFD-Scanned-Doc.jpg", 0.9);
  }

  if (toolId === "passport" || toolId === "passport6") {
    const img = await loadImg(list[0]);
    const isSix = toolId === "passport6";
    const sheetW = isSix ? 1200 : 1800;
    const sheetH = isSix ? 1800 : 1200;
    const cols = isSix ? 2 : 4;
    const rows = 3;
    const gap = isSix ? 48 : 28;
    const marginX = isSix ? 64 : 28;
    const marginY = isSix ? 64 : 28;

    const canvas = Object.assign(document.createElement("canvas"), {
      width: sheetW,
      height: sheetH,
    });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, sheetW, sheetH);

    const cw = Math.floor((sheetW - marginX * 2 - gap * (cols - 1)) / cols);
    const ch = Math.floor((sheetH - marginY * 2 - gap * (rows - 1)) / rows);

    const borderWidth = Math.max(0, Math.min(16, Number(opts.borderWidth ?? 4)));
    const borderColor = opts.borderColor || "#1e293b";
    const cropOpts = {
      zoom: opts.cropZoom ?? 1,
      posX: opts.cropX ?? 50,
      posY: opts.cropY ?? 25,
    };

    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        const x = marginX + c * (cw + gap);
        const y = marginY + r * (ch + gap);
        drawCover(ctx, img, x, y, cw, ch, cropOpts);
        if (borderWidth > 0) {
          ctx.strokeStyle = borderColor;
          ctx.lineWidth = borderWidth;
          ctx.strokeRect(
            x + borderWidth / 2,
            y + borderWidth / 2,
            cw - borderWidth,
            ch - borderWidth
          );
        }
      }
    }
    return toFileOutput(
      canvas,
      isSix ? "AFD-6-Passport-4x6-2x3.jpg" : "AFD-12-Passport-4x6.jpg",
      0.95
    );
  }

  if (toolId === "crop") {
    const img = await loadImg(list[0]);
    if (opts.customCrop && opts.customCrop.w > 0.01 && opts.customCrop.h > 0.01) {
      const sx = Math.max(0, Math.round(opts.customCrop.x * img.width));
      const sy = Math.max(0, Math.round(opts.customCrop.y * img.height));
      const sw = Math.max(1, Math.min(img.width - sx, Math.round(opts.customCrop.w * img.width)));
      const sh = Math.max(1, Math.min(img.height - sy, Math.round(opts.customCrop.h * img.height)));
      const canvas = Object.assign(document.createElement("canvas"), { width: sw, height: sh });
      canvas.getContext("2d").drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      return toFileOutput(canvas, "AFD-Cropped-Photo.jpg", 0.95);
    }
    const ratios = { passport: 35 / 45, square: 1, card: 85.6 / 54, landscape: 16 / 9 };
    const ratio = ratios[opts.cropRatio] || 35 / 45;
    const sw = img.width / img.height > ratio ? Math.round(img.height * ratio) : img.width;
    const sh = img.width / img.height > ratio ? img.height : Math.round(img.width / ratio);
    const canvas = Object.assign(document.createElement("canvas"), { width: sw, height: sh });
    canvas.getContext("2d").drawImage(img, (img.width - sw) / 2, (img.height - sh) / 2, sw, sh, 0, 0, sw, sh);
    return toFileOutput(canvas, "AFD-Cropped-Photo.jpg", 0.95);
  }

  if (toolId === "resize") {
    const img = await loadImg(list[0]);
    const w = Math.max(50, Math.min(4000, Number(opts.width) || 413));
    const h = Math.max(50, Math.min(4000, Number(opts.height) || 531));
    const q = Math.max(0.2, Math.min(1, (Number(opts.quality) || 85) / 100));
    const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return toFileOutput(canvas, `AFD-Resized-${w}x${h}.jpg`, q);
  }

  if (toolId === "compressImg") {
    const img = await loadImg(list[0]);
    const mode = opts.compressMode || "quality";

    const renderScaled = (scale) => {
      const canvas = Object.assign(document.createElement("canvas"), {
        width: Math.max(1, Math.round(img.width * scale)),
        height: Math.max(1, Math.round(img.height * scale)),
      });
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, canvas.width, canvas.height);
      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      return canvas;
    };

    if (mode === "target") {
      const unit = opts.targetUnit === "MB" ? "MB" : "KB";
      const rawVal = Math.max(1, Number(opts.targetSize) || (unit === "MB" ? 1 : 50));
      const targetBytes =
        unit === "MB" ? Math.round(rawVal * 1024 * 1024) : Math.round(rawVal * 1024);

      let bestBlob = null;
      for (const scale of [1, 0.85, 0.7, 0.55, 0.4, 0.25]) {
        const canvas = renderScaled(scale);
        let low = 0.08;
        let high = 0.95;
        let candidate = null;

        for (let i = 0; i < 8; i++) {
          const mid = (low + high) / 2;
          const blob = await canvasToBlob(canvas, mid);
          if (blob.size <= targetBytes) {
            candidate = blob;
            low = mid;
          } else {
            high = mid;
          }
        }

        if (candidate) {
          bestBlob = candidate;
          break;
        }
        bestBlob = await canvasToBlob(canvas, 0.08);
      }

      return {
        url: URL.createObjectURL(bestBlob),
        filename: `AFD-Compressed-${rawVal}${unit}.jpg`,
        sizeKB: Math.max(1, Math.round(bestBlob.size / 1024)),
        isPdf: false,
      };
    }

    const q = Math.max(0.1, Math.min(0.95, (Number(opts.quality) || 65) / 100));
    const canvas = renderScaled(1);
    return toFileOutput(canvas, `AFD-Compressed-Q${Math.round(q * 100)}.jpg`, q);
  }

  if (toolId === "mirror") {
    const first = list[0];
    if (first.type === "application/pdf" || first.name.toLowerCase().endsWith(".pdf")) {
      const canvases = await renderPdfPagesToCanvases(first, 1.5);
      const pdfBytes = await canvasesToPdfBytes(canvases, 0.9, true);
      return bytesToPdfOutput(pdfBytes, "AFD-Mirrored.pdf");
    }
    const img = await loadImg(first);
    const canvas = Object.assign(document.createElement("canvas"), {
      width: img.width,
      height: img.height,
    });
    const ctx = canvas.getContext("2d");
    ctx.translate(canvas.width, 0);
    ctx.scale(-1, 1);
    ctx.drawImage(img, 0, 0);
    return toFileOutput(canvas, "AFD-Mirrored-Image.jpg", 0.95);
  }

  if (toolId === "pdfToJpg") {
    const canvases = await renderPdfPagesToCanvases(list[0], 1.7);
    const extraFiles = [];
    for (let i = 0; i < canvases.length; i++) {
      const blob = await canvasToBlob(canvases[i], 0.92);
      extraFiles.push({
        url: URL.createObjectURL(blob),
        filename: `AFD-Page-${i + 1}.jpg`,
        sizeKB: Math.max(1, Math.round(blob.size / 1024)),
      });
    }
    return { ...extraFiles[0], isPdf: false, extraFiles };
  }

  if (toolId === "jpgToPdf") {
    const q = Math.max(0.25, Math.min(0.95, (Number(opts.quality) || 85) / 100));
    const canvases = [];
    for (const file of list) {
      const img = await loadImg(file);
      const canvas = Object.assign(document.createElement("canvas"), {
        width: img.width,
        height: img.height,
      });
      const ctx = canvas.getContext("2d");
      ctx.fillStyle = "#fff";
      ctx.fillRect(0, 0, img.width, img.height);
      ctx.drawImage(img, 0, 0);
      canvases.push(canvas);
    }
    const pdfBytes = await canvasesToPdfBytes(canvases, q, false);
    return bytesToPdfOutput(pdfBytes, "AFD-Images-Merged.pdf");
  }

  if (toolId === "mergePdf") {
    if (list.length < 2) {
      throw new Error("Merge karne ke liye kam se kam 2 PDF files select karein.");
    }
    const merged = await PDFDocument.create();
    for (const file of list) {
      const donor = await PDFDocument.load(await file.arrayBuffer());
      const copied = await merged.copyPages(donor, donor.getPageIndices());
      copied.forEach((p) => merged.addPage(p));
    }
    return bytesToPdfOutput(await merged.save(), "AFD-Merged.pdf");
  }

  if (toolId === "splitPdf") {
    const src = await PDFDocument.load(await list[0].arrayBuffer());
    const total = src.getPageCount();
    const text = window.prompt(`Kaunse pages chahiye? (1-${total}), jaise 1-3,5`, "1");
    if (!text) throw new Error("Pages select nahi kiye.");
    const picks = [];
    for (const part of text.split(",")) {
      const [from, to = from] = part.split("-").map((n) => Number(n.trim()));
      if (!(from >= 1 && to >= from && to <= total)) throw new Error(`Galat page range: ${part}`);
      for (let p = from; p <= to; p++) picks.push(p - 1);
    }
    const out = await PDFDocument.create();
    (await out.copyPages(src, picks)).forEach((page) => out.addPage(page));
    return bytesToPdfOutput(await out.save(), "AFD-Split.pdf");
  }

  if (toolId === "compressPdf") {
    const q = Math.max(0.2, Math.min(0.9, (Number(opts.quality) || 55) / 100));
    const canvases = await renderPdfPagesToCanvases(list[0], 1.25);
    return bytesToPdfOutput(await canvasesToPdfBytes(canvases, q, false), "AFD-Compressed.pdf");
  }

  if (toolId === "idCardPrint") {
    const front = await loadImg(list[0]);
    const back = list[1] ? await loadImg(list[1]) : front;
    const canvas = Object.assign(document.createElement("canvas"), { width: 1240, height: 1754 });
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#fff";
    ctx.fillRect(0, 0, 1240, 1754);
    drawCover(ctx, front, 95, 180, 505, 319);
    drawCover(ctx, back, 640, 180, 505, 319);
    ctx.strokeStyle = "#334155";
    ctx.lineWidth = 3;
    ctx.strokeRect(95, 180, 505, 319);
    ctx.strokeRect(640, 180, 505, 319);
    return toFileOutput(canvas, "AFD-ID-Card-A4.jpg");
  }

  const mode = opts.panMode || "photo";
  if (mode === "doc-pdf") {
    const first = list[0];
    const canvases =
      first.type === "application/pdf" || first.name.toLowerCase().endsWith(".pdf")
        ? await renderPdfPagesToCanvases(first, 1.2)
        : [
            await loadImg(first).then((img) => {
              const c = Object.assign(document.createElement("canvas"), {
                width: img.width,
                height: img.height,
              });
              const cx = c.getContext("2d");
              cx.fillStyle = "#fff";
              cx.fillRect(0, 0, img.width, img.height);
              cx.drawImage(img, 0, 0);
              return c;
            }),
          ];
    return bytesToPdfOutput(await canvasesToPdfBytes(canvases, 0.55, false), "AFD-Form ID-Document.pdf");
  }

  const img = await loadImg(list[0]);
  const isSign = mode === "sign";
  const w = isSign ? 400 : 213;
  const h = isSign ? 200 : 213;
  const canvas = Object.assign(document.createElement("canvas"), { width: w, height: h });
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, w, h);
  drawCover(ctx, img, 0, 0, w, h);
  return toFileOutput(
    canvas,
    isSign ? "AFD-Form ID-Sign-400x200.jpg" : "AFD-Form ID-Photo-213x213.jpg",
    0.8
  );
}

export function getFileInputMeta(toolId, panMode) {
  if (toolId === "mergePdf") {
    return { label: "2 ya zyada PDF files select karein", accept: "application/pdf", multiple: true };
  }
  if (toolId === "pdfToJpg" || toolId === "splitPdf" || toolId === "compressPdf") {
    return { label: "PDF file select karein", accept: "application/pdf", multiple: false };
  }
  if (toolId === "mirror" || (toolId === "panEditor" && panMode === "doc-pdf")) {
    return {
      label: "Image (JPG/PNG) ya PDF file select karein",
      accept: "image/jpeg,image/png,image/webp,application/pdf",
      multiple: false,
    };
  }
  if (toolId === "photoSign") {
    return {
      label: "Photo aur Signature select karein (2 images)",
      accept: "image/jpeg,image/png,image/webp",
      multiple: true,
    };
  }
  if (toolId === "multiId") {
    return {
      label: "Up to 6 ID card photos select karein",
      accept: "image/jpeg,image/png,image/webp",
      multiple: true,
    };
  }
  if (toolId === "idCardPrint" || toolId === "jpgToPdf") {
    return {
      label: "Multiple images select karein (JPG/PNG)",
      accept: "image/jpeg,image/png,image/webp",
      multiple: true,
    };
  }
  return {
    label: "Photo select karein (JPG/PNG)",
    accept: "image/jpeg,image/png,image/webp",
    multiple: false,
  };
}