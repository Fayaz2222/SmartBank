import { useEffect, useState } from "react";
import "../styles/dashboard.css";
import { apiFetch } from "../lib/api";
import ProfileEditor from "../components/ProfileEditor";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Profile({ token, onLogout, onNavigate }) {
  const [customer, setCustomer] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  useEffect(() => {
    loadProfile();
  }, []);

  const loadProfile = async () => {
    try {
      setLoading(true);
      setError("");

      const response = await apiFetch(
        `${API_URL}/api/customers/me`,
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
        throw new Error("Unable to load profile.");
      }

      const data = await response.json();

      setCustomer(data);
    } catch (err) {
      console.error("Profile loading error:", err);

      setError(
        err.message || "Unable to load profile."
      );
    } finally {
      setLoading(false);
    }
  };

  const formatDate = (value) => {
    if (!value) return "-";

    return new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="loading-logo">₹</div>

        <div className="loading-spinner" />

        <h2>Loading SmartBank</h2>

        <p>Loading your profile...</p>
      </main>
    );
  }

  return (
    <div className="banking-layout">

      {/* SIDEBAR */}

      <aside className="sidebar">

        <div className="sidebar-brand">

          <div className="sidebar-logo">
            ₹
          </div>

          <div>
            <strong>SmartBank</strong>
            <span>Digital Banking</span>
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
            className="nav-link"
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
            className="nav-link active"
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
              <strong>Need help?</strong>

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

      {/* MAIN AREA */}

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
                {customer?.fullName
                  ?.charAt(0)
                  ?.toUpperCase() || "F"}
              </div>

              <div className="user-info">

                <strong>
                  {customer?.fullName || "Fayaz"}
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

          <div className="page-heading">

            <div>

              <span className="eyebrow">
                SMARTBANK
              </span>

              <h1>
                My Profile
              </h1>

              <p>
                View your registered customer
                information.
              </p>

            </div>

            <button
              className="refresh-button"
              onClick={loadProfile}
            >
              ↻ Refresh
            </button>

          </div>

          {/* PROFILE HEADER */}

          <section className="information-card">

            <div className="section-header">

              <div
                style={{
                  display: "flex",
                  alignItems: "center",
                  gap: "18px",
                }}
              >

                <div
                  className="avatar"
                  style={{
                    width: "64px",
                    height: "64px",
                    fontSize: "24px",
                  }}
                >
                  {customer?.fullName
                    ?.charAt(0)
                    ?.toUpperCase() || "F"}
                </div>

                <div>

                  <h2>
                    {customer?.fullName || "-"}
                  </h2>

                  <p>
                    Customer ID:{" "}
                    {customer?.customerNumber || "-"}
                  </p>

                </div>

              </div>

              <span className="verified-badge">
                ✓ {customer?.status || "ACTIVE"}
              </span>

            </div>

          </section>

          {/* PERSONAL INFORMATION */}

          <section
            className="information-card"
            style={{
              marginTop: "24px",
            }}
          >

            <div className="section-header">

              <div>

                <h2>
                  Personal Information
                </h2>

                <p>
                  Your registered customer details
                </p>

              </div>

            </div>

            <div className="information-grid">

              <div>
                <span>Full Name</span>
                <strong>
                  {customer?.fullName || "-"}
                </strong>
              </div>

              <div>
                <span>Customer Number</span>
                <strong>
                  {customer?.customerNumber || "-"}
                </strong>
              </div>

              <div>
                <span>Phone Number</span>
                <strong>
                  {customer?.phone || "-"}
                </strong>
              </div>

              <div>
                <span>Date of Birth</span>
                <strong>
                  {formatDate(
                    customer?.dateOfBirth
                  )}
                </strong>
              </div>

            </div>

          </section>

          <ProfileEditor token={token} onLogout={onLogout} onSaved={loadProfile} />

          {/* ACCOUNT / KYC INFORMATION */}

          <section
            className="information-card"
            style={{
              marginTop: "24px",
            }}
          >

            <div className="section-header">

              <div>

                <h2>
                  Account & Verification
                </h2>

                <p>
                  Your SmartBank account status
                </p>

              </div>

              <span className="verified-badge">
                ✓ Verified
              </span>

            </div>

            <div className="information-grid">

              <div>
                <span>KYC Status</span>
                <strong>
                  {customer?.kycStatus || "-"}
                </strong>
              </div>

              <div>
                <span>Customer Status</span>
                <strong>
                  {customer?.status || "-"}
                </strong>
              </div>

              <div>
                <span>Account Created</span>
                <strong>
                  {formatDate(
                    customer?.createdAt
                  )}
                </strong>
              </div>

              <div>
                <span>Last Updated</span>
                <strong>
                  {formatDate(
                    customer?.updatedAt
                  )}
                </strong>
              </div>

            </div>

          </section>

          {/* LOGIN INFORMATION */}

          <section
            className="information-card"
            style={{
              marginTop: "24px",
            }}
          >

            <div className="section-header">

              <div>

                <h2>
                  Login Information
                </h2>

                <p>
                  Information associated with
                  your SmartBank login
                </p>

              </div>

            </div>

            <div className="information-grid">

              <div>
                <span>Username</span>
                <strong>
                  {customer?.user?.username || "-"}
                </strong>
              </div>

              <div>
                <span>Email</span>
                <strong>
                  {customer?.user?.email || "-"}
                </strong>
              </div>

              <div>
                <span>User Status</span>
                <strong>
                  {customer?.user?.status || "-"}
                </strong>
              </div>

              <div>
                <span>Role</span>
                <strong>
                  {customer?.user?.role || "-"}
                </strong>
              </div>

            </div>

          </section>

          {/* BACK BUTTON */}

          <div
            style={{
              marginTop: "24px",
              marginBottom: "20px",
            }}
          >

            <button
              className="back-dashboard-button"
              onClick={() =>
                onNavigate("dashboard")
              }
            >
              ← Back to Dashboard
            </button>

          </div>

        </div>

      </main>

    </div>
  );
}

export default Profile;