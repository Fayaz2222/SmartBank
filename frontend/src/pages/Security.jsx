import { useEffect, useState } from "react";
import "../styles/dashboard.css";
import { apiFetch, displayName, displayInitial } from "../lib/api";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Security({ token, onLogout, onNavigate }) {

  const [devices, setDevices] = useState([]);

  const [loadingDevices, setLoadingDevices] = useState(true);
  const [actionId, setActionId] = useState(null);

  const [currentPassword, setCurrentPassword] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const [changingPassword, setChangingPassword] =
    useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  // =========================================================
  // AUTH HEADERS
  // =========================================================

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  // =========================================================
  // LOAD DEVICES
  // =========================================================

  useEffect(() => {
    loadDevices();
  }, []);

  const loadDevices = async () => {

    try {

      setLoadingDevices(true);
      setError("");

      const meResponse = await apiFetch(
        `${API_URL}/api/customers/me`,
        {
          method: "GET",
          headers: authHeaders,
        }
      );

      if (
        meResponse.status === 401 ||
        meResponse.status === 403
      ) {
        onLogout();
        return;
      }

      if (!meResponse.ok) {
        throw new Error(
          "Unable to load your profile."
        );
      }

      const me = await meResponse.json();

      const response = await apiFetch(
        `${API_URL}/api/devices/customer/${me.id}`,
        {
          method: "GET",
          headers: authHeaders,
        }
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        onLogout();
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to load your devices."
        );
      }

      const data = await response.json();

      setDevices(
        Array.isArray(data) ? data : []
      );

    } catch (err) {

      console.error(
        "Device loading error:",
        err
      );

      setError(
        err.message ||
        "Unable to load devices."
      );

    } finally {

      setLoadingDevices(false);
    }
  };

  // =========================================================
  // CHANGE PASSWORD
  // =========================================================

  const handleChangePassword = async (event) => {

    event.preventDefault();

    setError("");
    setSuccess("");

    // ---------------------------------------------
    // VALIDATION
    // ---------------------------------------------

    if (!currentPassword) {
      setError(
        "Please enter your current password."
      );
      return;
    }

    if (!newPassword) {
      setError(
        "Please enter a new password."
      );
      return;
    }

    if (newPassword.length < 6) {
      setError(
        "New password must be at least 6 characters."
      );
      return;
    }

    if (newPassword !== confirmPassword) {
      setError(
        "New password and confirmation password do not match."
      );
      return;
    }

    if (currentPassword === newPassword) {
      setError(
        "New password must be different from your current password."
      );
      return;
    }

    try {

      setChangingPassword(true);

      const response = await apiFetch(
        `${API_URL}/api/auth/change-password`,
        {
          method: "PUT",
          headers: authHeaders,
          body: JSON.stringify({
            currentPassword,
            newPassword,
          }),
        }
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        onLogout();
        return;
      }

      if (!response.ok) {

        const responseText =
          await response.text();

        let message =
          "Unable to change password.";

        try {

          const errorData =
            JSON.parse(responseText);

          message =
            errorData.message ||
            errorData.error ||
            message;

        } catch {

          if (responseText) {
            message = responseText;
          }
        }

        throw new Error(message);
      }

      // ---------------------------------------------
      // SUCCESS
      // ---------------------------------------------

      setCurrentPassword("");
      setNewPassword("");
      setConfirmPassword("");

      setSuccess(
        "Password changed successfully."
      );

    } catch (err) {

      console.error(
        "Change password error:",
        err
      );

      setError(
        err.message ||
        "Unable to change password."
      );

    } finally {

      setChangingPassword(false);
    }
  };

  // =========================================================
  // TRUST DEVICE
  // =========================================================

  const handleTrustDevice = async (deviceId) => {

    setError("");
    setSuccess("");
    setActionId(deviceId);

    try {

      const response = await apiFetch(
        `${API_URL}/api/devices/${deviceId}/trust`,
        {
          method: "PUT",
          headers: authHeaders,
        }
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        onLogout();
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to trust this device."
        );
      }

      const updated =
        await response.json();

      setDevices((previous) =>
        previous.map((device) =>
          device.id === deviceId
            ? updated
            : device
        )
      );

      setSuccess(
        "Device marked as trusted."
      );

    } catch (err) {

      console.error(
        "Trust device error:",
        err
      );

      setError(
        err.message ||
        "Unable to trust device."
      );

    } finally {

      setActionId(null);
    }
  };

  // =========================================================
  // UNTRUST DEVICE
  // =========================================================

  const handleUntrustDevice = async (deviceId) => {

    setError("");
    setSuccess("");
    setActionId(deviceId);

    try {

      const response = await apiFetch(
        `${API_URL}/api/devices/${deviceId}/untrust`,
        {
          method: "PUT",
          headers: authHeaders,
        }
      );

      if (
        response.status === 401 ||
        response.status === 403
      ) {
        onLogout();
        return;
      }

      if (!response.ok) {
        throw new Error(
          "Unable to untrust this device."
        );
      }

      const updated =
        await response.json();

      setDevices((previous) =>
        previous.map((device) =>
          device.id === deviceId
            ? updated
            : device
        )
      );

      setSuccess(
        "Device removed from trusted devices."
      );

    } catch (err) {

      console.error(
        "Untrust device error:",
        err
      );

      setError(
        err.message ||
        "Unable to untrust device."
      );

    } finally {

      setActionId(null);
    }
  };

  // =========================================================
  // FORMAT DATE
  // =========================================================

  const formatDate = (dateValue) => {

    if (!dateValue) {
      return "Never";
    }

    const date =
      new Date(dateValue);

    if (Number.isNaN(date.getTime())) {
      return "Unknown";
    }

    return date.toLocaleString();
  };

  // =========================================================
  // LOADING
  // =========================================================

  if (loadingDevices) {

    return (
      <main className="loading-screen">

        <div className="loading-logo">
          ₹
        </div>

        <div className="loading-spinner" />

        <h2>
          Loading SmartBank
        </h2>

        <p>
          Loading your security settings...
        </p>

      </main>
    );
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="banking-layout">

      {/* =====================================================
          SIDEBAR
      ====================================================== */}

      <aside className="sidebar">

        <div className="sidebar-brand">

          <div className="sidebar-logo">
            ₹
          </div>

          <div>

            <strong>
              SmartBank
            </strong>

            <span>
              Digital Banking
            </span>

          </div>

        </div>

        <div className="sidebar-section-title">
          MAIN MENU
        </div>

        <nav className="sidebar-nav">

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("dashboard")
            }
          >
            <span>⌂</span>
            Dashboard
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("transfer")
            }
          >
            <span>↗</span>
            Transfer Money
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("beneficiaries")
            }
          >
            <span>♙</span>
            Beneficiaries
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("transactions")
            }
          >
            <span>▤</span>
            Transactions
          </button>

        </nav>

        <div className="sidebar-section-title">
          SECURITY
        </div>

        <nav className="sidebar-nav">

          <button
            className="nav-link active"
            onClick={() =>
              onNavigate("security")
            }
          >
            <span>◇</span>
            Security
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("safety")
            }
          >
            <span>🛡</span>
            Safety Center
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("profile")
            }
          >
            <span>◯</span>
            My Profile
          </button>

        </nav>

        <div className="sidebar-bottom">

          <div className="support-card">

            <div className="support-icon">
              ?
            </div>

            <div>

              <strong>
                Need help?
              </strong>

              <span>
                Contact SmartBank support
              </span>

            </div>

          </div>

          <button
            className="logout-button"
            onClick={onLogout}
          >
            <span>↪</span>
            Logout
          </button>

        </div>

      </aside>

      {/* =====================================================
          MAIN
      ====================================================== */}

      <main className="main-area">

        {/* TOP BAR */}

        <header className="topbar">

          <div className="mobile-brand">

            <div className="sidebar-logo">
              ₹
            </div>

            <strong>
              SmartBank
            </strong>

          </div>

          <div className="topbar-actions">

            <button type="button" className="topbar-signout" onClick={onLogout} aria-label="Sign out">
              <span aria-hidden="true">↪</span> Sign out
            </button>

            <button className="notification-button">
              ♧
              <span />
            </button>

            <div className="topbar-divider" />

            <div className="user-profile">

              <div className="avatar">
                {displayInitial()}
              </div>

              <div className="user-info">

                <strong>
                  {displayName()}
                </strong>

                <span>
                  Customer
                </span>

              </div>

            </div>

          </div>

        </header>

        {/* PAGE CONTENT */}

        <div className="page-content">

          {/* PAGE HEADING */}

          <div className="page-heading">

            <div>

              <span className="eyebrow">
                SMARTBANK
              </span>

              <h1>
                Security
              </h1>

              <p>
                Manage your password and
                trusted devices securely.
              </p>

            </div>

            <button
              className="back-dashboard-button"
              onClick={() =>
                onNavigate("dashboard")
              }
            >
              ← Back to Dashboard
            </button>

          </div>

          {/* ERROR */}

          {error && (

            <div
              className="dashboard-error"
              style={{
                marginBottom: "20px",
              }}
            >

              <span>!</span>

              {error}

            </div>
          )}

          {/* SUCCESS */}

          {success && (

            <div
              style={{
                background: "#ecfdf3",
                color: "#087443",
                border: "1px solid #b7ebcd",
                padding: "14px 18px",
                borderRadius: "10px",
                marginBottom: "20px",
                fontWeight: "600",
              }}
            >
              ✓ {success}
            </div>
          )}

          {/* =================================================
              CHANGE PASSWORD
          ================================================== */}

          <section className="transactions-card">

            <div className="section-header">

              <div>

                <h2>
                  Change Password
                </h2>

                <p>
                  Update your SmartBank
                  account password.
                </p>

              </div>

              <span className="verified-badge">
                ✓ Secure
              </span>

            </div>

            <form
              onSubmit={handleChangePassword}
              style={{
                maxWidth: "700px",
                paddingTop: "10px",
              }}
            >

              {/* CURRENT PASSWORD */}

              <div
                style={{
                  marginBottom: "20px",
                }}
              >

                <label
                  style={{
                    display: "block",
                    marginBottom: "8px",
                    fontWeight: "600",
                  }}
                >
                  Current Password
                </label>

                <input
                  type="password"
                  value={currentPassword}
                  onChange={(event) =>
                    setCurrentPassword(
                      event.target.value
                    )
                  }
                  placeholder="Enter current password"
                  disabled={changingPassword}
                  style={{
                    width: "100%",
                    padding: "13px 14px",
                    border:
                      "1px solid #d8dee9",
                    borderRadius: "8px",
                    fontSize: "15px",
                    boxSizing:
                      "border-box",
                  }}
                />

              </div>

              {/* NEW PASSWORD */}

              <div
                style={{
                  marginBottom: "20px",
                }}
              >

                <label
                  style={{
                    display: "block",
                    marginBottom: "8px",
                    fontWeight: "600",
                  }}
                >
                  New Password
                </label>

                <input
                  type="password"
                  value={newPassword}
                  onChange={(event) =>
                    setNewPassword(
                      event.target.value
                    )
                  }
                  placeholder="Enter new password"
                  disabled={changingPassword}
                  style={{
                    width: "100%",
                    padding: "13px 14px",
                    border:
                      "1px solid #d8dee9",
                    borderRadius: "8px",
                    fontSize: "15px",
                    boxSizing:
                      "border-box",
                  }}
                />

                <small
                  style={{
                    display: "block",
                    marginTop: "6px",
                    color: "#5b6b73",
                  }}
                >
                  Minimum 6 characters.
                </small>

              </div>

              {/* CONFIRM PASSWORD */}

              <div
                style={{
                  marginBottom: "22px",
                }}
              >

                <label
                  style={{
                    display: "block",
                    marginBottom: "8px",
                    fontWeight: "600",
                  }}
                >
                  Confirm New Password
                </label>

                <input
                  type="password"
                  value={confirmPassword}
                  onChange={(event) =>
                    setConfirmPassword(
                      event.target.value
                    )
                  }
                  placeholder="Confirm new password"
                  disabled={changingPassword}
                  style={{
                    width: "100%",
                    padding: "13px 14px",
                    border:
                      "1px solid #d8dee9",
                    borderRadius: "8px",
                    fontSize: "15px",
                    boxSizing:
                      "border-box",
                  }}
                />

              </div>

              <button
                type="submit"
                className="back-dashboard-button"
                disabled={changingPassword}
              >
                {changingPassword
                  ? "Changing Password..."
                  : "🔐 Change Password"}
              </button>

            </form>

          </section>

          {/* =================================================
              DEVICES
          ================================================== */}

          <section
            className="transactions-card"
            style={{
              marginTop: "24px",
            }}
          >

            <div className="section-header">

              <div>

                <h2>
                  Trusted Devices
                </h2>

                <p>
                  Manage devices that can access
                  your SmartBank account.
                </p>

              </div>

              <button
                className="view-all-button"
                onClick={loadDevices}
              >
                ↻ Refresh
              </button>

            </div>

            {devices.length === 0 ? (

              <div
                className="empty-state"
                style={{
                  padding: "50px 20px",
                }}
              >

                <div>
                  📱
                </div>

                <h3>
                  No devices found
                </h3>

                <p>
                  There are currently no registered
                  devices for this customer.
                </p>

              </div>

            ) : (

              <div className="transaction-list">

                {devices.map((device) => {

                  const isProcessing =
                    actionId === device.id;

                  return (

                    <div
                      className="transaction-row"
                      key={device.id}
                      style={{
                        display: "grid",
                        gridTemplateColumns:
                          "minmax(200px, 1.4fr) minmax(160px, 1fr) minmax(120px, .8fr) auto",
                        gap: "20px",
                        alignItems: "center",
                      }}
                    >

                      {/* DEVICE */}

                      <div className="transaction-main">

                        <div
                          className="transaction-icon"
                        >
                          📱
                        </div>

                        <div>

                          <strong>
                            {device.deviceName}
                          </strong>

                          <span>
                            ID:{" "}
                            {device.deviceIdentifier}
                          </span>

                        </div>

                      </div>

                      {/* CONNECTION */}

                      <div
                        className="transaction-reference"
                      >

                        <span>
                          Last IP
                        </span>

                        <strong>
                          {device.lastIpAddress ||
                            "Not available"}
                        </strong>

                        <span>
                          Last seen:{" "}
                          {formatDate(
                            device.lastSeenAt
                          )}
                        </span>

                      </div>

                      {/* STATUS */}

                      <div
                        className="transaction-status"
                      >

                        <span
                          className={`status-pill ${
                            device.trusted
                              ? "completed"
                              : "blocked"
                          }`}
                        >
                          {device.trusted
                            ? "TRUSTED"
                            : "UNTRUSTED"}
                        </span>

                      </div>

                      {/* ACTION */}

                      <div>

                        {device.trusted ? (

                          <button
                            className="back-dashboard-button"
                            disabled={
                              isProcessing
                            }
                            onClick={() =>
                              handleUntrustDevice(
                                device.id
                              )
                            }
                            style={{
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            {isProcessing
                              ? "..."
                              : "Untrust"}
                          </button>

                        ) : (

                          <button
                            className="back-dashboard-button"
                            disabled={
                              isProcessing
                            }
                            onClick={() =>
                              handleTrustDevice(
                                device.id
                              )
                            }
                            style={{
                              whiteSpace:
                                "nowrap",
                            }}
                          >
                            {isProcessing
                              ? "..."
                              : "Trust Device"}
                          </button>

                        )}

                      </div>

                    </div>
                  );
                })}

              </div>
            )}

          </section>

          {/* =================================================
              SECURITY SUMMARY
          ================================================== */}

          <section
            className="information-card"
            style={{
              marginTop: "24px",
            }}
          >

            <div className="section-header">

              <div>

                <h2>
                  Security Overview
                </h2>

                <p>
                  Current security status of
                  your account.
                </p>

              </div>

              <span className="verified-badge">
                ✓ Protected
              </span>

            </div>

            <div className="information-grid">

              <div>

                <span>
                  Registered Devices
                </span>

                <strong>
                  {devices.length}
                </strong>

              </div>

              <div>

                <span>
                  Trusted Devices
                </span>

                <strong>
                  {
                    devices.filter(
                      (device) =>
                        device.trusted
                    ).length
                  }
                </strong>

              </div>

              <div>

                <span>
                  Untrusted Devices
                </span>

                <strong>
                  {
                    devices.filter(
                      (device) =>
                        !device.trusted
                    ).length
                  }
                </strong>

              </div>

              <div>

                <span>
                  Authentication
                </span>

                <strong>
                  JWT Secured
                </strong>

              </div>

            </div>

          </section>

        </div>

      </main>

    </div>
  );
}

export default Security;