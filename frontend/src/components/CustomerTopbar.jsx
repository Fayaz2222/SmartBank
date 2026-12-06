import Notifications from "./Notifications";
export default function CustomerTopbar({token,onLogout,name}) {
  return <header className="topbar"><div className="mobile-brand"><div className="sidebar-logo">₹</div><strong>SmartBank</strong></div>
    <div className="topbar-actions"><button type="button" className="topbar-signout" onClick={onLogout} aria-label="Sign out"><span aria-hidden="true">↪</span> Sign out</button>
      <Notifications token={token}/><div className="topbar-divider"/><div className="user-profile"><div className="avatar">{(name||"Customer").charAt(0).toUpperCase()}</div><div className="user-info"><strong>{name}</strong><span>Customer</span></div></div>
    </div></header>;
}
