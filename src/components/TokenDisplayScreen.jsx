import { useEffect, useState } from "react";

export default function TokenDisplayScreen({ shopName = "AFD Print Hub", orders = [] }) {
  const [now, setNow] = useState(() => new Date());
  const [liveOrders, setLiveOrders] = useState(() => orders);

  const params = new URLSearchParams(window.location.search);
  const filterShop = (params.get("shop") || "").trim();
  const displayShop = filterShop || shopName;

  useEffect(() => {
    setLiveOrders(orders);
  }, [orders]);

  useEffect(() => {
    const sync = () => {
      try {
        const stored = JSON.parse(localStorage.getItem("afd_v5_orders") || "[]");
        if (Array.isArray(stored)) setLiveOrders(stored);
      } catch {
        setLiveOrders([]);
      }
    };

    const clockId = setInterval(() => setNow(new Date()), 1000);
    const syncId = setInterval(sync, 2000);
    window.addEventListener("storage", sync);
    return () => {
      clearInterval(clockId);
      clearInterval(syncId);
      window.removeEventListener("storage", sync);
    };
  }, []);

  const scoped = filterShop
    ? liveOrders.filter(
        (o) => String(o.shopName || "").toLowerCase() === filterShop.toLowerCase()
      )
    : liveOrders;

  const printingList = scoped.filter((o) => o.status === "Printing");
  const readyList = scoped.filter((o) => o.status === "Completed").slice(0, 12);
  const waitingList = scoped
    .filter((o) => o.status === "Pending" || o.status === "Awaiting Approval")
    .slice(0, 12);

  const tokenLabel = (o) => o.tokenNo || String(o.id || "").slice(-4);

  const handleFullscreen = () => {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  };

  return (
    <div
      style={{
        minHeight: "100dvh",
        background: "#04232c",
        color: "#f8fafc",
        padding: "18px 22px 28px",
        display: "flex",
        flexDirection: "column",
        gap: 18,
      }}
    >
      <header
        style={{
          display: "flex",
          justifyContent: "space-between",
          alignItems: "center",
          gap: 12,
          flexWrap: "wrap",
          borderBottom: "1px solid rgba(255,255,255,0.12)",
          paddingBottom: 14,
        }}
      >
        <div>
          <span
            style={{
              fontSize: "0.7rem",
              fontWeight: 800,
              letterSpacing: "0.09em",
              color: "#5eead4",
            }}
          >
            ● LIVE TOKEN BOARD
          </span>
          <h1
            style={{
              color: "#ffffff",
              fontSize: "clamp(1.3rem, 3vw, 2rem)",
              fontWeight: 800,
              marginTop: 2,
            }}
          >
            {displayShop}
          </h1>
        </div>

        <div style={{ display: "flex", alignItems: "center", gap: 10, flexWrap: "wrap" }}>
          <strong
            style={{
              fontSize: "1.05rem",
              fontVariantNumeric: "tabular-nums",
              color: "#e2e8f0",
              background: "rgba(255,255,255,0.08)",
              padding: "8px 14px",
              borderRadius: 10,
            }}
          >
            {now.toLocaleTimeString("en-IN", {
              hour: "2-digit",
              minute: "2-digit",
              second: "2-digit",
            })}
          </strong>
          <button
            type="button"
            onClick={handleFullscreen}
            style={{
              border: "1px solid rgba(255,255,255,0.2)",
              background: "rgba(255,255,255,0.1)",
              color: "#ffffff",
              borderRadius: 10,
              padding: "9px 14px",
              fontSize: "0.82rem",
              fontWeight: 700,
              cursor: "pointer",
            }}
          >
            ⛶ Fullscreen
          </button>
          <a
            href="/"
            style={{
              border: "1px solid rgba(255,255,255,0.2)",
              background: "transparent",
              color: "#cbd5e1",
              borderRadius: 10,
              padding: "9px 14px",
              fontSize: "0.82rem",
              fontWeight: 600,
              textDecoration: "none",
            }}
          >
            ← Back
          </a>
        </div>
      </header>

      <main
        style={{
          flex: 1,
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(280px, 1fr))",
          gap: 16,
        }}
      >
        <section
          style={{
            background: "rgba(59, 130, 246, 0.14)",
            border: "2px solid #3b82f6",
            borderRadius: 18,
            padding: 18,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <h2 style={{ color: "#93c5fd", fontSize: "1.05rem" }}>
            🖨️ NOW PRINTING ({printingList.length})
          </h2>
          {printingList.length === 0 ? (
            <p style={{ color: "#cbd5e1", fontSize: "0.95rem" }}>
              Abhi koi token print nahi ho raha hai.
            </p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                gap: 12,
              }}
            >
              {printingList.map((o) => (
                <div
                  key={o.id}
                  style={{
                    background: "#1d4ed8",
                    color: "#ffffff",
                    borderRadius: 14,
                    padding: "18px 10px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: "2rem", fontWeight: 900, lineHeight: 1.1 }}>
                    {tokenLabel(o)}
                  </div>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      color: "#dbeafe",
                      marginTop: 6,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {o.customerName || "Customer"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>

        <section
          style={{
            background: "rgba(16, 185, 129, 0.14)",
            border: "2px solid #10b981",
            borderRadius: 18,
            padding: 18,
            display: "flex",
            flexDirection: "column",
            gap: 12,
          }}
        >
          <h2 style={{ color: "#6ee7b7", fontSize: "1.05rem" }}>
            ✅ READY FOR PICKUP ({readyList.length})
          </h2>
          {readyList.length === 0 ? (
            <p style={{ color: "#cbd5e1", fontSize: "0.95rem" }}>
              Ready hone par token yahan dikhega.
            </p>
          ) : (
            <div
              style={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(120px, 1fr))",
                gap: 12,
              }}
            >
              {readyList.map((o) => (
                <div
                  key={o.id}
                  style={{
                    background: "#047857",
                    color: "#ffffff",
                    borderRadius: 14,
                    padding: "18px 10px",
                    textAlign: "center",
                  }}
                >
                  <div style={{ fontSize: "2rem", fontWeight: 900, lineHeight: 1.1 }}>
                    {tokenLabel(o)}
                  </div>
                  <div
                    style={{
                      fontSize: "0.78rem",
                      color: "#d1fae5",
                      marginTop: 6,
                      overflow: "hidden",
                      textOverflow: "ellipsis",
                      whiteSpace: "nowrap",
                    }}
                  >
                    {o.customerName || "Collect at Desk"}
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </main>

      <footer
        style={{
          background: "rgba(255,255,255,0.06)",
          border: "1px solid rgba(255,255,255,0.12)",
          borderRadius: 14,
          padding: "12px 16px",
          display: "flex",
          alignItems: "center",
          gap: 10,
          flexWrap: "wrap",
        }}
      >
        <strong style={{ color: "#fcd34d", fontSize: "0.86rem" }}>
          ⏳ WAITING ({waitingList.length}):
        </strong>
        {waitingList.length === 0 ? (
          <span style={{ color: "#94a3b8", fontSize: "0.84rem" }}>Queue khali hai</span>
        ) : (
          waitingList.map((o) => (
            <span
              key={o.id}
              style={{
                background: "rgba(250, 204, 21, 0.16)",
                border: "1px solid rgba(250, 204, 21, 0.45)",
                color: "#fef08a",
                borderRadius: 999,
                padding: "4px 12px",
                fontSize: "0.86rem",
                fontWeight: 800,
              }}
            >
              {tokenLabel(o)}
            </span>
          ))
        )}
      </footer>
    </div>
  );
}
