import { useCallback, useEffect, useState } from "react";
import "../styles/dashboard.css";
import { apiFetch, displayName, displayInitial } from "../lib/api";
import "../styles/safety.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

const CATEGORIES = [
  ["UNAUTHORIZED_TRANSACTION", "Transaction I did not make"],
  ["PHISHING", "Phishing email, SMS or call"],
  ["SCAM", "I was tricked into paying"],
  ["ACCOUNT_TAKEOVER", "Someone accessed my account"],
  ["LOST_DEVICE", "Lost or stolen device"],
  ["OTHER", "Something else"],
];

export default function SafetyCenter({ token, onLogout, onNavigate }) {
  const headers = { Authorization: `Bearer ${token}`, "Content-Type": "application/json" };

  const [category, setCategory] = useState("UNAUTHORIZED_TRANSACTION");
  const [reference, setReference] = useState("");
  const [description, setDescription] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [notice, setNotice] = useState(null);
  const [reports, setReports] = useState([]);

  const [aiAvailable, setAiAvailable] = useState(null);
  const [question, setQuestion] = useState("");
  const [asking, setAsking] = useState(false);
  const [chat, setChat] = useState([]);

  const call = useCallback(async (path, options = {}) => {
    const res = await apiFetch(`${API_URL}${path}`, { ...options, headers });
    if (res.status === 401) { onLogout(); throw new Error("Session expired."); }
    const data = await res.json().catch(() => ({}));
    if (!res.ok) throw new Error(data.message || "Request failed.");
    return data;
  }, [token]);

  const loadReports = useCallback(() => {
    call("/api/fraud-reports/mine").then(setReports).catch(() => {});
  }, [call]);

  useEffect(() => {
    loadReports();
    call("/api/assistant/status").then((d) => setAiAvailable(d.available)).catch(() => setAiAvailable(false));
  }, [call, loadReports]);

  const submit = async (e) => {
    e.preventDefault();
    setNotice(null);
    if (description.trim().length < 10) {
      setNotice({ type: "error", text: "Please describe what happened (at least 10 characters)." });
      return;
    }
    setSubmitting(true);
    try {
      await call("/api/fraud-reports", {
        method: "POST",
        body: JSON.stringify({ category, transactionReference: reference, description }),
      });
      setNotice({ type: "success", text: "Report received. Our team will review it. If money is at risk, also contact your bank immediately." });
      setReference("");
      setDescription("");
      loadReports();
    } catch (err) {
      setNotice({ type: "error", text: err.message });
    } finally {
      setSubmitting(false);
    }
  };

  const ask = async (e) => {
    e.preventDefault();
    const q = question.trim();
    if (!q) return;
    setChat((c) => [...c, { who: "you", text: q }]);
    setQuestion("");
    setAsking(true);
    try {
      const d = await call("/api/assistant/chat", { method: "POST", body: JSON.stringify({ message: q }) });
      setChat((c) => [...c, { who: "ai", text: d.reply }]);
    } catch (err) {
      setChat((c) => [...c, { who: "error", text: err.message }]);
    } finally {
      setAsking(false);
    }
  };

  const navBtn = (page, icon, label, active) => (
    <button className={`nav-link${active ? " active" : ""}`} onClick={() => onNavigate(page)}>
      <span>{icon}</span>
      {label}
    </button>
  );

  return (
    <div className="banking-layout">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <div className="sidebar-logo">₹</div>
          <div><strong>SmartBank</strong><span>Digital Banking</span></div>
        </div>
        <div className="sidebar-section-title">MAIN MENU</div>
        <nav className="sidebar-nav">
          {navBtn("dashboard", "⌂", "Dashboard")}
          {navBtn("transfer", "↗", "Transfer Money")}
          {navBtn("beneficiaries", "♙", "Beneficiaries")}
          {navBtn("transactions", "▤", "Transactions")}
        </nav>
        <div className="sidebar-section-title">SECURITY</div>
        <nav className="sidebar-nav">
          {navBtn("safety", "🛡", "Safety Center", true)}
          {navBtn("security", "◇", "Security")}
          {navBtn("profile", "◯", "My Profile")}
        </nav>
        <div className="sidebar-bottom">
          <button className="logout-button" onClick={onLogout}><span>↪</span>Logout</button>
        </div>
      </aside>

      <main className="main-area">
        <header className="topbar">
          <div className="mobile-brand"><div className="sidebar-logo">₹</div><strong>SmartBank</strong></div>
          <div className="topbar-actions">
            <button type="button" className="topbar-signout" onClick={onLogout} aria-label="Sign out">
              <span aria-hidden="true">↪</span> Sign out
            </button>
            <div className="topbar-divider" />
            <div className="user-profile">
              <div className="avatar">{displayInitial()}</div>
              <div className="user-info"><strong>{displayName()}</strong><span>Customer</span></div>
            </div>
          </div>
        </header>

        <div className="page-content">
          <div className="page-heading">
            <div>
              <span className="eyebrow">SAFETY CENTER</span>
              <h1>Report fraud &amp; get safety help</h1>
              <p>Tell us about suspicious activity or ask for general safety guidance.</p>
            </div>
            <button className="back-dashboard-button" onClick={() => onNavigate("dashboard")}>← Back to Dashboard</button>
          </div>

          <div className="safety-grid">
        <section className="safety-card">
              <h2>Report suspected fraud</h2>
              <form onSubmit={submit} noValidate>
                <label htmlFor="sf-cat">What happened?</label>
                <select id="sf-cat" value={category} onChange={(e) => setCategory(e.target.value)}>
                  {CATEGORIES.map(([v, l]) => <option key={v} value={v}>{l}</option>)}
                </select>
                <label htmlFor="sf-ref">Transaction reference (optional)</label>
                <input id="sf-ref" value={reference} maxLength={60} onChange={(e) => setReference(e.target.value)} />
                <label htmlFor="sf-desc">Describe it</label>
                <textarea id="sf-desc" rows={5} maxLength={2000} value={description} onChange={(e) => setDescription(e.target.value)} />
                <p className="safety-hint">Never include passwords, PINs or OTPs.</p>
                {notice && <p className={`safety-notice ${notice.type}`} role="status">{notice.text}</p>}
                <button type="submit" className="safety-primary" disabled={submitting}>
                  {submitting ? "Sending…" : "Submit report"}
                </button>
              </form>
            </section>

            <div className="safety-col">
            <section className="safety-card">
              <h2>Your reports</h2>
              {reports.length === 0 ? <p className="safety-hint">No reports yet.</p> : (
                <ul className="safety-list">
                  {reports.map((r) => (
                    <li key={r.id}>
                      <strong>{CATEGORIES.find(([v]) => v === r.category)?.[1] || r.category}</strong>
                      <span className="safety-chip">{r.status}</span>
                      <small>{new Date(r.createdAt).toLocaleString()}</small>
                    </li>
                  ))}
                </ul>
              )}
            </section>

            <section className="safety-card">
              <h2>Ask the safety assistant</h2>
              {aiAvailable === false && (
                <p className="safety-notice info">The AI assistant is not available right now. You can still submit a fraud report above.</p>
              )}
              {aiAvailable && (
                <>
                  <p className="safety-hint">General guidance only. It cannot see your account.</p>
                  <div className="safety-chat" aria-live="polite">
                    {chat.map((m, i) => <p key={i} className={`bubble ${m.who}`}>{m.text}</p>)}
                    {asking && <p className="bubble ai">Thinking…</p>}
                  </div>
                  <form onSubmit={ask} className="safety-ask">
                    <label htmlFor="sf-q" className="sr-only">Your question</label>
                    <input id="sf-q" value={question} maxLength={800} placeholder="e.g. How do I spot a phishing SMS?" onChange={(e) => setQuestion(e.target.value)} />
                    <button type="submit" className="safety-primary" disabled={asking}>Ask</button>
                  </form>
                </>
              )}
            </section>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
