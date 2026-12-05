import { useCallback, useEffect, useRef, useState } from "react";
import { apiFetch } from "../lib/api";
import "../styles/smartbot.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";
const SUGGESTIONS = [
  "How do I spot a phishing message?",
  "How do I send money safely?",
  "What should I do if I lose my phone?",
];

// Tiny, safe formatter: **bold**, "- " / "* " bullets and "1." lists. No HTML injection.
function inline(text) {
  return text.split(/(\*\*[^*]+\*\*)/g).map((part, i) =>
    part.startsWith("**") && part.endsWith("**") ? <strong key={i}>{part.slice(2, -2)}</strong> : part
  );
}
function Formatted({ text }) {
  const blocks = [];
  let list = null;
  text.split("\n").forEach((raw, i) => {
    const line = raw.trim();
    const bullet = line.match(/^[-*•]\s+(.*)/);
    const numbered = line.match(/^\d+[.)]\s+(.*)/);
    if (bullet || numbered) {
      const kind = bullet ? "ul" : "ol";
      if (!list || list.kind !== kind) { list = { kind, items: [] }; blocks.push(list); }
      list.items.push((bullet || numbered)[1]);
    } else if (line) {
      list = null;
      blocks.push({ kind: "p", text: line.replace(/^#+\s*/, ""), key: i });
    }
  });
  return blocks.map((b, i) => {
    if (b.kind === "p") return <p key={i}>{inline(b.text)}</p>;
    const Tag = b.kind;
    return <Tag key={i}>{b.items.map((t, j) => <li key={j}>{inline(t)}</li>)}</Tag>;
  });
}

export default function SmartBot({ token, onLogout }) {
  const [open, setOpen] = useState(false);
  const [available, setAvailable] = useState(null);
  const [messages, setMessages] = useState([]);
  const [input, setInput] = useState("");
  const [busy, setBusy] = useState(false);
  const endRef = useRef(null);
  const inputRef = useRef(null);

  useEffect(() => {
    document.body.classList.add("has-bot");
    return () => document.body.classList.remove("has-bot");
  }, []);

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

  useEffect(() => { endRef.current?.scrollIntoView({ block: "end" }); }, [messages, busy, open]);
  useEffect(() => { if (open) inputRef.current?.focus(); }, [open]);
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
      {!open && (
        <button type="button" className="smartbot-fab" onClick={() => setOpen(true)} aria-label="Open SmartBot chat">
          <span aria-hidden="true" className="smartbot-fab-icon">✦</span>
          <span className="smartbot-fab-label">SmartBot</span>
        </button>
      )}
      {open && (
        <section className="smartbot-panel" role="dialog" aria-label="SmartBot chat">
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
                <p className="smartbot-note">I can&apos;t see your account or transactions. Never share your password, PIN or OTP with anyone, including me.</p>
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
        </section>
      )}
    </>
  );
}
