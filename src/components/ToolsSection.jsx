export default function ToolsSection({
  user,
  search,
  setSearch,
  category,
  setCategory,
  filteredTools,
  getPrice,
  onOpenTool,
}) {
  const categories = [
    { id: "all", label: "All Tools" },
    { id: "photo", label: "Photo & ID" },
    { id: "pdf", label: "PDF Tools" },
    { id: "govt", label: "PAN & Exam" },
  ];

  return (
    <div className="stack">
      <section className="panel">
        <div
          className="inline-row"
          style={{ justifyContent: "space-between", gap: 10 }}
        >
          <input
            type="text"
            placeholder="Search tools (passport, crop, compress, PDF, PAN)..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: 1, minWidth: 220 }}
          />
          <div className="inline-row" style={{ gap: 6 }}>
            {categories.map((cat) => (
              <button
                key={cat.id}
                type="button"
                className={category === cat.id ? "cat-chip active" : "cat-chip"}
                onClick={() => setCategory(cat.id)}
              >
                {cat.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {filteredTools.length === 0 ? (
        <section className="panel">
          <p className="muted">
            Is search ya category me koi active tool nahi mila.
          </p>
        </section>
      ) : (
        <section className="tools-grid">
          {filteredTools.map((tool) => {
            const basePrice = Math.max(0, Number(tool.price) || 0);
            const toolDiscount = Math.max(
              0,
              Math.min(100, Number(tool.discount) || 0)
            );
            const finalPrice = getPrice(basePrice, toolDiscount);
            const totalOffPercent =
              basePrice > 0 && finalPrice < basePrice
                ? Math.round(((basePrice - finalPrice) / basePrice) * 100)
                : 0;
            const hasDiscount = totalOffPercent > 0;

            return (
              <article key={tool.id} className="panel tool-card">
                <div>
                  <div className="tool-card-top">
                    <span className="tool-icon-badge">{tool.icon}</span>
                    {hasDiscount && (
                      <span className="tool-off-badge">
                        {totalOffPercent}% OFF
                      </span>
                    )}
                  </div>

                  <h3 className="tool-card-title">{tool.title}</h3>
                  <p className="muted tool-card-desc">{tool.desc}</p>
                </div>

                <div className="tool-card-foot">
                  <div className="tool-price-row">
                    {hasDiscount && (
                      <span className="tool-old-price">₹{basePrice}</span>
                    )}
                    <strong className="tool-final-price">
                      {finalPrice === 0 ? "FREE" : `₹${finalPrice}`}
                    </strong>
                    {user?.trialsLeft > 0 && (
                      <span className="tool-trial-tag">Trial</span>
                    )}
                  </div>

                  <button
                    type="button"
                    className="btn-dark"
                    onClick={() => onOpenTool(tool)}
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
