import BankIcon from "../components/BankIcon";
import BankArt from "../components/BankArt";
import DrawerClose from "../components/DrawerClose";
import CustomerTopbar from "../components/CustomerTopbar";
import { useCallback, useEffect, useState } from "react";
import { apiFetch, displayName } from "../lib/api";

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
  const [openReport, setOpenReport] = useState(null);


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

  const navBtn = (page, icon, label, active) => (
    <button className={`nav-link${active ? " active" : ""}`} onClick={() => onNavigate(page)}>
      <span><BankIcon name={icon}/></span>
      {label}
    </button>
  );

  return (
    <div className="banking-layout">
      <aside className="sidebar" id="banking-navigation" aria-label="Banking navigation">
        <DrawerClose />
        <div className="sidebar-brand">
          <div className="sidebar-logo">₹</div>
          <div><strong>SmartBank</strong><span>Digital Banking</span></div>
        </div>
        <div className="sidebar-section-title">MAIN MENU</div>
        <nav className="sidebar-nav">
          {navBtn("dashboard", "home", "Dashboard")}
          {navBtn("transfer", "transfer", "Transfer Money")}
          {navBtn("beneficiaries", "users", "Beneficiaries")}
          {navBtn("transactions", "activity", "Transactions")}
        </nav>
        <div className="sidebar-section-title">SECURITY</div>
        <nav className="sidebar-nav">
          {navBtn("safety", "shield", "Safety Center", true)}
          {navBtn("security", "lock", "Security")}
          {navBtn("profile", "profile", "My Profile")}
        </nav>
        <div className="sidebar-bottom">
          <button className="logout-button" onClick={onLogout}><span><BankIcon name="logout"/></span>Logout</button>
        </div>
      </aside>

      <main className="main-area">
        <CustomerTopbar token={token} onLogout={onLogout} name={displayName()}/>

        <div className="page-content">
          <div className="page-heading illustrated-heading">
            <div>
              <span className="eyebrow">SAFETY CENTER</span>
              <h1>Report fraud &amp; get safety help</h1>
              <p>Tell us about suspicious activity or ask for general safety guidance.</p>
            </div>
            <button className="back-dashboard-button" onClick={() => onNavigate("dashboard")}><BankIcon name="arrowLeft"/> Back to Dashboard</button>
          <BankArt kind="safety"/>
        </div>

          <div className="safety-grid">
        <section className="safety-card">
              <h2 className="visual-section-title"><BankIcon name="shield"/> <span>Report suspected fraud</span></h2>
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
              <h2 className="visual-section-title"><BankIcon name="activity"/> <span>Your reports</span></h2>
              {reports.length === 0 ? <div className="visual-note"><BankArt kind="empty" className="compact-art"/><p className="safety-hint">No reports yet.</p></div> : (
                <ul className="safety-list">
              {reports.map((r) => {
                const isOpen = openReport === r.id;
                const replies = r.replies || [];
                return (
                  <li key={r.id} className="safety-report">
                    <button type="button" className="safety-report-head" aria-expanded={isOpen} onClick={() => setOpenReport(isOpen ? null : r.id)}>
                      <strong>{CATEGORIES.find(([v]) => v === r.category)?.[1] || r.category}</strong>
                      <span className="safety-chip">{r.status}</span>
                      {replies.length > 0 && <span className="safety-chip reply">{replies.length} {replies.length === 1 ? "reply" : "replies"}</span>}
                      <small>{new Date(r.createdAt).toLocaleString()}</small>
                    </button>
                    {isOpen && (
                      <div className="safety-report-body">
                        <p className="safety-you">{r.description}</p>
                        {replies.length === 0 ? <p className="safety-hint">No reply from SmartBank yet. We will update you here.</p> : replies.map((m) => (
                          <div key={m.id} className="safety-reply">
                            <p>{m.message}</p>
                            <small>{m.from} · {new Date(m.createdAt).toLocaleString()}</small>
                          </div>
                        ))}
                      </div>
                    )}
                  </li>
                );
              })}
            </ul>
              )}
            </section>

            <section className="safety-card">
              <div className="visual-card-heading"><h2 className="visual-section-title"><BankIcon name="bot"/> <span>Ask SmartBot</span></h2><BankArt kind="assistant" className="card-art"/></div>
              <p className="safety-hint">Get quick, general safety guidance. SmartBot can&apos;t see your account.</p>
              <button type="button" className="safety-primary" onClick={() => window.dispatchEvent(new Event("smartbot:open"))}>
                Chat with SmartBot
              </button>
            </section>
            </div>
          </div>
        </div>
      </main>
    </div>
  );
}
