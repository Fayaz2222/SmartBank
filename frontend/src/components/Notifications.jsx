import { useState, useEffect } from "react";
const API = import.meta.env.VITE_API_URL || "http://localhost:8081";
export default function Notifications({ token }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const res = await fetch(API + "/api/notifications", {headers: {Authorization: "Bearer " + token}});
        if (!res.ok) throw Error("Unable to load notifications");
        const data = await res.json();
        if (active) {setItems(data); setError("");}
      } catch (e) { if (active) setError(e.message); }
    };
    load();
    const timer = setInterval(load, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [token]);
  const markRead = async id => {
    try {
      const res = await fetch(API + "/api/notifications/" + id + "/read", {method: "POST", headers: {Authorization: "Bearer " + token}});
      if (!res.ok) throw Error("Unable to mark read");
      setItems(old => old.map(n => n.id === id ? {...n, readAt: new Date().toISOString()} : n));
    } catch (e) {setError(e.message);}
  };
  const unread = items.filter(n => !n.readAt).length;
  return <div style={{position:"relative"}}>
    <button type="button" className="notification-button" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(v => !v)}>🔔{unread > 0 && <span/>}</button>
    {open && <section className="information-card notifications-panel" aria-label="Notifications">
      <div style={{display:"flex",justifyContent:"space-between",gap:12}}><strong>Notifications ({unread} unread)</strong><button type="button" onClick={() => setOpen(false)}>Close</button></div>
      {error && <p role="alert">{error}</p>}
      {!items.length && !error && <p>No notifications yet.</p>}
      {items.map(n => <article key={n.id} style={{padding:"12px 0",borderBottom:"1px solid #8885"}}>
        <strong>{n.title}{!n.readAt && " • New"}</strong><p>{n.message}</p><small>{n.createdAt?.replace("T"," ")}</small>
        {!n.readAt && <button type="button" className="back-dashboard-button" onClick={() => markRead(n.id)}>Mark read</button>}
      </article>)}
    </section>}
  </div>;
}
