import { useContext } from "react";
import { NavigationContext } from "../lib/navigation";
import Notifications from "./Notifications";
import ThemeToggle from "./ThemeToggle";

export default function CustomerTopbar({ token, onLogout, name = "Customer", officer = false }) {
  const { open, setOpen } = useContext(NavigationContext);
  return (
    <header className="topbar shared-topbar">
      <div className="topbar-brand">
        <button type="button" className="mobile-menu-btn" aria-label={open ? "Close menu" : "Open menu"}
          aria-expanded={open} aria-controls="banking-navigation" onClick={() => setOpen(!open)}>
          <span aria-hidden="true">☰</span>
        </button>
        <div className="mobile-brand"><div className="sidebar-logo" aria-hidden="true">₹</div><strong>SmartBank</strong></div>
      </div>
      <div className="topbar-actions">
        <div className="user-profile"><div className="avatar" aria-hidden="true">{name.charAt(0).toUpperCase()}</div>
          <div className="user-info"><strong title={name}>{name}</strong><span>{officer ? "Bank officer" : "Customer"}</span></div>
        </div>
        {!officer && <Notifications token={token}/>}
        {!officer && <button type="button" className="topbar-tool" aria-label="Open SmartBot chat" onClick={() => window.dispatchEvent(new Event("smartbot:open"))}><span aria-hidden="true">✦</span><span className="tool-label">SmartBot</span></button>}
        <ThemeToggle/>
        <button type="button" className="topbar-signout" onClick={onLogout} aria-label="Sign out"><span aria-hidden="true">↪</span><span className="signout-label">Sign out</span></button>
      </div>
    </header>
  );
}
