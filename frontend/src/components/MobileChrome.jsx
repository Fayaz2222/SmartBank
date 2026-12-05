import { useEffect, useState } from "react";

const ITEMS = [
  ["dashboard", "⌂", "Home"],
  ["transfer", "↗", "Transfer"],
  ["beneficiaries", "♙", "Payees"],
  ["transactions", "▤", "Activity"],
];

// Phone/tablet navigation: a menu button that opens the sidebar as a drawer,
// plus a bottom tab bar for the main customer pages.
export default function MobileChrome({ role, activePage, onNavigate }) {
  const [open, setOpen] = useState(false);
  const isOfficer = role === "BANK_OFFICER";

  useEffect(() => {
    document.body.classList.toggle("nav-open", open);
    return () => document.body.classList.remove("nav-open");
  }, [open]);

  useEffect(() => {
    const onClick = (e) => {
      if (e.target.closest && e.target.closest(".sidebar .nav-link, .sidebar .logout-button")) {
        setOpen(false);
      }
    };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, []);

  return (
    <>
      <button
        type="button"
        className="mobile-menu-btn"
        aria-label={open ? "Close menu" : "Open menu"}
        aria-expanded={open}
        onClick={() => setOpen((v) => !v)}
      >
        <span aria-hidden="true">{open ? "✕" : "☰"}</span>
      </button>
      <div className="drawer-overlay" onClick={() => setOpen(false)} aria-hidden="true" />
      {!isOfficer && (
        <nav className="bottom-nav" aria-label="Main navigation">
          {ITEMS.map(([page, icon, label]) => (
            <button
              key={page}
              type="button"
              aria-current={activePage === page ? "page" : undefined}
              onClick={() => onNavigate(page)}
            >
              <span className="ico" aria-hidden="true">{icon}</span>
              {label}
            </button>
          ))}
          <button type="button" aria-expanded={open} onClick={() => setOpen(true)}>
            <span className="ico" aria-hidden="true">☰</span>
            More
          </button>
        </nav>
      )}
    </>
  );
}
