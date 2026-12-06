import BankIcon from "../components/BankIcon";
import BankArt from "../components/BankArt";
import DrawerClose from "../components/DrawerClose";
import { apiFetch, displayName } from "../lib/api";
import { useEffect, useState } from "react";
import { transferMoney } from "../services/transferService";
import HeldTransfer from "../components/HeldTransfer";
import CustomerTopbar from "../components/CustomerTopbar";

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
  const scamWarning = /\b(urgent|kyc\s+update|refund|lottery|job\s+fee)\b/i.test(description);
  const [scamAcknowledged, setScamAcknowledged] = useState(false);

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
    if (scamWarning && !scamAcknowledged) { setError("Read and acknowledge the scam warning before submitting."); return; }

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

      const response = await transferMoney(transferData, token);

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
      setScamAcknowledged(false);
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

      <aside className="sidebar" id="banking-navigation" aria-label="Banking navigation">
        <DrawerClose />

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
            <span><BankIcon name="home"/></span>
            Dashboard
          </button>

          <button
            className="nav-link active"
            onClick={() =>
              onNavigate("transfer")
            }
          >
            <span><BankIcon name="transfer"/></span>
            Transfer Money
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("beneficiaries")
            }
          >
            <span><BankIcon name="users"/></span>
            Beneficiaries
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("transactions")
            }
          >
            <span><BankIcon name="activity"/></span>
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
            <span><BankIcon name="lock"/></span>
            Security
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("safety")
            }
          >
            <span><BankIcon name="shield"/></span>
            Safety Center
          </button>

          <button
            className="nav-link"
            onClick={() =>
              onNavigate("profile")
            }
          >
            <span><BankIcon name="profile"/></span>
            My Profile
          </button>

        </nav>

        <div className="sidebar-bottom">

          <div className="support-card">

            <BankArt kind="assistant" className="support-art"/>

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
            <span><BankIcon name="logout"/></span>
            Logout
          </button>

        </div>

      </aside>

      {/* MAIN */}

      <main className="main-area">

        <CustomerTopbar token={token} onLogout={onLogout} name={displayName()}/>

        <div className="page-content">

          <div className="page-heading illustrated-heading">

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
              <BankIcon name="arrowLeft"/> Back to Dashboard
            </button>

          <BankArt kind="transfer"/>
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
                        ? "Your transfer is held. Verify now or wait until the hold expires."
                        : success.response?.status==="FAILED" ? "Your transfer was cancelled. No money moved." : "Your transfer was blocked by the SmartBank risk engine."}
                  </p>

                </div>

                <span className="verified-badge">
                  {success.response?.status === "COMPLETED" ? "✓ Completed" : success.response?.status === "PENDING_VERIFICATION" ? "! Pending Review" : success.response?.status==="FAILED"?"Cancelled":"! Blocked"}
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

              {["PENDING_VERIFICATION","PENDING","BLOCKED"].includes(success.response?.status) && <>
                <p>{success.response.riskReason}</p>
                <HeldTransfer key={success.response.transactionReference} reference={success.response.transactionReference}
                  status={success.response.status} holdUntil={success.response.holdUntil} holdMode={success.response.holdMode} token={token} amount={success.amount} payee={success.beneficiary}
                  onLogout={onLogout} onComplete={response => {setSuccess(current => ({...current,response})); loadTransferData();}}/>
              </>}

            </section>
          )}

          <section className="dashboard-grid">

            <article className="quick-actions-card">

              <div className="section-header">

                <div>

                  <div className="visual-card-heading"><h2 className="visual-section-title"><BankIcon name="transfer"/> <span>Make a Transfer</span></h2><BankArt kind="transfer" className="card-art"/></div>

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
                    maxLength={255}
                    rows="3"
                    placeholder="Enter a description (optional)"
                    value={description}
                    onChange={(e) =>
                      { setDescription(e.target.value); setScamAcknowledged(false); }
                    }
                    disabled={
                      transferring
                    }
                  />

                </div>

                {scamWarning && <div className="dashboard-error" role="alert">
                  <p>This description matches common scam patterns. Never pay to receive a refund, lottery prize, job or KYC update. Verify independently, or visit <button type="button" onClick={() => onNavigate("safety")}>Safety Center</button>.</p>
                  <label><input type="checkbox" checked={scamAcknowledged} onChange={e => setScamAcknowledged(e.target.checked)}/> I have read this warning and verified the request.</label>
                </div>}
                <button
                  type="submit"
                  className="transfer-submit-button"
                  disabled={
                    transferring ||
                    beneficiaries.length === 0 || (scamWarning && !scamAcknowledged)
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

                <div className="visual-card-heading"><h2 className="visual-section-title"><BankIcon name="transfer"/> <span>Secure Transfer</span></h2><BankArt kind="safety" className="card-art"/></div>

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