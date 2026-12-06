import BankArt from "./BankArt";
import BankIcon from "./BankIcon";
import ResponsiveDialog from "./ResponsiveDialog";
import { useState, useEffect } from "react";
import {listNotifications,markNotification} from "../services/holdService";
export default function Notifications({ token }) {
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState([]);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true;
    const load = async () => {
      try {
        const data = await listNotifications(token);
        if (active) {setItems(data); setError("");}
      } catch (e) { if (active) setError(e.message); }
    };
    load();
    const timer = setInterval(load, 30000);
    return () => { active = false; clearInterval(timer); };
  }, [token]);
  const markRead = async id => {
    try {
      await markNotification(id,token);
      setItems(old => old.map(n => n.id === id ? {...n, readAt: new Date().toISOString()} : n));
    } catch (e) {setError(e.message);}
  };
  const unread = items.filter(n => !n.readAt).length;
  return <div className="notification-control">
    <button type="button" className="notification-button" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(v => !v)}><BankIcon name="bell"/>{unread > 0 && <sup style={{fontSize:10,color:"inherit"}}>{unread}</sup>}</button>
    {open && <ResponsiveDialog className="notifications-dialog" label="Notifications" onClose={() => setOpen(false)}>
      <div className="dialog-heading"><strong>Notifications ({unread} unread)</strong><button type="button" className="back-dashboard-button" onClick={() => setOpen(false)}>Close</button></div>
      {error && <p role="alert">{error}</p>}
      {!items.length && !error && <div className="visual-note"><BankArt kind="empty" className="compact-art"/><p>No notifications yet.</p></div>}
      {items.map(n => <article key={n.id} style={{padding:"12px 0",borderBottom:"1px solid #8885"}}>
        <strong>{n.title}{!n.readAt && " • New"}</strong><p>{n.message}</p><small>{n.createdAt?.replace("T"," ")}</small>
        {!n.readAt && <button type="button" className="back-dashboard-button" onClick={() => markRead(n.id)}>Mark read</button>}
      </article>)}
    </ResponsiveDialog>}
  </div>;
}
