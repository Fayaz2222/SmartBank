import { useState } from "react";
import { getConsent, setConsent } from "../lib/analytics";
import "../styles/legal.css";

export default function CookieBanner({ onNavigate, signedIn = false }) {
  const [visible, setVisible] = useState(() => getConsent() === null);
  if (!visible) return null;

  const choose = (value) => { setConsent(value); setVisible(false); };
  const go = (event, to) => { event.preventDefault(); onNavigate(to); };

  return (
    <div className={`cookie-banner${signedIn ? " with-tabbar" : ""}`} role="dialog" aria-live="polite" aria-label="Cookie consent">
      <p>
        SmartBank uses essential browser storage to keep you signed in and remember your theme.
        With your permission we also use analytics to improve the service. Read our{" "}
        <a href="/privacy" onClick={(e) => go(e, "/privacy")}>Privacy Policy</a>.
      </p>
      <div className="cookie-actions">
        <button type="button" className="cookie-btn secondary" onClick={() => choose("declined")}>Essential only</button>
        <button type="button" className="cookie-btn primary" onClick={() => choose("accepted")}>Accept all</button>
      </div>
    </div>
  );
}
