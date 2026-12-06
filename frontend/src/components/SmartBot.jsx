import ResponsiveDialog from "./ResponsiveDialog";
import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import Formatted from "./Formatted";
import "../styles/smartbot.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";
const SUGGESTIONS = [
  "How do I spot a phishing message?",
  "How do I send money safely?",
  "What should I do if I lose my phone?",
];

export default function SmartBot({ token, onLogout }) {
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    const openBot = () => setOpen(true);
    window.addEventListener("smartbot:open", openBot);
    return () => window.removeEventListener("smartbot:open", openBot);
  }, []);

  useEffect(() => {
    if (!open || available !== null) return;
    apiFetch(`${API_URL}/api/assistant/status`, { headers: { Authorization: `Bearer ${token}` } })
      .then((r) => (r.status === 401 ? (onLogout(), null) : r.json()))
      .then((d) => setAvailable(Boolean(d?.available)))
      .catch(() => setAvailable(false));
  }, [open, available, token, onLogout]);

  useEffect(() => {
    const explain = async (event) => {
      setOpen(true);
      setMessages(m => [...m, {who:"you",text:"Why is my transfer held?"}]);
      try {
        const r = await apiFetch(`${API_URL}/api/assistant/held-transfer/${encodeURIComponent(event.detail)}`,
          {headers:{Authorization:`Bearer ${token}`}});
        if (r.status === 401) {onLogout();return;}
        const d = await r.json();
        setMessages(m => [...m, {who:r.ok?"bot":"error",text:r.ok?d.reply:(d.message || "Unable to explain transfer.")}]);
      } catch {setMessages(m => [...m,{who:"error",text:"Unable to load explanation."}]);}
    };
    window.addEventListener("smartbot:held", explain);
    return () => window.removeEventListener("smartbot:held", explain);
  }, [token,onLogout]);

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, busy, open]);
  useEffect(() => { if (open && window.matchMedia("(pointer: fine)").matches) inputRef.current?.focus(); }, [open]);
  useEffect(() => {
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, []);

  const send = useCallback(async (text) => {
    const q = text.trim();
    if (!q || busy) return;
    setMessages((m) => [...m, { who: "you", text: q }]);
    setInput("");
    setBusy(true);
    try {
      const res = await apiFetch(`${API_URL}/api/assistant/chat`, {
        method: "POST",
        headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
        body: JSON.stringify({ message: q }),
      });
      if (res.status === 401) { onLogout(); return; }
      const data = await res.json().catch(() => ({}));
      setMessages((m) => [...m, res.ok ? { who: "bot", text: data.reply } : { who: "error", text: data.message || "SmartBot could not answer right now." }]);
    } catch {
      setMessages((m) => [...m, { who: "error", text: "Could not reach SmartBank. Check your connection and try again." }]);
    } finally {
      setBusy(false);
    }
  }, [busy, token, onLogout]);

  return (
    <>
      <button type="button" className="smartbot-fab" aria-label="Open SmartBot chat" title="Ask SmartBot" aria-haspopup="dialog" aria-expanded={open} onClick={() => setOpen(true)}>
        <svg aria-hidden="true" width="30" height="30" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
          <path d="M12 3v3M10 3h4M4 11H2v5h2m16-5h2v5h-2"/>
          <rect x="4" y="6" width="16" height="14" rx="4"/>
          <path d="M8.5 12h.01m7-.01h.01M9 16c1.5 1 4.5 1 6 0"/>
        </svg>
      </button>
      {open && (
        <ResponsiveDialog className="smartbot-panel" label="SmartBot chat" onClose={() => setOpen(false)}>
          <header className="smartbot-head">
            <div className="smartbot-avatar" aria-hidden="true">✦</div>
            <div>
              <strong>SmartBot</strong>
              <span>SmartBank safety assistant</span>
            </div>
            <button type="button" className="smartbot-close" onClick={() => setOpen(false)} aria-label="Close chat">✕</button>
          </header>

          <div className="smartbot-body" aria-live="polite">
            {messages.length === 0 && (
              <div className="smartbot-welcome">
                <p><strong>Hi, I&apos;m SmartBot.</strong> Ask me about using SmartBank safely, spotting scams, or what to do after suspected fraud.</p>
                <p className="smartbot-note">I can explain an explicitly selected held transfer using stored reason codes only. I cannot see balances. Never share your password, PIN or OTP with anyone, including me.</p>
                {available !== false && (
                  <div className="smartbot-chips">
                    {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)}>{s}</button>)}
                  </div>
                )}
              </div>
            )}
            {available === false && (
              <p className="smartbot-msg error">SmartBot isn&apos;t available right now. You can still report fraud from the Safety Center.</p>
            )}
            {messages.map((m, i) => (
              <div key={i} className={`smartbot-msg ${m.who}`}>
                {m.who === "bot" ? <Formatted text={m.text} /> : m.text}
              </div>
            ))}
            {busy && <div className="smartbot-msg bot typing" aria-label="SmartBot is typing"><span /><span /><span /></div>}
            <div ref={endRef} />
          </div>

          <form className="smartbot-form" onSubmit={(e) => { e.preventDefault(); send(input); }}>
            <label htmlFor="smartbot-input" className="sr-only">Message SmartBot</label>
            <input
              id="smartbot-input" ref={inputRef} value={input} maxLength={800} autoComplete="off"
              placeholder={available === false ? "SmartBot is unavailable" : "Ask SmartBot…"}
              disabled={available === false}
              onChange={(e) => setInput(e.target.value)}
            />
            <button type="submit" disabled={busy || !input.trim() || available === false} aria-label="Send">➤</button>
          </form>
        </ResponsiveDialog>
      )}
    </>
  );
}
