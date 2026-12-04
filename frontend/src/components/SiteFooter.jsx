import "../styles/legal.css";

export default function SiteFooter({ onNavigate }) {
  const go = (event, to) => { event.preventDefault(); onNavigate(to); };
  return (
    <footer className="site-footer">
      <span>© {new Date().getFullYear()} SmartBank</span>
      <a href="/privacy" onClick={(e) => go(e, "/privacy")}>Privacy Policy</a>
      <a href="/terms" onClick={(e) => go(e, "/terms")}>Terms &amp; Conditions</a>
      <a href="mailto:smartbank.supportverify@gmail.com">Contact</a>
    </footer>
  );
}
