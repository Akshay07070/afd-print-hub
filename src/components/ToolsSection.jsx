import ExamUpdatesBoard from "./ExamUpdatesBoard";

const CATEGORIES = [
  { id: "all", label: "Home" },
  { id: "photo", label: "Photo & ID" },
  { id: "pdf", label: "PDF Tools" },
  { id: "exam", label: "Exam & Form" },
];

const isFormIdEditorTool = (tool) =>
  /form\s*id/i.test(`${tool?.title || ""} ${tool?.id || ""}`);

export default function ToolsSection({
  user,
  search,
  setSearch,
  category,
  setCategory,
  filteredTools = [],
  getPrice,
  onOpenTool,
  activeExamPostId = "",
  onOpenExamPost,
  onCloseExamPost,
}) {
  const showExamBoard = category === "all" || category === "exam";
  const isExamPostPage = showExamBoard && Boolean(activeExamPostId);
  const q = String(search || "").trim().toLowerCase();

  let displayTools = filteredTools;
  if (category === "exam") {
    displayTools = filteredTools.filter((t) => !isFormIdEditorTool(t));
  } else if (category === "pdf") {
    let sourceList = filteredTools;
    if (!sourceList.some(isFormIdEditorTool)) {
      try {
        const stored = JSON.parse(localStorage.getItem("afd_v5_tools") || "[]");
        if (Array.isArray(stored)) {
          const formIdTools = stored.filter(
            (t) =>
              t &&
              t.enabled !== false &&
              isFormIdEditorTool(t) &&
              (!q ||
                String(t.title || "").toLowerCase().includes(q) ||
                String(t.desc || "").toLowerCase().includes(q))
          );
          sourceList = [...sourceList, ...formIdTools];
        }
      } catch {
        // ignore storage read error
      }
    }
    const seen = new Set();
    displayTools = sourceList.filter((t) => {
      if (!t?.id || seen.has(t.id)) return false;
      seen.add(t.id);
      return true;
    });
  }

  const shouldShowToolsGrid =
    !isExamPostPage && (category !== "exam" || displayTools.length > 0);
  const examFirstOnHome = showExamBoard && !q;

  const toolsGridBlock = shouldShowToolsGrid ? (
    <div className="stack" style={{ gap: 10 }}>
      {examFirstOnHome && category === "all" && (
        <div
          style={{
            display: "flex",
            alignItems: "center",
            justifyContent: "space-between",
            padding: "4px 2px",
          }}
        >
          <h3 style={{ fontSize: "1rem", fontWeight: 800, color: "#03252e" }}>
            🛠️ झटपट प्रिंट आणि PDF टूल्स (Utility Tools)
          </h3>
          <span className="muted" style={{ fontSize: "0.75rem", fontWeight: 700 }}>
            {displayTools.length} Tools
          </span>
        </div>
      )}
      <section
        className="tools-grid"
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fill, minmax(210px, 1fr))",
          gap: 14,
        }}
      >
        {displayTools.length === 0 ? (
          <div className="panel muted" style={{ gridColumn: "1 / -1" }}>
            Is filter me koi tool nahi mila.
          </div>
        ) : (
          displayTools.map((tool) => {
            const finalPrice =
              typeof getPrice === "function"
                ? getPrice(tool.price, tool.discount)
                : Number(tool.price) || 0;
            const priceLabel =
              user?.trialsLeft > 0
                ? `₹${finalPrice} (Trial)`
                : `₹${finalPrice}`;

            return (
              <article
                key={tool.id}
                className="panel tool-card"
                style={{
                  display: "flex",
                  flexDirection: "column",
                  alignItems: "center",
                  justifyContent: "space-between",
                  textAlign: "center",
                  gap: 8,
                }}
              >
                <div style={{ fontSize: "1.75rem", lineHeight: 1.1 }}>
                  {tool.icon || "🛠️"}
                </div>
                <strong style={{ fontSize: "0.94rem", color: "#0f172a" }}>
                  {tool.title}
                </strong>
                <p className="muted" style={{ fontSize: "0.76rem" }}>
                  {tool.desc}
                </p>
                <div
                  style={{
                    fontSize: "0.84rem",
                    fontWeight: 800,
                    color: "#0f172a",
                  }}
                >
                  {priceLabel}
                </div>
                <button
                  type="button"
                  onClick={() => onOpenTool?.(tool)}
                  style={{
                    width: "100%",
                    minHeight: 38,
                    border: "none",
                    borderRadius: 10,
                    background: "#1d4ed8",
                    color: "#ffffff",
                    fontSize: "0.8rem",
                    fontWeight: 800,
                  }}
                >
                  Open
                </button>
              </article>
            );
          })
        )}
      </section>
    </div>
  ) : null;

  const examBoardBlock = showExamBoard ? (
    <ExamUpdatesBoard
      isEditor={false}
      user={user}
      activePostId={activeExamPostId}
      onOpenPost={onOpenExamPost}
      onClosePost={onCloseExamPost}
    />
  ) : null;

  return (
    <div className="stack">
      {!isExamPostPage && (
        <section
          className="panel"
          style={{
            display: "flex",
            flexWrap: "wrap",
            alignItems: "center",
            gap: 10,
          }}
        >
          <input
            type="text"
            placeholder="Search tools..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            style={{ flex: "1 1 240px", minWidth: 0 }}
          />

          <div
            style={{
              display: "flex",
              flexWrap: "wrap",
              alignItems: "center",
              gap: 8,
            }}
          >
            {CATEGORIES.map((cat) => {
              const isActive = category === cat.id;
              return (
                <button
                  key={cat.id}
                  type="button"
                  onClick={() => setCategory(cat.id)}
                  style={{
                    border: isActive
                      ? "1.5px solid #1d4ed8"
                      : "1.5px solid #cbd5e1",
                    background: isActive ? "#1d4ed8" : "#f8fafc",
                    color: isActive ? "#ffffff" : "#1e293b",
                    borderRadius: 10,
                    padding: "8px 14px",
                    minHeight: 40,
                    fontSize: "0.8rem",
                    fontWeight: 700,
                  }}
                >
                  {cat.label}
                </button>
              );
            })}
          </div>
        </section>
      )}

      {examFirstOnHome ? (
        <>
          {examBoardBlock}
          {toolsGridBlock}
        </>
      ) : (
        <>
          {toolsGridBlock}
          {examBoardBlock}
        </>
      )}
    </div>
  );
}
