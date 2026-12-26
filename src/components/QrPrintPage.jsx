import { useEffect, useState } from "react";
import { QRCodeSVG } from "qrcode.react";
import { saveOrderFile } from "../utils/orderFilesDb";

const PAPER_EXTRA = {
  A4: 1,
  Legal: 1.25,
  A3: 2,
  "4x6 Photo": 2.5,
};

const QR_PREMIUM_PLANS = [
  {
    id: "qr-pass-1d",
    name: "Instant QR Pass (1 Day)",
    price: 19,
    discountPercent: 10,
  },
  {
    id: "qr-pass-30d",
    name: "Monthly Premium (30 Days)",
    price: 99,
    discountPercent: 25,
  },
];

function checkOwnerHasPlan(ownerPhone) {
  if (!ownerPhone) return false;
  try {
    const users = JSON.parse(localStorage.getItem("afd_v5_users") || "[]");
    const owner = users.find((u) => String(u.phone) === String(ownerPhone));
    if (owner?.activePlan) return true;

    const currentUser = JSON.parse(localStorage.getItem("afd_v5_user") || "null");
    if (
      currentUser &&
      String(currentUser.phone) === String(ownerPhone) &&
      currentUser.activePlan
    ) {
      return true;
    }

    const planReqs = JSON.parse(
      localStorage.getItem("afd_v5_plan_reqs") || "[]"
    );
    return planReqs.some(
      (r) =>
        String(r.phone) === String(ownerPhone) && r.status === "Approved"
    );
  } catch {
    return false;
  }
}

export default function QrPrintPage({
  settings,
  activeUpiId,
  buildUpiUrl,
  onAddQrOrder,
  onOpenPremium,
}) {
  const params = new URLSearchParams(window.location.search);
  const displayShop = (params.get("shop") || "").trim() || settings.shopName;
  const displayUpi = (params.get("upi") || "").trim() || activeUpiId;
  const ownerPhone = (params.get("owner") || "").trim();

  const [file, setFile] = useState(null);
  const [customerName, setCustomerName] = useState("");
  const [mobile, setMobile] = useState("");
  const [colorMode, setColorMode] = useState("bw");
  const [sides, setSides] = useState("single");
  const [pages, setPages] = useState(1);
  const [copies, setCopies] = useState(1);
  const [paper, setPaper] = useState("A4");
  const [paymentMode, setPaymentMode] = useState("cash");
  const [utr, setUtr] = useState("");

  const [ownerHasPlan, setOwnerHasPlan] = useState(() =>
    checkOwnerHasPlan(ownerPhone)
  );
  const [selectedPlanId, setSelectedPlanId] = useState(QR_PREMIUM_PLANS[0].id);
  const [premiumUtr, setPremiumUtr] = useState("");
  const [premiumReqId, setPremiumReqId] = useState(
    () => sessionStorage.getItem(`afd_qr_prem_req_${ownerPhone}`) || ""
  );
  const [premiumStatus, setPremiumStatus] = useState(
    () => sessionStorage.getItem(`afd_qr_prem_status_${ownerPhone}`) || "none"
  );
  const [premiumPlanName, setPremiumPlanName] = useState(
    () => sessionStorage.getItem(`afd_qr_prem_plan_${ownerPhone}`) || ""
  );

  const [err, setErr] = useState("");
  const [busy, setBusy] = useState(false);
  const [tokenInfo, setTokenInfo] = useState(null);

  const bwSingle = Math.max(
    1,
    Number(params.get("bw")) || Number(settings.bwRate) || 2
  );
  const colorSingle = Math.max(
    1,
    Number(params.get("color")) || Number(settings.colorRate) || 10
  );
  const ratePerPage = {
    bw: {
      single: bwSingle,
      double: Math.max(bwSingle, Math.round(bwSingle * 1.5)),
    },
    color: {
      single: colorSingle,
      double: Math.max(colorSingle, Math.round(colorSingle * 1.8)),
    },
  };

  const safePages = Math.max(1, Number(pages) || 1);
  const safeCopies = Math.max(1, Number(copies) || 1);
  const baseRate = ratePerPage[colorMode][sides];
  const unitRate = Math.round(baseRate * (PAPER_EXTRA[paper] || 1));
  const totalAmount = safePages * safeCopies * unitRate;

  const activePlanObj =
    QR_PREMIUM_PLANS.find((p) => p.id === selectedPlanId) ||
    QR_PREMIUM_PLANS[0];
  const canSendDirectly = ownerHasPlan || premiumStatus === "approved";

  useEffect(() => {
    const syncPlanState = () => {
      setOwnerHasPlan(checkOwnerHasPlan(ownerPhone));
      if (!premiumReqId) return;
      try {
        const list = JSON.parse(
          localStorage.getItem("afd_v5_plan_reqs") || "[]"
        );
        const found = list.find((r) => r.id === premiumReqId);
        if (!found) return;
        if (found.status === "Approved") {
          setPremiumStatus("approved");
          setPremiumPlanName(found.planName);
          sessionStorage.setItem(
            `afd_qr_prem_status_${ownerPhone}`,
            "approved"
          );
          sessionStorage.setItem(
            `afd_qr_prem_plan_${ownerPhone}`,
            found.planName
          );
        } else if (found.status === "Rejected") {
          setPremiumStatus("rejected");
          sessionStorage.setItem(
            `afd_qr_prem_status_${ownerPhone}`,
            "rejected"
          );
        }
      } catch {
        // ignore storage parse error
      }
    };

    syncPlanState();
    const timer = setInterval(syncPlanState, 1500);
    window.addEventListener("storage", syncPlanState);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", syncPlanState);
    };
  }, [ownerPhone, premiumReqId]);

  const makeUpiLink = (amount, note) =>
    buildUpiUrl
      ? buildUpiUrl(amount, note)
      : `upi://pay?pa=${encodeURIComponent(displayUpi)}&pn=${encodeURIComponent(
          displayShop
        )}&am=${Math.max(1, Number(amount) || 1).toFixed(
          2
        )}&cu=INR&tn=${encodeURIComponent(note)}`;

  const printUpiUrl = makeUpiLink(totalAmount, `QR Print ${paper}`);
  const premiumUpiUrl = makeUpiLink(
    activePlanObj.price,
    `${activePlanObj.name} - ${displayShop}`
  );

  const handleFilePick = (picked) => {
    if (!picked) return;
    if (picked.size > 20 * 1024 * 1024) {
      setErr("File 20 MB se chhoti select karein.");
      return;
    }
    setErr("");
    setFile(picked);
  };

  const handleRequestPremiumApproval = () => {
    const cleanUtr = premiumUtr.replace(/\D/g, "");
    if (cleanUtr.length !== 12) {
      setErr(
        "Premium approval ke liye exact 12-digit numeric UTR / Ref ID daalein."
      );
      return;
    }

    const reqId = `PLN-${Date.now().toString().slice(-6)}`;
    const newReq = {
      id: reqId,
      userName: `${displayShop} (QR Plan)`,
      phone: ownerPhone || mobile.replace(/\D/g, "") || "Counter",
      planId: activePlanObj.id,
      planName: activePlanObj.name,
      price: activePlanObj.price,
      discountPercent: activePlanObj.discountPercent,
      utr: cleanUtr,
      status: "Pending Approval",
      time: new Date().toLocaleTimeString("en-IN"),
    };

    try {
      const prev = JSON.parse(localStorage.getItem("afd_v5_plan_reqs") || "[]");
      localStorage.setItem(
        "afd_v5_plan_reqs",
        JSON.stringify([newReq, ...prev])
      );
    } catch {
      setErr("Request save karne me error aaya. Dobara try karein.");
      return;
    }

    setErr("");
    setPremiumReqId(reqId);
    setPremiumStatus("pending");
    setPremiumPlanName(activePlanObj.name);
    setPremiumUtr("");
    sessionStorage.setItem(`afd_qr_prem_req_${ownerPhone}`, reqId);
    sessionStorage.setItem(`afd_qr_prem_status_${ownerPhone}`, "pending");
    sessionStorage.setItem(
      `afd_qr_prem_plan_${ownerPhone}`,
      activePlanObj.name
    );
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (!file) {
      setErr("Pehle PDF, JPG ya PNG file upload karein.");
      return;
    }
    if (!canSendDirectly) {
      setErr(
        premiumStatus === "pending"
          ? "Is dukan ka Premium plan Admin approval ke liye pending hai."
          : "Is dukan par Premium plan active nahi hai. Pehle Premium request submit karein."
      );
      return;
    }
    const cleanMobile = mobile.replace(/\D/g, "");
    if (cleanMobile && cleanMobile.length !== 10) {
      setErr("Mobile number 10 digits ka daalein (ya khali chhodein).");
      return;
    }
    if (paymentMode === "online") {
      const digits = utr.replace(/\D/g, "");
      if (digits.length !== 12) {
        setErr("Online UPI payment ke baad 12-digit numeric UTR daalein.");
        return;
      }
    }

    setErr("");
    setBusy(true);
    try {
      const orderId = `AFD-${Date.now()}`;
      const tokenNo = `T-${String(Date.now()).slice(-3)}`;
      const isPdf =
        file.type === "application/pdf" ||
        file.name.toLowerCase().endsWith(".pdf");

      await saveOrderFile(orderId, file);

      const newOrder = {
        id: orderId,
        tokenNo,
        shopName: displayShop,
        ownerPhone,
        toolTitle: `QR Print • ${colorMode === "bw" ? "B&W" : "Color"} • ${
          sides === "single" ? "Single" : "Double"
        } • ${paper}`,
        fileName: file.name,
        isPdf,
        customerName: customerName.trim() || "Walk-in Customer",
        customerPhone: cleanMobile || "Counter",
        orderType: "QR Print",
        pages: safePages,
        copies: safeCopies,
        totalAmount,
        paymentLabel:
          paymentMode === "cash"
            ? `Cash at Desk ₹${totalAmount.toFixed(2)}`
            : `UPI Online ₹${totalAmount.toFixed(2)} (UTR: ${utr.replace(
                /\D/g,
                ""
              )})`,
        status: "Pending",
        time: new Date().toLocaleTimeString("en-IN"),
        createdAt: Date.now(),
      };

      onAddQrOrder(newOrder, file);
      setTokenInfo(newOrder);
      setFile(null);
      setUtr("");
    } catch {
      setErr("File save karne me error aaya. Dobara try karein.");
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="qrp-screen">
      <div className="qrp-card">
        <header className="qrp-head">
          <div>
            <h1>{displayShop} Print Center</h1>
            <p>Scan &amp; Upload • Instant Token • Online UPI or Cash</p>
          </div>
          {!ownerHasPlan && (
            <button
              type="button"
              className="qrp-prem-pill"
              onClick={onOpenPremium}
            >
              {premiumStatus === "approved"
                ? "✦ Active"
                : premiumStatus === "pending"
                ? "⏳ Pending"
                : "✦ Premium"}
            </button>
          )}
        </header>

        {tokenInfo ? (
          <div className="qrp-token-box">
            <span className="adm-active-pill">Order Sent to Counter ✅</span>
            <h2>Token: {tokenInfo.tokenNo}</h2>
            <p className="muted">
              Shop: <strong>{tokenInfo.shopName}</strong>
            </p>
            <p className="muted">
              File: <strong>{tokenInfo.fileName}</strong>
            </p>
            <p className="muted">
              {tokenInfo.pages}p × {tokenInfo.copies}c • {tokenInfo.paymentLabel}
            </p>
            <button
              type="button"
              className="qrp-submit-btn mt-12"
              onClick={() => setTokenInfo(null)}
            >
              + Dusri File Print Bhejein
            </button>
          </div>
        ) : (
          <form className="qrp-body" onSubmit={handleSubmit}>
            <label
              className="qrp-dropzone"
              onDragOver={(e) => e.preventDefault()}
              onDrop={(e) => {
                e.preventDefault();
                handleFilePick(e.dataTransfer.files?.[0]);
              }}
            >
              <strong>
                {file
                  ? `Selected: ${file.name}`
                  : "Tap or drop file (max 20 MB)"}
              </strong>
              <span>PDF, JPG, PNG</span>
              <input
                type="file"
                accept="application/pdf,image/jpeg,image/png,image/webp"
                hidden
                onChange={(e) => handleFilePick(e.target.files?.[0])}
              />
            </label>

            {file && !canSendDirectly && premiumStatus === "pending" && (
              <div className="pay-upi-box">
                <strong>⏳ Admin Approval Pending ({premiumPlanName})</strong>
                <p className="muted">
                  Request ID: <strong>{premiumReqId}</strong>. Admin Panel →{" "}
                  <strong>UPI Requests</strong> se approve hote hi is dukan ka
                  QR print chalu ho jayega.
                </p>
              </div>
            )}

            {file && !canSendDirectly && premiumStatus !== "pending" && (
              <div className="pay-upi-box">
                <div className="pay-upi-head">
                  <strong>
                    {premiumStatus === "rejected"
                      ? "❌ Pichhli request reject hui — Dobara UTR bhejein"
                      : "✦ Is dukan par Premium Plan active nahi hai"}
                  </strong>
                </div>
                <p className="muted">
                  Dukan: <strong>{displayShop}</strong> • UPI:{" "}
                  <strong>{displayUpi}</strong>
                </p>

                <div className="qrp-two">
                  {QR_PREMIUM_PLANS.map((plan) => (
                    <button
                      key={plan.id}
                      type="button"
                      className={
                        selectedPlanId === plan.id ? "qrp-opt active" : "qrp-opt"
                      }
                      onClick={() => setSelectedPlanId(plan.id)}
                    >
                      {plan.name} (₹{plan.price})
                    </button>
                  ))}
                </div>

                <div className="pay-qr-frame">
                  <QRCodeSVG value={premiumUpiUrl} size={145} includeMargin />
                </div>

                <a className="upi-link" href={premiumUpiUrl}>
                  UPI se ₹{activePlanObj.price} Pay Karein
                </a>

                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="Premium payment ka 12-digit UTR daalein"
                  value={premiumUtr}
                  onChange={(e) =>
                    setPremiumUtr(e.target.value.replace(/\D/g, "").slice(0, 12))
                  }
                />

                <button
                  type="button"
                  className="btn-purple"
                  onClick={handleRequestPremiumApproval}
                >
                  ✦ Submit UTR for Admin Approval
                </button>
              </div>
            )}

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
                  maxLength={10}
                  placeholder="10 digits"
                  value={mobile}
                  onChange={(e) =>
                    setMobile(e.target.value.replace(/\D/g, "").slice(0, 10))
                  }
                />
              </label>
            </div>

            <div className="qrp-field">
              <span className="qrp-label">COLOR</span>
              <div className="qrp-two">
                <button
                  type="button"
                  className={colorMode === "bw" ? "qrp-opt active" : "qrp-opt"}
                  onClick={() => setColorMode("bw")}
                >
                  Black &amp; White (₹{bwSingle})
                </button>
                <button
                  type="button"
                  className={
                    colorMode === "color" ? "qrp-opt active" : "qrp-opt"
                  }
                  onClick={() => setColorMode("color")}
                >
                  Color (₹{colorSingle})
                </button>
              </div>
            </div>

            <div className="qrp-field">
              <span className="qrp-label">SIDES</span>
              <div className="qrp-two">
                <button
                  type="button"
                  className={sides === "single" ? "qrp-opt active" : "qrp-opt"}
                  onClick={() => setSides("single")}
                >
                  Single Side
                </button>
                <button
                  type="button"
                  className={sides === "double" ? "qrp-opt active" : "qrp-opt"}
                  onClick={() => setSides("double")}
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

            <label>
              PAPER
              <select value={paper} onChange={(e) => setPaper(e.target.value)}>
                <option value="A4">A4</option>
                <option value="Legal">Legal</option>
                <option value="A3">A3</option>
                <option value="4x6 Photo">4x6 Photo</option>
              </select>
            </label>

            <div className="qrp-field">
              <span className="qrp-label">PAYMENT</span>
              <div className="qrp-two">
                <button
                  type="button"
                  className={
                    paymentMode === "cash" ? "qrp-opt active" : "qrp-opt"
                  }
                  onClick={() => setPaymentMode("cash")}
                >
                  Cash at Desk
                </button>
                <button
                  type="button"
                  className={
                    paymentMode === "online" ? "qrp-opt active" : "qrp-opt"
                  }
                  onClick={() => setPaymentMode("online")}
                >
                  Pay Online (UPI QR)
                </button>
              </div>
            </div>

            {paymentMode === "online" && (
              <div className="pay-upi-box">
                <div className="pay-upi-head">
                  <strong>Scan &amp; Pay ₹{totalAmount.toFixed(2)}</strong>
                  <button
                    type="button"
                    className="pay-copy-btn"
                    onClick={() => navigator.clipboard?.writeText(displayUpi)}
                  >
                    Copy UPI ID
                  </button>
                </div>
                <p className="muted">
                  UPI ID: <strong>{displayUpi}</strong>
                </p>
                <div className="pay-qr-frame">
                  <QRCodeSVG value={printUpiUrl} size={160} includeMargin />
                </div>
                <a className="upi-link" href={printUpiUrl}>
                  UPI App Open Karein (₹{totalAmount.toFixed(2)})
                </a>
                <input
                  type="text"
                  inputMode="numeric"
                  maxLength={12}
                  placeholder="12-digit numeric UTR / Ref ID daalein"
                  value={utr}
                  onChange={(e) =>
                    setUtr(e.target.value.replace(/\D/g, "").slice(0, 12))
                  }
                />
              </div>
            )}

            <div className="qrp-summary">
              <span>
                {safePages}p × {safeCopies}c @ ₹{unitRate}/page
              </span>
              <strong>₹{totalAmount.toFixed(2)}</strong>
            </div>

            {err && <p className="error-text">{err}</p>}

            <button
              type="submit"
              className="qrp-submit-btn"
              disabled={busy || (Boolean(file) && !canSendDirectly)}
            >
              {busy
                ? "Bhej rahe hain..."
                : file && !canSendDirectly && premiumStatus === "pending"
                ? "⏳ Admin Approval ka Intezar..."
                : file && !canSendDirectly
                ? "🔒 Pehle Premium Approve Karwayein"
                : `Send Print • ₹${totalAmount.toFixed(2)}`}
            </button>

            {!ownerHasPlan && (
              <p className="qrp-foot">
                Apni print shop ke liye QR Print system chahiye?{" "}
                <button
                  type="button"
                  className="qrp-link-btn"
                  onClick={onOpenPremium}
                >
                  Premium Plan dekhein
                </button>
              </p>
            )}
          </form>
        )}
      </div>
    </div>
  );
}
