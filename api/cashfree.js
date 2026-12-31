const BASE_URLS = {
  sandbox: "https://cashfree.com",
  production: "https://cashfree.com",
};

function getCashfreeConfig() {
  const mode =
    String(process.env.CASHFREE_ENV || "sandbox").toLowerCase() === "production"
      ? "production"
      : "sandbox";
  return {
    mode,
    ordersUrl: BASE_URLS[mode],
    clientId: String(process.env.CASHFREE_CLIENT_ID || "").trim(),
    clientSecret: String(process.env.CASHFREE_CLIENT_SECRET || "").trim(),
    apiVersion: String(process.env.CASHFREE_API_VERSION || "2023-08-01").trim(),
  };
}

export default async function handler(req, res) {
  res.setHeader("Access-Control-Allow-Origin", "*");
  res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
  res.setHeader("Access-Control-Allow-Headers", "Content-Type");
  res.setHeader("Cache-Control", "no-store");

  if (req.method === "OPTIONS") {
    return res.status(200).end();
  }

  const cfg = getCashfreeConfig();
  if (!cfg.clientId || !cfg.clientSecret) {
    return res.status(500).json({
      error: "CASHFREE_CLIENT_ID aur CASHFREE_CLIENT_SECRET server env me set karein.",
    });
  }

  const cfHeaders = {
    "Content-Type": "application/json",
    "x-api-version": cfg.apiVersion,
    "x-client-id": cfg.clientId,
    "x-client-secret": cfg.clientSecret,
  };

  try {
    // 1) Create Cashfree Order -> payment_session_id return karega
    if (req.method === "POST") {
      const body =
        typeof req.body === "string" ? JSON.parse(req.body || "{}") : req.body || {};
      const orderId = String(body.orderId || `AFDCF${Date.now()}`).replace(
        /[^a-zA-Z0-9_-]/g,
        ""
      );
      const orderAmount = Number(Math.max(1, Number(body.amount) || 1).toFixed(2));
      const cleanPhone = String(body.customerPhone || "9999999999")
        .replace(/\D/g, "")
        .slice(-10);

      const createRes = await fetch(cfg.ordersUrl, {
        method: "POST",
        headers: cfHeaders,
        body: JSON.stringify({
          order_id: orderId,
          order_amount: orderAmount,
          order_currency: "INR",
          customer_details: {
            customer_id: `cust_${cleanPhone.length === 10 ? cleanPhone : "guest"}`,
            customer_name: String(body.customerName || "Print Customer").slice(0, 60),
            customer_email: String(body.customerEmail || "customer@example.com"),
            customer_phone: cleanPhone.length === 10 ? cleanPhone : "9999999999",
          },
          order_meta: {
            return_url: `${String(body.returnUrl || "").trim()}?cf_order_id={order_id}`,
          },
          order_note: String(body.note || "Premium Plan Payment").slice(0, 100),
        }),
      });

      const data = await createRes.json();
      if (!createRes.ok || !data?.payment_session_id) {
        return res.status(createRes.status || 400).json({
          error: data?.message || "Cashfree order create nahi ho paya.",
        });
      }

      return res.status(200).json({
        orderId: data.order_id,
        paymentSessionId: data.payment_session_id,
        mode: cfg.mode,
      });
    }

    // 2) Verify Cashfree Order Status
    if (req.method === "GET") {
      const orderId = String(req.query.orderId || "").replace(
        /[^a-zA-Z0-9_-]/g,
        ""
      );
      if (!orderId) {
        return res.status(400).json({ error: "orderId missing hai." });
      }

      const verifyRes = await fetch(
        `${cfg.ordersUrl}/${encodeURIComponent(orderId)}`,
        {
          method: "GET",
          headers: cfHeaders,
        }
      );
      const data = await verifyRes.json();
      return res.status(verifyRes.status).json({
        orderId,
        orderStatus: data?.order_status || "ACTIVE",
        orderAmount: Number(data?.order_amount || 0),
      });
    }

    return res.status(405).json({ error: "Method not allowed" });
  } catch (err) {
    return res.status(502).json({
      error: err?.message || "Cashfree gateway request fail hui.",
    });
  }
}
