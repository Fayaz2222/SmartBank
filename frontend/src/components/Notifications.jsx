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
    <button type="button" className="notification-button" aria-label={`Notifications, ${unread} unread`} aria-expanded={open} onClick={() => setOpen(v => !v)}>
      <BankIcon name="bell"/>{unread > 0 && <span className="count-badge">{unread}</span>}
    </button>
    {open && <ResponsiveDialog className="notifications-dialog" label="Notifications" onClose={() => setOpen(false)}>
      <div className="dialog-heading">
        <div><h2>Notifications</h2><p>{unread ? `${unread} unread` : "You are all caught up"}</p></div>
        <button type="button" className="back-dashboard-button" onClick={() => setOpen(false)}>Close</button>
      </div>
      {error && <p className="form-alert error" role="alert">{error}</p>}
      <div className="notification-list">
        {!items.length && !error && <div className="visual-note"><BankArt kind="empty" className="compact-art"/><p className="notification-empty">No notifications yet.</p></div>}
        {items.map(n => <article key={n.id} className={"notification-item" + (n.readAt ? "" : " unread")}>
          <div className="notification-top"><strong>{n.title}</strong>{!n.readAt && <span className="status-pill">New</span>}</div>
          <p>{n.message}</p>
          <div className="notification-foot"><small>{n.createdAt?.replace("T", " ")}</small>
            {!n.readAt && <button type="button" className="back-dashboard-button" onClick={() => markRead(n.id)}>Mark read</button>}</div>
        </article>)}
      </div>
    </ResponsiveDialog>}
  </div>;
}
