import { useEffect, useState } from "react";

const CASHFREE_API_URL = String(
  import.meta.env.VITE_CASHFREE_API_URL || "/api/cashfree"
).trim();
const PENDING_CF_KEY = "afd_v5_pending_cf_plan";

function loadCashfreeSdk() {
  return new Promise((resolve, reject) => {
    if (typeof window !== "undefined" && typeof window.Cashfree === "function") {
      resolve(window.Cashfree);
      return;
    }
    const existing = document.getElementById("cashfree-v3-sdk");
    if (existing) {
      existing.addEventListener("load", () => resolve(window.Cashfree));
      existing.addEventListener("error", () =>
        reject(new Error("Cashfree SDK load nahi hua."))
      );
      return;
    }
    const script = document.createElement("script");
    script.id = "cashfree-v3-sdk";
    script.src = "https://cashfree.com";
    script.async = true;
    script.onload = () => resolve(window.Cashfree);
    script.onerror = () => reject(new Error("Cashfree SDK load nahi hua."));
    document.head.appendChild(script);
  });
}

async function readJsonSafe(res) {
  const text = await res.text();
  if (/^\s*<!doctype|^\s*<html/i.test(text)) {
    throw new Error(
      "Cashfree backend endpoint (/api/cashfree) static hosting par active nahi hai. Hostinger Environment Variables me VITE_CASHFREE_API_URL set karein."
    );
  }
  try {
    return JSON.parse(text || "{}");
  } catch {
    throw new Error("Server se valid JSON response nahi mila.");
  }
}

export default function PremiumSection({
  plans = [],
  activePlan,
  onSubmitPlanRequest,
}) {
  const [selectedPlan, setSelectedPlan] = useState(null);
  const [busy, setBusy] = useState(false);
  const [statusMsg, setStatusMsg] = useState("");
  const [err, setErr] = useState("");

  useEffect(() => {
    const savedRaw = sessionStorage.getItem(PENDING_CF_KEY);
    if (!savedRaw) return;

    let saved = null;
    try {
      saved = JSON.parse(savedRaw);
    } catch {
      sessionStorage.removeItem(PENDING_CF_KEY);
      return;
    }
    if (!saved?.orderId || !saved?.plan) return;

    let active = true;
    const verifyOrder = async () => {
      setStatusMsg("Cashfree payment verify ho raha hai...");
      try {
        const res = await fetch(
          `${CASHFREE_API_URL}?orderId=${encodeURIComponent(saved.orderId)}`,
          { cache: "no-store" }
        );
        const data = await readJsonSafe(res);
        if (!active) return;

        if (data?.orderStatus === "PAID") {
          sessionStorage.removeItem(PENDING_CF_KEY);
          if (typeof onSubmitPlanRequest === "function") {
            onSubmitPlanRequest(saved.plan, saved.orderId);
          }
          setStatusMsg(
            `Payment successful (${saved.orderId}) — ${saved.plan.name} activate request submit ho gayi.`
          );
        } else if (
          data?.orderStatus === "EXPIRED" ||
          data?.orderStatus === "TERMINATED"
        ) {
          sessionStorage.removeItem(PENDING_CF_KEY);
          setErr("Payment cancel ya expire ho gaya. Dobara try karein.");
          setStatusMsg("");
        } else {
          setStatusMsg(
            `Order status abhi ${data?.orderStatus || "ACTIVE"} hai. Thodi der baad refresh karein.`
          );
        }
      } catch (e) {
        if (active) {
          setErr(e?.message || "Cashfree status verify nahi ho paya.");
          setStatusMsg("");
        }
      }
    };

    verifyOrder();
    return () => {
      active = false;
    };
  }, [onSubmitPlanRequest]);

  const handlePayWithCashfree = async (plan) => {
    if (!plan || busy) return;
    setErr("");
    setStatusMsg("");
    setSelectedPlan(plan);
    setBusy(true);

    try {
      const orderId = `AFDCF${Date.now()}`;
      sessionStorage.setItem(
        PENDING_CF_KEY,
        JSON.stringify({ orderId, plan })
      );

      const res = await fetch(CASHFREE_API_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          orderId,
          amount: plan.price,
          note: `${plan.name} Plan`,
          returnUrl: `${window.location.origin}/`,
        }),
      });
      const data = await readJsonSafe(res);
      if (!res.ok || !data?.paymentSessionId) {
        sessionStorage.removeItem(PENDING_CF_KEY);
        throw new Error(data?.error || "Cashfree session create nahi hua.");
      }

      const CashfreeFn = await loadCashfreeSdk();
      const cf = CashfreeFn({
        mode: data.mode === "production" ? "production" : "sandbox",
      });
      await cf.checkout({
        paymentSessionId: data.paymentSessionId,
        redirectTarget: "_self",
      });
    } catch (e) {
      sessionStorage.removeItem(PENDING_CF_KEY);
      setErr(e?.message || "Cashfree checkout start nahi ho paya.");
      setBusy(false);
    }
  };

  return (
    <section className="panel stack">
      <div>
        <h2>✨ Premium Plans</h2>
        <p className="muted">
          {activePlan
            ? `Active Plan: ${activePlan.name} (${activePlan.discountPercent}% off)`
            : "Cashfree Checkout se UPI (GPay, PhonePe, Paytm), Cards aur Wallets dwara payment karein."}
        </p>
      </div>

      {statusMsg && (
        <div className="toast-bar">
          <span>{statusMsg}</span>
        </div>
      )}
      {err && <p className="error-text">{err}</p>}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(220px, 1fr))",
          gap: 12,
        }}
      >
        {plans.map((plan) => (
          <div
            key={plan.id}
            className="panel stack"
            style={{
              border:
                selectedPlan?.id === plan.id
                  ? "2px solid #6d28d9"
                  : "1px solid #e2e8f0",
            }}
          >
            <strong>{plan.name}</strong>
            <div style={{ fontSize: "1.35rem", fontWeight: 800 }}>
              ₹{plan.price}
            </div>
            <span className="muted">
              Tools par {plan.discountPercent}% discount + Live Shop &amp; QR Desk
            </span>
            <button
              type="button"
              className="auth-submit-btn"
              disabled={busy}
              style={{ background: "#6d28d9" }}
              onClick={() => handlePayWithCashfree(plan)}
            >
              {busy && selectedPlan?.id === plan.id
                ? "Checkout khul raha hai..."
                : `Pay ₹${plan.price} Now`}
            </button>
          </div>
        ))}
      </div>
    </section>
  );
}
