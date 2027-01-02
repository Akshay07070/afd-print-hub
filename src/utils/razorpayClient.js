const RAZORPAY_SCRIPT_SRC = "https://checkout.razorpay.com/v1/checkout.js";

export async function fetchRazorpayGatewayStatus() {
  try {
    const resp = await fetch("/api/razorpay?action=config", {
      method: "GET",
      headers: { Accept: "application/json" },
    });
    if (!resp.ok) {
      return { configured: false, mode: "sandbox", provider: "Razorpay" };
    }
    const data = await resp.json();
    return {
      configured: Boolean(data?.configured),
      mode: data?.mode === "production" ? "production" : "sandbox",
      provider: "Razorpay",
      keyId: data?.keyId || "",
    };
  } catch {
    return { configured: false, mode: "sandbox", provider: "Razorpay" };
  }
}

function loadRazorpayCheckoutScript() {
  if (typeof window === "undefined") {
    return Promise.reject(new Error("Browser environment required"));
  }
  if (window.Razorpay) {
    return Promise.resolve(window.Razorpay);
  }
  return new Promise((resolve, reject) => {
    const existing = document.querySelector(`script[src="${RAZORPAY_SCRIPT_SRC}"]`);
    if (existing) {
      existing.addEventListener("load", () => resolve(window.Razorpay));
      existing.addEventListener("error", () =>
        reject(new Error("Razorpay checkout load nahi ho paya."))
      );
      return;
    }
    const script = document.createElement("script");
    script.src = RAZORPAY_SCRIPT_SRC;
    script.async = true;
    script.onload = () => {
      if (window.Razorpay) resolve(window.Razorpay);
      else reject(new Error("Razorpay SDK unavailable."));
    };
    script.onerror = () =>
      reject(new Error("Razorpay checkout script load nahi ho paya."));
    document.body.appendChild(script);
  });
}

export async function runRazorpayCheckout({
  amount,
  purpose,
  phone = "",
  name = "Customer",
  shopName = "AFD Print Hub",
  itemId = "",
  itemLabel = "",
}) {
  const orderResp = await fetch("/api/razorpay?action=create-order", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      amount: Number(amount),
      purpose,
      phone,
      itemId,
      itemLabel,
    }),
  });

  const orderData = await orderResp.json().catch(() => ({}));
  if (!orderResp.ok || !orderData?.ok || !orderData?.orderId) {
    throw new Error(orderData?.error || "Razorpay order create nahi ho paya.");
  }

  const RazorpayCtor = await loadRazorpayCheckoutScript();

  const paymentResponse = await new Promise((resolve, reject) => {
    let settled = false;
    const rzp = new RazorpayCtor({
      key: orderData.keyId,
      amount: orderData.amountPaise,
      currency: orderData.currency || "INR",
      name: shopName || "AFD Print Hub",
      description: itemLabel || `Payment ₹${orderData.amountRupees}`,
      order_id: orderData.orderId,
      prefill: {
        name: name || "Customer",
        contact: String(phone || "").replace(/\D/g, "").slice(-10),
      },
      theme: { color: "#0f766e" },
      modal: {
        ondismiss: () => {
          if (!settled) {
            settled = true;
            reject(new Error("Payment cancel kar di gayi."));
          }
        },
      },
      handler: (response) => {
        if (!settled) {
          settled = true;
          resolve(response);
        }
      },
    });
    rzp.on("payment.failed", (evt) => {
      if (!settled) {
        settled = true;
        reject(
          new Error(
            evt?.error?.description || "Payment fail ho gayi. Dobara try karein."
          )
        );
      }
    });
    rzp.open();
  });

  const verifyResp = await fetch("/api/razorpay?action=verify", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Accept: "application/json",
    },
    body: JSON.stringify({
      razorpay_order_id: paymentResponse.razorpay_order_id,
      razorpay_payment_id: paymentResponse.razorpay_payment_id,
      razorpay_signature: paymentResponse.razorpay_signature,
    }),
  });

  const verifyData = await verifyResp.json().catch(() => ({}));
  if (!verifyResp.ok || !verifyData?.verified) {
    throw new Error(verifyData?.error || "Payment verify nahi ho payi.");
  }

  return verifyData;
}
