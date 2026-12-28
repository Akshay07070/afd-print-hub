import { QRCodeSVG } from "qrcode.react";
import { getFileInputMeta } from "../utils/toolProcessor";
import InteractiveCropper from "./InteractiveCropper";

export default function ToolWorkbenchModal({
  activeTool,
  onClose,
  onSubmit,
  panMode,
  setPanMode,
  files,
  setFiles,
  setOutput,
  cropRatio,
  setCropRatio,
  setCustomCrop,
  width,
  setWidth,
  height,
  setHeight,
  quality,
  setQuality,
  passportOpts,
  setPassportOpts,
  compressOpts,
  setCompressOpts,
  payUsing,
  setPayUsing,
  setModalErr,
  user,
  getPrice,
  activeUpiId,
  buildUpiUrl,
  utrRef,
  setUtrRef,
  onCopyUpi,
  modalErr,
  busy,
  output,
}) {
  if (!activeTool) return null;
  const fileMeta = getFileInputMeta(activeTool.id, panMode);
  const finalPrice = getPrice(activeTool.price);
  const toolUpiUrl = buildUpiUrl(finalPrice, activeTool.title);
  const isPassport =
    activeTool.id === "passport" || activeTool.id === "passport6";

  return (
    <div className="modal-backdrop">
      <form className="panel modal-card" onSubmit={onSubmit}>
        <div className="list-card no-border">
          <h3>
            {activeTool.icon} {activeTool.title}
          </h3>
          <button type="button" className="cat-chip" onClick={onClose}>
            ✕
          </button>
        </div>
        <p className="muted">{activeTool.desc}</p>

        {activeTool.id === "panEditor" && (
          <label className="mt-8">
            Form ID Preset Chunein
            <select value={panMode} onChange={(e) => setPanMode(e.target.value)}>
              <option value="photo">Form ID Photo (213 × 213 px)</option>
              <option value="sign">Form ID Signature (400 × 200 px)</option>
              <option value="doc-pdf">Form ID Document PDF (Compressed)</option>
            </select>
          </label>
        )}

        <label className="mt-12">
          {fileMeta.label}
          <input
            type="file"
            accept={fileMeta.accept}
            multiple={fileMeta.multiple}
            onChange={(e) => {
              setFiles(Array.from(e.target.files || []));
              setOutput(null);
            }}
          />
        </label>

        {isPassport && passportOpts && setPassportOpts && (
          <div className="result-box mt-8">
            <strong>
              {activeTool.id === "passport6"
                ? "4×6 Sheet Layout: 2 × 3 (2, 2, 2)"
                : "4×6 Sheet Layout: 4 × 3 (12 Photos)"}
            </strong>

            <label>
              Crop Zoom ({Number(passportOpts.cropZoom).toFixed(2)}x)
              <input
                type="range"
                min="1"
                max="2.2"
                step="0.05"
                value={passportOpts.cropZoom}
                onChange={(e) =>
                  setPassportOpts((p) => ({
                    ...p,
                    cropZoom: Number(e.target.value),
                  }))
                }
              />
            </label>

            <label>
              Crop Left / Right ({passportOpts.cropX}%)
              <input
                type="range"
                min="0"
                max="100"
                value={passportOpts.cropX}
                onChange={(e) =>
                  setPassportOpts((p) => ({
                    ...p,
                    cropX: Number(e.target.value),
                  }))
                }
              />
            </label>

            <label>
              Crop Up / Down ({passportOpts.cropY}%)
              <input
                type="range"
                min="0"
                max="100"
                value={passportOpts.cropY}
                onChange={(e) =>
                  setPassportOpts((p) => ({
                    ...p,
                    cropY: Number(e.target.value),
                  }))
                }
              />
            </label>

            <div className="inline-row">
              <label>
                Border (px)
                <input
                  className="num-input"
                  type="number"
                  min="0"
                  max="16"
                  value={passportOpts.borderWidth}
                  onChange={(e) =>
                    setPassportOpts((p) => ({
                      ...p,
                      borderWidth: Math.max(
                        0,
                        Math.min(16, Number(e.target.value) || 0)
                      ),
                    }))
                  }
                />
              </label>

              <label>
                Border Color
                <select
                  value={passportOpts.borderColor}
                  onChange={(e) =>
                    setPassportOpts((p) => ({
                      ...p,
                      borderColor: e.target.value,
                    }))
                  }
                >
                  <option value="#1e293b">Dark Slate</option>
                  <option value="#000000">Black</option>
                  <option value="#64748b">Gray</option>
                  <option value="#1d4ed8">Blue</option>
                </select>
              </label>
            </div>
          </div>
        )}

        {activeTool.id === "crop" && (
          <>
            <label className="mt-8">
              Crop Aspect Ratio
              <select
                value={cropRatio}
                onChange={(e) => setCropRatio(e.target.value)}
              >
                <option value="free">Free Crop (Mouse se apna size)</option>
                <option value="passport">Passport (3.5 : 4.5)</option>
                <option value="square">Square (1 : 1)</option>
                <option value="card">ID Card (85.6 : 54)</option>
                <option value="landscape">Landscape (16 : 9)</option>
              </select>
            </label>
            <InteractiveCropper
              file={files?.[0]}
              cropRatio={cropRatio}
              onChange={setCustomCrop}
            />
          </>
        )}

        {activeTool.id === "resize" && (
          <div className="inline-row mt-8">
            <label>
              Width (px)
              <input
                className="num-input"
                type="number"
                value={width}
                onChange={(e) => setWidth(e.target.value)}
              />
            </label>
            <label>
              Height (px)
              <input
                className="num-input"
                type="number"
                value={height}
                onChange={(e) => setHeight(e.target.value)}
              />
            </label>
            <label>
              Quality (%)
              <input
                className="num-input"
                type="number"
                min="20"
                max="100"
                value={quality}
                onChange={(e) => setQuality(e.target.value)}
              />
            </label>
          </div>
        )}

        {activeTool.id === "compressImg" && compressOpts && setCompressOpts && (
          <div className="result-box mt-8">
            <label>
              Compress Mode
              <select
                value={compressOpts.compressMode}
                onChange={(e) =>
                  setCompressOpts((p) => ({
                    ...p,
                    compressMode: e.target.value,
                  }))
                }
              >
                <option value="quality">Quality (%) ke hisaab se</option>
                <option value="target">
                  Target Size (KB / MB) ke hisaab se
                </option>
              </select>
            </label>

            {compressOpts.compressMode === "quality" ? (
              <label>
                Quality (%)
                <input
                  type="number"
                  min="10"
                  max="95"
                  value={quality}
                  onChange={(e) => setQuality(e.target.value)}
                />
              </label>
            ) : (
              <div className="inline-row">
                <label>
                  Max Size
                  <input
                    className="num-input"
                    type="number"
                    min="1"
                    step="any"
                    value={compressOpts.targetSize}
                    onChange={(e) =>
                      setCompressOpts((p) => ({
                        ...p,
                        targetSize: e.target.value,
                      }))
                    }
                  />
                </label>
                <label>
                  Unit
                  <select
                    value={compressOpts.targetUnit}
                    onChange={(e) =>
                      setCompressOpts((p) => ({
                        ...p,
                        targetUnit: e.target.value,
                      }))
                    }
                  >
                    <option value="KB">KB</option>
                    <option value="MB">MB</option>
                  </select>
                </label>
              </div>
            )}
          </div>
        )}

        {(activeTool.id === "jpgToPdf" || activeTool.id === "compressPdf") && (
          <label className="mt-8">
            Quality (%)
            <input
              type="number"
              min="15"
              max="95"
              value={quality}
              onChange={(e) => setQuality(e.target.value)}
            />
          </label>
        )}

        <label className="mt-8">
          Payment Option
          <select
            value={payUsing}
            onChange={(e) => {
              setPayUsing(e.target.value);
              setModalErr("");
            }}
          >
            {user.trialsLeft > 0 && (
              <option value="trial">
                Use Free Trial ({user.trialsLeft} left)
              </option>
            )}
            <option value="wallet">
              Pay from Wallet (₹{finalPrice} — Balance: ₹{user.wallet})
            </option>
            <option value="upi">Pay via UPI QR / App (₹{finalPrice})</option>
          </select>
        </label>

        {payUsing === "upi" && (
          <div className="pay-upi-box mt-8">
            <div className="pay-upi-head">
              <strong>Scan &amp; Pay ₹{finalPrice}</strong>
              <button type="button" className="pay-copy-btn" onClick={onCopyUpi}>
                Copy UPI ID
              </button>
            </div>
            <p className="muted">
              UPI ID: <strong>{activeUpiId}</strong>
            </p>
            <div className="pay-qr-frame">
              <QRCodeSVG value={toolUpiUrl} size={170} includeMargin />
            </div>
            <a className="upi-link" href={toolUpiUrl}>
              UPI App Open Karein (₹{finalPrice})
            </a>
            <input
              type="text"
              inputMode="numeric"
              maxLength={12}
              placeholder="12-digit numeric UTR / Ref ID daalein"
              value={utrRef}
              onChange={(e) => {
                setUtrRef(e.target.value.replace(/\D/g, "").slice(0, 12));
                setModalErr("");
              }}
            />
          </div>
        )}

        {modalErr && <p className="error-text mt-8">{modalErr}</p>}

        <button type="submit" className="btn-dark mt-12" disabled={busy}>
          {busy ? "Ban raha hai..." : "Generate & Download Ready Karein"}
        </button>

        {output && (
          <div className="result-box mt-12">
            {!output.isPdf && (
              <img
                className="preview-img"
                src={output.url}
                alt="Generated output"
              />
            )}
            {output.extraFiles && output.extraFiles.length > 1 ? (
              output.extraFiles.map((f) => (
                <a
                  key={f.filename}
                  className="upi-link"
                  href={f.url}
                  download={f.filename}
                >
                  ⬇ {f.filename} ({f.sizeKB} KB)
                </a>
              ))
            ) : (
              <>
                <p className="muted">
                  Ready: <strong>{output.filename}</strong> ({output.sizeKB} KB)
                </p>
                <a
                  className="upi-link"
                  href={output.url}
                  download={output.filename}
                >
                  ⬇ File Download Karein
                </a>
              </>
            )}
          </div>
        )}
      </form>
    </div>
  );
}
