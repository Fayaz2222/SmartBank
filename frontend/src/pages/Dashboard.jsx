import BankIcon from "../components/BankIcon";
import BankArt from "../components/BankArt";
import DrawerClose from "../components/DrawerClose";
import HeldTransfer from "../components/HeldTransfer";
import CustomerTopbar from "../components/CustomerTopbar";
import { useEffect, useState } from "react";
import { apiFetch } from "../lib/api";
import SpendingOverview from "../components/SpendingOverview";

const API_URL = import.meta.env.VITE_API_URL || "http://localhost:8081";

function Dashboard({ token, onLogout, onNavigate }) {
  const [account, setAccount] = useState(null);
  const [customer, setCustomer] = useState(null);
  const [transactions, setTransactions] = useState([]);

  const [activePage, setActivePage] = useState("dashboard");

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const authHeaders = {
    Authorization: `Bearer ${token}`,
    "Content-Type": "application/json",
  };

  useEffect(() => {
    if (!token) {
      onLogout();
      return;
    }

    loadDashboard();
  }, [token]);

  const loadDashboard = async () => {
    try {
      setLoading(true);
      setError("");

      // =====================================================
      // LOAD LOGGED-IN CUSTOMER
      // =====================================================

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
        throw new Error("Unable to load customer details.");
      }

      const customerData = await customerResponse.json();

      setCustomer(customerData);

      const customerId = customerData.id;

      if (!customerId) {
        throw new Error("Customer ID was not found.");
      }

      // =====================================================
      // LOAD ACCOUNT USING LOGGED-IN CUSTOMER ID
      // =====================================================

      const accountResponse = await apiFetch(
        `${API_URL}/api/accounts/customer/${customerId}`,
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
        throw new Error("Unable to load account details.");
      }

      const accountData = await accountResponse.json();

      const selectedAccount = Array.isArray(accountData)
        ? accountData[0]
        : accountData;

      setAccount(selectedAccount || null);

      // =====================================================
      // LOAD TRANSACTIONS
      // =====================================================

      if (selectedAccount?.id) {
        const transactionResponse = await apiFetch(
          `${API_URL}/api/transactions/account/${selectedAccount.id}`,
          {
            headers: authHeaders,
          }
        );

        if (
          transactionResponse.status === 401 ||
          transactionResponse.status === 403
        ) {
          onLogout();
          return;
        }

        if (transactionResponse.ok) {
          const transactionData =
            await transactionResponse.json();

          setTransactions(
            Array.isArray(transactionData)
              ? transactionData
              : []
          );
        } else {
          setTransactions([]);
        }
      } else {
        setTransactions([]);
      }

    } catch (err) {
      console.error("Dashboard error:", err);

      setError(
        err.message || "Unable to load dashboard."
      );
    } finally {
      setLoading(false);
    }
  };

  // =====================================================
  // FORMAT CURRENCY
  // =====================================================

  const formatCurrency = (value) =>
    `₹${Number(value || 0).toLocaleString("en-IN", {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })}`;

  // =====================================================
  // FORMAT DATE
  // =====================================================

  const formatDate = (value) => {
    if (!value) return "-";

    return new Date(value).toLocaleDateString("en-IN", {
      day: "2-digit",
      month: "short",
      year: "numeric",
    });
  };

  // =====================================================
  // TRANSACTION ICON
  // =====================================================

  const getTransactionIcon = (type) => {
    if (type === "TRANSFER") return "↗";
    if (type === "DEPOSIT") return "↓";
    if (type === "WITHDRAWAL") return "↑";

    return "₹";
  };

  // =====================================================
  // NAVIGATION
  // =====================================================

  const handleNavigation = (page) => {
    if (
      page === "transactions" ||
      page === "transfer" ||
      page === "beneficiaries" ||
      page === "profile" ||
      page === "security" ||
      page === "safety"
    ) {
      onNavigate(page);
      return;
    }

    setActivePage(page);
  };

  // =====================================================
  // LOADING
  // =====================================================

  if (loading) {
    return (
      <main className="loading-screen">
        <div className="loading-logo">₹</div>

        <div className="loading-spinner" />

        <h2>Loading SmartBank</h2>

        <p>
          Preparing your banking dashboard...
        </p>
      </main>
    );
  }

  // =====================================================
  // DISPLAY NAME
  // =====================================================

  const displayName =
    customer?.fullName ||
    account?.customer?.fullName ||
    "Customer";

  // =====================================================
  // MAIN PAGE
  // =====================================================

  return (
    <div className="banking-layout">

      {/* =================================================
          SIDEBAR
      ================================================= */}

      <aside className="sidebar" id="banking-navigation" aria-label="Banking navigation">
        <DrawerClose />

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
            className={
              activePage === "dashboard"
                ? "nav-link active"
                : "nav-link"
            }
            onClick={() =>
              handleNavigation("dashboard")
            }
          >
            <span><BankIcon name="home"/></span>
            Dashboard
          </button>

          <button
            className="nav-link"
            onClick={() =>
              handleNavigation("transfer")
            }
          >
            <span><BankIcon name="transfer"/></span>
            Transfer Money
          </button>

          <button
            className="nav-link"
            onClick={() =>
              handleNavigation("beneficiaries")
            }
          >
            <span><BankIcon name="users"/></span>
            Beneficiaries
          </button>

          <button
            className="nav-link"
            onClick={() =>
              handleNavigation("transactions")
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
              handleNavigation("security")
            }
          >
            <span><BankIcon name="lock"/></span>
            Security
          </button>

          <button
            className="nav-link"
            onClick={() =>
              handleNavigation("safety")
            }
          >
            <span><BankIcon name="shield"/></span>
            Safety Center
          </button>

          <button
            className="nav-link"
            onClick={() =>
              handleNavigation("profile")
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
            <span><BankIcon name="logout"/></span>
            Logout
          </button>

        </div>

      </aside>

      {/* =================================================
          MAIN AREA
      ================================================= */}

      <main className="main-area">

        {/* =================================================
            TOP BAR
        ================================================= */}

        <CustomerTopbar token={token} onLogout={onLogout} name={displayName}/>

        {/* =================================================
            PAGE CONTENT
        ================================================= */}

        <div className="page-content">

          {error && (
            <div className="dashboard-error">
              <span>!</span>
              {error}
            </div>
          )}

          {/* =================================================
              DASHBOARD
          ================================================= */}

          {activePage === "dashboard" && (
            <>

              <div className="page-heading illustrated-heading">

                <div>

                  <span className="eyebrow">
                    OVERVIEW
                  </span>

                  <h1>
                    Good to see you, {displayName} 👋
                  </h1>

                  <p>
                    Here's what's happening with your
                    account today.
                  </p>

                </div>

                <button
                  className="refresh-button"
                  onClick={loadDashboard}
                >
                  <BankIcon name="refresh"/> Refresh
                </button>

              <BankArt kind="banking"/>
        </div>

              {/* =================================================
                  STAT CARDS
              ================================================= */}

              <section className="stats-grid">

                <article className="stat-card balance-card">

                  <div className="stat-top">

                    <span>
                      Total Balance
                    </span>

                    <div className="stat-icon"><BankIcon name="rupee"/></div>

                  </div>

                  <strong>
                    {formatCurrency(
                      account?.balance
                    )}
                  </strong>

                  <small>
                    Available balance
                  </small>

                </article>

                <article className="stat-card">

                  <div className="stat-top">

                    <span>
                      Account Number
                    </span>

                    <div className="stat-icon blue"><BankIcon name="key"/></div>

                  </div>

                  <strong className="account-number">
                    {account?.accountNumber || "-"}
                  </strong>

                  <small>
                    {account?.accountType ||
                      "Account"}
                  </small>

                </article>

                <article className="stat-card">

                  <div className="stat-top">

                    <span>
                      Account Status
                    </span>

                    <div className="stat-icon green"><BankIcon name="check"/></div>

                  </div>

                  <strong className="status-value">
                    {account?.status || "-"}
                  </strong>

                  <small>
                    Account is currently active
                  </small>

                </article>

              </section>

              {/* =================================================
                  ACCOUNT + QUICK ACTIONS
              ================================================= */}

              <section className="dashboard-grid">

                <article className="bank-card">

                  <div className="bank-card-header">

                    <div>

                      <span>
                        PRIMARY ACCOUNT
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
                        ACCOUNT HOLDER
                      </span>

                      <strong>
                        {displayName}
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

                      <span>
                        IFSC CODE
                      </span>

                      <strong>
                        {account?.ifscCode || "SBNK0000001"}
                      </strong>

                    </div>

                  </div>

                </article>

                <article className="quick-actions-card">

                  <div className="section-header">

                    <div>

                      <h2 className="visual-section-title"><BankIcon name="transfer"/> <span>Quick Actions</span></h2>

                      <p>
                        Manage your money faster.
                      </p>

                    </div>

                  </div>

                  <div className="quick-actions">

                    <button
                      onClick={() =>
                        handleNavigation("transfer")
                      }
                    >
                      <BankArt kind="transfer" className="quick-action-art"/>

                      <strong>
                        Transfer
                      </strong>

                      <small>
                        Send money
                      </small>

                    </button>

                    <button
                      onClick={() =>
                        handleNavigation(
                          "beneficiaries"
                        )
                      }
                    >
                      <BankArt kind="identity" className="quick-action-art"/>

                      <strong>
                        Beneficiaries
                      </strong>

                      <small>
                        Manage payees
                      </small>

                    </button>

                    <button
                      onClick={() =>
                        handleNavigation(
                          "transactions"
                        )
                      }
                    >
                      <BankArt kind="activity" className="quick-action-art"/>

                      <strong>
                        Transactions
                      </strong>

                      <small>
                        View activity
                      </small>

                    </button>

                  </div>

                </article>

              </section>

              {/* =================================================
                  RECENT TRANSACTIONS
              ================================================= */}

              <SpendingOverview transactions={transactions} />
              <section className="information-card"><h2 className="visual-section-title"><BankIcon name="shield"/> <span>Held transfers</span></h2>
                {transactions.filter(t=>t.direction!=="RECEIVED"&&["PENDING","BLOCKED"].includes(t.status)).length===0&&<div className="visual-note"><BankArt kind="safety" className="compact-art"/><p>No held transfers.</p></div>}
                {transactions.filter(t=>t.direction!=="RECEIVED"&&["PENDING","BLOCKED"].includes(t.status)).map(t=><HeldTransfer key={t.transactionReference} reference={t.transactionReference} status={t.status} holdUntil={t.holdUntil} holdMode={t.holdMode} amount={t.amount} payee={t.beneficiaryName} reason={t.riskReason} token={token} onLogout={onLogout} onComplete={loadDashboard}/>)}
              </section>

              <section className="transactions-card">

                <div className="section-header">

                  <div>

                    <div className="visual-card-heading"><h2 className="visual-section-title"><BankIcon name="activity"/> <span>Recent Transactions</span></h2><BankArt kind="activity" className="card-art"/></div>

                    <p>
                      Your latest account activity
                    </p>

                  </div>

                  <button
                    className="view-all-button"
                    onClick={() =>
                      handleNavigation(
                        "transactions"
                      )
                    }
                  >
                    View all <BankIcon name="arrowRight"/>
                  </button>

                </div>

                {transactions.length === 0 ? (

                  <div className="empty-state">
<BankArt kind="empty" className="empty-art"/>


                    <h3>
                      No transactions yet
                    </h3>

                    <p>
                      Your recent banking activity
                      will appear here.
                    </p>

                  </div>

                ) : (

                  <div className="transaction-list">

                    {transactions
                      .slice(0, 5)
                      .map((transaction) => (

                        <div
                          className="transaction-row"
                          key={transaction.id}
                        >

                          <div className="transaction-main">

                            <div className="transaction-icon">

                              {getTransactionIcon(
                                transaction.transactionType
                              )}

                            </div>

                            <div>

                              <strong>

                                {transaction.beneficiaryName ||
                                  transaction.transactionType ||
                                  "Transaction"}

                              </strong>

                              <span>

                                {transaction.direction === "RECEIVED" ? "Received" : "Sent"} • {formatDate(transaction.createdAt)}

                              </span>

                            </div>

                          </div>

                          <div className="transaction-reference">

                            <span>
                              Reference
                            </span>

                            <strong>
                              {transaction
                                .transactionReference ||
                                "-"}
                            </strong>

                          </div>

                          <div className="transaction-status">

                            <span
                              className={`status-pill ${String(
                                transaction.status || ""
                              ).toLowerCase()}`}
                            >
                              {transaction.status ||
                                "-"}
                            </span>

                          </div>

                          <strong className="transaction-amount">

                            {formatCurrency(
                              transaction.amount
                            )}

                          </strong>

                        </div>

                      ))}

                  </div>

                )}

              </section>

              {/* =================================================
                  ACCOUNT INFORMATION
              ================================================= */}

              <section className="information-card">

                <div className="section-header">

                  <div>

                    <div className="visual-card-heading"><h2 className="visual-section-title"><BankIcon name="wallet"/> <span>Account Information</span></h2><BankArt kind="savings" className="card-art"/></div>

                    <p>
                      Your verified customer details
                    </p>

                  </div>

                  <span className="verified-badge">
                    ✓ Verified
                  </span>

                </div>

                <div className="information-grid">

                  <div>

                    <span>
                      Customer Number
                    </span>

                    <strong>
                      {customer?.customerNumber ||
                        "-"}
                    </strong>

                  </div>

                  <div>

                    <span>
                      Full Name
                    </span>

                    <strong>
                      {customer?.fullName ||
                        "-"}
                    </strong>

                  </div>

                  <div>

                    <span>
                      Phone
                    </span>

                    <strong>
                      {customer?.phone ||
                        "-"}
                    </strong>

                  </div>

                  <div>

                    <span>
                      KYC Status
                    </span>

                    <strong>
                      {customer?.kycStatus ||
                        "-"}
                    </strong>

                  </div>

                </div>

              </section>

            </>
          )}

          {/* =================================================
              PLACEHOLDER PAGES
          ================================================= */}

          {activePage !== "dashboard" && (
            <section className="placeholder-page">

              <div className="placeholder-icon">

                {activePage === "beneficiaries" &&
                  "♙"}

                {activePage === "security" &&
                  "◇"}

                {activePage === "profile" &&
                  "◯"}

              </div>

              <span className="eyebrow">
                SMARTBANK
              </span>

              <h1>

                {activePage === "beneficiaries" &&
                  "Beneficiaries"}

                {activePage === "security" &&
                  "Security"}

                {activePage === "profile" &&
                  "My Profile"}

              </h1>

              <p>
                This section is ready for the next
                development stage.
              </p>

              <button
                className="back-dashboard-button"
                onClick={() =>
                  handleNavigation("dashboard")
                }
              >
                <BankIcon name="arrowLeft"/> Back to Dashboard
              </button>

            </section>
          )}

        </div>

      </main>

    </div>
  );
}

export default Dashboard;