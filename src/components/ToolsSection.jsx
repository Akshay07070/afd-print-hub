const CATEGORIES = [
  { id: "all", label: "All Tools", match: [] },
  { id: "photo", label: "Photo & ID", match: ["photo", "image", "id"] },
  { id: "pdf", label: "PDF Tools", match: ["pdf", "doc"] },
  { id: "exam", label: "Exam & Form", match: ["exam", "form"] },
];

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
  const selected = CATEGORIES.find((c) => c.id === category);
  const list = filteredTools.filter(
    (t) =>
      category === "all" ||
      selected?.match.some((m) => String(t.category || "").toLowerCase().includes(m))
  );
  const card = {
    padding: 18,
    background: "#fff",
    border: "1px solid #d5deec",
    borderRadius: 14,
  };

  return (
    <div style={{ display: "flex", flexDirection: "column", gap: 18 }}>
      <section style={{ ...card, display: "flex", flexWrap: "wrap", gap: 8 }}>
        <input
          type="search"
          placeholder="Search tools..."
          value={search}
          onChange={(e) => setSearch?.(e.target.value)}
          style={{ flex: "1 1 240px", padding: 10, border: "1px solid #cbd5e1" }}
        />
        {CATEGORIES.map((c) => (
          <button
            key={c.id}
            type="button"
            className={category === c.id ? "btn-purple" : "sdesk-btn-light"}
            onClick={() => setCategory?.(c.id)}
          >
            {c.label}
          </button>
        ))}
      </section>

      {list.length === 0 && <p style={card}>Koi tool nahi mila.</p>}

      <section
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(230px, 1fr))",
          gap: 16,
        }}
      >
        {list.map((tool) => (
          <article key={tool.id} style={{ ...card, display: "flex", flexDirection: "column", gap: 10 }}>
            <span style={{ fontSize: "1.6rem" }}>{tool.icon || "🛠️"}</span>
            <h3>{tool.title}</h3>
            <p style={{ color: "#64748b", fontSize: "0.85rem", flex: 1 }}>{tool.desc}</p>
            <strong>
              ₹{getPrice ? getPrice(tool.price, tool.discount) : tool.price}
              {Number(user?.trialsLeft) > 0 && " (Trial)"}
            </strong>
            <button type="button" className="btn-purple" onClick={() => onOpenTool?.(tool)}>
              Open
            </button>
          </article>
        ))}
      </section>
    </div>
  );
}