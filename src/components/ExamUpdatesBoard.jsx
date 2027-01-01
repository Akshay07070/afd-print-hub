import { useEffect, useState } from "react";

const DB_URL =
  "https://" +
  "afdprinthub-default-rtdb.asia-southeast1." +
  "firebasedatabase.app";

const EMPTY_FORM = {
  id: "",
  section: "Bharti",
  category: "Maharashtra",
  title: "",
  posts: "",
  qualification: "",
  lastDate: "",
  tag: "Active",
  officialUrl: "https://",
};

const DEFAULT_UPDATES = [
  {
    id: "mh-mpsc-portal",
    section: "Bharti",
    category: "Maharashtra",
    title: "MPSC Rajyaseva व Group B/C — अधिकृत भरती पोर्टल",
    posts: "अधिकृत जाहिरात पहा",
    qualification: "पदवी / जाहिरातीनुसार",
    lastDate: "2027-02-10",
    tag: "Active",
    officialUrl: "https://mpsc.gov.in",
  },
  {
    id: "central-ssc-portal",
    section: "Bharti",
    category: "Central",
    title: "SSC संयुक्त भरती परीक्षा — अधिकृत अर्ज पोर्टल",
    posts: "अधिकृत जाहिरात पहा",
    qualification: "10वी / 12वी / पदवी",
    lastDate: "2027-01-31",
    tag: "Active",
    officialUrl: "https://ssc.gov.in",
  },
  {
    id: "rrb-apply-portal",
    section: "Bharti",
    category: "Railway",
    title: "रेल्वे भरती मंडळ (RRB) — अधिकृत ऑनलाइन अर्ज",
    posts: "अधिकृत जाहिरात पहा",
    qualification: "10वी / ITI / पदवी",
    lastDate: "2027-02-05",
    tag: "Extended",
    officialUrl: "https://rrbapply.gov.in",
  },
  {
    id: "ibps-bank-portal",
    section: "Bharti",
    category: "Banking",
    title: "IBPS बँक भरती (Clerk / PO / SO) — अधिकृत पोर्टल",
    posts: "अधिकृत जाहिरात पहा",
    qualification: "कोणत्याही शाखेतील पदवी",
    lastDate: "2027-01-20",
    tag: "Closing Soon",
    officialUrl: "https://ibps.in",
  },
  {
    id: "ht-rrb",
    section: "HallTicket",
    category: "Railway",
    title: "RRB परीक्षा प्रवेशपत्र व सिटी स्लिप — अधिकृत लिंक",
    posts: "",
    qualification: "",
    lastDate: "",
    tag: "",
    officialUrl: "https://rrbapply.gov.in",
  },
  {
    id: "ht-ibps",
    section: "HallTicket",
    category: "Banking",
    title: "IBPS कॉल लेटर डाउनलोड — अधिकृत पोर्टल",
    posts: "",
    qualification: "",
    lastDate: "",
    tag: "",
    officialUrl: "https://ibps.in",
  },
  {
    id: "res-upsc",
    section: "Result",
    category: "Central",
    title: "UPSC लेखी व अंतिम निकाल PDF — अधिकृत संकेतस्थळ",
    posts: "",
    qualification: "",
    lastDate: "",
    tag: "",
    officialUrl: "https://upsc.gov.in",
  },
  {
    id: "res-mpsc",
    section: "Result",
    category: "Maharashtra",
    title: "MPSC गुणवत्ता यादी व कट-ऑफ — अधिकृत संकेतस्थळ",
    posts: "",
    qualification: "",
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

function isAllowedOfficialUrl(rawUrl) {
  try {
    const parsed = new URL(String(rawUrl || "").trim());
    return parsed.protocol === "https:" && Boolean(parsed.hostname);
  } catch {
    return false;
  }
}

function checkStoredPremium() {
  try {
    const rawUser = JSON.parse(localStorage.getItem("afd_v5_user") || "null");
    if (rawUser && rawUser.activePlan) return true;
  } catch {
    // ignore storage parse error
  }
  return false;
}

function buildDigestWhatsAppUrl(rows, targetPhone = "") {
  const lines = ["*📢 ताज्या भरती, प्रवेशपत्र व निकाल अपडेट्स*"];
  rows.slice(0, 8).forEach((item, idx) => {
    const datePart = item.lastDate
      ? ` (अंतिम दिनांक: ${formatDateIN(item.lastDate)})`
      : "";
    lines.push(`${idx + 1}. *${item.title}*${datePart}\n🔗 ${item.officialUrl}`);
  });

  const cleanDigits = String(targetPhone || "")
    .replace(/\D/g, "")
    .slice(-10);
  const recipient = cleanDigits.length === 10 ? `91${cleanDigits}` : "";
  const query = new URLSearchParams({ text: lines.join("\n\n") }).toString();
  const base = recipient
    ? ["https://wa.me", recipient].join("/")
    : "https://wa.me";
  return `${base}?${query}`;
}

export default function ExamUpdatesBoard({ isEditor = false, user = null }) {
  const [items, setItems] = useState(DEFAULT_UPDATES);
  const [selectedCat, setSelectedCat] = useState("All");
  const [searchText, setSearchText] = useState("");
  const [showForm, setShowForm] = useState(isEditor);
  const [waNumber, setWaNumber] = useState(
    () => localStorage.getItem("afd_v5_exam_wa") || ""
  );
  const [form, setForm] = useState(EMPTY_FORM);
  const [note, setNote] = useState("");

  const hasPremium =
    Boolean(isEditor) || Boolean(user?.activePlan) || checkStoredPremium();

  useEffect(() => {
    let alive = true;
    fetch(`${DB_URL}/exam_updates.json`, { cache: "no-store" })
      .then((res) => (res.ok ? res.json() : null))
      .then((data) => {
        if (!alive || !data || typeof data !== "object") return;
        const rows = Object.values(data).filter((x) => x && x.id && x.title);
        if (rows.length > 0) {
          rows.sort(
            (a, b) => (Number(b.createdAt) || 0) - (Number(a.createdAt) || 0)
          );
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

  const handleSaveUpdate = async (e) => {
    e.preventDefault();
    if (!isEditor) return;
    const cleanTitle = form.title.trim();
    const cleanUrl = form.officialUrl.trim();
    if (cleanTitle.length < 5) {
      setNote("Kripya apne shabdon me kam se kam 5 akshar ka title likhein.");
      return;
    }
    if (!isAllowedOfficialUrl(cleanUrl)) {
      setNote("Sirf valid https:// official portal link daalein.");
      return;
    }

    const isEditing = Boolean(form.id);
    const recordId = isEditing ? form.id : `upd-${Date.now()}`;
    const record = {
      id: recordId,
      section: form.section,
      category: form.category,
      title: cleanTitle,
      posts: form.posts.trim(),
      qualification: form.qualification.trim(),
      lastDate: form.lastDate.trim(),
      tag: form.tag,
      officialUrl: cleanUrl,
      createdAt: Date.now(),
    };

    setItems((prev) =>
      isEditing
        ? prev.map((row) => (row.id === recordId ? record : row))
        : [record, ...prev]
    );
    setForm(EMPTY_FORM);
    setNote(
      isEditing
        ? "Official update save ho gaya — upar WhatsApp button se share karein."
        : "Naya update publish ho gaya — upar WhatsApp button se share karein."
    );

    try {
      await fetch(
        `${DB_URL}/exam_updates/${encodeURIComponent(recordId)}.json`,
        {
          method: "PUT",
          headers: { "Content-Type": "text/plain;charset=UTF-8" },
          body: JSON.stringify(record),
        }
      );
    } catch {
      setNote("Local list update hui — internet check karke dobara save karein.");
    }
  };

  const handleEditStart = (row) => {
    if (!isEditor || !row) return;
    setForm({
      id: row.id,
      section: row.section || "Bharti",
      category: row.category || "Maharashtra",
      title: row.title || "",
      posts: row.posts || "",
      qualification: row.qualification || "",
      lastDate: row.lastDate || "",
      tag: row.tag || "Active",
      officialUrl: row.officialUrl || "https://",
    });
    setShowForm(true);
    setNote(`Editing: ${row.title}`);
  };

  const handleDelete = async (id) => {
    if (!isEditor || !id) return;
    setItems((prev) => prev.filter((item) => item.id !== id));
    if (form.id === id) setForm(EMPTY_FORM);
    setNote("Update permanently delete ho gaya.");
    try {
      await fetch(`${DB_URL}/exam_updates/${encodeURIComponent(id)}.json`, {
        method: "DELETE",
      });
    } catch {
      // ignore network error
    }
  };

  const q = searchText.trim().toLowerCase();
  const matches = (row) => {
    const catMatch = selectedCat === "All" || row.category === selectedCat;
    const textMatch =
      !q ||
      row.title.toLowerCase().includes(q) ||
      String(row.category || "").toLowerCase().includes(q) ||
      String(row.qualification || "").toLowerCase().includes(q);
    return catMatch && textMatch;
  };

  const filteredAll = items.filter(matches);
  const bhartiRows = filteredAll.filter((i) => i.section === "Bharti");
  const hallTickets = filteredAll.filter((i) => i.section === "HallTicket");
  const results = filteredAll.filter((i) => i.section === "Result");

  const handleSingleWhatsAppSend = () => {
    if (!hasPremium) {
      setNote("WhatsApp share sirf Premium Plan users ke liye hai — pehle Premium buy karein.");
      window.location.hash = "#premium";
      return;
    }
    if (filteredAll.length === 0) {
      setNote("Bhejne ke liye kam se kam 1 update hona chahiye.");
      return;
    }
    const targetPhone = waNumber || user?.phone || "";
    const waUrl = buildDigestWhatsAppUrl(filteredAll, targetPhone);
    window.open(waUrl, "_blank", "noopener,noreferrer");
  };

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
          <h3 style={{ fontSize: "1.06rem", fontWeight: 800, color: "#03252e" }}>
            📋 Bharti, प्रवेशपत्र (Hall Ticket) व निकाल Board
          </h3>
          <p className="muted">
            Apne shabdon me short facts summary + seedha official government link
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
          <button
            type="button"
            className="adm-act-teal"
            style={{
              background: hasPremium ? "#16a34a" : "#64748b",
            }}
            onClick={handleSingleWhatsAppSend}
          >
            {hasPremium
              ? "📲 WhatsApp par Bhejein"
              : "🔒 WhatsApp (Premium)"}
          </button>
          {isEditor && (
            <button
              type="button"
              className="adm-act-teal"
              onClick={() => {
                if (showForm && form.id) setForm(EMPTY_FORM);
                setShowForm((v) => !v);
              }}
            >
              {showForm ? "Hide Form" : "+ Add Update"}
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

      {isEditor && showForm && (
        <form className="sdesk-setup-grid" onSubmit={handleSaveUpdate}>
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
            Apna Original Title (Doosri website ka text copy na karein)
            <input
              type="text"
              placeholder="Udaharan: Maharashtra Talathi Bharti 2027 — Online Form"
              value={form.title}
              onChange={(e) =>
                setForm((p) => ({ ...p, title: e.target.value }))
              }
            />
          </label>
          <label>
            Total Posts / Short Note
            <input
              type="text"
              placeholder="120 Pads"
              value={form.posts}
              onChange={(e) =>
                setForm((p) => ({ ...p, posts: e.target.value }))
              }
            />
          </label>
          <label>
            Patrata (Qualification)
            <input
              type="text"
              placeholder="10वी / 12वी / पदवी"
              value={form.qualification}
              onChange={(e) =>
                setForm((p) => ({ ...p, qualification: e.target.value }))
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
            Official Government / Board URL (https://)
            <input
              type="url"
              placeholder="https://mpsc.gov.in"
              value={form.officialUrl}
              onChange={(e) =>
                setForm((p) => ({ ...p, officialUrl: e.target.value }))
              }
            />
          </label>
          <label>
            Default WhatsApp Number (Optional — khali rakhne par group picker khulega)
            <input
              type="tel"
              maxLength={12}
              placeholder="8888536918"
              value={waNumber}
              onChange={(e) => {
                const digits = e.target.value.replace(/\D/g, "").slice(-10);
                setWaNumber(digits);
                localStorage.setItem("afd_v5_exam_wa", digits);
              }}
            />
          </label>
          <button type="submit" className="sdesk-btn-primary">
            {form.id ? "💾 Update Save Karein" : "💾 Publish Official Update"}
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
                        {row.qualification && (
                          <span className="muted">• {row.qualification}</span>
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
                        <div className="adm-user-actions">
                          <button
                            type="button"
                            className="adm-act-amber"
                            onClick={() => handleEditStart(row)}
                          >
                            Edit
                          </button>
                          <button
                            type="button"
                            className="adm-act-red"
                            onClick={() => handleDelete(row.id)}
                          >
                            Delete
                          </button>
                        </div>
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
                    <div style={{ display: "flex", gap: 4 }}>
                      <button
                        type="button"
                        className="adm-act-amber"
                        onClick={() => handleEditStart(ht)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="adm-act-red"
                        onClick={() => handleDelete(ht.id)}
                      >
                        ×
                      </button>
                    </div>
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
                    <div style={{ display: "flex", gap: 4 }}>
                      <button
                        type="button"
                        className="adm-act-amber"
                        onClick={() => handleEditStart(resItem)}
                      >
                        Edit
                      </button>
                      <button
                        type="button"
                        className="adm-act-red"
                        onClick={() => handleDelete(resItem.id)}
                      >
                        ×
                      </button>
                    </div>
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
