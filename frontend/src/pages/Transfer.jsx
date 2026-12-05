import { apiFetch, displayName, displayInitial } from "../lib/api";
import { useEffect, useState } from "react";
import { transferMoney, confirmTransfer } from "../services/transferService";
import "../styles/transfer.css";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Transfer({ token, onNavigate, onLogout }) {
  const [account, setAccount] = useState(null);
  const [beneficiaries, setBeneficiaries] = useState([]);
  const [beneficiaryId, setBeneficiaryId] = useState("");
  const [amount, setAmount] = useState("");
  const [description, setDescription] = useState("");

  const [loading, setLoading] = useState(true);
  const [transferring, setTransferring] = useState(false);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState(null);
  const [riskPassword, setRiskPassword] = useState("");
  const [confirmingRisk, setConfirmingRisk] = useState(false);

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  useEffect(() => {
    loadTransferData();
  }, []);

  // =========================================================
  // LOAD CUSTOMER, ACCOUNT AND BENEFICIARIES
  // =========================================================

  const loadTransferData = async () => {
    try {
      setLoading(true);
      setError("");

      // -------------------------------------------------------
      // 1. GET LOGGED-IN CUSTOMER
      // -------------------------------------------------------

      const customerResponse = await apiFetch(
        `${API_URL}/api/customers/me`,
        {
          headers: authHeaders,
        }
      );

      if (
        customerResponse.status === 401 ||
        customerResponse.status === 403
      ) {
        onLogout();
        return;
      }

      if (!customerResponse.ok) {
        throw new Error(
          "Unable to load customer details."
        );
      }

      const customerData =
        await customerResponse.json();

      const loggedInCustomerId =
        customerData.id;

      if (!loggedInCustomerId) {
        throw new Error(
          "Customer ID not found."
        );
      }


      // -------------------------------------------------------
      // 2. GET CUSTOMER ACCOUNT
      // -------------------------------------------------------

      const accountResponse = await apiFetch(
        `${API_URL}/api/accounts/customer/${loggedInCustomerId}`,
        {
          headers: authHeaders,
        }
      );

      if (
        accountResponse.status === 401 ||
        accountResponse.status === 403
      ) {
        onLogout();
        return;
      }

      if (!accountResponse.ok) {
        throw new Error(
          "Unable to load account details."
        );
      }

      const accountData =
        await accountResponse.json();

      const selectedAccount =
        Array.isArray(accountData)
          ? accountData[0]
          : accountData;

      setAccount(selectedAccount || null);

      // -------------------------------------------------------
      // 3. GET ACTIVE BENEFICIARIES
      // -------------------------------------------------------

      const beneficiaryResponse =
        await apiFetch(
          `${API_URL}/api/beneficiaries/customer/${loggedInCustomerId}/active`,
          {
            headers: authHeaders,
          }
        );

      if (
        beneficiaryResponse.status === 401 ||
        beneficiaryResponse.status === 403
      ) {
        onLogout();
        return;
      }

      if (beneficiaryResponse.ok) {
        const beneficiaryData =
          await beneficiaryResponse.json();

        setBeneficiaries(
          Array.isArray(beneficiaryData)
            ? beneficiaryData
            : []
        );
      } else {
        setBeneficiaries([]);
      }

    } catch (err) {
      console.error(
        "Transfer loading error:",
        err
      );

      setError(
        err.message ||
          "Unable to load transfer details."
      );
    } finally {
      setLoading(false);
    }
  };

  // =========================================================
  // HANDLE TRANSFER
  // =========================================================

  const handleTransfer = async (event) => {
    event.preventDefault();

    setError("");
    setSuccess(null);

    if (!beneficiaryId) {
      setError(
        "Please select a beneficiary."
      );
      return;
    }

    if (!account?.id) {
      setError(
        "Unable to identify your account."
      );
      return;
    }

    const transferAmount = Number(amount);

    if (
      !amount ||
      Number.isNaN(transferAmount) ||
      transferAmount <= 0
    ) {
      setError(
        "Please enter a valid transfer amount."
      );
      return;
    }

    if (
      transferAmount >
      Number(account?.balance || 0)
    ) {
      setError(
        "Insufficient account balance."
      );
      return;
    }

    const selectedBeneficiary =
      beneficiaries.find(
        (item) =>
          String(item.id) ===
          String(beneficiaryId)
      );

    if (!selectedBeneficiary) {
      setError(
        "Selected beneficiary could not be found."
      );
      return;
    }

    try {
      setTransferring(true);

      // -------------------------------------------------------
      // DEVICE IDENTIFIER
      // -------------------------------------------------------

      let deviceIdentifier =
        localStorage.getItem(
          "smartbank_device_identifier"
        );

      if (!deviceIdentifier) {
        deviceIdentifier =
          `WEB-${crypto.randomUUID()}`;

        localStorage.setItem(
          "smartbank_device_identifier",
          deviceIdentifier
        );
      }

      // -------------------------------------------------------
      // TRANSFER REQUEST
      // -------------------------------------------------------

      const transferData = {
        sourceAccountId: account.id,
        beneficiaryId: Number(beneficiaryId),
        amount: transferAmount,
        description:
          description.trim() || null,
        deviceIdentifier,
      };

      console.log(
        "Transfer request:",
        transferData
      );

      const response =
        await transferMoney(
          transferData,
          token
        );

      console.log(
        "Transfer response:",
        response
      );

      // -------------------------------------------------------
      // SUCCESS
      // -------------------------------------------------------

      setSuccess({
        response,
        beneficiary:
          selectedBeneficiary.beneficiaryName ||
          selectedBeneficiary.name ||
          "Beneficiary",
        amount: transferAmount,
      });

      setAmount("");
      setDescription("");
      setBeneficiaryId("");

      await loadTransferData();

    } catch (err) {
      console.error(
        "Transfer error:",
        err
      );

      if (
        err.message ===
        "SESSION_EXPIRED"
      ) {
        onLogout();
        return;
      }

      setError(
        err.message ||
          "Transfer failed."
      );

    } finally {
      setTransferring(false);
    }
  };

  const handleConfirmPendingOrHighRisk = async () => {
    if (!success?.response?.transactionReference) return;
    if (!riskPassword) {
      setError("Enter your SmartBank password to confirm this pending or high-risk transfer.");
      return;
    }
    try {
      setConfirmingRisk(true);
      setError("");
      const response = await confirmTransfer(
        success.response.transactionReference,
        riskPassword,
        token
      );
      setSuccess((current) => ({ ...current, response }));
      setRiskPassword("");
      await loadTransferData();
    } catch (err) {
      if (err.message === "SESSION_EXPIRED") { onLogout(); return; }
      setError(err.message || "Unable to confirm the transfer.");
    } finally {
      setConfirmingRisk(false);
    }
  };

  // =========================================================
  // FORMAT CURRENCY
  // =========================================================

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString(
      "en-IN",
      {
        minimumFractionDigits: 2,
        maximumFractionDigits: 2,
      }
    )}`;

  // =========================================================
  // LOADING
  // =========================================================

  if (loading) {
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
          Preparing your transfer service...
        </p>
      </main>
    );
  }

  // =========================================================
  // PAGE
  // =========================================================

  return (
    <div className="banking-layout">

      {/* SIDEBAR */}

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
            className="nav-link active"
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

      {/* MAIN */}

      <main className="main-area">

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

        <div className="page-content">

          <div className="page-heading">

            <div>

              <span className="eyebrow">
                SMARTBANK
              </span>

              <h1>
                Transfer Money
              </h1>

              <p>
                Send money securely to your
                registered beneficiary.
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

          {error && (
            <div className="dashboard-error">

              <span>
                !
              </span>

              {error}

            </div>
          )}

          {success && (
            <section className="information-card">

              <div className="section-header">

                <div>

                  <h2>
                    {success.response?.status === "COMPLETED" ? "Transfer Successful" : "Transfer Submitted"}
                  </h2>

                  <p>
                    {success.response?.status === "COMPLETED"
                      ? "Your transfer has been processed successfully."
                      : success.response?.status === "PENDING_VERIFICATION"
                        ? "Your transfer is pending additional verification. You can confirm it with your SmartBank password or wait for officer review."
                        : "Your transfer was blocked by the SmartBank risk engine."}
                  </p>

                </div>

                <span className="verified-badge">
                  {success.response?.status === "COMPLETED" ? "✓ Completed" : success.response?.status === "PENDING_VERIFICATION" ? "! Pending Review" : "! Blocked"}
                </span>

              </div>

              <div className="information-grid">

                <div>
                  <span>
                    Beneficiary
                  </span>

                  <strong>
                    {success.beneficiary}
                  </strong>
                </div>

                <div>
                  <span>
                    Amount
                  </span>

                  <strong>
                    {formatCurrency(
                      success.amount
                    )}
                  </strong>
                </div>

                <div>
                  <span>
                    Reference
                  </span>

                  <strong>
                    {success.response
                      ?.transactionReference ||
                      "-"}
                  </strong>
                </div>

                <div>
                  <span>
                    Status
                  </span>

                  <strong>
                    {success.response
                      ?.status ||
                      "COMPLETED"}
                  </strong>
                </div>

              </div>

              {(success.response?.status === "BLOCKED" || success.response?.status === "PENDING_VERIFICATION") && (
                <div style={{ marginTop: 24, padding: 18, borderRadius: 12, border: "1px solid #f59e0b", background: "#fffbeb" }}>
                  <h3 style={{ margin: "0 0 8px" }}>Confirm transfer with your password</h3>
                  <p style={{ margin: "0 0 14px" }}>This transfer requires additional verification. Enter your SmartBank password to complete it immediately without waiting for officer review.</p>
                  <div className="transfer-form-group" style={{ marginBottom: 12 }}>
                    <label htmlFor="riskPassword">SmartBank Password</label>
                    <input id="riskPassword" type="password" value={riskPassword} onChange={(e) => setRiskPassword(e.target.value)} placeholder="Enter your password" disabled={confirmingRisk} />
                  </div>
                  <button type="button" className="transfer-submit-button" onClick={handleConfirmPendingOrHighRisk} disabled={confirmingRisk}>
                    {confirmingRisk ? "Confirming..." : "Confirm & Complete Transfer"}
                  </button>
                </div>
              )}

            </section>
          )}

          <section className="dashboard-grid">

            <article className="quick-actions-card">

              <div className="section-header">

                <div>

                  <h2>
                    Make a Transfer
                  </h2>

                  <p>
                    Enter the transfer details
                    below.
                  </p>

                </div>

              </div>

              <form
                onSubmit={handleTransfer}
              >

                <div className="transfer-form-group">

                  <label>
                    Beneficiary
                  </label>

                  <select
                    value={beneficiaryId}
                    onChange={(e) =>
                      setBeneficiaryId(
                        e.target.value
                      )
                    }
                    disabled={
                      transferring
                    }
                  >

                    <option value="">
                      Select beneficiary
                    </option>

                    {beneficiaries.map(
                      (beneficiary) => (
                        <option
                          key={beneficiary.id}
                          value={beneficiary.id}
                        >
                          {beneficiary.beneficiaryName ||
                            beneficiary.name ||
                            `Beneficiary ${beneficiary.id}`}
                        </option>
                      )
                    )}

                  </select>

                  {beneficiaries.length === 0 && (
                    <small>
                      No active beneficiaries
                      found.
                    </small>
                  )}

                </div>

                <div className="transfer-form-group">

                  <label>
                    Amount
                  </label>

                  <input
                    type="number"
                    min="1"
                    step="0.01"
                    placeholder="Enter amount"
                    value={amount}
                    onChange={(e) =>
                      setAmount(
                        e.target.value
                      )
                    }
                    disabled={
                      transferring
                    }
                  />

                  <small>
                    Available balance:{" "}
                    <strong>
                      {formatCurrency(
                        account?.balance
                      )}
                    </strong>
                  </small>

                </div>

                <div className="transfer-form-group">

                  <label>
                    Description
                  </label>

                  <textarea
                    rows="3"
                    placeholder="Enter a description (optional)"
                    value={description}
                    onChange={(e) =>
                      setDescription(
                        e.target.value
                      )
                    }
                    disabled={
                      transferring
                    }
                  />

                </div>

                <button
                  type="submit"
                  className="transfer-submit-button"
                  disabled={
                    transferring ||
                    beneficiaries.length === 0
                  }
                >
                  {transferring
                    ? "Processing Transfer..."
                    : "Transfer Money"}
                </button>

              </form>

            </article>

            <article className="bank-card">

              <div className="bank-card-header">

                <div>

                  <span>
                    SOURCE ACCOUNT
                  </span>

                  <h2>
                    {account?.accountType ||
                      "Savings"}{" "}
                    Account
                  </h2>

                </div>

                <div className="bank-card-chip">
                  SB
                </div>

              </div>

              <div className="bank-card-number">

                {account?.accountNumber ||
                  "----"}

              </div>

              <div className="bank-card-footer">

                <div>

                  <span>
                    AVAILABLE BALANCE
                  </span>

                  <strong>
                    {formatCurrency(
                      account?.balance
                    )}
                  </strong>

                </div>

                <div>

                  <span>
                    CURRENCY
                  </span>

                  <strong>
                    {account?.currency ||
                      "INR"}
                  </strong>

                </div>

                <div>
                  <span>IFSC CODE</span>
                  <strong>{account?.ifscCode || "SBNK0000001"}</strong>
                </div>

              </div>

            </article>

          </section>

          <section className="information-card">

            <div className="section-header">

              <div>

                <h2>
                  Secure Transfer
                </h2>

                <p>
                  SmartBank automatically
                  evaluates transfers for
                  security and fraud risk.
                </p>

              </div>

              <span className="verified-badge">
                ✓ Protected
              </span>

            </div>

            <div className="information-grid">

              <div>

                <span>
                  Authentication
                </span>

                <strong>
                  JWT Protected
                </strong>

              </div>

              <div>

                <span>
                  Risk Assessment
                </span>

                <strong>
                  Enabled
                </strong>

              </div>

              <div>

                <span>
                  Transaction Type
                </span>

                <strong>
                  Transfer
                </strong>

              </div>

              <div>

                <span>
                  Currency
                </span>

                <strong>
                  INR
                </strong>

              </div>

            </div>

          </section>

        </div>

      </main>

    </div>
  );
}

export default Transfer;