import BankIcon from "../components/BankIcon";
import BankArt from "../components/BankArt";
import { useCallback, useEffect, useState } from "react";
import Formatted from "../components/Formatted";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";
const STATUSES = ["OPEN", "INVESTIGATING", "RESOLVED", "REJECTED"];
const LABELS = {
  UNAUTHORIZED_TRANSACTION: "Unauthorized transaction", PHISHING: "Phishing", SCAM: "Scam",
  ACCOUNT_TAKEOVER: "Account takeover", LOST_DEVICE: "Lost device", OTHER: "Other",
};

export default function OfficerCases({ token, onLogout }) {
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };
  const [cases, setCases] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [openId, setOpenId] = useState(null);
  const [drafts, setDrafts] = useState({});
  const [summaries, setSummaries] = useState({});
  const [busy, setBusy] = useState(null);
  const [replyDrafts, setReplyDrafts] = useState({});

  const call = useCallback(async (path, options = {}) => {
    const res = await fetch(`${API_URL}${path}`, { ...options, headers });
    if (res.status === 401) { onLogout(); throw new Error("Session expired."); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Request failed.");
    return data;
  }, [token, onLogout]);  

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { setCases(await call("/api/fraud-reports/all")); }
    catch (e) { setError(e.message); }
    finally { setLoading(false); }
  }, [call]);

  useEffect(() => { load(); }, [load]);

  const draftOf = (c) => drafts[c.id] || { status: c.status, notes: c.officerNotes || "" };
  const setDraft = (c, patch) => setDrafts((d) => ({ ...d, [c.id]: { ...draftOf(c), ...patch } }));

  const save = async (c) => {
    const d = draftOf(c);
    setBusy(`save-${c.id}`); setError("");
    try {
      const updated = await call(`/api/fraud-reports/${c.id}`, { method: "PATCH", body: JSON.stringify({ status: d.status, notes: d.notes }) });
      setCases((list) => list.map((x) => (x.id === c.id ? updated : x)));
      setDrafts((all) => { const n = { ...all }; delete n[c.id]; return n; });
    } catch (e) { setError(e.message); }
    finally { setBusy(null); }
  };

  const sendReply = async (c) => {
    const text = (replyDrafts[c.id] || "").trim();
    if (text.length < 2) return;
    setBusy(`reply-${c.id}`); setError("");
    try {
      const updated = await call(`/api/fraud-reports/${c.id}/reply`, { method: "POST", body: JSON.stringify({ message: text }) });
      setCases((list) => list.map((x) => (x.id === c.id ? updated : x)));
      setReplyDrafts((d) => ({ ...d, [c.id]: "" }));
    } catch (e) { setError(e.message); }
    finally { setBusy(null); }
  };

  const summarize = async (c) => {
    setBusy(`ai-${c.id}`);
    try {
      const d = await call(`/api/fraud-reports/${c.id}/summary`, { method: "POST" });
      setSummaries((s) => ({ ...s, [c.id]: { text: d.summary } }));
    } catch (e) { setSummaries((s) => ({ ...s, [c.id]: { error: e.message } })); }
    finally { setBusy(null); }
  };

  const shown = filter === "ALL" ? cases : cases.filter((c) => c.status === filter);
  const count = (st) => cases.filter((c) => c.status === st).length;

  return (
    <div className="cases-page">
      <div className="page-heading illustrated-heading">
        <div>
          <span className="eyebrow">FRAUD CASES</span>
          <h1>Customer fraud reports</h1>
          <p>{count("OPEN")} open · {count("INVESTIGATING")} investigating · {cases.length} total</p>
        </div>
        <button type="button" className="refresh-button" onClick={load}><BankIcon name="refresh"/> Refresh</button>
      <BankArt kind="safety"/>
        </div>

      <div className="cases-tabs" role="tablist">
        {["ALL", ...STATUSES].map((s) => (
          <button key={s} type="button" role="tab" aria-selected={filter === s} className={filter === s ? "on" : ""} onClick={() => setFilter(s)}>
            {s === "ALL" ? "All" : s.charAt(0) + s.slice(1).toLowerCase()}
          </button>
        ))}
      </div>

      {error && <div className="dashboard-error"><span>!</span>{error}</div>}
      {loading && <p className="cases-empty">Loading cases…</p>}
      {!loading && shown.length === 0 && <p className="cases-empty">No cases here.</p>}

      <ul className="cases-list">
        {shown.map((c) => {
          const d = draftOf(c);
          const isOpen = openId === c.id;
          const ai = summaries[c.id];
          return (
            <li key={c.id} className="case-card">
              <button type="button" className="case-head" aria-expanded={isOpen} onClick={() => setOpenId(isOpen ? null : c.id)}>
                <span className="case-id">#{c.id}</span>
                <strong>{LABELS[c.category] || c.category}</strong>
                <span className={`case-status s-${c.status.toLowerCase()}`}>{c.status}</span>
                <small>{c.reporter} · {new Date(c.createdAt).toLocaleString()}</small>
              </button>
              {isOpen && (
                <div className="case-body">
                  {c.transactionReference && <p><b>Transaction:</b> {c.transactionReference}</p>}
                  <p className="case-desc">{c.description}</p>

                  <div className="case-ai">
                    <button type="button" className="case-btn" disabled={busy === `ai-${c.id}`} onClick={() => summarize(c)}>
                      {busy === `ai-${c.id}` ? "Summarising…" : "✦ AI summary"}
                    </button>
                    {ai?.text && <div className="case-summary"><small>AI suggestion. Review before acting.</small><div className="case-summary-text"><Formatted text={ai.text} /></div></div>}
                    {ai?.error && <p className="case-err">{ai.error}</p>}
                  </div>

                  <div className="case-thread">
                    <h3>Conversation with customer</h3>
                    {(c.replies || []).length === 0 && <p className="case-muted">No reply sent yet.</p>}
                    {(c.replies || []).map((r) => (
                      <div key={r.id} className="case-reply">
                        <p>{r.message}</p>
                        <small>{r.from} · {new Date(r.createdAt).toLocaleString()}</small>
                      </div>
                    ))}
                    <label htmlFor={`rp-${c.id}`}>Reply to customer (they will see this)</label>
                    <textarea id={`rp-${c.id}`} rows={3} maxLength={2000} value={replyDrafts[c.id] || ""}
                      onChange={(e) => setReplyDrafts((d) => ({ ...d, [c.id]: e.target.value }))} />
                    <button type="button" className="case-btn primary" disabled={busy === `reply-${c.id}` || (replyDrafts[c.id] || "").trim().length < 2} onClick={() => sendReply(c)}>
                      {busy === `reply-${c.id}` ? "Sending…" : "Send reply"}
                    </button>
                  </div>

                  <label htmlFor={`st-${c.id}`}>Status</label>
                  <select id={`st-${c.id}`} value={d.status} onChange={(e) => setDraft(c, { status: e.target.value })}>
                    {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
                  </select>
                  <label htmlFor={`nt-${c.id}`}>Internal notes (customer cannot see)</label>
                  <textarea id={`nt-${c.id}`} rows={3} maxLength={2000} value={d.notes} onChange={(e) => setDraft(c, { notes: e.target.value })} />
                  <div className="case-actions">
                    <button type="button" className="case-btn primary" disabled={busy === `save-${c.id}`} onClick={() => save(c)}>
                      {busy === `save-${c.id}` ? "Saving…" : "Save changes"}
                    </button>
                    {c.reviewedBy && <small>Last updated by {c.reviewedBy}</small>}
                  </div>
                </div>
              )}
            </li>
          );
        })}
      </ul>
    </div>
  );
}
