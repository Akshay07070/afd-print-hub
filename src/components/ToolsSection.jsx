const CATEGORIES = [
  { id: "all", label: "All Tools" },
  { id: "photo", label: "Photo & ID" },
  { id: "pdf", label: "PDF Tools" },
  { id: "Form ID", label: "Exam & Form" },
];

const getCategoryMatch = (toolCat, selectedCat) => {
  if (selectedCat === "all") return true;
  const c = String(toolCat || "").toLowerCase();
  if (c === selectedCat) return true;
  if (selectedCat === "photo") {
    return c.includes("photo") || c.includes("image") || c.includes("id");
  }
  if (selectedCat === "pdf") {
    return c.includes("pdf") || c.includes("doc");
  }
  if (selectedCat === "Form ID") {
    return c.includes("Form ID") || c.includes("exam") || c.includes("form");
  }
  return false;
};

export default function ToolsSection({
  user,
  search = "",
  setSearch,
  category = "all",
  setCategory,
  filteredTools = [],
  getPrice,
  onOpenTool,
}) {
  const list = filteredTools.filter((t) =>
    getCategoryMatch(t.category, category)
  );

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          gap: 10,
          padding: "12px 14px",
          background: "#ffffff",
          border: "1px solid #e2e8f0",
          borderRadius: 16,
          boxShadow: "0 4px 16px rgba(15, 23, 42, 0.04)",
        }}
      >
        <input
          type="search"
          placeholder="Search tools (passport, crop, compress, PDF, Form ID)..."
          value={search}
          onChange={(e) => setSearch?.(e.target.value)}
          style={{
            flex: "1 1 260px",
            minWidth: 0,
            minHeight: 42,
            padding: "10px 14px",
            borderRadius: 11,
            border: "1px solid #cbd5e1",
            background: "#f8fafc",
            color: "#0f172a",
            fontSize: "0.88rem",
            outline: "none",
          }}
        />

        <div
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 6,
          }}
        >
          {CATEGORIES.map((cat) => {
            const isActive = category === cat.id;
            return (
              <button
                key={cat.id}
                type="button"
                onClick={() => setCategory?.(cat.id)}
                style={{
                  border: isActive ? "none" : "1px solid #dbe4ee",
                  borderRadius: 999,
                  padding: "9px 15px",
                  fontSize: "0.8rem",
                  fontWeight: 700,
                  cursor: "pointer",
                  whiteSpace: "nowrap",
                  background: isActive
                    ? "linear-gradient(135deg, #063946 0%, #0f766e 100%)"
                    : "#f8fafc",
                  color: isActive ? "#ffffff" : "#334155",
                  boxShadow: isActive
                    ? "0 4px 12px rgba(15, 118, 110, 0.25)"
                    : "none",
                }}
              >
                {cat.label}
              </button>
            );
          })}
        </div>
      </section>

      {list.length === 0 ? (
        <div
          style={{
            padding: "36px 20px",
            textAlign: "center",
            background: "#ffffff",
            border: "1px solid #e2e8f0",
            borderRadius: 16,
            color: "#64748b",
            fontSize: "0.9rem",
            fontWeight: 600,
          }}
        >
          Koi matching tool nahi mila. Search clear karke dobara dekhein.
        </div>
      ) : (
        <section
          style={{
            display: "grid",
            gridTemplateColumns: "repeat(auto-fill, minmax(245px, 1fr))",
            gap: 16,
            alignItems: "stretch",
          }}
        >
          {list.map((tool) => {
            const finalPrice =
              typeof getPrice === "function"
                ? getPrice(tool.price, tool.discount)
                : Number(tool.price) || 0;
            const hasTrials = Number(user?.trialsLeft) > 0;

            return (
              <article
                key={tool.id}
                onClick={() => onOpenTool?.(tool)}
                style={{
                  display: "flex",
                  flexDirection: "column",
                  justifyContent: "space-between",
                  gap: 14,
                  padding: 18,
                  background: "#ffffff",
                  border: "1px solid #e2e8f0",
                  borderRadius: 18,
                  boxShadow:
                    "0 2px 6px rgba(15, 23, 42, 0.03), 0 10px 24px rgba(15, 23, 42, 0.05)",
                  textAlign: "left",
                  cursor: "pointer",
                  minWidth: 0,
                }}
              >
                <div
                  style={{
                    display: "flex",
                    flexDirection: "column",
                    alignItems: "flex-start",
                    gap: 10,
                  }}
                >
                  <div
                    style={{
                      width: 44,
                      height: 44,
                      borderRadius: 12,
                      background: "#f0fdfa",
                      border: "1px solid #99f6e4",
                      display: "grid",
                      placeItems: "center",
                      fontSize: "1.3rem",
                    }}
                  >
                    {tool.icon || "🛠️"}
                  </div>

                  <h3
                    style={{
                      margin: 0,
                      fontSize: "1.02rem",
                      fontWeight: 800,
                      color: "#0f172a",
                      lineHeight: 1.3,
                      letterSpacing: "-0.015em",
                    }}
                  >
                    {tool.title}
                  </h3>

                  <p
                    style={{
                      margin: 0,
                      fontSize: "0.82rem",
                      color: "#64748b",
                      lineHeight: 1.5,
                    }}
                  >
                    {tool.desc}
                  </p>
                </div>

                <div
                  style={{
                    display: "flex",
                    alignItems: "center",
                    justifyContent: "space-between",
                    gap: 10,
                    paddingTop: 12,
                    borderTop: "1px solid #f1f5f9",
                  }}
                >
                  <div
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: 7,
                    }}
                  >
                    <strong
                      style={{
                        fontSize: "1.05rem",
                        fontWeight: 800,
                        color: "#0f172a",
                      }}
                    >
                      ₹{finalPrice}
                    </strong>
                    {hasTrials && (
                      <span
                        style={{
                          padding: "3px 9px",
                          borderRadius: 999,
                          background: "#ecfdf5",
                          color: "#047857",
                          border: "1px solid #a7f3d0",
                          fontSize: "0.7rem",
                          fontWeight: 700,
                        }}
                      >
                        Trial
                      </span>
                    )}
                  </div>

                  <button
                    type="button"
                    onClick={(e) => {
                      e.stopPropagation();
                      onOpenTool?.(tool);
                    }}
                    style={{
                      border: "none",
                      borderRadius: 999,
                      padding: "8px 16px",
                      background:
                        "linear-gradient(135deg, #063946 0%, #0f766e 100%)",
                      color: "#ffffff",
                      fontSize: "0.8rem",
                      fontWeight: 700,
                      whiteSpace: "nowrap",
                      cursor: "pointer",
                      boxShadow: "0 4px 12px rgba(15, 118, 110, 0.24)",
                    }}
                  >
                    Open →
                  </button>
                </div>
              </article>
            );
          })}
        </section>
      )}
    </div>
  );
}
