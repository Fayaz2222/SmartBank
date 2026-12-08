import BankIcon from "./BankIcon";
import { useEffect, useContext, useRef } from "react";
import { NavigationContext } from "../lib/navigation";

const ITEMS = [
  ["dashboard", "home", "Home"],
  ["transfer", "transfer", "Transfer"],
  ["beneficiaries", "users", "Payees"],
  ["transactions", "activity", "Activity"],
];

// Phone/tablet navigation: a menu button that opens the sidebar as a drawer,
// plus a bottom tab bar for the main customer pages.
export default function MobileChrome({ role, activePage, onNavigate }) {
  const { open, setOpen } = useContext(NavigationContext);
  const isOfficer = role === "BANK_OFFICER";
  const triggerRef = useRef(null);

  useEffect(() => {
    document.body.classList.toggle("nav-open", open);
    if (!open) return;
    triggerRef.current = document.activeElement;
    const drawer = document.getElementById("banking-navigation");
    drawer?.querySelector(".drawer-close")?.focus();
    const trapFocus = (event) => {
      if (event.key !== "Tab" || !drawer) return;
      const controls = [...drawer.querySelectorAll("button:not([disabled]), a[href]")].filter(el => el.getClientRects().length && getComputedStyle(el).visibility !== "hidden");
      const first = controls[0], last = controls[controls.length - 1];
      if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
      else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
    };
    document.addEventListener("keydown", trapFocus);
    return () => {
      document.body.classList.remove("nav-open");
      document.removeEventListener("keydown", trapFocus);
      if (drawer?.contains(document.activeElement) && triggerRef.current?.isConnected) triggerRef.current.focus();
    };
  }, [open]);

  useEffect(() => {
    const onClick = (e) => {
      if (e.target.closest && e.target.closest(".sidebar .nav-link, .sidebar .logout-button")) {
        setOpen(false);
      }
    };
    const onKey = (e) => { if (e.key === "Escape") setOpen(false); };
    const desktop = window.matchMedia("(min-width: 1001px)");
    const onResize = () => { if (desktop.matches) setOpen(false); };
    desktop.addEventListener("change", onResize);
    document.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    return () => {
      desktop.removeEventListener("change", onResize);
      document.removeEventListener("click", onClick);
      document.removeEventListener("keydown", onKey);
    };
  }, [setOpen]);

  return (
    <>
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
              <span className="ico" aria-hidden="true"><BankIcon name={icon}/></span>
              {label}
            </button>
          ))}
          <button type="button" aria-expanded={open} onClick={() => setOpen(v => !v)}>
            <span className="ico" aria-hidden="true"><BankIcon name="menu"/></span>
            More
          </button>
        </nav>
      )}
    </>
  );
}
