import { useState } from "react";
import { confirmTransfer, requestTransferOtp } from "../services/transferService";

export default function HeldTransfer({ reference, status, releaseAfter, token, onComplete, onLogout }) {
  const [otp, setOtp] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const blocked = status === "BLOCKED";
  // The backend is authoritative about the cooling deadline.
  const act = async (confirm) => {
    setBusy(true); setError(""); setMessage("");
    try {
      if (confirm) {
        const result = await confirmTransfer(reference, otp, token);
        setOtp("");
        onComplete(result);
      } else {
        await requestTransferOtp(reference, token);
        setMessage("Code sent to your registered email. Valid for 5 minutes.");
      }
    } catch (e) {
      if (e.message === "SESSION_EXPIRED") onLogout();
      else setError(e.message);
    } finally { setBusy(false); }
  };
  return <div className="held-transfer" style={{ marginTop: 12, display: "grid", gap: 8 }}>
    {blocked ? <strong>Officer review required. Customers cannot release a high-risk block.</strong> :
      <>
        {releaseAfter && <p>Cooling-off ends at {releaseAfter.replace("T", " ")} (server time). No funds move until it ends.</p>}
        <p>Verify using the code sent to your registered email. Never share this code.</p>
        <button type="button" className="back-dashboard-button" disabled={busy} onClick={() => act(false)}>Send / resend email OTP</button>
        <label>Verification code
          <input aria-label="Six-digit verification code" value={otp} onChange={e => setOtp(e.target.value.replace(/\D/g, "").slice(0,6))}
            inputMode="numeric" autoComplete="one-time-code" maxLength={6} disabled={busy}/>
        </label>
        <button type="button" className="back-dashboard-button" disabled={busy || otp.length !== 6} onClick={() => act(true)}>Verify &amp; complete</button>
      </>}
    {message && <p role="status">{message}</p>}
    {error && <p role="alert" className="dashboard-error">{error}</p>}
    <button type="button" className="back-dashboard-button" onClick={() => window.dispatchEvent(new CustomEvent("smartbot:held", {detail: reference}))}>Ask SmartBot why it was held</button>
  </div>;
}
