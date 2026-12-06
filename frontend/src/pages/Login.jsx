import { useEffect, useRef, useState } from "react";
import SiteFooter from "../components/SiteFooter";
import "../styles/login.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Login({ onLogin, onNavigate = () => {} }) {
  const initialResetToken = new URLSearchParams(window.location.search).get("resetToken") || "";
  const [mode, setMode] = useState(initialResetToken ? "reset" : "login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [fullName, setFullName] = useState("");
  const [phone, setPhone] = useState("");
  const [dob, setDob] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToken, setResetToken] = useState(initialResetToken);
  const [verificationOtp, setVerificationOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState(initialResetToken ? "A secure password reset link was opened. Choose a new password." : "");
  // Bot protection: hidden honeypot field + minimum time on page before a form can be submitted.
  const [website, setWebsite] = useState("");
  const openedAt = useRef(0);
  useEffect(() => { openedAt.current = Date.now(); }, []);
  const looksLikeBot = () => website !== "" || Date.now() - openedAt.current < 1200;

  const resetMessages = () => { setError(""); setMessage(""); };

  useEffect(() => {
    if (initialResetToken) window.history.replaceState({}, document.title, window.location.pathname);
     
  }, []);

  const requestReset = async () => {
    if (!username.trim()) return setError("Enter your username or email address.");
    try {
      setLoading(true); resetMessages();
      const response = await fetch(`${API_URL}/api/auth/forgot-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ usernameOrEmail: username.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || "Unable to create a password reset request.");
      setResetToken("");
      setMessage("If the account exists, a password reset link has been sent to the registered email address. Check your email and open the link to continue.");
      setMode("reset");
    } catch (err) {
      setError(err.message || "Unable to reset password.");
    } finally { setLoading(false); }
  };

  const verifyRegistration = async () => {
    if (!verificationOtp.trim() || !/^\d{6}$/.test(verificationOtp.trim())) return setError("Enter the 6-digit verification code sent to your Gmail.");
    try {
      setLoading(true); resetMessages();
      const response = await fetch(`${API_URL}/api/auth/verify-registration`, {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email: email.trim().toLowerCase(), otp: verificationOtp.trim() }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || "Unable to verify your email.");
      if (!data.token) throw new Error("Authentication token was not returned.");
      onLogin(data.token, data.role);
    } catch (err) { setError(err.message || "Unable to verify your email."); }
    finally { setLoading(false); }
  };

  const resetPassword = async () => {
    if (!resetToken.trim()) return setError("Enter the reset token.");
    if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return setError("New password must be at least 8 characters and include a letter and a number.");
    if (password !== confirmPassword) return setError("Passwords do not match.");
    try {
      setLoading(true); resetMessages();
      const response = await fetch(`${API_URL}/api/auth/reset-password`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token: resetToken.trim(), newPassword: password }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || "Unable to reset password.");
      setMessage("Password reset successfully. You can now sign in with your new password.");
      setPassword(""); setConfirmPassword(""); setResetToken(""); setMode("login");
    } catch (err) {
      setError(err.message || "Unable to reset password.");
    } finally { setLoading(false); }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    resetMessages();
    if (looksLikeBot()) return setError("Please wait a moment and try again.");
    if (mode === "forgot") return requestReset();
    if (mode === "verify") return verifyRegistration();
    if (mode === "reset") return resetPassword();

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanUsername) return setError("Please enter your username.");
    if (mode === "register") {
      if (!/^[A-Za-z0-9._-]{3,30}$/.test(cleanUsername)) return setError("Username must be 3-30 characters: letters, numbers, dot, dash or underscore.");
      if (!/^[a-zA-Z0-9._%+-]+@gmail\.com$/.test(cleanEmail)) return setError("Please enter a valid Gmail address (name@gmail.com).");
      if (!/^\p{L}[\p{L} .'-]{1,99}$/u.test(fullName.trim())) return setError("Enter your full name (letters only).");
      if (!/^[6-9]\d{9}$/.test(phone.replace(/[\s-]/g, "").replace(/^\+91/, ""))) return setError("Enter a valid 10-digit mobile number.");
      if (!dob) return setError("Enter your date of birth.");
      const adultCutoff = new Date(); adultCutoff.setFullYear(adultCutoff.getFullYear() - 18);
      if (new Date(dob) > adultCutoff) return setError("You must be at least 18 years old to open an account.");
      if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password)) return setError("Password must be at least 8 characters and include a letter and a number.");
    }
    if (!password) return setError("Please enter your password.");
    if (mode === "register" && password !== confirmPassword) return setError("Passwords do not match.");

    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/api/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "login" ? { username: cleanUsername, password } : { username: cleanUsername, email: cleanEmail, password, fullName: fullName.trim(), phone: phone.replace(/[\s-]/g, "").replace(/^\+91/, ""), dateOfBirth: dob }),
      });
      const data = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(data.message || data.error || "Unable to complete the request.");
      if (mode === "register") {
        setMessage(data.message || "Verification code sent to your Gmail address.");
        setVerificationOtp("");
        setMode("verify");
        return;
      }
      if (!data.token) throw new Error("Authentication token was not returned.");
      onLogin(data.token, data.role);
    } catch (err) {
      setError(err.message || "Unable to connect to SmartBank.");
    } finally { setLoading(false); }
  };

  const switchMode = () => {
    setMode(mode === "login" ? "register" : "login");
    setUsername(""); setEmail(""); setPassword(""); setConfirmPassword(""); setResetToken(""); setVerificationOtp(""); resetMessages();
  };

  const heading = mode === "login" ? "Welcome back" : mode === "register" ? "Open your account" : mode === "verify" ? "Verify your email" : mode === "forgot" ? "Forgot password" : "Reset your password";
  const subheading = mode === "login" ? "Sign in to access your banking dashboard." : mode === "register" ? "Register as a SmartBank customer in a few steps." : mode === "verify" ? `Enter the 6-digit code sent to ${email}.` : mode === "forgot" ? "Enter your username or email to receive a secure password reset link." : "Open the secure reset link from your email and choose a new password.";
  const submitLabel = mode === "login" ? "Sign in" : mode === "register" ? "Create account" : mode === "verify" ? "Verify email" : mode === "forgot" ? "Send reset request" : "Reset password";

  return (
    <main className="login-page">
      <div className="login-background-shape shape-one" />
      <div className="login-background-shape shape-two" />
      <section className="login-container">
        <div className="login-brand-panel">
          <div className="brand-mark">₹</div>
          <h1>SmartBank</h1>
          <p className="brand-tagline">Banking made simple, secure and smarter.</p>
          <div className="login-features">
            <div><span>✓</span> Secure digital banking</div>
            <div><span>✓</span> Real-time account monitoring</div>
            <div><span>✓</span> Fast and secure transfers</div>
          </div>
          {mode === "login" && (
            <button type="button" className="brand-cta" onClick={switchMode}>Open your free account <span aria-hidden="true">→</span></button>
          )}
        </div>
        <div className="login-form-panel">
          <div className="login-heading">
            <span className="mobile-brand">SmartBank</span>
            <h2>{heading}</h2>
            <p>{subheading}</p>
          </div>
          <form onSubmit={handleSubmit} noValidate>
            <div className="hp-field" aria-hidden="true"><label>Leave this field empty<input type="text" tabIndex={-1} autoComplete="off" value={website} onChange={e => setWebsite(e.target.value)} /></label></div>
            {(mode === "login" || mode === "register" || mode === "forgot") && (
              <div className="form-group">
                <label htmlFor="username">{mode === "forgot" ? "Username or Email" : "Username"}</label>
                <div className="input-wrapper"><span className="input-icon">◉</span><input id="username" value={username} onChange={e => { setUsername(e.target.value); resetMessages(); }} placeholder={mode === "forgot" ? "Enter username or email" : "Enter your username"} autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={60} disabled={loading} /></div>
              </div>
            )}
            {mode === "register" && <div className="form-group"><label htmlFor="fullName">Full name</label><div className="input-wrapper"><span className="input-icon">◉</span><input id="fullName" value={fullName} onChange={e => { setFullName(e.target.value); resetMessages(); }} placeholder="As on your ID" autoComplete="name" maxLength={100} disabled={loading} /></div></div>}
            {mode === "register" && <div className="form-group"><label htmlFor="phone">Mobile number</label><div className="input-wrapper"><span className="input-icon">☎</span><input id="phone" type="tel" value={phone} onChange={e => { setPhone(e.target.value); resetMessages(); }} placeholder="10-digit mobile number" autoComplete="tel-national" inputMode="numeric" maxLength={20} disabled={loading} /></div></div>}
            {mode === "register" && <div className="form-group"><label htmlFor="dob">Date of birth</label><div className="input-wrapper"><span className="input-icon">▦</span><input id="dob" type="date" value={dob} onChange={e => { setDob(e.target.value); resetMessages(); }} autoComplete="bday" max={new Date().toISOString().slice(0, 10)} disabled={loading} /></div></div>}
            {mode === "register" && <div className="form-group"><label htmlFor="email">Email</label><div className="input-wrapper"><span className="input-icon">@</span><input id="email" type="email" value={email} onChange={e => { setEmail(e.target.value); resetMessages(); }} placeholder="name@gmail.com" autoComplete="email" inputMode="email" autoCapitalize="none" spellCheck={false} maxLength={120} disabled={loading} /></div></div>}
            {mode === "verify" && <div className="form-group"><label htmlFor="verificationOtp">Email Verification Code</label><div className="input-wrapper"><span className="input-icon">#</span><input id="verificationOtp" inputMode="numeric" maxLength={6} value={verificationOtp} onChange={e => { setVerificationOtp(e.target.value.replace(/\D/g, "")); resetMessages(); }} placeholder="Enter 6-digit code" autoComplete="one-time-code" disabled={loading} /></div></div>}
            {mode === "reset" && <div className="form-group"><label htmlFor="resetToken">Reset Token</label><div className="input-wrapper"><span className="input-icon">#</span><input id="resetToken" value={resetToken} onChange={e => setResetToken(e.target.value)} placeholder="Secure token from your email link" disabled={loading} readOnly={Boolean(new URLSearchParams(window.location.search).get("resetToken"))} /></div></div>}
            {(mode === "login" || mode === "register" || mode === "reset") && <div className="form-group"><label htmlFor="password">{mode === "reset" ? "New Password" : "Password"}</label><div className="input-wrapper"><span className="input-icon">●</span><input id="password" type={showPassword ? "text" : "password"} value={password} onChange={e => { setPassword(e.target.value); resetMessages(); }} placeholder={mode === "reset" ? "Enter new password" : "Enter your password"} autoComplete={mode === "login" ? "current-password" : "new-password"} disabled={loading} /><button type="button" className="password-toggle" aria-pressed={showPassword} aria-label={showPassword ? "Hide password" : "Show password"} onClick={() => setShowPassword(v => !v)} disabled={loading}>{showPassword ? "Hide" : "Show"}</button></div></div>}
            {(mode === "register" || mode === "reset") && <div className="form-group"><label htmlFor="confirmPassword">Confirm Password</label><div className="input-wrapper"><span className="input-icon">●</span><input id="confirmPassword" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={e => { setConfirmPassword(e.target.value); resetMessages(); }} placeholder="Confirm password" autoComplete="new-password" disabled={loading} /></div></div>}
            {message && <div className="login-success" role="status">✓ {message}</div>}
            {error && <div className="login-error" role="alert"><span>!</span>{error}</div>}
            <button type="submit" className="login-button" disabled={loading}>
              {loading ? (
                <>
                  <span className="spinner" /> Processing...
                </>
              ) : (
                <>
                  {submitLabel}<span>→</span>
                </>
              )}
            </button>
          </form>

          {mode === "login" && <button type="button" onClick={() => { setMode("forgot"); resetMessages(); }} disabled={loading} style={{ marginTop: 12, width: "100%", border: 0, background: "transparent", cursor: "pointer", fontWeight: 600, color: "#0b5f58" }}>Forgot your password?</button>}
          {mode === "login" || mode === "register" ? (
            <button type="button" className="switch-mode" onClick={switchMode} disabled={loading} style={{ marginTop: 8, width: "100%", border: 0, background: "transparent", cursor: "pointer", fontWeight: 600, color: "#0b5f58" }}>
              {mode === "login" ? "New to SmartBank? Create an account" : "Already have an account? Sign in"}
            </button>
          ) : (
            <button type="button" onClick={() => { setMode("login"); resetMessages(); }} disabled={loading} style={{ marginTop: 12, width: "100%", border: 0, background: "transparent", cursor: "pointer", fontWeight: 600, color: "#0b5f58" }}>
              Back to sign in
            </button>
          )}
          <div className="login-footer"><span aria-hidden="true">🔒</span>Your connection is protected by secure authentication.</div>
          <SiteFooter onNavigate={onNavigate} />
        </div>
      </section>
    </main>
  );
}
export default Login;
