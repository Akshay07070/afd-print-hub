import { useEffect, useState } from "react";

const DB_URL =
  "https://firebasedatabase.app";

const DEFAULT_UPDATES = [
  {
    id: "upd-1",
    section: "Bharti",
    category: "Central",
    title: "SSC Combined Recruitment — Official Portal Notification",
    posts: "Official Notice Dekhein",
    lastDate: "2027-01-31",
    tag: "Active",
    officialUrl: "https://ssc.gov.in",
  },
  {
    id: "upd-2",
    section: "Bharti",
    category: "Maharashtra",
    title: "MPSC Rajyaseva & Group B/C — Online Application Portal",
    posts: "Official Notice Dekhein",
    lastDate: "2027-02-10",
    tag: "Extended",
    officialUrl: "https://mpsc.gov.in",
  },
  {
    id: "upd-3",
    section: "Bharti",
    category: "Railway",
    title: "Railway Recruitment Boards (RRB) — Official Bharti Portal",
    posts: "Official Notice Dekhein",
    lastDate: "2027-02-03",
    tag: "Active",
    officialUrl: "https://rrbapply.gov.in",
  },
  {
    id: "upd-4",
    section: "Bharti",
    category: "Banking",
    title: "IBPS Clerk / PO / SO — Official Recruitment & Call Letter",
    posts: "Official Notice Dekhein",
    lastDate: "2027-01-18",
    tag: "Closing Soon",
    officialUrl: "https://ibps.in",
  },
  {
    id: "upd-5",
    section: "HallTicket",
    category: "Railway",
    title: "RRB Exam Admit Card / City Intimation — Official Link",
    posts: "",
    lastDate: "",
    tag: "",
    officialUrl: "https://rrbapply.gov.in",
  },
  {
    id: "upd-6",
    section: "HallTicket",
    category: "Banking",
    title: "IBPS Main Exam Call Letter Download — Official Portal",
    posts: "",
    lastDate: "",
    tag: "",
    officialUrl: "https://ibps.in",
  },
  {
    id: "upd-7",
    section: "Result",
    category: "Central",
    title: "UPSC Written & Final Result PDF — Official Archive",
    posts: "",
    lastDate: "",
    tag: "",
    officialUrl: "https://upsc.gov.in",
  },
  {
    id: "upd-8",
    section: "Result",
    category: "Maharashtra",
    title: "MPSC Merit List & Cut-off — Official Website",
    posts: "",
    lastDate: "",
    tag: "",
    officialUrl: "https://mpsc.gov.in",
  },
];

function formatDateIN(isoDate) {
  if (!isoDate || !/^\d{4}-\d{2}-\d{2}$/.test(isoDate)) return isoDate || "-";
  const [y, m, d] = isoDate.split("-");
  return `${d}/${m}/${y}`;
}

export default function ExamUpdatesBoard({ isEditor = false }) {
  const [items, setItems] = useState(DEFAULT_UPDATES);
  const [selectedCat, setSelectedCat] = useState("All");
  const [searchText, setSearchText] = useState("");
  const [showAddForm, setShowAddForm] = useState(isEditor);
  const [form, setForm] = useState({
    section: "Bharti",
    category: "Maharashtra",
    title: "",
    posts: "",
    lastDate: "",
    tag: "Active",
    officialUrl: "https://",
  });
  const [note, setNote] = useState("");

  useEffect(() => {
    let alive = true;
    fetch(`${DB_URL}/exam_updates.json`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive || !data || typeof data !== "object") return;
        const rows = Object.values(data).filter((x) => x && x.id && x.title);
        if (rows.length > 0) {
          rows.sort((a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0));
          setItems(rows);
        }
      })
      .catch(() => {
        // Offline hone par default official links dikhenge
      });
    return () => {
      alive = false;
    };
  }, []);

  const handleAddUpdate = async (e) => {
    e.preventDefault();
    if (!isEditor) return;
    const cleanTitle = form.title.trim();
    const cleanUrl = form.officialUrl.trim();
    if (cleanTitle.length < 5) {
      setNote("Kripya update ka clear title likhein.");
      return;
    }
    if (!/^https:\/\//i.test(cleanUrl)) {
      setNote("Sirf official https:// website link daalein.");
      return;
    }
    const newItem = {
      id: `upd-${Date.now()}`,
      section: form.section,
      category: form.category,
      title: cleanTitle,
      posts: form.posts.trim(),
      lastDate: form.lastDate.trim(),
      tag: form.tag,
      officialUrl: cleanUrl,
      createdAt: Date.now(),
    };
    const next = [newItem, ...items];
    setItems(next);
    setForm({
      section: "Bharti",
      category: "Maharashtra",
      title: "",
      posts: "",
      lastDate: "",
      tag: "Active",
      officialUrl: "https://",
    });
    setNote("Naya official update publish ho gaya.");

    try {
      await fetch(`${DB_URL}/exam_updates/${encodeURIComponent(newItem.id)}.json`, {
        method: "PUT",
        headers: { "Content-Type": "text/plain;charset=UTF-8" },
        body: JSON.stringify(newItem),
      });
    } catch {
      setNote("Local list me add hua — internet check karke dobara save karein.");
    }
  };

  const handleDeleteUpdate = async (id) => {
    if (!isEditor || !id) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    setNote("Update delete ho gaya.");
    try {
      await fetch(`${DB_URL}/exam_updates/${encodeURIComponent(id)}.json`, {
        method: "DELETE",
      });
    } catch {
      // ignore network error
    }
  };

  const q = searchText.trim().toLowerCase();
  const matchRow = (row) => {
    const catOk = selectedCat === "All" || row.category === selectedCat;
    const qOk =
      !q ||
      row.title.toLowerCase().includes(q) ||
      String(row.category || "").toLowerCase().includes(q);
    return catOk && qOk;
  };

  const bhartiRows = items.filter((i) => i.section === "Bharti" && matchRow(i));
  const hallTickets = items.filter(
    (i) => i.section === "HallTicket" && matchRow(i)
  );
  const results = items.filter((i) => i.section === "Result" && matchRow(i));

  return (
    <section className="panel stack">
      <div
        style={{
          display: "flex",
          flexWrap: "wrap",
          alignItems: "center",
          justifyContent: "space-between",
          gap: 10,
        }}
      >
        <div>
          <h3 style={{ fontSize: "1.05rem", fontWeight: 800, color: "#03252e" }}>
            📋 Bharti, प्रवेशपत्र (Hall Ticket) व निकाल Board
          </h3>
          <p className="muted">
            Apne shabdon me short summary + seedha official government portal link
          </p>
        </div>

        <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
          <input
            type="text"
            placeholder="Bharti ya exam search..."
            value={searchText}
            onChange={(e) => setSearchText(e.target.value)}
            style={{ width: 200 }}
          />
          <select
            value={selectedCat}
            onChange={(e) => setSelectedCat(e.target.value)}
            style={{ width: 155 }}
          >
            <option value="All">All Categories</option>
            <option value="Maharashtra">Maharashtra</option>
            <option value="Central">Central Govt</option>
            <option value="Railway">Railway</option>
            <option value="Banking">Banking</option>
            <option value="Defence">Defence</option>
          </select>
          {isEditor && (
            <button
              type="button"
              className="adm-act-teal"
              onClick={() => setShowAddForm((v) => !v)}
            >
              {showAddForm ? "Hide Form" : "+ Add Update"}
            </button>
          )}
        </div>
      </div>

      {note && (
        <div className="toast-bar">
          <span>{note}</span>
          <button type="button" onClick={() => setNote("")}>
            ×
          </button>
        </div>
      )}

      {isEditor && showAddForm && (
        <form className="sdesk-setup-grid" onSubmit={handleAddUpdate}>
          <label>
            Section
            <select
              value={form.section}
              onChange={(e) =>
                setForm((p) => ({ ...p, section: e.target.value }))
              }
            >
              <option value="Bharti">Bharti Table</option>
              <option value="HallTicket">प्रवेशपत्र (Hall Ticket)</option>
              <option value="Result">निकाल (Result)</option>
            </select>
          </label>
          <label>
            Category
            <select
              value={form.category}
              onChange={(e) =>
                setForm((p) => ({ ...p, category: e.target.value }))
              }
            >
              <option value="Maharashtra">Maharashtra</option>
              <option value="Central">Central</option>
              <option value="Railway">Railway</option>
              <option value="Banking">Banking</option>
              <option value="Defence">Defence</option>
            </select>
          </label>
          <label style={{ gridColumn: "1 / -1" }}>
            Apna Original Title (Doosri site se copy na karein)
            <input
              type="text"
              placeholder="Udaharan: Pune Apprentice Bharti 2027 — 105 Pads"
              value={form.title}
              onChange={(e) =>
                setForm((p) => ({ ...p, title: e.target.value }))
              }
            />
          </label>
          <label>
            Posts / Short Note
            <input
              type="text"
              placeholder="105 Pads"
              value={form.posts}
              onChange={(e) =>
                setForm((p) => ({ ...p, posts: e.target.value }))
              }
            />
          </label>
          <label>
            Last Date
            <input
              type="date"
              value={form.lastDate}
              onChange={(e) =>
                setForm((p) => ({ ...p, lastDate: e.target.value }))
              }
            />
          </label>
          <label>
            Status Tag
            <select
              value={form.tag}
              onChange={(e) => setForm((p) => ({ ...p, tag: e.target.value }))}
            >
              <option value="Active">Active</option>
              <option value="Extended">मुदतवाढ (Extended)</option>
              <option value="Closing Soon">लवकरच बंद</option>
              <option value="Last Day">आज शेवटची तारीख</option>
            </select>
          </label>
          <label>
            Official Website URL (https://)
            <input
              type="url"
              placeholder="https://mpsc.gov.in"
              value={form.officialUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, officialUrl: e.target.value }))
              }
            />
          </label>
          <button type="submit" className="sdesk-btn-primary">
            💾 Publish Official Update
          </button>
        </form>
      )}

      <div
        style={{
          display: "grid",
          gridTemplateColumns: "repeat(auto-fit, minmax(290px, 1fr))",
          gap: 14,
          alignItems: "start",
        }}
      >
        <div className="adm-table-wrap">
          <table className="adm-table">
            <thead>
              <tr>
                <th>BHARTI / POST</th>
                <th>LAST DATE</th>
                {isEditor && <th>ACTION</th>}
              </tr>
            </thead>
            <tbody>
              {bhartiRows.length === 0 ? (
                <tr>
                  <td colSpan={isEditor ? 3 : 2} className="muted">
                    Is filter me koi update nahi mila.
                  </td>
                </tr>
              ) : (
                bhartiRows.map((row) => (
                  <tr key={row.id}>
                    <td>
                      <a
                        href={row.officialUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        style={{
                          color: "#03252e",
                          fontWeight: 700,
                          textDecoration: "none",
                        }}
                      >
                        {row.title} ↗
                      </a>
                      <div
                        style={{
                          marginTop: 4,
                          display: "flex",
                          flexWrap: "wrap",
                          gap: 6,
                          fontSize: "0.7rem",
                        }}
                      >
                        <span
                          style={{
                            padding: "2px 7px",
                            borderRadius: 999,
                            background: "#f0fdfa",
                            border: "1px solid #99f6e4",
                            color: "#0f766e",
                            fontWeight: 700,
                          }}
                        >
                          {row.category}
                        </span>
                        {row.posts && (
                          <span className="muted">{row.posts}</span>
                        )}
                      </div>
                    </td>
                    <td style={{ whiteSpace: "nowrap" }}>
                      <strong style={{ color: "#0f766e" }}>
                        {formatDateIN(row.lastDate)}
                      </strong>
                      {row.tag && (
                        <div
                          style={{
                            marginTop: 4,
                            fontSize: "0.68rem",
                            fontWeight: 700,
                            color:
                              row.tag === "Last Day" ||
                              row.tag === "Closing Soon"
                                ? "#b91c1c"
                                : "#b45309",
                          }}
                        >
                          {row.tag}
                        </div>
                      )}
                    </td>
                    {isEditor && (
                      <td>
                        <button
                          type="button"
                          className="adm-act-red"
                          onClick={() => handleDeleteUpdate(row.id)}
                        >
                          Delete
                        </button>
                      </td>
                    )}
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        <div className="stack">
          <div
            style={{
              border: "1px solid #cbd5e1",
              borderRadius: 12,
              padding: 12,
              background: "#f8fafc",
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: "#0f766e",
                color: "#ffffff",
                borderRadius: 6,
                padding: "3px 10px",
                fontSize: "0.78rem",
                fontWeight: 800,
                marginBottom: 8,
              }}
            >
              प्रवेशपत्र (Hall Ticket)
            </div>
            <ul
              style={{
                listStyle: "none",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {hallTickets.map((ht) => (
                <li
                  key={ht.id}
                  style={{
                    borderBottom: "1px solid #e2e8f0",
                    paddingBottom: 6,
                    fontSize: "0.8rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <a
                    href={ht.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#0f172a", fontWeight: 600 }}
                  >
                    » {ht.title}
                  </a>
                  {isEditor && (
                    <button
                      type="button"
                      className="adm-act-red"
                      onClick={() => handleDeleteUpdate(ht.id)}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>

          <div
            style={{
              border: "1px solid #cbd5e1",
              borderRadius: 12,
              padding: 12,
              background: "#f8fafc",
            }}
          >
            <div
              style={{
                display: "inline-block",
                background: "#03252e",
                color: "#ffffff",
                borderRadius: 6,
                padding: "3px 10px",
                fontSize: "0.78rem",
                fontWeight: 800,
                marginBottom: 8,
              }}
            >
              निकाल (Results)
            </div>
            <ul
              style={{
                listStyle: "none",
                display: "flex",
                flexDirection: "column",
                gap: 8,
              }}
            >
              {results.map((resItem) => (
                <li
                  key={resItem.id}
                  style={{
                    borderBottom: "1px solid #e2e8f0",
                    paddingBottom: 6,
                    fontSize: "0.8rem",
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: 8,
                  }}
                >
                  <a
                    href={resItem.officialUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    style={{ color: "#0f172a", fontWeight: 600 }}
                  >
                    » {resItem.title}
                  </a>
                  {isEditor && (
                    <button
                      type="button"
                      className="adm-act-red"
                      onClick={() => handleDeleteUpdate(resItem.id)}
                    >
                      ×
                    </button>
                  )}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>

      <p style={{ fontSize: "0.71rem", color: "#64748b", textAlign: "center" }}>
        Disclaimer: Ye private cyber-cafe information board hai; kisi sarkari
        vibhag se juda nahi hai. Aavedan se pehle sambandhit official website
        par notification zaroor padhein.
      </p>
    </section>
  );
}
