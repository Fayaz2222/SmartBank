import BankArt from "../components/BankArt";
import { useDocumentMeta } from "../lib/seo";
import "../styles/legal.css";

export default function NotFound({ onNavigate }) {
  useDocumentMeta("Page not found", "The page you are looking for does not exist.");
  const home = (e) => { e.preventDefault(); onNavigate("/"); };
  return (
    <main className="notfound-page" id="main">
      <div className="notfound-card">
        <BankArt kind="banking" className="public-card-art"/><span className="notfound-code" aria-hidden="true">404</span>
        <h1>Page not found</h1>
        <p>The page you are looking for doesn't exist or has moved.</p>
        <a href="/" className="notfound-cta" onClick={home}>Go to SmartBank</a>
      </div>
    </main>
  );
}
