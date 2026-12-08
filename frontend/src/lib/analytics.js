// Consent-gated analytics (Google Analytics 4). Inactive unless VITE_GA_MEASUREMENT_ID is set
// at build time AND the visitor accepted analytics in the cookie banner.
const GA_ID = import.meta.env.VITE_GA_MEASUREMENT_ID;
export const CONSENT_KEY = "smartbank_cookie_consent";

export function getConsent() {
  try { return localStorage.getItem(CONSENT_KEY); } catch { return null; }
}

export function setConsent(value) {
  try { localStorage.setItem(CONSENT_KEY, value); } catch { /* storage unavailable */ }
  if (value === "accepted") loadAnalytics();
}

let loaded = false;
export function loadAnalytics() {
  if (loaded || !GA_ID || getConsent() !== "accepted") return;
  loaded = true;
  const s = document.createElement("script");
  s.async = true;
  s.src = `https://www.googletagmanager.com/gtag/js?id=${encodeURIComponent(GA_ID)}`;
  document.head.appendChild(s);
  window.dataLayer = window.dataLayer || [];
  window.gtag = function () { window.dataLayer.push(arguments); };
  window.gtag("js", new Date());
  window.gtag("config", GA_ID, { anonymize_ip: true });
}
