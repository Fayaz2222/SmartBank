import { useEffect, useState } from "react";
import "../styles/login.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Login({ onLogin }) {
  const [mode, setMode] = useState("login");
  const [username, setUsername] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");
  const [resetToken, setResetToken] = useState("");
  const [verificationOtp, setVerificationOtp] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [message, setMessage] = useState("");

  const resetMessages = () => { setError(""); setMessage(""); };

  useEffect(() => {
    const token = new URLSearchParams(window.location.search).get("resetToken");
    if (token) {
      setResetToken(token);
      setMode("reset");
      setMessage("A secure password reset link was opened. Choose a new password.");
      window.history.replaceState({}, document.title, window.location.pathname);
    }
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
    if (!password || password.length < 6) return setError("New password must contain at least 6 characters.");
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
    if (mode === "forgot") return requestReset();
    if (mode === "verify") return verifyRegistration();
    if (mode === "reset") return resetPassword();

    const cleanUsername = username.trim();
    const cleanEmail = email.trim().toLowerCase();
    if (!cleanUsername) return setError("Please enter your username.");
    if (mode === "register" && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(cleanEmail)) return setError("Please enter a valid email address.");
    if (!password || password.length < 6) return setError("Password must contain at least 6 characters.");
    if (mode === "register" && password !== confirmPassword) return setError("Passwords do not match.");

    try {
      setLoading(true);
      const response = await fetch(`${API_URL}/api/auth/${mode === "login" ? "login" : "register"}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(mode === "login" ? { username: cleanUsername, password } : { username: cleanUsername, email: cleanEmail, password }),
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
        </div>
        <div className="login-form-panel">
          <div className="login-heading">
            <span className="mobile-brand">SmartBank</span>
            <h2>{heading}</h2>
            <p>{subheading}</p>
          </div>
          <form onSubmit={handleSubmit}>
            {(mode === "login" || mode === "register" || mode === "forgot") && (
              <div className="form-group">
                <label htmlFor="username">{mode === "forgot" ? "Username or Email" : "Username"}</label>
                <div className="input-wrapper"><span className="input-icon">◉</span><input id="username" value={username} onChange={e => { setUsername(e.target.value); resetMessages(); }} placeholder={mode === "forgot" ? "Enter username or email" : "Enter your username"} autoComplete="username" disabled={loading} /></div>
              </div>
            )}
            {mode === "register" && <div className="form-group"><label htmlFor="email">Email</label><div className="input-wrapper"><span className="input-icon">@</span><input id="email" type="email" value={email} onChange={e => { setEmail(e.target.value); resetMessages(); }} placeholder="Enter your email" autoComplete="email" disabled={loading} /></div></div>}
            {mode === "verify" && <div className="form-group"><label htmlFor="verificationOtp">Email Verification Code</label><div className="input-wrapper"><span className="input-icon">#</span><input id="verificationOtp" inputMode="numeric" maxLength={6} value={verificationOtp} onChange={e => { setVerificationOtp(e.target.value.replace(/\D/g, "")); resetMessages(); }} placeholder="Enter 6-digit code" autoComplete="one-time-code" disabled={loading} /></div></div>}
            {mode === "reset" && <div className="form-group"><label htmlFor="resetToken">Reset Token</label><div className="input-wrapper"><span className="input-icon">#</span><input id="resetToken" value={resetToken} onChange={e => setResetToken(e.target.value)} placeholder="Secure token from your email link" disabled={loading} readOnly={Boolean(new URLSearchParams(window.location.search).get("resetToken"))} /></div></div>}
            {(mode === "login" || mode === "register" || mode === "reset") && <div className="form-group"><label htmlFor="password">{mode === "reset" ? "New Password" : "Password"}</label><div className="input-wrapper"><span className="input-icon">●</span><input id="password" type={showPassword ? "text" : "password"} value={password} onChange={e => { setPassword(e.target.value); resetMessages(); }} placeholder={mode === "reset" ? "Enter new password" : "Enter your password"} autoComplete={mode === "login" ? "current-password" : "new-password"} disabled={loading} /><button type="button" className="password-toggle" onClick={() => setShowPassword(v => !v)} disabled={loading}>{showPassword ? "Hide" : "Show"}</button></div></div>}
            {(mode === "register" || mode === "reset") && <div className="form-group"><label htmlFor="confirmPassword">Confirm Password</label><div className="input-wrapper"><span className="input-icon">●</span><input id="confirmPassword" type={showPassword ? "text" : "password"} value={confirmPassword} onChange={e => { setConfirmPassword(e.target.value); resetMessages(); }} placeholder="Confirm password" autoComplete="new-password" disabled={loading} /></div></div>}
            {message && <div className="login-success">✓ {message}</div>}
            {error && <div className="login-error"><span>!</span>{error}</div>}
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

          {mode === "login" && <button type="button" onClick={() => { setMode("forgot"); resetMessages(); }} disabled={loading} style={{ marginTop: 12, width: "100%", border: 0, background: "transparent", cursor: "pointer", fontWeight: 600, color: "#0f766e" }}>Forgot your password?</button>}
          {mode === "login" || mode === "register" ? (
            <button type="button" onClick={switchMode} disabled={loading} style={{ marginTop: 8, width: "100%", border: 0, background: "transparent", cursor: "pointer", fontWeight: 600, color: "#0f766e" }}>
              {mode === "login" ? "New to SmartBank? Create an account" : "Already have an account? Sign in"}
            </button>
          ) : (
            <button type="button" onClick={() => { setMode("login"); resetMessages(); }} disabled={loading} style={{ marginTop: 12, width: "100%", border: 0, background: "transparent", cursor: "pointer", fontWeight: 600, color: "#0f766e" }}>
              Back to sign in
            </button>
          )}
          <div className="login-footer"><span>🔒</span>Your connection is protected by secure authentication.</div>
        </div>
      </section>
    </main>
  );
}
export default Login;
